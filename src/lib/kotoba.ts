// Example sentences per kanji, with romaji and an Indonesian translation.
// Static files in public/data/, fetched once per session; add a level by adding its file to FILES.
import { useEffect, useState } from "react";
import { alignFurigana, type RubySegment } from "#/lib/furigana";
import type { Kanji } from "#/lib/kanji";
import { romajiToHiragana } from "#/lib/romaji";

export type Sentence = { kalimat: string; romaji: string; arti: string };

/** One record in a file: a kanji with its sentences. A flat record (one sentence) also works. */
export type KotobaRecord =
	| { kanji: string; contoh: Sentence[] }
	| ({ kanji: string } & Sentence);

const FILES = ["/data/n5_kotoba.json", "/data/n4_kotoba.json"];

let loading: Promise<Map<string, Sentence[]>> | null = null;

const complete = (x: Partial<Sentence> | undefined): x is Sentence =>
	!!x?.kalimat && !!x.romaji && !!x.arti;

/**
 * Sentences per kanji, in file order. Skips incomplete ones, repeats, and any that do not
 * contain the kanji (e.g. written in kana), since there would be nothing to point at.
 */
export function indexKotoba(records: KotobaRecord[]): Map<string, Sentence[]> {
	const by = new Map<string, Sentence[]>();
	for (const r of records) {
		if (!r?.kanji) continue;
		const items = "contoh" in r ? (r.contoh ?? []) : [r];
		const list = by.get(r.kanji) ?? [];
		for (const x of items) {
			if (
				!complete(x) ||
				!x.kalimat.includes(r.kanji) ||
				list.some((y) => y.kalimat === x.kalimat)
			)
				continue;
			list.push({ kalimat: x.kalimat, romaji: x.romaji, arti: x.arti });
		}
		if (list.length) by.set(r.kanji, list);
	}
	return by;
}

export function loadKotoba(): Promise<Map<string, Sentence[]>> {
	if (!loading) {
		loading = Promise.all(
			FILES.map((f) =>
				// no-cache: revalidate (cheap 304) so edited JSON shows up, not a stale copy
				fetch(f, { cache: "no-cache" }).then((r) => {
					if (!r.ok) throw new Error(`${f} ${r.status}`);
					return r.json() as Promise<KotobaRecord[]>;
				}),
			),
		)
			.then((lists) => indexKotoba(lists.flat()))
			.catch((e) => {
				loading = null;
				throw e;
			});
	}
	return loading;
}

/** Sentences for one kanji: null while loading, [] if there are none or loading failed. */
export function useKotoba(ch: string): Sentence[] | null {
	const [index, setIndex] = useState<Map<string, Sentence[]> | null>(null);
	const [failed, setFailed] = useState(false);
	useEffect(() => {
		let alive = true;
		loadKotoba()
			.then((m) => alive && setIndex(m))
			.catch(() => alive && setFailed(true));
		return () => {
			alive = false;
		};
	}, []);
	if (failed) return [];
	return index ? (index.get(ch) ?? []) : null;
}

// ---------- Furigana ----------

const PUNCT: Record<string, string> = {
	",": "、",
	".": "。",
	"?": "？",
	"!": "！",
};
// A reading cannot start with these, so an alignment that gives one is wrong.
const NOT_FIRST = /^[ぁぃぅぇぉっゃゅょゎんー]/;
const MAX_VARIANTS = 16;

/**
 * Kana readings of a romaji sentence, word by word. Romaji without apostrophes is ambiguous at
 * "n" before a vowel or y (kinyoubi: きにょうび or きんようび), so each such spot gives two
 * readings; the usual one comes first.
 */
export function readingsFromRomaji(romaji: string): string[] {
	const tokens = romaji.toLowerCase().match(/[a-z']+|[,.?!]/g) ?? [];
	let variants = [""];
	for (const t of tokens) {
		const forms = PUNCT[t] ? [PUNCT[t]] : wordForms(t);
		variants = variants
			.flatMap((v) => forms.map((f) => v + f))
			.slice(0, MAX_VARIANTS);
	}
	return variants;
}

function wordForms(raw: string): string[] {
	// "nn" before a vowel is ん + a な-row kana (onna → おんな), never ん + vowel.
	const word = raw.replace(/nn(?=[aiueoy])/g, "n'n");
	const spots = [...word.matchAll(/(?<!')n(?=[aiueoy])/g)].map((m) => m.index);
	let forms = [word];
	for (const at of spots) {
		forms = forms.flatMap((f) => {
			// Offset by apostrophes already added before this spot.
			const shift = f.length - word.length;
			const i = at + shift;
			return f[i + 1] === "'"
				? [f]
				: [f, `${f.slice(0, i + 1)}'${f.slice(i + 1)}`];
		});
	}
	return [...new Set(forms.map(romajiToHiragana))];
}

// ---------- Checking a reading against the dictionary ----------

/** Readings of one kanji, for checking: on-yomi and kun-yomi stems, as hiragana. */
export type ReadingsOf = (ch: string) => string[] | undefined;

export function readingsLookup(list: Kanji[]): ReadingsOf {
	const by = new Map(list.map((k) => [k.c, k]));
	const memo = new Map<string, string[] | undefined>();
	return (ch) => {
		if (memo.has(ch)) return memo.get(ch);
		const k = by.get(ch);
		const out = k
			? [
					...new Set([
						...k.on,
						...k.kun.flatMap((r) => {
							const bare = r.replace(/-/g, "");
							return [bare.split(".")[0] ?? bare, bare.replace(".", "")];
						}),
					]),
				]
			: undefined;
		memo.set(ch, out);
		return out;
	};
}

const VOICED: Record<string, string> = Object.fromEntries(
	[..."かきくけこさしすせそたちつてとはひふへほ"].map((c, i) => [
		c,
		"がぎぐげござじずぜぞだぢづでどばびぶべぼ"[i] ?? c,
	]),
);
const HANDAKU: Record<string, string> = Object.fromEntries(
	[..."はひふへほ"].map((c, i) => [c, "ぱぴぷぺぽ"[i] ?? c]),
);

/** A reading as it may sound inside a word: voiced first kana (rendaku), っ for a last つ/く/ち/き. */
function soundForms(r: string): string[] {
	const out = new Set([r]);
	const first = r[0] ?? "";
	for (const v of [VOICED[first], HANDAKU[first]])
		if (v) out.add(v + r.slice(1));
	for (const f of [...out])
		if (/[つくちき]$/.test(f) && f.length > 1) out.add(`${f.slice(0, -1)}っ`);
	return [...out];
}

// Whole-word readings that do not come from the single kanji (jukujikun), common at N5–N4.
const WHOLE_WORD: Record<string, string[]> = {
	今日: ["きょう"],
	日本: ["にほん", "にっぽん"],
	明日: ["あした", "あす"],
	昨日: ["きのう"],
	今朝: ["けさ"],
	今年: ["ことし"],
	一人: ["ひとり"],
	二人: ["ふたり"],
	一日: ["ついたち"],
	二日: ["ふつか"],
	二十日: ["はつか"],
	大人: ["おとな"],
	上手: ["じょうず"],
	下手: ["へた"],
	部屋: ["へや"],
	時計: ["とけい"],
	眼鏡: ["めがね"],
	果物: ["くだもの"],
	一昨日: ["おととい"],
	一昨年: ["おととし"],
	明後日: ["あさって"],
	今晩: ["こんばん"],
	毎朝: ["まいあさ"],
	お母さん: ["おかあさん"],
	お父さん: ["おとうさん"],
	兄さん: ["にいさん"],
	姉さん: ["ねえさん"],
	真っ青: ["まっさお"],
	七夕: ["たなばた"],
	土産: ["みやげ"],
	景色: ["けしき"],
	風邪: ["かぜ"],
	本当: ["ほんとう"],
	一つ: ["ひとつ"],
};
const WHOLE_WORD_KEYS = Object.keys(WHOLE_WORD).sort(
	(a, b) => b.length - a.length,
);

/** Can `ruby` be read as the kanji of `text` one after another, using dictionary readings? */
export function plausibleReading(
	text: string,
	ruby: string,
	readingsOf: ReadingsOf,
): boolean {
	const chars = [...text];
	const go = (i: number, rest: string): boolean => {
		if (i === chars.length) return rest === "";
		const tail = chars.slice(i).join("");
		for (const w of WHOLE_WORD_KEYS) {
			if (!tail.startsWith(w)) continue;
			const n = [...w].length;
			for (const r of WHOLE_WORD[w] ?? [])
				if (rest.startsWith(r) && go(i + n, rest.slice(r.length))) return true;
		}
		const ch = chars[i] ?? "";
		if (ch === "々") return go(i + 1, rest) || rest.length > 0;
		const rs = readingsOf(ch);
		if (!rs) return false;
		return rs
			.flatMap(soundForms)
			.some((r) => rest.startsWith(r) && go(i + 1, rest.slice(r.length)));
	};
	return go(0, ruby);
}

const cache = new Map<string, RubySegment[] | null>();

/**
 * Furigana for a sentence from its romaji, or null when it cannot be placed with certainty.
 * When the kana in the sentence allow two splits, the one whose readings match the
 * dictionary wins (`readingsOf`); without it, or if both or neither match, none is shown.
 */
export function sentenceFurigana(
	s: Sentence,
	readingsOf?: ReadingsOf,
): RubySegment[] | null {
	const key = `${s.kalimat}\u0000${readingsOf ? 1 : 0}`;
	const hit = cache.get(key);
	if (hit !== undefined) return hit;
	const valid = (segs: RubySegment[]) =>
		!segs.some((g) => g.ruby && NOT_FIRST.test(g.ruby));
	const plausible = (g: RubySegment) =>
		!!readingsOf && !!g.ruby && plausibleReading(g.text, g.ruby, readingsOf);
	const fits = (segs: RubySegment[]) =>
		segs.every((g) => !g.ruby || plausible(g));
	const score = (segs: RubySegment[]) => segs.filter(plausible).length;

	// Each reading of the romaji may give one certain split; the one whose readings match
	// the dictionary best wins, the earliest on a tie.
	let out: RubySegment[] | null = null;
	let best = -1;
	for (const reading of readingsFromRomaji(s.romaji)) {
		const a = alignFurigana(s.kalimat, reading, { bySound: true });
		if (!a) continue;
		let segs: RubySegment[] | null = null;
		if (!a.ambiguous) segs = valid(a.segments) ? a.segments : null;
		else if (readingsOf) {
			const ok = [a.segments, a.longest]
				.map((x) => fixVoicing(x, plausible))
				.filter((x) => valid(x) && fits(x));
			if (ok.length === 1) segs = ok[0] ?? null;
		}
		if (!segs) continue;
		segs = fixVoicing(segs, plausible);
		const sc = score(segs);
		if (sc > best) {
			out = segs;
			best = sc;
		}
		if (!readingsOf) break;
	}
	// Loanwords spelled differently in the romaji (Saratiga, DVD) or left out of it: match them
	// loosely, and keep the result only if every reading matches the dictionary.
	if (!out && readingsOf) {
		for (const reading of readingsFromRomaji(s.romaji)) {
			const a = alignFurigana(s.kalimat, reading, {
				bySound: true,
				loose: true,
			});
			if (!a || a.ambiguous) continue;
			const segs = fixVoicing(a.segments, plausible);
			if (valid(segs) && fits(segs)) {
				out = segs;
				break;
			}
		}
	}
	cache.set(key, out);
	return out;
}

const VOICED_TWIN: Record<string, string> = { ず: "づ", じ: "ぢ" };

/**
 * Romaji writes づ and ぢ as zu and ji, so a reading made from it has ず/じ where the word has
 * づ/ぢ (手続き: てつづき, not てつずき). Swap them where that makes the reading match the dictionary.
 */
function fixVoicing(
	segs: RubySegment[],
	plausible: (g: RubySegment) => boolean,
): RubySegment[] {
	return segs.map((g) => {
		if (!g.ruby || plausible(g) || !/[ずじ]/.test(g.ruby)) return g;
		let forms = [g.ruby];
		for (const [i, c] of [...g.ruby].entries()) {
			const twin = VOICED_TWIN[c];
			if (!twin) continue;
			forms = forms.flatMap((f) => [f, f.slice(0, i) + twin + f.slice(i + 1)]);
		}
		const fixed = forms.find((r) => plausible({ text: g.text, ruby: r }));
		return fixed ? { text: g.text, ruby: fixed } : g;
	});
}

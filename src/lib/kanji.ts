import idMeanings from "#/data/curated/id-meanings.json";
import { katakanaToHiragana, romajiToHiragana } from "#/lib/romaji";

// One record per kanji, as written by scripts/build-data.mjs.
export type Kanji = {
	c: string; // character
	cp: string | null; // unicode codepoint, 5 hex digits (KanjiVG file name)
	s: number | null; // stroke count
	g: number | null; // school grade: 1-6 Kyōiku, 8 = Jōyō secondary, 9-10 = names (jinmeiyō)
	f: number | null; // frequency rank
	rad: number | null; // classical radical number
	skip: string | null;
	on: string[]; // on-yomi, hiragana, for search
	onK: string[]; // on-yomi, display form (katakana)
	kun: string[]; // kun-yomi, display form (okurigana marked with ".")
	en: string[]; // English meanings (KANJIDIC2)
	pr: string | null; // primary reading (AU-1), auto-picked, to be curated
	id: null; // Indonesian meanings live in the curated file, not here
	jl: number | null; // JLPT level: 5 = N5 ... 1 = N1, null = not in a level
	jo: number | null; // position inside its JLPT level
	svg: boolean; // has KanjiVG stroke data
};

export type Example = { written: string; kana: string; meaning: string };

export type JlptKey = "n5" | "n4" | "n3" | "n2" | "n1" | "other";
export const JLPT_KEYS: JlptKey[] = ["n5", "n4", "n3", "n2", "n1", "other"];

export const LEVEL_LABEL: Record<JlptKey, string> = {
	n5: "N5",
	n4: "N4",
	n3: "N3",
	n2: "N2",
	n1: "N1",
	other: "Di luar JLPT",
};

// Maps a level key to the numeric value stored in `jl`.
export const LEVEL_NUM: Partial<Record<JlptKey, number>> = {
	n5: 5,
	n4: 4,
	n3: 3,
	n2: 2,
	n1: 1,
};

export function findKanji(list: Kanji[], ch: string): Kanji | undefined {
	return list.find((k) => k.c === ch);
}

/** Indonesian meaning from the curated file, if one exists. */
export function idMeaning(ch: string): string[] | null {
	const v = (idMeanings as Record<string, string[]>)[ch];
	return v && v.length ? v : null;
}

/** Kanji in one JLPT level tab, in curated order. `other` = not in any level, by frequency. */
export function levelList(list: Kanji[], key: JlptKey): Kanji[] {
	if (key === "other") {
		return list
			.filter((k) => k.jl == null)
			.sort((a, b) => (a.f ?? 1e9) - (b.f ?? 1e9));
	}
	const num = LEVEL_NUM[key]!;
	return list
		.filter((k) => k.jl === num)
		.sort((a, b) => (a.jo ?? 1e9) - (b.jo ?? 1e9));
}

// ---------- Search ----------

export type Hit = {
	k: Kanji;
	score: number;
	why: "kanji" | "reading" | "meaning";
};

const CJK = /[一-龯㐀-䶿]/;
const KANA = /[぀-ヿ]/;
const KANJI_RE = /[一-龯㐀-䶿]/g;

/** Kun-yomi stem without okurigana: "た.べる" -> "た". */
const stem = (r: string) => r.split(".")[0];

export function search(
	list: Kanji[],
	raw: string,
	limit = 60,
): { hits: Hit[]; total: number } {
	const q = raw.trim();
	if (!q) return { hits: [], total: 0 };

	// S-5: a string with kanji returns each kanji, in the order typed.
	if (CJK.test(q)) {
		const seen = new Set<string>();
		const hits: Hit[] = [];
		for (const ch of q.match(KANJI_RE) ?? []) {
			if (seen.has(ch)) continue;
			seen.add(ch);
			const k = findKanji(list, ch);
			if (k) hits.push({ k, score: 1000, why: "kanji" });
		}
		return { hits, total: hits.length };
	}

	const lower = q.toLowerCase();
	const kanaQuery = KANA.test(q) ? katakanaToHiragana(q) : null;
	// Romaji readings only make sense for Latin input; the same text may also be an English word.
	const romajiQuery = /^[a-z'\- ]+$/i.test(q) ? romajiToHiragana(q) : null;
	const readingQueries = [kanaQuery, romajiQuery].filter(
		(x): x is string => !!x,
	);

	const hits: Hit[] = [];
	for (const k of list) {
		let best = 0;
		let why: Hit["why"] = "meaning";

		// Meanings: Indonesian first (curated), then English.
		const meanings = [
			...(idMeaning(k.c) ?? []).map((m) => ({ m, boost: 10 })),
			...k.en.map((m) => ({ m, boost: 0 })),
		];
		for (const { m, boost } of meanings) {
			const v = m.toLowerCase();
			let s = 0;
			if (v === lower) s = 100;
			else if (v.startsWith(lower)) s = 80;
			else if (v.split(/[\s,;()]+/).includes(lower)) s = 75;
			else if (lower.length >= 3 && v.includes(lower)) s = 40;
			if (s) s += boost;
			if (s > best) {
				best = s;
				why = "meaning";
			}
		}

		// Readings: compare with the stem of each reading, so kun-yomi match without okurigana.
		for (const rq of readingQueries) {
			// Kun-yomi match both the stem ("た") and the whole word without okurigana ("たべる").
			const readings = [
				...k.on,
				...k.kun.flatMap((r) => [stem(r), r.replace(/[.-]/g, "")]),
			];
			for (const r of readings) {
				const rr = r.replace(/-/g, "");
				if (!rr) continue;
				let s = 0;
				if (rr === rq) s = 95;
				else if (rr.startsWith(rq) && rq.length >= 2) s = 60;
				if (s > best) {
					best = s;
					why = "reading";
				}
			}
		}

		if (best > 0) hits.push({ k, score: best, why });
	}

	// Same score: kanji in a JLPT level first, then by frequency.
	hits.sort(
		(a, b) =>
			b.score - a.score ||
			(a.k.jl == null ? 1 : 0) - (b.k.jl == null ? 1 : 0) ||
			(a.k.f ?? 1e9) - (b.k.f ?? 1e9),
	);
	return { hits: hits.slice(0, limit), total: hits.length };
}

// ---------- Stroke data ----------

/** KanjiVG pinned to the release the data was built from (see scripts/build-data.mjs). */
const KANJIVG_BASE =
	"https://raw.githubusercontent.com/KanjiVG/kanjivg/r20260714/kanji";

export function kanjiSvgUrl(k: Kanji): string | null {
	return k.cp && k.svg ? `${KANJIVG_BASE}/${k.cp}.svg` : null;
}

/** KanjiVG file of any single character, kana included (file names are 5-digit hex code points). */
export function strokeSvgUrl(ch: string): string {
	const cp = ch.codePointAt(0)?.toString(16).padStart(5, "0") ?? "";
	return `${KANJIVG_BASE}/${cp}.svg`;
}

import idMeanings from "#/data/curated/id-meanings.json";
import { katakanaToHiragana, romajiToHiragana } from "#/lib/romaji";

export type Kanji = {
	c: string;
	cp: string | null;
	s: number | null;
	g: number | null;
	f: number | null;
	rad: number | null;
	skip: string | null;
	on: string[];
	onK: string[];
	kun: string[];
	en: string[];
	pr: string | null;
	id: null;
	jl: number | null;
	jo: number | null;
	svg: boolean;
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

export function idMeaning(ch: string): string[] | null {
	const v = (idMeanings as Record<string, string[]>)[ch];
	return v && v.length ? v : null;
}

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

export type Hit = {
	k: Kanji;
	score: number;
	why: "kanji" | "reading" | "meaning";
};

const CJK = /[一-龯㐀-䶿]/;
const KANA = /[぀-ヿ]/;
const KANJI_RE = /[一-龯㐀-䶿]/g;

const stem = (r: string) => r.split(".")[0];

export function search(
	list: Kanji[],
	raw: string,
	limit = 60,
): { hits: Hit[]; total: number } {
	const q = raw.trim();
	if (!q) return { hits: [], total: 0 };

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
	const romajiQuery = /^[a-z'\- ]+$/i.test(q) ? romajiToHiragana(q) : null;
	const readingQueries = [kanaQuery, romajiQuery].filter(
		(x): x is string => !!x,
	);

	const hits: Hit[] = [];
	for (const k of list) {
		let best = 0;
		let why: Hit["why"] = "meaning";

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

		for (const rq of readingQueries) {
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

	hits.sort(
		(a, b) =>
			b.score - a.score ||
			(a.k.jl == null ? 1 : 0) - (b.k.jl == null ? 1 : 0) ||
			(a.k.f ?? 1e9) - (b.k.f ?? 1e9),
	);
	return { hits: hits.slice(0, limit), total: hits.length };
}

const KANJIVG_BASE =
	"https://raw.githubusercontent.com/KanjiVG/kanjivg/r20260714/kanji";

export function kanjiSvgUrl(k: Kanji): string | null {
	return k.cp && k.svg ? `${KANJIVG_BASE}/${k.cp}.svg` : null;
}

export function strokeSvgUrl(ch: string): string {
	const cp = ch.codePointAt(0)?.toString(16).padStart(5, "0") ?? "";
	return `${KANJIVG_BASE}/${cp}.svg`;
}

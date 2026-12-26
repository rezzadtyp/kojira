import { useEffect, useMemo, useState } from "react";
import { katakanaToHiragana, romajiToHiragana } from "#/lib/romaji";

export type VocabLevel = "n5" | "n4" | "n3" | "n2" | "n1";
export const VOCAB_LEVELS: VocabLevel[] = ["n5", "n4", "n3", "n2", "n1"];

export const KANA_ROWS = [
	"あ",
	"か",
	"さ",
	"た",
	"な",
	"は",
	"ま",
	"や",
	"ら",
	"わ",
] as const;
export type KanaRow = (typeof KANA_ROWS)[number];

export type VocabRecord = {
	kanji: string[];
	kana: string[];
	romaji: string[];
	arti: string;
	row: KanaRow;
	artiByLocale: Record<string, string>;
};
export type VocabFile = {
	level: VocabLevel;
	count: number;
	items: VocabRecord[];
};
export type Vocab = VocabRecord & { level: VocabLevel };

export const vocabId = (v: VocabRecord) =>
	`${v.kanji.join("/")}|${v.kana.join("/")}`;

export const vocabWord = (v: VocabRecord) => v.kanji[0] ?? v.kana[0] ?? "";

const HAN = /[一-龯㐀-䶿]/;
export const isHan = (ch: string) => HAN.test(ch);

export function meaningParts(arti: string): string[] {
	return arti
		.split(/,(?![^(]*\))/)
		.map((s) => s.trim())
		.filter(Boolean);
}

export function searchVocab(list: Vocab[], raw: string): Vocab[] {
	const q = raw.trim().toLowerCase();
	if (!q) return list;
	const latin = /^[a-z'\- ]+$/.test(q);
	const kana = latin ? romajiToHiragana(q) : katakanaToHiragana(q);
	const hits: { v: Vocab; score: number }[] = [];
	for (const v of list) {
		const readings = v.kana.map(katakanaToHiragana);
		const meanings = meaningParts(v.arti.toLowerCase());
		let score = 0;
		if (v.kanji.includes(q) || readings.includes(kana) || v.romaji.includes(q))
			score = 4;
		else if (meanings.includes(q)) score = 3;
		else if (
			readings.some((r) => r.startsWith(kana)) ||
			v.romaji.some((r) => r.startsWith(q)) ||
			v.kanji.some((k) => k.includes(q))
		)
			score = 2;
		else if (v.arti.toLowerCase().includes(q)) score = 1;
		if (score) hits.push({ v, score });
	}
	return hits.sort((a, b) => b.score - a.score).map((h) => h.v);
}

export function vocabWith(list: Vocab[], ch: string): Vocab[] {
	return list.filter((v) => v.kanji.some((k) => k.includes(ch)));
}

const loading = new Map<VocabLevel, Promise<Vocab[]>>();

export function loadVocab(level: VocabLevel): Promise<Vocab[]> {
	const hit = loading.get(level);
	if (hit) return hit;
	const file = `/data/kotoba/${level}.json`;
	const p = fetch(file)
		.then((r) => {
			if (!r.ok) throw new Error(`${file} ${r.status}`);
			return r.json() as Promise<VocabFile>;
		})
		.then((d) => d.items.map((x) => ({ ...x, level })))
		.catch((e) => {
			loading.delete(level);
			throw e;
		});
	loading.set(level, p);
	return p;
}

export function useVocab(levels: VocabLevel[]): {
	list: Vocab[] | null;
	error: boolean;
} {
	const key = VOCAB_LEVELS.filter((l) => levels.includes(l)).join(",");
	const [state, setState] = useState<{
		key: string;
		list: Vocab[] | null;
		error: boolean;
	}>({ key: "", list: null, error: false });
	useEffect(() => {
		let alive = true;
		const wanted = VOCAB_LEVELS.filter((l) => key.split(",").includes(l));
		Promise.all(wanted.map(loadVocab))
			.then((l) => alive && setState({ key, list: l.flat(), error: false }))
			.catch(() => alive && setState({ key, list: null, error: true }));
		return () => {
			alive = false;
		};
	}, [key]);
	return useMemo(
		() =>
			state.key === key
				? { list: state.list, error: state.error }
				: { list: null, error: false },
		[state, key],
	);
}

import { splitSlots } from "#/lib/jlpt/markup";
import {
	type Item,
	type JlptTest,
	type Pick,
	type Picks,
	type Question,
	SECTION_IDS,
	type SectionId,
	type TestLevel,
} from "#/lib/jlpt/types";

type LevelSpec = {
	label: string;
	file: string;
	minutes: Record<SectionId, number>;
	pass: { total: number; language: number; listening: number };
};

export const LEVELS: Record<TestLevel, LevelSpec> = {
	n5: {
		label: "N5",
		file: "jlpt-n5.json",
		minutes: { "moji-goi": 20, "bunpou-dokkai": 40, choukai: 30 },
		pass: { total: 80, language: 38, listening: 19 },
	},
	n4: {
		label: "N4",
		file: "jlpt-n4-2021-12.json",
		minutes: { "moji-goi": 25, "bunpou-dokkai": 55, choukai: 35 },
		pass: { total: 90, language: 38, listening: 19 },
	},
};

export const assetUrl = (level: TestLevel, path: string) =>
	`/jlpt-${level}/${path}`;

export const SECTIONS: Record<
	SectionId,
	{ label: string; romaji: string; note: string }
> = {
	"moji-goi": {
		label: "Kosakata",
		romaji: "Moji-Goi",
		note: "Cara baca, kanji, dan arti kata.",
	},
	"bunpou-dokkai": {
		label: "Tata bahasa & bacaan",
		romaji: "Bunpou-Dokkai",
		note: "Partikel, susunan kalimat, dan memahami teks.",
	},
	choukai: {
		label: "Menyimak",
		romaji: "Choukai",
		note: "Percakapan pendek. Siapkan suara atau earphone.",
	},
};

const PART_TITLES: Record<SectionId, string[]> = {
	"moji-goi": [
		"Bagaimana cara baca kata bergaris bawah?",
		"Bagaimana menulis kata bergaris bawah?",
		"Kata apa yang cocok untuk mengisi kalimat?",
		"Kalimat mana yang artinya hampir sama?",
		"Kalimat mana yang memakai kata ini dengan tepat?",
	],
	"bunpou-dokkai": [
		"Apa yang cocok untuk mengisi kalimat?",
		"Susun kalimatnya",
		"Isi bagian kosong dalam teks",
		"Baca teks pendek, lalu jawab",
		"Baca karangan, lalu jawab",
		"Cari informasi di selebaran",
	],
	choukai: [
		"Dengarkan, lalu pilih yang harus dilakukan",
		"Dengarkan, lalu pilih jawaban yang tepat",
		"Apa yang dikatakan orang bertanda panah?",
		"Pilih balasan yang paling tepat",
	],
};

export const partTitle = (item: Item) =>
	PART_TITLES[item.section][item.part.number - 1] ?? "";

const loading: Partial<Record<TestLevel, Promise<JlptTest>>> = {};

export function loadTest(level: TestLevel): Promise<JlptTest> {
	const { file } = LEVELS[level];
	loading[level] ??= fetch(assetUrl(level, file))
		.then((r) => {
			if (!r.ok) throw new Error(`${file} ${r.status}`);
			return r.json() as Promise<JlptTest>;
		})
		.catch((e) => {
			delete loading[level];
			throw e;
		});
	return loading[level];
}

export function itemsOf(level: TestLevel, test: JlptTest): Item[] {
	return test.sections.flatMap((s) =>
		s.parts.flatMap((part) =>
			part.questions.map((q) => ({
				id: q.id,
				level,
				section: s.id,
				part,
				q,
				passage: part.passages?.find((p) => p.id === q.passageId) ?? null,
			})),
		),
	);
}

export const isComplete = (q: Question, pick: Pick) =>
	pick.length === (q.order ? q.choices.length : 1);

export function chosen(q: Question, pick: Pick): number | null {
	if (!isComplete(q, pick)) return null;
	const at = q.order && q.text ? (splitSlots(q.text)?.star ?? 0) : 0;
	return pick[at] ?? null;
}

export const isRight = (q: Question, pick: Pick | undefined) =>
	!!pick && chosen(q, pick) === q.answer;

export type Tally = { right: number; total: number };

export function tally(items: Item[], picks: Picks): Tally {
	return {
		right: items.filter((i) => isRight(i.q, picks[i.id])).length,
		total: items.length,
	};
}

export function estimate(level: TestLevel, items: Item[], picks: Picks) {
	const { pass } = LEVELS[level];
	const scaled = (part: Item[], max: number) => {
		const t = tally(part, picks);
		return t.total ? Math.round((t.right / t.total) * max) : 0;
	};
	const language = scaled(
		items.filter((i) => i.section !== "choukai"),
		120,
	);
	const listening = scaled(
		items.filter((i) => i.section === "choukai"),
		60,
	);
	const total = language + listening;
	return {
		language,
		listening,
		total,
		passed:
			total >= pass.total &&
			language >= pass.language &&
			listening >= pass.listening,
	};
}

export const sectionAt = (step: number): SectionId | null =>
	SECTION_IDS[step] ?? null;

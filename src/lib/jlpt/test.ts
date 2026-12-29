import { fromJft, type JftFile } from "#/lib/jlpt/jft";
import { splitSlots } from "#/lib/jlpt/markup";
import {
	type Item,
	JFT_SECTION_IDS,
	type JftSectionId,
	type JftSet,
	type JlptSectionId,
	type JlptTest,
	type Pick,
	type Picks,
	type Question,
	SECTION_IDS,
	type SectionId,
	type TestId,
	type TestLevel,
} from "#/lib/jlpt/types";

type Score = {
	name: string;
	max: number;
	min: number;
	covers: (item: Item) => boolean;
};

type PartTitles = Record<JlptSectionId, string[]>;

// minutes null: the sitting runs on what is left of the previous clock
export type Sitting = { sections: SectionId[]; minutes: number | null };

type LevelSpec = {
	name: string;
	dir: string;
	file: string;
	sections: readonly SectionId[];
	sittings: Sitting[];
	plays: number;
	pass: number;
	scores: Score[];
	grades?: { from: number; label: string }[];
	partTitles: Partial<Record<SectionId, string[]>>;
};

type JlptSpec = Omit<LevelSpec, "name" | "dir" | "sections" | "plays"> & {
	partTitles: PartTitles;
};

export const isListeningSection = (id: SectionId) =>
	id === "choukai" || id === "listening";
export const isListening = (i: Item) => isListeningSection(i.section);
const isReading = (i: Item) =>
	i.section === "bunpou-dokkai" && i.partIndex >= 3;

const LISTENING: Score = {
	name: "Menyimak",
	max: 60,
	min: 19,
	covers: isListening,
};

const BASIC_SCORES: Score[] = [
	{
		name: "Kosakata, tata bahasa, bacaan",
		max: 120,
		min: 38,
		covers: (i) => !isListening(i),
	},
	LISTENING,
];

const SPLIT_SCORES: Score[] = [
	{
		name: "Kosakata, tata bahasa",
		max: 60,
		min: 19,
		covers: (i) => !isListening(i) && !isReading(i),
	},
	{ name: "Bacaan", max: 60, min: 19, covers: isReading },
	LISTENING,
];

const BASIC_TITLES: PartTitles = {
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

const N3_TITLES: PartTitles = {
	"moji-goi": [
		"Bagaimana cara baca kata bergaris bawah?",
		"Bagaimana menulis kata bergaris bawah?",
		"Kata apa yang cocok untuk mengisi kalimat?",
		"Kata mana yang artinya paling dekat?",
		"Kalimat mana yang memakai kata ini dengan tepat?",
	],
	"bunpou-dokkai": [
		"Apa yang cocok untuk mengisi kalimat?",
		"Susun kalimatnya",
		"Isi bagian kosong dalam teks",
		"Baca teks pendek, lalu jawab",
		"Baca teks sedang, lalu jawab",
		"Baca teks panjang, lalu jawab",
		"Cari informasi di pengumuman",
	],
	choukai: [
		"Dengarkan, lalu pilih yang harus dilakukan",
		"Dengarkan, lalu pilih jawaban yang tepat",
		"Apa inti pembicaraannya?",
		"Apa yang dikatakan orang bertanda panah?",
		"Pilih balasan yang paling tepat",
	],
};

const N2_TITLES: PartTitles = {
	"moji-goi": [
		"Bagaimana cara baca kata bergaris bawah?",
		"Bagaimana menulis kata bergaris bawah?",
		"Imbuhan apa yang cocok untuk membentuk kata?",
		"Kata apa yang cocok untuk mengisi kalimat?",
		"Kata mana yang artinya paling dekat?",
		"Kalimat mana yang memakai kata ini dengan tepat?",
	],
	"bunpou-dokkai": [
		"Apa yang cocok untuk mengisi kalimat?",
		"Susun kalimatnya",
		"Isi bagian kosong dalam teks",
		"Baca teks pendek, lalu jawab",
		"Baca teks sedang, lalu jawab",
		"Bandingkan teks A dan B, lalu jawab",
		"Baca teks panjang, lalu jawab",
		"Cari informasi di pengumuman",
	],
	choukai: [
		"Dengarkan, lalu pilih yang harus dilakukan",
		"Dengarkan, lalu pilih jawaban yang tepat",
		"Apa inti pembicaraannya?",
		"Pilih balasan yang paling tepat",
		"Dengarkan percakapan panjang, lalu jawab",
	],
};

const N1_TITLES: PartTitles = {
	"moji-goi": [
		"Bagaimana cara baca kata bergaris bawah?",
		"Kata apa yang cocok untuk mengisi kalimat?",
		"Kata mana yang artinya paling dekat?",
		"Kalimat mana yang memakai kata ini dengan tepat?",
	],
	"bunpou-dokkai": [
		"Apa yang cocok untuk mengisi kalimat?",
		"Susun kalimatnya",
		"Isi bagian kosong dalam teks",
		"Baca teks pendek, lalu jawab",
		"Baca teks sedang, lalu jawab",
		"Baca teks panjang, lalu jawab",
		"Bandingkan teks A dan B, lalu jawab",
		"Pahami pendapat penulis, lalu jawab",
		"Cari informasi di pengumuman",
	],
	choukai: N2_TITLES.choukai,
};

const JLPT: Record<TestLevel, JlptSpec> = {
	n5: {
		file: "jlpt-n5.json",
		sittings: [
			{ sections: ["moji-goi"], minutes: 20 },
			{ sections: ["bunpou-dokkai"], minutes: 40 },
			{ sections: ["choukai"], minutes: 30 },
		],
		pass: 80,
		scores: BASIC_SCORES,
		partTitles: BASIC_TITLES,
	},
	n4: {
		file: "jlpt-n4-2021-12.json",
		sittings: [
			{ sections: ["moji-goi"], minutes: 25 },
			{ sections: ["bunpou-dokkai"], minutes: 55 },
			{ sections: ["choukai"], minutes: 35 },
		],
		pass: 90,
		scores: BASIC_SCORES,
		partTitles: BASIC_TITLES,
	},
	n3: {
		file: "jlpt-n3-2024-07.json",
		sittings: [
			{ sections: ["moji-goi"], minutes: 30 },
			{ sections: ["bunpou-dokkai"], minutes: 70 },
			{ sections: ["choukai"], minutes: 40 },
		],
		pass: 95,
		scores: SPLIT_SCORES,
		partTitles: N3_TITLES,
	},
	n2: {
		file: "jlpt-n2-2023-07.json",
		sittings: [
			{ sections: ["moji-goi", "bunpou-dokkai"], minutes: 105 },
			{ sections: ["choukai"], minutes: 50 },
		],
		pass: 90,
		scores: SPLIT_SCORES,
		partTitles: N2_TITLES,
	},
	n1: {
		file: "jlpt-n1-2024-12.json",
		sittings: [
			{ sections: ["moji-goi", "bunpou-dokkai"], minutes: 110 },
			{ sections: ["choukai"], minutes: 55 },
		],
		pass: 100,
		scores: SPLIT_SCORES,
		partTitles: N1_TITLES,
	},
};

const jlpt = (level: TestLevel): LevelSpec => ({
	...JLPT[level],
	name: `JLPT ${level.toUpperCase()}`,
	dir: `jlpt-${level}`,
	sections: SECTION_IDS,
	plays: 1,
});

const JFT_TITLES: Record<JftSectionId, string[]> = {
	"script-vocabulary": ["Pilih kata atau tulisan yang tepat"],
	"conversation-expression": ["Lengkapi percakapan atau kalimatnya"],
	listening: ["Dengarkan, lalu pilih jawaban yang tepat"],
	reading: ["Baca teksnya, lalu jawab"],
};

const jft = (set: JftSet): LevelSpec => ({
	name: `JFT-Basic ${set.slice(4)}`,
	dir: `jft/${set}`,
	file: `${set}.json`,
	sections: JFT_SECTION_IDS,
	sittings: JFT_SECTION_IDS.map((id, i) => ({
		sections: [id],
		minutes: i === 0 ? 60 : null,
	})),
	plays: 2,
	pass: 200,
	scores: [{ name: "Semua bagian", max: 250, min: 0, covers: () => true }],
	grades: [
		{ from: 200, label: "A2.2" },
		{ from: 175, label: "A2.1" },
		{ from: 145, label: "A1" },
	],
	partTitles: JFT_TITLES,
});

export const LEVELS: Record<TestId, LevelSpec> = {
	n5: jlpt("n5"),
	n4: jlpt("n4"),
	n3: jlpt("n3"),
	n2: jlpt("n2"),
	n1: jlpt("n1"),
	"jft-1": jft("jft-1"),
	"jft-2": jft("jft-2"),
	"jft-3": jft("jft-3"),
	"jft-4": jft("jft-4"),
	"jft-5": jft("jft-5"),
	"jft-6": jft("jft-6"),
};

export const assetUrl = (level: TestId, path: string) =>
	`/${LEVELS[level].dir}/${path}`;

export const SECTIONS: Record<
	SectionId,
	{ label: string; original: string; note: string }
> = {
	"moji-goi": {
		label: "Kosakata",
		original: "Moji-Goi",
		note: "Cara baca, kanji, dan arti kata.",
	},
	"bunpou-dokkai": {
		label: "Tata bahasa & bacaan",
		original: "Bunpou-Dokkai",
		note: "Partikel, susunan kalimat, dan memahami teks.",
	},
	choukai: {
		label: "Menyimak",
		original: "Choukai",
		note: "Percakapan pendek. Siapkan suara atau earphone.",
	},
	"script-vocabulary": {
		label: "Huruf & kosakata",
		original: "Script and Vocabulary",
		note: "Arti kata, cara baca, dan kanji.",
	},
	"conversation-expression": {
		label: "Percakapan & ungkapan",
		original: "Conversation and Expression",
		note: "Melengkapi percakapan dan kalimat.",
	},
	listening: {
		label: "Menyimak",
		original: "Listening",
		note: "Percakapan pendek. Siapkan suara atau earphone.",
	},
	reading: {
		label: "Membaca",
		original: "Reading",
		note: "Memahami surat, pengumuman, dan cerita pendek.",
	},
};

export const partTitle = (item: Item) =>
	LEVELS[item.level].partTitles[item.section]?.[item.partIndex] ?? "";

const loading: Partial<Record<TestId, Promise<JlptTest>>> = {};

const isJft = (level: TestId): level is JftSet => level.startsWith("jft-");

export const parseTest = (level: TestId, data: unknown): JlptTest =>
	isJft(level) ? fromJft(data as JftFile) : (data as JlptTest);

export function loadTest(level: TestId): Promise<JlptTest> {
	const { file } = LEVELS[level];
	loading[level] ??= fetch(assetUrl(level, file))
		.then(async (r) => {
			if (!r.ok) throw new Error(`${file} ${r.status}`);
			return parseTest(level, await r.json());
		})
		.catch((e) => {
			delete loading[level];
			throw e;
		});
	return loading[level];
}

export function itemsOf(level: TestId, test: JlptTest): Item[] {
	return test.sections.flatMap((s) =>
		s.parts.flatMap((part, partIndex) =>
			part.questions.map((q) => ({
				id: q.id,
				level,
				section: s.id,
				part,
				partIndex,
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

export function estimate(level: TestId, items: Item[], picks: Picks) {
	const { pass, grades } = LEVELS[level];
	const scores = LEVELS[level].scores.map(({ name, max, min, covers }) => {
		const t = tally(items.filter(covers), picks);
		const score = t.total ? Math.round((t.right / t.total) * max) : 0;
		return { name, max, min, score };
	});
	const total = scores.reduce((sum, s) => sum + s.score, 0);
	return {
		scores,
		total,
		max: scores.reduce((sum, s) => sum + s.max, 0),
		grade: grades?.find((g) => total >= g.from)?.label ?? null,
		passed: total >= pass && scores.every((s) => s.score >= s.min),
	};
}

export const sittingAt = (level: TestId, step: number): Sitting | null =>
	LEVELS[level].sittings[step] ?? null;

export function clockEnd(level: TestId, step: number): number {
	let end = step + 1;
	while (sittingAt(level, end)?.minutes === null) end++;
	return end;
}

export const questionNumber = (q: Question) =>
	q.subNumber ? `${q.number}-${q.subNumber}` : `${q.number}`;

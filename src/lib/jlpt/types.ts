export const SECTION_IDS = ["moji-goi", "bunpou-dokkai", "choukai"] as const;
export type JlptSectionId = (typeof SECTION_IDS)[number];

export const JFT_SECTION_IDS = [
	"script-vocabulary",
	"conversation-expression",
	"listening",
	"reading",
] as const;
export type JftSectionId = (typeof JFT_SECTION_IDS)[number];

export type SectionId = JlptSectionId | JftSectionId;

export const TEST_LEVELS = ["n5", "n4", "n3", "n2", "n1"] as const;
export type TestLevel = (typeof TEST_LEVELS)[number];

export const JFT_SETS = [
	"jft-1",
	"jft-2",
	"jft-3",
	"jft-4",
	"jft-5",
	"jft-6",
] as const;
export type JftSet = (typeof JFT_SETS)[number];

export type TestId = TestLevel | JftSet;

export type ScriptLine = { speaker: string | null; text: string };

export type Question = {
	id: string;
	number: number;
	subNumber?: number;
	text: string | null;
	choices: string[];
	answer: number;
	order?: number[];
	passageId?: string;
	choicesIn?: "text" | "image" | "audio";
	image?: string | null;
	audio?: string;
	situation?: string;
	script?: ScriptLine[];
	table?: Table;
};

export type Table = { columns: string[]; rows: string[][] };

export type Shop = {
	number: number;
	name: string;
	phone: string;
	items: { day: string; item: string; price: number }[];
};

export type Passage = {
	id: string;
	title?: string;
	author?: string;
	text: string;
	shops?: Shop[];
	table?: Table;
};

export type Part = {
	number: number;
	instruction?: string;
	intro?: string;
	passages?: Passage[];
	example?: Question;
	questions: Question[];
};

export type JlptTest = {
	id: string;
	title: string;
	sections: { id: SectionId; title: string; parts: Part[] }[];
};

export type Item = {
	id: string;
	level: TestId;
	section: SectionId;
	part: Part;
	partIndex: number;
	q: Question;
	passage: Passage | null;
};

export type Pick = number[];
export type Picks = Record<string, Pick>;

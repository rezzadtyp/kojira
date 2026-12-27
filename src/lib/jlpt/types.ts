export const SECTION_IDS = ["moji-goi", "bunpou-dokkai", "choukai"] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export const TEST_LEVELS = ["n5", "n4", "n3"] as const;
export type TestLevel = (typeof TEST_LEVELS)[number];

export type ScriptLine = { speaker: string | null; text: string };

export type Question = {
	id: string;
	number: number;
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
	table?: { columns: string[]; rows: string[][] };
};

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
};

export type Part = {
	number: number;
	instruction: string;
	intro?: string;
	passages?: Passage[];
	example?: Question;
	questions: Question[];
};

export type JlptTest = {
	id: string;
	title: string;
	year: number;
	month: number;
	sections: { id: SectionId; title: string; parts: Part[] }[];
};

export type Item = {
	id: string;
	level: TestLevel;
	section: SectionId;
	part: Part;
	q: Question;
	passage: Passage | null;
};

export type Pick = number[];
export type Picks = Record<string, Pick>;

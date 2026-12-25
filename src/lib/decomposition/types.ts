export type ComponentRole = "radical" | "component" | "phonetic";

export type KanjiComponent = {
	id: string;
	character: string;
	variantOf?: string;
	role: ComponentRole;
	meaningId: string | null;
	meaningEn?: string;
	strokeIndices?: number[];
	isClickable: boolean;
	parts?: KanjiComponent[];
};

export type DecompositionSource = "curated" | "ids" | "kanjivg";

export type KanjiDecomposition = {
	kanji: string;
	components: KanjiComponent[];
	mnemonicId: string | null;
	readingMnemonicId?: string;
	source: DecompositionSource;
	verified: boolean;
};

export type CuratedEntry = {
	components?: {
		character: string;
		meaningId?: string;
		role?: ComponentRole;
	}[];
	mnemonicId?: string;
	readingMnemonicId?: string;
	verified?: boolean;
};

export type ElementNode = {
	element: string | null;
	original: string | null;
	radical: boolean;
	phon: boolean;
	part: boolean;
	strokes: number[];
	children: ElementNode[];
};

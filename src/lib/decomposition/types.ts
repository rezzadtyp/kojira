// Kanji decomposition: the components a kanji is built from, with Indonesian glosses and mnemonics.

export type ComponentRole = "radical" | "component" | "phonetic";

export type KanjiComponent = {
	/** Stable within one kanji: `<kanji>:<path>`, e.g. "教:0" or "教:0.1" for a part of a part. */
	id: string;
	character: string;
	/** The full form this is a variant of, e.g. 攵 → 攴, 氵 → 水. */
	variantOf?: string;
	role: ComponentRole;
	/** Indonesian gloss; null when none is known yet. */
	meaningId: string | null;
	/** English gloss, only when there is no Indonesian one. */
	meaningEn?: string;
	/** 1-based KanjiVG stroke numbers covered by this component. */
	strokeIndices?: number[];
	/** True when the component page lists other kanji built with it. */
	isClickable: boolean;
	/** Smaller components inside this one (one level). */
	parts?: KanjiComponent[];
};

export type DecompositionSource = "curated" | "ids" | "kanjivg";

export type KanjiDecomposition = {
	kanji: string;
	/** Top-level components; empty for a kanji that is not split further. */
	components: KanjiComponent[];
	/** Indonesian meaning mnemonic; null when none has been written yet. */
	mnemonicId: string | null;
	/** Indonesian reading hook (on'yomi / kun'yomi), when there is one. */
	readingMnemonicId?: string;
	source: DecompositionSource;
	/** True once a person has reviewed the components and mnemonics. */
	verified: boolean;
};

/** Curated override for one kanji (src/data/curated/decomposition.json). */
export type CuratedEntry = {
	/** Replaces the KanjiVG split; strokes are still taken from KanjiVG when the character matches. */
	components?: {
		character: string;
		meaningId?: string;
		role?: ComponentRole;
	}[];
	mnemonicId?: string;
	readingMnemonicId?: string;
	verified?: boolean;
};

/** One element group of a KanjiVG file. */
export type ElementNode = {
	element: string | null;
	original: string | null;
	radical: boolean;
	phon: boolean;
	part: boolean;
	strokes: number[];
	children: ElementNode[];
};

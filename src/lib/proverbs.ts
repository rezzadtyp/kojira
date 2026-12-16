import kotowaza, { type Proverb } from "kotowaza";

export type { Proverb };

/** Proverbs (peribahasa) whose Japanese text contains the kanji. */
export function proverbsWith(ch: string, max = 4): Proverb[] {
	return kotowaza
		.all()
		.filter((p) => p.japanese.includes(ch))
		.slice(0, max);
}

/** Every proverb, for the flashcard deck. */
export function allProverbs(): Proverb[] {
	return kotowaza.all();
}

// Drafts candidate Indonesian mnemonics from component glosses and readings. The output is a
// starting point for a human editor: always unverified, never shown to learners as reviewed.
import type { KanjiDecomposition } from "#/lib/decomposition/types";

export type DraftInput = {
	decomposition: KanjiDecomposition;
	/** The kanji's Indonesian meaning. */
	meaning: string;
	/** On'yomi of the kanji, katakana. */
	on: string[];
	/** On'yomi of a component, katakana; empty when it is not a kanji. */
	componentOn: (c: string) => string[];
};

export type Draft = {
	mnemonicId: string | null;
	readingMnemonicId: string | null;
	verified: false;
};

/**
 * Meaning draft: "<gloss> (<char>) dan <gloss> (<char>): <meaning>."
 * Reading draft, only when it is true: a component that shares an on'yomi with the kanji,
 * preferring the one KanjiVG marks as phonetic ("青 dibaca セイ, dan 晴 juga dibaca セイ").
 */
export function draftMnemonic(input: DraftInput): Draft {
	const { decomposition: d, meaning } = input;
	const named = d.components.filter((c) => c.meaningId);
	const mnemonicId =
		named.length >= 2 && named.length === d.components.length && meaning
			? `${joinId(named.map((c) => `${c.meaningId} (${c.character})`))}: ${meaning}.`
			: null;

	let readingMnemonicId: string | null = null;
	const sorted = [...d.components].sort(
		(a, b) => Number(b.role === "phonetic") - Number(a.role === "phonetic"),
	);
	for (const c of sorted) {
		const shared = input
			.componentOn(c.character)
			.find((r) => input.on.includes(r));
		if (shared) {
			readingMnemonicId = `${c.character} dibaca ${shared}, dan ${d.kanji} juga dibaca ${shared}.`;
			break;
		}
	}
	return {
		mnemonicId: capitalize(mnemonicId),
		readingMnemonicId,
		verified: false,
	};
}

function joinId(xs: string[]): string {
	if (xs.length <= 2) return xs.join(" dan ");
	return `${xs.slice(0, -1).join(", ")}, dan ${xs[xs.length - 1]}`;
}

const capitalize = (s: string | null) =>
	s ? s.charAt(0).toUpperCase() + s.slice(1) : null;

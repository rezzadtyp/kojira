import type { KanjiDecomposition } from "#/lib/decomposition/types";

export type DraftInput = {
	decomposition: KanjiDecomposition;
	meaning: string;
	on: string[];
	componentOn: (c: string) => string[];
};

export type Draft = {
	mnemonicId: string | null;
	readingMnemonicId: string | null;
	verified: false;
};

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

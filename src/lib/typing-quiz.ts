import { shuffled } from "#/lib/choice-quiz";
import { type KanaScript, sameKana, typeKana } from "#/lib/kana-input";
import { meaningParts, type Vocab, vocabId } from "#/lib/vocab";

export type TypingKind = "bacaan" | "arti";
export type TypingQuestion = { v: Vocab; kind: TypingKind };

export const canType = (v: Vocab, kind: TypingKind) =>
	!v.kana.some((k) => k.includes("〜")) &&
	(kind === "arti" || v.kanji.length > 0);

export function buildTyping(
	list: Vocab[],
	n: number,
	kind: TypingKind,
	rand: () => number = Math.random,
): TypingQuestion[] {
	return shuffled(
		list.filter((v) => canType(v, kind)),
		rand,
	)
		.slice(0, n)
		.map((v) => ({ v, kind }));
}

export const scriptOf = (v: Vocab): KanaScript =>
	/^[ァ-ヶー]+$/.test(v.kana[0] ?? "") ? "katakana" : "hiragana";

export function isRight(
	{ v, kind }: TypingQuestion,
	typed: string,
	list: Vocab[] = [],
): boolean {
	const answer = typeKana(typed.trim(), { final: true });
	if (!answer) return false;
	const fits = (x: Vocab) =>
		x.kana.some((k) => sameKana(k, answer)) || x.kanji.includes(answer);
	if (kind === "bacaan") return v.kana.some((k) => sameKana(k, answer));
	if (fits(v)) return true;
	const meanings = new Set(meaningParts(v.arti.toLowerCase()));
	return list.some(
		(x) =>
			vocabId(x) !== vocabId(v) &&
			fits(x) &&
			meaningParts(x.arti.toLowerCase()).some((m) => meanings.has(m)),
	);
}

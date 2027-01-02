import { type ChoiceQuestion, shuffled } from "#/lib/choice-quiz";
import { KANA, type Kana, lookalikes, type Script } from "#/lib/kana";
import {
	KANA_WORDS,
	type KanaCard,
	type KanaWord,
	kanaWord,
	lettersOf,
} from "#/lib/kana-words";

export type KanaKind = "tunggal" | "gabungan" | "kata";
export const KANA_KINDS: KanaKind[] = ["tunggal", "gabungan", "kata"];

const OPTIONS = 4;
const MAX_LOOKALIKES = 2;

export function kanaKindOf(k: KanaCard): KanaKind {
	if (k.group === "kata") return "kata";
	return k.group === "yoon" ? "gabungan" : "tunggal";
}

export function kanaPool(scripts: Script[], kinds: KanaKind[]): KanaCard[] {
	return [...KANA, ...KANA_WORDS].filter(
		(k) => scripts.includes(k.script) && kinds.includes(kanaKindOf(k)),
	);
}

// を is spelled "wo" but read "o", so the two may not appear together.
const sound = (k: KanaCard) => (k.romaji === "wo" ? "o" : k.romaji);

/** Kana easily mixed up with `k`, never sounding like it, look-alikes first. */
function similarKana(k: Kana, rand: () => number): Kana[] {
	const others = shuffled(
		KANA.filter(
			(d) =>
				d.script === k.script &&
				kanaKindOf(d) === kanaKindOf(k) &&
				sound(d) !== sound(k),
		),
		rand,
	);
	const alike = new Set(lookalikes(k.c).map((x) => x.c));
	return [
		...others.filter((d) => alike.has(d.c)).slice(0, MAX_LOOKALIKES),
		...others.filter((d) => d.row === k.row || d.col === k.col),
	];
}

/** Misreadings of a word: each one gets a single letter wrong, first and second in turn. */
function misreadings(word: KanaWord, rand: () => number): KanaWord[] {
	const [first, second] = lettersOf(word.c);
	const usable = (d: Kana) => d.romaji !== "wo";
	const firsts = similarKana(first, rand)
		.filter((d) => usable(d) && d.romaji !== "n")
		.map((d) => kanaWord(d, second));
	const seconds = similarKana(second, rand)
		.filter(usable)
		.map((d) => kanaWord(first, d));
	const [a, b] = rand() < 0.5 ? [firsts, seconds] : [seconds, firsts];
	return a.flatMap((w, i) => (b[i] ? [w, b[i]] : [w]));
}

export function makeKanaQuestion(
	k: KanaCard,
	rand: () => number = Math.random,
): ChoiceQuestion<KanaCard> {
	const candidates: KanaCard[] =
		k.group === "kata" ? misreadings(k, rand) : similarKana(k, rand);
	const picked: KanaCard[] = [];
	const heard = new Set([sound(k)]);
	for (const d of candidates) {
		if (picked.length === OPTIONS - 1) break;
		if (heard.has(sound(d))) continue;
		heard.add(sound(d));
		picked.push(d);
	}
	const options = shuffled([k, ...picked], rand);
	return { k, type: "bacaan", options, answer: options.indexOf(k) };
}

/** Takes the kinds in turn, so the larger ones do not crowd out the rest. */
export function buildKanaQuiz(
	pool: KanaCard[],
	n: number,
	rand: () => number = Math.random,
): ChoiceQuestion<KanaCard>[] {
	const mixed = shuffled(pool, rand);
	const byKind = KANA_KINDS.map((kind) =>
		mixed.filter((k) => kanaKindOf(k) === kind),
	);
	const longest = Math.max(...byKind.map((ks) => ks.length));
	const inTurn = Array.from({ length: longest }, (_, i) =>
		byKind.flatMap((ks) => ks[i] ?? []),
	).flat();
	return shuffled(inTurn.slice(0, n), rand).map((k) =>
		makeKanaQuestion(k, rand),
	);
}

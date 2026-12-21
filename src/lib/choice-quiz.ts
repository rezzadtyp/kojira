// Multiple-choice kanji quiz: random kanji from the chosen JLPT levels,
// each with three wrong options that cannot also be read as right. Pure.
import { idMeaning, type JlptKey, type Kanji, LEVEL_NUM } from "#/lib/kanji";

/** What a question shows and what the learner picks. */
export type ChoiceType = "arti" | "kanji" | "bacaan";
export const CHOICE_TYPES: ChoiceType[] = ["arti", "kanji", "bacaan"];
export type LevelKey = Exclude<JlptKey, "other">;
export const CHOICE_LEVELS: LevelKey[] = ["n5", "n4", "n3", "n2", "n1"];

export type ChoiceQuestion = {
	k: Kanji;
	type: ChoiceType;
	/** Four kanji; the option text depends on the type. */
	options: Kanji[];
	/** Index of `k` in `options`. */
	answer: number;
};

const OPTIONS = 4;

/** Every meaning word of a kanji, lowercased: Indonesian if curated, else English. */
function meaningSet(k: Kanji): Set<string> {
	const words = idMeaning(k.c) ?? k.en;
	return new Set(words.map((w) => w.trim().toLowerCase()));
}

/** Every reading of a kanji in hiragana: on-yomi, kun-yomi with and without okurigana. */
export function readingSet(k: Kanji): Set<string> {
	const out = new Set<string>(k.on);
	for (const r of k.kun) {
		const bare = r.replace(/-/g, "");
		out.add(bare.replace(".", ""));
		out.add(bare.split(".")[0] ?? bare);
	}
	if (k.pr) out.add(k.pr);
	return out;
}

const overlaps = (a: Set<string>, b: Set<string>) => {
	for (const x of a) if (b.has(x)) return true;
	return false;
};

/**
 * Could `d` be picked as a correct answer to a question about `k`? Then it cannot be a wrong option.
 * - Meaning questions: the two share a meaning word.
 * - Reading questions: either's main reading is one of the other's readings.
 */
export function confusable(k: Kanji, d: Kanji, type: ChoiceType): boolean {
	if (d.c === k.c) return true;
	if (type === "bacaan") {
		return (
			!d.pr || readingSet(k).has(d.pr) || (!!k.pr && readingSet(d).has(k.pr))
		);
	}
	return overlaps(meaningSet(k), meaningSet(d));
}

export function shuffled<T>(xs: T[], rand: () => number = Math.random): T[] {
	const a = [...xs];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[a[i], a[j]] = [a[j] as T, a[i] as T];
	}
	return a;
}

/** Kanji in the chosen levels that a question can be asked about. */
export function choicePool(list: Kanji[], levels: LevelKey[]): Kanji[] {
	const nums = new Set(levels.map((l) => LEVEL_NUM[l]));
	return list.filter((k) => k.jl != null && nums.has(k.jl) && !!k.pr);
}

/**
 * One question about `k`. Wrong options come from the same JLPT level when it has enough,
 * else from the whole pool. For "pick the kanji", ones with a stroke count close to the
 * answer are preferred, so the shape alone does not give it away.
 * Null if not enough distinct options exist.
 */
export function makeQuestion(
	k: Kanji,
	type: ChoiceType,
	pool: Kanji[],
	rand: () => number = Math.random,
): ChoiceQuestion | null {
	const ok = (d: Kanji) => !confusable(k, d, type);
	const sameLevel = pool.filter((d) => d.jl === k.jl && ok(d));
	let candidates =
		sameLevel.length >= OPTIONS * 3 ? sameLevel : pool.filter(ok);
	const strokes = k.s;
	if (type === "kanji" && strokes != null) {
		const gap = (d: Kanji) => Math.abs((d.s ?? 99) - strokes);
		const near = shuffled(candidates, rand).sort((a, b) => gap(a) - gap(b));
		candidates = near.slice(0, Math.max(OPTIONS * 3, 12));
	}

	// The wrong options must also differ from each other in what is shown.
	const shown = (d: Kanji) =>
		type === "bacaan" ? (d.pr ?? "") : type === "kanji" ? d.c : meaningKey(d);
	const picked: Kanji[] = [];
	const seen = new Set([shown(k)]);
	for (const d of shuffled(candidates, rand)) {
		if (picked.length === OPTIONS - 1) break;
		if (seen.has(shown(d))) continue;
		if (picked.some((p) => confusable(p, d, type))) continue;
		seen.add(shown(d));
		picked.push(d);
	}
	if (picked.length < OPTIONS - 1) return null;
	const options = shuffled([k, ...picked], rand);
	return { k, type, options, answer: options.indexOf(k) };
}

function meaningKey(k: Kanji): string {
	return [...meaningSet(k)].slice(0, 3).join(",");
}

/**
 * `n` questions on distinct random kanji (uniform; study history plays no part).
 * `types` is the set to draw from per question; with several it is mixed.
 */
export function buildQuiz(
	pool: Kanji[],
	n: number,
	types: ChoiceType[],
	rand: () => number = Math.random,
): ChoiceQuestion[] {
	const out: ChoiceQuestion[] = [];
	for (const k of shuffled(pool, rand)) {
		if (out.length === n) break;
		const type = types[Math.floor(rand() * types.length)] ?? "arti";
		const q = makeQuestion(k, type, pool, rand);
		if (q) out.push(q);
	}
	return out;
}

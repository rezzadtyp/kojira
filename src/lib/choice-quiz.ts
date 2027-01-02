import type { KanaCard } from "#/lib/kana-words";
import { idMeaning, type JlptKey, type Kanji, LEVEL_NUM } from "#/lib/kanji";
import { meaningParts, type Vocab, vocabId, vocabWord } from "#/lib/vocab";

export type ChoiceType = "arti" | "kanji" | "bacaan";
export const CHOICE_TYPES: ChoiceType[] = ["arti", "kanji", "bacaan"];
export type LevelKey = Exclude<JlptKey, "other">;
export const CHOICE_LEVELS: LevelKey[] = ["n5", "n4", "n3", "n2", "n1"];

export type ChoiceItem = Kanji | Vocab;
export const isVocab = (x: ChoiceItem | KanaCard): x is Vocab => "kana" in x;
export const itemId = (x: ChoiceItem | KanaCard) =>
	isVocab(x) ? `${x.level}${vocabId(x)}` : x.c;

export type ChoiceQuestion<T extends ChoiceItem | KanaCard = Kanji> = {
	k: T;
	type: ChoiceType;
	options: T[];
	answer: number;
};

const OPTIONS = 4;

const meaningCache = new WeakMap<ChoiceItem, Set<string>>();

function meaningSet(k: ChoiceItem): Set<string> {
	const hit = meaningCache.get(k);
	if (hit) return hit;
	const words = isVocab(k) ? meaningParts(k.arti) : (idMeaning(k.c) ?? k.en);
	const out = new Set(
		words.map((w) => {
			const word = w.trim().toLowerCase();
			return isVocab(k) ? word.replace(/^untuk /, "") : word;
		}),
	);
	meaningCache.set(k, out);
	return out;
}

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

function vocabConfusable(k: Vocab, d: Vocab, type: ChoiceType): boolean {
	if (itemId(k) === itemId(d)) return true;
	if (type === "bacaan" && !d.kanji.length) return true;
	return (
		k.kanji.some((w) => d.kanji.includes(w)) ||
		k.kana.some((r) => d.kana.includes(r)) ||
		overlaps(meaningSet(k), meaningSet(d))
	);
}

export function confusable(
	k: ChoiceItem,
	d: ChoiceItem,
	type: ChoiceType,
): boolean {
	if (isVocab(k) || isVocab(d))
		return !isVocab(k) || !isVocab(d) || vocabConfusable(k, d, type);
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

export function choicePool(list: Kanji[], levels: LevelKey[]): Kanji[] {
	const nums = new Set(levels.map((l) => LEVEL_NUM[l]));
	return list.filter((k) => k.jl != null && nums.has(k.jl) && !!k.pr);
}

export function canAsk(k: ChoiceItem, type: ChoiceType): boolean {
	return !isVocab(k) || type !== "bacaan" || k.kanji.length > 0;
}

const levelOf = (x: ChoiceItem) => (isVocab(x) ? LEVEL_NUM[x.level] : x.jl);

function shapeGap(k: ChoiceItem, type: ChoiceType) {
	if (!isVocab(k)) {
		const strokes = k.s;
		if (type !== "kanji" || strokes == null) return null;
		return (d: ChoiceItem) =>
			isVocab(d) ? 99 : Math.abs((d.s ?? 99) - strokes);
	}
	if (type === "arti") return null;
	const face = (v: Vocab) =>
		type === "bacaan" ? (v.kana[0] ?? "") : vocabWord(v);
	const mine = face(k);
	const tail = (s: string) => (/[ぁ-ん]$/.test(s) ? s.slice(-1) : "");
	return (d: ChoiceItem) => {
		if (!isVocab(d)) return 99;
		return (
			Math.abs(face(d).length - mine.length) +
			(tail(vocabWord(d)) === tail(vocabWord(k)) ? 0 : 3) +
			(d.kanji.length > 0 === k.kanji.length > 0 ? 0 : 3)
		);
	};
}

function shownText(d: ChoiceItem, type: ChoiceType): string {
	if (type === "arti") return meaningKey(d);
	if (isVocab(d)) return type === "bacaan" ? (d.kana[0] ?? "") : vocabWord(d);
	return type === "bacaan" ? (d.pr ?? "") : d.c;
}

export function makeQuestion<T extends ChoiceItem>(
	k: T,
	type: ChoiceType,
	pool: T[],
	rand: () => number = Math.random,
): ChoiceQuestion<T> | null {
	if (!canAsk(k, type)) return null;
	const ok = (d: T) => !confusable(k, d, type);
	const sameLevel = pool.filter((d) => levelOf(d) === levelOf(k) && ok(d));
	let candidates =
		sameLevel.length >= OPTIONS * 3 ? sameLevel : pool.filter(ok);
	const gap = shapeGap(k, type);
	if (gap) {
		const near = shuffled(candidates, rand)
			.map((d) => ({ d, by: gap(d) }))
			.sort((a, b) => a.by - b.by)
			.map((x) => x.d);
		candidates = near.slice(0, Math.max(OPTIONS * 3, 12));
	}

	const shown = (d: T) => shownText(d, type);
	const picked: T[] = [];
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

function meaningKey(k: ChoiceItem): string {
	return [...meaningSet(k)].slice(0, 3).join(",");
}

export function buildQuiz<T extends ChoiceItem>(
	pool: T[],
	n: number,
	types: ChoiceType[],
	rand: () => number = Math.random,
): ChoiceQuestion<T>[] {
	const out: ChoiceQuestion<T>[] = [];
	for (const k of shuffled(pool, rand)) {
		if (out.length === n) break;
		const fit = types.filter((t) => canAsk(k, t));
		const type = fit[Math.floor(rand() * fit.length)];
		if (!type) continue;
		const q = makeQuestion(k, type, pool, rand);
		if (q) out.push(q);
	}
	return out;
}

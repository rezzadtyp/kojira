import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
	buildQuiz,
	CHOICE_LEVELS,
	CHOICE_TYPES,
	choicePool,
	confusable,
	makeQuestion,
} from "#/lib/choice-quiz";
import type { Kanji } from "#/lib/kanji";

const LIST: Kanji[] = JSON.parse(
	readFileSync(join(import.meta.dir, "../public/data/kanji.json"), "utf8"),
).kanji;
const byChar = new Map(LIST.map((k) => [k.c, k]));
const K = (c: string) => byChar.get(c)!;

/** Small seeded generator so failures can be replayed. */
function rng(seed: number) {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 2 ** 32;
	};
}

describe("choice quiz pool", () => {
	test("only takes kanji from the chosen levels", () => {
		const n5 = choicePool(LIST, ["n5"]);
		expect(n5.length).toBeGreaterThan(50);
		expect(n5.every((k) => k.jl === 5)).toBe(true);
		const mixed = choicePool(LIST, ["n4", "n2"]);
		expect(new Set(mixed.map((k) => k.jl))).toEqual(new Set([4, 2]));
	});

	test("a quiz has the asked length and distinct kanji", () => {
		const pool = choicePool(LIST, ["n5"]);
		const qs = buildQuiz(pool, 30, CHOICE_TYPES, rng(1));
		expect(qs.length).toBe(30);
		expect(new Set(qs.map((q) => q.k.c)).size).toBe(30);
		expect(qs.every((q) => q.k.jl === 5)).toBe(true);
	});
});

describe("choice quiz options", () => {
	test("same-sound and same-meaning kanji are never wrong options", () => {
		expect(confusable(K("日"), K("日"), "arti")).toBe(true);
		// 川 is read せん, which is also a reading of 山.
		expect(confusable(K("山"), K("川"), "bacaan")).toBe(true);
		expect(confusable(K("山"), K("日"), "bacaan")).toBe(false);
	});

	test("every question has four distinct options, one right and none confusable", () => {
		for (const level of CHOICE_LEVELS) {
			const pool = choicePool(LIST, [level]);
			for (const type of CHOICE_TYPES) {
				const r = rng(level.charCodeAt(1) * 7 + type.length);
				for (const k of pool.slice(0, 120)) {
					const q = makeQuestion(k, type, pool, r);
					expect(q).not.toBeNull();
					if (!q) continue;
					expect(q.options.length).toBe(4);
					expect(new Set(q.options.map((o) => o.c)).size).toBe(4);
					expect(q.options[q.answer]?.c).toBe(k.c);
					for (const o of q.options)
						if (o !== k) expect(confusable(k, o, type)).toBe(false);
					if (type === "bacaan")
						expect(new Set(q.options.map((o) => o.pr)).size).toBe(4);
				}
			}
		}
	});

	test("wrong options come from the same level", () => {
		const pool = choicePool(LIST, CHOICE_LEVELS);
		const r = rng(5);
		for (const k of pool.filter((k) => k.jl === 4).slice(0, 40)) {
			const q = makeQuestion(k, "arti", pool, r)!;
			expect(q.options.every((o) => o.jl === 4)).toBe(true);
		}
	});

	test("the right answer lands in every position", () => {
		const pool = choicePool(LIST, ["n5", "n4"]);
		const at = new Set(
			buildQuiz(pool, 40, CHOICE_TYPES, rng(9)).map((q) => q.answer),
		);
		expect(at).toEqual(new Set([0, 1, 2, 3]));
	});
});

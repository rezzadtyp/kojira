import { describe, expect, test } from "bun:test";
import { kanaOf } from "#/lib/kana";
import {
	buildKanaQuiz,
	KANA_KINDS,
	kanaKindOf,
	kanaPool,
	makeKanaQuestion,
} from "#/lib/kana-quiz";
import { KANA_WORDS } from "#/lib/kana-words";
import { kanaToRomaji } from "#/lib/romaji";

function rng(seed: number) {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 2 ** 32;
	};
}

describe("kana quiz pool", () => {
	test("single and combined kana are separate types", () => {
		const single = kanaPool(["hiragana"], ["tunggal"]);
		const combined = kanaPool(["hiragana"], ["gabungan"]);
		expect(single.length).toBe(71);
		expect(single.every((k) => k.c.length === 1)).toBe(true);
		expect(combined.length).toBe(33);
		expect(combined.every((k) => k.c.length === 2)).toBe(true);
		expect(combined.map((k) => k.c)).toContain("きゃ");
	});

	test("only takes the chosen scripts", () => {
		const kata = kanaPool(["katakana"], ["tunggal", "gabungan"]);
		expect(kata.length).toBe(104);
		expect(kata.every((k) => k.script === "katakana")).toBe(true);
		expect(
			kanaPool(["hiragana", "katakana"], ["tunggal", "gabungan"]).length,
		).toBe(208);
	});

	test("a quiz has the asked length and distinct kana", () => {
		const qs = buildKanaQuiz(kanaPool(["hiragana"], ["gabungan"]), 30, rng(1));
		expect(qs.length).toBe(30);
		expect(new Set(qs.map((q) => q.k.c)).size).toBe(30);
	});
});

describe("kana words", () => {
	test("are distinct two-letter words, enough for the longest session", () => {
		for (const script of ["hiragana", "katakana"] as const) {
			const words = kanaPool([script], ["kata"]).map((k) => k.c);
			expect(words.length).toBeGreaterThanOrEqual(30);
			expect(new Set(words).size).toBe(words.length);
		}
		expect(KANA_WORDS.find((w) => w.c === "かり")?.romaji).toBe("kari");
		for (const w of KANA_WORDS) {
			expect(w.c.length).toBe(2);
			expect(w.romaji).toBe(kanaToRomaji(w.c));
		}
	});

	test("wrong options misread exactly one letter", () => {
		const r = rng(11);
		for (const w of KANA_WORDS)
			for (const o of makeKanaQuestion(w, r).options)
				if (o !== w)
					expect([...o.c].filter((c, i) => c !== w.c[i]).length).toBe(1);
	});

	test("both letters are tested, not just one of them", () => {
		const r = rng(13);
		for (const w of KANA_WORDS) {
			const wrong = makeKanaQuestion(w, r).options.filter((o) => o !== w);
			expect(wrong.some((o) => o.c[0] !== w.c[0])).toBe(true);
			expect(wrong.some((o) => o.c[1] !== w.c[1])).toBe(true);
		}
	});

	test("a mixed quiz holds every type equally", () => {
		const qs = buildKanaQuiz(kanaPool(["hiragana"], KANA_KINDS), 30, rng(2));
		for (const kind of KANA_KINDS)
			expect(qs.filter((q) => kanaKindOf(q.k) === kind).length).toBe(10);
	});
});

describe("kana quiz options", () => {
	test("every kana gets four different romaji of its own script and type", () => {
		const r = rng(3);
		for (const k of kanaPool(
			["hiragana", "katakana"],
			KANA_KINDS,
		))
			for (let i = 0; i < 20; i++) {
				const q = makeKanaQuestion(k, r);
				expect(q.options[q.answer]).toBe(k);
				expect(new Set(q.options.map((o) => o.romaji)).size).toBe(4);
				expect(q.options.every((o) => o.script === k.script)).toBe(true);
				expect(q.options.every((o) => o.c.length === k.c.length)).toBe(true);
			}
	});

	test("を and お never share a question, because both are read o", () => {
		const r = rng(7);
		for (let i = 0; i < 200; i++) {
			const wo = makeKanaQuestion(kanaOf("を")!, r).options.map((o) => o.c);
			const o = makeKanaQuestion(kanaOf("お")!, r).options.map((o) => o.c);
			expect(wo).not.toContain("お");
			expect(o).not.toContain("を");
		}
	});

	test("a look-alike is always offered when there is one", () => {
		const r = rng(5);
		for (let i = 0; i < 20; i++)
			expect(
				makeKanaQuestion(kanaOf("シ")!, r).options.map((o) => o.c),
			).toContain("ツ");
	});

	test("the right answer lands in every position", () => {
		const pool = kanaPool(["hiragana"], ["tunggal"]);
		const at = new Set(buildKanaQuiz(pool, 40, rng(9)).map((q) => q.answer));
		expect(at).toEqual(new Set([0, 1, 2, 3]));
	});
});

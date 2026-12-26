import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
	buildQuiz,
	CHOICE_TYPES,
	confusable,
	itemId,
	makeQuestion,
} from "#/lib/choice-quiz";
import {
	meaningParts,
	searchVocab,
	VOCAB_LEVELS,
	type Vocab,
	type VocabFile,
	vocabId,
	vocabWith,
	vocabWord,
} from "#/lib/vocab";

const FILES = VOCAB_LEVELS.map(
	(l): VocabFile =>
		JSON.parse(
			readFileSync(
				join(import.meta.dir, `../public/data/kotoba/${l}.json`),
				"utf8",
			),
		),
);
const ALL: Vocab[] = FILES.flatMap((f) =>
	f.items.map((x) => ({ ...x, level: f.level })),
);
const find = (word: string) => ALL.find((v) => vocabWord(v) === word)!;

function rng(seed: number) {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 2 ** 32;
	};
}

describe("kotoba data", () => {
	test("every level has words and a true count", () => {
		for (const f of FILES) {
			expect(f.items.length).toBeGreaterThan(300);
			expect(f.count).toBe(f.items.length);
		}
	});

	test("no empty fields and no unsplit forms", () => {
		const bad = ALL.filter(
			(v) =>
				!v.arti ||
				!v.kana.length ||
				v.romaji.length !== v.kana.length ||
				[...v.kana, ...v.kanji, ...v.romaji].some(
					(s) => !s || /[、,/·()（）=]/.test(s),
				),
		);
		expect(bad).toEqual([]);
	});

	test("a word appears once, at its easiest level", () => {
		const level = new Map<string, string>();
		const repeated: string[] = [];
		for (const v of ALL)
			for (const k of v.kanji.length ? v.kanji : [""])
				for (const r of v.kana) {
					const key = `${k}|${r}`;
					if (level.has(key) && level.get(key) !== v.level) repeated.push(key);
					level.set(key, v.level);
				}
		expect(repeated).toEqual([]);
		expect(new Set(ALL.map((v) => v.level + vocabId(v))).size).toBe(ALL.length);
	});

	test("other languages are kept", () => {
		expect(find("会う").artiByLocale).toEqual({
			en: "to meet, to encounter",
			es: "encontrar, reunirse",
			pt: "encontrar, encontrar-se",
			fr: "rencontrer",
		});
	});
});

describe("kotoba search", () => {
	test("finds a word by kanji, kana, romaji and meaning", () => {
		for (const q of ["会う", "あう", "au", "bertemu"])
			expect(searchVocab(ALL, q).slice(0, 5).map(vocabWord)).toContain("会う");
		expect(vocabWord(searchVocab(ALL, "ほてる")[0]!)).toBe("ホテル");
		expect(searchVocab(ALL, "zzzz")).toEqual([]);
	});

	test("lists words with a kanji, easiest first", () => {
		const words = vocabWith(ALL, "会");
		expect(words.every((v) => v.kanji.some((k) => k.includes("会")))).toBe(
			true,
		);
		const at = words.map((v) => VOCAB_LEVELS.indexOf(v.level));
		expect(at).toEqual([...at].sort());
	});

	test("commas inside brackets do not split a meaning", () => {
		expect(meaningParts("untung, (politik, ekonomi) bunga")).toEqual([
			"untung",
			"(politik, ekonomi) bunga",
		]);
	});
});

describe("kotoba quiz", () => {
	for (const level of VOCAB_LEVELS)
		test(`${level}: four distinct options, one right and none confusable`, () => {
			const pool = ALL.filter((v) => v.level === level);
			for (const type of CHOICE_TYPES) {
				const r = rng(type.length + level.charCodeAt(1));
				for (const v of pool.slice(0, 80)) {
					const q = makeQuestion(v, type, pool, r);
					if (type === "bacaan" && !v.kanji.length) {
						expect(q).toBeNull();
						continue;
					}
					expect(q?.options.length).toBe(4);
					if (!q) continue;
					expect(new Set(q.options.map(itemId)).size).toBe(4);
					expect(q.options[q.answer]).toBe(v);
					for (const o of q.options) {
						expect(o.level).toBe(level);
						if (o !== v) expect(confusable(v, o, type)).toBe(false);
					}
				}
			}
		});

	test("a mixed quiz has the asked length", () => {
		const pool = ALL.filter((v) => v.level === "n5");
		expect(buildQuiz(pool, 30, CHOICE_TYPES, rng(3)).length).toBe(30);
		expect(buildQuiz(pool, 30, ["bacaan"], rng(3)).length).toBe(30);
	});
});

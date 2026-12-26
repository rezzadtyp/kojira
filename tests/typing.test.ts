import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { keysFor, sameKana, typeKana } from "#/lib/kana-input";
import { buildTyping, isRight, scriptOf } from "#/lib/typing-quiz";
import { VOCAB_LEVELS, type Vocab, vocabWord } from "#/lib/vocab";

const ALL: Vocab[] = VOCAB_LEVELS.flatMap((level) =>
	JSON.parse(
		readFileSync(
			join(import.meta.dir, `../public/data/kotoba/${level}.json`),
			"utf8",
		),
	).items.map((x: Vocab) => ({ ...x, level })),
);
const word = (w: string) => ALL.find((v) => vocabWord(v) === w)!;

function typeKeys(keys: string, script?: "katakana") {
	let value = "";
	for (const k of keys) value = typeKana(value + k, { script });
	return value;
}

describe("typing kana", () => {
	test("nn is ん, and a lone n waits for the next letter", () => {
		expect(typeKeys("nn")).toBe("ん");
		expect(typeKeys("honn")).toBe("ほん");
		expect(typeKeys("n")).toBe("n");
		expect(typeKeys("na")).toBe("な");
		expect(typeKeys("nya")).toBe("にゃ");
		expect(typeKeys("onnna")).toBe("おんな");
		expect(typeKeys("rennai")).toBe("れんあい");
		expect(typeKeys("kantan")).toBe("かんたn");
		expect(typeKana("かんたn", { final: true })).toBe("かんたん");
	});

	test("small tsu, combined sounds and long vowels", () => {
		expect(typeKeys("gakkou")).toBe("がっこう");
		expect(typeKeys("matcha")).toBe("まっちゃ");
		expect(typeKeys("kyoushitsu")).toBe("きょうしつ");
		expect(typeKeys("ko-hi-", "katakana")).toBe("コーヒー");
		expect(typeKeys("pa-thi-", "katakana")).toBe("パーティー");
		expect(typeKeys("KA")).toBe("か");
	});

	test("the shown keys type every kotoba, letter by letter", () => {
		const bad = ALL.flatMap((v) => v.kana)
			.filter((k) => !k.includes("〜"))
			.filter((k) => !sameKana(typeKeys(keysFor(k)), k))
			.map((k) => `${k} ${keysFor(k)} ${typeKeys(keysFor(k))}`);
		expect(bad).toEqual([]);
	});
});

describe("typing quiz", () => {
	test("accepts any listed reading and a trailing n", () => {
		const q = { v: word("四"), kind: "bacaan" as const };
		expect(isRight(q, "よん")).toBe(true);
		expect(isRight(q, "yon")).toBe(true);
		expect(isRight(q, "し")).toBe(true);
		expect(isRight(q, "ご")).toBe(false);
		expect(isRight(q, "")).toBe(false);
	});

	test("katakana words use katakana and accept a doubled vowel", () => {
		const v = word("コーヒー");
		expect(scriptOf(v)).toBe("katakana");
		expect(isRight({ v, kind: "arti" }, "コーヒー")).toBe(true);
		expect(isRight({ v, kind: "arti" }, "koohii")).toBe(true);
	});

	test("reading questions only use words with kanji", () => {
		const n5 = ALL.filter((v) => v.level === "n5");
		const qs = buildTyping(n5, 30, "bacaan");
		expect(qs.length).toBe(30);
		expect(qs.every((q) => q.v.kanji.length > 0)).toBe(true);
	});
});

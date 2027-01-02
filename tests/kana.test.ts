import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
	chartRows,
	counterpart,
	KANA,
	kanaOf,
	kanaReading,
	lookalikes,
	neighbours,
	noteFor,
	toKatakana,
	writable,
} from "#/lib/kana";

describe("kana table", () => {
	test("has the standard letters in each script", () => {
		for (const script of ["hiragana", "katakana"] as const) {
			const of = (g: string) => KANA.filter((k) => k.script === script && k.group === g);
			expect(of("dasar").length).toBe(46);
			expect(of("dakuten").length).toBe(25);
			expect(of("yoon").length).toBe(33);
		}
	});

	test("romaji is Hepburn and only じ/ぢ and ず/づ share a sound", () => {
		const hira = KANA.filter((k) => k.script === "hiragana");
		expect(kanaOf("し")?.romaji).toBe("shi");
		expect(kanaOf("ツ")?.romaji).toBe("tsu");
		expect(kanaOf("ふ")?.romaji).toBe("fu");
		expect(kanaOf("きゃ")?.romaji).toBe("kya");
		expect(kanaOf("ジョ")?.romaji).toBe("jo");
		const seen = new Map<string, string[]>();
		for (const k of hira) seen.set(k.romaji, [...(seen.get(k.romaji) ?? []), k.c]);
		const shared = [...seen].filter(([, cs]) => cs.length > 1).map(([r, cs]) => `${r}:${cs.join("")}`);
		expect(shared.sort()).toEqual(["ji:じぢ", "zu:ずづ"]);
	});

	test("katakana mirrors hiragana", () => {
		expect(toKatakana("あいうえお")).toBe("アイウエオ");
		expect(toKatakana("きゃ・ん")).toBe("キャ・ン");
		expect(counterpart("あ")?.c).toBe("ア");
		expect(counterpart("ヲ")?.c).toBe("を");
	});

	test("both scripts share one recording, and づ sounds like ず", () => {
		expect(kanaReading("ネコ")).toBe("ねこ");
		expect(kanaReading("キャ")).toBe("きゃ");
		expect(kanaReading("か")).toBe("か");
		expect(kanaReading("ヅ")).toBe("ず");
	});

	test("the chart keeps empty cells in the y and w rows", () => {
		const rows = chartRows("hiragana", "dasar");
		expect(rows.find((r) => r.row === "y")?.cells.map((k) => k?.c ?? null)).toEqual(["や", null, "ゆ", null, "よ"]);
		expect(rows.find((r) => r.row === "w")?.cells.map((k) => k?.c ?? null)).toEqual(["わ", null, null, null, "を"]);
		expect(chartRows("katakana", "yoon")[0]?.cells.map((k) => k?.c)).toEqual(["キャ", "キュ", "キョ"]);
	});

	test("only single letters are written; yōon are left out", () => {
		expect(writable("hiragana", ["dasar"]).length).toBe(46);
		expect(writable("katakana", ["dasar", "dakuten"]).length).toBe(71);
		expect(writable("hiragana", ["dasar", "dakuten", "yoon"]).some((k) => k.c.length > 1)).toBe(false);
	});

	test("stepping runs through the chart and stops at the ends", () => {
		expect(neighbours("あ").prev).toBeUndefined();
		expect(neighbours("あ").next?.c).toBe("い");
		expect(neighbours("ん").next?.c).toBe("が");
		expect(neighbours("ポ").next).toBeUndefined();
	});
});

describe("notes and look-alikes", () => {
	test("look-alikes point at letters in the table, both ways", () => {
		for (const k of KANA)
			for (const x of lookalikes(k.c)) {
				expect(kanaOf(x.c)).not.toBeUndefined();
				expect(lookalikes(x.c).some((y) => y.c === k.c)).toBe(true);
			}
		expect(lookalikes("シ").map((x) => x.c)).toContain("ツ");
	});

	test("particle notes are hiragana only; examples follow the script", () => {
		expect(noteFor("は")).toContain("wa");
		expect(noteFor("ハ")).toBeUndefined();
		expect(noteFor("ヤ")).toContain("キャ");
		expect(noteFor("や")).toContain("きゃ");
	});
});

const KVG = join(import.meta.dir, "../scripts/data-src/kanjivg/kanji");
test.if(existsSync(KVG))("KanjiVG has strokes for every writable letter", () => {
	const missing = KANA.filter((k) => k.group !== "yoon")
		.filter((k) => !existsSync(join(KVG, `${k.c.codePointAt(0)!.toString(16).padStart(5, "0")}.svg`)))
		.map((k) => k.c);
	expect(missing).toEqual([]);
});

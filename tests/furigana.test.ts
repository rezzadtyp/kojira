import { describe, expect, test } from "bun:test";
import { alignFurigana, parseAnnotated } from "#/lib/furigana";
import { allProverbs, proverbFurigana, staleAnnotations, unalignedProverbs } from "#/lib/proverbs";

const show = (segs: { text: string; ruby?: string }[]) =>
	segs.map((s) => (s.ruby ? `${s.text}[${s.ruby}]` : s.text)).join("");

describe("alignFurigana", () => {
	test("splits the reading at the kana written in the text", () => {
		expect(show(alignFurigana("七転び八起き", "ななころびやおき")!.segments)).toBe("七転[ななころ]び八起[やお]き");
		expect(show(alignFurigana("猫に小判", "ねこにこばん")!.segments)).toBe("猫[ねこ]に小判[こばん]");
	});

	test("katakana and punctuation in the text", () => {
		expect(show(alignFurigana("日本のアニメ、最高", "にほんのあにめさいこう")!.segments)).toBe("日本[にほん]のアニメ、最高[さいこう]");
	});

	test("an all-kanji text gets one reading", () => {
		expect(show(alignFurigana("一期一会", "いちごいちえ")!.segments)).toBe("一期一会[いちごいちえ]");
	});

	test("flags a reading that splits more than one way", () => {
		expect(alignFurigana("物の上手", "もののじょうず")!.ambiguous).toBe(true);
		expect(alignFurigana("猫に小判", "ねこにこばん")!.ambiguous).toBe(false);
	});

	test("null when the reading does not fit", () => {
		expect(alignFurigana("猫に小判", "いぬとこばん")).toBeNull();
	});
});

describe("parseAnnotated", () => {
	test("puts readings on the kanji run before the brackets only", () => {
		expect(parseAnnotated("好[す]きこそ物[もの]の上手[じょうず]なれ")).toEqual([
			{ text: "好", ruby: "す" },
			{ text: "きこそ" },
			{ text: "物", ruby: "もの" },
			{ text: "の" },
			{ text: "上手", ruby: "じょうず" },
			{ text: "なれ" },
		]);
	});
});

describe("proverb furigana", () => {
	test("every proverb aligns cleanly or has a hand-written override", () => {
		expect(unalignedProverbs()).toEqual([]);
		expect(staleAnnotations()).toEqual([]);
	});

	test("furigana never changes the proverb text, and every kanji has a reading", () => {
		for (const p of allProverbs()) {
			const segs = proverbFurigana(p);
			expect(segs.map((s) => s.text).join("")).toBe(p.japanese);
			for (const s of segs) if (/[\u4e00-\u9fff]/.test(s.text)) expect(Boolean(s.ruby)).toBe(true);
		}
	});

	test("the ambiguous proverb uses its override", () => {
		const p = allProverbs().find((x) => x.id === "suki-koso-mono-no-jouzu-nare")!;
		expect(show(proverbFurigana(p))).toBe("好[す]きこそ物[もの]の上手[じょうず]なれ");
	});
});

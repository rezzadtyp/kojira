import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { draftMnemonic } from "#/lib/decomposition/draft";
import {
	componentChars,
	parseElementTree,
} from "#/lib/decomposition/kanjivg-elements";
import {
	componentMeaning,
	type Lookups,
	resolveDecomposition,
	reverseIndex,
} from "#/lib/decomposition/resolve";

// KanjiVG files (CC BY-SA 3.0, Ulrich Apel).
const svg = (cp: string) =>
	readFileSync(join(import.meta.dir, "fixtures/kanjivg", `${cp}.svg`), "utf8");
const tree = (cp: string) => {
	const t = parseElementTree(svg(cp));
	if (!t) throw new Error(cp);
	return t;
};

const ID: Record<string, string[]> = {
	人: ["orang"],
	亻: ["angka radikal 9"], // dictionary bookkeeping, not a meaning
	木: ["pohon"],
	孝: ["bakti kepada orang tua"],
	攴: ["memukul"],
	言: ["kata"],
	吾: ["Saya"],
	晴: ["cerah"],
	青: ["biru"],
};
const EN: Record<string, string[]> = { 乂: ["mow"], 𠂉: [] };
const USED: Record<string, number> = { 亻: 40, 人: 60, 木: 90, 孝: 3, 攵: 30, 攴: 31 };
const lookups = (gloss: Record<string, string> = {}): Lookups => ({
	gloss: (c) => gloss[c],
	meaningsId: (c) => ID[c] ?? null,
	meaningsEn: (c) => EN[c] ?? null,
	usedIn: (c) => USED[c] ?? 1,
});

describe("parseElementTree", () => {
	test("教: 孝 and 攵 with their strokes and nested parts", () => {
		const t = tree("06559");
		expect(t.element).toBe("教");
		expect(t.children.map((c) => c.element)).toEqual(["孝", "攵"]);
		const [kou, boku] = t.children;
		expect(kou!.phon).toBe(true);
		expect(boku!.radical).toBe(true);
		expect(boku!.original).toBe("攴");
		expect(kou!.children.map((c) => c.element)).toEqual(["耂", "子"]);
	});

	test("split parts of one element are merged (語: 二 inside 五)", () => {
		const go = tree("08a9e").children[1]!; // 吾
		const five = go.children[0]!;
		expect(five.element).toBe("五");
		expect(five.children.filter((c) => c.element === "二").length).toBe(1);
	});

	test("unnamed groups are lifted (電: the bottom group has no element)", () => {
		const t = tree("096fb");
		expect(t.children.map((c) => c.element)).toEqual(["雨", "日"]);
	});

	test("componentChars lists every component and full form, not the kanji", () => {
		const cs = componentChars(tree("06559"));
		expect(cs).toContain("孝");
		expect(cs).toContain("攴"); // full form of 攵
		expect(cs).toContain("子");
		expect(cs).not.toContain("教");
	});

	test("files without strokes give null", () => {
		expect(parseElementTree("<svg></svg>")).toBeNull();
	});
});

describe("resolveDecomposition", () => {
	test("from KanjiVG alone: roles, strokes, variants, glosses", () => {
		const d = resolveDecomposition("休", tree("04f11"), undefined, lookups());
		expect(d.source).toBe("kanjivg");
		expect(d.verified).toBe(false);
		expect(d.mnemonicId).toBeNull();
		const [nin, ki] = d.components;
		expect(nin!.character).toBe("亻");
		expect(nin!.variantOf).toBe("人");
		expect(nin!.role).toBe("radical");
		// 亻's own dictionary entry is bookkeeping, so the full form 人 gives the meaning.
		expect(nin!.meaningId).toBe("orang");
		expect(nin!.strokeIndices).toEqual([1, 2]);
		expect(ki!.strokeIndices).toEqual([3, 4, 5, 6]);
		expect(nin!.isClickable).toBe(true);
	});

	test("strokes of all components cover the kanji without overlap", () => {
		const d = resolveDecomposition("教", tree("06559"), undefined, lookups());
		const all = d.components.flatMap((c) => c.strokeIndices ?? []);
		expect(all).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
		expect(d.components[0]!.role).toBe("phonetic");
		expect(d.components[0]!.parts?.map((p) => p.character)).toEqual(["耂", "子"]);
	});

	test("curated components keep KanjiVG strokes and override meanings", () => {
		const d = resolveDecomposition(
			"教",
			tree("06559"),
			{
				components: [
					{ character: "孝" },
					{ character: "攵", meaningId: "bertindak tegas" },
				],
				mnemonicId: "  Bakti diajarkan dengan tegas.  ",
				verified: true,
			},
			lookups(),
		);
		expect(d.source).toBe("curated");
		expect(d.verified).toBe(true);
		expect(d.mnemonicId).toBe("Bakti diajarkan dengan tegas.");
		expect(d.components[0]!.meaningId).toBe("bakti kepada orang tua");
		expect(d.components[1]!.meaningId).toBe("bertindak tegas");
		expect(d.components[1]!.strokeIndices?.length).toBe(4);
	});

	test("curated data without KanjiVG: components without strokes", () => {
		const d = resolveDecomposition(
			"休",
			null,
			{ components: [{ character: "亻" }, { character: "木" }], mnemonicId: "x" },
			lookups(),
		);
		expect(d.components.map((c) => c.character)).toEqual(["亻", "木"]);
		expect(d.components[0]!.strokeIndices).toBeUndefined();
	});

	test("nothing known: empty, unverified", () => {
		const d = resolveDecomposition("鬱", null, undefined, lookups());
		expect(d.components).toEqual([]);
		expect(d.mnemonicId).toBeNull();
		expect(d.verified).toBe(false);
	});

	test("a kanji that is not split further has no components", () => {
		const one = parseElementTree(
			svg("04e00"),
		);
		expect(resolveDecomposition("一", one, undefined, lookups()).components).toEqual([]);
	});
});

describe("componentMeaning", () => {
	test("gloss, then variant gloss, then dictionary, then English", () => {
		expect(componentMeaning("亻", "人", lookups({ 亻: "orang" }))).toEqual({ meaningId: "orang" });
		expect(componentMeaning("攵", "攴", lookups({ 攴: "memukul" }))).toEqual({ meaningId: "memukul" });
		expect(componentMeaning("吾", undefined, lookups())).toEqual({ meaningId: "Saya" });
		expect(componentMeaning("乂", undefined, lookups())).toEqual({ meaningId: null, meaningEn: "mow" });
		expect(componentMeaning("𠂉", undefined, lookups())).toEqual({ meaningId: null });
	});
});

describe("reverseIndex", () => {
	test("inverts kanji → components, counting each kanji once", () => {
		const r = reverseIndex({ 教: "孝子攵子", 好: "女子", 字: "宀子" });
		expect(r.get("子")).toEqual(["教", "好", "字"]);
		expect(r.get("攵")).toEqual(["教"]);
	});
});

describe("draftMnemonic", () => {
	test("meaning draft from component glosses, reading draft from a shared on'yomi", () => {
		const d = resolveDecomposition("晴", tree("06674"), undefined, lookups({ 日: "matahari" }));
		const draft = draftMnemonic({
			decomposition: d,
			meaning: "cerah",
			on: ["セイ"],
			componentOn: (c) => (c === "青" ? ["セイ", "ショウ"] : c === "日" ? ["ニチ", "ジツ"] : []),
		});
		expect(draft.verified).toBe(false);
		expect(draft.mnemonicId).toBe("Matahari (日) dan biru (青): cerah.");
		expect(draft.readingMnemonicId).toBe("青 dibaca セイ, dan 晴 juga dibaca セイ.");
	});

	test("no draft when a component has no meaning, no reading cue without a shared reading", () => {
		const d = resolveDecomposition("教", tree("06559"), undefined, {
			...lookups(),
			gloss: () => undefined,
			meaningsId: () => null,
		});
		const draft = draftMnemonic({
			decomposition: d,
			meaning: "mengajar",
			on: ["キョウ"],
			componentOn: () => ["ボク"],
		});
		expect(draft.mnemonicId).toBeNull();
		expect(draft.readingMnemonicId).toBeNull();
	});
});

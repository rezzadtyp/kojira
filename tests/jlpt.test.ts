import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BLANK, parseMarkup, plainText, splitSlots } from "#/lib/jlpt/markup";
import {
	answerPractice,
	beginSection,
	isFinished,
	parseSession,
	practiceOf,
	startExam,
	startPractice,
	submitSection,
} from "#/lib/jlpt/session";
import { chosen, estimate, isRight, itemsOf, tally } from "#/lib/jlpt/test";
import type { Item, JlptTest, Picks } from "#/lib/jlpt/types";

const DIR = join(import.meta.dir, "../public/jlpt-n5");
const TEST: JlptTest = JSON.parse(
	readFileSync(join(DIR, "jlpt-n5.json"), "utf8"),
);
const ITEMS = itemsOf(TEST);
const item = (id: string): Item => ITEMS.find((i) => i.id === id)!;
const rightPick = ({ q }: Item) => q.order ?? [q.answer];
const allRight = (items: Item[]): Picks =>
	Object.fromEntries(items.map((i) => [i.id, rightPick(i)]));

describe("jlpt test data", () => {
	test("has every question of the three sections", () => {
		const count = (s: string) => ITEMS.filter((i) => i.section === s).length;
		expect(count("moji-goi")).toBe(21);
		expect(count("bunpou-dokkai")).toBe(22);
		expect(count("choukai")).toBe(24);
	});

	test("every answer key and every word order marks its own question right", () => {
		for (const i of ITEMS) expect([i.id, isRight(i.q, rightPick(i))]).toEqual([i.id, true]);
	});

	test("every audio clip and image exists", () => {
		for (const { q, part } of ITEMS)
			for (const x of [q, part.example])
				for (const path of [x?.audio, x?.image])
					if (path) expect([path, existsSync(join(DIR, path))]).toEqual([path, true]);
	});

	test("questions without text have their numbered blank in the passage", () => {
		for (const { q, passage } of ITEMS.filter((i) => i.q.text === null))
			expect(
				parseMarkup(passage?.text ?? "", `（${q.number}）`).filter(
					(t) => t.kind === "blank",
				).length,
			).toBe(1);
	});
});

describe("markup", () => {
	test("reads furigana, underlines and blanks", () => {
		const tokens = parseMarkup(
			`②<underline><ruby>来月<rt>らいげつ</rt></ruby>また</underline>${BLANK}。`,
			BLANK,
		);
		expect(tokens.map(({ at, ...t }) => t)).toEqual([
			{ kind: "text", text: "②", underline: false },
			{ kind: "ruby", text: "来月", reading: "らいげつ", underline: true },
			{ kind: "text", text: "また", underline: true },
			{ kind: "blank", underline: false },
			{ kind: "text", text: "。", underline: false },
		]);
	});

	test("no tag is left over in any text of the test", () => {
		const texts = ITEMS.flatMap((i) => [
			i.q.text ?? "",
			...i.q.choices,
			i.part.instruction,
			i.part.intro ?? "",
			i.passage?.text ?? "",
		]);
		expect(texts.filter((t) => /[<>]/.test(plainText(t)))).toEqual([]);
	});

	test("finds the starred slot", () => {
		const s = splitSlots(item("bunpou-dokkai-10").q.text ?? "");
		expect(s?.star).toBe(1);
		expect(plainText(s?.before ?? "")).toBe("私は たんじょうびに");
		expect(plainText(s?.after ?? "")).toBe("使っています。");
	});
});

describe("answers", () => {
	test("a word order is graded by the starred slot, once all tiles are placed", () => {
		const { q } = item("bunpou-dokkai-10");
		expect(chosen(q, [4, 1])).toBeNull();
		expect(isRight(q, [4, 1, 3, 2])).toBe(true);
		expect(isRight(q, [3, 1, 4, 2])).toBe(true);
		expect(isRight(q, [1, 4, 3, 2])).toBe(false);
	});

	test("a full score passes, no answers fail, silence in listening fails", () => {
		expect(estimate(ITEMS, allRight(ITEMS))).toEqual({
			language: 120,
			listening: 60,
			total: 180,
			passed: true,
		});
		expect(estimate(ITEMS, {}).total).toBe(0);
		const noListening = estimate(
			ITEMS,
			allRight(ITEMS.filter((i) => i.section !== "choukai")),
		);
		expect(noListening.total).toBe(120);
		expect(noListening.passed).toBe(false);
	});
});

describe("practice", () => {
	test("takes the asked number of questions from the chosen section, in test order", () => {
		const s = startPractice(ITEMS, ["choukai"], 10);
		expect(s.ids.length).toBe(10);
		expect(s.ids.every((id) => id.startsWith("choukai"))).toBe(true);
		const at = s.ids.map((id) => ITEMS.findIndex((i) => i.id === id));
		expect(at).toEqual([...at].sort((a, b) => a - b));
		expect(startPractice(ITEMS, ["moji-goi"], null).ids.length).toBe(21);
	});

	test("a wrong question comes back until it is right, but the first answer counts", () => {
		const a = item("moji-goi-1");
		const b = item("moji-goi-2");
		let s = practiceOf([a.id, b.id]);
		s = answerPractice(s, a, [1]);
		expect(s.queue).toEqual([b.id, a.id]);
		s = answerPractice(s, b, [4]);
		s = answerPractice(s, a, [3]);
		expect(isFinished(s)).toBe(true);
		expect(tally([a, b], s.picks)).toEqual({ right: 1, total: 2 });
	});
});

describe("simulation", () => {
	test("each section gets its own clock and the third one ends the test", () => {
		let s = beginSection(startExam(), 1000);
		expect(s.endsAt).toBe(1000 + 20 * 60_000);
		s = submitSection(s);
		expect(s.endsAt).toBeNull();
		expect(beginSection(s, 0).endsAt).toBe(40 * 60_000);
		s = submitSection(s);
		expect(isFinished(s)).toBe(false);
		expect(isFinished(submitSection(s))).toBe(true);
	});
});

describe("saved session", () => {
	test("survives a reload", () => {
		const p = answerPractice(
			practiceOf(["moji-goi-1", "moji-goi-2"]),
			item("moji-goi-1"),
			[1],
		);
		expect(parseSession(JSON.stringify(p), ITEMS)).toEqual(p);
		const e = { ...beginSection(startExam(), 5), heard: ["choukai-1-1"] };
		expect(parseSession(JSON.stringify(e), ITEMS)).toEqual(e);
	});

	test("broken or outdated data is dropped", () => {
		for (const raw of [
			null,
			"{",
			"[]",
			'{"mode":"latihan","ids":["x"],"queue":["x"],"picks":{}}',
			'{"mode":"latihan","ids":[],"queue":[],"picks":{}}',
			'{"mode":"simulasi","step":-1,"at":0,"endsAt":null,"picks":{},"heard":[]}',
			'{"mode":"simulasi","step":0,"at":0,"endsAt":null,"picks":{"moji-goi-1":3},"heard":[]}',
		])
			expect(parseSession(raw, ITEMS)).toBeNull();
	});
});

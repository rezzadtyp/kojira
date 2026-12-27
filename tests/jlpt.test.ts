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
import {
	chosen,
	estimate,
	isRight,
	itemsOf,
	LEVELS,
	partTitle,
	tally,
} from "#/lib/jlpt/test";
import type { Item, JlptTest, Picks, TestLevel } from "#/lib/jlpt/types";

const dirOf = (level: TestLevel) =>
	join(import.meta.dir, `../public/jlpt-${level}`);
const load = (level: TestLevel): Item[] => {
	const test: JlptTest = JSON.parse(
		readFileSync(join(dirOf(level), LEVELS[level].file), "utf8"),
	);
	return itemsOf(level, test);
};
const ITEMS = load("n5");
const N4 = load("n4");
const N3 = load("n3");
const item = (id: string): Item => ITEMS.find((i) => i.id === id)!;
const rightPick = ({ q }: Item) => q.order ?? [q.answer];
const allRight = (items: Item[]): Picks =>
	Object.fromEntries(items.map((i) => [i.id, rightPick(i)]));

for (const [level, items, counts] of [
	["n5", ITEMS, [21, 22, 24]],
	["n4", N4, [28, 29, 28]],
	["n3", N3, [35, 38, 28]],
] as const)
	describe(`jlpt ${level} test data`, () => {
		test("has every question of the three sections", () => {
			const count = (s: string) => items.filter((i) => i.section === s).length;
			expect(["moji-goi", "bunpou-dokkai", "choukai"].map(count)).toEqual([
				...counts,
			]);
		});

		test("every answer key and every word order marks its own question right", () => {
			for (const i of items) expect([i.id, isRight(i.q, rightPick(i))]).toEqual([i.id, true]);
		});

		test("every audio clip and image exists", () => {
			for (const { q, part } of items)
				for (const x of [q, part.example])
					for (const path of [x?.audio, x?.image])
						if (path) expect([path, existsSync(join(dirOf(level), path))]).toEqual([path, true]);
		});

		test("questions without text have their numbered blank in the passage", () => {
			for (const { q, passage } of items.filter((i) => i.q.text === null))
				expect(
					parseMarkup(passage?.text ?? "", `（${q.number}）`).filter(
						(t) => t.kind === "blank",
					).length,
				).toBe(1);
		});

		test("every part has a title and no tag is left over in any text", () => {
			expect(items.filter((i) => !partTitle(i))).toEqual([]);
			const texts = items.flatMap((i) => [
				i.q.text ?? "",
				...i.q.choices,
				i.part.instruction,
				i.part.intro ?? "",
				i.passage?.title ?? "",
				i.passage?.text ?? "",
			]);
			expect(texts.filter((t) => /[<>]/.test(plainText(t)))).toEqual([]);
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
		const full = estimate("n5", ITEMS, allRight(ITEMS));
		expect(full.scores.map((s) => s.score)).toEqual([120, 60]);
		expect(full.total).toBe(180);
		expect(full.passed).toBe(true);
		expect(estimate("n5", ITEMS, {}).total).toBe(0);
		const noListening = estimate(
			"n5",
			ITEMS,
			allRight(ITEMS.filter((i) => i.section !== "choukai")),
		);
		expect(noListening.total).toBe(120);
		expect(noListening.passed).toBe(false);
	});
});

describe("n4 rules", () => {
	test("the sections take 25, 55 and 35 minutes", () => {
		const first = startExam();
		const second = submitSection(first);
		const third = submitSection(second);
		expect(
			[first, second, third].map((s) => beginSection("n4", s, 0).endsAt),
		).toEqual([25 * 60_000, 55 * 60_000, 35 * 60_000]);
	});

	test("86 points pass N5 but not N4", () => {
		const language = N4.filter((i) => i.section !== "choukai").slice(0, 31);
		const listening = N4.filter((i) => i.section === "choukai").slice(0, 10);
		const picks = allRight([...language, ...listening]);
		const n4 = estimate("n4", N4, picks);
		expect(n4.scores.map((s) => s.score)).toEqual([65, 21]);
		expect(n4.total).toBe(86);
		expect(n4.passed).toBe(false);
		expect(estimate("n5", N4, picks).passed).toBe(true);
	});
});

describe("n3 rules", () => {
	test("the sections take 30, 70 and 40 minutes", () => {
		const first = startExam();
		const second = submitSection(first);
		const third = submitSection(second);
		expect(
			[first, second, third].map((s) => beginSection("n3", s, 0).endsAt),
		).toEqual([30 * 60_000, 70 * 60_000, 40 * 60_000]);
	});

	test("reading is scored on its own and can fail the test alone", () => {
		const full = estimate("n3", N3, allRight(N3));
		expect(full.scores.map((s) => s.score)).toEqual([60, 60, 60]);
		expect(full.passed).toBe(true);
		const reading = Array.from({ length: 16 }, (_, i) => `bunpou-dokkai-${i + 23}`);
		const noReading = estimate(
			"n3",
			N3,
			allRight(N3.filter((i) => !reading.includes(i.id))),
		);
		expect(noReading.scores.map((s) => s.score)).toEqual([60, 0, 60]);
		expect(noReading.total).toBe(120);
		expect(noReading.passed).toBe(false);
	});

	test("listening part 3 asks for the main point, part 5 for a reply", () => {
		const title = (id: string) => partTitle(N3.find((i) => i.id === id)!);
		expect(title("choukai-3-1")).toBe("Apa inti pembicaraannya?");
		expect(title("choukai-5-1")).toBe("Pilih balasan yang paling tepat");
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
		let s = beginSection("n5", startExam(), 1000);
		expect(s.endsAt).toBe(1000 + 20 * 60_000);
		s = submitSection(s);
		expect(s.endsAt).toBeNull();
		expect(beginSection("n5", s, 0).endsAt).toBe(40 * 60_000);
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
		const e = { ...beginSection("n5", startExam(), 5), heard: ["choukai-1-1"] };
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

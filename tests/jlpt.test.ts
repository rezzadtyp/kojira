import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BLANK, parseMarkup, plainText, splitSlots } from "#/lib/jlpt/markup";
import {
	answerPractice,
	beginSitting,
	isFinished,
	parseSession,
	playsLeft,
	practiceOf,
	startExam,
	startPractice,
	submitSitting,
	timeUp,
} from "#/lib/jlpt/session";
import {
	chosen,
	estimate,
	isRight,
	itemsOf,
	LEVELS,
	parseTest,
	partTitle,
	tally,
} from "#/lib/jlpt/test";
import { type Item, JFT_SETS, type Picks, type TestId } from "#/lib/jlpt/types";

const dirOf = (level: TestId) =>
	join(import.meta.dir, `../public/${LEVELS[level].dir}`);
const load = (level: TestId): Item[] => {
	const data = JSON.parse(
		readFileSync(join(dirOf(level), LEVELS[level].file), "utf8"),
	);
	return itemsOf(level, parseTest(level, data));
};
const ITEMS = load("n5");
const N4 = load("n4");
const N3 = load("n3");
const N2 = load("n2");
const N1 = load("n1");
const item = (id: string): Item => ITEMS.find((i) => i.id === id)!;
const rightPick = ({ q }: Item) => q.order ?? [q.answer];
const allRight = (items: Item[]): Picks =>
	Object.fromEntries(items.map((i) => [i.id, rightPick(i)]));

for (const [level, items, counts] of [
	["n5", ITEMS, [21, 22, 24]],
	["n4", N4, [28, 29, 28]],
	["n3", N3, [35, 38, 28]],
	["n2", N2, [30, 41, 29]],
	["n1", N1, [25, 41, 30]],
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
				i.part.instruction ?? "",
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
		const second = submitSitting("n4", first);
		const third = submitSitting("n4", second);
		expect(
			[first, second, third].map((s) => beginSitting("n4", s, 0).endsAt),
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
		const second = submitSitting("n3", first);
		const third = submitSitting("n3", second);
		expect(
			[first, second, third].map((s) => beginSitting("n3", s, 0).endsAt),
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

describe("n2 rules", () => {
	const byId = (id: string) => N2.find((i) => i.id === id)!;

	test("the test has two sittings of 105 and 50 minutes", () => {
		const first = startExam();
		const second = submitSitting("n2", first);
		expect(
			[first, second].map((s) => beginSitting("n2", s, 0).endsAt),
		).toEqual([105 * 60_000, 50 * 60_000]);
		expect(isFinished("n2", second)).toBe(false);
		expect(isFinished("n2", submitSitting("n2", second))).toBe(true);
	});

	test("reading starts at part 10 and is scored on its own", () => {
		const language = N2.filter(
			(i) => i.section === "moji-goi" || (i.section === "bunpou-dokkai" && i.q.number <= 51),
		);
		expect(estimate("n2", N2, allRight(language)).scores.map((s) => s.score)).toEqual([60, 0, 0]);
		const full = estimate("n2", N2, allRight(N2));
		expect([full.total, full.passed]).toEqual([180, true]);
	});

	test("part numbers that go on from the vocabulary section keep the right title", () => {
		expect(partTitle(byId("bunpou-dokkai-31"))).toBe("Apa yang cocok untuk mengisi kalimat?");
		expect(partTitle(byId("bunpou-dokkai-65"))).toBe("Bandingkan teks A dan B, lalu jawab");
	});

	test("two questions on one clip share its single playback", () => {
		const s = { ...startExam(), heard: ["choukai-5-2-1"] };
		expect(playsLeft(s, byId("choukai-5-2-2"), N2)).toBe(0);
		expect(playsLeft(s, byId("choukai-5-1"), N2)).toBe(1);
	});
});

describe("n1 rules", () => {
	const byId = (id: string) => N1.find((i) => i.id === id)!;

	test("the test has two sittings of 110 and 55 minutes", () => {
		const first = startExam();
		const second = submitSitting("n1", first);
		expect(
			[first, second].map((s) => beginSitting("n1", s, 0).endsAt),
		).toEqual([110 * 60_000, 55 * 60_000]);
		expect(isFinished("n1", submitSitting("n1", second))).toBe(true);
	});

	test("reading starts at question 45 and is scored on its own", () => {
		const language = N1.filter((i) => i.section !== "choukai" && i.q.number <= 44);
		expect(estimate("n1", N1, allRight(language)).scores.map((s) => s.score)).toEqual([60, 0, 0]);
		const full = estimate("n1", N1, allRight(N1));
		expect([full.total, full.passed]).toEqual([180, true]);
	});

	test("90 points pass N2 but not N1", () => {
		const half = N1.filter((_, i) => i % 2 === 0);
		const picks = allRight(half);
		expect(estimate("n1", N1, picks).total).toBe(90);
		expect(estimate("n1", N1, picks).passed).toBe(false);
		expect(estimate("n2", N1, picks).passed).toBe(true);
	});

	test("each part keeps its own title", () => {
		expect(partTitle(byId("moji-goi-7"))).toBe("Kata apa yang cocok untuk mengisi kalimat?");
		expect(partTitle(byId("bunpou-dokkai-60"))).toBe("Bandingkan teks A dan B, lalu jawab");
		expect(partTitle(byId("bunpou-dokkai-65"))).toBe("Cari informasi di pengumuman");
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
		expect(isFinished("n5", s)).toBe(true);
		expect(tally([a, b], s.picks)).toEqual({ right: 1, total: 2 });
	});
});

describe("simulation", () => {
	test("each section gets its own clock and the third one ends the test", () => {
		let s = beginSitting("n5", startExam(), 1000);
		expect(s.endsAt).toBe(1000 + 20 * 60_000);
		s = submitSitting("n5", s);
		expect(s.endsAt).toBeNull();
		expect(beginSitting("n5", s, 0).endsAt).toBe(40 * 60_000);
		s = submitSitting("n5", s);
		expect(isFinished("n5", s)).toBe(false);
		expect(isFinished("n5", submitSitting("n5", s))).toBe(true);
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
		const e = { ...beginSitting("n5", startExam(), 5), heard: ["choukai-1-1"] };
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

for (const set of JFT_SETS)
	describe(`${set} test data`, () => {
		const items = load(set);

		test("has 15, 15, 10 and 10 questions, each with a title and a valid key", () => {
			expect(
				LEVELS[set].sections.map((s) => items.filter((i) => i.section === s).length),
			).toEqual([15, 15, 10, 10]);
			expect(items.filter((i) => !partTitle(i))).toEqual([]);
			for (const { q } of items) {
				expect([q.id, q.choices.length]).toEqual([q.id, 4]);
				expect([1, 2, 3, 4]).toContain(q.answer);
			}
		});

		test("every file exists and every listening question has audio", () => {
			for (const { q, section } of items) {
				if (section === "listening") expect([q.id, !!q.audio]).toEqual([q.id, true]);
				for (const path of [q.audio, q.image])
					if (path) expect([path, existsSync(join(dirOf(set), path))]).toEqual([path, true]);
			}
		});

		test("a question about a numbered gap has exactly that gap in its passage", () => {
			for (const { q, passage } of items.filter((i) => /^「[1-9１-９]」/.test(i.q.text ?? "")))
				expect([q.id, passage?.text.split(BLANK).length]).toEqual([q.id, 2]);
		});
	});

describe("jft rules", () => {
	const J1 = load("jft-1");
	const byId = (id: string) => J1.find((i) => i.id === id)!;

	test("underscores and word prompts become fillable gaps", () => {
		expect(byId("jft-1-4").q.text).toBe(`昨日から${BLANK}で、電車が止まりました。`);
		expect(byId("jft-1-8").q.text).toBe(`海でたくさん魚を釣りました。\n海 ＝ ${BLANK}`);
		expect(byId("jft-1-28").passage?.text).toContain(`とっても「２」${BLANK}ですよ`);
		expect(byId("jft-1-28").passage?.text).toContain("もう「１」＿＿＿＿。");
	});

	test("four sections share one 60 minute clock", () => {
		let s = beginSitting("jft-1", startExam(), 1000);
		const end = 1000 + 60 * 60_000;
		for (const step of [0, 1, 2, 3]) {
			expect([s.step, s.endsAt]).toEqual([step, end]);
			s = submitSitting("jft-1", s);
		}
		expect(isFinished("jft-1", s)).toBe(true);
	});

	test("running out of time ends the whole JFT, but only one JLPT section", () => {
		const jft = submitSitting("jft-1", beginSitting("jft-1", startExam(), 0));
		expect(isFinished("jft-1", timeUp("jft-1", jft))).toBe(true);
		expect(timeUp("n5", beginSitting("n5", startExam(), 0)).step).toBe(1);
	});

	test("audio can be played twice", () => {
		const q = byId("jft-1-31");
		const left = (heard: string[]) => playsLeft({ ...startExam(), heard }, q, J1);
		expect([[], [q.id], [q.id, q.id]].map(left)).toEqual([2, 1, 0]);
	});

	test("the total alone decides the level", () => {
		const at = (n: number) => {
			const e = estimate("jft-1", J1, allRight(J1.slice(0, n)));
			return [e.total, e.grade, e.passed];
		};
		expect(at(50)).toEqual([250, "A2.2", true]);
		expect(at(40)).toEqual([200, "A2.2", true]);
		expect(at(35)).toEqual([175, "A2.1", false]);
		expect(at(29)).toEqual([145, "A1", false]);
		expect(at(28)).toEqual([140, null, false]);
	});
});

import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
	flattenPath,
	loopCount,
	resample,
	type Stroke,
} from "#/lib/handwriting/geometry";
import { type Attempt, statsFor } from "#/lib/handwriting/history";
import { parseKanjiVg, type Reference } from "#/lib/handwriting/kanjivg";
import { weightedSample, weightFor } from "#/lib/handwriting/sampling";
import {
	checkLiveStroke,
	emptyLog,
	hungarian,
	longestIncreasing,
	scoreLive,
	scoreStrokes,
} from "#/lib/handwriting/score";
import { CASUAL, MESSY, stylize } from "./support/stylize";

// KanjiVG files (CC BY-SA 3.0, Ulrich Apel) from the release the app uses.
const kvg = (cp: string): Reference => {
	const r = parseKanjiVg(
		readFileSync(join(import.meta.dir, "fixtures/kanjivg", `${cp}.svg`), "utf8"),
	);
	if (!r) throw new Error(`no strokes in ${cp}`);
	return r;
};
const ICHI = kvg("04e00"); // 一
const JUU = kvg("05341"); // 十
const KUCHI = kvg("053e3"); // 口
const MIGI = kvg("053f3"); // 右
const MIZU = kvg("06c34"); // 水

/** Deterministic random numbers. */
function seeded(seed = 1) {
	let a = seed;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** A learner's version: scaled, moved, a bit shaky, sampled like pointer events. */
function handwrite(
	strokes: Stroke[],
	{ scale = 0.8, dx = 6, dy = -4, shake = 1.2, seed = 7 } = {},
): Stroke[] {
	const r = seeded(seed);
	return strokes.map((s) =>
		resample(s, 24).map((p) => ({
			x: p.x * scale + dx + (r() - 0.5) * shake,
			y: p.y * scale + dy + (r() - 0.5) * shake,
		})),
	);
}

describe("flattenPath", () => {
	test("follows relative cubic curves from start to end", () => {
		const s = flattenPath("M11,54.25c3.19,0.62,6.25,0.75,9.73,0.5");
		expect(s[0]).toEqual({ x: 11, y: 54.25 });
		expect(s[s.length - 1]!.x).toBeCloseTo(20.73, 5);
		expect(s[s.length - 1]!.y).toBeCloseTo(54.75, 5);
	});
	test("handles implicit line-tos, H, V, S and Z", () => {
		const s = flattenPath("M0 0 10 0 V10 H0 Z");
		expect(s).toEqual([
			{ x: 0, y: 0 },
			{ x: 10, y: 0 },
			{ x: 10, y: 10 },
			{ x: 0, y: 10 },
			{ x: 0, y: 0 },
		]);
		const t = flattenPath("M0,0C0,10,10,10,10,0S20,-10,20,0");
		expect(t[t.length - 1]).toEqual({ x: 20, y: 0 });
	});
	test("parses numbers written without separators", () => {
		const s = flattenPath("M1.5.5l-1-1");
		expect(s).toEqual([
			{ x: 1.5, y: 0.5 },
			{ x: 0.5, y: -0.5 },
		]);
	});
});

describe("parseKanjiVg", () => {
	test("reads strokes in order", () => {
		expect(ICHI.paths.length).toBe(1);
		expect(JUU.paths.length).toBe(2);
		expect(KUCHI.paths.length).toBe(3);
		expect(MIGI.paths.length).toBe(5);
		expect(MIZU.paths.length).toBe(4);
		// 右: the first stroke is the left-falling one, starting at the top.
		expect(MIGI.paths[0]!.startsWith("M53.5,21.5")).toBe(true);
	});
	test("returns null without stroke paths", () => {
		expect(parseKanjiVg("<svg></svg>")).toBeNull();
	});
});

describe("scoreStrokes", () => {
	test("the reference itself scores full marks", () => {
		for (const ref of [ICHI, JUU, KUCHI, MIGI, MIZU]) {
			const r = scoreStrokes(ref.strokes, ref.strokes);
			expect(r.overallScore).toBeGreaterThanOrEqual(98);
			expect(r.perStroke.every((p) => p.verdict === "ok")).toBe(true);
		}
	});

	test("small, off-centre, shaky writing still passes", () => {
		for (const ref of [JUU, KUCHI, MIGI, MIZU]) {
			const r = scoreStrokes(
				handwrite(ref.strokes, { scale: 0.6, dx: 25, dy: 10, shake: 2 }),
				ref.strokes,
			);
			expect(r.passed).toBe(true);
			expect(r.orderScore).toBe(100);
			expect(r.directionScore).toBe(100);
		}
	});

	test("swapped strokes are flagged as order errors, shape stays good", () => {
		const d = handwrite(MIGI.strokes);
		const r = scoreStrokes([d[1]!, d[0]!, d[2]!, d[3]!, d[4]!], MIGI.strokes);
		expect(r.shapeScore).toBeGreaterThan(80);
		expect(r.orderScore).toBe(80); // one of the five is out of sequence
		const flagged = r.perStroke.filter((p) => !p.isCorrectOrder);
		expect(flagged.length).toBe(1);
		expect(flagged[0]!.verdict).toBe("order");
		expect(r.perStroke[0]!.matchedOrder).toBe(2);
	});

	test("a reversed stroke is caught", () => {
		const d = handwrite(JUU.strokes);
		const r = scoreStrokes([d[0]!, [...d[1]!].reverse()], JUU.strokes);
		expect(r.perStroke[1]!.isReversed).toBe(true);
		expect(r.perStroke[1]!.verdict).toBe("reversed");
		expect(r.perStroke[0]!.isReversed).toBe(false);
		expect(r.directionScore).toBe(50);
	});

	test("missing and extra strokes", () => {
		const d = handwrite(KUCHI.strokes);
		const missing = scoreStrokes([d[0]!, d[1]!], KUCHI.strokes);
		expect(missing.perStroke[2]!.verdict).toBe("missing");
		expect(missing.perStroke[2]!.matchedOrder).toBeNull();
		expect(missing.passed).toBe(false);

		const extra = scoreStrokes(
			[...d, [{ x: 50, y: 50 }, { x: 60, y: 60 }]],
			KUCHI.strokes,
		);
		expect(extra.drawn[3]).toBe("extra");
		expect(extra.drawnCount).toBe(4);
		expect(extra.shapeScore).toBeLessThan(80);
	});

	test("a different kanji with the same stroke count fails", () => {
		// 口 drawn where 十 + one stroke is expected: use 水's four strokes against 右's first four.
		const r = scoreStrokes(handwrite(MIZU.strokes), MIGI.strokes.slice(0, 4));
		expect(r.passed).toBe(false);
	});

	test("hinted strokes are capped at 50", () => {
		const r = scoreStrokes(JUU.strokes, JUU.strokes, new Set([0]));
		expect(r.perStroke[0]!.score).toBe(50);
		expect(r.perStroke[0]!.feedback).toContain("petunjuk");
	});
});

describe("live checks", () => {
	const d = handwrite(MIGI.strokes, { scale: 1, dx: 3, dy: 2 });

	test("the expected stroke is accepted", () => {
		expect(checkLiveStroke(d[0]!, [], MIGI.strokes).kind).toBe("ok");
		expect(checkLiveStroke(d[1]!, [d[0]!], MIGI.strokes).kind).toBe("ok");
	});
	test("a later stroke drawn early is an order error", () => {
		expect(checkLiveStroke(d[1]!, [], MIGI.strokes)).toEqual({
			kind: "order",
			matches: 1,
		});
	});
	test("reversed and wrong strokes", () => {
		expect(checkLiveStroke([...d[1]!].reverse(), [d[0]!], MIGI.strokes).kind).toBe(
			"reversed",
		);
		// A loop: no stroke of 右 looks like it.
		const scribble = Array.from({ length: 30 }, (_, i) => ({
			x: 55 + 15 * Math.cos((i / 29) * 2 * Math.PI),
			y: 55 + 15 * Math.sin((i / 29) * 2 * Math.PI),
		}));
		expect(checkLiveStroke(scribble, [], MIGI.strokes).kind).toBe("shape");
	});
	test("scoreLive turns logged mistakes into scores", () => {
		const logs = MIGI.strokes.map(emptyLog);
		logs[1] = { ...logs[1]!, order: 1 };
		logs[2] = { ...logs[2]!, reversed: 1 };
		logs[3] = { ...logs[3]!, hinted: true };
		const r = scoreLive(d, MIGI.strokes, logs);
		expect(r.perStroke[0]!.verdict).toBe("ok");
		expect(r.perStroke[1]!.verdict).toBe("order");
		expect(r.perStroke[2]!.verdict).toBe("reversed");
		expect(r.perStroke[3]!.score).toBeLessThanOrEqual(50);
		expect(r.orderScore).toBe(80);
		expect(r.directionScore).toBe(80);
	});
});

describe("assignment helpers", () => {
	test("hungarian finds the cheapest assignment, any shape", () => {
		expect(
			hungarian([
				[4, 1, 3],
				[2, 0, 5],
				[3, 2, 2],
			]),
		).toEqual([1, 0, 2]);
		expect(hungarian([[5, 1]])).toEqual([1]);
		expect(hungarian([[1], [0]])).toEqual([-1, 0]);
	});
	test("longestIncreasing", () => {
		expect(longestIncreasing([1, 0, 2, 3, 4])).toEqual([0, 2, 3, 4]);
		expect(longestIncreasing([])).toEqual([]);
	});
});

describe("weighted sampling", () => {
	const now = Date.UTC(2026, 11, 21);
	const DAY = 86_400_000;
	const at = (score: number, daysAgo: number): Attempt[] => [
		{ at: now - daysAgo * DAY, mode: "recall", overall: score, shape: score, order: 100, direction: 100 },
	];

	test("weak and stale kanji weigh more", () => {
		const weak = weightFor(statsFor(at(30, 1)), now);
		const strong = weightFor(statsFor(at(95, 1)), now);
		const stale = weightFor(statsFor(at(95, 14)), now);
		expect(weak).toBeGreaterThan(strong);
		expect(stale).toBeGreaterThan(strong);
		expect(weightFor(undefined, now)).toBeGreaterThan(strong);
	});

	test("picks distinct items, heavier ones more often", () => {
		const items = ["a", "b", "c", "d"];
		const w: Record<string, number> = { a: 10, b: 1, c: 1, d: 1 };
		const rand = seeded(42);
		let aFirst = 0;
		for (let i = 0; i < 2000; i++) {
			const pick = weightedSample(items, (x) => w[x]!, 2, rand);
			expect(new Set(pick).size).toBe(2);
			if (pick[0] === "a") aFirst++;
		}
		// P(a first) = 10/13 ≈ 0.77
		expect(aFirst / 2000).toBeGreaterThan(0.7);
		expect(aFirst / 2000).toBeLessThan(0.84);
	});

	test("guided practice does not count toward the recent score", () => {
		const s = statsFor([
			...at(40, 2),
			{ ...at(100, 1)[0]!, mode: "guided" },
		]);
		expect(s?.recent).toBe(40);
		expect(s?.trend).toBe(60);
	});
});

// ---------- Tolerance for personal handwriting styles ----------

const ALL = readdirSync(join(import.meta.dir, "fixtures/kanjivg")).map((f) => {
	const ref = kvg(f.slice(0, 5));
	return {
		c: String.fromCodePoint(Number.parseInt(f.slice(0, 5), 16)),
		strokes: ref.strokes,
		groups: ref.groups,
	};
});
/** Pairs that differ only in proportions or where strokes touch; not expected to be told apart. */
const LOOKALIKE = ["土士工", "人入八", "未末"];
const lookalike = (a: string, b: string) =>
	LOOKALIKE.some((g) => g.includes(a) && g.includes(b));
/** Kanji, hiragana or katakana: a quiz only ever asks for one of them at a time. */
const scriptOf = (c: string) =>
	/[\u3040-\u309f]/.test(c) ? "hiragana" : /[\u30a0-\u30ff]/.test(c) ? "katakana" : "kanji";

function liveAccepts(drawn: Stroke[], ref: Stroke[], groups: number[][] = []): boolean {
	const acc: Stroke[] = [];
	for (const s of drawn) {
		if (checkLiveStroke(s, acc, ref, groups).kind !== "ok") return false;
		acc.push(s);
	}
	return true;
}

/** These run hundreds of scorings each; give them room on slow machines. */
const SLOW = 20_000;

describe("different handwriting styles", () => {
	type Check = (d: Stroke[], r: Stroke[], g: number[][]) => boolean;
	const blind: Check = (d, r, g) => scoreStrokes(d, r, new Set(), g).passed;
	const rate = (
		style: typeof CASUAL,
		check: Check,
		{ kanji = ALL, components = true } = {},
	) => {
		let ok = 0;
		let n = 0;
		for (const k of kanji)
			for (let seed = 1; seed <= 25; seed++) {
				n++;
				const d = stylize(k.strokes, style, seed, components ? k.groups : []);
				if (check(d, k.strokes, k.groups)) ok++;
			}
		return ok / n;
	};

	test("casual writing of the right kanji passes, simple and complex", () => {
		expect(rate(CASUAL, blind)).toBeGreaterThanOrEqual(0.98);
		expect(rate(CASUAL, liveAccepts)).toBeGreaterThanOrEqual(0.98);
	}, SLOW);

	test("messy writing of the right kanji mostly passes", () => {
		expect(rate(MESSY, blind)).toBeGreaterThanOrEqual(0.9);
		expect(rate(MESSY, liveAccepts)).toBeGreaterThanOrEqual(0.9);
	}, SLOW);

	test("simple kanji survive every stroke drifting on its own", () => {
		const simple = ALL.filter((k) => k.strokes.length <= 5);
		const opts = { kanji: simple, components: false };
		expect(rate(CASUAL, blind, opts)).toBeGreaterThanOrEqual(0.99);
		expect(rate(MESSY, blind, opts)).toBeGreaterThanOrEqual(0.93);
		expect(rate(MESSY, liveAccepts, opts)).toBeGreaterThanOrEqual(0.95);
	}, SLOW);

	test("a different character of the same script and stroke count is mostly rejected", () => {
		let wrongBlind = 0;
		let wrongLive = 0;
		let n = 0;
		for (const a of ALL)
			for (const b of ALL) {
				if (
					a === b ||
					a.strokes.length !== b.strokes.length ||
					scriptOf(a.c) !== scriptOf(b.c) ||
					lookalike(a.c, b.c)
				)
					continue;
				for (let seed = 1; seed <= 10; seed++) {
					const d = stylize(a.strokes, CASUAL, seed, a.groups);
					n++;
					if (blind(d, b.strokes, b.groups)) wrongBlind++;
					if (liveAccepts(d, b.strokes, b.groups)) wrongLive++;
				}
			}
		expect(wrongBlind / n).toBeLessThan(0.2);
		expect(wrongLive / n).toBeLessThan(0.08);
	}, SLOW);

	test("live: a later stroke drawn early is usually caught", () => {
		let caught = 0;
		let n = 0;
		for (const k of ALL)
			for (let seed = 1; seed <= 10; seed++) {
				const d = stylize(k.strokes, CASUAL, seed, k.groups);
				for (let i = 0; i + 1 < d.length; i++) {
					n++;
					if (checkLiveStroke(d[i + 1]!, d.slice(0, i), k.strokes, k.groups).kind !== "ok")
						caught++;
				}
			}
		expect(caught / n).toBeGreaterThan(0.75);
	}, SLOW);
});

describe("kana that learners mix up", () => {
	const byChar = new Map(ALL.map((k) => [k.c, k]));
	// ぬ/め differ only by the loop at the end; シ/ツ and ソ/ン by stroke direction and slant.
	const PAIRS = ["ぬめ", "めぬ", "シツ", "ツシ", "ソン", "ンソ", "あお", "おあ"];

	test("writing one for the other is rejected", () => {
		// Pairs accepted more than twice in 40 checks (20 drawings, blind and live).
		const leaky: string[] = [];
		for (const pair of PAIRS) {
			const drawn = byChar.get(pair[0]!)!;
			const asked = byChar.get(pair[1]!)!;
			let accepted = 0;
			for (let seed = 1; seed <= 20; seed++) {
				const d = stylize(drawn.strokes, CASUAL, seed, drawn.groups);
				if (scoreStrokes(d, asked.strokes, new Set(), asked.groups).passed) accepted++;
				if (liveAccepts(d, asked.strokes, asked.groups)) accepted++;
			}
			if (accepted > 2) leaky.push(`${pair[0]} as ${pair[1]}: ${accepted}/40`);
		}
		expect(leaky).toEqual([]);
	});

	test("loops are counted, tremor is not", () => {
		const loops = (c: string) => byChar.get(c)!.strokes.map(loopCount);
		expect(loops("ぬ")).toEqual([0, 2]);
		expect(loops("め")).toEqual([0, 1]);
		expect(loops("一")).toEqual([0]);
		const shaky = stylize(byChar.get("一")!.strokes, MESSY, 3);
		expect(loopCount(shaky[0]!)).toBe(0);
	});
});

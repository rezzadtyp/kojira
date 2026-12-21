// Deterministic handwriting scoring against KanjiVG strokes. Pure functions only: no DOM, no storage.
//
// People write the same kanji in different hands: bigger, smaller, tilted, with short or long
// strokes, hooks left off. So a stroke is judged on three things with separate tolerances:
//   form      its own shape, ignoring size and place (most weight)
//   position  where it sits, after fitting the writer's overall size and offset
//   length    how long it is, relative to the same fit
import {
	alignTo,
	centroid,
	directionAgreement,
	fitSimilarity,
	formDistance,
	pathLength,
	resample,
	reversed,
	type Similarity,
	type Stroke,
	loopCount,
	straightness,
	unfit,
} from "#/lib/handwriting/geometry";

export type StrokeVerdict = "ok" | "order" | "reversed" | "shape" | "missing";

export type PerStroke = {
	/** Reference stroke index, 0-based. */
	index: number;
	/** Where this stroke belongs in the order, 1-based. */
	expectedOrder: number;
	/** Which drawn stroke matched it, 1-based; null if none did. */
	matchedOrder: number | null;
	isCorrectOrder: boolean;
	isReversed: boolean;
	/** Shape accuracy of this stroke, 0–100. */
	score: number;
	verdict: StrokeVerdict;
	hinted: boolean;
	feedback: string;
};

export type StrokeScoreResult = {
	overallScore: number;
	shapeScore: number;
	orderScore: number;
	directionScore: number;
	/** One entry per reference stroke, in the correct order. */
	perStroke: PerStroke[];
	/** Status of each drawn stroke, in the order drawn: the verdict of the stroke it matched, or "extra". */
	drawn: (StrokeVerdict | "extra")[];
	expectedCount: number;
	drawnCount: number;
	passed: boolean;
};

/** A tolerance: the value that still scores 100, and the one that scores 0. */
type Range = readonly [full: number, zero: number];
export type Tolerance = { form: Range; position: Range; length: Range };

/** Finished drawings, after fitting the writer's size and offset. */
const FINAL: Tolerance = {
	form: [0.1, 0.4],
	// After the whole-character fit, placement is reliable, and it is what tells apart
	// kanji built from the same strokes (右 and 石, 土 and 口).
	position: [4, 18],
	length: [Math.log(1.3), Math.log(2)],
};
/** Live checks once a few strokes have fixed the writer's size and offset. */
const LIVE: Tolerance = {
	form: [0.1, 0.4],
	position: [11, 40],
	length: [Math.log(1.5), Math.log(3)],
};
/** The first live stroke: nothing yet says how big or where the learner writes. */
const FIRST: Tolerance = {
	form: [0.1, 0.4],
	position: [22, 60],
	length: [Math.log(2), Math.log(4)],
};

const WEIGHT = { form: 0.6, position: 0.25, length: 0.15 };
/** Share of a stroke's score that placement (position and length) can take away. */
const PLACE_SHARE = 0.45;
/** Dots have little form to compare: place matters more. */
const DOT_WEIGHT = { form: 0.25, position: 0.55, length: 0.2 };

/** A stroke scoring below this is the wrong shape or in the wrong place. */
export const STROKE_PASS = 50;
/** Pairs scoring below this are not the same stroke at all. */
const NO_MATCH = 15;
/** Strokes shorter than this (dots) have no reliable direction. */
const DOT = 14;
/** Reference strokes up to SHORT long are judged as dots, from LONG on as full strokes. */
const SHORT = 9;
const LONG = 32;
/** Form distance added per missing or extra loop; enough on its own to fail the stroke. */
const LOOP_PENALTY = 0.3;
/** Overall score needed to pass a kanji. */
export const PASS = 70;

const SCORE_WEIGHTS = { shape: 0.6, order: 0.25, direction: 0.15 };

const ramp = (v: number, [full, zero]: Range) =>
	clamp((100 * (zero - v)) / (zero - full));

export type StrokeComparison = {
	score: number;
	isReversed: boolean;
};

/**
 * Compares one drawn stroke with one reference stroke, both resampled and in the reference box.
 */
// The same strokes are compared many times while matching, so their loops are counted once.
const loopCache = new WeakMap<Stroke, number>();
function loops(s: Stroke): number {
	let n = loopCache.get(s);
	if (n === undefined) {
		n = loopCount(s);
		loopCache.set(s, n);
	}
	return n;
}

export function compareStroke(
	a: Stroke,
	b: Stroke,
	tol: Tolerance = FINAL,
): StrokeComparison {
	const refLen = pathLength(b);
	// 0 for a dot, 1 for a full stroke. Short strokes (dots, ticks) are drawn as quick taps
	// in any shape, so the shorter the stroke, the more its place counts and the less its form.
	const full = Math.min(1, Math.max(0, (refLen - SHORT) / (LONG - SHORT)));
	const hasDirection = refLen >= DOT;
	const fwd = formDistance(a, b);
	const rev = formDistance(reversed(a), b);
	// Reversed only when the backwards reading is clearly the better one.
	const isReversed =
		hasDirection && rev + 0.05 < fwd && directionAgreement(a, b) < 0;
	// A big gap in straightness (a loop against a line) adds to the form distance;
	// hooks and bends stay well under the 0.35 allowance.
	const bent =
		full * Math.max(0, Math.abs(straightness(a) - straightness(b)) - 0.35);
	// A loop the letter needs, left out or added (め for ぬ, ぬ for め). Extra loops count only
	// where the reference has one: elsewhere a stray curl at a sharp turn is just handwriting.
	const want = full ? loops(b) : 0;
	const got = full ? loops(a) : 0;
	const loopGap =
		full * (Math.max(0, want - got) + (want ? Math.max(0, got - want) : 0));
	const form =
		(hasDirection && !isReversed ? fwd : Math.min(fwd, rev)) +
		0.5 * bent +
		LOOP_PENALTY * loopGap;
	const ca = centroid(a);
	const cb = centroid(b);
	const position = Math.hypot(ca.x - cb.x, ca.y - cb.y);
	const length = Math.abs(
		Math.log(Math.max(pathLength(a), 2) / Math.max(refLen, 2)),
	);
	const formScore = ramp(form, tol.form);
	const placeOf = (w: { position: number; length: number }) =>
		(w.position * ramp(position, tol.position) +
			w.length * ramp(length, tol.length)) /
		(w.position + w.length);
	// Full strokes: form gates the score (a wrong shape in the right place is still wrong) and
	// placement can cost up to 45% of it. Dots: mostly placement.
	const strokeScore =
		formScore * (1 - PLACE_SHARE + (PLACE_SHARE * placeOf(WEIGHT)) / 100);
	const dotScore =
		DOT_WEIGHT.form * formScore + (1 - DOT_WEIGHT.form) * placeOf(DOT_WEIGHT);
	const score = Math.round(full * strokeScore + (1 - full) * dotScore);
	return { score, isReversed };
}

/**
 * Scores a finished drawing. Drawn strokes are matched to reference strokes (optimal
 * assignment), so one stroke out of place only flags that stroke. Two passes: a rough
 * bounding-box fit to find the matches, then a least-squares fit on the matched strokes.
 * `hinted` marks reference strokes the learner was shown; their score is capped.
 */
export function scoreStrokes(
	drawnRaw: Stroke[],
	refRaw: Stroke[],
	hinted: ReadonlySet<number> = new Set(),
	groups: number[][] = [],
): StrokeScoreResult {
	const ref = refRaw.map((s) => resample(s));
	const raw = drawnRaw.map((s) => resample(s));

	let drawn = alignTo(raw, ref);
	let { cmp, assign } = match(drawn, ref);
	const fitted = fitPairs(
		raw,
		ref,
		assign.map((j, i) => [i, j] as const).filter(([, j]) => j >= 0),
	);
	if (fitted) {
		drawn = raw.map((s) => unfit(s, fitted));
		({ cmp, assign } = match(drawn, ref));
	}
	// Third pass: align each component on its own (a whole 言 written a little low is fine).
	if (fitted && groups.length > 1) {
		const local = groupFits(
			raw,
			ref,
			assign
				.map((j, i) => [i, j] as const)
				.filter(([i, j]) => j >= 0 && cmp[i]![j]!.score >= NO_MATCH),
			groups,
			fitted,
		);
		if (local.size) {
			drawn = raw.map((s, i) => {
				const f = local.get(assign[i]!);
				return f ? unfit(s, f) : drawn[i]!;
			});
			({ cmp, assign } = match(drawn, ref));
		}
	}

	// Matched pairs, kept only when the two strokes are plausibly the same stroke.
	const refToDrawn = new Map<number, number>();
	assign.forEach((j, i) => {
		if (j >= 0 && cmp[i]![j]!.score >= NO_MATCH) refToDrawn.set(j, i);
	});

	// Order: the largest set of matches whose drawn order agrees with the reference order.
	const pairs = [...refToDrawn.entries()]
		.map(([j, i]) => ({ i, j }))
		.sort((p, q) => p.i - q.i);
	const inOrder = new Set(longestIncreasing(pairs.map((p) => p.j)));

	const perStroke = ref.map((_, j): PerStroke => {
		const i = refToDrawn.get(j);
		if (i === undefined) return entry(j, null, false, false, 0, hinted.has(j));
		const c = cmp[i]![j]!;
		return entry(
			j,
			i + 1,
			inOrder.has(j),
			c.isReversed,
			c.score,
			hinted.has(j),
		);
	});

	const drawnStatus = drawn.map((_, i): StrokeVerdict | "extra" => {
		const j = assign[i]!;
		return j >= 0 && refToDrawn.get(j) === i ? perStroke[j]!.verdict : "extra";
	});

	return summarize(perStroke, drawnStatus);
}

function match(drawn: Stroke[], ref: Stroke[]) {
	const cmp = drawn.map((a) => ref.map((b) => compareStroke(a, b)));
	const assign = hungarian(cmp.map((row) => row.map((c) => 100 - c.score)));
	return { cmp, assign };
}

/** Writer's size and offset, fitted on pairs of (drawn index, reference index). */
function fitPairs(
	drawn: Stroke[],
	ref: Stroke[],
	pairs: (readonly [number, number])[],
): Similarity | null {
	if (!pairs.length) return null;
	return fitSimilarity(
		pairs.flatMap(([i]) => drawn[i]!),
		pairs.flatMap(([, j]) => ref[j]!),
	);
}

/** Per-component fits stay within this factor of the whole-character scale. */
const GROUP_SCALE = 1.4;

/**
 * Size and offset per component, fitted on its matched strokes (two or more). Maps each
 * reference stroke of a fitted component to that component's fit.
 */
function groupFits(
	drawn: Stroke[],
	ref: Stroke[],
	pairs: (readonly [number, number])[],
	groups: number[][],
	global: Similarity,
): Map<number, Similarity> {
	const out = new Map<number, Similarity>();
	for (const g of groups) {
		const inGroup = new Set(g);
		const gp = pairs.filter(([, j]) => inGroup.has(j));
		if (gp.length < 2) continue;
		const f = fitPairs(drawn, ref, gp);
		if (!f) continue;
		const ratio = f.scale / global.scale;
		if (ratio > GROUP_SCALE || ratio < 1 / GROUP_SCALE) continue;
		for (const j of g) out.set(j, f);
	}
	return out;
}

// ---------- Stroke-by-stroke (recall and guided modes) ----------

export type LiveCheck =
	| { kind: "ok"; score: number }
	| { kind: "reversed" }
	| { kind: "order"; matches: number } // the stroke drawn is reference stroke `matches`
	| { kind: "shape" };

/** Score a live stroke needs to be accepted. */
const LIVE_PASS = 40;
/** A later stroke must fit this much better before the stroke counts as out of order. */
const ORDER_MARGIN = 20;

/**
 * Checks one new stroke while the learner writes. `accepted` are the strokes already accepted
 * (they match reference strokes 0..n-1); they fix the writer's size and offset.
 */
export function checkLiveStroke(
	stroke: Stroke,
	accepted: Stroke[],
	refRaw: Stroke[],
	groups: number[][] = [],
): LiveCheck {
	const next = accepted.length;
	if (next >= refRaw.length) return { kind: "shape" };
	const ref = refRaw.map((s) => resample(s));
	const done = accepted.map((s) => resample(s));
	const all = accepted.map((_, i) => [i, i] as const);
	const global = fitPairs(done, ref, all);
	// Inside a component already begun (two strokes or more), align to that component.
	const group = groups.find((g) => g.includes(next));
	const local =
		global && group
			? groupFits(
					done,
					ref,
					all.filter(([i]) => group.includes(i)),
					[group],
					global,
				).get(next)
			: undefined;
	const fit = local ?? global;
	const a = resample(fit ? unfit(stroke, fit) : stroke);
	const tol = next === 0 ? FIRST : LIVE;

	const c = compareStroke(a, ref[next]!, tol);
	let best = -1;
	let bestScore = -1;
	for (let j = next + 1; j < ref.length; j++) {
		const o = compareStroke(a, ref[j]!, tol);
		if (o.score > bestScore) {
			best = j;
			bestScore = o.score;
		}
	}
	const laterFitsBetter =
		best >= 0 && bestScore >= LIVE_PASS && bestScore >= c.score + ORDER_MARGIN;

	if (c.score >= LIVE_PASS && !laterFitsBetter)
		return c.isReversed ? { kind: "reversed" } : { kind: "ok", score: c.score };
	return laterFitsBetter ? { kind: "order", matches: best } : { kind: "shape" };
}

/** Mistakes made on one reference stroke before it was accepted. */
export type StrokeLog = {
	order: number;
	reversed: number;
	shape: number;
	hinted: boolean;
};

export const emptyLog = (): StrokeLog => ({
	order: 0,
	reversed: 0,
	shape: 0,
	hinted: false,
});

/**
 * Scores a drawing made stroke by stroke. Every accepted stroke is in the right place in the
 * order, so the mistakes logged on the way decide order and direction, and cost shape points.
 */
export function scoreLive(
	accepted: Stroke[],
	refRaw: Stroke[],
	logs: StrokeLog[],
	groups: number[][] = [],
): StrokeScoreResult {
	const ref = refRaw.map((s) => resample(s));
	const raw = accepted.map((s) => resample(s));
	const pairs = raw.map((_, i) => [i, i] as const);
	const fit = fitPairs(raw, ref, pairs);
	const local = fit ? groupFits(raw, ref, pairs, groups, fit) : new Map();
	const drawn = raw.map((s, i) => {
		const f = local.get(i) ?? fit;
		return f ? unfit(s, f) : s;
	});
	const perStroke = ref.map((b, j): PerStroke => {
		const log = logs[j] ?? emptyLog();
		const a = drawn[j];
		if (!a) return entry(j, null, false, false, 0, log.hinted);
		// Accepted strokes were judged right; the final score only grades how well.
		const base = Math.max(compareStroke(a, b).score, STROKE_PASS);
		const score = Math.round(base * 0.85 ** log.shape);
		return entry(
			j,
			j + 1,
			log.order === 0,
			log.reversed > 0,
			score,
			log.hinted,
		);
	});
	return summarize(
		perStroke,
		drawn.map((_, i) => perStroke[i]!.verdict),
	);
}

// ---------- Helpers ----------

function entry(
	index: number,
	matchedOrder: number | null,
	isCorrectOrder: boolean,
	isReversed: boolean,
	rawScore: number,
	hinted: boolean,
): PerStroke {
	const score = hinted ? Math.min(rawScore, 50) : rawScore;
	const n = index + 1;
	const verdict: StrokeVerdict =
		matchedOrder === null
			? "missing"
			: score < STROKE_PASS && !hinted
				? "shape"
				: isReversed
					? "reversed"
					: !isCorrectOrder
						? "order"
						: "ok";
	const base =
		verdict === "missing"
			? `Goresan ${n} tidak ada`
			: verdict === "shape"
				? `Goresan ${n}: bentuk atau posisinya meleset`
				: verdict === "reversed"
					? `Goresan ${n}: arahnya terbalik`
					: verdict === "order"
						? matchedOrder === n
							? `Goresan ${n}: sempat ditulis tidak berurutan`
							: `Goresan ${n}: kamu tulis sebagai goresan ke-${matchedOrder}`
						: `Goresan ${n}: tepat`;
	return {
		index,
		expectedOrder: n,
		matchedOrder,
		isCorrectOrder,
		isReversed,
		score,
		verdict,
		hinted,
		feedback: hinted ? `${base} (pakai petunjuk)` : base,
	};
}

function summarize(
	perStroke: PerStroke[],
	drawn: (StrokeVerdict | "extra")[],
): StrokeScoreResult {
	const n = perStroke.length || 1;
	const extras = drawn.filter((d) => d === "extra").length;
	const shapeScore = Math.round(
		(perStroke.reduce((s, p) => s + p.score, 0) / n) * (n / (n + extras)),
	);
	// Order and direction only count for strokes whose shape was recognised.
	const recognised = perStroke.filter(
		(p) => p.verdict !== "shape" && p.verdict !== "missing",
	);
	const orderScore = Math.round(
		(100 * recognised.filter((p) => p.isCorrectOrder).length) / n,
	);
	const directionScore = Math.round(
		(100 * recognised.filter((p) => !p.isReversed).length) / n,
	);
	const overallScore = Math.round(
		SCORE_WEIGHTS.shape * shapeScore +
			SCORE_WEIGHTS.order * orderScore +
			SCORE_WEIGHTS.direction * directionScore,
	);
	return {
		overallScore,
		shapeScore,
		orderScore,
		directionScore,
		perStroke,
		drawn,
		expectedCount: perStroke.length,
		drawnCount: drawn.length,
		// Every stroke must be recognisable; a high average cannot hide a wrong stroke.
		passed: overallScore >= PASS && recognised.length === perStroke.length,
	};
}

const clamp = (v: number) => Math.max(0, Math.min(100, v));

/**
 * Minimum-cost assignment of rows to columns (Hungarian algorithm). Works for any shape:
 * returns, for each row, its column, or -1 when there are more rows than columns.
 */
export function hungarian(cost: number[][]): number[] {
	const rows = cost.length;
	const cols = rows ? cost[0]!.length : 0;
	const n = Math.max(rows, cols);
	if (!n) return [];
	const BIG = 1e6;
	const a = (i: number, j: number) =>
		i < rows && j < cols ? cost[i]![j]! : BIG;

	const u = new Float64Array(n + 1);
	const v = new Float64Array(n + 1);
	const p = new Int32Array(n + 1); // p[col] = row (1-based)
	const way = new Int32Array(n + 1);
	for (let i = 1; i <= n; i++) {
		p[0] = i;
		let j0 = 0;
		const minv = new Float64Array(n + 1).fill(Infinity);
		const used = new Uint8Array(n + 1);
		do {
			used[j0] = 1;
			const i0 = p[j0]!;
			let delta = Infinity;
			let j1 = 0;
			for (let j = 1; j <= n; j++) {
				if (used[j]) continue;
				const cur = a(i0 - 1, j - 1) - u[i0]! - v[j]!;
				if (cur < minv[j]!) {
					minv[j] = cur;
					way[j] = j0;
				}
				if (minv[j]! < delta) {
					delta = minv[j]!;
					j1 = j;
				}
			}
			for (let j = 0; j <= n; j++) {
				if (used[j]) {
					u[p[j]!] += delta;
					v[j] -= delta;
				} else minv[j] -= delta;
			}
			j0 = j1;
		} while (p[j0] !== 0);
		do {
			const j1 = way[j0]!;
			p[j0] = p[j1]!;
			j0 = j1;
		} while (j0);
	}
	const out = new Array<number>(rows).fill(-1);
	for (let j = 1; j <= n; j++) {
		const i = p[j]! - 1;
		if (i < rows && j - 1 < cols) out[i] = j - 1;
	}
	return out;
}

/** Values of one longest strictly increasing subsequence. */
export function longestIncreasing(xs: number[]): number[] {
	const tails: number[] = []; // index into xs of the smallest tail for each length
	const prev = new Array<number>(xs.length).fill(-1);
	xs.forEach((x, i) => {
		let lo = 0;
		let hi = tails.length;
		while (lo < hi) {
			const mid = (lo + hi) >> 1;
			if (xs[tails[mid]!]! < x) lo = mid + 1;
			else hi = mid;
		}
		if (lo > 0) prev[i] = tails[lo - 1]!;
		tails[lo] = i;
	});
	const out: number[] = [];
	for (
		let i = tails.length ? tails[tails.length - 1]! : -1;
		i >= 0;
		i = prev[i]!
	)
		out.push(xs[i]!);
	return out.reverse();
}

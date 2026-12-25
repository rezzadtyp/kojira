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
	index: number;
	expectedOrder: number;
	matchedOrder: number | null;
	isCorrectOrder: boolean;
	isReversed: boolean;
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
	perStroke: PerStroke[];
	drawn: (StrokeVerdict | "extra")[];
	expectedCount: number;
	drawnCount: number;
	passed: boolean;
};

type Range = readonly [full: number, zero: number];
export type Tolerance = { form: Range; position: Range; length: Range };

const FINAL: Tolerance = {
	form: [0.1, 0.4],
	position: [4, 18],
	length: [Math.log(1.3), Math.log(2)],
};
const LIVE: Tolerance = {
	form: [0.1, 0.4],
	position: [11, 40],
	length: [Math.log(1.5), Math.log(3)],
};
const FIRST: Tolerance = {
	form: [0.1, 0.4],
	position: [22, 60],
	length: [Math.log(2), Math.log(4)],
};

const WEIGHT = { form: 0.6, position: 0.25, length: 0.15 };
const PLACE_SHARE = 0.45;
const DOT_WEIGHT = { form: 0.25, position: 0.55, length: 0.2 };

export const STROKE_PASS = 50;
const NO_MATCH = 15;
const DOT = 14;
const SHORT = 9;
const LONG = 32;
const LOOP_PENALTY = 0.3;
export const PASS = 70;

const SCORE_WEIGHTS = { shape: 0.6, order: 0.25, direction: 0.15 };

const ramp = (v: number, [full, zero]: Range) =>
	clamp((100 * (zero - v)) / (zero - full));

export type StrokeComparison = {
	score: number;
	isReversed: boolean;
};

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
	const full = Math.min(1, Math.max(0, (refLen - SHORT) / (LONG - SHORT)));
	const hasDirection = refLen >= DOT;
	const fwd = formDistance(a, b);
	const rev = formDistance(reversed(a), b);
	const isReversed =
		hasDirection && rev + 0.05 < fwd && directionAgreement(a, b) < 0;
	const bent =
		full * Math.max(0, Math.abs(straightness(a) - straightness(b)) - 0.35);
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
	const strokeScore =
		formScore * (1 - PLACE_SHARE + (PLACE_SHARE * placeOf(WEIGHT)) / 100);
	const dotScore =
		DOT_WEIGHT.form * formScore + (1 - DOT_WEIGHT.form) * placeOf(DOT_WEIGHT);
	const score = Math.round(full * strokeScore + (1 - full) * dotScore);
	return { score, isReversed };
}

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

	const refToDrawn = new Map<number, number>();
	assign.forEach((j, i) => {
		if (j >= 0 && cmp[i]![j]!.score >= NO_MATCH) refToDrawn.set(j, i);
	});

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

const GROUP_SCALE = 1.4;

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

export type LiveCheck =
	| { kind: "ok"; score: number }
	| { kind: "reversed" }
	| { kind: "order"; matches: number }
	| { kind: "shape" };

const LIVE_PASS = 40;
const ORDER_MARGIN = 20;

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
		passed: overallScore >= PASS && recognised.length === perStroke.length,
	};
}

const clamp = (v: number) => Math.max(0, Math.min(100, v));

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
	const p = new Int32Array(n + 1);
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

export function longestIncreasing(xs: number[]): number[] {
	const tails: number[] = [];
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

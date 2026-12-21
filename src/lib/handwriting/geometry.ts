// Pure geometry for handwriting: SVG path flattening, resampling, alignment and distances.
// Coordinates are in KanjiVG's 109 × 109 box throughout.

export type Pt = { x: number; y: number };
export type Stroke = Pt[];

export const BOX = 109;
export const SAMPLES = 32;

// ---------- SVG path → polyline ----------

const TOKEN = /[MmLlHhVvCcSsQqTtZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;
const CURVE_STEPS = 16;

/**
 * Flattens an SVG path `d` (M L H V C S Q T Z, absolute or relative) into a polyline.
 * KanjiVG strokes use only these commands.
 */
export function flattenPath(d: string): Stroke {
	const tokens = d.match(TOKEN) ?? [];
	const out: Pt[] = [];
	let i = 0;
	let cmd = "";
	let cur: Pt = { x: 0, y: 0 };
	let start: Pt = { x: 0, y: 0 };
	let lastCtrl: Pt | null = null; // reflected by S and T
	let lastCmd = "";

	const isCmd = (t: string | undefined) => !!t && /^[A-Za-z]$/.test(t);
	const num = () => Number(tokens[i++]);
	const pt = (rel: boolean): Pt => {
		const x = num();
		const y = num();
		return rel ? { x: cur.x + x, y: cur.y + y } : { x, y };
	};
	const lineTo = (p: Pt) => {
		out.push(p);
		cur = p;
	};
	const cubic = (c1: Pt, c2: Pt, p: Pt) => {
		const p0 = cur;
		for (let s = 1; s <= CURVE_STEPS; s++) {
			const t = s / CURVE_STEPS;
			const u = 1 - t;
			out.push({
				x:
					u * u * u * p0.x +
					3 * u * u * t * c1.x +
					3 * u * t * t * c2.x +
					t * t * t * p.x,
				y:
					u * u * u * p0.y +
					3 * u * u * t * c1.y +
					3 * u * t * t * c2.y +
					t * t * t * p.y,
			});
		}
		cur = p;
	};
	const quad = (c: Pt, p: Pt) => {
		// Raise to cubic.
		const c1 = {
			x: cur.x + (2 / 3) * (c.x - cur.x),
			y: cur.y + (2 / 3) * (c.y - cur.y),
		};
		const c2 = {
			x: p.x + (2 / 3) * (c.x - p.x),
			y: p.y + (2 / 3) * (c.y - p.y),
		};
		cubic(c1, c2, p);
	};
	const reflect = (): Pt =>
		lastCtrl ? { x: 2 * cur.x - lastCtrl.x, y: 2 * cur.y - lastCtrl.y } : cur;

	while (i < tokens.length) {
		if (isCmd(tokens[i])) cmd = tokens[i++]!;
		else if (!cmd) break;
		const rel = cmd === cmd.toLowerCase();
		const C = cmd.toUpperCase();
		switch (C) {
			case "M": {
				const p = pt(rel);
				out.push(p);
				cur = start = p;
				lastCtrl = null;
				// Further pairs after M are implicit line-tos.
				cmd = rel ? "l" : "L";
				break;
			}
			case "L":
				lineTo(pt(rel));
				lastCtrl = null;
				break;
			case "H": {
				const x = num();
				lineTo({ x: rel ? cur.x + x : x, y: cur.y });
				lastCtrl = null;
				break;
			}
			case "V": {
				const y = num();
				lineTo({ x: cur.x, y: rel ? cur.y + y : y });
				lastCtrl = null;
				break;
			}
			case "C": {
				const c1 = pt(rel);
				const c2 = pt(rel);
				const p = pt(rel);
				cubic(c1, c2, p);
				lastCtrl = c2;
				break;
			}
			case "S": {
				const c1 = /[CS]/.test(lastCmd) ? reflect() : cur;
				const c2 = pt(rel);
				const p = pt(rel);
				cubic(c1, c2, p);
				lastCtrl = c2;
				break;
			}
			case "Q": {
				const c = pt(rel);
				const p = pt(rel);
				quad(c, p);
				lastCtrl = c;
				break;
			}
			case "T": {
				const c = /[QT]/.test(lastCmd) ? reflect() : cur;
				const p = pt(rel);
				quad(c, p);
				lastCtrl = c;
				break;
			}
			case "Z":
				lineTo(start);
				lastCtrl = null;
				break;
			default:
				return out; // unsupported command (arcs): stop rather than guess
		}
		lastCmd = C;
		if (out.some((p) => Number.isNaN(p.x) || Number.isNaN(p.y))) return [];
	}
	return out;
}

// ---------- Resampling and measures ----------

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

export function pathLength(s: Stroke): number {
	let l = 0;
	for (let i = 1; i < s.length; i++) l += dist(s[i - 1]!, s[i]!);
	return l;
}

/** `n` points spaced evenly along the stroke. */
export function resample(s: Stroke, n = SAMPLES): Stroke {
	if (!s.length) return [];
	const total = pathLength(s);
	if (s.length === 1 || total === 0)
		return Array.from({ length: n }, () => ({ ...s[0]! }));
	const step = total / (n - 1);
	const out: Pt[] = [{ ...s[0]! }];
	let acc = 0;
	let prev = s[0]!;
	let i = 1;
	while (i < s.length && out.length < n - 1) {
		const cur = s[i]!;
		const seg = dist(prev, cur);
		if (seg > 0 && acc + seg >= step) {
			const t = (step - acc) / seg;
			const q = {
				x: prev.x + t * (cur.x - prev.x),
				y: prev.y + t * (cur.y - prev.y),
			};
			out.push(q);
			prev = q;
			acc = 0;
		} else {
			acc += seg;
			prev = cur;
			i++;
		}
	}
	while (out.length < n) out.push({ ...s[s.length - 1]! });
	return out;
}

export type Box = { minX: number; minY: number; maxX: number; maxY: number };

export function bounds(strokes: Stroke[]): Box {
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	for (const s of strokes)
		for (const p of s) {
			if (p.x < minX) minX = p.x;
			if (p.y < minY) minY = p.y;
			if (p.x > maxX) maxX = p.x;
			if (p.y > maxY) maxY = p.y;
		}
	return { minX, minY, maxX, maxY };
}

/**
 * Moves and scales the drawing so its bounding box sits where the reference's does
 * (same centre, same larger side). Tolerates small, large and off-centre writing.
 */
export function alignTo(drawn: Stroke[], ref: Stroke[]): Stroke[] {
	if (!drawn.length || !ref.length) return drawn;
	const a = bounds(drawn);
	const b = bounds(ref);
	const sa = Math.max(a.maxX - a.minX, a.maxY - a.minY, 1e-6);
	const sb = Math.max(b.maxX - b.minX, b.maxY - b.minY, 1e-6);
	const k = sb / sa;
	const ax = (a.minX + a.maxX) / 2;
	const ay = (a.minY + a.maxY) / 2;
	const bx = (b.minX + b.maxX) / 2;
	const by = (b.minY + b.maxY) / 2;
	return drawn.map((s) =>
		s.map((p) => ({ x: bx + (p.x - ax) * k, y: by + (p.y - ay) * k })),
	);
}

export function translate(s: Stroke, dx: number, dy: number): Stroke {
	return s.map((p) => ({ x: p.x + dx, y: p.y + dy }));
}

export function centroid(s: Stroke): Pt {
	let x = 0;
	let y = 0;
	for (const p of s) {
		x += p.x;
		y += p.y;
	}
	return { x: x / s.length, y: y / s.length };
}

/** Mean distance between points at the same index. Both strokes must be resampled to the same length. */
export function meanDistance(a: Stroke, b: Stroke): number {
	let sum = 0;
	for (let i = 0; i < a.length; i++) sum += dist(a[i]!, b[i]!);
	return sum / a.length;
}

/** Discrete Fréchet distance: the worst gap when walking both strokes forward together. */
export function frechet(a: Stroke, b: Stroke): number {
	const n = a.length;
	const m = b.length;
	const ca = new Float64Array(n * m);
	for (let i = 0; i < n; i++)
		for (let j = 0; j < m; j++) {
			const d = dist(a[i]!, b[j]!);
			const k = i * m + j;
			if (i === 0 && j === 0) ca[k] = d;
			else if (i === 0) ca[k] = Math.max(ca[k - 1]!, d);
			else if (j === 0) ca[k] = Math.max(ca[k - m]!, d);
			else
				ca[k] = Math.max(Math.min(ca[k - m]!, ca[k - 1]!, ca[k - m - 1]!), d);
		}
	return ca[n * m - 1]!;
}

/** Shape distance: half mean point distance, half Fréchet. Lower is closer; in box units. */
export function shapeDistance(a: Stroke, b: Stroke): number {
	return 0.5 * meanDistance(a, b) + 0.5 * frechet(a, b);
}

/**
 * How much the drawn stroke runs the same way as the reference, from -1 (opposite) to 1:
 * the start-to-end vector and the per-segment vectors, averaged.
 */
export function directionAgreement(a: Stroke, b: Stroke): number {
	const cos = (ux: number, uy: number, vx: number, vy: number) => {
		const l = Math.hypot(ux, uy) * Math.hypot(vx, vy);
		return l === 0 ? 0 : (ux * vx + uy * vy) / l;
	};
	const ends = cos(
		a[a.length - 1]!.x - a[0]!.x,
		a[a.length - 1]!.y - a[0]!.y,
		b[b.length - 1]!.x - b[0]!.x,
		b[b.length - 1]!.y - b[0]!.y,
	);
	let seg = 0;
	for (let i = 1; i < a.length; i++)
		seg += cos(
			a[i]!.x - a[i - 1]!.x,
			a[i]!.y - a[i - 1]!.y,
			b[i]!.x - b[i - 1]!.x,
			b[i]!.y - b[i - 1]!.y,
		);
	seg /= a.length - 1;
	return 0.5 * ends + 0.5 * seg;
}

export const reversed = (s: Stroke): Stroke => [...s].reverse();

/**
 * Form distance: compares only the shape of two strokes, ignoring where they are and how long
 * they are (each is centred and scaled to unit length). 0 = same form; about 0.5 = unrelated.
 * Both strokes must be resampled to the same length.
 */
export function formDistance(a: Stroke, b: Stroke): number {
	const unit = (s: Stroke) => {
		const c = centroid(s);
		const k = 1 / Math.max(pathLength(s), 1);
		return s.map((p) => ({ x: (p.x - c.x) * k, y: (p.y - c.y) * k }));
	};
	return meanDistance(unit(a), unit(b));
}

/**
 * End-to-end distance over path length: 1 for a straight line, near 0 for a loop.
 * Measured on a coarse copy, so hand tremor does not make a line look curly.
 */
export function straightness(s: Stroke): number {
	const c = resample(s, 8);
	const len = pathLength(c);
	return len < 1 ? 1 : dist(c[0]!, c[c.length - 1]!) / len;
}

function segmentsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
	const den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
	if (Math.abs(den) < 1e-9) return false;
	const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den;
	const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / den;
	return t > 0 && t < 1 && u > 0 && u < 1;
}

/**
 * Closed loops in a stroke, such as the curl at the end of ぬ or ね: places where the stroke
 * crosses itself around a stretch of at least 8 units and a tenth of its length. Smaller
 * crossings are tremor, not loops.
 */
export function loopCount(s: Stroke): number {
	const p = resample(s, SAMPLES);
	const step = pathLength(p) / (p.length - 1);
	const min = Math.max(8, 0.1 * pathLength(p));
	let n = 0;
	for (let i = 0; i < p.length - 1; i++)
		for (let j = i + 2; j < p.length - 1; j++)
			if (
				(j - i) * step >= min &&
				segmentsCross(p[i]!, p[i + 1]!, p[j]!, p[j + 1]!)
			)
				n++;
	return n;
}

export type Similarity = { scale: number; tx: number; ty: number };

/**
 * Least-squares uniform scale and offset taking reference points onto drawn points
 * (drawn ≈ scale · ref + t). Pairs of points must correspond. Scale is kept within 0.4–2.5.
 */
export function fitSimilarity(drawn: Pt[], ref: Pt[]): Similarity {
	const n = Math.min(drawn.length, ref.length);
	if (!n) return { scale: 1, tx: 0, ty: 0 };
	let ux = 0;
	let uy = 0;
	let rx = 0;
	let ry = 0;
	for (let i = 0; i < n; i++) {
		ux += drawn[i]!.x;
		uy += drawn[i]!.y;
		rx += ref[i]!.x;
		ry += ref[i]!.y;
	}
	ux /= n;
	uy /= n;
	rx /= n;
	ry /= n;
	let num = 0;
	let den = 0;
	for (let i = 0; i < n; i++) {
		const ax = ref[i]!.x - rx;
		const ay = ref[i]!.y - ry;
		num += ax * (drawn[i]!.x - ux) + ay * (drawn[i]!.y - uy);
		den += ax * ax + ay * ay;
	}
	const scale = den > 1e-6 ? Math.min(2.5, Math.max(0.4, num / den)) : 1;
	return { scale, tx: ux - scale * rx, ty: uy - scale * ry };
}

/** Maps drawn points back into the reference box with a fitted similarity. */
export function unfit(s: Stroke, f: Similarity): Stroke {
	return s.map((p) => ({
		x: (p.x - f.tx) / f.scale,
		y: (p.y - f.ty) / f.scale,
	}));
}

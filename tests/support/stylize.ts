// Fake handwriting for tests: the same kanji written in a different personal style.
import { centroid, resample, type Stroke } from "#/lib/handwriting/geometry";

export function seeded(seed = 1) {
	let a = seed;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export type Style = {
	/** Per-stroke drift, in box units. */
	drift: number;
	/** Per-stroke rotation, degrees. */
	tilt: number;
	/** Per-stroke length change, e.g. 0.3 = 70%–130%. */
	stretch: number;
	/** Sideways bend, box units. */
	bend: number;
	/** Chance a stroke loses its last 20% (hooks and flicks left off). */
	dropHook: number;
	shake: number;
};

export const CASUAL: Style = { drift: 6, tilt: 10, stretch: 0.25, bend: 3, dropHook: 0.3, shake: 1.5 };
export const MESSY: Style = { drift: 9, tilt: 15, stretch: 0.35, bend: 5, dropHook: 0.5, shake: 2.5 };

export function stylize(strokes: Stroke[], style: Style, seed: number): Stroke[] {
	const r = seeded(seed);
	const u = (k: number) => (r() * 2 - 1) * k;
	// Whole character: size, proportions, place on the pad.
	const scale = 0.6 + r() * 0.4;
	const sx = scale * (1 + u(0.15));
	const sy = scale * (1 + u(0.15));
	const tx = 54.5 + u(12);
	const ty = 54.5 + u(12);
	return strokes.map((raw) => {
		let s = resample(raw, 28);
		if (r() < style.dropHook) s = resample(s.slice(0, Math.round(s.length * 0.8)), 28);
		const c = centroid(s);
		const k = 1 + u(style.stretch);
		const th = (u(style.tilt) * Math.PI) / 180;
		const dx = u(style.drift);
		const dy = u(style.drift);
		const bend = u(style.bend);
		const n = s.length;
		const out = s.map((p, i) => {
			let x = (p.x - c.x) * k;
			let y = (p.y - c.y) * k;
			[x, y] = [x * Math.cos(th) - y * Math.sin(th), x * Math.sin(th) + y * Math.cos(th)];
			// Bend sideways to the stroke's main direction.
			const a = s[0]!;
			const b = s[n - 1]!;
			const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
			const nx = -(b.y - a.y) / len;
			const ny = (b.x - a.x) / len;
			const w = Math.sin((Math.PI * i) / (n - 1)) * bend;
			x += c.x + dx + nx * w;
			y += c.y + dy + ny * w;
			return { x, y };
		});
		return out.map((p) => ({
			x: tx + (p.x - 54.5) * sx + u(style.shake),
			y: ty + (p.y - 54.5) * sy + u(style.shake),
		}));
	});
}

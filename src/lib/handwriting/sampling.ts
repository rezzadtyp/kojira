import type { KanjiStats } from "#/lib/handwriting/history";

const DAY = 86_400_000;

export function weightFor(stats: KanjiStats | undefined, now: number): number {
	if (!stats) return 3;
	const score = stats.recent ?? 50;
	const scoreFactor = 0.3 + 2 * (1 - score / 100);
	const days = Math.max(0, (now - stats.lastAt) / DAY);
	const timeFactor = 1 + Math.min(days, 14) / 7;
	return scoreFactor * timeFactor;
}

export function weightedSample<T>(
	items: T[],
	weight: (t: T) => number,
	n: number,
	rand: () => number = Math.random,
): T[] {
	return items
		.map((t) => {
			const w = Math.max(weight(t), 1e-6);
			return { t, key: Math.log(rand() || Number.MIN_VALUE) / w };
		})
		.sort((a, b) => b.key - a.key)
		.slice(0, n)
		.map((x) => x.t);
}

export function shuffle<T>(xs: T[], rand: () => number = Math.random): T[] {
	const a = [...xs];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[a[i], a[j]] = [a[j] as T, a[i] as T];
	}
	return a;
}

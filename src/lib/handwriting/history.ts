import { useSyncExternalStore } from "react";

export type QuizMode = "recall" | "blind" | "guided";

export type Attempt = {
	at: number;
	mode: QuizMode;
	overall: number;
	shape: number;
	order: number;
	direction: number;
	skipped?: boolean;
};

export type HandwritingHistory = Record<string, Attempt[]>;

export type KanjiStats = {
	attempts: number;
	lastAt: number;
	recent: number | null;
	trend: number | null;
	series: number[];
};

const KEY = "kojira.handwriting";
const PER_KANJI = 30;
const RECENT = 3;
const EMPTY: HandwritingHistory = {};

let cache: HandwritingHistory | null = null;
const listeners = new Set<() => void>();

function load(): HandwritingHistory {
	if (cache) return cache;
	try {
		const raw = localStorage.getItem(KEY);
		const v = raw ? JSON.parse(raw) : null;
		cache = v && typeof v === "object" && !Array.isArray(v) ? v : {};
	} catch {
		cache = {};
	}
	return cache as HandwritingHistory;
}

function save(next: HandwritingHistory) {
	cache = next;
	try {
		localStorage.setItem(KEY, JSON.stringify(next));
	} catch {}
	for (const l of listeners) l();
}

export const handwritingHistory = {
	get: load,
	record(ch: string, a: Attempt) {
		const h = load();
		save({ ...h, [ch]: [...(h[ch] ?? []), a].slice(-PER_KANJI) });
	},
	reset() {
		save({});
	},
	subscribe(l: () => void) {
		listeners.add(l);
		const onStorage = (e: StorageEvent) => {
			if (e.key === KEY) {
				cache = null;
				l();
			}
		};
		window.addEventListener("storage", onStorage);
		return () => {
			listeners.delete(l);
			window.removeEventListener("storage", onStorage);
		};
	},
};

export function useHandwritingHistory(): HandwritingHistory {
	return useSyncExternalStore(
		handwritingHistory.subscribe,
		handwritingHistory.get,
		() => EMPTY,
	);
}

export function statsFor(list: Attempt[] | undefined): KanjiStats | undefined {
	if (!list?.length) return undefined;
	const scored = list.filter((a) => a.mode !== "guided");
	const last = scored.slice(-RECENT);
	const series = list.slice(-8).map((a) => a.overall);
	return {
		attempts: list.length,
		lastAt: list[list.length - 1]!.at,
		recent: last.length
			? Math.round(last.reduce((s, a) => s + a.overall, 0) / last.length)
			: null,
		trend:
			list.length >= 2
				? list[list.length - 1]!.overall - list[list.length - 2]!.overall
				: null,
		series,
	};
}

export function windowAverage(
	h: HandwritingHistory,
	fromMs: number,
	toMs: number,
): { avg: number | null; count: number } {
	const xs = Object.values(h)
		.flat()
		.filter((a) => a.at >= fromMs && a.at < toMs && a.mode !== "guided");
	return {
		avg: xs.length
			? Math.round(xs.reduce((s, a) => s + a.overall, 0) / xs.length)
			: null,
		count: xs.length,
	};
}

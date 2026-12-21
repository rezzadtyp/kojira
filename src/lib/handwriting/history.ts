// Per-kanji handwriting attempts, kept in localStorage. Nothing leaves the device.
import { useSyncExternalStore } from "react";

export type QuizMode = "recall" | "blind" | "guided";

export type Attempt = {
	at: number; // epoch ms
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
	/** Average of the last few scored attempts (guided practice excluded), or null if none. */
	recent: number | null;
	/** Last score minus the one before it, or null with fewer than two. */
	trend: number | null;
	/** Scores of the last attempts, oldest first, for sparklines. */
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
	} catch {
		/* storage blocked: keep the history for this page */
	}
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
		// Another tab wrote: drop the cache.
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

/** Live view of the handwriting history; empty during server rendering. */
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

/** Average score per window, for the trend on the Saya page. */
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

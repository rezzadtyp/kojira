// Whether example sentences and proverbs show furigana and romaji. Both on by default;
// saved on the device and shared by every place that shows them.
import { useCallback, useSyncExternalStore } from "react";

export type ReadingAids = { furigana: boolean; romaji: boolean };

const KEY = "kojira.reading-aids";
const EVENT = "kojira:reading-aids";
const DEFAULT: ReadingAids = { furigana: true, romaji: true };

let cached: { raw: string | null; value: ReadingAids } | null = null;

function read(): ReadingAids {
	let raw: string | null = null;
	try {
		raw = localStorage.getItem(KEY);
	} catch {
		/* storage blocked: defaults */
	}
	if (cached && cached.raw === raw) return cached.value;
	let value = DEFAULT;
	try {
		const v = raw ? JSON.parse(raw) : null;
		value = {
			furigana: v?.furigana !== false,
			romaji: v?.romaji !== false,
		};
	} catch {
		/* bad value: defaults */
	}
	cached = { raw, value };
	return value;
}

function subscribe(onChange: () => void) {
	window.addEventListener(EVENT, onChange);
	window.addEventListener("storage", onChange);
	return () => {
		window.removeEventListener(EVENT, onChange);
		window.removeEventListener("storage", onChange);
	};
}

export function useReadingAids(): [
	ReadingAids,
	(next: Partial<ReadingAids>) => void,
] {
	const aids = useSyncExternalStore(subscribe, read, () => DEFAULT);
	const set = useCallback((next: Partial<ReadingAids>) => {
		try {
			localStorage.setItem(KEY, JSON.stringify({ ...read(), ...next }));
		} catch {
			/* not saved */
		}
		window.dispatchEvent(new Event(EVENT));
	}, []);
	return [aids, set];
}

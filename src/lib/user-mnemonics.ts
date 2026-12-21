// The learner's own mnemonics, one per kanji, kept in localStorage. Nothing leaves the device.
import { useSyncExternalStore } from "react";

export type UserMnemonic = { text: string; updatedAt: number };
type Store = Record<string, UserMnemonic>;

const KEY = "kojira.mnemonics";
/** Long enough for a few sentences, short enough to stay a mnemonic. */
export const MAX_LENGTH = 400;
const EMPTY: Store = {};

let cache: Store | null = null;
const listeners = new Set<() => void>();

function load(): Store {
	if (cache) return cache;
	try {
		const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
		cache = v && typeof v === "object" && !Array.isArray(v) ? v : {};
	} catch {
		cache = {};
	}
	return cache as Store;
}

function save(next: Store) {
	cache = next;
	try {
		localStorage.setItem(KEY, JSON.stringify(next));
	} catch {
		/* storage blocked: keep it for this page */
	}
	for (const l of listeners) l();
}

export const userMnemonics = {
	get: load,
	/** Saves a mnemonic; empty text removes it. */
	set(ch: string, text: string) {
		const t = text.trim().slice(0, MAX_LENGTH);
		const { [ch]: _, ...rest } = load();
		save(t ? { ...rest, [ch]: { text: t, updatedAt: Date.now() } } : rest);
	},
	/** Back to the default mnemonic. */
	reset(ch: string) {
		const { [ch]: _, ...rest } = load();
		save(rest);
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

/** The learner's mnemonic for one kanji, or null. Null during server rendering. */
export function useUserMnemonic(ch: string): UserMnemonic | null {
	const store = useSyncExternalStore(
		userMnemonics.subscribe,
		userMnemonics.get,
		() => EMPTY,
	);
	return store[ch] ?? null;
}

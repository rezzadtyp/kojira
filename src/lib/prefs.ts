// Small on-device state: theme, viewed kanji, recent searches. Nothing leaves the device.

export type ThemePref = "system" | "light" | "dark";

const KEYS = {
	theme: "kojira.theme",
	viewed: "kojira.viewed",
	recent: "kojira.recent",
} as const;

function read<T>(key: string, fallback: T): T {
	try {
		const raw = localStorage.getItem(key);
		return raw == null ? fallback : (JSON.parse(raw) as T);
	} catch {
		return fallback;
	}
}

function write(key: string, value: unknown) {
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {
		/* storage blocked: keep working for this page */
	}
}

export const prefs = {
	getTheme(): ThemePref {
		const v = read<string>(KEYS.theme, "system");
		return v === "light" || v === "dark" ? v : "system";
	},
	setTheme(v: ThemePref) {
		write(KEYS.theme, v);
	},
	viewed(): string[] {
		return read<string[]>(KEYS.viewed, []);
	},
	markViewed(ch: string) {
		const set = new Set(this.viewed());
		if (set.has(ch)) return;
		set.add(ch);
		write(KEYS.viewed, [...set]);
	},
	resetViewed() {
		write(KEYS.viewed, []);
	},
	recent(): string[] {
		return read<string[]>(KEYS.recent, []);
	},
	pushRecent(q: string) {
		const t = q.trim();
		if (!t) return;
		const next = [t, ...this.recent().filter((x) => x !== t)].slice(0, 20);
		write(KEYS.recent, next);
	},
};

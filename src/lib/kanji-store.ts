// The kanji dictionary is one static file (public/data/kanji.json, built by scripts/build-data.mjs).
// It is fetched once per page session and shared by every page; the browser's HTTP cache keeps it between visits.
import type { Kanji } from "#/lib/kanji";

let loading: Promise<Kanji[]> | null = null;

export function loadKanji(): Promise<Kanji[]> {
	if (!loading) {
		loading = fetch("/data/kanji.json")
			.then((r) => {
				if (!r.ok) throw new Error(`kanji.json ${r.status}`);
				return r.json() as Promise<{ kanji: Kanji[] }>;
			})
			.then((d) => d.kanji)
			.catch((e) => {
				loading = null;
				throw e;
			});
	}
	return loading;
}

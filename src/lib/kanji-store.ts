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

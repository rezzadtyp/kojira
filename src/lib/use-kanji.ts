import { useEffect, useState } from "react";
import type { Kanji } from "#/lib/kanji";
import { loadKanji } from "#/lib/kanji-store";

/** The full dictionary on the client. Null while loading. */
export function useKanji(): { list: Kanji[] | null; error: boolean } {
	const [list, setList] = useState<Kanji[] | null>(null);
	const [error, setError] = useState(false);
	useEffect(() => {
		let alive = true;
		loadKanji()
			.then((l) => alive && setList(l))
			.catch(() => alive && setError(true));
		return () => {
			alive = false;
		};
	}, []);
	return { list, error };
}

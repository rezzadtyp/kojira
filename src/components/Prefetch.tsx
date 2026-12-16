import { useEffect } from "react";
import { loadKanji } from "#/lib/kanji-store";

/** Starts downloading kanji.json in the background after the first paint. */
export function Prefetch() {
	useEffect(() => {
		const run = () => {
			loadKanji().catch(() => {});
		};
		const ric = (window as Window & {
			requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
		}).requestIdleCallback;
		if (ric) ric(run, { timeout: 2000 });
		else setTimeout(run, 500);
	}, []);
	return null;
}

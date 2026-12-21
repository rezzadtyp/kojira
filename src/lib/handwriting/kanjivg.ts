// Ground-truth strokes from KanjiVG, the files the stroke-order animation already uses.
import {
	allStrokes,
	parseElementTree,
} from "#/lib/decomposition/kanjivg-elements";
import { flattenPath, type Stroke } from "#/lib/handwriting/geometry";
import { type Kanji, kanjiSvgUrl, strokeSvgUrl } from "#/lib/kanji";

export type Reference = {
	/** Path data per stroke, in order, for drawing. */
	paths: string[];
	/** The same strokes as dense polylines, for scoring. */
	strokes: Stroke[];
	/**
	 * Stroke indices (0-based) of each top-level component, e.g. 語 → [言 strokes, 吾 strokes].
	 * Scoring aligns each component on its own, since writers misplace whole components.
	 */
	groups: number[][];
};

const STROKE_PATH =
	/<path\b[^>]*\bid="[^"]*-s(\d+)"[^>]*\bd="([^"]+)"|<path\b[^>]*\bd="([^"]+)"[^>]*\bid="[^"]*-s(\d+)"/g;

/** Stroke paths from a KanjiVG SVG document, in stroke order. Pure, so it can be tested. */
export function parseKanjiVg(svg: string): Reference | null {
	const found: { n: number; d: string }[] = [];
	for (const m of svg.matchAll(STROKE_PATH)) {
		const n = Number(m[1] ?? m[4]);
		const d = m[2] ?? m[3];
		if (d) found.push({ n, d });
	}
	if (!found.length) return null;
	const paths = found.sort((a, b) => a.n - b.n).map((f) => f.d);
	const strokes = paths.map(flattenPath);
	if (strokes.some((s) => s.length < 2)) return null;
	const tree = parseElementTree(svg);
	const groups = (tree?.children ?? [])
		.map((c) => allStrokes(c).map((n) => n - 1))
		.filter((g) => g.length > 0 && g.every((i) => i >= 0 && i < paths.length));
	return { paths, strokes, groups: groups.length > 1 ? groups : [] };
}

const svgCache = new Map<string, Promise<string | null>>();

/**
 * A KanjiVG file, fetched once per page session. Null when KanjiVG has no file for it.
 * Rejects on network errors, which are not cached, so a later call retries.
 */
export function loadSvgAt(url: string | null): Promise<string | null> {
	if (!url) return Promise.resolve(null);
	let p = svgCache.get(url);
	if (!p) {
		p = fetch(url)
			.then((r) => {
				if (r.status === 404) return null;
				if (!r.ok) throw new Error(String(r.status));
				return r.text();
			})
			.catch((e) => {
				svgCache.delete(url);
				throw e;
			});
		svgCache.set(url, p);
	}
	return p;
}

/** The KanjiVG file of a kanji. */
export function loadKanjiVgSvg(k: Kanji): Promise<string | null> {
	return loadSvgAt(kanjiSvgUrl(k));
}

const toReference = (t: string | null) => (t === null ? null : parseKanjiVg(t));

/** Null when KanjiVG has no file for the kanji. Rejects on network errors. */
export function loadReference(k: Kanji): Promise<Reference | null> {
	return loadKanjiVgSvg(k).then(toReference);
}

/** Stroke reference of any character (kana included). Null when KanjiVG has no file. */
export function loadReferenceFor(ch: string): Promise<Reference | null> {
	return loadSvgAt(strokeSvgUrl(ch)).then(toReference);
}

/** Start of a path, for start-point markers and order badges. */
export function pathStart(d: string): { x: number; y: number } | null {
	const m = /M\s*(-?[\d.]+)[\s,]*(-?[\d.]+)/i.exec(d);
	return m ? { x: Number(m[1]), y: Number(m[2]) } : null;
}

import { useEffect, useMemo, useState } from "react";
import glosses from "#/data/curated/component-glosses.json";
import curatedRaw from "#/data/curated/decomposition.json";
import { parseElementTree } from "#/lib/decomposition/kanjivg-elements";
import {
	type Lookups,
	resolveDecomposition,
	reverseIndex,
} from "#/lib/decomposition/resolve";
import type {
	CuratedEntry,
	KanjiDecomposition,
} from "#/lib/decomposition/types";
import { loadKanjiVgSvg } from "#/lib/handwriting/kanjivg";
import { idMeaning, type Kanji } from "#/lib/kanji";

const curated = curatedRaw as unknown as Record<string, CuratedEntry>;
const glossMap = glosses as Record<string, string>;

export function curatedFor(ch: string): CuratedEntry | undefined {
	return ch.startsWith("$") ? undefined : curated[ch];
}

export type ComponentIndex = {
	forward: Record<string, string>;
	reverse: Map<string, string[]>;
};

let indexLoading: Promise<ComponentIndex> | null = null;

export function loadComponentIndex(): Promise<ComponentIndex> {
	if (!indexLoading) {
		indexLoading = fetch("/data/components.json")
			.then((r) => {
				if (!r.ok) throw new Error(`components.json ${r.status}`);
				return r.json() as Promise<{ components: Record<string, string> }>;
			})
			.then((d) => ({
				forward: d.components,
				reverse: reverseIndex(d.components),
			}))
			.catch((e) => {
				indexLoading = null;
				throw e;
			});
	}
	return indexLoading;
}

export function useComponentIndex(): {
	index: ComponentIndex | null;
	error: boolean;
} {
	const [index, setIndex] = useState<ComponentIndex | null>(null);
	const [error, setError] = useState(false);
	useEffect(() => {
		let alive = true;
		loadComponentIndex()
			.then((i) => alive && setIndex(i))
			.catch(() => alive && setError(true));
		return () => {
			alive = false;
		};
	}, []);
	return { index, error };
}

export function makeLookups(
	byChar: Map<string, Kanji>,
	index: ComponentIndex | null,
): Lookups {
	return {
		gloss: (c) => glossMap[c],
		meaningsId: (c) => idMeaning(c),
		meaningsEn: (c) => byChar.get(c)?.en ?? null,
		usedIn: (c) => (index ? (index.reverse.get(c)?.length ?? 0) : 2),
	};
}

export type DecompositionState =
	| { status: "loading" }
	| { status: "ready"; decomposition: KanjiDecomposition; paths: string[] }
	| { status: "error"; decomposition: KanjiDecomposition };

export function useDecomposition(
	k: Kanji,
	list: Kanji[],
	index: ComponentIndex | null,
): DecompositionState {
	const byChar = useMemo(() => new Map(list.map((x) => [x.c, x])), [list]);
	const lookups = useMemo(() => makeLookups(byChar, index), [byChar, index]);
	const [svg, setSvg] = useState<string | null | "loading" | "error">(
		"loading",
	);

	useEffect(() => {
		let alive = true;
		setSvg("loading");
		loadKanjiVgSvg(k)
			.then((t) => alive && setSvg(t))
			.catch(() => alive && setSvg("error"));
		return () => {
			alive = false;
		};
	}, [k]);

	return useMemo((): DecompositionState => {
		if (svg === "loading") return { status: "loading" };
		const text = svg === "error" ? null : svg;
		const tree = text ? parseElementTree(text) : null;
		const decomposition = resolveDecomposition(
			k.c,
			tree,
			curatedFor(k.c),
			lookups,
		);
		if (svg === "error") return { status: "error", decomposition };
		const paths = text
			? [...text.matchAll(/<path\b[^>]*\bid="[^"]*-s(\d+)"[^>]*\bd="([^"]+)"/g)]
					.sort((a, b) => Number(a[1]) - Number(b[1]))
					.map((m) => m[2]!)
			: [];
		return { status: "ready", decomposition, paths };
	}, [svg, k.c, lookups]);
}

// Reads the element tree of a KanjiVG file: which component groups hold which strokes. Pure.
import type { ElementNode } from "#/lib/decomposition/types";

const TAG = /<g\b([^>]*)>|<\/g>|<path\b([^>]*?)\/?>/g;
const ATTR = /([\w:.-]+)="([^"]*)"/g;

function attrs(s: string): Record<string, string> {
	const out: Record<string, string> = {};
	for (const m of s.matchAll(ATTR)) out[m[1]!] = m[2]!;
	return out;
}

/** KanjiVG names some shapes with no Unicode character "CDP-…"; they cannot be shown. */
export const isShowable = (c: string | null): c is string =>
	!!c && !c.startsWith("CDP") && !/^[⿰-⿻]/.test(c);

/**
 * The kanji's root element with its nested components. Groups without an element are lifted
 * into their parent, and split parts of one element (kvg:part) are merged into one node.
 * Null when the file has no stroke groups.
 */
export function parseElementTree(svg: string): ElementNode | null {
	const root: ElementNode = node({});
	const stack: ElementNode[] = [];
	let inStrokes = false;
	let depth = 0;

	for (const m of svg.matchAll(TAG)) {
		if (m[1] !== undefined) {
			const a = attrs(m[1]);
			if (!inStrokes) {
				if (a.id?.startsWith("kvg:StrokePaths_")) {
					inStrokes = true;
					depth = 0;
					stack.push(root);
				}
				continue;
			}
			depth++;
			const n = node(a);
			stack[stack.length - 1]!.children.push(n);
			stack.push(n);
		} else if (m[0] === "</g>") {
			if (!inStrokes) continue;
			if (depth === 0) {
				inStrokes = false;
				stack.length = 0;
				continue;
			}
			depth--;
			stack.pop();
		} else if (inStrokes && m[2] !== undefined) {
			const id = attrs(m[2]).id ?? "";
			const s = /-s(\d+)$/.exec(id);
			if (s) stack[stack.length - 1]!.strokes.push(Number(s[1]));
		}
	}

	// The first child of the StrokePaths group is the kanji itself.
	const kanji = root.children[0];
	if (!kanji) return null;
	return tidy(kanji);
}

function node(a: Record<string, string>): ElementNode {
	return {
		element: a["kvg:element"] ?? null,
		original: a["kvg:original"] ?? null,
		radical: !!a["kvg:radical"] && a["kvg:radical"] !== "nelson",
		phon: !!a["kvg:phon"],
		part: !!a["kvg:part"],
		strokes: [],
		children: [],
	};
}

/** Every stroke under a node, sorted. */
export function allStrokes(n: ElementNode): number[] {
	return [...n.strokes, ...n.children.flatMap(allStrokes)].sort(
		(a, b) => a - b,
	);
}

function tidy(n: ElementNode): ElementNode {
	// Lift unnamed groups, then merge split parts of the same element.
	const lifted: ElementNode[] = [];
	for (const c of n.children.map(tidy)) {
		if (c.element) lifted.push(c);
		else {
			lifted.push(...c.children);
			n.strokes.push(...c.strokes);
		}
	}
	const merged: ElementNode[] = [];
	for (const c of lifted) {
		const same = c.part
			? merged.find((m) => m.part && m.element === c.element)
			: undefined;
		if (same) {
			same.strokes.push(...c.strokes);
			same.children.push(...c.children);
			same.radical ||= c.radical;
			same.phon ||= c.phon;
		} else
			merged.push({ ...c, strokes: [...c.strokes], children: [...c.children] });
	}
	return {
		...n,
		strokes: [...n.strokes].sort((a, b) => a - b),
		children: merged,
	};
}

/** Every component character in the tree (and the full forms of variants), without the kanji itself. */
export function componentChars(tree: ElementNode): string[] {
	const out = new Set<string>();
	const walk = (n: ElementNode) => {
		for (const c of n.children) {
			if (isShowable(c.element)) out.add(c.element);
			if (isShowable(c.original)) out.add(c.original);
			walk(c);
		}
	};
	walk(tree);
	if (tree.element) out.delete(tree.element);
	return [...out];
}

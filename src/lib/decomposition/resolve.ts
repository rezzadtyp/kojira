// Builds a KanjiDecomposition from the KanjiVG element tree and curated overrides. Pure: every
// lookup (glosses, dictionary, component index) is passed in, so it can be tested on its own.
import { allStrokes, isShowable } from "#/lib/decomposition/kanjivg-elements";
import type {
	ComponentRole,
	CuratedEntry,
	ElementNode,
	KanjiComponent,
	KanjiDecomposition,
} from "#/lib/decomposition/types";

export type Lookups = {
	/** Curated short Indonesian gloss for a component form. */
	gloss: (c: string) => string | undefined;
	/** Indonesian dictionary meanings of a kanji, if any. */
	meaningsId: (c: string) => string[] | null;
	/** English dictionary meanings of a kanji, if any. */
	meaningsEn: (c: string) => string[] | null;
	/** How many kanji contain this component (including the current one). */
	usedIn: (c: string) => number;
};

/** Dictionary entries that describe the radical rather than mean something ("radikal no. 9"). */
const BOOKKEEPING = /radikal|radical|katakana|angka|nomor|varian|^no\.|\(no\./i;

const firstClean = (xs: string[] | null) =>
	xs?.find((m) => m.trim() && !BOOKKEEPING.test(m))?.trim();

/**
 * Indonesian gloss for a component: curated gloss, then the gloss of the form it is a variant
 * of, then the dictionary (skipping radical bookkeeping); English only as a last resort.
 */
export function componentMeaning(
	c: string,
	variantOf: string | undefined,
	l: Lookups,
): { meaningId: string | null; meaningEn?: string } {
	const forms = variantOf ? [c, variantOf] : [c];
	for (const f of forms) {
		const g = l.gloss(f);
		if (g) return { meaningId: g };
	}
	for (const f of forms) {
		const m = firstClean(l.meaningsId(f));
		if (m) return { meaningId: m };
	}
	for (const f of forms) {
		const m = firstClean(l.meaningsEn(f));
		if (m) return { meaningId: null, meaningEn: m };
	}
	return { meaningId: null };
}

function role(n: ElementNode): ComponentRole {
	return n.radical ? "radical" : n.phon ? "phonetic" : "component";
}

function toComponent(
	kanji: string,
	n: ElementNode,
	path: string,
	l: Lookups,
	depth: number,
): KanjiComponent | null {
	if (!isShowable(n.element)) return null;
	const variantOf =
		isShowable(n.original) && n.original !== n.element ? n.original : undefined;
	const strokes = allStrokes(n);
	const parts =
		depth === 0
			? n.children
					.map((c, i) => toComponent(kanji, c, `${path}.${i}`, l, depth + 1))
					.filter((c): c is KanjiComponent => !!c)
					// A single part covering every stroke adds nothing.
					.filter(
						(c) =>
							!(
								c.strokeIndices?.length === strokes.length &&
								n.children.length === 1
							),
					)
			: [];
	return {
		id: `${kanji}:${path}`,
		character: n.element,
		...(variantOf ? { variantOf } : {}),
		role: role(n),
		...componentMeaning(n.element, variantOf, l),
		...(strokes.length ? { strokeIndices: strokes } : {}),
		isClickable:
			l.usedIn(n.element) > 1 || (!!variantOf && l.usedIn(variantOf) > 1),
		...(parts.length ? { parts } : {}),
	};
}

/** Top-level element nodes; a node with no showable character is replaced by its children. */
function topLevel(tree: ElementNode): ElementNode[] {
	return tree.children.flatMap((c) =>
		isShowable(c.element)
			? [c]
			: c.children.filter((x) => isShowable(x.element)),
	);
}

function find(tree: ElementNode, ch: string): ElementNode | undefined {
	for (const c of tree.children) {
		if (c.element === ch || c.original === ch) return c;
		const deeper = find(c, ch);
		if (deeper) return deeper;
	}
	return undefined;
}

/**
 * The decomposition of one kanji. Curated components replace the KanjiVG split (keeping
 * KanjiVG strokes where the character matches); without either, the kanji has no components.
 */
export function resolveDecomposition(
	kanji: string,
	tree: ElementNode | null,
	curated: CuratedEntry | undefined,
	l: Lookups,
): KanjiDecomposition {
	let components: KanjiComponent[];
	if (curated?.components?.length) {
		components = curated.components.map((cc, i) => {
			const n = tree ? find(tree, cc.character) : undefined;
			const fromTree = n ? toComponent(kanji, n, String(i), l, 0) : null;
			const base: KanjiComponent = fromTree ?? {
				id: `${kanji}:${i}`,
				character: cc.character,
				role: "component",
				...componentMeaning(cc.character, undefined, l),
				isClickable: l.usedIn(cc.character) > 1,
			};
			return {
				...base,
				character: cc.character,
				...(cc.role ? { role: cc.role } : {}),
				...(cc.meaningId
					? { meaningId: cc.meaningId, meaningEn: undefined }
					: {}),
			};
		});
	} else if (tree) {
		const top = topLevel(tree).filter((n) => n.element !== kanji);
		components = top
			.map((n, i) => toComponent(kanji, n, String(i), l, 0))
			.filter((c): c is KanjiComponent => !!c);
		// One component that is the whole kanji (a simple kanji written as its radical form).
		if (components.length === 1 && !components[0]!.parts?.length) {
			const all = allStrokes(tree).length;
			if (components[0]!.strokeIndices?.length === all) components = [];
		}
	} else components = [];

	return {
		kanji,
		components,
		mnemonicId: curated?.mnemonicId?.trim() || null,
		...(curated?.readingMnemonicId?.trim()
			? { readingMnemonicId: curated.readingMnemonicId.trim() }
			: {}),
		source:
			curated?.components?.length || curated?.mnemonicId
				? "curated"
				: "kanjivg",
		verified: curated?.verified ?? false,
	};
}

/** Component character → kanji that contain it, from the build-time index (kanji → components). */
export function reverseIndex(
	index: Record<string, string>,
): Map<string, string[]> {
	const out = new Map<string, string[]>();
	for (const [k, comps] of Object.entries(index))
		for (const c of new Set(Array.from(comps))) {
			const list = out.get(c);
			if (list) list.push(k);
			else out.set(c, [k]);
		}
	return out;
}

export type Token = { at: number; underline: boolean } & (
	| { kind: "text"; text: string }
	| { kind: "ruby"; text: string; reading: string }
	| { kind: "blank" }
);

export const BLANK = "（　）";

export function parseMarkup(source: string, blank?: string): Token[] {
	const out: Token[] = [];
	let underline = false;
	const text = (chunk: string, at: number) => {
		const pieces = blank ? chunk.split(blank) : [chunk];
		let pos = at;
		for (const [i, piece] of pieces.entries()) {
			if (i > 0 && blank) {
				out.push({ kind: "blank", at: pos, underline });
				pos += blank.length;
			}
			if (piece) out.push({ kind: "text", text: piece, at: pos, underline });
			pos += piece.length;
		}
	};
	let last = 0;
	for (const m of source.matchAll(
		/<ruby>(.*?)<rt>(.*?)<\/rt><\/ruby>|<(\/?)underline>/g,
	)) {
		text(source.slice(last, m.index), last);
		if (m[1] !== undefined && m[2] !== undefined)
			out.push({
				kind: "ruby",
				text: m[1],
				reading: m[2],
				at: m.index,
				underline,
			});
		else underline = m[3] !== "/";
		last = m.index + m[0].length;
	}
	text(source.slice(last), last);
	return out;
}

export function plainText(source: string): string {
	return parseMarkup(source)
		.map((t) => (t.kind === "blank" ? "" : t.text))
		.join("");
}

const SLOT = "(?:____|<underline>★</underline>)";
const SLOTS = new RegExp(`${SLOT}(?:\\s*${SLOT})+`);

export function splitSlots(source: string) {
	const m = SLOTS.exec(source);
	if (!m) return null;
	return {
		before: source.slice(0, m.index).trimEnd(),
		after: source.slice(m.index + m[0].length).trimStart(),
		star: (m[0].match(new RegExp(SLOT, "g")) ?? []).findIndex((s) =>
			s.includes("★"),
		),
	};
}

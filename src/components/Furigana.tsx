import type { ReactNode } from "react";
import type { RubySegment } from "#/lib/furigana";

/** Text with furigana over each kanji run. The reading sits in <rt>, so screen readers and
 *  copy-paste get it after the kanji; `rp` brackets show it inline where ruby is unsupported.
 *  `mark`: a character to highlight wherever it appears. `off`: plain text, no readings. */
export function Furigana({
	segments,
	mark,
	off = false,
}: {
	segments: RubySegment[];
	mark?: string;
	off?: boolean;
}) {
	return (
		<>
			{segments.map((s, i) =>
				s.ruby && !off ? (
					// biome-ignore lint/suspicious/noArrayIndexKey: segments are fixed for a text
					<ruby key={i}>
						{highlight(s.text, mark)}
						<rp>(</rp>
						<rt className="furigana">{s.ruby}</rt>
						<rp>)</rp>
					</ruby>
				) : (
					// biome-ignore lint/suspicious/noArrayIndexKey: segments are fixed for a text
					<span key={i}>{highlight(s.text, mark)}</span>
				),
			)}
		</>
	);
}

function highlight(text: string, mark?: string): ReactNode {
	if (!mark || !text.includes(mark)) return text;
	return text.split(mark).flatMap((part, i) => [
		...(i > 0
			? [
					<mark
						// biome-ignore lint/suspicious/noArrayIndexKey: parts are fixed for a text
						key={`m${i}`}
						className="bg-transparent text-brand-text"
					>
						{mark}
					</mark>,
				]
			: []),
		part,
	]);
}

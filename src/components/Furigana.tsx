import type { RubySegment } from "#/lib/furigana";

/** Text with furigana over each kanji run. The reading sits in <rt>, so screen readers and
 *  copy-paste get it after the kanji; `rp` brackets show it inline where ruby is unsupported. */
export function Furigana({ segments }: { segments: RubySegment[] }) {
	return (
		<>
			{segments.map((s, i) =>
				s.ruby ? (
					// biome-ignore lint/suspicious/noArrayIndexKey: segments are fixed for a text
					<ruby key={i}>
						{s.text}
						<rp>(</rp>
						<rt className="furigana">{s.ruby}</rt>
						<rp>)</rp>
					</ruby>
				) : (
					// biome-ignore lint/suspicious/noArrayIndexKey: segments are fixed for a text
					<span key={i}>{s.text}</span>
				),
			)}
		</>
	);
}

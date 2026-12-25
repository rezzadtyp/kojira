import type { ReactNode } from "react";
import { parseMarkup, type Token } from "#/lib/jlpt/markup";

export function Marked({
	text,
	blank,
	fill,
}: {
	text: string;
	blank?: string;
	fill?: ReactNode;
}) {
	return (
		<span className="whitespace-pre-line">
			{parseMarkup(text, blank).map((t) => {
				if (t.kind === "blank")
					return (
						<span
							key={t.at}
							className="mx-1 inline-block min-w-16 border-b-[3px] border-ink-soft px-1 text-center font-extrabold leading-snug"
						>
							{fill ?? <span className="sr-only">kosong</span>}
							{!fill && "\u00a0"}
						</span>
					);
				return t.underline ? (
					<u
						key={t.at}
						className="decoration-brand decoration-[3px] underline-offset-[6px]"
					>
						<Word token={t} />
					</u>
				) : (
					<Word key={t.at} token={t} />
				);
			})}
		</span>
	);
}

function Word({ token }: { token: Exclude<Token, { kind: "blank" }> }) {
	if (token.kind === "text") return token.text;
	return (
		<ruby>
			{token.text}
			<rp>(</rp>
			<rt className="furigana">{token.reading}</rt>
			<rp>)</rp>
		</ruby>
	);
}

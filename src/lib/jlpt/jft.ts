import { BLANK } from "#/lib/jlpt/markup";
import type { JftSectionId, JlptTest, Part, Question } from "#/lib/jlpt/types";

export type JftFile = {
	id: string;
	title: string;
	sections: {
		id: JftSectionId;
		number: number;
		title: string;
		questions: {
			id: string;
			number: number;
			passage: string | null;
			text: string;
			choices: string[];
			answer: number;
			image: string | null;
			audio: string | null;
		}[];
	}[];
};

const GAP = /[（(][\s＿_]+[）)]|[＿_]+/g;
const NUMBERED_GAP = /「([1-9１-９])」[＿_]*/g;
const WORD_PROMPT = /\n(.+?)=\.*$/;

const digit = (s: string) => s.normalize("NFKC");

function markGap(text: string): string {
	return text.match(GAP)?.length === 1 ? text.replace(GAP, BLANK) : text;
}

function markPassage(passage: string, prompt: string): string {
	const asked = /^「([1-9１-９])」/.exec(prompt)?.[1];
	if (!asked) return markGap(passage);
	return passage.replace(NUMBERED_GAP, (gap, n: string) =>
		digit(n) === digit(asked) ? `「${n}」${BLANK}` : gap,
	);
}

const markText = (text: string) =>
	WORD_PROMPT.test(text)
		? text.replace(WORD_PROMPT, `\n$1 ＝ ${BLANK}`)
		: markGap(text);

export function fromJft(file: JftFile): JlptTest {
	return {
		id: file.id,
		title: file.title,
		sections: file.sections.map((s) => {
			const passages: Part["passages"] = [];
			const questions = s.questions.map((q): Question => {
				if (q.passage)
					passages.push({ id: q.id, text: markPassage(q.passage, q.text) });
				return {
					id: q.id,
					number: q.number,
					text: q.passage ? q.text : markText(q.text),
					choices: q.choices,
					answer: q.answer,
					passageId: q.passage ? q.id : undefined,
					choicesIn: q.choices.every((c) => /^[1-4a-d]$/.test(c))
						? "image"
						: "text",
					image: q.image,
					audio: q.audio ?? undefined,
				};
			});
			return {
				id: s.id,
				title: s.title,
				parts: [{ number: s.number, passages, questions }],
			};
		}),
	};
}

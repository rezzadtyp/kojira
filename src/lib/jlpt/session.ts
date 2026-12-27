import { shuffled } from "#/lib/choice-quiz";
import { isRight, LEVELS, sectionAt } from "#/lib/jlpt/test";
import type { Item, Pick, Picks, SectionId, TestLevel } from "#/lib/jlpt/types";

export type Practice = {
	mode: "latihan";
	ids: string[];
	queue: string[];
	picks: Picks;
};

export type Exam = {
	mode: "simulasi";
	step: number;
	at: number;
	endsAt: number | null;
	picks: Picks;
	heard: string[];
};

export type Session = Practice | Exam;

export function startPractice(
	items: Item[],
	sections: SectionId[],
	length: number | null,
	rand: () => number = Math.random,
): Practice {
	const pool = items.filter((i) => sections.includes(i.section));
	const taken = new Set(
		shuffled(pool, rand)
			.slice(0, length ?? pool.length)
			.map((i) => i.id),
	);
	return practiceOf(pool.filter((i) => taken.has(i.id)).map((i) => i.id));
}

export const practiceOf = (ids: string[]): Practice => ({
	mode: "latihan",
	ids,
	queue: ids,
	picks: {},
});

export function answerPractice(s: Practice, item: Item, pick: Pick): Practice {
	const rest = s.queue.filter((id) => id !== item.id);
	return {
		...s,
		queue: isRight(item.q, pick) ? rest : [...rest, item.id],
		picks: item.id in s.picks ? s.picks : { ...s.picks, [item.id]: pick },
	};
}

export const startExam = (): Exam => ({
	mode: "simulasi",
	step: 0,
	at: 0,
	endsAt: null,
	picks: {},
	heard: [],
});

export function beginSection(level: TestLevel, s: Exam, now: number): Exam {
	const section = sectionAt(s.step);
	if (!section) return s;
	return { ...s, at: 0, endsAt: now + LEVELS[level].minutes[section] * 60_000 };
}

export const submitSection = (s: Exam): Exam => ({
	...s,
	step: s.step + 1,
	at: 0,
	endsAt: null,
});

export const isFinished = (s: Session) =>
	s.mode === "latihan" ? s.queue.length === 0 : sectionAt(s.step) === null;

const KEYS: Record<TestLevel, string> = {
	n5: "kojira.jlpt.session",
	n4: "kojira.jlpt.session.n4",
	n3: "kojira.jlpt.session.n3",
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
	typeof v === "object" && v !== null && !Array.isArray(v);

const isCount = (v: unknown): v is number =>
	typeof v === "number" && Number.isInteger(v) && v >= 0;

export function parseSession(
	raw: string | null,
	items: Item[],
): Session | null {
	let v: unknown;
	try {
		v = JSON.parse(raw ?? "null");
	} catch {
		return null;
	}
	if (!isRecord(v) || !isRecord(v.picks)) return null;
	const known = new Set(items.map((i) => i.id));
	const isIds = (x: unknown): x is string[] =>
		Array.isArray(x) && x.every((id) => known.has(id));

	const picks: Picks = {};
	for (const [id, pick] of Object.entries(v.picks)) {
		if (!known.has(id) || !Array.isArray(pick) || !pick.every(isCount))
			return null;
		picks[id] = pick;
	}
	if (v.mode === "latihan") {
		if (!isIds(v.ids) || !isIds(v.queue) || !v.ids.length) return null;
		return { mode: "latihan", ids: v.ids, queue: v.queue, picks };
	}
	if (v.mode === "simulasi") {
		const { step, at, endsAt, heard } = v;
		if (!isCount(step) || !isCount(at) || !isIds(heard)) return null;
		if (endsAt !== null && !isCount(endsAt)) return null;
		return { mode: "simulasi", step, at, endsAt, picks, heard };
	}
	return null;
}

export function readSession(level: TestLevel, items: Item[]): Session | null {
	try {
		return parseSession(localStorage.getItem(KEYS[level]), items);
	} catch {
		return null;
	}
}

export function writeSession(level: TestLevel, s: Session | null) {
	try {
		if (s) localStorage.setItem(KEYS[level], JSON.stringify(s));
		else localStorage.removeItem(KEYS[level]);
	} catch {}
}

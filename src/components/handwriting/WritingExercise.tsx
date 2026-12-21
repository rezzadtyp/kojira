import {
	ArrowPathIcon,
	ArrowRightIcon,
	ArrowUturnLeftIcon,
	ForwardIcon,
	LightBulbIcon,
	TrashIcon,
} from "@heroicons/react/24/outline";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import {
	Ghost,
	Grid,
	HandwritingPad,
	type PadStroke,
} from "#/components/handwriting/HandwritingPad";
import { ResultView, VERDICT } from "#/components/handwriting/ResultView";
import { Loader } from "#/components/Loader";
import { alignTo, BOX, type Stroke } from "#/lib/handwriting/geometry";
import { handwritingHistory, type QuizMode } from "#/lib/handwriting/history";
import type { Reference } from "#/lib/handwriting/kanjivg";
import {
	checkLiveStroke,
	emptyLog,
	type StrokeLog,
	type StrokeScoreResult,
	scoreLive,
	scoreStrokes,
} from "#/lib/handwriting/score";

/** In recall mode, a hint for the stroke appears after this many misses. */
const AUTO_HINT = 3;

/** A finished question: the first attempt's score, or 0 when skipped. */
export type Answer = { ch: string; overall: number; skipped: boolean };

type RefState = Reference | "loading" | "error";

/**
 * One writing exercise: the pad, live or blind checking, hints, and the result. The first
 * finished attempt is recorded in the handwriting history; later ones are practice.
 */
export function WritingExercise({
	char,
	load,
	mode,
	prompt,
	strokeCount = 0,
	skippedNote,
	onDone,
	last = false,
}: {
	char: string;
	/** Loads the stroke reference of `char`; called again when `char` changes. */
	load: (char: string) => Promise<Reference | null>;
	mode: QuizMode;
	/** Shown above the pad. */
	prompt?: ReactNode;
	/** Shown before the reference loads, for the stroke counter. */
	strokeCount?: number;
	/** Under the answer of a skipped question. */
	skippedNote?: ReactNode;
	/** With it, a "next" button hands the recorded answer on; without it, the exercise just ends. */
	onDone?: (a: Answer) => void;
	last?: boolean;
}) {
	const [ref, setRef] = useState<RefState>("loading");
	const [attempt, setAttempt] = useState(0); // reload key after a network error
	const [strokes, setStrokes] = useState<Stroke[]>([]); // blind: all drawn; live: accepted
	const [logs, setLogs] = useState<StrokeLog[]>([]);
	const [hinted, setHinted] = useState<Set<number>>(new Set());
	const [hintFor, setHintFor] = useState<number | null>(null);
	const [flash, setFlash] = useState<Stroke | null>(null);
	const [shake, setShake] = useState(0);
	const [message, setMessage] = useState("");
	const [result, setResult] = useState<StrokeScoreResult | null>(null);
	const [skipped, setSkipped] = useState(false);
	const [answer, setAnswer] = useState<Answer | null>(null); // the first, recorded answer

	// biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` is the retry key after a network error; `load` is read for the current `char` only
	useEffect(() => {
		let alive = true;
		setRef("loading");
		load(char)
			.then((r) => alive && setRef(r ?? "error"))
			.catch(() => alive && setRef("error"));
		return () => {
			alive = false;
		};
	}, [char, attempt]);

	const reference = typeof ref === "object" ? ref : null;
	const n = reference?.strokes.length ?? strokeCount;
	const live = mode !== "blind";
	const done = !!result || skipped;

	const record = (r: StrokeScoreResult | null) => {
		if (answer) return; // retries are practice
		const a: Answer = { ch: char, overall: r?.overallScore ?? 0, skipped: !r };
		handwritingHistory.record(char, {
			at: Date.now(),
			mode,
			overall: a.overall,
			shape: r?.shapeScore ?? 0,
			order: r?.orderScore ?? 0,
			direction: r?.directionScore ?? 0,
			...(r ? {} : { skipped: true }),
		});
		setAnswer(a);
	};
	const finish = (r: StrokeScoreResult) => {
		setResult(r);
		setHintFor(null);
		setMessage("");
		record(r);
	};

	const showHint = (idx: number) => {
		setHintFor(idx);
		setHinted((h) => new Set(h).add(idx));
	};

	const onStroke = (s: Stroke) => {
		if (!reference || done) return;
		if (!live) {
			setStrokes((xs) => [...xs, s]);
			setHintFor(null);
			return;
		}
		const next = strokes.length;
		const c = checkLiveStroke(s, strokes, reference.strokes, reference.groups);
		if (c.kind === "ok") {
			const accepted = [...strokes, s];
			setStrokes(accepted);
			setHintFor(null);
			setFlash(null);
			if (accepted.length === reference.strokes.length) {
				const merged = reference.strokes.map((_, j) => ({
					...(logs[j] ?? emptyLog()),
					hinted: hinted.has(j),
				}));
				finish(
					scoreLive(accepted, reference.strokes, merged, reference.groups),
				);
			} else setMessage(`Goresan ${next + 1} benar.`);
			return;
		}
		const log = { ...(logs[next] ?? emptyLog()) };
		if (c.kind === "order") log.order++;
		else if (c.kind === "reversed") log.reversed++;
		else log.shape++;
		const nextLogs = [...logs];
		nextLogs[next] = log;
		setLogs(nextLogs);
		setFlash(s);
		setShake((x) => x + 1);
		setMessage(
			c.kind === "order"
				? `Itu goresan ke-${c.matches + 1}. Sekarang goresan ke-${next + 1}.`
				: c.kind === "reversed"
					? `Arah goresan ${next + 1} terbalik. Mulai dari ujung yang lain.`
					: `Goresan ${next + 1} belum pas. Coba lagi.`,
		);
		const misses = log.order + log.reversed + log.shape;
		if (mode === "recall" && misses >= AUTO_HINT && hintFor !== next) {
			showHint(next);
			setMessage(`Lihat petunjuk untuk goresan ${next + 1}.`);
		}
	};

	const undo = useCallback(() => {
		if (done) return;
		setStrokes((xs) => xs.slice(0, -1));
		setFlash(null);
		setHintFor(null);
	}, [done]);
	const clear = () => {
		setStrokes([]);
		setFlash(null);
		setHintFor(null);
	};
	const check = () =>
		reference &&
		finish(scoreStrokes(strokes, reference.strokes, hinted, reference.groups));
	const skip = () => {
		setSkipped(true);
		setHintFor(null);
		record(null);
	};
	const retry = () => {
		setStrokes([]);
		setLogs([]);
		setHinted(new Set());
		setHintFor(null);
		setFlash(null);
		setMessage("");
		setResult(null);
		setSkipped(false);
	};

	// Ctrl/Cmd+Z undoes the last stroke.
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
				e.preventDefault();
				undo();
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [undo]);

	const padStrokes: PadStroke[] = strokes.map((points) => ({
		points,
		color: live ? VERDICT.ok.color : undefined,
	}));

	return (
		<section className="flex flex-col gap-4" aria-label="Latihan menulis">
			{prompt}

			{done ? (
				result && reference ? (
					<ResultView
						result={result}
						drawn={alignTo(strokes, reference.strokes)}
						paths={reference.paths}
					/>
				) : (
					<SkippedAnswer char={char} paths={reference?.paths ?? null}>
						{skippedNote}
					</SkippedAnswer>
				)
			) : (
				<div className="mx-auto grid w-full max-w-[340px] gap-3">
					{ref === "error" ? (
						<div className="tile flex aspect-square flex-col items-center justify-center gap-3 p-6 text-center">
							<p className="font-bold text-ink-soft">
								Data goresan gagal dimuat. Periksa koneksi.
							</p>
							<button
								type="button"
								className="btn press"
								onClick={() => setAttempt((a) => a + 1)}
							>
								Coba lagi
							</button>
						</div>
					) : (
						<div className="relative">
							<HandwritingPad
								strokes={padStrokes}
								onStroke={onStroke}
								ghost={mode === "guided" ? reference?.paths : undefined}
								hint={hintFor !== null ? reference?.paths[hintFor] : null}
								flash={flash}
								shake={shake}
								disabled={!reference}
								label={`Area menulis. ${strokes.length} dari ${n} goresan.`}
							/>
							{ref === "loading" && (
								<div className="absolute inset-0 grid place-items-center">
									<Loader label="Memuat goresan…" size={40} />
								</div>
							)}
						</div>
					)}
					<p
						className="min-h-5 text-center text-sm font-bold text-ink-soft"
						aria-live="polite"
					>
						{message ||
							(live
								? n
									? `Goresan ${Math.min(strokes.length + 1, n)} dari ${n}`
									: ""
								: `${strokes.length} goresan`)}
					</p>
					<div className="flex items-center justify-center gap-2">
						<button
							type="button"
							className="btn btn-icon press"
							aria-label="Urungkan goresan"
							title="Urungkan (Ctrl+Z)"
							disabled={!strokes.length}
							onClick={undo}
						>
							<ArrowUturnLeftIcon className="h-5 w-5" strokeWidth={2.5} />
						</button>
						<button
							type="button"
							className="btn btn-icon press"
							aria-label="Hapus semua goresan"
							disabled={!strokes.length}
							onClick={clear}
						>
							<TrashIcon className="h-5 w-5" strokeWidth={2.5} />
						</button>
						<button
							type="button"
							className="btn btn-icon press"
							aria-label={`Petunjuk goresan ${strokes.length + 1}`}
							disabled={
								!reference || strokes.length >= n || hintFor === strokes.length
							}
							onClick={() => showHint(strokes.length)}
						>
							<LightBulbIcon className="h-5 w-5" strokeWidth={2.5} />
						</button>
						<button
							type="button"
							className="btn btn-icon press"
							aria-label="Lewati soal ini"
							onClick={skip}
						>
							<ForwardIcon className="h-5 w-5" strokeWidth={2.5} />
						</button>
					</div>
				</div>
			)}

			{done ? (
				<div className="flex items-center justify-between gap-2">
					<button type="button" className="btn press" onClick={retry}>
						<ArrowPathIcon className="h-4 w-4" strokeWidth={3} /> Tulis lagi
					</button>
					{onDone && (
						<button
							type="button"
							className="btn btn-primary press"
							onClick={() => answer && onDone(answer)}
						>
							{last ? "Lihat hasil" : "Lanjut"}{" "}
							<ArrowRightIcon className="h-4 w-4" strokeWidth={3} />
						</button>
					)}
				</div>
			) : (
				!live && (
					<button
						type="button"
						className="btn btn-primary press"
						disabled={!strokes.length || !reference}
						onClick={check}
					>
						Cek skor
					</button>
				)
			)}
			{answer &&
				(result || skipped) &&
				(result?.overallScore ?? 0) !== answer.overall && (
					<p className="t-meta text-center">
						Skor yang dicatat: {answer.overall} (percobaan pertama).
					</p>
				)}
		</section>
	);
}

function SkippedAnswer({
	char,
	paths,
	children,
}: {
	char: string;
	paths: string[] | null;
	children?: ReactNode;
}) {
	return (
		<div className="mx-auto flex w-full max-w-[320px] flex-col gap-2">
			{paths ? (
				<svg
					viewBox={`0 0 ${BOX} ${BOX}`}
					role="img"
					aria-label={`Jawaban: ${char}`}
					className="tile aspect-square w-full text-ink"
				>
					<Grid />
					<Ghost paths={paths} />
				</svg>
			) : (
				<div className="tile grid aspect-square place-items-center font-kanji text-[8rem] leading-none text-ink">
					{char}
				</div>
			)}
			<p className="t-meta text-center">Dilewati, dicatat skor 0. {children}</p>
		</div>
	);
}

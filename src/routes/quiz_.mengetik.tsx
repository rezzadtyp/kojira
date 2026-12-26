import {
	ArrowRightIcon,
	CheckIcon,
	XMarkIcon,
} from "@heroicons/react/24/outline";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { KanaInput } from "#/components/KanaInput";
import { LevelBadge } from "#/components/KanjiTile";
import { QuizTabs } from "#/components/QuizTabs";
import { keysFor, typeKana } from "#/lib/kana-input";
import { LEVEL_LABEL } from "#/lib/kanji";
import { playSfx, preloadSfx } from "#/lib/sfx";
import {
	buildTyping,
	canType,
	isRight,
	scriptOf,
	type TypingKind,
	type TypingQuestion,
} from "#/lib/typing-quiz";
import {
	useVocab,
	VOCAB_LEVELS,
	type Vocab,
	type VocabLevel,
	vocabId,
	vocabWord,
} from "#/lib/vocab";

export const Route = createFileRoute("/quiz_/mengetik")({
	head: () => ({
		meta: [
			{ title: "Kuis mengetik · Kojira" },
			{ name: "robots", content: "noindex, follow" },
		],
	}),
	component: TypingPage,
});

const LENGTHS = [10, 20, 30] as const;
type Length = (typeof LENGTHS)[number];
const KINDS: { value: TypingKind; label: string; note: string }[] = [
	{
		value: "bacaan",
		label: "Bacaan",
		note: "Lihat kata berkanji, ketik cara bacanya.",
	},
	{
		value: "arti",
		label: "Dari arti",
		note: "Lihat artinya, ketik katanya dalam bahasa Jepang.",
	},
];

type Settings = { levels: VocabLevel[]; length: Length; kind: TypingKind };
const SETTINGS_KEY = "kojira.typing.settings";
const DEFAULT_SETTINGS: Settings = {
	levels: ["n5"],
	length: 10,
	kind: "bacaan",
};

function readSettings(): Settings {
	try {
		const v = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null");
		const levels = Array.isArray(v?.levels)
			? VOCAB_LEVELS.filter((l) => v.levels.includes(l))
			: [];
		return {
			levels: levels.length ? levels : DEFAULT_SETTINGS.levels,
			length: LENGTHS.includes(v?.length) ? v.length : DEFAULT_SETTINGS.length,
			kind: v?.kind === "arti" ? "arti" : "bacaan",
		};
	} catch {
		return DEFAULT_SETTINGS;
	}
}

type Answer = { typed: string; right: boolean };
type Session = { questions: TypingQuestion[]; answers: Answer[] };

function TypingPage() {
	const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
	const [session, setSession] = useState<Session | null>(null);
	const { list, error } = useVocab(settings.levels);

	useEffect(() => setSettings(readSettings()), []);
	const change = (s: Settings) => {
		setSettings(s);
		try {
			localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
		} catch {}
	};
	const poolSize = useMemo(
		() => list?.filter((v) => canType(v, settings.kind)).length ?? null,
		[list, settings.kind],
	);

	if (error)
		return (
			<p className="rounded-[var(--radius-tile)] bg-brand-soft p-4 font-bold text-brand-text">
				Kotoba gagal dimuat. Periksa koneksi, lalu muat ulang halaman.
			</p>
		);

	const q = session?.questions[session.answers.length];
	return (
		<div className="mx-auto flex w-full max-w-xl flex-col gap-5">
			{!session && <QuizTabs current="mengetik" />}
			<header>
				<h1 className="t-title text-ink">Kuis mengetik</h1>
				<p className="t-meta mt-1">
					Ketik dengan huruf Latin, otomatis berubah menjadi hiragana atau
					katakana.
				</p>
			</header>
			{!session ? (
				<Setup
					settings={settings}
					onChange={change}
					poolSize={poolSize}
					onStart={() =>
						list &&
						setSession({
							questions: buildTyping(list, settings.length, settings.kind),
							answers: [],
						})
					}
				/>
			) : q ? (
				<Run
					key={session.answers.length}
					q={q}
					i={session.answers.length}
					total={session.questions.length}
					list={list ?? []}
					onDone={(a) =>
						setSession({ ...session, answers: [...session.answers, a] })
					}
					onQuit={() => setSession(null)}
				/>
			) : (
				<Summary
					session={session}
					onRetry={(questions) => setSession({ questions, answers: [] })}
					onNew={() => setSession(null)}
				/>
			)}
		</div>
	);
}

function Setup({
	settings,
	onChange,
	poolSize,
	onStart,
}: {
	settings: Settings;
	onChange: (s: Settings) => void;
	poolSize: number | null;
	onStart: () => void;
}) {
	const toggleLevel = (l: VocabLevel) => {
		const on = settings.levels.includes(l);
		if (on && settings.levels.length === 1) return;
		onChange({
			...settings,
			levels: VOCAB_LEVELS.filter((x) =>
				x === l ? !on : settings.levels.includes(x),
			),
		});
	};
	return (
		<section className="tile flex flex-col gap-5 p-5 sm:p-6">
			<div>
				<h2 className="t-section text-ink">Level JLPT</h2>
				<div
					className="mt-3 grid grid-cols-5 gap-2"
					role="group"
					aria-label="Level JLPT"
				>
					{VOCAB_LEVELS.map((l) => (
						<button
							key={l}
							type="button"
							aria-pressed={settings.levels.includes(l)}
							onClick={() => toggleLevel(l)}
							className="chip press w-full !px-0"
						>
							{LEVEL_LABEL[l]}
						</button>
					))}
				</div>
				<p className="t-meta mt-2">
					Bisa pilih lebih dari satu.{" "}
					{poolSize == null
						? "Memuat kata…"
						: `${poolSize} kata dalam pilihan ini.`}
				</p>
			</div>
			<div>
				<h2 className="t-section text-ink">Jumlah soal</h2>
				<div
					className="mt-3 grid grid-cols-3 gap-2"
					role="group"
					aria-label="Jumlah soal"
				>
					{LENGTHS.map((n) => (
						<button
							key={n}
							type="button"
							aria-pressed={settings.length === n}
							onClick={() => onChange({ ...settings, length: n })}
							className="chip press w-full tabular-nums"
						>
							{n}
						</button>
					))}
				</div>
			</div>
			<div>
				<h2 className="t-section text-ink">Jenis soal</h2>
				<div
					className="mt-3 grid grid-cols-2 gap-2"
					role="group"
					aria-label="Jenis soal"
				>
					{KINDS.map((k) => (
						<button
							key={k.value}
							type="button"
							aria-pressed={settings.kind === k.value}
							onClick={() => onChange({ ...settings, kind: k.value })}
							className="chip press w-full"
						>
							{k.label}
						</button>
					))}
				</div>
				<p className="t-meta mt-2">
					{KINDS.find((k) => k.value === settings.kind)?.note}
				</p>
			</div>
			<button
				type="button"
				className="btn btn-primary press"
				disabled={!poolSize}
				onClick={onStart}
			>
				Mulai
			</button>
		</section>
	);
}

function Run({
	q,
	i,
	total,
	list,
	onDone,
	onQuit,
}: {
	q: TypingQuestion;
	i: number;
	total: number;
	list: Vocab[];
	onDone: (a: Answer) => void;
	onQuit: () => void;
}) {
	const [value, setValue] = useState("");
	const [answer, setAnswer] = useState<Answer | null>(null);
	const input = useRef<HTMLInputElement>(null);
	const next = useRef<HTMLButtonElement>(null);
	const script = scriptOf(q.v);

	useEffect(() => {
		preloadSfx("correct", "wrong");
		input.current?.focus();
	}, []);
	useEffect(() => {
		if (answer) next.current?.focus();
	}, [answer]);

	const submit = (typed: string) => {
		if (answer) return;
		const final = typeKana(typed.trim(), { script, final: true });
		const right = isRight(q, final, list);
		setValue(final);
		setAnswer({ typed: final, right });
		void playSfx(right ? "correct" : "wrong");
	};

	return (
		<>
			<div className="flex items-center gap-3">
				<div
					className="progress flex-1 text-ink-soft"
					role="progressbar"
					aria-label="Kemajuan sesi"
					aria-valuemin={0}
					aria-valuemax={total}
					aria-valuenow={i}
				>
					<i style={{ width: `${Math.round((i / total) * 100)}%` }} />
				</div>
				<span className="t-meta tabular-nums">
					{i + 1}/{total}
				</span>
				<button
					type="button"
					className="t-meta underline-offset-4 hover:underline"
					onClick={onQuit}
				>
					Berhenti
				</button>
			</div>

			<div className="tile flex flex-col items-center gap-2 p-5 text-center">
				<span className="t-meta">
					{q.kind === "bacaan"
						? "Ketik cara baca kata ini"
						: "Ketik kata Jepang yang artinya"}
				</span>
				{q.kind === "bacaan" ? (
					<span
						lang="ja"
						className={`font-kanji leading-tight text-ink ${vocabWord(q.v).length <= 4 ? "text-[3.5rem]" : "text-[2rem]"}`}
					>
						{vocabWord(q.v)}
					</span>
				) : (
					<span className="text-2xl font-black leading-tight text-ink">
						{q.v.arti}
					</span>
				)}
				<LevelBadge level={q.v.level} />
			</div>

			<form
				className="flex flex-col gap-3"
				onSubmit={(e) => {
					e.preventDefault();
					if (value.trim()) submit(value);
				}}
			>
				<KanaInput
					inputRef={input}
					value={value}
					onChange={setValue}
					script={script}
					disabled={!!answer}
					label="Jawaban"
				/>
				{!answer && (
					<>
						<p className="t-meta text-center">
							Ketik <b className="text-ink">nn</b> untuk{" "}
							{script === "katakana" ? "ン" : "ん"}
							{script === "katakana" && (
								<>
									{" "}
									dan <b className="text-ink">-</b> untuk ー
								</>
							)}
							.
						</p>
						<div className="flex justify-between gap-2">
							<button
								type="button"
								className="btn press"
								onClick={() => submit("")}
							>
								Lewati
							</button>
							<button
								type="submit"
								className="btn btn-primary press"
								disabled={!value.trim()}
							>
								Periksa
							</button>
						</div>
					</>
				)}
			</form>

			{answer && (
				<div className="tile flex flex-col gap-3 p-4" aria-live="polite">
					<div>
						<p
							className={`font-black ${answer.right ? "text-n5-edge" : "text-brand-text"}`}
						>
							{answer.right
								? "Benar!"
								: answer.typed
									? "Kurang tepat"
									: "Dilewati"}
						</p>
						<p lang="ja" className="font-kanji text-xl text-ink">
							{vocabWord(q.v)}
							{q.v.kanji.length > 0 && (
								<span className="text-ink-soft"> {q.v.kana.join("・")}</span>
							)}
						</p>
						<p className="font-bold text-ink">{q.v.arti}</p>
						{!answer.right && (
							<p className="t-meta mt-1">
								Cara ketik:{" "}
								<b className="text-ink">{keysFor(q.v.kana[0] ?? "")}</b>
							</p>
						)}
					</div>
					<button
						ref={next}
						type="button"
						className="btn btn-primary press self-end"
						onClick={() => onDone(answer)}
					>
						{i === total - 1 ? "Lihat hasil" : "Lanjut"}
						<ArrowRightIcon className="h-4 w-4" strokeWidth={3} />
					</button>
				</div>
			)}
		</>
	);
}

function Summary({
	session,
	onRetry,
	onNew,
}: {
	session: Session;
	onRetry: (qs: TypingQuestion[]) => void;
	onNew: () => void;
}) {
	const { questions, answers } = session;
	const wrong = questions.filter((_, i) => !answers[i]?.right);
	const right = questions.length - wrong.length;
	return (
		<section className="flex flex-col gap-4">
			<div className="tile flex flex-col items-center gap-1 p-6 text-center">
				<span className="text-[2.5rem] font-black leading-none tabular-nums text-brand">
					{right}/{questions.length}
				</span>
				<span className="font-extrabold text-ink">jawaban benar</span>
			</div>
			<ul className="flex flex-col gap-2">
				{questions.map(({ v }, i) => {
					const a = answers[i];
					const Mark = a?.right ? CheckIcon : XMarkIcon;
					return (
						<li
							key={`${v.level}${vocabId(v)}`}
							className="tile flex items-center gap-3 p-3"
						>
							<span className="min-w-0 flex-1">
								<span lang="ja" className="block font-kanji text-lg text-ink">
									{vocabWord(v)}
									{v.kanji.length > 0 && (
										<span className="text-ink-soft"> {v.kana.join("・")}</span>
									)}
								</span>
								<span className="block font-bold text-ink">{v.arti}</span>
								{!a?.right && (
									<span className="t-meta">
										{a?.typed ? `Kamu ketik ${a.typed}` : "Dilewati"}
									</span>
								)}
							</span>
							<Mark
								className={`h-6 w-6 shrink-0 ${a?.right ? "text-n5-edge" : "text-brand-text"}`}
								strokeWidth={3.5}
								role="img"
								aria-hidden={false}
								aria-label={a?.right ? "Benar" : "Salah"}
							/>
						</li>
					);
				})}
			</ul>
			<div className="flex flex-wrap justify-center gap-2">
				<button type="button" className="btn press" onClick={onNew}>
					Sesi baru
				</button>
				{wrong.length > 0 && (
					<button
						type="button"
						className="btn btn-primary press"
						onClick={() => onRetry(wrong)}
					>
						Ulangi yang salah ({wrong.length})
					</button>
				)}
			</div>
		</section>
	);
}

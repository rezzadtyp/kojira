import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ExamRun } from "#/components/jlpt/ExamRun";
import { LevelTabs } from "#/components/jlpt/LevelTabs";
import { PracticeRun } from "#/components/jlpt/PracticeRun";
import { Results } from "#/components/jlpt/Results";
import { SectionName } from "#/components/jlpt/SectionName";
import { Loader } from "#/components/Loader";
import { QuizTabs } from "#/components/QuizTabs";
import {
	isFinished,
	practiceOf,
	readSession,
	type Session,
	startExam,
	startPractice,
	writeSession,
} from "#/lib/jlpt/session";
import { itemsOf, LEVELS, loadTest } from "#/lib/jlpt/test";
import {
	type Item,
	type JlptTest,
	SECTION_IDS,
	type SectionId,
	TEST_LEVELS,
	type TestLevel,
} from "#/lib/jlpt/types";

export const Route = createFileRoute("/quiz_/jlpt")({
	validateSearch: (s: Record<string, unknown>): { level?: TestLevel } => ({
		level: TEST_LEVELS.find((l) => l === s.level),
	}),
	head: ({ match }) => ({
		meta: [
			{
				title: `Simulasi tes JLPT ${LEVELS[match.search.level ?? "n5"].label} · Kojira`,
			},
			{ name: "robots", content: "noindex, follow" },
		],
	}),
	component: JlptPage,
});

function JlptPage() {
	const { level = "n5" } = Route.useSearch();
	return <LevelTest key={level} level={level} />;
}

function LevelTest({ level }: { level: TestLevel }) {
	const { label } = LEVELS[level];
	const [test, setTest] = useState<JlptTest | null>(null);
	const [error, setError] = useState(false);
	const [session, setSession] = useState<Session | null>(null);
	const [open, setOpen] = useState(false);
	const items = useMemo(
		() => (test ? itemsOf(level, test) : []),
		[level, test],
	);

	useEffect(() => {
		let alive = true;
		loadTest(level)
			.then((t) => {
				if (!alive) return;
				setTest(t);
				setSession(readSession(level, itemsOf(level, t)));
			})
			.catch(() => alive && setError(true));
		return () => {
			alive = false;
		};
	}, [level]);

	const change = (s: Session | null) => {
		setSession(s);
		writeSession(level, s);
	};
	const start = (s: Session) => {
		change(s);
		setOpen(true);
		window.scrollTo({ top: 0 });
	};
	const quit = () => setOpen(false);

	return (
		<div className="mx-auto flex w-full max-w-xl flex-col gap-5">
			{!open || !session ? (
				<>
					<QuizTabs current="jlpt" />
					<header>
						<h1 className="t-title text-ink">JLPT {label}</h1>
					</header>
					<LevelTabs current={level} />
					{error ? (
						<p className="rounded-[var(--radius-tile)] bg-brand-soft p-4 font-bold text-brand-text">
							Soal gagal dimuat. Periksa koneksi, lalu muat ulang halaman.
						</p>
					) : !test ? (
						<Loader label="Menyiapkan soal…" />
					) : (
						<>
							{session && (
								<Resume
									session={session}
									onOpen={() => setOpen(true)}
									onDrop={() => change(null)}
								/>
							)}
							<PracticeSetup items={items} onStart={start} />
							<ExamSetup level={level} onStart={() => start(startExam())} />
						</>
					)}
				</>
			) : (
				<>
					<h1 className="sr-only">
						{session.mode === "latihan" ? "Latihan" : "Simulasi"} JLPT {label}
					</h1>
					{isFinished(session) ? (
						<Results
							level={level}
							session={session}
							items={items}
							onNew={quit}
							onRetry={(ids) => start(practiceOf(ids))}
						/>
					) : session.mode === "latihan" ? (
						<PracticeRun
							session={session}
							items={items}
							onChange={change}
							onQuit={quit}
						/>
					) : (
						<ExamRun
							level={level}
							session={session}
							items={items}
							onChange={change}
							onQuit={quit}
						/>
					)}
				</>
			)}
		</div>
	);
}

function Resume({
	session,
	onOpen,
	onDrop,
}: {
	session: Session;
	onOpen: () => void;
	onDrop: () => void;
}) {
	const done = isFinished(session);
	const name = session.mode === "latihan" ? "Latihan" : "Simulasi";
	return (
		<section className="flex flex-wrap items-center gap-3 rounded-[var(--radius-tile)] bg-sunken p-4">
			<p className="min-w-40 flex-1 font-extrabold text-ink">
				{done
					? `Hasil ${name.toLowerCase()} terakhir`
					: `${name} belum selesai`}
			</p>
			<button type="button" className="btn press" onClick={onDrop}>
				Hapus
			</button>
			<button type="button" className="btn btn-primary press" onClick={onOpen}>
				{done ? "Lihat hasil" : "Lanjutkan"}
			</button>
		</section>
	);
}

const LENGTHS = [
	{ value: 10, label: "10" },
	{ value: 20, label: "20" },
	{ value: null, label: "Semua" },
] as const;

function PracticeSetup({
	items,
	onStart,
}: {
	items: Item[];
	onStart: (s: Session) => void;
}) {
	const [sections, setSections] = useState<SectionId[]>(["moji-goi"]);
	const [length, setLength] = useState<number | null>(10);
	const toggle = (id: SectionId) => {
		const next = SECTION_IDS.filter((x) =>
			x === id ? !sections.includes(x) : sections.includes(x),
		);
		if (next.length) setSections(next);
	};
	return (
		<section className="tile flex flex-col gap-4 p-5 sm:p-6">
			<div>
				<h2 className="t-section text-ink">Latihan</h2>
				<p className="t-meta mt-1">
					Jawaban langsung diperiksa. Soal yang salah muncul lagi sampai benar.
				</p>
			</div>
			<fieldset className="flex flex-col gap-2" aria-label="Materi">
				{SECTION_IDS.map((id) => (
					<button
						key={id}
						type="button"
						aria-pressed={sections.includes(id)}
						onClick={() => toggle(id)}
						className="chip press !h-auto min-h-10 w-full gap-3 !justify-between py-1.5 leading-tight"
					>
						<SectionName id={id} />
						<span className="shrink-0 text-sm tabular-nums">
							{items.filter((i) => i.section === id).length} soal
						</span>
					</button>
				))}
			</fieldset>
			<fieldset className="grid grid-cols-3 gap-2" aria-label="Jumlah soal">
				{LENGTHS.map((l) => (
					<button
						key={l.label}
						type="button"
						aria-pressed={length === l.value}
						onClick={() => setLength(l.value)}
						className="chip press w-full"
					>
						{l.label}
					</button>
				))}
			</fieldset>
			<button
				type="button"
				className="btn btn-primary press"
				onClick={() => onStart(startPractice(items, sections, length))}
			>
				Mulai latihan
			</button>
		</section>
	);
}

function ExamSetup({
	level,
	onStart,
}: {
	level: TestLevel;
	onStart: () => void;
}) {
	return (
		<section className="tile flex flex-col gap-4 p-5 sm:p-6">
			<div>
				<h2 className="t-section text-ink">Simulasi</h2>
				<p className="t-meta mt-1">
					Seperti tes sungguhan: ada batas waktu, suara diputar sekali, dan
					jawaban baru dibahas di akhir.
				</p>
			</div>
			<ul className="flex flex-col gap-1 font-bold text-ink">
				{SECTION_IDS.map((id) => (
					<li key={id} className="flex justify-between gap-3">
						<SectionName id={id} />
						<span className="shrink-0 tabular-nums text-ink-soft">
							{LEVELS[level].minutes[id]} menit
						</span>
					</li>
				))}
			</ul>
			<button type="button" className="btn btn-primary press" onClick={onStart}>
				Mulai simulasi
			</button>
		</section>
	);
}

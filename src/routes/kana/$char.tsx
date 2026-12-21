import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeftIcon, ArrowRightIcon } from "@heroicons/react/24/outline";
import { type ReactNode, useState } from "react";
import { StrokeAnimation } from "#/components/StrokeAnimation";
import { WritingExercise } from "#/components/handwriting/WritingExercise";
import type { QuizMode } from "#/lib/handwriting/history";
import { loadReferenceFor } from "#/lib/handwriting/kanjivg";
import {
	counterpart,
	GROUP_LABEL,
	type Kana,
	kanaOf,
	lookalikes,
	neighbours,
	noteFor,
	SCRIPT_LABEL,
} from "#/lib/kana";
import { strokeSvgUrl } from "#/lib/kanji";
import { pageHead } from "#/lib/site";

export const Route = createFileRoute("/kana/$char")({
	head: ({ params }) => {
		const k = kanaOf(params.char);
		return pageHead({
			title: k
				? `${k.c} (${k.romaji}) · ${SCRIPT_LABEL[k.script]} · Kojira`
				: `${params.char} · Kojira`,
			path: `/kana/${encodeURIComponent(params.char)}`,
			description: k
				? `Cara menulis ${SCRIPT_LABEL[k.script].toLowerCase()} ${k.c} (${k.romaji}): urutan goresan dan latihan menulis.`
				: undefined,
		});
	},
	component: KanaDetail,
});

const PRACTICE: { value: QuizMode; label: string; note: string }[] = [
	{
		value: "guided",
		label: "Dipandu",
		note: "Tulis di atas bayangan huruf. Titik menandai awal tiap goresan.",
	},
	{
		value: "recall",
		label: "Ingat",
		note: "Tanpa bayangan. Setiap goresan dicek langsung.",
	},
	{
		value: "blind",
		label: "Bebas",
		note: "Tanpa bayangan. Tulis semua goresan, lalu cek skornya.",
	},
];

function KanaDetail() {
	const { char } = Route.useParams();
	const k = kanaOf(char);
	if (!k || k.group === "yoon")
		return (
			<div className="tile flex flex-col items-center gap-4 p-8 text-center">
				<p className="font-kanji text-7xl text-ink">{char}</p>
				<p className="font-bold text-ink-soft">
					{k
						? "Huruf gabungan ini ditulis dengan dua huruf. Latih huruf penyusunnya."
						: "Huruf ini tidak ada di tabel kana."}
				</p>
				<Link to="/kana" className="btn btn-primary press">
					Kembali ke tabel kana
				</Link>
			</div>
		);
	return <KanaView key={k.c} k={k} />;
}

function KanaView({ k }: { k: Kana }) {
	const [mode, setMode] = useState<QuizMode>("guided");
	const [round, setRound] = useState(0); // remounts the pad for a fresh attempt
	const other = counterpart(k.c);
	const { prev, next } = neighbours(k.c);
	const note = noteFor(k.c);
	const similar = lookalikes(k.c);
	const practice = PRACTICE.find((p) => p.value === mode)!;
	const chart = k.script === "katakana" ? { s: "katakana" as const } : {};

	return (
		<article className="flex flex-col gap-5">
			<nav
				aria-label="Navigasi huruf"
				className="flex items-center justify-between gap-2"
			>
				<Link
					to="/kana"
					search={chart}
					className="btn press shrink-0"
					aria-label={`Kembali ke tabel ${SCRIPT_LABEL[k.script].toLowerCase()}`}
				>
					<ArrowLeftIcon className="h-5 w-5" strokeWidth={3} /> Tabel{" "}
					{SCRIPT_LABEL[k.script].toLowerCase()}
				</Link>
				<div className="flex gap-2">
					<Step to={prev} label="Huruf sebelumnya">
						<ArrowLeftIcon className="h-5 w-5" strokeWidth={3} />
					</Step>
					<Step to={next} label="Huruf berikutnya">
						<ArrowRightIcon className="h-5 w-5" strokeWidth={3} />
					</Step>
				</div>
			</nav>

			<header className="tile flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
				<span className="grid h-36 w-36 shrink-0 place-items-center self-center rounded-[var(--radius-tile)] border-2 border-b-4 border-brand-line bg-brand-soft font-kanji text-[5.5rem] leading-none text-ink sm:self-auto">
					{k.c}
				</span>
				<div className="flex min-w-0 flex-1 flex-col gap-2 text-center sm:text-left">
					<div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
						<span className="badge bg-sunken !text-ink">
							{SCRIPT_LABEL[k.script]}
						</span>
						<span className="badge bg-sunken !text-ink">
							{GROUP_LABEL[k.group]}
						</span>
					</div>
					<p className="text-[2.5rem] font-black leading-none text-ink">
						{k.romaji}
					</p>
					{note && <p className="font-bold text-ink-soft">{note}</p>}
					{other && (
						<p className="t-meta">
							{SCRIPT_LABEL[other.script]}:{" "}
							<Link
								to="/kana/$char"
								params={{ char: other.c }}
								className="font-kanji text-lg text-brand-text underline-offset-4 hover:underline"
							>
								{other.c}
							</Link>
						</p>
					)}
				</div>
			</header>

			<Section title="Urutan goresan">
				<StrokeAnimation char={k.c} url={strokeSvgUrl(k.c)} noun="huruf" />
			</Section>

			<Section title="Latihan menulis">
				<div
					className="mx-auto mb-2 grid w-full max-w-[340px] grid-cols-3 gap-2"
					role="group"
					aria-label="Cara latihan"
				>
					{PRACTICE.map((p) => (
						<button
							key={p.value}
							type="button"
							aria-pressed={mode === p.value}
							onClick={() => setMode(p.value)}
							className="chip press !h-9 w-full !text-sm"
						>
							{p.label}
						</button>
					))}
				</div>
				<p className="t-meta mb-4 text-center">{practice.note}</p>
				<WritingExercise
					key={`${mode}-${round}`}
					char={k.c}
					load={loadReferenceFor}
					mode={mode}
					skippedNote={
						<button
							type="button"
							className="text-brand-text underline-offset-4 hover:underline"
							onClick={() => setRound((r) => r + 1)}
						>
							Coba lagi
						</button>
					}
				/>
			</Section>

			{similar.length > 0 && (
				<Section title="Jangan tertukar dengan">
					<ul className="flex flex-col gap-2">
						{similar.map((x) => (
							<li key={x.c}>
								<Link
									to="/kana/$char"
									params={{ char: x.c }}
									className="tile press flex items-center gap-3 p-3"
								>
									<span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-sunken font-kanji text-[1.75rem] leading-none text-ink">
										{x.c}
									</span>
									<span className="min-w-0 flex-1">
										<span className="block font-extrabold text-ink">
											{kanaOf(x.c)?.romaji}
										</span>
										<span className="t-meta">{x.tip}</span>
									</span>
								</Link>
							</li>
						))}
					</ul>
				</Section>
			)}
		</article>
	);
}

function Step({
	to,
	label,
	children,
}: {
	to?: Kana;
	label: string;
	children: ReactNode;
}) {
	if (!to)
		return (
			<span className="btn btn-icon pointer-events-none opacity-40" aria-hidden>
				{children}
			</span>
		);
	return (
		<Link
			to="/kana/$char"
			params={{ char: to.c }}
			className="btn btn-icon press"
			aria-label={`${label}: ${to.c} (${to.romaji})`}
		>
			{children}
		</Link>
	);
}

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="tile p-5 sm:p-6">
			<h2 className="t-section mb-4 text-ink">{title}</h2>
			{children}
		</section>
	);
}

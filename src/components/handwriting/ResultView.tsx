import { useState } from "react";
import { Grid, polyPoints } from "#/components/handwriting/HandwritingPad";
import { BOX, type Stroke } from "#/lib/handwriting/geometry";
import { pathStart } from "#/lib/handwriting/kanjivg";
import type { StrokeScoreResult, StrokeVerdict } from "#/lib/handwriting/score";

/** Verdict colours, always shown with a label (legend and feedback list), never alone. */
export const VERDICT: Record<
	StrokeVerdict | "extra",
	{ color: string; label: string }
> = {
	ok: { color: "#46a302", label: "Tepat" },
	order: { color: "#e08600", label: "Urutan salah" },
	reversed: { color: "#a568cc", label: "Arah terbalik" },
	shape: { color: "#d93030", label: "Bentuk meleset" },
	missing: { color: "#d93030", label: "Tidak ada" },
	extra: { color: "#8a8a8a", label: "Goresan lebih" },
};

type Layout = "side" | "layer";

/**
 * After a check: the learner's strokes (coloured by verdict) next to, or on top of, the
 * KanjiVG strokes with numbered order badges, plus the scores and one line per stroke.
 */
export function ResultView({
	result,
	drawn,
	paths,
}: {
	result: StrokeScoreResult;
	/** Drawn strokes, already aligned to the reference box. */
	drawn: Stroke[];
	paths: string[];
}) {
	const [layout, setLayout] = useState<Layout>("side");
	const mistakes = result.perStroke.filter(
		(p) => p.verdict !== "ok" || p.hinted,
	);
	const extras = result.drawn.filter((d) => d === "extra").length;
	const used = new Set<StrokeVerdict | "extra">([
		...result.drawn,
		...result.perStroke.map((p) => p.verdict),
	]);

	const user = (
		<g fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
			{drawn.map((s, i) => (
				<polyline
					// biome-ignore lint/suspicious/noArrayIndexKey: fixed list
					key={i}
					points={polyPoints(s)}
					stroke={VERDICT[result.drawn[i] ?? "extra"].color}
				/>
			))}
		</g>
	);
	const answer = (faint: boolean) => (
		<g>
			<g fill="none" strokeLinecap="round" strokeLinejoin="round">
				{paths.map((d, j) => {
					const v = result.perStroke[j]!.verdict;
					return (
						<path
							key={d}
							d={d}
							stroke={
								faint
									? "currentColor"
									: v === "ok"
										? "currentColor"
										: VERDICT[v].color
							}
							strokeOpacity={faint ? 0.18 : 1}
							strokeWidth={faint ? 6 : 3.5}
							strokeDasharray={v === "missing" && !faint ? "3 3" : undefined}
						/>
					);
				})}
			</g>
			{paths.map((d, j) => {
				const s = pathStart(d);
				if (!s) return null;
				const v = result.perStroke[j]!.verdict;
				return (
					<g key={`b${d}`}>
						<circle cx={s.x} cy={s.y} r="4" fill={VERDICT[v].color} />
						<text
							x={s.x}
							y={s.y + 1.6}
							textAnchor="middle"
							fontSize="4.6"
							fontWeight="900"
							fill="#fff"
						>
							{j + 1}
						</text>
					</g>
				);
			})}
		</g>
	);

	const box = (title: string, body: React.ReactNode, label: string) => (
		<figure className="flex flex-col gap-1.5">
			<svg
				viewBox={`0 0 ${BOX} ${BOX}`}
				role="img"
				aria-label={label}
				className="tile aspect-square w-full text-ink"
			>
				<Grid />
				{body}
			</svg>
			<figcaption className="t-meta text-center">{title}</figcaption>
		</figure>
	);

	return (
		<section className="flex flex-col gap-4" aria-label="Hasil">
			<Scores result={result} />

			<div
				className="flex justify-center gap-2"
				role="group"
				aria-label="Tampilan perbandingan"
			>
				{(["side", "layer"] as Layout[]).map((l) => (
					<button
						key={l}
						type="button"
						aria-pressed={layout === l}
						onClick={() => setLayout(l)}
						className="chip press !h-9 !px-3 !text-sm"
					>
						{l === "side" ? "Berdampingan" : "Ditumpuk"}
					</button>
				))}
			</div>

			{layout === "side" ? (
				<div className="grid grid-cols-2 gap-3">
					{box("Tulisanmu", user, "Tulisanmu, diwarnai menurut hasil")}
					{box("Jawaban", answer(false), "Jawaban dengan nomor urutan goresan")}
				</div>
			) : (
				<div className="mx-auto w-full max-w-[320px]">
					{box(
						"Tulisanmu di atas jawaban",
						<>
							{answer(true)}
							{user}
						</>,
						"Tulisanmu ditumpuk di atas jawaban",
					)}
				</div>
			)}

			<ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm font-bold text-ink-soft">
				{(Object.keys(VERDICT) as (StrokeVerdict | "extra")[])
					.filter((v) => used.has(v) && v !== "missing")
					.map((v) => (
						<li key={v} className="inline-flex items-center gap-1.5">
							<span
								className="inline-block h-2.5 w-5 rounded-full"
								style={{ background: VERDICT[v].color }}
								aria-hidden
							/>
							{VERDICT[v].label}
						</li>
					))}
			</ul>

			{(mistakes.length > 0 || extras > 0) && (
				<ul className="flex flex-col gap-1.5 rounded-[var(--radius-tile)] bg-sunken p-4 text-sm font-bold text-ink">
					{mistakes.map((p) => (
						<li key={p.index} className="flex items-start gap-2">
							<span
								className="mt-1 inline-block h-2.5 w-2.5 shrink-0 rounded-full"
								style={{ background: VERDICT[p.verdict].color }}
								aria-hidden
							/>
							{p.feedback}
						</li>
					))}
					{extras > 0 && (
						<li className="flex items-start gap-2">
							<span
								className="mt-1 inline-block h-2.5 w-2.5 shrink-0 rounded-full"
								style={{ background: VERDICT.extra.color }}
								aria-hidden
							/>
							{extras} goresan lebih: kanji ini punya {result.expectedCount}{" "}
							goresan, kamu menulis {result.drawnCount}.
						</li>
					)}
				</ul>
			)}
		</section>
	);
}

function Scores({ result }: { result: StrokeScoreResult }) {
	const parts = [
		{ label: "Bentuk", value: result.shapeScore },
		{ label: "Urutan", value: result.orderScore },
		{ label: "Arah", value: result.directionScore },
	];
	return (
		<div className="tile flex items-center gap-4 p-4" aria-live="polite">
			<div className="flex flex-col items-center px-2">
				<span
					className={`text-[2.5rem] font-black leading-none tabular-nums ${result.passed ? "text-[#2f7a00] dark:text-[#8ee04a]" : "text-brand-text"}`}
				>
					{result.overallScore}
				</span>
				<span className="t-meta">
					{result.passed ? "Lulus" : "Belum lulus"}
				</span>
			</div>
			<dl className="grid flex-1 grid-cols-3 gap-2">
				{parts.map((p) => (
					<div key={p.label} className="flex flex-col gap-1">
						<dt className="t-meta">{p.label}</dt>
						<dd className="font-black tabular-nums text-ink">{p.value}</dd>
						<div className="progress text-ink-soft" aria-hidden>
							<i style={{ width: `${p.value}%` }} />
						</div>
					</div>
				))}
			</dl>
		</div>
	);
}

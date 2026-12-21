import { createFileRoute, Link } from "@tanstack/react-router";
import { PencilSquareIcon } from "@heroicons/react/24/outline";
import { LevelTabs } from "#/components/LevelView";
import {
	type HandwritingHistory,
	statsFor,
	useHandwritingHistory,
} from "#/lib/handwriting/history";
import { PASS } from "#/lib/handwriting/score";
import {
	chartRows,
	GROUP_LABEL,
	type Kana,
	type KanaGroup,
	SCRIPT_LABEL,
	SCRIPTS,
	type Script,
	writable,
} from "#/lib/kana";
import { pageHead } from "#/lib/site";

type Search = { s?: "katakana" };

export const Route = createFileRoute("/kana/")({
	validateSearch: (s: Record<string, unknown>): Search =>
		s.s === "katakana" ? { s: "katakana" } : {},
	head: () =>
		pageHead({
			title: "Hiragana dan Katakana · Kojira",
			path: "/kana",
			description:
				"Tabel hiragana dan katakana lengkap dengan romaji, urutan goresan, dan latihan menulis.",
		}),
	component: KanaChart,
});

const GROUPS: KanaGroup[] = ["dasar", "dakuten", "yoon"];
const VOWELS = ["a", "i", "u", "e", "o"];

/** A letter counts as learned once its recent written score passes. */
function learned(h: HandwritingHistory, c: string): boolean {
	const r = statsFor(h[c])?.recent;
	return r != null && r >= PASS;
}

function KanaChart() {
	const { s } = Route.useSearch();
	const script: Script = s ?? "hiragana";
	const history = useHandwritingHistory();
	const letters = writable(script, ["dasar", "dakuten"]);
	const done = letters.filter((k) => learned(history, k.c)).length;
	const pct = Math.round((done / letters.length) * 100);

	return (
		<div className="flex flex-col gap-5">
			<LevelTabs current="kana" />

			<div
				className="grid grid-cols-2 gap-2 sm:max-w-xs"
				role="group"
				aria-label="Jenis huruf"
			>
				{SCRIPTS.map((sc) => (
					<Link
						key={sc}
						to="/kana"
						search={sc === "katakana" ? { s: "katakana" } : {}}
						aria-current={sc === script ? "page" : undefined}
						className={`chip press w-full ${sc === script ? "is-on" : ""}`}
					>
						{SCRIPT_LABEL[sc]}
					</Link>
				))}
			</div>

			<section
				aria-labelledby="kana-title"
				className="rounded-[var(--radius-panel)] border-b-4 border-brand-edge bg-brand-strong p-5 text-on-brand sm:p-6"
			>
				<div className="flex flex-wrap items-start justify-between gap-3">
					<div>
						<h1 id="kana-title" className="t-title">
							{SCRIPT_LABEL[script]}
						</h1>
						<p className="mt-1 font-bold text-white/90">
							{done} dari {letters.length} huruf sudah lancar ditulis
						</p>
					</div>
					<Link
						to="/quiz"
						search={{ materi: script }}
						className="btn press shrink-0"
					>
						<PencilSquareIcon className="h-4 w-4" strokeWidth={3} /> Latihan menulis
					</Link>
				</div>
				<div
					className="progress mt-4 text-white"
					role="progressbar"
					aria-label="Huruf yang sudah lancar"
					aria-valuemin={0}
					aria-valuemax={100}
					aria-valuenow={pct}
				>
					<i style={{ width: `${Math.max(pct, done ? 3 : 0)}%` }} />
				</div>
			</section>

			{GROUPS.map((g) => (
				<ChartSection key={g} script={script} group={g} history={history} />
			))}
		</div>
	);
}

function ChartSection({
	script,
	group,
	history,
}: {
	script: Script;
	group: KanaGroup;
	history: HandwritingHistory;
}) {
	const rows = chartRows(script, group);
	const yoon = group === "yoon";
	return (
		<section className="tile p-4 sm:p-6" aria-labelledby={`kana-${group}`}>
			<h2 id={`kana-${group}`} className="t-section text-ink">
				{GROUP_LABEL[group]}
			</h2>
			<p className="t-meta mt-1">
				{group === "dasar"
					? "Ketuk huruf untuk melihat urutan goresan dan berlatih menulisnya."
					: group === "dakuten"
						? "Tanda ゛ (dakuten) membuat bunyi bersuara: か → が. Tanda ゜ (handakuten) membuat bunyi p: は → ぱ."
						: `Huruf kolom i ditambah ${script === "hiragana" ? "ゃ ゅ ょ" : "ャ ュ ョ"} kecil. Ditulis dengan dua huruf, jadi latih huruf penyusunnya.`}
			</p>
			{!yoon && (
				<div
					className="mt-4 grid grid-cols-5 gap-2 text-center sm:gap-3"
					aria-hidden
				>
					{VOWELS.map((v) => (
						<span key={v} className="t-meta">
							{v}
						</span>
					))}
				</div>
			)}
			<ul
				className={`mt-2 grid gap-2 sm:gap-3 ${yoon ? "mt-4 grid-cols-3" : "grid-cols-5"}`}
			>
				{rows.flatMap(({ row, cells }) =>
					cells.map((k, col) => (
						<li key={`${row}-${col}`}>
							{k ? (
								yoon ? (
									<YoonCell k={k} />
								) : (
									<KanaTile k={k} learned={learned(history, k.c)} />
								)
							) : (
								<span className="block h-20" />
							)}
						</li>
					)),
				)}
			</ul>
		</section>
	);
}

function KanaTile({ k, learned }: { k: Kana; learned: boolean }) {
	return (
		<Link
			to="/kana/$char"
			params={{ char: k.c }}
			aria-label={`${k.c}, ${k.romaji}${learned ? ", sudah lancar" : ""}`}
			className={`tile press flex h-20 flex-col items-center justify-center gap-1 px-1 text-center ${
				learned ? "!border-brand-line !bg-brand-soft" : ""
			}`}
		>
			<span
				className={`font-kanji text-[2rem] leading-none ${learned ? "text-brand-text" : "text-ink"}`}
			>
				{k.c}
			</span>
			<span className="text-[0.8125rem] font-bold text-ink-soft">
				{k.romaji}
			</span>
		</Link>
	);
}

/** Yōon are read here, not opened: they are written as two letters. */
function YoonCell({ k }: { k: Kana }) {
	return (
		<div className="flex h-20 flex-col items-center justify-center gap-1 rounded-[var(--radius-tile)] bg-sunken px-1 text-center">
			<span className="font-kanji text-[1.75rem] leading-none text-ink">
				{k.c}
			</span>
			<span className="text-[0.8125rem] font-bold text-ink-soft">
				{k.romaji}
			</span>
		</div>
	);
}

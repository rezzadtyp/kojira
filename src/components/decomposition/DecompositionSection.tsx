import { Link } from "@tanstack/react-router";
import {
	ArrowPathIcon,
	LightBulbIcon,
	PencilIcon,
	SpeakerWaveIcon,
	XMarkIcon,
} from "@heroicons/react/24/outline";
import { type ReactNode, useEffect, useId, useMemo, useState } from "react";
import { Loader } from "#/components/Loader";
import { draftMnemonic } from "#/lib/decomposition/draft";
import {
	type ComponentIndex,
	useDecomposition,
} from "#/lib/decomposition/load";
import type {
	KanjiComponent,
	KanjiDecomposition,
} from "#/lib/decomposition/types";
import { idMeaning, type Kanji } from "#/lib/kanji";
import { kanaToRomaji } from "#/lib/romaji";
import {
	MAX_LENGTH,
	useUserMnemonic,
	userMnemonics,
} from "#/lib/user-mnemonics";

const ROLE_LABEL: Record<KanjiComponent["role"], string | null> = {
	radical: "radikal",
	phonetic: "pemberi bunyi",
	component: null,
};

/**
 * "Komponen & jembatan keledai" on the kanji page: the components as chips that light up their
 * strokes, a detail panel per component, and the mnemonic with the learner's own override.
 */
export function DecompositionSection({
	k,
	list,
	index,
}: {
	k: Kanji;
	list: Kanji[];
	index: ComponentIndex | null;
}) {
	const state = useDecomposition(k, list, index);
	const [hover, setHover] = useState<KanjiComponent | null>(null);
	const [selected, setSelected] = useState<KanjiComponent | null>(null);

	// A new kanji starts with nothing selected.
	// biome-ignore lint/correctness/useExhaustiveDependencies: reset on kanji change only
	useEffect(() => {
		setHover(null);
		setSelected(null);
	}, [k.c]);

	if (state.status === "loading")
		return (
			<div className="py-6">
				<Loader label="Memuat komponen…" size={40} />
			</div>
		);

	const d = state.decomposition;
	const paths = state.status === "ready" ? state.paths : [];
	const lit = hover ?? selected;

	return (
		<div className="flex flex-col gap-5">
			{d.components.length === 0 ? (
				<p className="font-bold text-ink-soft">
					{state.status === "error"
						? "Komponen tidak bisa dimuat. Periksa koneksi, lalu muat ulang."
						: "Kanji dasar: tidak dipecah lagi menjadi komponen."}
				</p>
			) : (
				<div className="flex flex-col gap-4 sm:flex-row sm:items-start">
					{paths.length > 0 && (
						<StrokeDiagram
							kanji={k.c}
							paths={paths}
							lit={lit?.strokeIndices ?? null}
							label={lit ? `${lit.character} disorot` : undefined}
						/>
					)}
					<div className="flex min-w-0 flex-1 flex-col gap-3">
						<ComponentChips
							components={d.components}
							selected={selected}
							onHover={setHover}
							onSelect={(c) => setSelected(selected?.id === c.id ? null : c)}
						/>
						{state.status === "error" && (
							<p className="t-meta">
								Data goresan tidak bisa dimuat, jadi goresan tidak bisa disorot.
							</p>
						)}
					</div>
				</div>
			)}

			{selected && (
				<ComponentPanel
					c={selected}
					kanji={k.c}
					list={list}
					index={index}
					onClose={() => setSelected(null)}
				/>
			)}

			<Mnemonic k={k} d={d} list={list} />
		</div>
	);
}

// ---------- Diagram ----------

function StrokeDiagram({
	kanji,
	paths,
	lit,
	label,
}: {
	kanji: string;
	paths: string[];
	lit: number[] | null;
	label?: string;
}) {
	const on = new Set(lit ?? []);
	return (
		<svg
			viewBox="0 0 109 109"
			role="img"
			aria-label={label ? `Kanji ${kanji}, ${label}` : `Kanji ${kanji}`}
			className="mx-auto aspect-square w-40 shrink-0 rounded-[var(--radius-tile)] bg-sunken p-1.5 text-ink sm:mx-0"
		>
			<g
				fill="none"
				strokeWidth="4"
				strokeLinecap="round"
				strokeLinejoin="round"
			>
				{paths.map((d, i) => {
					const isLit = on.has(i + 1);
					return (
						<path
							// biome-ignore lint/suspicious/noArrayIndexKey: strokes are fixed per kanji
							key={i}
							d={d}
							stroke={isLit ? "var(--color-brand-strong)" : "currentColor"}
							strokeOpacity={lit && !isLit ? 0.18 : 1}
							className="transition-[stroke,stroke-opacity] duration-150 motion-reduce:transition-none"
						/>
					);
				})}
			</g>
		</svg>
	);
}

// ---------- Chips ----------

function ComponentChips({
	components,
	selected,
	onHover,
	onSelect,
}: {
	components: KanjiComponent[];
	selected: KanjiComponent | null;
	onHover: (c: KanjiComponent | null) => void;
	onSelect: (c: KanjiComponent) => void;
}) {
	return (
		<ul className="flex flex-wrap items-start gap-2" aria-label="Komponen">
			{components.map((c, i) => (
				<li key={c.id} className="flex items-start gap-2">
					{i > 0 && (
						<span className="pt-4 text-xl font-black text-ink-soft" aria-hidden>
							+
						</span>
					)}
					<div className="flex flex-col gap-1.5">
						<Chip
							c={c}
							on={selected?.id === c.id}
							onHover={onHover}
							onSelect={onSelect}
						/>
						{c.parts && c.parts.length > 0 && (
							<ul
								className="flex flex-wrap gap-1.5 pl-1"
								aria-label={`Bagian dari ${c.character}`}
							>
								{c.parts.map((p) => (
									<li key={p.id}>
										<Chip
											c={p}
											small
											on={selected?.id === p.id}
											onHover={onHover}
											onSelect={onSelect}
										/>
									</li>
								))}
							</ul>
						)}
					</div>
				</li>
			))}
		</ul>
	);
}

function Chip({
	c,
	small,
	on,
	onHover,
	onSelect,
}: {
	c: KanjiComponent;
	small?: boolean;
	on: boolean;
	onHover: (c: KanjiComponent | null) => void;
	onSelect: (c: KanjiComponent) => void;
}) {
	const role = ROLE_LABEL[c.role];
	const meaning = c.meaningId ?? c.meaningEn;
	return (
		<button
			type="button"
			aria-pressed={on}
			onClick={() => onSelect(c)}
			onPointerEnter={(e) => e.pointerType === "mouse" && onHover(c)}
			onPointerLeave={() => onHover(null)}
			onFocus={() => onHover(c)}
			onBlur={() => onHover(null)}
			aria-label={`${c.character}, ${meaning ?? "arti belum ada"}${role ? `, ${role}` : ""}`}
			className={`press flex items-center gap-2.5 rounded-xl border-2 border-b-4 text-left ${
				on
					? "border-brand-strong border-b-brand-edge bg-brand-strong text-white"
					: "border-line bg-surface text-ink"
			} ${small ? "px-2 py-1" : "px-3 py-1.5"}`}
		>
			<span
				className={`font-kanji leading-none ${small ? "text-xl" : "text-[2rem]"}`}
			>
				{c.character}
			</span>
			<span className="flex min-w-0 flex-col">
				<span
					className={`font-extrabold leading-tight ${small ? "text-xs" : "text-sm"} ${!meaning && !on ? "text-ink-soft" : ""}`}
				>
					{meaning ?? "arti belum ada"}
					{!c.meaningId && c.meaningEn && (
						<span className={on ? "text-white/80" : "text-ink-soft"}>
							{" "}
							(Inggris)
						</span>
					)}
				</span>
				{role && !small && (
					<span
						className={`text-[0.6875rem] font-extrabold uppercase tracking-wide ${on ? "text-white/80" : "text-ink-soft"}`}
					>
						{role}
					</span>
				)}
			</span>
		</button>
	);
}

// ---------- Component panel ----------

function ComponentPanel({
	c,
	kanji,
	list,
	index,
	onClose,
}: {
	c: KanjiComponent;
	kanji: string;
	list: Kanji[];
	index: ComponentIndex | null;
	onClose: () => void;
}) {
	const byChar = useMemo(() => new Map(list.map((x) => [x.c, x])), [list]);
	const entry =
		byChar.get(c.character) ??
		(c.variantOf ? byChar.get(c.variantOf) : undefined);
	const family = useMemo(() => {
		const chars = new Set([
			...(index?.reverse.get(c.character) ?? []),
			...(c.variantOf ? (index?.reverse.get(c.variantOf) ?? []) : []),
		]);
		chars.delete(kanji);
		return [...chars]
			.map((x) => byChar.get(x))
			.filter((x): x is Kanji => !!x)
			.sort((a, b) => (b.jl ?? 0) - (a.jl ?? 0) || (a.f ?? 1e9) - (b.f ?? 1e9));
	}, [index, c, kanji, byChar]);
	const titleId = useId();
	const target =
		c.variantOf && !index?.reverse.has(c.character) ? c.variantOf : c.character;

	return (
		<section
			aria-labelledby={titleId}
			aria-live="polite"
			className="rounded-[var(--radius-tile)] border-2 border-brand-line bg-brand-soft p-4"
		>
			<div className="flex items-start gap-3">
				<span className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-surface font-kanji text-[2.5rem] leading-none text-ink">
					{c.character}
				</span>
				<div className="min-w-0 flex-1">
					<h3 id={titleId} className="font-black text-ink">
						{c.meaningId ?? c.meaningEn ?? "Arti belum ada"}
						{!c.meaningId && c.meaningEn && (
							<span className="t-meta"> (Inggris)</span>
						)}
					</h3>
					<p className="t-meta">
						{[
							ROLE_LABEL[c.role] && `Peran: ${ROLE_LABEL[c.role]}`,
							c.variantOf && `bentuk lain dari ${c.variantOf}`,
							c.strokeIndices && `${c.strokeIndices.length} goresan`,
						]
							.filter(Boolean)
							.join(" · ")}
					</p>
					{entry && (entry.onK.length > 0 || entry.kun.length > 0) && (
						<p className="mt-1 text-sm font-bold text-ink-soft">
							{entry.c !== c.character && (
								<span className="font-kanji text-ink">{entry.c}: </span>
							)}
							{entry.onK.length > 0 && (
								<span>
									<span className="font-kanji text-ink">
										{entry.onK.slice(0, 2).join("、")}
									</span>{" "}
									({entry.onK.slice(0, 2).map(kanaToRomaji).join(", ")})
								</span>
							)}
							{entry.onK.length > 0 && entry.kun.length > 0 && " · "}
							{entry.kun.length > 0 && (
								<span>
									<span className="font-kanji text-ink">
										{entry.kun.slice(0, 2).join("、")}
									</span>{" "}
									({entry.kun.slice(0, 2).map(kanaToRomaji).join(", ")})
								</span>
							)}
						</p>
					)}
				</div>
				<button
					type="button"
					onClick={onClose}
					className="btn btn-icon press !h-9 !w-9 shrink-0"
					aria-label="Tutup detail komponen"
				>
					<XMarkIcon className="h-4 w-4" strokeWidth={3} />
				</button>
			</div>

			{family.length > 0 ? (
				<div className="mt-4">
					<p className="t-meta">Kanji lain dengan {c.character}</p>
					<ul className="mt-2 flex flex-wrap gap-1.5">
						{family.slice(0, 12).map((x) => (
							<li key={x.c}>
								<Link
									to="/kanji/$char"
									params={{ char: x.c }}
									className="tile press grid h-11 w-11 place-items-center font-kanji text-2xl leading-none text-ink"
									aria-label={`${x.c}, ${idMeaning(x.c)?.[0] ?? x.en[0] ?? ""}`}
								>
									{x.c}
								</Link>
							</li>
						))}
					</ul>
					<Link
						to="/component/$char"
						params={{ char: target }}
						className="mt-3 inline-block text-sm font-extrabold uppercase tracking-wide text-brand-text underline-offset-4 hover:underline"
					>
						Lihat semua {family.length} kanji dengan {target}
					</Link>
				</div>
			) : (
				<p className="t-meta mt-3">
					{index
						? `Belum ada kanji lain di kamus yang memakai ${c.character}.`
						: "Memuat kanji lain…"}
				</p>
			)}
		</section>
	);
}

// ---------- Mnemonic ----------

function Mnemonic({
	k,
	d,
	list,
}: {
	k: Kanji;
	d: KanjiDecomposition;
	list: Kanji[];
}) {
	const mine = useUserMnemonic(k.c);
	const [editing, setEditing] = useState(false);
	// biome-ignore lint/correctness/useExhaustiveDependencies: close the editor on kanji change
	useEffect(() => setEditing(false), [k.c]);

	// Developers see the automatic draft where no curated mnemonic exists yet.
	const draft = useMemo(() => {
		if (!import.meta.env.DEV || d.mnemonicId) return null;
		const byChar = new Map(list.map((x) => [x.c, x]));
		return draftMnemonic({
			decomposition: d,
			meaning: idMeaning(k.c)?.[0] ?? "",
			on: k.onK,
			componentOn: (c) => byChar.get(c)?.onK ?? [],
		});
	}, [d, k, list]);

	const hasDefault = !!(d.mnemonicId || d.readingMnemonicId);

	return (
		<div className="flex flex-col gap-3 border-t-2 border-line pt-4">
			<h3 className="t-section text-ink">Jembatan keledai</h3>

			{editing ? (
				<Editor
					initial={mine?.text ?? ""}
					onCancel={() => setEditing(false)}
					onSave={(t) => {
						userMnemonics.set(k.c, t);
						setEditing(false);
					}}
				/>
			) : mine ? (
				<>
					<Cue kind="mine">{mine.text}</Cue>
					<div className="flex flex-wrap gap-2">
						<button
							type="button"
							className="btn press"
							onClick={() => setEditing(true)}
						>
							<PencilIcon className="h-4 w-4" strokeWidth={3} /> Ubah
						</button>
						<button
							type="button"
							className="btn press"
							onClick={() => userMnemonics.reset(k.c)}
						>
							<ArrowPathIcon className="h-4 w-4" strokeWidth={3} />
							{hasDefault ? "Kembali ke bawaan" : "Hapus"}
						</button>
					</div>
					{hasDefault && (
						<details className="group">
							<summary className="cursor-pointer text-sm font-extrabold uppercase tracking-wide text-brand-text">
								Lihat versi bawaan
							</summary>
							<div className="mt-3 flex flex-col gap-2">
								<DefaultCues d={d} />
							</div>
						</details>
					)}
				</>
			) : (
				<>
					{hasDefault ? (
						<DefaultCues d={d} />
					) : (
						<p className="font-bold text-ink-soft">
							Belum ada jembatan keledai untuk kanji ini. Tulis versimu sendiri
							dari arti komponennya.
						</p>
					)}
					<button
						type="button"
						className="btn press self-start"
						onClick={() => setEditing(true)}
					>
						<PencilIcon className="h-4 w-4" strokeWidth={3} /> Tulis versiku
					</button>
				</>
			)}

			{draft && (draft.mnemonicId || draft.readingMnemonicId) && (
				<div className="rounded-[var(--radius-tile)] border-2 border-dashed border-line p-3">
					<p className="t-meta">
						Draf otomatis, belum ditinjau (hanya terlihat di mode pengembang)
					</p>
					{draft.mnemonicId && (
						<p className="mt-1 text-sm font-bold text-ink">
							{draft.mnemonicId}
						</p>
					)}
					{draft.readingMnemonicId && (
						<p className="mt-1 text-sm font-bold text-ink">
							{draft.readingMnemonicId}
						</p>
					)}
				</div>
			)}
		</div>
	);
}

function DefaultCues({ d }: { d: KanjiDecomposition }) {
	return (
		<>
			{d.mnemonicId && <Cue kind="meaning">{d.mnemonicId}</Cue>}
			{d.readingMnemonicId && <Cue kind="reading">{d.readingMnemonicId}</Cue>}
			{!d.verified && (
				<p className="t-meta">
					Draf, belum ditinjau. Bisa kamu ganti dengan versimu.
				</p>
			)}
		</>
	);
}

const CUE = {
	meaning: {
		label: "Arti",
		Icon: LightBulbIcon,
		tone: "border-brand-line bg-brand-soft",
	},
	reading: { label: "Bacaan", Icon: SpeakerWaveIcon, tone: "border-line bg-sunken" },
	mine: { label: "Versimu", Icon: PencilIcon, tone: "border-gold-edge bg-gold/15" },
} as const;

/** A labelled cue; meaning and reading cues look different, and the label says which is which. */
function Cue({
	kind,
	children,
}: {
	kind: keyof typeof CUE;
	children: ReactNode;
}) {
	const { label, Icon, tone } = CUE[kind];
	return (
		<div
			className={`flex gap-3 rounded-[var(--radius-tile)] border-2 p-3 ${tone}`}
		>
			<span className="flex w-16 shrink-0 flex-col items-center gap-1 pt-0.5 text-[0.6875rem] font-extrabold uppercase tracking-wide text-ink-soft">
				<Icon className="h-4 w-4" strokeWidth={2.5} aria-hidden />
				{label}
			</span>
			<p className="font-bold text-ink">{children}</p>
		</div>
	);
}

function Editor({
	initial,
	onSave,
	onCancel,
}: {
	initial: string;
	onSave: (t: string) => void;
	onCancel: () => void;
}) {
	const [text, setText] = useState(initial);
	const id = useId();
	return (
		<form
			className="flex flex-col gap-2"
			onSubmit={(e) => {
				e.preventDefault();
				onSave(text);
			}}
		>
			<label htmlFor={id} className="t-meta">
				Jembatan keledaimu (disimpan di perangkat ini)
			</label>
			<textarea
				id={id}
				value={text}
				maxLength={MAX_LENGTH}
				rows={3}
				// biome-ignore lint/a11y/noAutofocus: the learner just asked to write
				autoFocus
				onChange={(e) => setText(e.target.value)}
				placeholder="Contoh: orang bersandar di pohon, lagi ngadem: istirahat."
				className="w-full resize-y rounded-[var(--radius-tile)] border-2 border-line bg-sunken p-3 font-bold text-ink outline-none focus:border-brand"
			/>
			<div className="flex items-center justify-between gap-2">
				<span className="t-meta tabular-nums">
					{text.length}/{MAX_LENGTH}
				</span>
				<div className="flex gap-2">
					<button type="button" className="btn press" onClick={onCancel}>
						Batal
					</button>
					<button
						type="submit"
						className="btn btn-primary press"
						disabled={!text.trim()}
					>
						Simpan
					</button>
				</div>
			</div>
		</form>
	);
}

import { createFileRoute } from "@tanstack/react-router";
import { type ReactNode, useEffect, useState } from "react";
import { useTheme } from "#/components/ThemeToggle";
import { prefs, type ThemePref } from "#/lib/prefs";

export const Route = createFileRoute("/me")({
	head: () => ({
		meta: [
			{ title: "Saya · Kojira" },
			{ name: "robots", content: "noindex, follow" },
		],
	}),
	component: SayaPage,
});

const THEMES: { value: ThemePref; label: string }[] = [
	{ value: "system", label: "Sistem" },
	{ value: "light", label: "Terang" },
	{ value: "dark", label: "Gelap" },
];

function SayaPage() {
	const { pref, setPref } = useTheme();
	const [viewed, setViewed] = useState(0);

	useEffect(() => setViewed(prefs.viewed().length), []);

	return (
		<div className="mx-auto flex w-full max-w-xl flex-col gap-5">
			<h1 className="t-title text-ink">Saya</h1>

			<Section title="Progres">
				<p className="flex items-baseline gap-2">
					<span className="text-[2.5rem] font-black leading-none tabular-nums text-brand">
						{viewed}
					</span>
					<span className="font-extrabold text-ink">kanji sudah dibuka</span>
				</p>
				<p className="t-meta mt-2">Progres hanya disimpan di perangkat ini.</p>
				<button
					type="button"
					disabled={viewed === 0}
					onClick={() => {
						prefs.resetViewed();
						setViewed(0);
					}}
					className="btn press mt-4"
				>
					Reset progres
				</button>
			</Section>

			<Section title="Tampilan">
				<div
					role="radiogroup"
					aria-label="Tema"
					className="grid grid-cols-3 gap-2"
				>
					{THEMES.map((t) => (
						<button
							key={t.value}
							type="button"
							role="radio"
							aria-checked={pref === t.value}
							onClick={() => setPref(t.value)}
							className={`chip press w-full ${pref === t.value ? "is-on" : ""}`}
						>
							{t.label}
						</button>
					))}
				</div>
			</Section>

			<section className="rounded-[var(--radius-panel)] bg-sunken p-5 text-sm font-semibold text-ink-soft sm:p-6">
				<h2 className="t-section text-ink">Sumber data</h2>
				<ul className="mt-3 list-disc space-y-2 pl-5 marker:text-brand">
					<li>
						Kamus kanji dari KANJIDIC2 milik EDRDG (lisensi CC BY-SA 4.0).
					</li>
					<li>
						Tingkat JLPT N5–N1 dari Jonathan Waller, JLPT Resources, melalui
						paket <strong className="text-ink">kanji-data</strong> (MIT).
					</li>
					<li>
						Peribahasa dan terjemahannya dari{" "}
						<strong className="text-ink">kotowaza</strong> oleh Jepang.org
						(MIT).
					</li>
					<li>
						Urutan goresan dari <strong className="text-ink">KanjiVG</strong>{" "}
						(Ulrich Apel), lisensi CC BY-SA 3.0.
					</li>
				</ul>
				<p className="mt-3">
					Terjemahan bahasa Indonesia masih dalam peninjauan.
				</p>
			</section>
		</div>
	);
}

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="tile p-5 sm:p-6">
			<h2 className="t-section mb-3 text-ink">{title}</h2>
			{children}
		</section>
	);
}

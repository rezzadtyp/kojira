import { createFileRoute } from "@tanstack/react-router";
import { ChatBubbleOvalLeftIcon, HeartIcon } from "@heroicons/react/24/outline";
import { type ReactNode, useEffect, useState } from "react";
import { useTheme } from "#/components/ThemeToggle";
import {
	handwritingHistory,
	useHandwritingHistory,
	windowAverage,
} from "#/lib/handwriting/history";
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

			<HandwritingStats />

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
						Urutan goresan dan komponen kanji dari{" "}
						<strong className="text-ink">KanjiVG</strong> (Ulrich Apel), lisensi
						CC BY-SA 3.0.
					</li>
				</ul>
				<p className="mt-3">
					Terjemahan bahasa Indonesia masih dalam peninjauan.
				</p>
			</section>

			<About />
		</div>
	);
}

const REPO_URL = "https://github.com/rezzadtyp/kojira";
const DONATE_URL = "https://teer.id/rusharz";

/** Why Kojira exists, where its code lives, and how to support it. */
function About() {
	return (
		<Section title="Tentang Kojira">
			<div className="flex flex-col gap-3 font-semibold text-ink-soft">
				<p>
					Kojira berawal dari malesnya mikir dua kali pas belajar kanji:
					kebanyakan web kamus dan latihan yang enak dipakainya pakai bahasa
					Inggris, atau ujung-ujungnya minta langganan. Buat kaum BPJS kek gw
					gini, jujur rada berat si bray, apalagi pas baru-baru mulai gitu.
				</p>
				<p>
					Daripada nungguin ada yang bikin, ya udah gw rakit sendiri jadi proyek
					open source yang enteng: kamus JLPT, animasi stroke, flashcard, sampai
					voice Kokoro 82M yang bisa di-self-host. Tujuannya simpel: biar siapa
					aja bisa pakai, ngulik kodenya, dan ikut nambahin mnemonic atau
					dataset yang masuk akal buat lidah kita.
				</p>
			</div>
			<div className="mt-4 flex flex-wrap gap-2">
				<a
					href={REPO_URL}
					target="_blank"
					rel="noopener noreferrer"
					className="btn press"
				>
					<GithubLogo /> Source
					Code
				</a>
				<a
					href={DONATE_URL}
					target="_blank"
					rel="noopener noreferrer"
					className="btn btn-primary press"
				>
					<HeartIcon className="h-4 w-4" fill="#FFFFFF" strokeWidth={2.5} aria-hidden />
					Support Kojira
        </a>
			</div>
			<p className="t-meta mt-3">
				Tiap donasi kalian ngebantu banget buat gw terus ngembangin Kojira.
			</p>
			<DiscordContact />
		</Section>
	);
}

const DISCORD = "oiia99x";
const DISCORD_URL = "https://discord.com/users/744403432273739776";

function DiscordContact() {
	return (
		<div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t-2 border-line pt-4">
			<span className="flex items-start gap-2 font-semibold text-ink-soft">
				<ChatBubbleOvalLeftIcon
					className="mt-1 h-4 w-4 shrink-0"
					strokeWidth={2.5}
					aria-hidden
				/>
				Mau ngobrol, kasih saran, atau lapor bug? Discord gw:
			</span>
			<a
				href={DISCORD_URL}
				target="_blank"
				rel="noopener noreferrer"
				className="chip press !h-9 gap-2 !px-3 !text-sm"
				aria-label={`Profil Discord ${DISCORD} (tab baru)`}
			>
				<DiscordLogo />
				{DISCORD}
			</a>
		</div>
	);
}

/** Discord's mark (via Simple Icons, CC0), in Discord blurple. */
/** GitHub's mark (via Simple Icons, CC0); heroicons has no brand icons. */
function GithubLogo() {
	return (
		<svg
			viewBox="0 0 24 24"
			className="h-4 w-4 shrink-0"
			fill="currentColor"
			aria-hidden="true"
		>
			<path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
		</svg>
	);
}

function DiscordLogo() {
	return (
		<svg
			viewBox="0 0 24 24"
			className="h-4 w-4 shrink-0"
			fill="#5865F2"
			aria-hidden="true"
		>
			<path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z" />
		</svg>
	);
}

const DAY = 86_400_000;

/** Handwriting accuracy: this week against last week, from the quiz history on this device. */
function HandwritingStats() {
	const history = useHandwritingHistory();
	const [now, setNow] = useState<number | null>(null);
	useEffect(() => setNow(Date.now()), []);
	const attempts = Object.values(history).reduce((n, a) => n + a.length, 0);
	const week = now ? windowAverage(history, now - 7 * DAY, now + 1) : null;
	const prev = now
		? windowAverage(history, now - 14 * DAY, now - 7 * DAY)
		: null;
	const delta =
		week?.avg != null && prev?.avg != null ? week.avg - prev.avg : null;

	return (
		<Section title="Latihan menulis">
			{attempts === 0 ? (
				<p className="font-bold text-ink-soft">
					Belum ada latihan. Coba kuis menulis di tab Kuis.
				</p>
			) : (
				<>
					<p className="flex items-baseline gap-2">
						<span className="text-[2.5rem] font-black leading-none tabular-nums text-brand">
							{week?.avg ?? "–"}
						</span>
						<span className="font-extrabold text-ink">
							skor rata-rata 7 hari terakhir
						</span>
					</p>
					<p className="t-meta mt-2">
						{delta === null
							? `${attempts} kali menulis tercatat.`
							: `${delta >= 0 ? "Naik" : "Turun"} ${Math.abs(delta)} dari minggu sebelumnya · ${attempts} kali menulis tercatat.`}
					</p>
				</>
			)}
			<button
				type="button"
				disabled={attempts === 0}
				onClick={() => handwritingHistory.reset()}
				className="btn press mt-4"
			>
				Reset riwayat menulis
			</button>
		</Section>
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

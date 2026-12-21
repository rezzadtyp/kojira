import { createFileRoute } from "@tanstack/react-router";
import { Github, Heart } from "lucide-react";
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
          <Github className="h-4 w-4" strokeWidth={2.5} aria-hidden /> Source
          Code
        </a>
        <a
          href={DONATE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-primary press"
        >
          <Heart className="h-4 w-4" strokeWidth={2.5} aria-hidden /> Dukung
          Kojira
        </a>
      </div>
      <p className="t-meta mt-3">
        Tiap donasi kalian ngebantu gw banget buat terus ngembangin Kojira.
      </p>
    </Section>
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

# Kojira

Kamus kanji Jepang untuk pelajar Indonesia. Spesifikasi lengkap ada di [PRD.md](./PRD.md).

Dibangun dengan TanStack Start (React), Tailwind CSS v4, paket `kotowaza` untuk peribahasa, dan berkas `public/data/kanji.json` untuk kamus kanji.

## Menjalankan

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # build produksi
npm run preview    # uji build produksi
```

## Data kanji

Kamus kanji ada di satu berkas statis, `public/data/kanji.json` (sekitar 2,9 MB). Peramban mengunduhnya sekali per sesi dan membagikannya ke semua halaman. Kamus ini dibuat dari sumber mentah oleh `scripts/build-data.mjs`:

- `scripts/data-src/kanjidic2.xml.gz`: KANJIDIC2 (EDRDG, CC BY-SA 4.0).
- `scripts/data-src/kanji-data.json`: tingkat JLPT N5–N1 (Jonathan Waller, JLPT Resources).
- `scripts/data-src/kanjivg/`: urutan goresan KanjiVG (CC BY-SA 3.0). Berkas SVG dimuat saat runtime dari repositori KanjiVG (lihat `KANJIVG_BASE` di `src/lib/kanji.ts`).

Folder `scripts/data-src/` tidak masuk repositori (lihat `.gitignore`). Jalankan `node scripts/build-data.mjs` untuk membuat ulang `kanji.json`.

## Peribahasa dan kartu

`kotowaza` (MIT) berisi 70 peribahasa Jepang dengan arti bahasa Indonesia dan Inggris, tingkat JLPT, dan tag. Dipakai di:

- Halaman detail kanji: bagian "Peribahasa" untuk peribahasa yang memuat kanji tersebut.
- Halaman **Kartu**: kartu balik (flip) dengan filter tingkat JLPT dan acak ulang.

## Terjemahan Indonesia

`src/data/curated/id-meanings.json` berisi arti bahasa Indonesia per kanji (`{ "日": ["matahari", "hari"] }`). Saat ini masih kosong. Kanji tanpa terjemahan menampilkan arti bahasa Inggris dengan label yang jelas.

## Lisensi data

- KANJIDIC2: EDRDG, CC BY-SA 4.0.
- `kotowaza`: MIT, oleh Septian Ganendra S. K. (Jepang.org).
- Tingkat JLPT: Jonathan Waller, JLPT Resources.
- KanjiVG (Ulrich Apel): CC BY-SA 3.0.

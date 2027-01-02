<p align="center">
  <img src="public/Red.svg" alt="Logo Kojira" width="140">
</p>

<h1 align="center">Kojira</h1>

<p align="center"><a href="https://kojira.my.id">kojira.my.id</a></p>

Kamus kanji Jepang untuk pelajar Indonesia. Spesifikasi lengkap ada di [PRD.md](./PRD.md).

Dibangun dengan TanStack Start (React), Tailwind CSS v4, paket `kotowaza` untuk peribahasa, dan berkas `public/data/kanji.json` untuk kamus kanji.

## Fitur

- **Kamus kanji JLPT N5–N1**: telusuri per tingkat, atau cari lewat kanji, kana, romaji, arti Indonesia, maupun arti Inggris.
- **Arti bahasa Indonesia** lebih dulu, plus on-yomi, kun-yomi, jumlah goresan, kelas, dan frekuensi.
- **Suara bacaan**: dengarkan tiap cara baca kanji.
- **Animasi urutan goresan** dari KanjiVG, dengan kontrol putar, langkah, dan kecepatan.
- **Komponen dan jembatan keledai**: lihat bagian penyusun kanji, kanji lain yang memakai komponen yang sama, dan mnemonik. Kamu juga bisa menulis mnemonikmu sendiri.
- **Hiragana dan katakana**: tabel huruf, catatan ejaan, huruf yang mirip dan sering tertukar, serta latihan menulis.
- **Kuis menulis**: tulis kanji atau kana dengan tangan, lalu dapat skor bentuk, urutan, dan arah goresan langsung di perangkat. Soal diambil dari riwayat belajarmu, dengan tiga mode: Ingat, Bebas, dan Dipandu.
- **Kuis mengetik**: ketik bacaan atau kata Jepang dengan huruf Latin, otomatis berubah menjadi hiragana atau katakana (`nn` menjadi ん).
- **Kuis pilihan ganda**: kanji atau kotoba acak dari tingkat JLPT pilihanmu. Tebak arti, tulisan, atau cara bacanya. Ada juga soal kana: huruf tunggal (か), gabungan (きゃ), dan kata dua huruf (かり), hiragana maupun katakana.
- **Tes JLPT N5 sampai N1**: 67 soal (N5), 85 soal (N4), 101 soal (N3), 100 soal (N2), dan 96 soal (N1) kosakata, tata bahasa, bacaan, dan menyimak. Pilih Latihan (langsung diperiksa, soal yang salah muncul lagi) atau Simulasi (berbatas waktu, dengan perkiraan nilai).
- **Tes JFT-Basic**: 6 paket, masing-masing 50 soal huruf dan kosakata, percakapan, menyimak, dan membaca. Ada Latihan dan Simulasi (60 menit untuk semua bagian, dengan perkiraan tingkat A1, A2.1, atau A2.2).
- **Kotoba JLPT N5 sampai N1**: cara baca, romaji, dan arti bahasa Indonesia, dengan pencarian dan filter baris kana. Halaman kanji juga menampilkan kosakata yang memakai kanji itu.
- **Kartu hafalan** untuk kanji, kotoba, dan peribahasa, dengan filter tingkat JLPT.
- **Peribahasa Jepang** lengkap dengan furigana dan arti bahasa Indonesia.
- **Tema terang dan gelap**. Progres disimpan di perangkat, tanpa perlu akun.

## Menjalankan

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # build produksi
npm run preview    # uji build produksi
```

## Data kanji

Kamus kanji ada di satu berkas statis, `public/data/kanji.json` (sekitar 2,9 MB). Perangkat mengunduhnya sekali per sesi dan membagikannya ke semua halaman. Kamus ini dibuat dari sumber mentah oleh `scripts/build-data.mjs`:

- `scripts/data-src/kanjidic2.xml.gz`: KANJIDIC2 (EDRDG, CC BY-SA 4.0).
- `scripts/data-src/kanji-data.json`: tingkat JLPT N5–N1 (Jonathan Waller, JLPT Resources).
- `scripts/data-src/kanjivg/`: urutan goresan KanjiVG (CC BY-SA 3.0). Berkas SVG dimuat saat runtime dari repositori KanjiVG (lihat `KANJIVG_BASE` di `src/lib/kanji.ts`).

Folder `scripts/data-src/` tidak masuk repositori (lihat `.gitignore`). Jalankan `node scripts/build-data.mjs` untuk membuat ulang `kanji.json`.

## Data kotoba

Daftar mentah ada di `scripts/kotoba-raw/` (satu berkas per tingkat). Jalankan `bun run data:kotoba` untuk membuat ulang `public/data/kotoba/`. Skrip ini memisahkan kata yang punya beberapa bentuk, menyimpan tiap kata hanya di tingkat termudahnya, dan mencetak entri rusak yang perlu diperbaiki di berkas mentah.

## Peribahasa dan kartu

`kotowaza` (MIT) berisi 70 peribahasa Jepang dengan arti bahasa Indonesia dan Inggris, tingkat JLPT, dan tag. Dipakai di:

- Halaman detail kanji: bagian "Peribahasa" untuk peribahasa yang memuat kanji tersebut.
- Halaman **Kartu**: kartu balik (flip) dengan filter tingkat JLPT dan acak ulang.

## Terjemahan Indonesia

`src/data/curated/id-meanings.json` berisi arti bahasa Indonesia per kanji (`{ "日": ["matahari", "hari"] }`). Saat ini masih kosong. Kanji tanpa terjemahan menampilkan arti bahasa Inggris dengan label yang jelas.

## Lisensi

Kode Kojira memakai lisensi [MIT](./LICENSE). Lisensi ini tidak mencakup data pihak ketiga di bawah, maupun soal, gambar, dan audio tes JLPT di `public/jlpt-*` dan tes JFT di `public/jft` (dari [fachribandang/jft-simulation-test](https://github.com/fachribandang/jft-simulation-test)). Semua itu tetap mengikuti hak cipta dan lisensi sumbernya.

## Lisensi data

- Kotoba JLPT dan artinya: Jepang.org. Lisensinya belum dikonfirmasi.
- KANJIDIC2: EDRDG, CC BY-SA 4.0.
- `kotowaza`: MIT, oleh Septian Ganendra S. K. (Jepang.org).
- Tingkat JLPT: Jonathan Waller, JLPT Resources.
- KanjiVG (Ulrich Apel): CC BY-SA 3.0.

# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Indonesian speakers learning Japanese kanji, in two groups weighted equally:

- Students preparing for the JLPT (N5–N1), studying in short sessions on their phones.
- Casual self-learners (anime, manga, culture fans) who learn kanji without an exam goal.

Both use phones and laptops.

## Product Purpose

Kojira is a kanji dictionary and study aid built for Indonesian speakers. It shows each kanji's meaning in Indonesian first, its on-yomi and kun-yomi readings, stroke count, and an animated stroke order. Kanji are browsable by JLPT level, searchable by kanji, kana, rōmaji, Indonesian or English meaning, and drillable as flashcards. Success is a learner finding a kanji, understanding it, and coming back to study the next one.

## Positioning

Most kanji tools are built for English speakers. Kojira gives Indonesian meanings first (10,384 kanji translated), an Indonesian interface, and Japanese proverbs with Indonesian explanations.

## Operating Context

- Browse: JLPT level tabs (N5, N4, N3, N2, N1, outside JLPT) with a kanji tile grid. This is the home page.
- Kotoba (`/kotoba/<level>`, reached by the Kanji | Kotoba switch above the browse tabs): JLPT N5–N1 vocabulary with reading, romaji and Indonesian meaning, filterable by kana row and searchable within the level. A word is listed once, at its easiest level. Each kanji in a word links to its kanji page, and a kanji page lists the words that use it (Kosakata, easiest first). No audio for kotoba, by choice.
- Search: in the top navigation bar; results open in a dropdown.
- Kanji detail: meaning, readings, stroke-order animation (KanjiVG), JLPT level, grade, frequency, proverbs containing the kanji, prev/next within a level.
- Kana: hiragana and katakana chart (`/kana`, the first chip before N5 in the browse tabs): basic letters, dakuten/handakuten, and yōon (shown for reading only, since they are written as two letters). Each letter has a page (`/kana/<char>`) with romaji, spelling notes (shi, tsu, particle は/へ/を), the other script's letter, stroke-order animation, a writing pad (Dipandu/Ingat/Bebas) and the letters it is easily confused with. A letter counts as "lancar" once its recent written score passes. No audio on the kana pages, by choice; the kana quiz does say each answer.
- Komponen: on the kanji page, the components the kanji is built from (KanjiVG element groups, with curated overrides), each with an Indonesian gloss; selecting one highlights its strokes and lists other kanji that use it. A component page (`/component/<char>`) lists every kanji with that component. Below it, the jembatan keledai (mnemonic): a meaning cue and, where true, a reading cue; unreviewed ones are labelled as drafts. Learners can save their own mnemonic per kanji on the device and reset to the default.
- Kartu: flip flashcards for kanji (translation on the front, kanji on the back), for kotoba (meaning on the front, word and reading on the back) and for proverbs, filterable by JLPT level.
- Kuis: handwriting quiz. Sessions of 5, 10 or 15 kanji drawn from the study history (opened or written kanji), weighted toward low scores and long gaps. The learner sees the meaning (readings and audio on request) and draws the kanji in one of three modes: Ingat (each stroke checked live, hint after 3 misses), Bebas (draw everything, then score) or Dipandu (ghost underlay). Scoring runs on the device against KanjiVG strokes: shape, order, direction and an overall 0–100; a kanji passes at 70. Attempts are kept per kanji in the browser for trends. Hiragana and katakana can be chosen instead of kanji (basic letters, optionally with dakuten): the prompt is the romaji, every letter of the set is in the pool, and the same checker and modes apply.
- Kuis mengetik (/quiz/mengetik): sessions of 10, 20 or 30 kotoba from the chosen JLPT levels. The learner types the reading of a word, or the Japanese word for a meaning, in Latin letters that turn into hiragana (katakana for katakana words) while typing; `nn` gives ん and `-` gives ー. Nothing is recorded.
- Kuis pilihan ganda (/quiz/pilihan-ganda): sessions of 10, 20 or 30 kanji drawn uniformly at random from one or more chosen JLPT levels (N5–N1); study history plays no part and nothing is recorded. Each question has four options: pick the meaning of a kanji, the kanji for a meaning, or the reading of a kanji (or a mix). Wrong options come from the same level and never share a meaning word or reading with the answer, so only one option is right. Keys 1–4 pick; the summary lists every kanji and offers a retry of the wrong ones. Kotoba can be chosen instead of kanji (meaning, word or reading); reading questions use only words written with kanji. Kana can be chosen too, with hiragana, katakana or both in place of the levels: the learner sees a letter or short word and picks its romaji. There are three question types, or an even mix: Tunggal (one letter, dakuten included), Gabungan (yōon such as きゃ) and Kata (real words of two letters such as かり, listed in `src/lib/kana-words.ts`; each wrong option misreads one letter). Wrong options come from the same script and type, favour look-alikes and the same row or column, and never sound like the answer. Answering a kana question says the kana aloud, with the right/wrong chime quieter underneath; the questions are drawn and their recordings loaded on the setup screen, and a kana without one only gets the chime. A speaker button beside the title turns the voice off (remembered on the device); the chime stays.
- Tes JLPT N5–N1 (/quiz/jlpt, others at ?level=n4, n3, n2 or n1): a level row switches between them. N5 has 67 questions from `public/jlpt-n5` (July 2024 test, unofficial answer key); N4 has 85 from `public/jlpt-n4` (December 2021 test); N3 has 101 from `public/jlpt-n3` (July 2024 test, unofficial answer key); N2 has 100 from `public/jlpt-n2` (July 2023 test, one listening question missing from the recording); N1 has 96 from `public/jlpt-n1` (December 2024 test, unofficial answer key). All have audio; N5, N4 and N3 also have images. Latihan: 10, 20 or all questions from the chosen sections; each answer is checked at once and a wrong question comes back until it is right, while the score counts first answers only. Sentence-order questions are built by tapping words and graded by the word at ★. Simulasi: three timed sittings (N5: 20, 40 and 30 minutes; N4: 25, 55 and 35; N3: 30, 70 and 40) or two for N2 and N1 (language and reading together, then listening; N2: 105 and 50, N1: 110 and 55), audio plays once, no going back in listening, no feedback until the end. Its 0–180 score is a proportional estimate against the pass marks (80 total for N5, 90 for N4, 95 for N3, 90 for N2, 100 for N1; 38 language and 19 listening for N5 and N4, 19 each for language, reading and listening for N3, N2 and N1), not the official scaled score. Each level keeps its own session in the browser, so it survives a reload; the simulation clock keeps running.
- Tes JFT-Basic (/quiz/jft, others at ?paket=2 to 6): six unofficial 50-question sets from `public/jft` (15 script and vocabulary, 15 conversation and expression, 10 listening, 10 reading), adapted to the JLPT question shape in `src/lib/jlpt/jft.ts` and run by the same Latihan and Simulasi. Simulasi follows the official rules: one 60-minute clock for all four sections, free movement within a section except listening, no return to an earlier section, audio plays at most twice. The 0–250 score is proportional, not the official scaled score: 200 passes (A2.2), 175 is A2.1, 145 is A1, with no section minimums. Each set keeps its own session.
- Saya: theme, progress reset, data credits.

## Capabilities and Constraints

- Stack: TanStack Start (React), Tailwind CSS v4. Kanji data is a static `public/data/kanji.json` (about 2.9 MB) loaded in the browser. Kotoba is one static file per level in `public/data/kotoba/`, built from `scripts/kotoba-raw/` by `bun run data:kotoba`; meanings in English, Spanish, Portuguese and French are kept in the files but not shown.
- Interface language is Bahasa Indonesia.
- Data licences require visible credits: KANJIDIC2 (CC BY-SA 4.0), KanjiVG (CC BY-SA 3.0), kotowaza (MIT), JLPT lists (Jonathan Waller). Kotoba comes from Jepang.org and is credited; its licence is unconfirmed.
- No accounts; progress is stored in the browser.
- Light and dark mode are both supported today.

## Brand Commitments

- Name: Kojira.
- Logo: the red kaiju head (`public/Red.svg`, `public/Rounded.svg` favicon, `public/loader-1.svg` and `public/loader-2.svg` for the loader). Must stay.
- Red is the main accent colour. Must stay.
- Must not feel plain or corporate.
- Must not use Japanese clichés: cherry blossoms, torii gates, rising-sun rays, fake brush strokes.

## Evidence on Hand

- Kanji data, Indonesian meanings (`src/data/curated/id-meanings.json`), 70 proverbs with Indonesian meanings.
- No testimonials, user counts, or press. Do not invent any.

## Product Principles

1. Indonesian first: meaning in Indonesian before anything else.
2. Fast to the kanji: browsing and search reach a kanji in one or two taps.
3. Study, not just lookup: every kanji leads to the next one or into a flashcard.
4. Honest data: label English fallbacks and credit every source.

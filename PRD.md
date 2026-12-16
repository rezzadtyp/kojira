# PRD: Kojira — Japanese Kanji Learning App

**Version:** 0.2 (draft)
**Date:** 2026-12-16
**Primary audience:** Indonesian speakers learning Japanese (kanji)
**Scope of this PRD:** Phase 1, the **Kanji Dict** feature (with JLPT level browsing and audio), plus the app shell and visual theme it lives in.

**Changelog**
- 0.2: Browse kanji by JLPT level (N5–N1). Speech audio for kanji readings and example words. Corrected JLPT data note (§6.4).
- 0.1: First draft.

---

## 1. Overview

Kojira is a mobile-first web app for learning Japanese kanji. Most Indonesian learners meet kanji through textbooks and apps built for English speakers. Meanings, readings and stroke-order guidance are often in English, stroke order is usually shown only as static images, and pronunciation is rarely given for individual kanji.

Kojira is built for Indonesian speakers. Its UI is in Bahasa Indonesia, and kanji meanings are given in Indonesian first. Phase 1 delivers a kanji dictionary: a fast lookup that shows translation, onyomi and kunyomi, stroke count, an animated stroke-order guide, and spoken audio. Kanji can also be browsed by JLPT level, so learners can study in the order the exam expects.

## 2. Problem Statement

- Indonesian learners have to translate kanji meanings from English before they can use them.
- Dictionaries list onyomi and kunyomi without explaining when each is used, so beginners get confused.
- Stroke order is hard to learn from a still image. Learners need to see the pen movement and the order of strokes.
- Learners do not know how to pronounce a word they have only read, and a kanji alone gives no sound.
- Study material is rarely grouped by JLPT level, so learners have to find the kanji for their level themselves.
- Existing free dictionaries are dense, desktop-oriented, and not written for beginners.

## 3. Goals and Non-Goals

### Goals (Phase 1)
1. A learner can find any common kanji in under 3 seconds, by typing the kanji itself, a reading, or an Indonesian or English meaning.
2. Every kanji page shows Indonesian meaning, onyomi, kunyomi, stroke count, an animated stroke-order guide, and audio for its readings and example words.
3. Learners can browse the kanji for each JLPT level (N5 to N1) and see how many kanji each level has.
4. Learners can practise the stroke order by watching and replaying the animation at their own pace.
5. The app looks and feels friendly and playful, in line with the visual theme in §7.

### Non-Goals (Phase 1)
- Spaced repetition, quizzes, streaks, XP or lessons. These are planned for Phase 2 (§15).
- Accounts or cloud sync. Phase 1 works without sign-in.
- Handwriting recognition or drawing-based stroke checking. Phase 1 only plays back stroke order.
- Recorded native-speaker audio. Phase 1 uses the device's built-in Japanese speech (§6.5). Recorded audio is a later upgrade.
- Full sentence or grammar content.
- Native apps. Phase 1 is a responsive web app that can be installed to the home screen.

## 4. Target Users

| Persona | Description | Needs |
|---|---|---|
| **Pemula (beginner)** | Studying hiragana/katakana, just starting kanji | Simple meanings in Indonesian, clear readings, sound, stroke guide |
| **Pelajar JLPT** | Preparing for JLPT N5–N1 | Browse by level, reading and pronunciation, stroke count |
| **Mahasiswa / pekerja** | Uses kanji for a job, school, or interest in Japan | Fast lookup while reading real text, hear the word |

## 5. Success Metrics

| Metric | Target (3 months after launch) |
|---|---|
| Median time from opening the app to viewing a kanji detail page | < 10 seconds |
| Share of searches that return a result | ≥ 90% for the Jōyō set (2,136 kanji) |
| Stroke animation played per detail-page view | ≥ 40% of views |
| Audio played per detail-page view | ≥ 25% of views |
| Share of users who open a JLPT level page | ≥ 30% of weekly users |
| Week-1 return rate | ≥ 25% |
| Lighthouse mobile performance score | ≥ 90 |

## 6. Feature: Kanji Dict

### 6.1 User Stories

- As a beginner, I want to search a kanji by typing its Indonesian meaning, so I can find a character I have seen but can't read.
- As a learner, I want to paste a kanji I found in a text, so I can see its readings and meaning.
- As a learner, I want to type a reading in hiragana, katakana or rōmaji, so I can find kanji I know how to say.
- As a beginner, I want to see onyomi and kunyomi with a short explanation, so I know which reading to use.
- As a learner, I want to see how many strokes a kanji has, so I can judge how hard it is to write.
- As a learner, I want to watch the stroke order animated, so I can copy the pen movement.
- As a learner, I want to replay and slow down the animation, so I can follow individual strokes.
- As a JLPT learner, I want to browse the kanji for my level (N5, N4, N3, N2 or N1), so I study the right set.
- As a JLPT learner, I want to see how many kanji are in each level and how many I have looked at, so I know how far I have to go.
- As a beginner, I want to hear how a kanji is read, so I can say it correctly.
- As a learner, I want to hear an example word read aloud, so I learn its pronunciation and accent in context.
- As a learner, I want to filter the dictionary by school grade or stroke count, so I can study in a set order.

### 6.2 Functional Requirements

#### A. Search
| ID | Requirement | Priority |
|---|---|---|
| S-1 | A single search box accepts kanji, hiragana, katakana, rōmaji, Indonesian and English. | Must |
| S-2 | Input is detected automatically: kanji, kana, Latin letters (rōmaji readings or English words). | Must |
| S-3 | Rōmaji is converted to hiragana before reading search, so `kanji`, `kan-ji` and `かんじ` all match. | Must |
| S-4 | Meaning search matches Indonesian meanings first, then English. Results are ranked: exact match, then prefix, then contains. | Must |
| S-5 | Searching a multi-character string returns each kanji in it as a result list (for example, pasting `日本語`). | Must |
| S-6 | Results show the kanji (large), the main Indonesian meaning, the main reading, and the JLPT level. Results load within 300 ms for local queries. | Must |
| S-7 | Search works offline after the first load (dictionary data is cached locally). | Should |
| S-8 | Recent searches are kept on the device (last 20). | Could |

#### B. Browse by JLPT Level
| ID | Requirement | Priority |
|---|---|---|
| L-1 | The **Jelajah** tab opens with five level tabs: **N5, N4, N3, N2, N1**, plus **Di luar JLPT** for kanji not in any level. | Must |
| L-2 | Each level tab shows the kanji for that level as a grid, in the order defined by the curated level list (easiest to hardest within the level). | Must |
| L-3 | Each level tab shows the total number of kanji in the level, and how many of them the learner has viewed on this device. | Should |
| L-4 | Each level has its own URL (for example `/jelajah/n5`), so a level can be shared and bookmarked. | Must |
| L-5 | Tapping a kanji in a level grid opens its detail page. Previous and next buttons move through that level's list (D-9). | Must |
| L-6 | The level colour (§7.2) is shown on each tile and on the JLPT badge of the detail page. | Should |
| L-7 | A "Dengar semua" (listen to all) button plays the main reading of each kanji in the level in order. It can be paused or stopped at any time. | Could |

#### C. Filters and Browse
| ID | Requirement | Priority |
|---|---|---|
| F-1 | Filter by school grade (Kyōiku grades 1–6, Jōyō secondary, other). | Should |
| F-2 | Filter by stroke count (range slider 1–30). | Should |
| F-3 | Radical (bushu) browse: choose a radical and see kanji that contain it. | Could |

#### D. Kanji Detail Page
Each kanji has its own page at a stable URL (for example `/kanji/日`), so pages can be shared and bookmarked.

| ID | Requirement | Priority |
|---|---|---|
| D-1 | **Kanji character** at large size, with a font fallback to a Japanese font (Noto Sans JP) so every kanji renders. | Must |
| D-2 | **Arti (translation):** Indonesian meaning as the headline, with English meanings in smaller text. If there is no Indonesian meaning, show English and label it as such. | Must |
| D-3 | **Onyomi:** list of on'yomi readings in katakana, with a short Indonesian note on the origin (Chinese-derived reading, used in compound words). Each reading has a play button (AU-2). | Must |
| D-4 | **Kunyomi:** list of kun'yomi readings in hiragana, with a short note (native Japanese reading, often used alone or with okurigana). Okurigana shown with a separator, such as `た.べる`. Each reading has a play button (AU-2). | Must |
| D-5 | **Jumlah goresan (stroke count):** number of strokes, with a note on stroke-count based grouping when the kanji is a radical. | Must |
| D-6 | **Stroke-order animation** (see §6.3). | Must |
| D-7 | **Contoh kata (example words):** 3–5 common words that use the kanji, each with kana reading, Indonesian meaning and a play button (AU-3). | Should |
| D-8 | **Metadata:** JLPT level (with a link to that level's page), school grade, radical, frequency rank, SKIP code. | Should |
| D-9 | **Previous / next** navigation within the current search, level or filter. | Should |
| D-10 | **Share** button (copies the detail page URL). | Could |
| D-11 | **Audio button** for the kanji's main reading, placed beside the character (AU-1). | Must |

#### E. Stroke-Order Animation
| ID | Requirement | Priority |
|---|---|---|
| A-1 | The character is drawn stroke by stroke. Each stroke animates from start point to end point, in the official stroke order. | Must |
| A-2 | Controls: **Play / Pause**, **Replay**, **Step back / forward** one stroke, and a **speed** setting (0.5×, 1×, 2×). | Must |
| A-3 | Stroke numbers and start-point markers can be toggled on and off. | Must |
| A-4 | Each stroke is shown in a different colour, with the current stroke highlighted. The colour scheme follows the theme (§7). | Should |
| A-5 | Animation pauses when the page is hidden, and respects `prefers-reduced-motion` (it jumps to the finished state, and the user can still step through strokes). | Must |
| A-6 | When no stroke data exists for a kanji, show the static character with a note, and do not show an empty animation area. | Must |
| A-7 | The animation runs at 60 fps on a mid-range Android phone (for example, a device with 4 GB RAM). | Must |

**Implementation note:** stroke data comes from KanjiVG (one SVG file per kanji, one `path` per stroke, in stroke order). Each path is drawn with a CSS `stroke-dasharray` / `stroke-dashoffset` animation. This needs no canvas or video and keeps each kanji to a small file.

#### F. Audio (Speech)
Audio is spoken Japanese, generated by the device's built-in speech engine (Web Speech API, `ja-JP` voice). No audio files are stored in Phase 1.

| ID | Requirement | Priority |
|---|---|---|
| AU-1 | The kanji detail page has a **🔊 button** beside the character. It speaks the kanji's **main reading** (`primary_reading`, curated per kanji), because a single kanji has no one spoken form. | Must |
| AU-2 | Each **onyomi and kunyomi reading** has its own play button. It speaks the kana with the okurigana marker removed (`た.べる` is spoken as `たべる`). | Must |
| AU-3 | Each **example word** has a play button. It speaks the word's **kana reading**, not its kanji, because the speech engine can misread kanji. | Must |
| AU-4 | If the device has no `ja-JP` voice, the play buttons are shown disabled with the text "Suara Jepang tidak tersedia di perangkat ini". The rest of the page still works. | Must |
| AU-5 | A **slow** toggle (about 0.7× speed) is available next to the play buttons. The choice is remembered on the device. | Should |
| AU-6 | Only one clip plays at a time. Starting a new one stops the current one. Audio stops when the user leaves the page. | Must |
| AU-7 | An **autoplay** setting, off by default, plays the main reading when a detail page opens. | Could |
| AU-8 | Audio works offline wherever the device's Japanese voice is installed locally. | Should |
| AU-9 | Recorded native-speaker clips can replace TTS for a kanji or word when the `audio_clip` field is filled. The app prefers the recorded clip when one exists. | Could (Phase 2) |

**Implementation note:** Web Speech API (`speechSynthesis`), with `utterance.lang = "ja-JP"`. Voices differ by device and browser, and some desktop systems have none installed. Test on iOS Safari, Android Chrome and desktop Chrome in M2.

### 6.3 Level Data and Source

JLPT levels are used in three places: the level browse (§6.2 B), the search result badge (S-6) and the detail page (D-8).

**Important data note.** The `jlpt` field in KANJIDIC2 uses the **old four-level JLPT scale (1–4, pre-2010)**, not the current five levels (N5–N1). The levels do not map one-to-one. The app therefore cannot take N5–N1 directly from KANJIDIC2.

Decision for Phase 1: use a **curated level list** stored in the repository. It maps each kanji to exactly one of N5, N4, N3, N2, N1, or to none ("Di luar JLPT"). The list is built in M0 from the best available public source for the current JLPT kanji lists, and the source and its date are recorded with the file. The level counts are not stated in this PRD. They are measured in M0 and checked by a content reviewer. Open question §14.1 covers this.

### 6.4 Data Requirements

Each kanji record contains:

```
kanji             : string   (single character, e.g. "日")
meanings_id       : string[] (Indonesian; curated, see §9)
meanings_en       : string[] (from KANJIDIC2)
on_readings       : string[] (katakana, e.g. "ニチ", "ジツ")
kun_readings      : string[] (hiragana with okurigana marker, e.g. "ひ", "か.げる")
primary_reading   : string   (kana spoken by AU-1, curated, e.g. "にち")
stroke_count      : number
jlpt_level        : "N5" | "N4" | "N3" | "N2" | "N1" | null   (from curated level list, §6.3)
jlpt_order        : number | null   (position inside its level, for L-2 and D-9)
kanjidic_jlpt     : 1..4 | null     (raw KANJIDIC2 value, kept for reference only)
grade             : 1..10 | null    (10 = Jōyō secondary)
frequency_rank    : number | null
radicals          : string[]
skip_code         : string | null
example_words     : { word, kana, meaning_id, audio_clip? }[]   (curated, 3–5 per kanji)
audio_clip        : url | null      (Phase 2, AU-9)
stroke_svg        : path to KanjiVG SVG | null
```

**Sources**
- **KANJIDIC2** (EDRDG): readings, meanings in English, stroke count, grade, frequency, radicals, SKIP code. Also the old-scale JLPT value (kept as `kanjidic_jlpt`). Licensed CC BY-SA 4.0.
- **Curated JLPT level list:** the current N5–N1 mapping, stored in the repository with its source and date (§6.3).
- **KanjiVG**: stroke-order SVG paths. Licensed CC BY-SA 3.0.
- **Indonesian meanings, example words and `primary_reading`:** curated by the team (see §9).

The dictionary is built into a static JSON bundle at build time. It contains about 13,000 kanji and must stay under 3 MB compressed, with stroke SVGs loaded on demand per kanji. Audio is generated on the device, so no audio data is stored in the bundle.

## 7. UI / UX and Visual Theme

### 7.1 Design Direction

The look combines two references:

- **Cekola** (`~/Works/cekola`): a confident, flat, editorial system. It uses bold uppercase condensed display type (Archivo, wide weight range), warm **paper** neutrals, large rounded panels, and four bright brand colours used as blocks.
- **Duolingo**: a playful, friendly feel. Big rounded buttons with a solid "pressed" edge, bright colours, clear and encouraging feedback, and generous spacing for children and adults alike.

Kojira takes the structure and palette from Cekola, and the playful, tactile feel from Duolingo. It does not copy Duolingo's mascot, logos or exact artwork.

### 7.2 Colour Tokens

Taken from the Cekola palette, with kanji-specific roles added.

| Token | Hex | Use |
|---|---|---|
| `tomato` | `#e2583e` | Primary action, Onyomi accent, N2 |
| `leaf` | `#4e9a51` | Success, Kunyomi accent, N5 |
| `cobalt` | `#2f6ae3` | Links, stroke highlight, focus ring, N4 |
| `sun` | `#f6d454` | Stroke-count badge, highlights, selection, N3 |
| `blush` | `#f5d5de` | Soft panels, N1 and "Di luar JLPT" tiles |
| `coal` | `#121212` | Text on sun/blush, dark slabs |
| `paper` | `#ececec` (dark: `#232322`) | Page background |
| `surface` | `#ffffff` (dark: `#353532`) | Cards, inputs |

**Level colours.** N5 is `leaf`, N4 is `cobalt`, N3 is `sun`, N2 is `tomato`, N1 is `blush` with `coal` text. Each colour is always paired with the level label (for example "N3"), so colour is never the only signal. The audio play buttons use `cobalt`.

Light and dark themes are both required. Dark mode follows the system setting by default and can be changed by the user (System → Light → Dark), as in Cekola.

### 7.3 Typography

- **Display / headings:** Archivo, uppercase, weight 800–850, condensed width (for example, `KANJI`, `ARTI`, `BACAAN ON`, `N5`).
- **Body (Indonesian and English):** Archivo, weight 400–600.
- **Kanji glyphs:** Noto Sans JP, used for all kanji and kana display text, with `font-feature-settings` for proportional kana.
- **Minimum body size:** 16 px. Inputs use 16 px or more to stop iOS zoom.

### 7.4 Components

| Component | Style reference |
|---|---|
| **Primary button** | Duolingo-style: solid colour with a darker bottom "edge" (4 px) that compresses on press. |
| **Cards** | Cekola: rounded 18 px, light shadow, lift of 3 px on hover (desktop only). |
| **Panels** | Cekola: 24 px radius, `panel` background. |
| **Level tabs** | Horizontal pill tabs (N5 to N1, then "Di luar JLPT"), scrollable on mobile. Each tab shows its level colour and count. |
| **Reading chips** | Rounded pills; onyomi in `tomato`, kunyomi in `leaf`. Each chip has a small 🔊 play button inside it. |
| **Stroke-count badge** | Sun-yellow circle with coal numeral. |
| **Kanji tile** (grid/results) | Large glyph on a `surface` card, with JLPT colour dot and label. |
| **Animation controls** | Round icon buttons (play, pause, replay, step, speed) with `cobalt` focus ring. |
| **Audio button** | Round `cobalt` button with a speaker icon. Shows a short pulse while playing. Disabled state explains why in text (AU-4). |

### 7.5 Motion

- Use the easing from Cekola (`cubic-bezier(0.16, 1, 0.3, 1)`) for page and card transitions (about 500 ms).
- Use Duolingo-style small celebration feedback (for example, a brief bounce when a stroke finishes) only in Phase 2 quizzes, not in the dictionary.
- The audio pulse is a small scale change and turns off under `prefers-reduced-motion`.
- All motion respects `prefers-reduced-motion`.

### 7.6 Layout

- **Mobile-first.** Single column, bottom navigation with three tabs: **Cari** (search), **Jelajah** (browse by level), **Saya** (settings and recent).
- **Desktop (≥ 1024 px):** two-column layout. Results or level grid on the left, detail panel on the right.
- **Kanji detail:** stroke-order animation with the 🔊 button beside the character at the top, followed by Arti, Onyomi, Kunyomi (each reading with its play button), stroke count, then example words (each with a play button).
- Touch targets are at least 44 × 44 px.

### 7.7 Language

- All UI text is in **Bahasa Indonesia**. English is used only for technical terms that have no common Indonesian equivalent.
- Copy is short and friendly, in the same tone as Cekola's Indonesian copy ("Tema: ikuti sistem", "Tema: gelap").

## 8. Non-Functional Requirements

| Area | Requirement |
|---|---|
| **Performance** | First contentful paint < 1.5 s on 4G. Detail page usable within 2 s. Audio starts within 300 ms of a tap. |
| **Accessibility** | WCAG 2.1 AA contrast in both themes. Full keyboard use on desktop. Screen readers announce the kanji, its meaning and readings. Play buttons have text labels (for example, "Putar bacaan on: ニチ"). Animation can be paused and stepped. |
| **Browser support** | Last two versions of Chrome, Safari (iOS 16+), Firefox, Edge. Audio depends on the Web Speech API; see AU-4. |
| **Responsive** | 360 px to 1920 px wide. |
| **Offline** | Dictionary, level lists and stroke data cached through a service worker after first visit. |
| **Privacy** | No accounts in Phase 1. Recent searches, level progress and audio settings stored only on the device. No third-party tracking; analytics limited to anonymous, aggregate usage events. |
| **Localisation** | UI strings in an `id` locale file, so an English UI can be added later. |

## 9. Content and Licensing

- **KANJIDIC2** and **KanjiVG** are both under Creative Commons Share-Alike licences. The app must show attribution on an About page, and any derived dataset must keep the same licence.
- Indonesian meanings, example words and `primary_reading` are not in either source. They need a curated process: a team writes them, a second reviewer checks them, and each entry carries an `updated_at` date.
- The JLPT level list needs its own source note and date (§6.3).
- The Jōyō set (2,136 kanji) gets full Indonesian coverage first. The rest of the set gets English meanings with Indonesian added over time.
- Audio generated by the device's speech engine is used under the platform's terms. Recorded clips (AU-9) must come from a licence that allows the app to use them, and the licence is stored with each clip.

## 10. Technical Approach (Proposal)

This is a suggestion, to be confirmed with the team.

- **Stack:** reuse the stack from `~/Works/cekola`: TanStack Start (React 19, file routes), Tailwind CSS v4, lucide icons, so the theme tokens in `src/styles.css` can be copied directly.
- **Data:** a build script converts KANJIDIC2 and KanjiVG into a JSON bundle plus per-kanji SVG files. The curated Indonesian content and the JLPT level list live in separate JSON files under version control.
- **Search:** client-side index (for example, a prebuilt trie for kanji and readings, plus a token index for meanings). No backend is needed for Phase 1.
- **Level pages:** generated from the curated level list, one static route per level.
- **Audio:** a small `speak(text)` helper around `speechSynthesis` with `ja-JP`. It handles the single-playing rule (AU-6), the slow toggle (AU-5), and the voice check (AU-4). Recorded clips (AU-9) would plug into the same helper.
- **Hosting:** static hosting with a service worker for offline use.
- **Stroke animation:** inline SVG per kanji, with CSS keyframes on `stroke-dashoffset`. A small controller handles play, pause, step and speed.

## 11. Analytics (Anonymous)

| Event | When |
|---|---|
| `search` | Query submitted (no query text sent; only result count and input type). |
| `level_view` | A JLPT level page opened (level only). |
| `view_kanji` | Detail page viewed (kanji, JLPT level). |
| `animation_play` | Stroke animation played (kanji, speed). |
| `audio_play` | Audio played (type: kanji / reading / word; slow or normal). Text of words is not sent. |
| `audio_unavailable` | A play button was tapped on a device with no Japanese voice. |
| `filter_apply` | Filter changed (type only). |

## 12. Milestones

| Phase | Scope | Exit criteria |
|---|---|---|
| **M0: Data** | Build pipeline: KANJIDIC2 + KanjiVG → JSON + SVG. Curated JLPT level list (source recorded). Jōyō data validated. | All 2,136 Jōyō kanji have readings, meanings and a stroke SVG. Every kanji in the level list has a level or "none". Level counts reviewed. |
| **M1: Search** | Search box, rōmaji and kana input, meaning search, result list. | S-1 to S-6 pass automated tests. |
| **M2: Detail, Animation & Audio** | Detail page (D-1 to D-6, D-11), stroke animation (A-1 to A-6), audio (AU-1 to AU-4, AU-6). | Manual test on iOS Safari, Android Chrome and desktop Chrome; reduced-motion checked; no-voice fallback checked. |
| **M3: Theme & Polish** | Cekola-based theme, dark mode, bottom nav, Duolingo-style buttons, offline cache. | Lighthouse ≥ 90 mobile; accessibility audit passed. |
| **M4: JLPT Browse & Content** | Level tabs and pages (L-1 to L-6), filters (F-1, F-2), example words (D-7), slow toggle (AU-5), Indonesian content for Jōyō. | Each level page loads from its own URL; content review complete for Jōyō. |
| **Beta** | Invite-only test with 30 Indonesian learners. | Success metrics in §5 measured for two weeks. |

## 13. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Curated Indonesian meanings take longer than planned. | Launch delayed or lots of English-only pages. | Launch with English fallback labelled clearly; publish Jōyō first. |
| The current JLPT kanji lists are hard to source or license. | Level browse is wrong or cannot launch. | Record the source and date; have a reviewer check the list; ask the team for a source early (§14.1). |
| KanjiVG stroke data missing or wrong for some kanji. | Wrong or empty animation. | Show a static glyph (A-6); report errors through an in-app feedback link. |
| Device speech sounds wrong or no Japanese voice is installed. | Learners hear the wrong reading or no sound at all. | Speak kana, not kanji (AU-3); show the no-voice message (AU-4); plan recorded clips (AU-9). |
| A kanji's main reading (`primary_reading`) is not the most useful one. | Learners learn the wrong default sound. | Curate it per kanji with a teacher's review; show all readings with play buttons. |
| Onyomi/kunyomi explanations are oversimplified. | Learners get wrong ideas about readings. | Review notes with a Japanese-language teacher before beta. |
| Animation too slow on low-end Android. | Poor experience for many users. | Use CSS transforms only; test on a low-end device in M2. |
| Licence (CC BY-SA) requirements missed. | Legal issue. | Attribution page and share-alike check in the build script. |

## 14. Open Questions

1. **JLPT kanji lists:** which public source for the current N5–N1 kanji lists should the team use, and is it licensed for the app? Who checks the list?
2. **Indonesian meanings:** who writes and reviews them, and at what budget? Is there an existing Indonesian kanji dataset we can license?
3. **Audio source:** is device speech (TTS) enough for Phase 1, or should we budget for native-speaker recordings from the start?
4. **Brand name:** "Kojira" is a working name. Is it final?
5. **Platform:** web-only in Phase 1, or should we plan a wrapped mobile app early?
6. **Reading explanations:** should onyomi and kunyomi notes be written in Indonesian only, or also include Japanese terms (音読み / 訓読み)?
7. **Stroke order variants:** KanjiVG follows the standard Japanese order. Should we show Chinese or variant forms for traditional characters?
8. **Phase 2 priority:** which comes first after Kanji Dict: spaced-repetition review, quizzes, or stroke-drawing practice?

## 15. Phase 2 Preview (Out of Scope Here)

- Spaced-repetition review (SRS) for saved kanji.
- Quizzes: reading, meaning, and stroke-order drawing with feedback.
- Recorded native-speaker audio for kanji and words (AU-9).
- Lessons grouped by JLPT level, with streaks and encouraging feedback (the Duolingo-inspired part of the theme).
- Accounts and sync across devices.

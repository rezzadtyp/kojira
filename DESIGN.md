# Design

Kojira's look is **Playful Red**: a chunky, game-like learning app in red. It was chosen on 2026-12-17 over Kaiju Title Card, Practice Sheet, Transit Diagram, Split-Flap Board and the category standard. Tokens live in `src/styles.css`.

## Principles

- **Red is the brand, not decoration.** Bright red (`brand`) marks the logo, wordmark and large numbers. Deep red (`brand-strong`) fills the one main thing on a screen: the current level card, the selected chip, the primary button, the back of a flashcard.
- **Everything you can press has a thick bottom edge** that collapses when pressed (`.tile`/`.btn`/`.chip` with `.press`). No offset drop shadows.
- **Level colours mark JLPT levels only**, always with the level's label.
- **Four type sizes.** Don't add in-between sizes.

## Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| `brand` | #ff4b4b | same | Logo, wordmark, big numbers, focus ring |
| `brand-strong` | #d93030 | same | Fills behind white text (4.8:1) |
| `brand-edge` | #a81f1f | same | Bottom edge of red fills |
| `brand-soft` / `brand-line` / `brand-text` | #ffeded / #ffc9c9 / #c62828 | #3a1f24 / #7a2e33 / #ff8a8a | Viewed tiles, active nav item, links |
| `gold` / `gold-edge` | #ffc800 / #e0a800 | same | Progress bars |
| `n5`…`n1` | #58cc02, #1cb0f6, #ffc800, #ff9600, #ce82ff | same | JLPT badges, text #1f1f1f on top |
| `bg` / `surface` | #ffffff | #131f24 | Page and tiles |
| `sunken` | #f4f4f4 | #1d2b32 | Inputs, reading chips, quiet panels |
| `line` | #e5e5e5 | #37464f | Borders and bottom edges |
| `ink` / `ink-soft` | #3c3c3c / #6f6f6f | #f1f7fb / #a3b3bb | Text / secondary text (≥4.5:1) |

## Type

- UI: **Nunito** (variable, self-hosted via `@fontsource-variable/nunito`), weights 600–900.
- Kanji and kana: **LINE Seed JP** 400/700/800, from Google Fonts. Chosen on 2026-12-21 to replace M PLUS Rounded 1c, whose kanji mixed with fallback glyphs in the browse grid.
- Scale: `.t-title` 28px (34px from 768px) / 900, `.t-section` 20px / 800, body 16px / 600–800, `.t-meta` 13px / 700 in `ink-soft`.
- Buttons, nav labels: uppercase, 800, 0.04em tracking. Headings stay sentence case.
- Kanji display sizes are separate from the text scale: 40px in tiles, 88px in the detail hero, 112px on a flashcard.

## Components

- `.tile`: surface, 2px `line` border, 4px bottom edge, 16px radius. Grids reflow in whole fixed-height tiles (`h-28`).
- `.btn`, `.btn-primary`, `.btn-icon`: 44px high, 14px radius.
- `.chip` (+ `.is-on` or `aria-pressed="true"`): 40px choice pill; selected = `brand-strong` fill; `aria-disabled="true"` = 45% opacity.
- `.badge`: 24px level or info pill.
- `.progress > i`: gold bar in a translucent track of the current text colour.
- Navigation: top bar (logo, search, tabs on desktop, theme toggle); phones get a four-tab bottom bar (Kanji, Kartu, Kuis, Saya). Active item = `brand-soft` fill + `brand-line` border + `brand-text`.

## Motion

- Presses: 90ms ease-out edge collapse.
- Handwriting quiz: a wrong stroke shakes the pad (320ms, off with reduced motion) and fades out in red (700ms). Stroke verdicts use green / amber / purple / red, always with a text label.
- JLPT test: feedback slides up 16px in the action bar (220ms), placed words pop in (160ms), a wrong choice reuses the pad shake. All off with reduced motion.
- The one authored moment is the flashcard flip: 450ms, slight overshoot (`cubic-bezier(0.34, 1.4, 0.64, 1)`).
- Loader: `loader-1.svg` and `loader-2.svg` crossfade every 1.2s.
- `prefers-reduced-motion` turns off press transitions, progress easing, the flip and the loader animation.

## Don't

- Hard offset shadows, outlines in pure black, lime highlights (the old neo-brutalist look).
- Japanese clichés: cherry blossoms, torii, rising-sun rays, fake brush strokes.
- Duolingo's mascot, exact shapes, or streak/XP mechanics.
- Emoji as icons; use lucide icons at stroke width 2.5–3.

// Builds the static kanji dataset used by the app.
//
// Inputs (download once into scripts/data-src/, see scripts/README below):
//   kanjidic2.xml.gz  - EDRDG KANJIDIC2 (CC BY-SA 4.0)
//   kanji-data.json   - davidluzgouveia/kanji-data (MIT), provides the N5-N1 JLPT level
//   kanjivg/kanji/*.svg - KanjiVG stroke order (CC BY-SA 3.0), only used to flag which kanji have strokes
//
// Outputs:
//   public/data/kanji.json   - compact record per kanji
//
// Usage: node scripts/build-data.mjs

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'scripts', 'data-src')
const outJson = join(root, 'public', 'data', 'kanji.json')

// ---------- helpers ----------

const decodeEntities = (s) =>
	s
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, "'")
		.replace(/&amp;/g, '&')

const first = (block, re) => {
	const m = block.match(re)
	return m ? decodeEntities(m[1]) : null
}

const all = (block, re) => [...block.matchAll(re)].map((m) => decodeEntities(m[1]))

// Katakana -> hiragana (U+30A1..U+30F6 map to U+3041..U+3096).
const toHiragana = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

// Remove KANJIDIC2 hyphen markers ("ひと-" prefix/suffix) and "!" markers for speech.
const cleanReading = (r) => r.replace(/^[!-]+|[-]+$/g, '').replace(/[!]/g, '')

// The reading spoken for AU-1 (primary reading). Auto-picked; curation can overwrite it.
// Prefer the first on-yomi (no dot/hyphen), else the first kun-yomi stem.
const pickPrimaryReading = (on, kun) => {
	const pureOn = on.find((r) => !/[-.]/.test(r))
	if (pureOn) return toHiragana(cleanReading(pureOn))
	const kunStem = kun.map((r) => cleanReading(r).split('.')[0]).find(Boolean)
	if (kunStem) return cleanReading(kunStem)
	return null
}

// ---------- KANJIDIC2 ----------

const dicXml = gunzipSync(readFileSync(join(src, 'kanjidic2.xml.gz'))).toString('utf8')
const chars = dicXml.split('<character>').slice(1).map((b) => b.split('</character>')[0])

const records = new Map()
for (const block of chars) {
	const literal = first(block, /<literal>([^<]+)<\/literal>/)
	if (!literal) continue

	const cp = first(block, /<cp_value cp_type="ucs">([0-9a-fA-F]+)<\/cp_value>/)
	const strokes = Number(first(block, /<stroke_count>(\d+)<\/stroke_count>/))
	const grade = first(block, /<grade>(\d+)<\/grade>/)
	const freq = first(block, /<freq>(\d+)<\/freq>/)
	const radical = first(block, /<rad_value rad_type="classical">(\d+)<\/rad_value>/)
	const skip = first(block, /<dic_ref dr_type="skip">([^<]+)<\/dic_ref>/)

	const readingsOn = []
	const readingsKun = []
	const meaningsEn = []
	for (const rm of block.matchAll(/<rmgroup>([\s\S]*?)<\/rmgroup>/g)) {
		const g = rm[1]
		readingsOn.push(...all(g, /<reading r_type="ja_on">([^<]+)<\/reading>/g))
		readingsKun.push(...all(g, /<reading r_type="ja_kun">([^<]+)<\/reading>/g))
		// English meanings have no m_lang attribute.
		meaningsEn.push(...all(g, /<meaning>([^<]+)<\/meaning>/g))
	}

	records.set(literal, {
		c: literal,
		cp: cp ? cp.toLowerCase().padStart(5, '0') : null,
		s: Number.isFinite(strokes) ? strokes : null,
		g: grade ? Number(grade) : null,
		f: freq ? Number(freq) : null,
		rad: radical ? Number(radical) : null,
		skip: skip ?? null,
		on: readingsOn.map((r) => toHiragana(cleanReading(r))), // hiragana, for search
		onK: readingsOn.map(cleanReading), // display form (katakana as in source)
		kun: readingsKun.map((r) => r.replace(/^-|-$/g, '')), // display form, okurigana dot kept, affix hyphen removed
		en: meaningsEn,
		pr: pickPrimaryReading(readingsOn, readingsKun),
		id: null, // Indonesian meanings: curated, see src/data/curated/id-meanings.json
		jl: null, // JLPT level 1..5 (5 = N5), filled below
		jo: null, // position inside its level
		svg: false,
	})
}

// ---------- JLPT (N5-N1) ----------

const kd = JSON.parse(readFileSync(join(src, 'kanji-data.json'), 'utf8'))
for (const [ch, v] of Object.entries(kd)) {
	const rec = records.get(ch)
	if (!rec) continue
	if (typeof v.jlpt_new === 'number') rec.jl = v.jlpt_new
}

// Position inside each level: fewer strokes first, then school grade, then frequency.
const byLevel = new Map()
for (const r of records.values()) {
	if (!r.jl) continue
	if (!byLevel.has(r.jl)) byLevel.set(r.jl, [])
	byLevel.get(r.jl).push(r)
}
for (const list of byLevel.values()) {
	list.sort((a, b) => (a.s ?? 99) - (b.s ?? 99) || (a.g ?? 99) - (b.g ?? 99) || (a.f ?? 1e9) - (b.f ?? 1e9))
	list.forEach((r, i) => {
		r.jo = i + 1
	})
}

// ---------- KanjiVG (stroke SVG) ----------
// SVGs are NOT copied into the repo (30 MB). The app fetches them at runtime from the
// pinned KanjiVG release (see KANJIVG_BASE in src/lib/kanji.ts). This step only
// records which kanji have stroke data.

const svgDir = join(src, 'kanjivg', 'kanji')
const svgFiles = existsSync(svgDir) ? new Set(readdirSync(svgDir)) : new Set()
let svgCount = 0
for (const r of records.values()) {
	if (r.cp && svgFiles.has(`${r.cp}.svg`)) {
		r.svg = true
		svgCount++
	}
}

// ---------- output ----------

const list = [...records.values()].sort((a, b) => (a.f ?? 1e9) - (b.f ?? 1e9) || a.c.localeCompare(b.c))
mkdirSync(dirname(outJson), { recursive: true })
writeFileSync(outJson, JSON.stringify({ version: 1, count: list.length, kanji: list }))

const levelCounts = Object.fromEntries([...byLevel.entries()].map(([k, v]) => [k, v.length]))
console.log(`kanji: ${list.length}, with stroke SVG: ${svgCount}, JLPT levels (5=N5..1=N1):`, levelCounts)

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'scripts', 'data-src')
const outJson = join(root, 'public', 'data', 'kanji.json')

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

const toHiragana = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))

const cleanReading = (r) => r.replace(/^[!-]+|[-]+$/g, '').replace(/[!]/g, '')

const pickPrimaryReading = (on, kun) => {
	const pureOn = on.find((r) => !/[-.]/.test(r))
	if (pureOn) return toHiragana(cleanReading(pureOn))
	const kunStem = kun.map((r) => cleanReading(r).split('.')[0]).find(Boolean)
	if (kunStem) return cleanReading(kunStem)
	return null
}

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
		on: readingsOn.map((r) => toHiragana(cleanReading(r))),
		onK: readingsOn.map(cleanReading),
		kun: readingsKun.map((r) => r.replace(/^-|-$/g, '')),
		en: meaningsEn,
		pr: pickPrimaryReading(readingsOn, readingsKun),
		id: null,
		jl: null,
		jo: null,
		svg: false,
	})
}

const kd = JSON.parse(readFileSync(join(src, 'kanji-data.json'), 'utf8'))
for (const [ch, v] of Object.entries(kd)) {
	const rec = records.get(ch)
	if (!rec) continue
	if (typeof v.jlpt_new === 'number') rec.jl = v.jlpt_new
}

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

const svgDir = join(src, 'kanjivg', 'kanji')
const svgFiles = existsSync(svgDir) ? new Set(readdirSync(svgDir)) : new Set()
let svgCount = 0
for (const r of records.values()) {
	if (r.cp && svgFiles.has(`${r.cp}.svg`)) {
		r.svg = true
		svgCount++
	}
}

const list = [...records.values()].sort((a, b) => (a.f ?? 1e9) - (b.f ?? 1e9) || a.c.localeCompare(b.c))
mkdirSync(dirname(outJson), { recursive: true })
writeFileSync(outJson, JSON.stringify({ version: 1, count: list.length, kanji: list }))

const levelCounts = Object.fromEntries([...byLevel.entries()].map(([k, v]) => [k, v.length]))
console.log(`kanji: ${list.length}, with stroke SVG: ${svgCount}, JLPT levels (5=N5..1=N1):`, levelCounts)

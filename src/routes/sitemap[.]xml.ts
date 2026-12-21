import { createFileRoute } from "@tanstack/react-router";
import { KANA } from "#/lib/kana";
import { JLPT_KEYS, type Kanji } from "#/lib/kanji";
import { SITE_URL } from "#/lib/site";

const escapeXml = (s: string) =>
	s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function urlEntry(loc: string, priority: number, changefreq = "monthly") {
	return `<url><loc>${escapeXml(loc)}</loc><changefreq>${changefreq}</changefreq><priority>${priority.toFixed(1)}</priority></url>`;
}

export const Route = createFileRoute("/sitemap.xml")({
	server: {
		handlers: {
			GET: async ({ request }) => {
				const origin = SITE_URL || new URL(request.url).origin;
				// The dictionary is a static asset; read it the same way the client does.
				const res = await fetch(
					`${new URL(request.url).origin}/data/kanji.json`,
				);
				if (!res.ok)
					return new Response("Sitemap unavailable", { status: 503 });
				const { kanji } = (await res.json()) as { kanji: Kanji[] };

				const urls = [
					urlEntry(`${origin}/`, 1, "weekly"),
					urlEntry(`${origin}/cards`, 0.6),
					urlEntry(`${origin}/kana`, 0.9),
					...KANA.filter((k) => k.group !== "yoon").map((k) =>
						urlEntry(`${origin}/kana/${encodeURIComponent(k.c)}`, 0.6),
					),
					...JLPT_KEYS.map((lv) =>
						urlEntry(`${origin}/browse/${lv}`, 0.8, "weekly"),
					),
					// JLPT kanji first, then the rest by frequency; well under the 50,000 URL limit.
					...kanji.map((k) =>
						urlEntry(
							`${origin}/kanji/${encodeURIComponent(k.c)}`,
							k.jl ? 0.7 : 0.4,
						),
					),
				];

				const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
				return new Response(body, {
					headers: {
						"Content-Type": "application/xml; charset=utf-8",
						"Cache-Control": "public, max-age=3600",
					},
				});
			},
		},
	},
});

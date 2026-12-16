// Public origin of the site, used for canonical URLs, the sitemap and robots.txt.
// Set VITE_SITE_URL (e.g. https://kojira.example) in the deploy environment.
// Without it, server routes fall back to the request's own origin and pages skip canonical tags.
export const SITE_URL = (import.meta.env.VITE_SITE_URL ?? "").replace(
	/\/+$/,
	"",
);

export const SITE_NAME = "Kojira";
export const SITE_DESCRIPTION =
	"Kamus kanji Jepang untuk pelajar Indonesia: arti, on-yomi, kun-yomi, goresan.";

/** Absolute URL for a path, or null when the origin is unknown. */
export function absoluteUrl(path: string): string | null {
	return SITE_URL ? `${SITE_URL}${path}` : null;
}

/** Head tags for a page: description, canonical link and Open Graph / Twitter tags. */
export function pageHead(opts: {
	title: string;
	path: string;
	description?: string;
}) {
	const description = opts.description ?? SITE_DESCRIPTION;
	const url = absoluteUrl(opts.path);
	return {
		meta: [
			{ title: opts.title },
			{ name: "description", content: description },
			{ property: "og:title", content: opts.title },
			{ property: "og:description", content: description },
			...(url ? [{ property: "og:url", content: url }] : []),
			{ name: "twitter:title", content: opts.title },
			{ name: "twitter:description", content: description },
		],
		links: url ? [{ rel: "canonical", href: url }] : [],
	};
}

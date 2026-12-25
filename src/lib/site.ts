export const SITE_URL = (import.meta.env.VITE_SITE_URL ?? "").replace(
	/\/+$/,
	"",
);

export const SITE_NAME = "Kojira";
export const SITE_DESCRIPTION =
	"Kamus kanji Jepang untuk pelajar Indonesia: arti, on-yomi, kun-yomi, goresan.";

export function absoluteUrl(path: string): string | null {
	return SITE_URL ? `${SITE_URL}${path}` : null;
}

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

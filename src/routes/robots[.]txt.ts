import { createFileRoute } from "@tanstack/react-router";
import { SITE_URL } from "#/lib/site";

export const Route = createFileRoute("/robots.txt")({
	server: {
		handlers: {
			GET: ({ request }) => {
				const origin = SITE_URL || new URL(request.url).origin;
				const body = [
					"User-agent: *",
					"Allow: /",
					// Personal page: progress and settings live in the browser, nothing to index.
					"Disallow: /me",
					// Server functions and build internals.
					"Disallow: /_serverFn/",
					"",
					`Sitemap: ${origin}/sitemap.xml`,
					"",
				].join("\n");
				return new Response(body, {
					headers: {
						"Content-Type": "text/plain; charset=utf-8",
						"Cache-Control": "public, max-age=3600",
					},
				});
			},
		},
	},
});

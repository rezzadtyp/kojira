import { TanStackDevtools } from "@tanstack/react-devtools";
import { createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import { AppNav } from "#/components/AppNav";
import { ClickSound } from "#/components/ClickSound";
import { Prefetch } from "#/components/Prefetch";
import appCss from "#/styles.css?url";

// Runs before first paint so dark mode never flashes. Mirrors applyTheme() in ThemeToggle.
const THEME_INIT_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem('kojira.theme')||'"system"');var d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

export const Route = createRootRoute({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1, viewport-fit=cover",
			},
			{ name: "theme-color", content: "#ececec" },
			{
				name: "description",
				content:
					"Kamus kanji Jepang untuk pelajar Indonesia: arti, on-yomi, kun-yomi, goresan.",
			},
			{ title: "Kojira · Kamus Kanji" },
		],
		links: [
			{ rel: "stylesheet", href: appCss },
			{ rel: "icon", type: "image/svg+xml", href: "/Rounded.svg" },
		],
	}),
	shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
	return (
		<html lang="id" suppressHydrationWarning>
			<head>
				<script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
				<HeadContent />
			</head>
			<body className="pb-24 font-sans antialiased md:pb-0">
				<AppNav />
				<Prefetch />
				<ClickSound />
				<main className="page-wrap pb-12 pt-5 md:pt-8">{children}</main>
				<TanStackDevtools
					config={{ position: "bottom-right" }}
					plugins={[
						{
							name: "TanStack Router",
							render: <TanStackRouterDevtoolsPanel />,
						},
					]}
				/>
				<Scripts />
			</body>
		</html>
	);
}

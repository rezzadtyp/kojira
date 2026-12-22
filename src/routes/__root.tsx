import { TanStackDevtools } from "@tanstack/react-devtools";
import { createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import { Analytics } from "@vercel/analytics/react";
import { AppNav } from "#/components/AppNav";
import { ClickSound } from "#/components/ClickSound";
import { Prefetch } from "#/components/Prefetch";
import { SITE_DESCRIPTION, SITE_NAME } from "#/lib/site";
import appCss from "#/styles.css?url";
import { AnimateUIProvider } from "@animate-ui/react/provider";

// Google Search Console HTML-tag verification, if that method is used instead of DNS.
const GSC_VERIFICATION = import.meta.env.VITE_GOOGLE_SITE_VERIFICATION;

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
      { name: "description", content: SITE_DESCRIPTION },
      { name: "robots", content: "index, follow" },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "id_ID" },
      { name: "twitter:card", content: "summary" },
      ...(GSC_VERIFICATION
        ? [{ name: "google-site-verification", content: GSC_VERIFICATION }]
        : []),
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
    <AnimateUIProvider tempo={1.0}>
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
          <Analytics />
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
    </AnimateUIProvider>
  );
}

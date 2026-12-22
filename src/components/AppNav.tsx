import { Link, useRouterState } from "@tanstack/react-router";
import type { ComponentType } from "react";
import { AnimateIcon } from "@animate-ui/react/icons";
import { SearchBox } from "#/components/SearchBox";
import { ThemeToggle } from "#/components/ThemeToggle";
import { Brush } from "@/components/animate-ui/icons/brush";
import { BookText } from "@/components/animate-ui/icons/book-text";
import { Cog } from "@/components/animate-ui/icons/cog";
import { Zap } from "@/components/animate-ui/icons/zap";

const TABS: {
  to: "/" | "/cards" | "/quiz" | "/me";
  label: string;
  Icon: ComponentType<{ className?: string }>;
}[] = [
  { to: "/", label: "Kanji", Icon: BookText },
  { to: "/cards", label: "Kartu", Icon: Zap },
  { to: "/quiz", label: "Kuis", Icon: Brush },
  { to: "/me", label: "Saya", Icon: Cog },
];

/** Top bar: logo, search, tabs (desktop) and theme. Phones get the tabs as a bottom bar. */
export function AppNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // "Kanji" covers the browse pages, every kanji detail page and the kana pages.
  const isOn = (to: string) =>
    to === "/"
      ? pathname === "/" ||
        pathname.startsWith("/browse") ||
        pathname.startsWith("/kanji") ||
        pathname.startsWith("/kana")
      : pathname.startsWith(to);
  const ON = "!border-brand-line !bg-brand-soft !text-brand-text";

  return (
    <>
      <header className="sticky top-0 z-40 border-b-2 border-line bg-bg/95 backdrop-blur">
        <div className="page-wrap flex h-16 items-center gap-3">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2"
            aria-label="Kojira, beranda"
          >
            <img src="/Red.svg" alt="" aria-hidden className="h-9 w-9" />
            <span className="hidden text-2xl font-black tracking-tight text-display sm:inline font-kojira">
              コジラ
            </span>
          </Link>
          <SearchBox />
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <nav
              className="hidden items-center gap-1 md:flex"
              aria-label="Navigasi utama"
            >
              {TABS.map(({ to, label, Icon }) => (
                <AnimateIcon key={to} asChild animateOnHover>
                  <Link
                    to={to}
                    className={`flex h-11 items-center gap-2 rounded-xl border-2 border-transparent px-3 text-sm font-extrabold uppercase tracking-wide text-ink-soft transition-colors hover:bg-sunken ${isOn(to) ? ON : ""}`}
                    aria-current={isOn(to) ? "page" : undefined}
                    activeProps={{}}
                  >
                    <Icon className="h-5 w-5" />
                    {label}
                  </Link>
                </AnimateIcon>
              ))}
            </nav>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-line bg-bg pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-2 px-3 py-2">
          {TABS.map(({ to, label, Icon }) => (
            <AnimateIcon key={to} asChild animateOnHover>
              <Link
                to={to}
                className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-transparent text-xs font-extrabold uppercase tracking-wide text-ink-soft ${isOn(to) ? ON : ""}`}
                aria-current={isOn(to) ? "page" : undefined}
                activeProps={{}}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            </AnimateIcon>
          ))}
        </div>
      </nav>
    </>
  );
}

import {
	ComputerDesktopIcon,
	MoonIcon,
	SunIcon,
} from "@heroicons/react/24/outline";
import { useCallback, useEffect, useState } from "react";
import { prefs, type ThemePref } from "#/lib/prefs";

const META: Record<ThemePref, { label: string; Icon: typeof SunIcon }> = {
	system: { label: "Tema: ikuti sistem", Icon: ComputerDesktopIcon },
	light: { label: "Tema: terang", Icon: SunIcon },
	dark: { label: "Tema: gelap", Icon: MoonIcon },
};
const ORDER: ThemePref[] = ["system", "light", "dark"];

/** Applies the theme class to <html>. The same logic runs before first paint in __root. */
export function applyTheme(pref: ThemePref) {
	const dark =
		pref === "dark" ||
		(pref === "system" &&
			window.matchMedia("(prefers-color-scheme: dark)").matches);
	document.documentElement.classList.toggle("dark", dark);
}

export function useTheme() {
	const [pref, setPrefState] = useState<ThemePref>("system");

	useEffect(() => {
		const initial = prefs.getTheme();
		setPrefState(initial);
		applyTheme(initial);

		// Follow OS changes while on "system".
		const mq = window.matchMedia("(prefers-color-scheme: dark)");
		const onOs = () => {
			if (prefs.getTheme() === "system") applyTheme("system");
		};
		mq.addEventListener("change", onOs);
		return () => mq.removeEventListener("change", onOs);
	}, []);

	const setPref = useCallback((next: ThemePref) => {
		prefs.setTheme(next);
		setPrefState(next);
		applyTheme(next);
	}, []);

	return { pref, setPref };
}

/** Cycles System → Light → Dark. */
export function ThemeToggle() {
	const { pref, setPref } = useTheme();
	const { label, Icon } = META[pref];
	const next = ORDER[(ORDER.indexOf(pref) + 1) % ORDER.length]!;

	return (
		<button
			type="button"
			onClick={() => setPref(next)}
			aria-label={label}
			title={label}
			className="btn btn-icon press shrink-0"
		>
			<Icon className="h-5 w-5" aria-hidden />
		</button>
	);
}

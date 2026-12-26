import { type Ref, useLayoutEffect, useRef, useState } from "react";
import { type KanaScript, typeKana } from "#/lib/kana-input";

export function KanaInput({
	value,
	onChange,
	script,
	disabled,
	label,
	inputRef,
}: {
	value: string;
	onChange: (v: string) => void;
	script: KanaScript;
	disabled?: boolean;
	label: string;
	inputRef: Ref<HTMLInputElement>;
}) {
	const [composing, setComposing] = useState(false);
	const caret = useRef<{ el: HTMLInputElement; at: number } | null>(null);
	useLayoutEffect(() => {
		const c = caret.current;
		caret.current = null;
		if (c) c.el.setSelectionRange(c.at, c.at);
	});

	const convert = (el: HTMLInputElement) => {
		const at = el.selectionStart ?? el.value.length;
		const head = typeKana(el.value.slice(0, at), { script });
		caret.current = { el, at: head.length };
		onChange(head + el.value.slice(at));
	};
	const preview = composing ? typeKana(value, { script }) : "";

	return (
		<div>
			<input
				ref={inputRef}
				type="text"
				lang="ja"
				value={value}
				disabled={disabled}
				aria-label={label}
				placeholder="Ketik romaji…"
				autoComplete="off"
				autoCorrect="off"
				autoCapitalize="none"
				spellCheck={false}
				enterKeyHint="done"
				onCompositionStart={() => setComposing(true)}
				onCompositionEnd={(e) => {
					setComposing(false);
					convert(e.currentTarget);
				}}
				onChange={(e) => {
					if ((e.nativeEvent as InputEvent).isComposing)
						onChange(e.target.value);
					else convert(e.target);
				}}
				className="h-16 w-full min-w-0 rounded-2xl border-2 border-line bg-sunken px-4 text-center font-kanji !text-2xl font-bold text-ink outline-none transition-colors placeholder:text-lg placeholder:text-ink-soft focus:border-brand focus:bg-surface"
			/>
			{preview && preview !== value && (
				<p lang="ja" className="mt-2 text-center font-kanji text-xl text-ink">
					{preview}
				</p>
			)}
		</div>
	);
}

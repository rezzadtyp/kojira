declare module "bun:test" {
	type Matchers = {
		toBe(v: unknown): void;
		toEqual(v: unknown): void;
		toBeNull(): void;
		toBeUndefined(): void;
		toContain(v: unknown): void;
		toBeCloseTo(v: number, digits?: number): void;
		toBeGreaterThan(v: number): void;
		toBeGreaterThanOrEqual(v: number): void;
		toBeLessThan(v: number): void;
		toBeLessThanOrEqual(v: number): void;
		not: Matchers;
	};
	export function describe(name: string, fn: () => void): void;
	type TestFn = (
		name: string,
		fn: () => void | Promise<void>,
		timeoutMs?: number,
	) => void;
	export const test: TestFn & {
		if(condition: boolean): TestFn;
	};
	export function expect(v: unknown): Matchers;
}

interface ImportMeta {
	readonly dir: string;
}

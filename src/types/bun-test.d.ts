// Minimal types for `bun test` (tests/*.test.ts), so tsc passes without adding @types/bun.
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
	export function test(name: string, fn: () => void | Promise<void>): void;
	export function expect(v: unknown): Matchers;
}

interface ImportMeta {
	/** Directory of the current file (Bun). */
	readonly dir: string;
}

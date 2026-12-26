import { expect, test } from "bun:test";
import { pageSlots } from "#/lib/pagination";

test("page slots keep the first, last and current page", () => {
	expect(pageSlots(1, 1)).toEqual([1]);
	expect(pageSlots(3, 5)).toEqual([1, 2, 3, 4, 5]);
	expect(pageSlots(1, 30)).toEqual([1, 2, 3, null, 30]);
	expect(pageSlots(3, 30)).toEqual([1, null, 3, null, 30]);
	expect(pageSlots(15, 30)).toEqual([1, null, 15, null, 30]);
	expect(pageSlots(29, 30)).toEqual([1, null, 28, 29, 30]);
	expect(pageSlots(30, 30)).toEqual([1, null, 28, 29, 30]);
});

export function pageSlots(page: number, pages: number): (number | null)[] {
	if (pages <= 5) return Array.from({ length: pages }, (_, i) => i + 1);
	if (page <= 2) return [1, 2, 3, null, pages];
	if (page >= pages - 1) return [1, null, pages - 2, pages - 1, pages];
	return [1, null, page, null, pages];
}

// Owner decision 2026-12-18 (D-12): courses and teachers are hidden from every visitor and student screen for
// now. Their tables, rows and admin editors stay; nothing is deleted. Dependency-free so the server page handler
// (`api/academy-page.ts`) reads the same switch. Set to true to bring the course/teacher pages back.
export const ACADEMY_MARKETPLACE_VISIBLE: boolean = false

/** Visitor and student routes that belong to the hidden course/teacher catalogue. */
export const MARKETPLACE_ROUTES: readonly string[] = ['courses', 'teachers', 'levels', 'pricing', 'resources']

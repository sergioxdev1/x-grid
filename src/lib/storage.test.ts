import "fake-indexeddb/auto";
import { it, expect } from "vitest";
import { loadLibrary, saveLibrary, snapshot, versions } from "./storage";
import { newBook } from "./model";
it("persists books and preserves at most 20 versions", async () => {
  const b = newBook("budget");
  await saveLibrary({ version: 1, books: [b] });
  expect((await loadLibrary())?.books[0].sheets[0].cells.B8.raw).toBe(
    "=SUM(B3:B7)",
  );
  for (let i = 0; i < 22; i++) await snapshot({ ...b, title: "Version " + i });
  const saved = await versions(b.id);
  expect(saved).toHaveLength(20);
  expect(saved.every((v) => v.bookId === b.id)).toBe(true);
});

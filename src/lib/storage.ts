import { openDB } from "idb";
import type { Library, Book } from "./model";
const db = () =>
  openDB("x-grid", 1, {
    upgrade(db) {
      db.createObjectStore("library");
      db.createObjectStore("versions", { keyPath: "id" });
    },
  });
export async function loadLibrary(): Promise<Library | undefined> {
  return (await db()).get("library", "main");
}
export async function saveLibrary(library: Library) {
  return (await db()).put("library", library, "main");
}
export type Revision = { id: string; bookId: string; date: string; book: Book };
export async function versions(bookId: string): Promise<Revision[]> {
  return ((await (await db()).getAll("versions")) as Revision[])
    .filter((v) => v.bookId === bookId)
    .sort((a, b) => b.date.localeCompare(a.date));
}
export async function snapshot(book: Book) {
  const database = await db();
  const old = await versions(book.id);
  const tx = database.transaction("versions", "readwrite");
  await tx.store.put({
    id: crypto.randomUUID(),
    bookId: book.id,
    date: new Date().toISOString(),
    book,
  });
  for (const v of old.slice(19)) await tx.store.delete(v.id);
  await tx.done;
}

import { it, expect } from "vitest";
import { importFile, validateBackup } from "./files";
import { newBook } from "./model";
it("imports backups with new IDs and only known style fields", () => {
  const b = newBook("budget");
  const result = validateBackup({ version: 1, books: [b] });
  expect(result[0].id).not.toBe(b.id);
  expect(result[0].sheets[0].cells.B8.raw).toBe("=SUM(B3:B7)");
  expect(result[0].sheets[0].cells.A1.style?.fill).toBe("#006847");
});
it("rejects invalid backup coordinates, dimensions and schema", () => {
  const b = newBook();
  expect(() => validateBackup({ version: 2, books: [b] })).toThrow();
  b.sheets[0].rows = 3000;
  expect(() => validateBackup({ version: 1, books: [b] })).toThrow();
  b.sheets[0].rows = 100;
  b.sheets[0].cells.BA1 = { raw: "bad" };
  expect(() => validateBackup({ version: 1, books: [b] })).toThrow();
});
it("imports quoted CSV and prevents automatic formula execution", async () => {
  const file = {
    name: "test.csv",
    size: 64,
    text: async () => 'Nombre,Nota\n"Ana, Luis","=SUM(A1:A2)"',
  } as File;
  const b = (await importFile(file))[0];
  expect(b.sheets[0].cells.A2.raw).toBe("Ana, Luis");
  expect(b.sheets[0].cells.B2.raw).toBe("'=SUM(A1:A2)");
});
it("rejects oversized imports before reading", async () => {
  await expect(
    importFile({ name: "test.xlsx", size: 11 * 1024 * 1024 } as File),
  ).rejects.toThrow("10 MB");
});

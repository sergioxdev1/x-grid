import { describe, it, expect } from "vitest";
import { calculator, excelFormula } from "./formula";
import { newBook, newSheet, point, colName, address } from "./model";
describe("spreadsheet calculations", () => {
  it("exports supported localized function names without changing strings or sheet names", () =>
    expect(excelFormula("=SI(A1>0;SUMA(A1:A3);\"SI(SUMA)\")+'SUMA'!A1")).toBe(
      "IF(A1>0,SUM(A1:A3),\"SI(SUMA)\")+'SUMA'!A1",
    ));
  function evaluate(raw: string) {
    const book = newBook();
    book.sheets[0].cells = {
      A1: { raw: "10" },
      A2: { raw: "20" },
      A3: { raw: "text" },
      B1: { raw },
    };
    return calculator(book)(book.sheets[0].id, "B1");
  }
  it.each([
    ["=SUM(A1:A3)", 30],
    ["=SUMA(A1;A2)", 30],
    ["=AVERAGE(A1:A2)", 15],
    ["=PROMEDIO(A1:A2)", 15],
    ["=COUNT(A1:A3)", 2],
    ["=COUNTA(A1:A3)", 3],
    ["=2+3*4^2", 50],
    ["=(2+3)*4", 20],
    ["=ROUND(1.235,2)", 1.24],
    ["=25%*200", 50],
    ['=IF(A1>5,"Sí","No")', "Sí"],
    ["=SI(FALSE;1/0;42)", 42],
    ["=AND(A1>0,A2>0)", true],
    ['=CONCAT("Hola", " mundo")', "Hola mundo"],
    ["=A1/0", "#DIV/0!"],
    ["=UNKNOWN(1)", "#NAME?"],
    ["=SUM(A9999:A10000)", "#REF!"],
    ["=window.alert(1)", "#NAME?"],
  ])("evaluates %s", (raw, expected) => expect(evaluate(raw)).toBe(expected));
  it("detects cycles and propagates errors", () => {
    const b = newBook(),
      s = b.sheets[0];
    s.cells = {
      A1: { raw: "=A2" },
      A2: { raw: "=A1" },
      B1: { raw: "=SUM(A1:A2)" },
    };
    expect(calculator(b)(s.id, "B1")).toBe("#CYCLE!");
  });
  it("supports absolute and cross sheet references with cache invalidation per book", () => {
    const b = newBook(),
      s = newSheet("Ventas");
    b.sheets.push(s);
    s.cells.A1 = { raw: "42" };
    b.sheets[0].cells.A1 = { raw: "='Ventas'!$A$1+1" };
    expect(calculator(b)(b.sheets[0].id, "A1")).toBe(43);
    s.cells.A1.raw = "5";
    expect(calculator(b)(b.sheets[0].id, "A1")).toBe(6);
  });
  it("limits formula length and does not execute code", () =>
    expect(evaluate("=" + "1+".repeat(5000) + "1")).toBe("#LIMIT!"));
  it("converts spreadsheet addresses within bounds", () => {
    expect(colName(51)).toBe("AZ");
    expect(point("AZ2000")).toEqual({ r: 1999, c: 51 });
    expect(point("BA1")).toBeNull();
    expect(point("A0")).toBeNull();
    expect(address(99, 26)).toBe("AA100");
  });
});

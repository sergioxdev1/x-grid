import Papa from "papaparse";
import { calculator, excelFormula } from "./formula";
import {
  address,
  colName,
  MAX_COLS,
  MAX_ROWS,
  newBook,
  newSheet,
  point,
  uid,
  type Book,
  type CellStyle,
  type Library,
  type Sheet,
} from "./model";
const fail = (): never => {
  throw new Error(
    "Archivo no válido o fuera de los límites: 2,000 filas, 52 columnas, 20 hojas y 100,000 celdas por libro.",
  );
};
const object = (v: unknown): Record<string, unknown> => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return fail();
  return v as Record<string, unknown>;
};
const text = (v: unknown, max = 32767): string => {
  if (typeof v !== "string" || v.length > max) return fail();
  return v;
};
export function validateBackup(input: unknown): Book[] {
  const root = object(input);
  if (
    root.version !== 1 ||
    !Array.isArray(root.books) ||
    root.books.length > 100
  )
    return fail();
  return root.books.map((value) => {
    const b = object(value),
      book = newBook();
    book.title = text(b.title, 200);
    book.starred = b.starred === true;
    book.deletedAt = typeof b.deletedAt === "string" ? b.deletedAt : null;
    if (!Array.isArray(b.sheets) || !b.sheets.length || b.sheets.length > 20)
      return fail();
    let count = 0;
    const names = new Set<string>();
    book.sheets = b.sheets.map((value) => {
      const s = object(value),
        sheet = newSheet(text(s.name, 31));
      if (names.has(sheet.name.toLowerCase())) return fail();
      names.add(sheet.name.toLowerCase());
      if (
        !Number.isInteger(s.rows) ||
        !Number.isInteger(s.cols) ||
        Number(s.rows) < 1 ||
        Number(s.rows) > MAX_ROWS ||
        Number(s.cols) < 1 ||
        Number(s.cols) > MAX_COLS
      )
        return fail();
      sheet.rows = Number(s.rows);
      sheet.cols = Number(s.cols);
      for (const [key, value] of Object.entries(object(s.cells))) {
        if (++count > 100000) return fail();
        const p = point(key);
        if (!p || p.r >= sheet.rows || p.c >= sheet.cols) return fail();
        const c = object(value),
          style: CellStyle = {};
        if (c.style) {
          const st = object(c.style);
          for (const k of ["bold", "italic", "underline"] as const)
            if (typeof st[k] === "boolean") style[k] = st[k];
          for (const k of ["color", "fill"] as const)
            if (
              typeof st[k] === "string" &&
              /^#[0-9a-f]{6}$/i.test(st[k] as string)
            )
              style[k] = st[k] as string;
          if (["left", "center", "right"].includes(String(st.align)))
            style.align = st.align as CellStyle["align"];
          if (
            ["auto", "number", "currency", "percent"].includes(
              String(st.format),
            )
          )
            style.format = st.format as CellStyle["format"];
          if (typeof st.size === "number" && st.size >= 8 && st.size <= 36)
            style.size = st.size;
        }
        sheet.cells[key] = { raw: text(c.raw), style };
      }
      if (s.widths)
        for (const [k, w] of Object.entries(object(s.widths)))
          if (
            /^[A-Z]{1,2}$/.test(k) &&
            typeof w === "number" &&
            w >= 60 &&
            w <= 500
          )
            sheet.widths[k] = w;
      return sheet;
    });
    return book;
  });
}
export function download(
  data: BlobPart,
  name: string,
  type = "application/octet-stream",
) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name.replace(/[<>:"/\\|?*]/g, "_");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export const exportBackup = (library: Library) =>
  download(
    JSON.stringify(library, null, 2),
    "X-Grid-biblioteca.xgrid",
    "application/json",
  );
export function exportCSV(book: Book, sheet: Sheet) {
  const calc = calculator(book),
    used = Object.keys(sheet.cells)
      .filter((k) => sheet.cells[k].raw)
      .map(point)
      .filter((p) => p !== null),
    maxR = Math.max(0, ...used.map((p) => p.r)),
    maxC = Math.max(0, ...used.map((p) => p.c));
  const data = Array.from({ length: maxR + 1 }, (_, r) =>
    Array.from({ length: maxC + 1 }, (_, c) => calc(sheet.id, address(r, c))),
  );
  download(
    "\ufeff" + Papa.unparse(data, { escapeFormulae: true }),
    `${book.title}-${sheet.name}.csv`,
    "text/csv;charset=utf-8",
  );
}
export async function exportXLSX(book: Book) {
  const { default: ExcelJS } = await import("exceljs");
  const out = new ExcelJS.Workbook(),
    calc = calculator(book);
  for (const sheet of book.sheets) {
    const ws = out.addWorksheet(sheet.name);
    for (const [k, cell] of Object.entries(sheet.cells)) {
      const dest = ws.getCell(k),
        s = cell.style || {},
        v = calc(sheet.id, k);
      dest.value = cell.raw.startsWith("=")
        ? {
            formula: excelFormula(cell.raw),
            result: typeof v === "boolean" ? Number(v) : v,
          }
        : v;
      dest.font = {
        name: "Arial",
        size: s.size || 11,
        bold: s.bold,
        italic: s.italic,
        underline: s.underline,
        color: s.color ? { argb: "FF" + s.color.slice(1) } : undefined,
      };
      if (s.fill)
        dest.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF" + s.fill.slice(1) },
        };
      dest.alignment = { horizontal: s.align };
      if (s.format === "currency") dest.numFmt = '"$"#,##0.00';
      if (s.format === "percent") dest.numFmt = "0.00%";
      if (s.format === "number") dest.numFmt = "0.00";
    }
    for (const [c, width] of Object.entries(sheet.widths))
      ws.getColumn(c).width = width / 7;
    ws.views = [{ state: "frozen", xSplit: 0, ySplit: 1 }];
  }
  download(
    (await out.xlsx.writeBuffer()) as ArrayBuffer,
    book.title + ".xlsx",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
}
function checkZip(buffer: ArrayBuffer) {
  const v = new DataView(buffer);
  let end = v.byteLength - 22;
  while (
    end >= Math.max(0, v.byteLength - 65557) &&
    v.getUint32(end, true) !== 0x06054b50
  )
    end--;
  if (end < 0 || v.getUint32(end, true) !== 0x06054b50)
    throw new Error("XLSX no válido.");
  const count = v.getUint16(end + 10, true);
  let pos = v.getUint32(end + 16, true),
    size = 0;
  if (count > 5000) fail();
  for (let i = 0; i < count; i++) {
    if (pos + 46 > v.byteLength || v.getUint32(pos, true) !== 0x02014b50)
      fail();
    size += v.getUint32(pos + 24, true);
    if (size > 40 * 1024 * 1024)
      throw new Error("El XLSX descomprimido supera 40 MB.");
    pos +=
      46 +
      v.getUint16(pos + 28, true) +
      v.getUint16(pos + 30, true) +
      v.getUint16(pos + 32, true);
  }
}
export async function importFile(file: File): Promise<Book[]> {
  if (file.size > 10 * 1024 * 1024)
    throw new Error("El tamaño máximo es 10 MB.");
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "xgrid") return validateBackup(JSON.parse(await file.text()));
  const book = newBook();
  book.title = file.name.replace(/\.[^.]+$/, "").slice(0, 200);
  if (ext === "csv" || ext === "tsv") {
    const parsed = Papa.parse<string[]>(await file.text(), {
      skipEmptyLines: "greedy",
      delimiter: ext === "tsv" ? "\t" : undefined,
    });
    if (parsed.errors.some((e) => e.code === "MissingQuotes"))
      throw new Error("CSV no válido: faltan comillas.");
    const sheet = newSheet();
    if (
      parsed.data.length > MAX_ROWS ||
      parsed.data.some((r) => r.length > MAX_COLS)
    )
      fail();
    sheet.rows = Math.max(100, parsed.data.length);
    sheet.cols = Math.max(26, ...parsed.data.map((r) => r.length));
    parsed.data.forEach((row, r) =>
      row.forEach((raw, c) => {
        if (raw)
          sheet.cells[address(r, c)] = {
            raw: raw.startsWith("=") ? "'" + raw : raw,
          };
      }),
    );
    book.sheets = [sheet];
    return [book];
  }
  if (ext !== "xlsx")
    throw new Error("Elige un archivo .xlsx, .csv, .tsv o .xgrid.");
  const buffer = await file.arrayBuffer();
  checkZip(buffer);
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  if (!workbook.worksheets.length || workbook.worksheets.length > 20) fail();
  let count = 0;
  book.sheets = workbook.worksheets.map((ws) => {
    if (ws.rowCount > MAX_ROWS || ws.columnCount > MAX_COLS) fail();
    const s = newSheet(ws.name);
    s.rows = Math.max(100, ws.rowCount);
    s.cols = Math.max(26, ws.columnCount);
    ws.eachRow((row, r) =>
      row.eachCell((cell, c) => {
        if (++count > 100000) fail();
        const v = cell.value;
        if (v === null) return;
        let raw = "";
        if (cell.formula) raw = "=" + cell.formula;
        else if (v instanceof Date) raw = v.toISOString().slice(0, 10);
        else if (typeof v === "object")
          raw =
            "richText" in v
              ? v.richText.map((x) => x.text).join("")
              : "text" in v
                ? String(v.text)
                : cell.text;
        else raw = String(v);
        if (raw.length > 32767) fail();
        const style: CellStyle = {
          bold: !!cell.font?.bold,
          italic: !!cell.font?.italic,
          underline: !!cell.font?.underline,
        };
        const color = cell.font?.color?.argb;
        if (color && /^[0-9a-f]{8}$/i.test(color))
          style.color = "#" + color.slice(2);
        const fill = cell.fill;
        if (
          fill?.type === "pattern" &&
          fill.fgColor?.argb &&
          /^[0-9a-f]{8}$/i.test(fill.fgColor.argb)
        )
          style.fill = "#" + fill.fgColor.argb.slice(2);
        if (
          ["left", "center", "right"].includes(cell.alignment?.horizontal || "")
        )
          style.align = cell.alignment.horizontal as CellStyle["align"];
        if (cell.numFmt?.includes("%")) style.format = "percent";
        else if (cell.numFmt?.includes("$")) style.format = "currency";
        s.cells[address(r - 1, c - 1)] = { raw, style };
      }),
    );
    ws.columns.forEach((c, i) => {
      if (c.width)
        s.widths[colName(i)] = Math.max(60, Math.min(500, c.width * 7));
    });
    return s;
  });
  book.id = uid();
  return [book];
}

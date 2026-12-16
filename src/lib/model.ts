export const MAX_ROWS = 2000,
  MAX_COLS = 52;
export type CellStyle = {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color?: string;
  fill?: string;
  align?: "left" | "center" | "right";
  format?: "auto" | "number" | "currency" | "percent";
  size?: number;
};
export type Cell = { raw: string; style?: CellStyle };
export type Sheet = {
  id: string;
  name: string;
  rows: number;
  cols: number;
  cells: Record<string, Cell>;
  widths: Record<string, number>;
};
export type Book = {
  id: string;
  title: string;
  updatedAt: string;
  starred: boolean;
  deletedAt: string | null;
  sheets: Sheet[];
};
export type Library = { version: 1; books: Book[] };
export type Point = { r: number; c: number };
export type Selection = { start: Point; end: Point };
export const uid = () => crypto.randomUUID();
export function colName(col: number): string {
  let s = "";
  for (let n = col + 1; n > 0; n = Math.floor((n - 1) / 26))
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
export const address = (r: number, c: number) => `${colName(c)}${r + 1}`;
export function point(a: string): Point | null {
  const m = /^\$?([A-Z]{1,2})\$?([1-9]\d*)$/i.exec(a);
  if (!m) return null;
  const c =
    [...m[1].toUpperCase()].reduce(
      (n, ch) => n * 26 + ch.charCodeAt(0) - 64,
      0,
    ) - 1;
  const r = +m[2] - 1;
  return r < MAX_ROWS && c < MAX_COLS ? { r, c } : null;
}
export function bounds(s: Selection) {
  return {
    r1: Math.min(s.start.r, s.end.r),
    r2: Math.max(s.start.r, s.end.r),
    c1: Math.min(s.start.c, s.end.c),
    c2: Math.max(s.start.c, s.end.c),
  };
}
export function selectedKeys(s: Selection) {
  const b = bounds(s),
    keys: string[] = [];
  for (let r = b.r1; r <= b.r2; r++)
    for (let c = b.c1; c <= b.c2; c++) keys.push(address(r, c));
  return keys;
}
export function newSheet(name = "Hoja 1"): Sheet {
  return { id: uid(), name, rows: 100, cols: 26, cells: {}, widths: {} };
}
export function newBook(template = "blank"): Book {
  const sheet = newSheet();
  const b: Book = {
    id: uid(),
    title:
      template === "budget"
        ? "Presupuesto mensual"
        : template === "tasks"
          ? "Seguimiento de proyectos"
          : "Libro sin título",
    updatedAt: new Date().toISOString(),
    starred: false,
    deletedAt: null,
    sheets: [sheet],
  };
  if (template !== "blank") {
    const data =
      template === "budget"
        ? [
            ["PRESUPUESTO MENSUAL", "", "", ""],
            ["Concepto", "Planeado", "Real", "Diferencia"],
            ["Renta", "8500", "8500", "=B3-C3"],
            ["Servicios", "1500", "1250", "=B4-C4"],
            ["Alimentos", "3500", "3200", "=B5-C5"],
            ["Transporte", "1200", "950", "=B6-C6"],
            ["Ahorro", "2500", "2500", "=B7-C7"],
            ["Total", "=SUM(B3:B7)", "=SUM(C3:C7)", "=B8-C8"],
          ]
        : [
            ["PROYECTOS EN MARCHA", "", "", ""],
            ["Tarea", "Responsable", "Estado", "Horas"],
            ["Diseño", "Ana", "En progreso", "12"],
            ["Desarrollo", "Luis", "Pendiente", "24"],
            ["Pruebas", "María", "Pendiente", "8"],
            ["Total", "", "", "=SUM(D3:D5)"],
          ];
    data.forEach((row, r) =>
      row.forEach((raw, c) => {
        sheet.cells[address(r, c)] = {
          raw,
          style:
            r < 2
              ? {
                  bold: true,
                  fill: r === 0 ? "#006847" : "#e7f3df",
                  color: r === 0 ? "#ffffff" : "#164a32",
                }
              : template === "budget" && c > 0
                ? { format: "currency" }
                : {},
        };
      }),
    );
    sheet.widths.A = 240;
    sheet.widths.B = 150;
    sheet.widths.C = 150;
    sheet.widths.D = 150;
  }
  return b;
}
export function display(
  value: string | number | boolean,
  style?: CellStyle,
): string {
  if (typeof value === "boolean") return value ? "VERDADERO" : "FALSO";
  if (typeof value !== "number") return value;
  const format = style?.format;
  if (format === "currency")
    return new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: "MXN",
    }).format(value);
  if (format === "percent")
    return new Intl.NumberFormat("es-MX", {
      style: "percent",
      maximumFractionDigits: 2,
    }).format(value);
  return new Intl.NumberFormat("es-MX", {
    maximumFractionDigits: format === "number" ? 2 : 8,
  }).format(value);
}

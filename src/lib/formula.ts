import { address, point, type Book } from "./model";
type Value = string | number | boolean;
type Node =
  | { kind: "literal"; value: Value }
  | { kind: "ref"; sheet?: string; key: string; end?: string }
  | { kind: "op"; op: string; left: Node; right: Node }
  | { kind: "unary"; op: string; child: Node }
  | { kind: "fn"; name: string; args: Node[] };
const aliases: Record<string, string> = {
  SUMA: "SUM",
  PROMEDIO: "AVERAGE",
  CONTAR: "COUNT",
  CONTARA: "COUNTA",
  SI: "IF",
  REDONDEAR: "ROUND",
  Y: "AND",
  O: "OR",
  NO: "NOT",
  CONCATENAR: "CONCAT",
};
export function excelFormula(raw: string): string {
  return raw
    .replace(/^=/, "")
    .split(/("(?:[^"]|"")*"|'(?:[^']|'')*')/g)
    .map((part, i) =>
      i % 2
        ? part
        : part
            .replaceAll(";", ",")
            .replace(
              /([\p{L}_][\p{L}\p{N}_.]*)\s*(?=\()/gu,
              (name) => aliases[name.trim().toUpperCase()] || name,
            ),
    )
    .join("");
}
class FormulaError extends Error {}
function parse(source: string): Node {
  if (source.length > 4096) throw new FormulaError("#LIMIT!");
  const tokens: string[] = [];
  let offset = 0;
  const regex =
    /\s*("(?:[^"]|"")*"|'(?:[^']|'')+'!\$?[A-Z]{1,2}\$?[1-9]\d*|[\p{L}_][\p{L}\p{N}_. ]*!\$?[A-Z]{1,2}\$?[1-9]\d*|\$?[A-Z]{1,2}\$?[1-9]\d*|\d*\.\d+(?:e[+-]?\d+)?|\d+(?:e[+-]?\d+)?|[\p{L}_][\p{L}\p{N}_.]*|<>|<=|>=|[+\-*/^&=<>():,;%])/iuy;
  while (offset < source.length) {
    if (!source.slice(offset).trim()) break;
    regex.lastIndex = offset;
    const m = regex.exec(source);
    if (!m) throw new FormulaError("#ERROR!");
    tokens.push(m[1]);
    offset = regex.lastIndex;
  }
  let i = 0,
    depth = 0;
  const peek = () => tokens[i],
    take = () => tokens[i++];
  const precedence: Record<string, number> = {
    "=": 1,
    "<>": 1,
    "<": 1,
    ">": 1,
    "<=": 1,
    ">=": 1,
    "&": 2,
    "+": 3,
    "-": 3,
    "*": 4,
    "/": 4,
    "^": 5,
  };
  function primary(): Node {
    if (++depth > 100) throw new FormulaError("#LIMIT!");
    const t = take();
    let n: Node;
    if (!t) throw new FormulaError("#ERROR!");
    if (t === "+" || t === "-")
      n = { kind: "unary", op: t, child: expression(5) };
    else if (t === "(") {
      n = expression(0);
      if (take() !== ")") throw new FormulaError("#ERROR!");
    } else if (t.startsWith('"'))
      n = { kind: "literal", value: t.slice(1, -1).replaceAll('""', '"') };
    else if (/^\d|^\./.test(t)) n = { kind: "literal", value: Number(t) };
    else if (t.includes("!") || /^\$?[A-Z]{1,2}\$?[1-9]\d*$/i.test(t)) {
      const sep = t.lastIndexOf("!");
      const sheet =
        sep >= 0
          ? t.slice(0, sep).replace(/^'|'$/g, "").replaceAll("''", "'")
          : undefined;
      const key = t
        .slice(sep + 1)
        .replaceAll("$", "")
        .toUpperCase();
      let end: string | undefined;
      if (peek() === ":") {
        take();
        end = take()?.replaceAll("$", "").toUpperCase();
        if (!end) throw new FormulaError("#REF!");
      }
      n = { kind: "ref", sheet, key, end };
    } else if (peek() === "(") {
      take();
      const args: Node[] = [];
      if (peek() !== ")") {
        do {
          if (peek() === "," || peek() === ";") take();
          args.push(expression(0));
        } while (peek() === "," || peek() === ";");
      }
      if (take() !== ")") throw new FormulaError("#ERROR!");
      n = {
        kind: "fn",
        name: aliases[t.toUpperCase()] || t.toUpperCase(),
        args,
      };
    } else if (
      ["TRUE", "FALSE", "VERDADERO", "FALSO"].includes(t.toUpperCase())
    )
      n = {
        kind: "literal",
        value: ["TRUE", "VERDADERO"].includes(t.toUpperCase()),
      };
    else throw new FormulaError("#NAME?");
    if (peek() === "%") {
      take();
      n = {
        kind: "op",
        op: "/",
        left: n,
        right: { kind: "literal", value: 100 },
      };
    }
    depth--;
    return n;
  }
  function expression(min: number): Node {
    let left = primary();
    while (precedence[peek()] >= min) {
      const op = take(),
        p = precedence[op];
      left = {
        kind: "op",
        op,
        left,
        right: expression(op === "^" ? p : p + 1),
      };
    }
    return left;
  }
  const ast = expression(0);
  if (i !== tokens.length) throw new FormulaError("#ERROR!");
  return ast;
}
const num = (v: Value): number => {
  if (v === "") return 0;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new FormulaError("#VALUE!");
  return n;
};
export function calculator(book: Book) {
  const cache = new Map<string, Value>(),
    visiting = new Set<string>();
  function cell(sheetId: string, key: string): Value {
    const id = sheetId + ":" + key;
    if (cache.has(id)) return cache.get(id)!;
    if (visiting.has(id)) throw new FormulaError("#CYCLE!");
    if (visiting.size > 100) throw new FormulaError("#LIMIT!");
    const sheet = book.sheets.find((s) => s.id === sheetId);
    if (!sheet) throw new FormulaError("#REF!");
    const raw = sheet.cells[key]?.raw || "";
    if (!raw.startsWith("=")) {
      if (raw.startsWith("'")) return raw.slice(1);
      return raw.trim() !== "" && Number.isFinite(Number(raw))
        ? Number(raw)
        : raw;
    }
    visiting.add(id);
    try {
      const v = evaluate(parse(raw.slice(1)), sheetId);
      if (Array.isArray(v)) throw new FormulaError("#VALUE!");
      if (typeof v === "number" && !Number.isFinite(v))
        throw new FormulaError("#NUM!");
      cache.set(id, v);
      return v;
    } finally {
      visiting.delete(id);
    }
  }
  function evaluate(n: Node, sheetId: string): Value | Value[] {
    const scalar = (node: Node): Value => {
      const v = evaluate(node, sheetId);
      if (Array.isArray(v)) throw new FormulaError("#VALUE!");
      return v;
    };
    if (n.kind === "literal") return n.value;
    if (n.kind === "ref") {
      const sheet = n.sheet
        ? book.sheets.find(
            (s) => s.name.toLowerCase() === n.sheet!.toLowerCase(),
          )
        : book.sheets.find((s) => s.id === sheetId);
      if (!sheet) throw new FormulaError("#REF!");
      const a = point(n.key),
        b = n.end ? point(n.end) : a;
      if (!a || !b) throw new FormulaError("#REF!");
      if (!n.end) return cell(sheet.id, n.key);
      const out: Value[] = [];
      for (let r = Math.min(a.r, b.r); r <= Math.max(a.r, b.r); r++)
        for (let c = Math.min(a.c, b.c); c <= Math.max(a.c, b.c); c++)
          out.push(cell(sheet.id, address(r, c)));
      return out;
    }
    if (n.kind === "unary")
      return (n.op === "-" ? -1 : 1) * num(scalar(n.child));
    if (n.kind === "op") {
      const a = scalar(n.left),
        b = scalar(n.right);
      switch (n.op) {
        case "+":
          return num(a) + num(b);
        case "-":
          return num(a) - num(b);
        case "*":
          return num(a) * num(b);
        case "/":
          if (num(b) === 0) throw new FormulaError("#DIV/0!");
          return num(a) / num(b);
        case "^":
          return num(a) ** num(b);
        case "&":
          return String(a) + String(b);
        case "=":
          return String(a).toLowerCase() === String(b).toLowerCase();
        case "<>":
          return String(a).toLowerCase() !== String(b).toLowerCase();
        case "<":
          return a < b;
        case ">":
          return a > b;
        case "<=":
          return a <= b;
        case ">=":
          return a >= b;
      }
      throw new FormulaError("#ERROR!");
    }
    if (n.name === "IF") {
      if (n.args.length < 2 || n.args.length > 3)
        throw new FormulaError("#VALUE!");
      return scalar(n.args[0])
        ? scalar(n.args[1])
        : n.args[2]
          ? scalar(n.args[2])
          : false;
    }
    const args = n.args.flatMap((a) => evaluate(a, sheetId)),
      numbers = args.filter((v): v is number => typeof v === "number");
    switch (n.name) {
      case "SUM":
        return numbers.reduce((a, b) => a + b, 0);
      case "AVERAGE":
        if (!numbers.length) throw new FormulaError("#DIV/0!");
        return numbers.reduce((a, b) => a + b, 0) / numbers.length;
      case "MIN":
        return numbers.length ? Math.min(...numbers) : 0;
      case "MAX":
        return numbers.length ? Math.max(...numbers) : 0;
      case "COUNT":
        return numbers.length;
      case "COUNTA":
        return args.filter((v) => v !== "").length;
      case "ABS":
        if (args.length !== 1) throw new FormulaError("#VALUE!");
        return Math.abs(num(args[0]));
      case "ROUND": {
        if (args.length < 1 || args.length > 2)
          throw new FormulaError("#VALUE!");
        const scale = 10 ** num(args[1] ?? 0);
        return Math.round((num(args[0]) + Number.EPSILON) * scale) / scale;
      }
      case "AND":
        return args.every(Boolean);
      case "OR":
        return args.some(Boolean);
      case "NOT":
        if (args.length !== 1) throw new FormulaError("#VALUE!");
        return !args[0];
      case "CONCAT":
        return args.join("");
      default:
        throw new FormulaError("#NAME?");
    }
  }
  return (sheetId: string, key: string): Value => {
    try {
      return cell(sheetId, key);
    } catch (e) {
      return e instanceof FormulaError ? e.message : "#ERROR!";
    }
  };
}

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { flushSync } from "react-dom";
import {
  address,
  bounds,
  colName,
  display,
  point,
  MAX_COLS,
  MAX_ROWS,
  type Book,
  type Point,
  type Selection,
  type Sheet,
} from "../lib/model";
import { calculator } from "../lib/formula";
import Papa from "papaparse";
type Props = {
  book: Book;
  sheet: Sheet;
  selection: Selection;
  select: (p: Point, extend?: boolean) => void;
  setRange: (s: Selection) => void;
  write: (values: Record<string, string>) => void;
  filter: string;
  zoom: number;
  readonly: boolean;
  undo: () => void;
  redo: () => void;
};
export default function Grid(p: Props) {
  const { book, sheet, selection, select, write } = p,
    calc = useMemo(() => calculator(book), [book]),
    box = bounds(selection),
    [edit, setEdit] = useState<{ key: string; value: string } | null>(null),
    [printing, setPrinting] = useState(false),
    [windowStart, setWindowStart] = useState(0),
    [windowCount, setWindowCount] = useState(50),
    drag = useRef(false),
    root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true)),
      after = () => setPrinting(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const scale = p.zoom / 100,
      height = 28 * scale,
      top = selection.start.r * height;
    if (top < el.scrollTop) el.scrollTop = top;
    if (top > el.scrollTop + el.clientHeight - 2 * height)
      el.scrollTop = top - el.clientHeight + 2 * height;
    const left =
      Array.from(
        { length: selection.start.c },
        (_, c) => sheet.widths[colName(c)] || 112,
      ).reduce((a, b) => a + b, 42) * scale;
    if (left < el.scrollLeft) el.scrollLeft = left - 42;
    if (left + 112 > el.scrollLeft + el.clientWidth)
      el.scrollLeft = left - el.clientWidth + 160;
  }, [selection.start.r, selection.start.c, p.zoom, sheet.widths]);
  const rows = useMemo(
    () =>
      Array.from({ length: sheet.rows }, (_, r) => r).filter(
        (r) =>
          !p.filter ||
          Array.from({ length: sheet.cols }, (_, c) =>
            String(calc(sheet.id, address(r, c))).toLocaleLowerCase(),
          ).some((v) => v.includes(p.filter.toLocaleLowerCase())),
      ),
    [sheet, p.filter, calc],
  );
  const go = (r: number, c: number, extend = false) => {
    const target = {
      r: Math.max(0, Math.min(sheet.rows - 1, r)),
      c: Math.max(0, Math.min(sheet.cols - 1, c)),
    };
    select(target, extend);
    const index = rows.indexOf(target.r),
      height = (28 * p.zoom) / 100;
    if (root.current && index >= 0) {
      const top = index * height;
      if (top < root.current.scrollTop) root.current.scrollTop = top;
      if (top > root.current.scrollTop + root.current.clientHeight - 2 * height)
        root.current.scrollTop = top - root.current.clientHeight + 2 * height;
      const left =
        (Array.from(
          { length: target.c },
          (_, c) => sheet.widths[colName(c)] || 112,
        ).reduce((a, b) => a + b, 42) *
          p.zoom) /
        100;
      if (left < root.current.scrollLeft) root.current.scrollLeft = left - 42;
      if (left + 112 > root.current.scrollLeft + root.current.clientWidth)
        root.current.scrollLeft = left - root.current.clientWidth + 160;
    }
  };
  const finish = (move?: string) => {
    if (!edit) return;
    write({ [edit.key]: edit.value });
    setEdit(null);
    if (move)
      go(
        selection.start.r + (move === "Enter" ? 1 : 0),
        selection.start.c + (move === "Tab" ? 1 : 0),
      );
    root.current?.focus();
  };
  function key(e: KeyboardEvent) {
    if (edit) return;
    const { r, c } = selection.end;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && ["z", "y"].includes(e.key.toLowerCase())) {
      e.preventDefault();
      if (!p.readonly)
        (e.key.toLowerCase() === "y" || e.shiftKey ? p.redo : p.undo)();
      return;
    }
    if (ctrl && e.key.toLowerCase() === "a") {
      e.preventDefault();
      p.setRange({
        start: { r: 0, c: 0 },
        end: { r: sheet.rows - 1, c: sheet.cols - 1 },
      });
      return;
    }
    if (
      [
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Tab",
        "Enter",
        "Home",
      ].includes(e.key)
    ) {
      e.preventDefault();
      if (e.key === "Enter" && !p.readonly) {
        const k = address(selection.start.r, selection.start.c);
        setEdit({ key: k, value: sheet.cells[k]?.raw || "" });
        return;
      }
      go(
        e.key === "Home" && ctrl
          ? 0
          : r + (e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0),
        e.key === "Home"
          ? 0
          : c +
              (e.key === "ArrowRight" || (e.key === "Tab" && !e.shiftKey)
                ? 1
                : e.key === "ArrowLeft" || (e.key === "Tab" && e.shiftKey)
                  ? -1
                  : 0),
        e.shiftKey && e.key !== "Tab",
      );
      return;
    }
    if (p.readonly) return;
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      const values: Record<string, string> = {};
      for (let r = box.r1; r <= box.r2; r++)
        for (let c = box.c1; c <= box.c2; c++) values[address(r, c)] = "";
      write(values);
    } else if (e.key === "F2") {
      e.preventDefault();
      const k = address(r, c);
      setEdit({ key: k, value: sheet.cells[k]?.raw || "" });
    } else if (!ctrl && !e.altKey && e.key.length === 1) {
      e.preventDefault();
      setEdit({
        key: address(selection.start.r, selection.start.c),
        value: e.key,
      });
    }
  }
  const used = printing
      ? Object.keys(sheet.cells)
          .filter((k) => sheet.cells[k].raw)
          .map((k) => point(k)!)
      : [],
    lastPrintRow = printing ? Math.max(0, ...used.map((x) => x.r)) : 0,
    viewCols = printing ? Math.max(1, ...used.map((x) => x.c + 1)) : sheet.cols;
  const start = printing
      ? 0
      : Math.min(windowStart, Math.max(0, rows.length - windowCount)),
    visible = printing
      ? rows.filter((r) => r <= lastPrintRow)
      : rows.slice(start, start + windowCount),
    scale = p.zoom / 100;
  return (
    <div
      className="grid-scroll"
      ref={root}
      role="region"
      aria-label="Hoja de cálculo. Enter para editar, flechas para navegar"
      tabIndex={0}
      onKeyDown={key}
      onScroll={(e) => {
        setWindowStart(
          Math.max(0, Math.floor(e.currentTarget.scrollTop / (28 * scale)) - 8),
        );
        setWindowCount(
          Math.ceil(e.currentTarget.clientHeight / (28 * scale)) + 16,
        );
      }}
      onPointerUp={() => {
        drag.current = false;
      }}
      onPointerLeave={() => {
        drag.current = false;
      }}
      onCopy={(e) => {
        if (edit) return;
        const data = [];
        for (let r = box.r1; r <= box.r2; r++) {
          const row = [];
          for (let c = box.c1; c <= box.c2; c++)
            row.push(calc(sheet.id, address(r, c)));
          data.push(row);
        }
        e.clipboardData.setData(
          "text/plain",
          Papa.unparse(data, { delimiter: "\t" }),
        );
        e.preventDefault();
      }}
      onPaste={(e) => {
        if (edit || p.readonly) return;
        e.preventDefault();
        const data = Papa.parse<string[]>(
          e.clipboardData.getData("text/plain"),
          { delimiter: "\t", skipEmptyLines: false },
        ).data;
        if (data.length > MAX_ROWS || data.some((r) => r.length > MAX_COLS))
          return;
        const values: Record<string, string> = {};
        data.forEach((row, r) =>
          row.forEach((v, c) => {
            if (
              selection.start.r + r < sheet.rows &&
              selection.start.c + c < sheet.cols
            )
              values[address(selection.start.r + r, selection.start.c + c)] =
                v.slice(0, 32767);
          }),
        );
        write(values);
      }}
    >
      <table
        role="grid"
        aria-label={sheet.name}
        aria-rowcount={sheet.rows + 1}
        aria-colcount={sheet.cols + 1}
        style={{ "--scale": scale } as CSSProperties}
      >
        <colgroup>
          <col style={{ width: 42 * scale }} />
          {Array.from({ length: viewCols }, (_, c) => (
            <col
              key={c}
              style={{ width: (sheet.widths[colName(c)] || 112) * scale }}
            />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th
              className="corner"
              onClick={() =>
                p.setRange({
                  start: { r: 0, c: 0 },
                  end: { r: sheet.rows - 1, c: sheet.cols - 1 },
                })
              }
              aria-label="Seleccionar todo"
            >
              ◢
            </th>
            {Array.from({ length: viewCols }, (_, c) => (
              <th
                key={c}
                className={c >= box.c1 && c <= box.c2 ? "header-selected" : ""}
                scope="col"
                onClick={() =>
                  p.setRange({
                    start: { r: 0, c },
                    end: { r: sheet.rows - 1, c },
                  })
                }
              >
                {colName(c)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {start > 0 && (
            <tr aria-hidden="true" style={{ height: start * 28 * scale }}>
              <td colSpan={sheet.cols + 1} />
            </tr>
          )}
          {visible.map((r) => (
            <tr key={r} aria-rowindex={r + 2}>
              <th
                scope="row"
                className={r >= box.r1 && r <= box.r2 ? "header-selected" : ""}
                onClick={() =>
                  p.setRange({
                    start: { r, c: 0 },
                    end: { r, c: sheet.cols - 1 },
                  })
                }
              >
                {r + 1}
              </th>
              {Array.from({ length: viewCols }, (_, c) => {
                const k = address(r, c),
                  cell = sheet.cells[k],
                  s = cell?.style,
                  value = calc(sheet.id, k),
                  active = r === selection.start.r && c === selection.start.c,
                  selected =
                    r >= box.r1 && r <= box.r2 && c >= box.c1 && c <= box.c2;
                return (
                  <td
                    key={c}
                    role="gridcell"
                    aria-label={k}
                    aria-selected={selected}
                    data-cell={k}
                    className={`${selected ? "selected" : ""} ${active ? "active" : ""} ${typeof value === "number" ? "numeric" : ""} ${String(value).startsWith("#") ? "cell-error" : ""}`}
                    style={{
                      fontWeight: s?.bold ? 700 : undefined,
                      fontStyle: s?.italic ? "italic" : undefined,
                      textDecoration: s?.underline ? "underline" : undefined,
                      color: s?.color,
                      backgroundColor: s?.fill,
                      textAlign: s?.align,
                      fontSize: s?.size ? s.size * scale : undefined,
                    }}
                    onPointerDown={(e) => {
                      if (edit && edit.key !== k) finish();
                      drag.current = true;
                      select({ r, c }, e.shiftKey);
                      root.current?.focus();
                    }}
                    onPointerEnter={() => {
                      if (drag.current) select({ r, c }, true);
                    }}
                    onDoubleClick={() => {
                      if (!p.readonly)
                        setEdit({ key: k, value: cell?.raw || "" });
                    }}
                  >
                    {edit?.key === k ? (
                      <input
                        aria-label={`Editar ${k}`}
                        onPointerDown={(e) => e.stopPropagation()}
                        autoFocus
                        value={edit.value}
                        maxLength={32767}
                        onChange={(e) =>
                          setEdit({ ...edit, value: e.target.value })
                        }
                        onBlur={() => finish()}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === "Enter" || e.key === "Tab") {
                            e.preventDefault();
                            finish(e.key);
                          }
                          if (e.key === "Escape") {
                            e.preventDefault();
                            setEdit(null);
                            root.current?.focus();
                          }
                        }}
                      />
                    ) : (
                      <span>{display(value, s)}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
          {!printing && start + visible.length < rows.length && (
            <tr
              aria-hidden="true"
              style={{
                height: (rows.length - start - visible.length) * 28 * scale,
              }}
            >
              <td colSpan={sheet.cols + 1} />
            </tr>
          )}
        </tbody>
      </table>
      {!rows.length && (
        <div className="empty-filter">
          No hay filas que coincidan con el filtro.
        </div>
      )}
    </div>
  );
}

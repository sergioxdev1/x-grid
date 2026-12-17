import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownAZ,
  ArrowUpAZ,
  BarChart3,
  Bold,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Copy,
  Download,
  FilePlus2,
  FolderOpen,
  Grid2X2,
  HelpCircle,
  History,
  Italic,
  Menu,
  Plus,
  Printer,
  Redo2,
  Search,
  ShieldCheck,
  Star,
  Table2,
  Trash2,
  Underline,
  Undo2,
  Upload,
  Wifi,
  WifiOff,
  X,
  type LucideIcon,
} from "lucide-react";
import Grid from "./components/Grid";
import Modal from "./components/Modal";
import { useLibrary } from "./hooks/useLibrary";
import { usePWA } from "./hooks/usePWA";
import {
  address,
  bounds,
  colName,
  display,
  MAX_COLS,
  MAX_ROWS,
  newBook,
  newSheet,
  point,
  selectedKeys,
  uid,
  type Book,
  type CellStyle,
  type Selection,
  type Sheet,
} from "./lib/model";
import { calculator } from "./lib/formula";
import {
  download,
  exportBackup,
  exportCSV,
  exportXLSX,
  importFile,
} from "./lib/files";
import { snapshot, versions, type Revision } from "./lib/storage";
import Papa from "papaparse";
function Tool({
  icon: Icon,
  label,
  onClick,
  active,
  disabled,
  children,
}: {
  icon?: LucideIcon;
  label: string;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`tool ${active ? "is-active" : ""}`}
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      disabled={disabled}
    >
      {Icon && <Icon size={17} />} {children}
    </button>
  );
}
const originSelection: Selection = {
  start: { r: 0, c: 0 },
  end: { r: 0, c: 0 },
};
type Dialog =
  | "new"
  | "help"
  | "install"
  | "renameSheet"
  | "deleteSheet"
  | "history"
  | "chart"
  | null;
export default function App() {
  const store = useLibrary(),
    pwa = usePWA(),
    { library, setLibrary } = store;
  const [activeId, setActiveId] = useState(""),
    [sheetId, setSheetId] = useState(""),
    [selection, setSelection] = useState<Selection>(originSelection),
    [sidebar, setSidebar] = useState(false),
    [section, setSection] = useState<"all" | "starred" | "trash">("all"),
    [search, setSearch] = useState(""),
    [ribbon, setRibbon] = useState("Inicio"),
    [modal, setModal] = useState<Dialog>(null),
    [toast, setToast] = useState(""),
    [busy, setBusy] = useState(false),
    [zoom, setZoom] = useState(100),
    [filter, setFilter] = useState(""),
    [showFilter, setShowFilter] = useState(false),
    [find, setFind] = useState(""),
    [showFind, setShowFind] = useState(false),
    [formula, setFormula] = useState<string | null>(null),
    [sheetName, setSheetName] = useState(""),
    [revisions, setRevisions] = useState<Revision[]>([]),
    [historyTick, setHistoryTick] = useState(0);
  const formulaCancel = useRef(false),
    fileInput = useRef<HTMLInputElement>(null),
    undoRef = useRef<Record<string, Book[]>>({}),
    redoRef = useRef<Record<string, Book[]>>({});
  const books = library.books.filter((b) =>
      section === "trash"
        ? !!b.deletedAt
        : !b.deletedAt && (section !== "starred" || b.starred),
    ),
    book = books.find((b) => b.id === activeId) ?? books[0],
    sheet = book?.sheets.find((s) => s.id === sheetId) ?? book?.sheets[0];
  const readonly = store.locked || !store.ready || !!book?.deletedAt,
    b = bounds(selection),
    key = address(selection.start.r, selection.start.c),
    cell = sheet?.cells[key],
    style = cell?.style || {},
    calc = useMemo(() => (book ? calculator(book) : () => ""), [book]),
    rangeKeys = useMemo(() => selectedKeys(selection), [selection]),
    numeric = sheet
      ? rangeKeys
          .map((k) => calc(sheet.id, k))
          .filter((v): v is number => typeof v === "number")
      : [],
    sum = numeric.reduce((a, v) => a + v, 0);
  const notify = (message: string) => setToast(message);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 6500);
    return () => clearTimeout(timer);
  }, [toast]);
  function chooseBook(id: string) {
    setActiveId(id);
    setSheetId("");
    setSelection(originSelection);
    setFilter("");
    setFormula(null);
    setSidebar(false);
  }
  function commit(change: (book: Book, sheet: Sheet) => void) {
    if (!book || !sheet || readonly) return;
    const next = structuredClone(book);
    change(
      next,
      next.sheets.find((s) => s.id === sheet.id)!,
    );
    next.updatedAt = new Date().toISOString();
    if (
      next.sheets.reduce((n, s) => n + Object.keys(s.cells).length, 0) > 100000
    ) {
      notify(
        "El libro admite 100,000 celdas con contenido o formato. Reduce el rango.",
      );
      return;
    }
    (undoRef.current[book.id] ??= []).push(book);
    if (undoRef.current[book.id].length > 50) undoRef.current[book.id].shift();
    redoRef.current[book.id] = [];
    setLibrary((current) => ({
      ...current,
      books: current.books.map((item) => (item.id === next.id ? next : item)),
    }));
    setHistoryTick((x) => x + 1);
  }
  function meta(id: string, patch: Partial<Book>) {
    if (readonly) return;
    setLibrary((current) => ({
      ...current,
      books: current.books.map((item) =>
        item.id === id
          ? { ...item, ...patch, updatedAt: new Date().toISOString() }
          : item,
      ),
    }));
  }
  function historyMove(redo = false) {
    if (!book || readonly) return;
    const from = redo ? redoRef : undoRef,
      to = redo ? undoRef : redoRef,
      next = from.current[book.id]?.pop();
    if (!next) return;
    (to.current[book.id] ??= []).push(book);
    setLibrary((current) => ({
      ...current,
      books: current.books.map((item) =>
        item.id === next.id
          ? { ...next, updatedAt: new Date().toISOString() }
          : item,
      ),
    }));
    setHistoryTick((x) => x + 1);
  }
  function write(values: Record<string, string>) {
    commit((_book, sheet) => {
      for (const [k, raw] of Object.entries(values)) {
        const p = point(k);
        if (p && p.r < sheet.rows && p.c < sheet.cols) {
          const previous = sheet.cells[k];
          if (raw || previous?.style)
            sheet.cells[k] = { ...previous, raw: raw.slice(0, 32767) };
          else delete sheet.cells[k];
        }
      }
    });
  }
  function format(patch: CellStyle) {
    commit((_book, sheet) => {
      for (const k of rangeKeys)
        sheet.cells[k] = {
          raw: sheet.cells[k]?.raw || "",
          style: { ...sheet.cells[k]?.style, ...patch },
        };
    });
  }
  function chooseSheet(id: string) {
    setSheetId(id);
    setSelection(originSelection);
    setFilter("");
    setFormula(null);
  }
  function addBook(template: string) {
    if (readonly && store.ready) return;
    if (library.books.length >= 100) {
      notify(
        "La biblioteca admite 100 libros. Exporta una copia para archivar.",
      );
      return;
    }
    const created = newBook(template);
    setLibrary((current) => ({
      ...current,
      books: [created, ...current.books],
    }));
    setSection("all");
    chooseBook(created.id);
    setModal(null);
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      notify(
        e instanceof Error ? e.message : "No se pudo completar la operación.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function load(file: File) {
    await run(async () => {
      const imported = await importFile(file);
      if (library.books.length + imported.length > 100)
        throw new Error("La biblioteca admite un máximo de 100 libros.");
      setLibrary((current) => ({
        ...current,
        books: [...imported, ...current.books],
      }));
      setSection("all");
      chooseBook(imported[0]?.id || "");
      notify(
        file.name.endsWith(".xlsx")
          ? "XLSX importado. Revisa las fórmulas y el formato; no se importan gráficos, macros ni combinaciones."
          : "Importación completada. Se conservaron tus libros actuales.",
      );
    });
  }
  function addSheet() {
    if (!book || book.sheets.length >= 20) {
      notify("Cada libro admite hasta 20 hojas.");
      return;
    }
    let i = 1;
    while (book.sheets.some((s) => s.name === `Hoja ${i}`)) i++;
    const next = newSheet(`Hoja ${i}`);
    commit((book) => book.sheets.push(next));
    chooseSheet(next.id);
  }
  function renameSheet() {
    const name = sheetName.trim();
    if (!name || name.length > 31 || /[\\/?*[\]:!']/.test(name)) {
      notify("Usa de 1 a 31 caracteres, sin \\ / ? * [ ] : ! ni apóstrofos.");
      return;
    }
    if (
      book?.sheets.some(
        (s) =>
          s.id !== sheet?.id && s.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      notify("Ya hay una hoja con ese nombre.");
      return;
    }
    const old = sheet?.name || "";
    commit((book, sheet) => {
      sheet.name = name;
      const quoted = "'" + old + "'!",
        plain = old + "!";
      for (const s of book.sheets)
        for (const cell of Object.values(s.cells))
          if (cell.raw.startsWith("="))
            cell.raw = replaceSheetReferences(
              cell.raw,
              quoted,
              plain,
              "'" + name + "'!",
            );
    });
    setModal(null);
  }
  function duplicateSheet() {
    if (!sheet || !book || book.sheets.length >= 20) return;
    const next = structuredClone(sheet);
    next.id = uid();
    let i = 2;
    next.name = sheet.name.slice(0, 25) + " (2)";
    while (book.sheets.some((s) => s.name === next.name))
      next.name = sheet.name.slice(0, 24) + ` (${++i})`;
    commit((book) => book.sheets.push(next));
    chooseSheet(next.id);
  }
  function sort(desc = false) {
    if (!sheet) return;
    if (b.r1 === b.r2) {
      notify("Selecciona un rango de dos o más filas para ordenar.");
      return;
    }
    const rows = Array.from({ length: b.r2 - b.r1 + 1 }, (_, i) => i + b.r1),
      col = selection.start.c;
    rows.sort((a, z) => {
      const x = calc(sheet.id, address(a, col)),
        y = calc(sheet.id, address(z, col));
      return (
        (typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y), "es", { numeric: true })) *
        (desc ? -1 : 1)
      );
    });
    commit((_book, s) => {
      const copy = structuredClone(s.cells);
      rows.forEach((old, r) => {
        for (let c = b.c1; c <= b.c2; c++) {
          const dest = address(b.r1 + r, c),
            source = copy[address(old, c)];
          if (source) s.cells[dest] = source;
          else delete s.cells[dest];
        }
      });
    });
    notify(
      "Rango ordenado por la columna activa. Las referencias de fórmulas se conservan literalmente.",
    );
  }
  async function copy() {
    if (!sheet) return;
    const data = [];
    for (let r = b.r1; r <= b.r2; r++) {
      const row = [];
      for (let c = b.c1; c <= b.c2; c++)
        row.push(calc(sheet.id, address(r, c)));
      data.push(row);
    }
    try {
      await navigator.clipboard.writeText(
        Papa.unparse(data, { delimiter: "\t" }),
      );
      notify("Rango copiado.");
    } catch {
      notify("Selecciona la hoja y usa Ctrl+C para copiar.");
    }
  }
  async function paste() {
    try {
      const text = await navigator.clipboard.readText(),
        data = Papa.parse<string[]>(text, { delimiter: "\t" }).data;
      if (data.length > MAX_ROWS || data.some((r) => r.length > MAX_COLS))
        throw new Error("El rango supera los límites de la hoja.");
      const values: Record<string, string> = {};
      data.forEach((row, r) =>
        row.forEach((v, c) => {
          values[address(selection.start.r + r, selection.start.c + c)] = v;
        }),
      );
      write(values);
    } catch (e) {
      notify(
        e instanceof Error && e.message.includes("límites")
          ? e.message
          : "Haz clic en la hoja y usa Ctrl+V para pegar.",
      );
    }
  }
  function findNext() {
    if (!sheet || !find) return;
    const matches = Object.keys(sheet.cells)
      .filter((k) =>
        String(calc(sheet.id, k)).toLowerCase().includes(find.toLowerCase()),
      )
      .sort((a, b) => {
        const x = point(a)!,
          y = point(b)!;
        return x.r - y.r || x.c - y.c;
      });
    if (!matches.length) {
      notify("No se encontraron coincidencias.");
      return;
    }
    const index = matches.indexOf(key),
      next = point(matches[(index + 1) % matches.length])!;
    setSelection({ start: next, end: next });
    notify(
      `${matches.length} coincidencia(s). Celda ${address(next.r, next.c)}.`,
    );
  }
  function exportCurrent(type: "xlsx" | "csv" | "xgrid") {
    if (!book || !sheet) return;
    void run(async () => {
      if (type === "xlsx") await exportXLSX(book);
      else if (type === "csv") exportCSV(book, sheet);
      else
        download(
          JSON.stringify({ version: 1, books: [book] }, null, 2),
          book.title + ".xgrid",
          "application/json",
        );
      notify("Archivo preparado para descargar.");
    });
  }
  async function openHistory() {
    if (!book) return;
    await run(async () => {
      setRevisions(await versions(book.id));
      setModal("history");
    });
  }
  async function saveVersion() {
    if (!book) return;
    await run(async () => {
      await store.flush();
      await snapshot(book);
      setRevisions(await versions(book.id));
      notify("Versión guardada en este dispositivo.");
    });
  }
  async function restoreVersion(revision: Revision) {
    if (!book) return;
    await run(async () => {
      await snapshot(book);
      const next = {
        ...structuredClone(revision.book),
        id: book.id,
        updatedAt: new Date().toISOString(),
      };
      commit((target) => Object.assign(target, next));
      setSheetId("");
      setSelection(originSelection);
      setModal(null);
      notify("Versión restaurada. También conservamos la anterior.");
    });
  }
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void store.flush().catch(() => {});
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setShowFind(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [store]);
  const tabs = ["Archivo", "Inicio", "Insertar", "Datos", "Vista"];
  return (
    <div className="app" data-history={historyTick}>
      <input
        hidden
        type="file"
        accept=".xlsx,.csv,.tsv,.xgrid"
        ref={fileInput}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void load(file);
          e.target.value = "";
        }}
      />
      {sidebar && (
        <button
          className="sidebar-scrim"
          aria-label="Cerrar biblioteca"
          onClick={() => setSidebar(false)}
        />
      )}
      <aside className={`sidebar ${sidebar ? "open" : ""}`}>
        <a className="brand suite-brand" href="./" aria-label="X Grid inicio">
          <img
            className="suite-brand__icon"
            src="./x-grid.svg"
            alt=""
            width="50"
            height="50"
          />
          <div className="suite-brand__copy">
            <strong className="suite-brand__name">X Grid</strong>
            <span className="suite-brand__caption">PIXCOMP OPEN SUITE</span>
          </div>
        </a>
        <button
          className="new-button"
          onClick={() => setModal("new")}
          disabled={!store.ready || store.locked}
        >
          <Plus size={19} /> Nuevo libro <span>+</span>
        </button>
        <label className="library-search">
          <Search size={16} />
          <input
            aria-label="Buscar libros"
            placeholder="Buscar en tus libros"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <nav className="library-nav" aria-label="Biblioteca">
          <button
            className={section === "all" ? "chosen" : ""}
            onClick={() => {
              setSection("all");
              chooseBook("");
            }}
          >
            <FolderOpen size={17} /> Mis libros{" "}
            <span>{library.books.filter((b) => !b.deletedAt).length}</span>
          </button>
          <button
            className={section === "starred" ? "chosen" : ""}
            onClick={() => {
              setSection("starred");
              chooseBook("");
            }}
          >
            <Star size={17} /> Favoritos
          </button>
          <button
            className={section === "trash" ? "chosen" : ""}
            onClick={() => {
              setSection("trash");
              chooseBook("");
            }}
          >
            <Trash2 size={17} /> Papelera
          </button>
        </nav>
        <div className="library-heading">
          {section === "trash" ? "PAPELERA" : "EN ESTE DISPOSITIVO"}
          <span>LOCAL</span>
        </div>
        <div className="book-list">
          {books
            .filter((b) => b.title.toLowerCase().includes(search.toLowerCase()))
            .map((item) => (
              <div
                className={`book-item ${book?.id === item.id ? "current" : ""}`}
                key={item.id}
              >
                <button
                  className="book-open"
                  onClick={() => chooseBook(item.id)}
                >
                  <span className="book-icon">
                    <Table2 size={18} />
                  </span>
                  <span>
                    <strong>{item.title || "Libro sin título"}</strong>
                    <small>
                      {new Date(item.updatedAt).toLocaleDateString("es-MX", {
                        day: "numeric",
                        month: "short",
                      })}{" "}
                      · {item.sheets.length}{" "}
                      {item.sheets.length === 1 ? "hoja" : "hojas"}
                    </small>
                  </span>
                </button>
                {!item.deletedAt && (
                  <button
                    className={`favorite ${item.starred ? "starred" : ""}`}
                    aria-label={`Favorito: ${item.title}`}
                    onClick={() => meta(item.id, { starred: !item.starred })}
                    disabled={readonly}
                  >
                    <Star
                      size={14}
                      fill={item.starred ? "currentColor" : "none"}
                    />
                  </button>
                )}
              </div>
            ))}
          {!books.length && (
            <p className="muted empty-library">Aquí aparecerán tus libros.</p>
          )}
        </div>
        <div className="local-card">
          <ShieldCheck size={18} />
          <div>
            <strong>Tus datos, contigo.</strong>
            <span>Guardado privado en tu navegador.</span>
          </div>
        </div>
        <footer>
          <button
            onClick={() => fileInput.current?.click()}
            disabled={!store.ready || store.locked || busy}
          >
            <Upload size={16} /> Importar archivo
          </button>
          <button onClick={() => setModal("install")}>
            <Download size={16} /> Instalar aplicación
          </button>
          <button onClick={() => setModal("help")}>
            <HelpCircle size={16} /> Ayuda y acerca de <span>v1.0</span>
          </button>
          <a
            className="powered suite-credit"
            href="https://pixcomp.com/"
            target="_blank"
            rel="noreferrer"
          >
            <span>Powered by</span>
            <img src="./pixcomp.svg" alt="Pixcomp" width="80" height="19" />
          </a>
        </footer>
      </aside>
      <main className="workspace">
        <header className="topbar">
          <button
            className="mobile-menu"
            aria-label="Abrir biblioteca"
            onClick={() => setSidebar(true)}
          >
            <Menu size={21} />
          </button>
          <div className="document-icon">
            <Grid2X2 size={21} />
          </div>
          <div className="document-title">
            <input
              aria-label="Nombre del libro"
              value={book?.title || ""}
              disabled={readonly || !book}
              maxLength={200}
              placeholder="Tus hojas de cálculo"
              onChange={(e) => meta(book!.id, { title: e.target.value })}
            />
            <span
              className={store.status.startsWith("Error") ? "save-error" : ""}
            >
              <Check size={12} />
              {store.status}
            </span>
          </div>
          <div
            className="connection"
            title={pwa.online ? "Con conexión" : "Sin conexión"}
          >
            {pwa.online ? <Wifi size={14} /> : <WifiOff size={14} />}
            <span>
              {pwa.offlineReady
                ? "Disponible offline"
                : pwa.online
                  ? "En línea"
                  : "Sin conexión"}
            </span>
          </div>
          <button
            className="export-button"
            disabled={!book || busy}
            onClick={() => exportCurrent("xlsx")}
          >
            <Download size={16} /> Exportar <ChevronDown size={13} />
          </button>
        </header>
        {pwa.needRefresh && (
          <div className="update-banner">
            Hay una nueva versión.{" "}
            <button
              disabled={readonly}
              onClick={() =>
                void run(async () => {
                  await store.flush();
                  await pwa.updateServiceWorker(true);
                })
              }
            >
              Guardar y actualizar
            </button>
          </div>
        )}
        {store.locked && (
          <div className="warning" role="alert">
            X Grid está abierto en otra pestaña. Ciérrala y recarga esta página
            para editar.
          </div>
        )}
        {store.loadError && (
          <div className="warning" role="alert">
            No se puede acceder a IndexedDB. Habilita el almacenamiento del
            sitio y recarga la página.
          </div>
        )}
        {book?.deletedAt && (
          <div className="warning">
            Este libro está en la papelera.{" "}
            <button
              onClick={() => {
                setLibrary((current) => ({
                  ...current,
                  books: current.books.map((x) =>
                    x.id === book.id ? { ...x, deletedAt: null } : x,
                  ),
                }));
                setSection("all");
                chooseBook(book.id);
              }}
            >
              Restaurar libro
            </button>
          </div>
        )}
        <div className="ribbon-tabs" role="tablist" aria-label="Herramientas">
          {tabs.map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={ribbon === t}
              className={ribbon === t ? "active-tab" : ""}
              onClick={() => setRibbon(t)}
            >
              {t}
            </button>
          ))}
          <span className="ribbon-spacer" />
          <button
            className="help-tab"
            aria-label="Ayuda"
            onClick={() => setModal("help")}
          >
            <HelpCircle size={17} />
          </button>
        </div>
        <div className="ribbon-panel" role="tabpanel" aria-label={ribbon}>
          {ribbon === "Inicio" && (
            <>
              <div className="ribbon-group">
                <div className="group-content">
                  <button
                    className="large-tool"
                    disabled={readonly}
                    onClick={() => void paste()}
                  >
                    <Copy size={23} />
                    <span>Pegar</span>
                  </button>
                  <div className="stack">
                    <button disabled={!sheet} onClick={() => void copy()}>
                      <Copy size={14} /> Copiar
                    </button>
                    <button
                      disabled={readonly}
                      onClick={() =>
                        write(Object.fromEntries(rangeKeys.map((k) => [k, ""])))
                      }
                    >
                      <Trash2 size={14} /> Borrar
                    </button>
                  </div>
                </div>
                <small>Portapapeles</small>
              </div>
              <div className="ribbon-group">
                <div className="font-controls">
                  <select
                    aria-label="Tamaño de fuente"
                    value={style.size || 13}
                    disabled={readonly}
                    onChange={(e) => format({ size: +e.target.value })}
                  >
                    {[10, 11, 12, 13, 14, 16, 18, 24, 32].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <span className="font-label">Arial</span>
                </div>
                <div className="group-content">
                  <Tool
                    icon={Bold}
                    label="Negrita"
                    active={!!style.bold}
                    disabled={readonly}
                    onClick={() => format({ bold: !style.bold })}
                  />
                  <Tool
                    icon={Italic}
                    label="Cursiva"
                    active={!!style.italic}
                    disabled={readonly}
                    onClick={() => format({ italic: !style.italic })}
                  />
                  <Tool
                    icon={Underline}
                    label="Subrayado"
                    active={!!style.underline}
                    disabled={readonly}
                    onClick={() => format({ underline: !style.underline })}
                  />
                  <label className="color-tool" title="Color de texto">
                    A
                    <input
                      type="color"
                      aria-label="Color de texto"
                      value={style.color || "#243b30"}
                      disabled={readonly}
                      onChange={(e) => format({ color: e.target.value })}
                    />
                  </label>
                  <label
                    className="color-tool fill-tool"
                    title="Color de relleno"
                  >
                    ▰
                    <input
                      type="color"
                      aria-label="Color de relleno"
                      value={style.fill || "#e7f3df"}
                      disabled={readonly}
                      onChange={(e) => format({ fill: e.target.value })}
                    />
                  </label>
                </div>
                <small>Fuente</small>
              </div>
              <div className="ribbon-group">
                <div className="group-content">
                  <Tool
                    icon={AlignLeft}
                    label="Alinear a la izquierda"
                    active={style.align === "left"}
                    disabled={readonly}
                    onClick={() => format({ align: "left" })}
                  />
                  <Tool
                    icon={AlignCenter}
                    label="Centrar"
                    active={style.align === "center"}
                    disabled={readonly}
                    onClick={() => format({ align: "center" })}
                  />
                  <Tool
                    icon={AlignRight}
                    label="Alinear a la derecha"
                    active={style.align === "right"}
                    disabled={readonly}
                    onClick={() => format({ align: "right" })}
                  />
                </div>
                <small>Alineación</small>
              </div>
              <div className="ribbon-group">
                <select
                  aria-label="Formato de número"
                  value={style.format || "auto"}
                  disabled={readonly}
                  onChange={(e) =>
                    format({ format: e.target.value as CellStyle["format"] })
                  }
                >
                  <option value="auto">Automático</option>
                  <option value="number">Número</option>
                  <option value="currency">Moneda · MXN</option>
                  <option value="percent">Porcentaje</option>
                </select>
                <div className="group-content">
                  <Tool
                    label="Formato moneda"
                    disabled={readonly}
                    onClick={() => format({ format: "currency" })}
                  >
                    $
                  </Tool>
                  <Tool
                    label="Formato porcentaje"
                    disabled={readonly}
                    onClick={() => format({ format: "percent" })}
                  >
                    %
                  </Tool>
                  <Tool
                    label="Quitar formato"
                    disabled={readonly}
                    onClick={() =>
                      commit((_b, s) => {
                        for (const k of rangeKeys)
                          if (s.cells[k]) delete s.cells[k].style;
                      })
                    }
                  >
                    Normal
                  </Tool>
                </div>
                <small>Número</small>
              </div>
              <div className="ribbon-group">
                <div className="group-content">
                  <Tool
                    icon={Undo2}
                    label="Deshacer"
                    disabled={
                      readonly || !book || !undoRef.current[book.id]?.length
                    }
                    onClick={() => historyMove()}
                  />
                  <Tool
                    icon={Redo2}
                    label="Rehacer"
                    disabled={
                      readonly || !book || !redoRef.current[book.id]?.length
                    }
                    onClick={() => historyMove(true)}
                  />
                  <Tool
                    icon={Search}
                    label="Buscar en la hoja"
                    onClick={() => setShowFind((v) => !v)}
                  />
                </div>
                <small>Edición</small>
              </div>
            </>
          )}
          {ribbon === "Archivo" && (
            <>
              <div className="ribbon-group">
                <div className="group-content">
                  <button
                    className="large-tool"
                    disabled={!store.ready || store.locked}
                    onClick={() => setModal("new")}
                  >
                    <FilePlus2 />
                    <span>Nuevo</span>
                  </button>
                  <button
                    className="large-tool"
                    disabled={!store.ready || store.locked || busy}
                    onClick={() => fileInput.current?.click()}
                  >
                    <Upload />
                    <span>Importar</span>
                  </button>
                </div>
                <small>Libros</small>
              </div>
              <div className="ribbon-group">
                <div className="group-content">
                  {(["xlsx", "csv", "xgrid"] as const).map((t) => (
                    <button
                      key={t}
                      className="large-tool"
                      disabled={!book || busy}
                      onClick={() => exportCurrent(t)}
                    >
                      <Download size={21} />
                      <span>{t.toUpperCase()}</span>
                    </button>
                  ))}
                </div>
                <small>Exportar libro / CSV de hoja activa</small>
              </div>
              <div className="ribbon-group">
                <div className="group-content">
                  <button
                    className="large-tool"
                    disabled={!store.ready}
                    onClick={() => exportBackup(library)}
                  >
                    <ShieldCheck />
                    <span>Copia de todo</span>
                  </button>
                  <button
                    className="large-tool"
                    disabled={readonly}
                    onClick={() => void openHistory()}
                  >
                    <History />
                    <span>Versiones</span>
                  </button>
                  <button
                    className="large-tool"
                    disabled={!book}
                    onClick={() => window.print()}
                  >
                    <Printer />
                    <span>Imprimir</span>
                  </button>
                </div>
                <small>Conservar y compartir</small>
              </div>
              <div className="ribbon-group">
                <button
                  className="large-tool danger"
                  disabled={readonly}
                  onClick={() => {
                    if (book)
                      meta(book.id, { deletedAt: new Date().toISOString() });
                  }}
                >
                  <Trash2 />
                  <span>A la papelera</span>
                </button>
                <small>Recuperable</small>
              </div>
            </>
          )}
          {ribbon === "Insertar" && (
            <>
              <div className="ribbon-group">
                <div className="group-content">
                  <button
                    className="large-tool"
                    disabled={readonly}
                    onClick={addSheet}
                  >
                    <Plus />
                    <span>Nueva hoja</span>
                  </button>
                  <button
                    className="large-tool"
                    disabled={readonly}
                    onClick={() =>
                      commit((_b, s) => {
                        s.rows = Math.min(MAX_ROWS, s.rows + 100);
                      })
                    }
                  >
                    <Table2 />
                    <span>100 filas al final</span>
                  </button>
                  <button
                    className="large-tool"
                    disabled={readonly}
                    onClick={() =>
                      commit((_b, s) => {
                        s.cols = Math.min(MAX_COLS, s.cols + 1);
                      })
                    }
                  >
                    <Grid2X2 />
                    <span>Columna al final</span>
                  </button>
                </div>
                <small>Ampliar tu espacio</small>
              </div>
              <div className="ribbon-group">
                <button
                  className="large-tool"
                  disabled={!sheet}
                  onClick={() => setModal("chart")}
                >
                  <BarChart3 />
                  <span>Gráfico del rango</span>
                </button>
                <small>Primera columna: etiquetas · segunda: valores</small>
              </div>
              <div className="ribbon-group">
                <button
                  className="large-tool"
                  disabled={readonly}
                  onClick={() => {
                    if (b.r1 === b.r2) {
                      notify("Selecciona dos o más filas de una columna.");
                      return;
                    }
                    const row = b.r2 + 1;
                    if (sheet && row < MAX_ROWS) {
                      commit((_book, s) => {
                        s.rows = Math.max(s.rows, row + 1);
                        s.cells[address(row, b.c1)] = {
                          raw: `=SUM(${address(b.r1, b.c1)}:${address(b.r2, b.c1)})`,
                          style: { bold: true, fill: "#e7f3df" },
                        };
                      });
                      setSelection({
                        start: { r: row, c: b.c1 },
                        end: { r: row, c: b.c1 },
                      });
                    }
                  }}
                >
                  <span className="sigma">Σ</span>
                  <span>Autosuma</span>
                </button>
                <small>SUM / SUMA</small>
              </div>
            </>
          )}
          {ribbon === "Datos" && (
            <>
              <div className="ribbon-group">
                <div className="group-content">
                  <button
                    className="large-tool"
                    disabled={readonly}
                    onClick={() => sort()}
                  >
                    <ArrowDownAZ />
                    <span>Ordenar A → Z</span>
                  </button>
                  <button
                    className="large-tool"
                    disabled={readonly}
                    onClick={() => sort(true)}
                  >
                    <ArrowUpAZ />
                    <span>Ordenar Z → A</span>
                  </button>
                </div>
                <small>Ordenar el rango seleccionado</small>
              </div>
              <div className="ribbon-group">
                <button
                  className="large-tool"
                  onClick={() => setShowFilter((v) => !v)}
                >
                  <Search />
                  <span>Filtrar filas</span>
                </button>
                <small>Texto en cualquier columna</small>
              </div>
              <div className="ribbon-group">
                <label>
                  Ancho de columna{" "}
                  <select
                    aria-label="Ancho de columna"
                    value={sheet?.widths[colName(selection.start.c)] || 112}
                    disabled={readonly}
                    onChange={(e) =>
                      commit((_book, s) => {
                        for (let c = b.c1; c <= b.c2; c++)
                          s.widths[colName(c)] = +e.target.value;
                      })
                    }
                  >
                    {[80, 112, 150, 200, 240, 320, 400].map((n) => (
                      <option key={n} value={n}>
                        {n} px
                      </option>
                    ))}
                  </select>
                </label>
                <small>Columnas seleccionadas</small>
              </div>
            </>
          )}
          {ribbon === "Vista" && (
            <>
              <div className="ribbon-group">
                <label>
                  Zoom{" "}
                  <select
                    aria-label="Zoom de la hoja"
                    value={zoom}
                    onChange={(e) => setZoom(+e.target.value)}
                  >
                    {[75, 90, 100, 110, 125, 150].map((v) => (
                      <option value={v} key={v}>
                        {v}%
                      </option>
                    ))}
                  </select>
                </label>
                <small>Tamaño de visualización</small>
              </div>
              <div className="ribbon-group">
                <button
                  className="large-tool"
                  onClick={() => setShowFind((v) => !v)}
                >
                  <Search />
                  <span>Buscar</span>
                </button>
                <small>Ctrl + F</small>
              </div>
              <div className="ribbon-group">
                <button
                  className="large-tool"
                  onClick={() => setModal("install")}
                >
                  <Download />
                  <span>Instalar X Grid</span>
                </button>
                <small>Tu hoja, siempre a mano</small>
              </div>
              <div className="ribbon-group">
                <button className="large-tool" onClick={() => setModal("help")}>
                  <HelpCircle />
                  <span>Guía rápida</span>
                </button>
                <small>Atajos y fórmulas</small>
              </div>
            </>
          )}
        </div>
        {showFind && (
          <form
            className="findbar"
            onSubmit={(e) => {
              e.preventDefault();
              findNext();
            }}
          >
            <Search size={16} />
            <input
              autoFocus
              aria-label="Texto a buscar"
              placeholder="Buscar en esta hoja…"
              value={find}
              onChange={(e) => setFind(e.target.value)}
            />
            <button type="submit">Siguiente coincidencia</button>
            <button
              type="button"
              aria-label="Cerrar búsqueda"
              onClick={() => setShowFind(false)}
            >
              <X size={16} />
            </button>
          </form>
        )}
        {showFilter && (
          <div className="findbar">
            <Search size={16} />
            <input
              aria-label="Filtrar filas"
              placeholder="Mostrar solo filas que contengan…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            <button
              onClick={() => {
                setFilter("");
                setShowFilter(false);
              }}
            >
              Quitar filtro
            </button>
          </div>
        )}
        <div className="formula-bar">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const input = e.currentTarget.elements.namedItem(
                "address",
              ) as HTMLInputElement;
              const parts = input.value.toUpperCase().split(":"),
                a = point(parts[0]),
                z = point(parts[1] || parts[0]);
              if (
                a &&
                z &&
                sheet &&
                a.r < sheet.rows &&
                z.r < sheet.rows &&
                a.c < sheet.cols &&
                z.c < sheet.cols
              )
                setSelection({ start: a, end: z });
              else
                notify(
                  "Dirección fuera de la hoja. Agrega filas o columnas desde Insertar.",
                );
            }}
          >
            <input
              key={`${sheet?.id}-${key}-${selection.end.r}-${selection.end.c}`}
              name="address"
              aria-label="Ir a celda o rango"
              defaultValue={
                key +
                (rangeKeys.length > 1
                  ? ":" + address(selection.end.r, selection.end.c)
                  : "")
              }
            />
            <ChevronDown size={12} />
          </form>
          <span className="fx">ƒx</span>
          <input
            aria-label="Barra de fórmulas"
            placeholder="Escribe un valor o una fórmula, por ejemplo =SUM(A1:A5)"
            value={formula ?? cell?.raw ?? ""}
            disabled={readonly}
            maxLength={32767}
            onChange={(e) => setFormula(e.target.value)}
            onBlur={() => {
              if (!formulaCancel.current && formula !== null)
                write({ [key]: formula });
              formulaCancel.current = false;
              setFormula(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") {
                formulaCancel.current = true;
                setFormula(null);
                e.currentTarget.blur();
              }
            }}
          />
        </div>
        {book && sheet ? (
          <>
            <Grid
              key={sheet.id}
              book={book}
              sheet={sheet}
              selection={selection}
              select={(p, extend) => {
                setFormula(null);
                setSelection((old) => ({
                  start: extend ? old.start : p,
                  end: p,
                }));
              }}
              setRange={setSelection}
              write={write}
              filter={filter}
              zoom={zoom}
              readonly={readonly}
              undo={() => historyMove()}
              redo={() => historyMove(true)}
            />
            <div className="sheetbar">
              <div className="sheet-navigation">
                <ChevronLeft size={15} />
                <ChevronRight size={15} />
              </div>
              <div
                className="sheet-tabs"
                role="tablist"
                aria-label="Hojas del libro"
              >
                {book.sheets.map((s) => (
                  <button
                    role="tab"
                    aria-selected={s.id === sheet.id}
                    key={s.id}
                    onClick={() => chooseSheet(s.id)}
                    onDoubleClick={() => {
                      if (!readonly) {
                        setSheetName(s.name);
                        setModal("renameSheet");
                      }
                    }}
                    className={s.id === sheet.id ? "selected-sheet" : ""}
                  >
                    <Table2 size={14} />
                    {s.name}
                  </button>
                ))}
              </div>
              <button
                className="add-sheet"
                aria-label="Agregar hoja"
                disabled={readonly || book.sheets.length >= 20}
                onClick={addSheet}
              >
                <Plus size={18} />
              </button>
              <details className="sheet-options">
                <summary aria-label="Opciones de hoja">
                  <ChevronDown size={16} />
                </summary>
                <div>
                  <button
                    disabled={readonly}
                    onClick={() => {
                      setSheetName(sheet.name);
                      setModal("renameSheet");
                    }}
                  >
                    Renombrar hoja
                  </button>
                  <button
                    disabled={readonly || book.sheets.length >= 20}
                    onClick={duplicateSheet}
                  >
                    Duplicar hoja
                  </button>
                  <button
                    disabled={readonly || book.sheets.length <= 1}
                    onClick={() => setModal("deleteSheet")}
                  >
                    Eliminar hoja
                  </button>
                </div>
              </details>
            </div>
          </>
        ) : (
          <div className="welcome">
            <img src="./x-grid.svg" alt="X Grid" />
            <h1>Haz espacio para tus ideas.</h1>
            <p>Organiza, calcula y crea. Con conexión o sin ella.</p>
            <button
              className="primary"
              disabled={!store.ready || store.locked}
              onClick={() => setModal("new")}
            >
              Crear un libro
            </button>
          </div>
        )}
        <footer className="statusbar">
          <span className="ready-dot" /> <span>Listo</span>
          <span className="status-divider" />
          <span>
            {sheet ? `${sheet.rows} filas × ${sheet.cols} columnas` : "X Grid"}
          </span>
          <div className="selection-stats">
            {numeric.length > 0 && (
              <>
                <span>
                  Promedio: <strong>{display(sum / numeric.length)}</strong>
                </span>
                <span>
                  Recuento: <strong>{numeric.length}</strong>
                </span>
                <span>
                  Suma: <strong>{display(sum)}</strong>
                </span>
              </>
            )}
          </div>
          <span>{zoom}%</span>
        </footer>
      </main>
      {toast && (
        <div className="toast" role="status">
          <Check size={18} />
          {toast}
          <button aria-label="Cerrar aviso" onClick={() => setToast("")}>
            <X size={16} />
          </button>
        </div>
      )}
      {busy && (
        <div className="busy" role="status">
          Preparando archivo…
        </div>
      )}
      {modal && (
        <Modal
          title={
            {
              new: "Un nuevo comienzo",
              help: "Tu espacio para calcular",
              install: "X Grid, siempre contigo",
              renameSheet: "Renombrar hoja",
              deleteSheet: "Eliminar hoja",
              history: "Versiones de este libro",
              chart: "Una mirada a tus datos",
            }[modal]
          }
          onClose={() => setModal(null)}
        >
          {modal === "new" && (
            <>
              <p className="muted">
                Empieza desde cero o dale ventaja a tu próxima idea.
              </p>
              <div className="templates">
                {[
                  {
                    id: "blank",
                    title: "Libro en blanco",
                    desc: "Todo empieza en una celda.",
                    icon: FilePlus2,
                  },
                  {
                    id: "budget",
                    title: "Presupuesto mensual",
                    desc: "Planea, registra y compara.",
                    icon: Table2,
                  },
                  {
                    id: "tasks",
                    title: "Seguimiento de proyectos",
                    desc: "Tu equipo y tus pendientes.",
                    icon: Grid2X2,
                  },
                ].map((t) => (
                  <button key={t.id} onClick={() => addBook(t.id)}>
                    <div className={`template-cover ${t.id}`}>
                      <t.icon size={38} />
                      <span>✦</span>
                    </div>
                    <strong>{t.title}</strong>
                    <small>{t.desc}</small>
                  </button>
                ))}
              </div>
            </>
          )}
          {modal === "renameSheet" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                renameSheet();
              }}
            >
              <label>
                Nombre de la hoja
                <input
                  autoFocus
                  value={sheetName}
                  maxLength={31}
                  onChange={(e) => setSheetName(e.target.value)}
                />
              </label>
              <button className="primary" type="submit">
                Guardar nombre
              </button>
              <p className="muted">
                Se actualizarán las referencias explícitas a esta hoja dentro
                del libro.
              </p>
            </form>
          )}
          {modal === "deleteSheet" && (
            <>
              <p>
                Se eliminará «{sheet?.name}» de este libro. Puedes recuperarla
                con Deshacer durante esta sesión.
              </p>
              <div className="modal-actions">
                <button onClick={() => setModal(null)}>Cancelar</button>
                <button
                  className="primary"
                  onClick={() => {
                    commit((book) => {
                      book.sheets = book.sheets.filter(
                        (s) => s.id !== sheet?.id,
                      );
                    });
                    setSheetId("");
                    setSelection(originSelection);
                    setModal(null);
                  }}
                >
                  Eliminar hoja
                </button>
              </div>
            </>
          )}
          {modal === "install" && (
            <>
              <div className="install-art">
                <img src="./x-grid-512.png" alt="X Grid" />
                <CloudOff size={32} />
              </div>
              <p>
                Edita tus hojas incluso cuando internet se toma un descanso.
              </p>
              <ol>
                <li>
                  Abre X Grid con conexión y espera{" "}
                  <strong>Disponible offline</strong>.
                </li>
                <li>
                  En Chrome o Edge usa Instalar. En iPhone o iPad: Safari →
                  Compartir → Añadir a pantalla de inicio.
                </li>
                <li>
                  Vuelve a abrir la aplicación y continúa trabajando sin
                  internet.
                </li>
              </ol>
              {pwa.canInstall && (
                <button className="primary" onClick={() => void pwa.install()}>
                  Instalar X Grid
                </button>
              )}
              <p className="notice">
                Los libros se guardan en este navegador y dispositivo. Descarga
                copias .xgrid para respaldarlos o moverlos a otro equipo.
              </p>
            </>
          )}
          {modal === "help" && (
            <div className="help-content">
              <img
                className="about-logo"
                src="./x-grid.svg"
                alt="Logo X Grid"
              />
              <p>
                <strong>X Grid 1.0</strong> · Hojas de cálculo libres, online y
                offline.
                <br />
                Parte de Pixcomp Open Suite.
              </p>
              <h3>Lo esencial</h3>
              <p>
                Haz doble clic o pulsa Enter para editar. Usa las flechas y Tab
                para moverte. Arrastra sobre las celdas o usa Mayús + clic para
                seleccionar un rango. También puedes escribir <code>A1:D8</code>{" "}
                en el cuadro de dirección.
              </p>
              <p>
                <kbd>Ctrl+C</kbd> Copiar · <kbd>Ctrl+V</kbd> Pegar ·{" "}
                <kbd>Ctrl+Z</kbd> Deshacer · <kbd>Ctrl+S</kbd> Guardar ·{" "}
                <kbd>Ctrl+F</kbd> Buscar · <kbd>F2</kbd> Editar
              </p>
              <h3>Fórmulas</h3>
              <p>
                <code>=SUM(B3:B7)</code> · <code>=AVERAGE(A1:A10)</code> ·{" "}
                <code>=IF(B2&gt;100,"Alto","Bajo")</code> ·{" "}
                <code>='Hoja 2'!A1*2</code>
              </p>
              <p>
                SUM / SUMA, AVERAGE / PROMEDIO, MIN, MAX, COUNT / CONTAR, COUNTA
                / CONTARA, IF / SI, ROUND / REDONDEAR, ABS, AND / Y, OR / O, NOT
                / NO y CONCAT / CONCATENAR. Usa punto decimal y comas o punto y
                coma entre argumentos.
              </p>
              <h3>Tus archivos, bajo tu control</h3>
              <p>
                Se guardan en IndexedDB. No hay cuentas, telemetría ni
                sincronización entre equipos. Borrar los datos del sitio puede
                borrar los libros. XLSX conserva los valores y formatos
                compatibles; revisa los archivos importados. No se incluyen
                macros, colaboración en vivo, gráficos de Excel ni
                compatibilidad completa con Excel o Sheets.
              </p>
              <div className="modal-actions">
                <button onClick={() => exportBackup(library)}>
                  Descargar copia de todo
                </button>
                <button
                  onClick={() =>
                    void run(async () => {
                      const granted = await navigator.storage?.persist?.();
                      notify(
                        granted
                          ? "Almacenamiento persistente concedido."
                          : "El navegador no concedió almacenamiento persistente.",
                      );
                    })
                  }
                >
                  Proteger almacenamiento
                </button>
              </div>
              <p>
                <a
                  href="https://github.com/sergioxdev1/x-grid"
                  target="_blank"
                  rel="noreferrer"
                >
                  Código fuente · MPL-2.0
                </a>{" "}
                ·{" "}
                <a
                  href="https://pixcomp.com/contacto/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Soporte de Pixcomp
                </a>
              </p>
            </div>
          )}
          {modal === "history" && (
            <>
              <p className="muted">
                Hasta 20 versiones manuales por libro, guardadas en este
                navegador.
              </p>
              <button
                className="primary"
                disabled={busy || readonly}
                onClick={() => void saveVersion()}
              >
                <Plus size={16} /> Guardar versión actual
              </button>
              <div className="version-list">
                {revisions.map((v) => (
                  <div key={v.id}>
                    <div>
                      <strong>{v.book.title}</strong>
                      <small>{new Date(v.date).toLocaleString("es-MX")}</small>
                    </div>
                    <button
                      disabled={busy || readonly}
                      onClick={() => void restoreVersion(v)}
                    >
                      Restaurar
                    </button>
                  </div>
                ))}
                {!revisions.length && (
                  <p className="muted">Todavía no hay versiones guardadas.</p>
                )}
              </div>
            </>
          )}
          {modal === "chart" && sheet && (
            <Chart
              sheet={sheet}
              selection={selection}
              value={(k) => calc(sheet.id, k)}
            />
          )}
        </Modal>
      )}
    </div>
  );
}
function replaceSheetReferences(
  formula: string,
  quoted: string,
  plain: string,
  next: string,
) {
  // Excel strings use double quotes; leave their contents untouched.
  return formula
    .split(/("(?:[^"]|"")*")/g)
    .map((part, i) =>
      i % 2
        ? part
        : part.replace(
            new RegExp(
              escape(quoted) + "|(?<![\\p{L}\\p{N}_])" + escape(plain),
              "giu",
            ),
            () => next,
          ),
    )
    .join("");
}
function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function Chart({
  sheet,
  selection,
  value,
}: {
  sheet: Sheet;
  selection: Selection;
  value: (key: string) => string | number | boolean;
}) {
  const b = bounds(selection),
    rows = Array.from({ length: Math.min(24, b.r2 - b.r1 + 1) }, (_, i) => {
      const r = b.r1 + i;
      return {
        label: String(value(address(r, b.c1))),
        value: value(address(r, b.c1 + 1)),
      };
    }).filter(
      (r): r is { label: string; value: number } => typeof r.value === "number",
    ),
    max = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  if (b.c1 === b.c2 || !rows.length)
    return (
      <p>
        Selecciona un rango de al menos dos columnas. La primera contiene
        etiquetas y la segunda, números. Se mostrarán hasta 24 filas.
      </p>
    );
  return (
    <>
      <p className="muted">
        {sheet.name} · {address(b.r1, b.c1)}:{address(b.r2, b.c2)} · Vista del
        rango, no se guarda en el libro.
      </p>
      <div
        className="chart"
        role="img"
        aria-label="Gráfico de barras del rango seleccionado"
      >
        {rows.map((r, i) => (
          <div className="chart-row" key={i}>
            <span>{r.label || `Fila ${b.r1 + i + 1}`}</span>
            <div>
              <i
                style={{
                  width: `${(Math.abs(r.value) / max) * 100}%`,
                  background: r.value < 0 ? "#bd6257" : undefined,
                }}
              />
            </div>
            <strong>{display(r.value)}</strong>
          </div>
        ))}
      </div>
    </>
  );
}

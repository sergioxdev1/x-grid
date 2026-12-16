import { useEffect, useRef, useState } from "react";
import { loadLibrary, saveLibrary } from "../lib/storage";
import { newBook, type Library } from "../lib/model";
export function useLibrary() {
  const [library, setLibrary] = useState<Library>({ version: 1, books: [] }),
    [status, setStatus] = useState("Cargando…"),
    [ready, setReady] = useState(false),
    [locked, setLocked] = useState(true),
    [loadError, setLoadError] = useState(false);
  const generation = useRef(0),
    saved = useRef(0),
    current = useRef(library),
    queue = useRef(Promise.resolve()),
    enabled = useRef(false),
    error = useRef(false);
  current.current = library;
  useEffect(() => {
    let alive = true,
      release: (() => void) | undefined;
    const init = async () => {
      try {
        const data = await loadLibrary();
        if (!alive) return;
        setLibrary(data ?? { version: 1, books: [newBook("budget")] });
        setStatus("Guardado en este dispositivo");
        setReady(true);
        enabled.current = true;
      } catch {
        if (alive) {
          setStatus("No se pudo abrir el almacenamiento");
          setLoadError(true);
        }
      }
    };
    if (navigator.locks) {
      void navigator.locks.request(
        "x-grid-library",
        { ifAvailable: true },
        async (lock) => {
          if (!alive) return;
          if (!lock) {
            setStatus("Abierto en otra pestaña");
            return;
          }
          setLocked(false);
          await init();
          await new Promise<void>((resolve) => {
            release = resolve;
          });
        },
      );
    } else {
      setLocked(false);
      void init();
    }
    return () => {
      alive = false;
      enabled.current = false;
      release?.();
    };
  }, []);
  function flush() {
    if (!enabled.current)
      return Promise.reject(new Error("Almacenamiento no disponible"));
    const version = generation.current,
      data = current.current;
    queue.current = queue.current
      .catch(() => {})
      .then(async () => {
        try {
          await saveLibrary(data);
          saved.current = version;
          error.current = false;
          if (saved.current === generation.current)
            setStatus("Guardado en este dispositivo");
        } catch (e) {
          error.current = true;
          setStatus("Error al guardar. Exporta una copia.");
          throw e;
        }
      });
    return queue.current;
  }
  useEffect(() => {
    if (!ready || locked) return;
    generation.current++;
    setStatus("Cambios pendientes…");
    const timer = setTimeout(() => {
      void flush().catch(() => {});
    }, 400);
    return () => clearTimeout(timer);
  }, [library, ready, locked]); // flush reads the current library and serializes writes.
  useEffect(() => {
    const unload = (e: BeforeUnloadEvent) => {
      if (generation.current !== saved.current || error.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const hide = () => {
      if (enabled.current && generation.current !== saved.current)
        void flush().catch(() => {});
    };
    window.addEventListener("beforeunload", unload);
    window.addEventListener("pagehide", hide);
    return () => {
      window.removeEventListener("beforeunload", unload);
      window.removeEventListener("pagehide", hide);
    };
  }, []);
  return { library, setLibrary, status, ready, locked, loadError, flush };
}

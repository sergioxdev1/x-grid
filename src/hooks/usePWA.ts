import { useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
export function usePWA() {
  const [online, setOnline] = useState(navigator.onLine),
    [cached, setCached] = useState(false),
    [install, setInstall] = useState<InstallEvent | null>(null);
  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError: console.error,
    onRegisteredSW(_url, registration) {
      if (
        registration?.active &&
        !registration.installing &&
        !registration.waiting
      )
        setCached(true);
    },
  });
  useEffect(() => {
    const on = () => setOnline(true),
      off = () => setOnline(false),
      before = (e: Event) => {
        e.preventDefault();
        setInstall(e as InstallEvent);
      };
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    window.addEventListener("beforeinstallprompt", before);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
      window.removeEventListener("beforeinstallprompt", before);
    };
  }, []);
  return {
    online,
    offlineReady: offlineReady || cached,
    needRefresh,
    updateServiceWorker,
    canInstall: !!install,
    install: async () => {
      if (install) {
        await install.prompt();
        await install.userChoice;
        setInstall(null);
      }
    },
  };
}

import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { Download, X } from "lucide-react";

const DISMISS_KEY = "nudgelead_pwa_dismiss";
const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
const SHOW_DELAY = 10_000;

function isDismissed() {
  const ts = localStorage.getItem(DISMISS_KEY);
  if (!ts) return false;
  return Date.now() - Number(ts) < THIRTY_DAYS;
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
}

export function PwaInstallPrompt() {
  const location = useLocation();
  const [visible, setVisible] = useState(false);
  const [iosMode, setIosMode] = useState(false);
  const deferredPrompt = useRef(null);
  const timerRef = useRef(null);

  // Capture the native beforeinstallprompt event (Android / Chrome)
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      deferredPrompt.current = e;
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  // Show logic: on /app routes, not installed, not dismissed, 10s delay
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);

    const onApp = location.pathname.startsWith("/app");
    if (!onApp || isStandalone() || isDismissed()) {
      setVisible(false);
      return;
    }

    timerRef.current = setTimeout(() => {
      if (deferredPrompt.current) {
        setVisible(true);
      } else if (isIos()) {
        setIosMode(true);
        setVisible(true);
      }
    }, SHOW_DELAY);

    return () => clearTimeout(timerRef.current);
  }, [location.pathname]);

  const dismiss = useCallback(() => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setVisible(false);
  }, []);

  const install = useCallback(async () => {
    if (deferredPrompt.current) {
      deferredPrompt.current.prompt();
      const { outcome } = await deferredPrompt.current.userChoice;
      if (outcome === "accepted") deferredPrompt.current = null;
    }
    setVisible(false);
  }, []);

  if (!visible) return null;

  return (
    <div
      data-testid="pwa-install-banner"
      className="fixed bottom-0 inset-x-0 z-[9999] flex justify-center p-4 pointer-events-none animate-in slide-in-from-bottom-4 duration-300"
    >
      <div className="pointer-events-auto w-full max-w-md rounded-2xl bg-white shadow-[0_-4px_24px_rgba(0,0,0,0.12)] border border-gray-100 p-4">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-[#1f7a63] flex items-center justify-center">
            <Download className="w-5 h-5 text-white" />
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-900 leading-tight">
              Install NudgeLead
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              {iosMode
                ? "Tap the share button, then \"Add to Home Screen\"."
                : "Install NudgeLead so you never miss a follow-up."}
            </p>
          </div>

          <button
            data-testid="pwa-dismiss-btn"
            onClick={dismiss}
            className="flex-shrink-0 p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-2 mt-3">
          <button
            data-testid="pwa-dismiss-text-btn"
            onClick={dismiss}
            className="flex-1 py-2 text-sm font-medium text-gray-600 rounded-xl hover:bg-gray-50 transition-colors"
          >
            Not now
          </button>
          {!iosMode && (
            <button
              data-testid="pwa-install-btn"
              onClick={install}
              className="flex-1 py-2 text-sm font-semibold text-white bg-[#1f7a63] rounded-xl hover:bg-[#176b55] transition-colors"
            >
              Install
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

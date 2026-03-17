import { useState, useEffect, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { Bell, X } from "lucide-react";

const DISMISS_KEY = "nudgelead_notif_dismiss";
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
const SHOW_DELAY = 7_000;

function isDismissed() {
  const ts = localStorage.getItem(DISMISS_KEY);
  if (!ts) return false;
  return Date.now() - Number(ts) < SEVEN_DAYS;
}

function permissionAlreadyDecided() {
  if (!("Notification" in window)) return true;
  return Notification.permission === "granted" || Notification.permission === "denied";
}

export function NotificationPrompt() {
  const location = useLocation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onApp = location.pathname.startsWith("/app");
    if (!onApp || isDismissed() || permissionAlreadyDecided()) {
      setVisible(false);
      return;
    }

    const timer = setTimeout(() => {
      if (!permissionAlreadyDecided() && !isDismissed()) {
        setVisible(true);
      }
    }, SHOW_DELAY);

    return () => clearTimeout(timer);
  }, [location.pathname]);

  const dismiss = useCallback(() => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setVisible(false);
  }, []);

  const enable = useCallback(async () => {
    setVisible(false);
    try {
      // Use OneSignal's opt-in if available, otherwise native prompt
      if (window.OneSignal?.Slidedown) {
        await window.OneSignal.Slidedown.promptPush();
      } else if (window.OneSignal?.Notifications) {
        await window.OneSignal.Notifications.requestPermission();
      } else {
        await Notification.requestPermission();
      }
    } catch {
      // User closed the native prompt — no action needed
    }
  }, []);

  if (!visible) return null;

  return (
    <div
      data-testid="notification-prompt"
      className="fixed bottom-0 inset-x-0 z-[9998] flex justify-center p-4 pointer-events-none animate-in slide-in-from-bottom-4 duration-300"
    >
      <div className="pointer-events-auto w-full max-w-md rounded-2xl bg-white shadow-[0_-4px_24px_rgba(0,0,0,0.12)] border border-gray-100 p-4">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-[#1f7a63] flex items-center justify-center">
            <Bell className="w-5 h-5 text-white" />
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-900 leading-tight">
              Never miss a follow-up
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              Get reminders when it's time to reach out to your leads.
            </p>
          </div>

          <button
            data-testid="notif-dismiss-x"
            onClick={dismiss}
            className="flex-shrink-0 p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-2 mt-3">
          <button
            data-testid="notif-dismiss-btn"
            onClick={dismiss}
            className="flex-1 py-2 text-sm font-medium text-gray-600 rounded-xl hover:bg-gray-50 transition-colors"
          >
            Not Now
          </button>
          <button
            data-testid="notif-enable-btn"
            onClick={enable}
            className="flex-1 py-2 text-sm font-semibold text-white bg-[#1f7a63] rounded-xl hover:bg-[#176b55] transition-colors"
          >
            Enable Notifications
          </button>
        </div>
      </div>
    </div>
  );
}

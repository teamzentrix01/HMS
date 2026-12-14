"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";

const tones = {
  success: { label: "Success", icon: CheckCircle2, classes: "border-emerald-200 bg-emerald-50 text-emerald-900", iconClasses: "text-emerald-600" },
  error: { label: "Action required", icon: AlertCircle, classes: "border-rose-200 bg-rose-50 text-rose-900", iconClasses: "text-rose-600" },
  warning: { label: "Please review", icon: TriangleAlert, classes: "border-amber-200 bg-amber-50 text-amber-950", iconClasses: "text-amber-600" },
  info: { label: "Information", icon: Info, classes: "border-sky-200 bg-sky-50 text-sky-950", iconClasses: "text-sky-600" },
};

export function NotificationCenter() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const nativeAlert = window.alert;
    const onNotification = (event) => {
      const detail = event.detail || {};
      const item = {
        id: `${Date.now()}-${Math.random()}`,
        type: detail.type || "info",
        title: detail.title,
        message: detail.message || "Please try again.",
      };
      setItems((current) => [...current, item].slice(-4));
      window.setTimeout(() => setItems((current) => current.filter((entry) => entry.id !== item.id)), detail.duration || 5000);
    };

    // Keep legacy module code from opening blocking browser dialogs while it is being migrated.
    window.alert = (message) => {
      const text = String(message);
      const normalized = text.toLowerCase();
      const type = /failed|error|required|invalid|must|unable|could not/.test(normalized)
        ? "error"
        : /success|successfully|created|saved|released|verified|received|dispatched|generated/.test(normalized)
          ? "success"
          : "info";
      window.dispatchEvent(new CustomEvent("hms:notification", {
        detail: { type, message: text },
      }));
    };
    window.addEventListener("hms:notification", onNotification);
    return () => {
      window.alert = nativeAlert;
      window.removeEventListener("hms:notification", onNotification);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(92vw,420px)] flex-col gap-3" aria-live="polite" aria-atomic="true">
      {items.map((item) => {
        const tone = tones[item.type] || tones.info;
        const Icon = tone.icon;
        return (
          <div key={item.id} role={item.type === "error" ? "alert" : "status"} className={`pointer-events-auto flex gap-3 rounded-xl border p-4 shadow-xl shadow-slate-900/10 backdrop-blur ${tone.classes}`}>
            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${tone.iconClasses}`} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-wide opacity-70">{item.title || tone.label}</p>
              <p className="mt-1 whitespace-pre-line text-sm leading-5">{item.message}</p>
            </div>
            <button type="button" aria-label="Dismiss notification" onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))} className="-mr-1 -mt-1 rounded-md p-1 opacity-60 transition hover:bg-black/5 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}


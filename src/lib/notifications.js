export function notify(message, options = {}) {
  if (typeof window === "undefined") return;

  const detail = typeof message === "string" ? { message, ...options } : message;
  window.dispatchEvent(new CustomEvent("hms:notification", { detail }));
}


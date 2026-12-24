// Tiny toast bus. Call notify() from anywhere on the client; <Toaster /> in the
// root layout renders the messages. No context or provider needed.

export type ToastVariant = "success" | "error" | "info";

export interface Toast {
  id: number;
  message: string;
  variant: ToastVariant;
}

type Listener = (toast: Toast) => void;

const listeners = new Set<Listener>();
let nextId = 1;

export function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Show a toast. When `variant` is omitted it is inferred from the message, so
 * the former `alert("Failed to …")` call sites read as errors without edits.
 */
export function notify(message: string, variant?: ToastVariant) {
  const toast: Toast = {
    id: nextId++,
    message,
    variant: variant ?? (/\b(fail|error|invalid|unable|cannot|denied|insufficient|not found)/i.test(message) ? "error" : "success"),
  };
  listeners.forEach((l) => l(toast));
}

/** Shows an error toast when a request failed. Returns whether it did, so the caller can stop there. */
export function failed(action: string, error: { message: string } | null | undefined) {
  if (error) notify(`Couldn’t ${action}: ${error.message}`, "error");
  return !!error;
}

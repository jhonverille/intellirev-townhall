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

export function notify(message: string, variant: ToastVariant = "success") {
  const toast: Toast = { id: nextId++, message, variant };
  listeners.forEach((l) => l(toast));
}

interface RequestError { message: string; code?: string }

/** What a refused limit or a repeated value means, by the name of the database rule. */
const RULES: Record<string, string> = {
  departments_name_key: "another department already has that name, perhaps a deactivated one.",
  badges_name_key: "another badge already has that name.",
  internal_content_sticker_shortcode_unique: "another sticker already uses that shortcode.",
  profiles_full_name_filled: "enter a name of up to 100 characters.",
  profiles_text_length: "one of the texts is too long.",
  post_comments_text_length: "the comment is too long.",
  posts_text_length: "the text is too long.",
};

/** The database's own wording means nothing to most people, so the usual refusals are reworded. */
export function explain({ message, code }: RequestError) {
  const rule = Object.keys(RULES).find((name) => message.includes(`"${name}"`));
  if (rule) return RULES[rule];
  if (/row-level security|permission denied/i.test(message)) return "you don’t have access. Sign in again, or ask an admin if your account was switched off.";
  if (code === "23503") return "it was deleted in the meantime.";
  if (code === "23505") return "it is already there.";
  if (/JWT|not authenticated/i.test(message)) return "you have been signed out. Sign in again.";
  if (/failed to fetch|networkerror|load failed/i.test(message)) return "there is no connection. Check your internet and try again.";
  return message;
}

/** Shows an error toast when a request failed. Returns whether it did, so the caller can stop there. */
export function failed(action: string, error: RequestError | null | undefined) {
  if (error) {
    console.error(`${action}:`, error.message);
    notify(`Couldn’t ${action}: ${explain(error)}`, "error");
  }
  return !!error;
}

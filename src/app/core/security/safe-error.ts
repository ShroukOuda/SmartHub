// Maps an HTTP status + backend message to a message that is safe to show
// in the UI. Never exposes stack traces, token-looking strings or internal
// details. Validation-style statuses (400/409/422) keep the backend message
// because it is the useful part for the user, but only when it looks like a
// plain sentence and not like a stack trace or exception dump.

const GENERIC_NETWORK = 'Cannot reach the server. Check your connection.';
const GENERIC_SERVER = 'Something went wrong on our side. Please try again later.';
const GENERIC_DEFAULT = 'Something went wrong. Please try again.';

/** True when the backend text is a short, plain message (no stack/exception dump). */
export function looksSafeToShow(message: unknown): message is string {
  if (typeof message !== 'string') return false;
  const text = message.trim();
  if (!text || text.length > 300) return false;
  if (/\r|\n/.test(text)) return false;
  if (/\bat [\w.<>]+\(|\.cs:line|Exception\b|StackTrace|System\.|Microsoft\./i.test(text)) return false;
  if (/eyJ[\w-]{10,}\.[\w-]{10,}/.test(text)) return false; // JWT-looking
  return true;
}

export function safeErrorMessage(status: number, backendMessage: unknown): string {
  if (status === 0) return GENERIC_NETWORK;
  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return 'You do not have permission to do this.';
  if (status === 404) return 'The requested item was not found.';
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (status >= 500) return GENERIC_SERVER;
  if (looksSafeToShow(backendMessage)) return backendMessage.trim();
  return GENERIC_DEFAULT;
}

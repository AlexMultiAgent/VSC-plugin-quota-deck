/**
 * The shapes a credential can take.
 *
 * Both the fixture sanitizer and the package guard need this list, so a new
 * credential shape is recognized by every check at once.
 */

/** A bearer token, a prefixed API key, or a long opaque credential. */
export const CREDENTIAL_PATTERNS = [
  /sk-[A-Za-z0-9]{16,}/,
  /Bearer\s+[A-Za-z0-9\-._~+/]{20,}/,
  /[A-Fa-f0-9]{32,}/,
  /sessionId=[A-Za-z0-9_-]{8,}/,
];

/** A credential that appears as a named field of a JSON payload. */
export const CREDENTIAL_FIELD_PATTERN =
  /(?:token|secret|password|api_?key|cookie|authorization)["']?\s*[:=]\s*["']?[A-Za-z0-9+/_-]{16,}/i;

/** A cookie header value in a JSON payload. */
export const COOKIE_HEADER_PATTERN = /"Cookie"\s*:\s*"[^"]{8,}"/i;

/**
 * Fields whose *name* contains a credential word but that carry a
 * measurement, not a credential.
 *
 * MiniMax's `/account/amount` reports `consume_token` — a token **count** —
 * next to `api_token_name`, a credential name. The name-based rule redacted
 * both, so the committed fixture could not prove how the count is parsed.
 *
 * The exclusion is an exact field name, so `api_token_name` and every other
 * credential keep their redaction, and the value patterns still run on the
 * excluded fields: a value that looks like a credential is still redacted.
 */
export const NON_SECRET_FIELDS = ['consume_token', 'consume_token_sum'];

/** A local path that must never be shipped. */
export const LOCAL_PATH_PATTERN = /[A-Za-z]:\\Users\\|\/home\/[a-z0-9_-]+\//i;

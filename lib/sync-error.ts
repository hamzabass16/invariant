/**
 * A failure fit to show the owner.
 *
 * `message` is the sentence for the screen. `logDetail` is for the server log
 * and is still scrubbed: an error code, an HTTP status, never a response body,
 * a token, a key or a URL with a token in it.
 */
export class SyncError extends Error {
  constructor(
    message: string,
    readonly logDetail?: string,
    /** The source's own error code, when it gave one (IBKR's Flex codes), kept on the sync line so the app can tell a refusal from a hiccup. */
    readonly code?: string,
  ) {
    super(message);
    this.name = "SyncError";
  }
}

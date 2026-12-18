export type ChatMsg = { role: "user" | "assistant"; content: string };

/** The route caps every message it receives at this many characters. */
const SENT_CAP = 4000;

/** Same message, allowing for the cap the route puts on what the widget sends. */
function same(a: ChatMsg, b: ChatMsg): boolean {
  return a.role === b.role && a.content.slice(0, SENT_CAP) === b.content.slice(0, SENT_CAP);
}

/**
 * Join what is already saved for this visitor with this turn.
 *
 * `sent` is the thread the widget sent (it sends the whole visible thread
 * every time, and starts a fresh one when the chat is reopened); `reply` is
 * Bayda's answer to it. The saved row used to be replaced outright, so
 * reopening the chat erased the earlier conversation (on Dec 15 2026 one
 * visitor asked seven questions and two were kept).
 *
 * The overlap is looked for in `sent` only, never in the new reply: when two
 * turns in a row end in the same canned apology, matching the reply would
 * drop the visitor's newest question.
 */
export function mergeThreads<T extends ChatMsg>(saved: T[], sent: T[], reply: T): T[] {
  if (saved.length === 0) return [...sent, reply];
  const lastSaved = saved[saved.length - 1];
  let overlap = -1;
  for (let i = sent.length - 1; i >= 0; i--) {
    if (same(sent[i], lastSaved)) {
      overlap = i;
      break;
    }
  }
  const fresh = overlap >= 0 ? sent.slice(overlap + 1) : sent;
  return [...saved, ...fresh, reply];
}

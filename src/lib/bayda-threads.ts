export type ChatMsg = { role: "user" | "assistant"; content: string };

/**
 * Join what is already saved for this visitor with the messages on this call.
 *
 * The widget sends the whole visible thread every time, and starts a fresh
 * thread when the visitor reopens the chat. The saved row used to be replaced
 * outright, so reopening the chat erased the earlier conversation (on Dec 15
 * 2026 one visitor asked seven questions and two were kept). If the incoming
 * thread continues the saved one, only the new part is added; if it is a new
 * thread, it is added after the old one.
 */
export function mergeThreads<T extends ChatMsg>(saved: T[], incoming: T[]): T[] {
  if (saved.length === 0) return incoming;
  const lastSaved = saved[saved.length - 1];
  let overlap = -1;
  for (let i = incoming.length - 1; i >= 0; i--) {
    if (incoming[i].role === lastSaved.role && incoming[i].content === lastSaved.content) {
      overlap = i;
      break;
    }
  }
  const fresh = overlap >= 0 ? incoming.slice(overlap + 1) : incoming;
  return [...saved, ...fresh];
}

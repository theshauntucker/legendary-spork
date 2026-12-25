/**
 * Sharing, in one place. The iPhone share sheet only opens straight from a
 * tap, so callers get the file ready first and call these from the tap.
 */
export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

interface ShareData2 {
  title?: string;
  text?: string;
  url?: string;
  files?: File[];
}
type Nav = Navigator & { share?: (d: ShareData2) => Promise<void>; canShare?: (d: ShareData2) => boolean };

export async function shareLink(d: { title: string; text: string; url: string }): Promise<ShareOutcome> {
  const nav = navigator as Nav;
  if (nav.share) {
    try {
      await nav.share(d);
      return "shared";
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return "cancelled";
      /* not allowed here: copy instead */
    }
  }
  try {
    await navigator.clipboard.writeText(`${d.text} ${d.url}`);
    return "copied";
  } catch {
    return "failed";
  }
}

export function canShareFile(file: File): boolean {
  const nav = navigator as Nav;
  return !!nav.share && !!nav.canShare?.({ files: [file] });
}

/** Share a file where the device can; otherwise save it. */
export async function shareOrSaveFile(file: File, text?: string): Promise<ShareOutcome> {
  if (canShareFile(file)) {
    try {
      await (navigator as Nav).share!({ files: [file], ...(text ? { text } : {}) });
      return "shared";
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return "cancelled";
    }
  }
  try {
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return "shared";
  } catch {
    return "failed";
  }
}

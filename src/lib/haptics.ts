/**
 * Small physical taps.
 *
 * iOS has no navigator.vibrate, so inside the iPhone app these go to the
 * Haptics plugin that ships in the shell. Everywhere else they fall back to
 * the browser's vibration (Android) or do nothing. Never throws.
 */
type VibrationPattern = number | number[];

interface HapticsPlugin {
  impact?: (o: { style: "LIGHT" | "MEDIUM" | "HEAVY" }) => Promise<void>;
  notification?: (o: { type: "SUCCESS" | "WARNING" | "ERROR" }) => Promise<void>;
}

function plugin(): HapticsPlugin | null {
  if (typeof window === "undefined") return null;
  const cap = (window as unknown as { Capacitor?: { Plugins?: { Haptics?: HapticsPlugin } } }).Capacitor;
  return cap?.Plugins?.Haptics ?? null;
}

function fire(native: (h: HapticsPlugin) => Promise<void> | undefined, pattern: VibrationPattern) {
  try {
    const h = plugin();
    if (h) {
      void native(h)?.catch(() => {});
      return;
    }
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(pattern);
  } catch {
    /* a tap must never break a button */
  }
}

export const haptics = {
  tap: () => fire((h) => h.impact?.({ style: "LIGHT" }), 10),
  select: () => fire((h) => h.impact?.({ style: "MEDIUM" }), 15),
  success: () => fire((h) => h.notification?.({ type: "SUCCESS" }), [10, 40, 10]),
  error: () => fire((h) => h.notification?.({ type: "ERROR" }), [60, 30, 60]),
  milestone: () => fire((h) => h.notification?.({ type: "SUCCESS" }), [20, 40, 20, 40, 100]),
};

export default haptics;

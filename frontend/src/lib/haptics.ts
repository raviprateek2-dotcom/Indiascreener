/**
 * Mobile Haptic Touch Feedback helper.
 *
 * Uses the Web Vibration API (`navigator.vibrate`) when available on mobile devices.
 * Gracefully no-ops in desktop environments, headless browsers, or when vibration is unsupported.
 */

export type HapticPattern = "light" | "medium" | "heavy" | "success" | "warning" | "selection";

export function triggerHaptic(type: HapticPattern = "light"): void {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return;
  }

  // Check if navigator.vibrate is available and callable
  if (typeof navigator.vibrate !== "function") {
    return;
  }

  try {
    switch (type) {
      case "light":
      case "selection":
        navigator.vibrate(10); // Crisp 10ms micro-pulse for UI toggles
        break;
      case "medium":
        navigator.vibrate(18); // 18ms medium pulse for filter applications
        break;
      case "heavy":
        navigator.vibrate(28); // 28ms deep pulse for critical confirmations
        break;
      case "success":
        navigator.vibrate([10, 30, 15]); // Double pulse for success actions
        break;
      case "warning":
        navigator.vibrate([25, 40, 25]); // Distinct pulse for alerts/warnings
        break;
      default:
        navigator.vibrate(10);
    }
  } catch {
    // Ignore any browser security restrictions on vibration
  }
}

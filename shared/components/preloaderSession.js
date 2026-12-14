const PRELOADER_SESSION_KEY = "swiftmove.preloader-seen";
let cachedPreloaderDecision = null;

export function shouldShowPreloader() {
  if (cachedPreloaderDecision !== null) {
    return cachedPreloaderDecision;
  }

  try {
    const wasSeen = window.sessionStorage.getItem(PRELOADER_SESSION_KEY);
    cachedPreloaderDecision = wasSeen !== "1";
    if (cachedPreloaderDecision) {
      window.sessionStorage.setItem(PRELOADER_SESSION_KEY, "1");
    }
  } catch {
    cachedPreloaderDecision = true;
  }

  return cachedPreloaderDecision;
}

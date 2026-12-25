let locks = 0;
let originalOverflow = "";
let lockedBody: HTMLElement | null = null;

export function acquirePageScrollLock(): () => void {
  if (typeof document === "undefined" || !document.body) return () => undefined;
  if (locks === 0) {
    lockedBody = document.body;
    originalOverflow = lockedBody.style.overflow;
    lockedBody.style.overflow = "hidden";
  }
  locks += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    locks -= 1;
    if (locks === 0 && lockedBody) {
      lockedBody.style.overflow = originalOverflow;
      lockedBody = null;
      originalOverflow = "";
    }
  };
}

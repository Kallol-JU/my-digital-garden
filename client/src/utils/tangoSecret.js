// client/src/utils/tangoSecret.js
const SECRET_NAME = "kashak";
const EVENT_NAME = "tango:owner-recognized";

export function triggerKashakMode() {
  window.dispatchEvent(
    new CustomEvent(EVENT_NAME, { detail: { name: "Kashak" } }),
  );
}

export function listenForKashak(onRecognized) {
  // Desktop: Silent rolling keystroke listener (type "kashak" anywhere)
  let buffer = "";
  const onKeyDown = (e) => {
    const tag = e.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || e.target?.isContentEditable) {
      return;
    }
    if (e.key.length !== 1) return;

    buffer = (buffer + e.key.toLowerCase()).slice(-SECRET_NAME.length);
    if (buffer === SECRET_NAME) {
      buffer = "";
      onRecognized("Kashak");
    }
  };

  // Mobile & Desktop: Fired from TangoVoiceCollection input box
  const onCustomEvent = (e) => {
    onRecognized(e.detail?.name || "Kashak");
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener(EVENT_NAME, onCustomEvent);

  return () => {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener(EVENT_NAME, onCustomEvent);
  };
}

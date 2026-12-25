import { previewFormat } from "../src/tools/file-preview/format.mjs";
import { previewKey } from "../src/tools/file-preview/settings.mjs";
import { installPreview } from "../src/tools/file-preview/preview.mjs";

export default defineContentScript({
  matches: ["*://*/*", "file:///*"].flatMap((prefix) =>
    ["md", "MD", "markdown", "MARKDOWN", "json", "JSON"].flatMap((ext) => [
      prefix + "." + ext,
      prefix + "." + ext + "?*",
    ]),
  ),
  runAt: "document_idle",
  async main(ctx) {
    const format = previewFormat(location.pathname, document.contentType);
    if (!format) return;
    const key = previewKey(format);
    const loadMermaid = async () => {
      const url = chrome.runtime.getURL("mermaid.min.js");
      await import(/* @vite-ignore */ url);
      const { mermaid } = globalThis as typeof globalThis & {
        mermaid: typeof import("mermaid").default;
      };
      mermaid.initialize({ startOnLoad: false, securityLevel: "strict" });
      return mermaid;
    };
    let restore: (() => void) | undefined;
    function update(enabled: unknown) {
      if (enabled === false) {
        restore?.();
        restore = undefined;
      } else {
        restore ??= installPreview(format, loadMermaid);
      }
    }
    let changed = false;
    const onChange = (
      changes: Record<string, chrome.storage.StorageChange>,
    ) => {
      if (!(key in changes)) return;
      changed = true;
      update(changes[key].newValue);
    };
    chrome.storage.local.onChanged.addListener(onChange);
    ctx.onInvalidated(() => {
      chrome.storage.local.onChanged.removeListener(onChange);
      restore?.();
    });
    const data = await chrome.storage.local.get(key);
    if (!changed && ctx.isValid) update(data[key]);
  },
});

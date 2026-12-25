import { installPreview } from "../src/tools/file-preview/preview.mjs";

export default defineContentScript({
  matches: ["*://*/*", "file:///*"].flatMap((prefix) =>
    ["md", "MD", "markdown", "MARKDOWN", "json", "JSON"].flatMap((ext) => [
      prefix + "." + ext,
      prefix + "." + ext + "?*",
    ]),
  ),
  runAt: "document_idle",
  main(ctx) {
    const restore = installPreview(async () => {
      const url = chrome.runtime.getURL("mermaid.min.js");
      await import(/* @vite-ignore */ url);
      const { mermaid } = globalThis as typeof globalThis & {
        mermaid: typeof import("mermaid").default;
      };
      mermaid.initialize({ startOnLoad: false, securityLevel: "strict" });
      return mermaid;
    });
    if (restore) ctx.onInvalidated(restore);
  },
});

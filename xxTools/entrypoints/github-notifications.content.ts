import { installGitHubNotifications } from "../src/tools/github-notifications/notifications.mjs";

export default defineContentScript({
  matches: ["https://github.com/*"],
  runAt: "document_idle",
  async main(ctx) {
    let dispose: (() => void) | undefined;
    let changed = false;
    const update = (value: unknown) => {
      if (ctx.isInvalid) return;
      if (value !== false) {
        dispose ??= installGitHubNotifications((repo: string) =>
          chrome.runtime.sendMessage({
            type: "toolbox.github-notifications-repo",
            repo,
          }),
        );
      } else {
        dispose?.();
        dispose = undefined;
      }
    };
    const onMessage = (message: { type?: string; enabled?: boolean }) => {
      if (message?.type !== "toolbox.github-notifications-update") return;
      changed = true;
      update(message.enabled);
    };

    chrome.runtime.onMessage.addListener(onMessage);
    ctx.onInvalidated(() => {
      chrome.runtime.onMessage.removeListener(onMessage);
      dispose?.();
    });

    const settings = await chrome.runtime
      .sendMessage({
        type: "toolbox.github-notifications-settings",
      })
      .catch(() => null);
    if (!changed && settings) update(settings.enabled);
  },
});

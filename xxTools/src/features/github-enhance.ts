import { GITHUB_ENHANCE_KEY } from "../tools/github-enhance/settings";

export function registerGitHubEnhancement(api: typeof chrome) {
  api.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.type !== "toolbox.github-enhance-settings") return;
    if (
      sender.id !== api.runtime.id ||
      sender.frameId !== 0 ||
      !sender.url?.startsWith("https://github.com/")
    )
      return;
    api.storage.local.get(GITHUB_ENHANCE_KEY).then(
      (data) => respond({ enabled: data[GITHUB_ENHANCE_KEY] !== false }),
      () => respond(null),
    );
    return true;
  });
  api.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes[GITHUB_ENHANCE_KEY]) return;
    const enabled = changes[GITHUB_ENHANCE_KEY].newValue !== false;
    void api.tabs
      .query({ url: "https://github.com/*" })
      .then((tabs) =>
        Promise.allSettled(
          tabs.flatMap(({ id }) =>
            id === undefined
              ? []
              : [
                  api.tabs.sendMessage(id, {
                    type: "toolbox.github-enhance-update",
                    enabled,
                  }),
                ],
          ),
        ),
      )
      .catch(() => {});
  });
}

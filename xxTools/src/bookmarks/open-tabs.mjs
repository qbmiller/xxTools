import { computed, ref, shallowRef, watch } from "vue";
import { groupByWebsite, searchBookmarks } from "./model.mjs";

export function useOpenTabs(enabled, browser = chrome) {
  const tabs = shallowRef([]);
  const query = ref("");
  const loading = ref(false);
  const error = ref("");
  const actionError = ref("");
  const groups = computed(() =>
    groupByWebsite(searchBookmarks(tabs.value, query.value)),
  );
  let revision = 0;

  async function refresh() {
    const request = ++revision;
    try {
      const result = await browser.tabs.query({});
      if (request !== revision) return;
      tabs.value = result
        .filter((tab) => Number.isInteger(tab.id) && tab.id >= 0)
        .map(({ id, title, pendingUrl, url, active }) => ({
          id,
          title,
          url: pendingUrl || url || "",
          active,
        }));
      error.value = "";
    } catch {
      if (request === revision) error.value = "无法读取标签页，请刷新重试。";
    } finally {
      if (request === revision) loading.value = false;
    }
  }

  async function act(id, action) {
    actionError.value = "";
    try {
      if (action === "close") {
        await browser.tabs.remove(id);
      } else {
        const tab = await browser.tabs.update(id, { active: true });
        await browser.windows.update(tab.windowId, { focused: true });
      }
    } catch {
      actionError.value =
        action === "close" ? "关闭标签页失败。" : "切换标签页失败。";
    }
    if (enabled.value) await refresh();
  }

  watch(
    enabled,
    (visible, _, onCleanup) => {
      if (!visible) return;
      const {
        onCreated,
        onRemoved,
        onUpdated,
        onActivated,
        onReplaced,
        onAttached,
        onMoved,
      } = browser.tabs;
      const events = [
        onCreated,
        onRemoved,
        onUpdated,
        onActivated,
        onReplaced,
        onAttached,
        onMoved,
      ];
      let timer;
      function schedule() {
        timer ??= setTimeout(() => {
          timer = undefined;
          void refresh();
        }, 100);
      }
      for (const event of events) event.addListener(schedule);
      onCleanup(() => {
        revision++;
        clearTimeout(timer);
        for (const event of events) event.removeListener(schedule);
        tabs.value = [];
        actionError.value = error.value = "";
      });
      loading.value = true;
      void refresh();
    },
    { immediate: true },
  );

  return { tabs, query, groups, loading, error, actionError, refresh, act };
}

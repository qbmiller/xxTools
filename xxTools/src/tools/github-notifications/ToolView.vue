<script setup lang="ts">
import TokenSettings from "../github-download/TokenSettings.vue";
import { onMounted, ref } from "vue";
import { GITHUB_NOTIFICATIONS_KEY } from "./settings";

const enabled = ref(true);
const ready = ref(false);
const saving = ref(false);
const error = ref("");

onMounted(async () => {
  try {
    const settings = await chrome.storage.local.get(GITHUB_NOTIFICATIONS_KEY);
    enabled.value = settings[GITHUB_NOTIFICATIONS_KEY] !== false;
    ready.value = true;
  } catch {
    error.value = "无法读取设置，请在扩展侧栏中使用。";
  }
});

async function save(event: Event) {
  const input = event.target as HTMLInputElement;
  saving.value = true;
  error.value = "";
  try {
    await chrome.storage.local.set({
      [GITHUB_NOTIFICATIONS_KEY]: input.checked,
    });
    enabled.value = input.checked;
  } catch {
    input.checked = enabled.value;
    error.value = "保存失败，请重试。";
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="setting-card">
    <label for="github-notifications-enabled">
      <strong>启用 GitHub通知增强</strong>
      <small
        >显示通知相关仓库的信息，以及仓库页的 Star 和 Fork 快捷入口。</small
      >
    </label>
    <input
      id="github-notifications-enabled"
      type="checkbox"
      role="switch"
      :checked="enabled"
      :disabled="!ready || saving"
      @change="save"
    />
  </div>
  <p class="tool-intro">在通知页悬停或聚焦通知，查看对应仓库的信息。</p>
  <p v-if="error" class="error-message" role="alert">{{ error }}</p>
  <TokenSettings />
</template>

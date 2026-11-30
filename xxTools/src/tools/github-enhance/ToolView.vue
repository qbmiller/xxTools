<script setup lang="ts">
import { onMounted, ref } from "vue";
import { GITHUB_ENHANCE_KEY } from "./settings";

const enabled = ref(true);
const ready = ref(false);
const saving = ref(false);
const error = ref("");

onMounted(async () => {
  try {
    const settings = await chrome.storage.local.get(GITHUB_ENHANCE_KEY);
    enabled.value = settings[GITHUB_ENHANCE_KEY] !== false;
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
    await chrome.storage.local.set({ [GITHUB_ENHANCE_KEY]: input.checked });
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
    <label for="github-enhance-enabled">
      <strong>启用 GitHub页面增强</strong>
      <small>显示公开仓库大小、最后推送时间和快捷链接。</small>
    </label>
    <input
      id="github-enhance-enabled"
      type="checkbox"
      role="switch"
      :checked="enabled"
      :disabled="!ready || saving"
      @change="save"
    />
  </div>
  <p class="tool-intro">
    在搜索结果和仓库列表查看仓库大小。在仓库页查看长期未更新提示，并访问所属账号的仓库、OSS
    Insight 和 Active Forks。
  </p>
  <p v-if="error" class="error-message" role="alert">{{ error }}</p>
</template>

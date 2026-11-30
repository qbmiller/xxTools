<script setup lang="ts">
import { reactive, ref } from "vue";
import { categories, convert } from "./units.mjs";

const activeCategory = ref(categories[0].title);
const entries = reactive<Record<string, { unitIndex: number; raw: string }>>(
  {},
);
</script>

<template>
  <main class="unit-page">
    <header class="page-header">
      <h1>单位换算</h1>
      <p>在任意输入框填写数值，同组单位即时换算。</p>
    </header>

    <nav class="category-nav" aria-label="换算分类">
      <button
        v-for="category in categories"
        :key="category.title"
        type="button"
        :aria-pressed="activeCategory === category.title"
        @click="activeCategory = category.title"
      >
        {{ category.title }}单位换算
      </button>
    </nav>

    <div
      v-for="category in categories"
      v-show="category.title === activeCategory"
      :key="category.title"
      class="panels"
    >
      <section
        v-for="panel in category.panels"
        :key="panel.title"
        class="panel"
      >
        <header class="panel-header">
          <h2>{{ panel.title }}单位换算</h2>
          <button
            type="button"
            :aria-label="`重置${panel.title}换算`"
            @click="delete entries[panel.title]"
          >
            数据重置
          </button>
        </header>
        <p v-if="panel.note" class="panel-note">{{ panel.note }}</p>
        <label
          v-for="(unit, index) in panel.units"
          :key="unit[0]"
          class="unit-row"
        >
          <span>{{ unit[0] }}</span>
          <input
            type="text"
            inputmode="decimal"
            autocomplete="off"
            spellcheck="false"
            :value="
              !entries[panel.title]
                ? ''
                : entries[panel.title].unitIndex === index
                  ? entries[panel.title].raw
                  : convert(
                      entries[panel.title].raw,
                      panel.units[entries[panel.title].unitIndex],
                      unit,
                    )
            "
            @input="
              entries[panel.title] = {
                unitIndex: index,
                raw: ($event.target as HTMLInputElement).value,
              }
            "
          />
        </label>
      </section>
    </div>
  </main>
</template>

<style scoped>
.unit-page {
  max-width: 1440px;
  margin: 0 auto;
  padding: clamp(20px, 4vw, 48px);
  font-size: 16px;
}
.page-header h1 {
  font-size: 32px;
  letter-spacing: -0.02em;
}
.page-header p,
.panel-note {
  color: #52645a;
}
.page-header p {
  margin-top: 6px;
}
.category-nav {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  border-bottom: 1px solid #dce4da;
  margin: 24px 0 20px;
}
.category-nav button {
  flex: none;
  padding: 12px 10px;
  border-bottom: 2px solid transparent;
  color: #52645a;
}
.category-nav button[aria-pressed="true"] {
  border-color: #347553;
  color: #245b3d;
  font-weight: 650;
}
.category-nav button:hover,
.panel-header button:hover {
  background: #e9f1e8;
}
.category-nav button:focus-visible {
  outline-offset: -4px;
}
.panels {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 410px), 1fr));
  align-items: start;
  gap: 16px;
}
.panel {
  border: 1px solid #dce4da;
  border-radius: 12px;
  background: white;
  overflow: hidden;
}
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: #eff4ed;
  padding: 12px 16px;
}
.panel-header h2 {
  font-size: 19px;
}
.panel-header button {
  color: #245b3d;
  border-radius: 6px;
  padding: 6px 8px;
}
.panel-note {
  padding: 10px 16px;
  font-size: 14px;
}
.unit-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
  align-items: center;
  gap: 12px;
  border-top: 1px solid #edf0eb;
  padding: 8px 16px;
}
.unit-row input {
  width: 100%;
  min-width: 0;
  border: 1px solid #dce4da;
  border-radius: 6px;
  min-height: 40px;
  padding: 8px 12px;
  background: #fcfdfb;
  color: inherit;
  font-variant-numeric: tabular-nums;
}
</style>

<script setup lang="ts">
defineProps<{ label: string; angle: number; disabled?: boolean }>();
const emit = defineEmits<{ rotate: [angle: number, remember: boolean] }>();

let sliding = false;

function slide(event: Event) {
  const angle = (event.target as HTMLInputElement).valueAsNumber;
  emit("rotate", angle, !sliding);
  sliding = true;
}

function enterAngle(event: Event, currentAngle: number) {
  const input = event.target as HTMLInputElement;
  const angle = Number.isFinite(input.valueAsNumber)
    ? Math.max(-180, Math.min(180, input.valueAsNumber))
    : currentAngle;
  input.value = String(angle);
  emit("rotate", angle, true);
}
</script>

<template>
  <div class="rotation-control">
    <span>{{ label }}</span>
    <input
      :aria-label="label"
      type="range"
      min="-180"
      max="180"
      :value="angle"
      :disabled="disabled"
      @input="slide"
      @change="sliding = false"
      @blur="sliding = false"
    />
    <label class="rotation-value">
      <input
        :aria-label="`${label}角度`"
        type="number"
        min="-180"
        max="180"
        step="any"
        :value="angle"
        :disabled="disabled"
        @change="enterAngle($event, angle)"
      />°
    </label>
  </div>
</template>

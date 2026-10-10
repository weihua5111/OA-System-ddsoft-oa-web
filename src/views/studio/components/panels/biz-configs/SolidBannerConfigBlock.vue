<!--
  2026-10-08 chenweihua
  SolidBannerConfigBlock — 固定横幅背景颜色/样式配置
  对齐 design/SolidBannerConfig.vue：配色模式 + 自定义颜色，改用 Naive UI
-->
<script setup lang="ts">
import { computed } from 'vue';
import { NRadio, NRadioGroup } from 'naive-ui';
import type { BusinessComponentConfig } from '../../../types/business';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

const THEME_GRADIENT = Object.freeze({ from: '#4a6cf7', to: '#0a36b5' });

const cfg = () => props.config as Record<string, unknown>;

const mode = computed(() => (cfg().bannerColorMode === 'custom' ? 'custom' : 'theme'));
const color = computed(() => (cfg().bannerColor as string) || '#0E42D2');

function onMode(val: 'theme' | 'custom') {
  emit('commit', {
    bannerColorMode: val,
    gradient: val === 'theme' ? { ...THEME_GRADIENT } : { from: color.value, to: color.value }
  });
}

function onColor(val: string) {
  const v = val || '#0E42D2';
  emit('commit', { bannerColor: v, gradient: { from: v, to: v } });
}
</script>

<template>
  <div class="config-panel">
    <div class="config-row">
      <span class="config-label">配色模式：</span>
      <NRadioGroup :value="mode" @update:value="onMode">
        <NRadio value="theme">主题色</NRadio>
        <NRadio value="custom">自定义</NRadio>
      </NRadioGroup>
    </div>
    <div v-if="mode === 'custom'" class="config-row">
      <span class="config-label">颜色：</span>
      <NColorPicker :value="color" :show-alpha="false" @update:value="onColor" />
    </div>
    <p class="config-tip">「主题色」跟随系统主题，「自定义」可在此选择横幅背景色。</p>
  </div>
</template>

<style scoped>
/* 布局（两列网格 / .config-row / .config-label / .config-tip）统一走全局 config-block.css，
 * 本处不再覆盖 .config-panel，避免 scoped 优先级打散全局网格。 */
</style>

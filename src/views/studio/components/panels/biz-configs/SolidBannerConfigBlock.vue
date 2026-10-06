<!--
  2026-10-06 chenweihua
  SolidBannerConfigBlock — 固定横幅设置块
  对齐 design/SolidBannerConfig.vue：颜色模式（主题/自定义）+ 自定义颜色。
  契约键 bannerColorMode/bannerColor（后端复用）；同时映射为 viewer 消费的 gradient 渐变。
-->
<script setup lang="ts">
import { computed } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

/** design 默认主题渐变两端（近似设计稿品牌蓝） */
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
  <div>
    <div class="bcfg-field">
      <label class="bcfg-label">颜色模式</label>
      <div class="bcfg-radio-group">
        <label class="bcfg-radio" :class="{ 'is-active': mode === 'theme' }">
          <input type="radio" :checked="mode === 'theme'" @change="onMode('theme')" />
          <span>主题色</span>
        </label>
        <label class="bcfg-radio" :class="{ 'is-active': mode === 'custom' }">
          <input type="radio" :checked="mode === 'custom'" @change="onMode('custom')" />
          <span>自定义</span>
        </label>
      </div>
    </div>
    <div v-if="mode === 'custom'" class="bcfg-field">
      <label class="bcfg-label">横幅颜色</label>
      <div class="bcfg-row">
        <span class="bcfg-color">
          <input type="color" :value="color" @input="onColor(($event.target as HTMLInputElement).value)" />
          <span class="bcfg-color-value">{{ color }}</span>
        </span>
      </div>
    </div>
    <p class="bcfg-hint">主题色跟随企业品牌渐变；自定义时使用所选纯色横幅。</p>
  </div>
</template>

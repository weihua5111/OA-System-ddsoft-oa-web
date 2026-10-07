<!--
  2026-10-06 chenweihua
  LayoutRegionBgEditorBlock — 区域背景设置子面板
  对齐 design/LayoutRegionBgConfig：支持 none / color / gradient / image 四类型。
  极简实现：单类型选择 + 对应控件；渐变预设 8 条；图片上传复用 uploadDesignAsset。
  提交 shape：{ type, color, gradient, image, repeat, size, position }。
-->
<script setup lang="ts">
import { ref } from 'vue';

export type LayoutBgType = 'none' | 'color' | 'gradient' | 'image';

export interface LayoutRegionBg {
  type: LayoutBgType;
  color?: string;
  gradient?: string;
  image?: string;
  repeat?: string;
  size?: string;
  position?: string;
}

const props = defineProps<{
  modelValue: LayoutRegionBg;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', v: LayoutRegionBg): void;
}>();

const uploading = ref(false);
const fileRef = ref<HTMLInputElement | null>(null);

function patch(partial: Partial<LayoutRegionBg>) {
  emit('update:modelValue', { ...props.modelValue, ...partial });
}

const presets = [
  'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
  'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
  'linear-gradient(135deg, #30cfd0 0%, #330867 100%)',
  'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
  'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
  'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
  'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)'
];

function pickImage() {
  fileRef.value?.click();
}

async function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  uploading.value = true;
  try {
    const { uploadDesignAsset } = await import('@/views/design/api/file');
    const url = await uploadDesignAsset(file);
    if (url) patch({ image: url, type: 'image' });
  } catch {
    // 上传失败静默
  } finally {
    uploading.value = false;
  }
}
</script>

<template>
  <div class="lrbg-block">
    <div class="bcfg-field">
      <label class="bcfg-label">背景类型</label>
      <select
        class="bcfg-select"
        :value="modelValue.type ?? 'none'"
        @change="patch({ type: ($event.target as HTMLSelectElement).value as LayoutBgType })"
      >
        <option value="none">无背景</option>
        <option value="color">纯色</option>
        <option value="gradient">渐变</option>
        <option value="image">图片</option>
      </select>
    </div>

    <template v-if="modelValue.type === 'color'">
      <div class="bcfg-row">
        <span class="bcfg-label u-m0 u-noshrink">颜色</span>
        <div class="bcfg-color">
          <input
            type="color"
            :value="modelValue.color || '#ffffff'"
            @input="patch({ color: ($event.target as HTMLInputElement).value })"
          />
          <span class="bcfg-color-value">{{ modelValue.color || '#ffffff' }}</span>
        </div>
      </div>
    </template>

    <template v-if="modelValue.type === 'gradient'">
      <div class="bcfg-field">
        <label class="bcfg-label">预设渐变</label>
        <div class="lrbg-presets">
          <button
            v-for="g in presets"
            :key="g"
            type="button"
            class="lrbg-preset"
            :class="{ active: modelValue.gradient === g }"
            :style="{ background: g }"
            @click="patch({ gradient: g })"
          />
        </div>
      </div>
      <div class="bcfg-field">
        <label class="bcfg-label">自定义渐变</label>
        <input
          type="text"
          class="bcfg-input"
          :value="modelValue.gradient || ''"
          placeholder="CSS linear-gradient(...)"
          @input="patch({ gradient: ($event.target as HTMLInputElement).value })"
        />
      </div>
    </template>

    <template v-if="modelValue.type === 'image'">
      <div class="bcfg-field">
        <input ref="fileRef" type="file" accept="image/*" class="is-hidden" @change="onFileChange" />
        <button type="button" class="bcfg-list-add bcfg-refresh" :disabled="uploading" @click="pickImage">
          {{ uploading ? '上传中' : modelValue.image ? '更换图片' : '上传图片' }}
        </button>
        <p v-if="modelValue.image" class="bcfg-hint">{{ modelValue.image }}</p>
      </div>
      <div class="bcfg-row">
        <span class="bcfg-label u-m0 u-noshrink">重复</span>
        <select
          class="bcfg-select"
          :value="modelValue.repeat || 'no-repeat'"
          @change="patch({ repeat: ($event.target as HTMLSelectElement).value })"
        >
          <option value="no-repeat">不重复</option>
          <option value="repeat">重复</option>
          <option value="repeat-x">水平重复</option>
          <option value="repeat-y">垂直重复</option>
        </select>
      </div>
      <div class="bcfg-row">
        <span class="bcfg-label u-m0 u-noshrink">尺寸</span>
        <select
          class="bcfg-select"
          :value="modelValue.size || 'cover'"
          @change="patch({ size: ($event.target as HTMLSelectElement).value })"
        >
          <option value="cover">覆盖</option>
          <option value="contain">适应</option>
          <option value="auto">原始</option>
        </select>
      </div>
      <div class="bcfg-row">
        <span class="bcfg-label u-m0 u-noshrink">位置</span>
        <select
          class="bcfg-select"
          :value="modelValue.position || 'center'"
          @change="patch({ position: ($event.target as HTMLSelectElement).value })"
        >
          <option value="center">居中</option>
          <option value="top">顶部</option>
          <option value="bottom">底部</option>
          <option value="left">左侧</option>
          <option value="right">右侧</option>
        </select>
      </div>
    </template>
  </div>
</template>

<style scoped>
.lrbg-presets {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  margin-top: 6px;
}
.lrbg-preset {
  height: 22px;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  cursor: pointer;
}
.lrbg-preset.active {
  outline: 2px solid #3b82f6;
  outline-offset: 1px;
}
.u-m0 {
  margin: 0;
}
.u-noshrink {
  flex-shrink: 0;
}
.is-hidden {
  display: none;
}
</style>

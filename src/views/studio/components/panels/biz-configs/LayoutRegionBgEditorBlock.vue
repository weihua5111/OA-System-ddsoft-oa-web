<!--
  2026-10-08 chenweihua
  LayoutRegionBgEditorBlock — 区域背景设置子面板
  对齐 design/LayoutRegionBgConfig.vue 布局（grid 2 列 + label 64px 右对齐），
  控件全部替换为 naive-ui（NSelect/NColorPicker/NInput/NInputNumber/NButton）。
  保留 script 逻辑与 update:modelValue 契约。
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import { NButton, NColorPicker, NInput, NSelect } from 'naive-ui';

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

/** 内联 toLayoutBgStyle 等价逻辑（不引 design utils，保持组件自洽） */
const previewStyle = computed(() => {
  const bg = props.modelValue;
  if (!bg || bg.type === 'none') return {};
  if (bg.type === 'color') return { background: bg.color || '#ffffff' };
  if (bg.type === 'gradient') {
    return { background: bg.gradient || 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' };
  }
  if (bg.type === 'image') {
    const url = (bg.image || '').trim();
    if (!url) return {};
    return {
      backgroundImage: `url(${url})`,
      backgroundRepeat: bg.repeat || 'no-repeat',
      backgroundSize: bg.size || 'cover',
      backgroundPosition: bg.position || 'center'
    };
  }
  return {};
});

const typeOptions = [
  { value: 'none', label: '无背景' },
  { value: 'color', label: '纯色' },
  { value: 'gradient', label: '渐变' },
  { value: 'image', label: '背景图' }
];

const repeatOptions = [
  { value: 'no-repeat', label: '不重复' },
  { value: 'repeat', label: '重复' },
  { value: 'repeat-x', label: '水平重复' },
  { value: 'repeat-y', label: '垂直重复' }
];

const sizeOptions = [
  { value: 'cover', label: '覆盖铺满' },
  { value: 'contain', label: '完整显示' },
  { value: 'auto', label: '原始尺寸' }
];

const positionOptions = [
  { value: 'center', label: '居中' },
  { value: 'left top', label: '左上' },
  { value: 'right top', label: '右上' },
  { value: 'left bottom', label: '左下' },
  { value: 'right bottom', label: '右下' },
  { value: 'center center', label: '正中' }
];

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
    <!-- 背景类型 -->
    <div class="field">
      <span class="label">背景类型</span>
      <NSelect
        :value="modelValue.type ?? 'none'"
        :options="typeOptions"
        size="small"
        class="ctrl"
        @update:value="val => patch({ type: val as LayoutBgType })"
      />
    </div>

    <!-- 纯色 -->
    <template v-if="modelValue.type === 'color'">
      <div class="field">
        <span class="label">背景色</span>
        <div class="ctrl-inline">
          <NColorPicker
            :value="modelValue.color || '#ffffff'"
            size="small"
            @update:value="val => patch({ color: val })"
          />
          <NInput
            :value="modelValue.color || ''"
            size="small"
            placeholder="#ffffff"
            class="color-text"
            @update:value="val => patch({ color: val })"
          />
        </div>
      </div>
    </template>

    <!-- 渐变 -->
    <template v-if="modelValue.type === 'gradient'">
      <div class="field span-2">
        <span class="label">预设渐变</span>
        <div class="presets">
          <button
            v-for="g in presets"
            :key="g"
            type="button"
            class="preset"
            :class="{ active: modelValue.gradient === g }"
            :style="{ background: g }"
            @click="patch({ gradient: g })"
          />
        </div>
      </div>
      <div class="field span-2">
        <span class="label">自定义渐变</span>
        <NInput
          :value="modelValue.gradient || ''"
          size="small"
          placeholder="CSS linear-gradient(...)"
          class="ctrl"
          @update:value="val => patch({ gradient: val })"
        />
      </div>
    </template>

    <!-- 背景图 -->
    <template v-if="modelValue.type === 'image'">
      <div class="field">
        <span class="label">图片地址</span>
        <NInput
          :value="modelValue.image || ''"
          size="small"
          placeholder="https://..."
          class="ctrl"
          @update:value="(val: string) => patch({ image: val })"
        />
      </div>
      <div class="field">
        <span class="label">上传</span>
        <input ref="fileRef" type="file" accept="image/*" class="is-hidden" @change="onFileChange" />
        <NButton type="primary" size="small" :loading="uploading" @click="pickImage">
          {{ uploading ? '上传中...' : '上传背景图' }}
        </NButton>
      </div>
      <div class="field">
        <span class="label">重复</span>
        <NSelect
          :value="modelValue.repeat || 'no-repeat'"
          :options="repeatOptions"
          size="small"
          class="ctrl"
          @update:value="val => patch({ repeat: val })"
        />
      </div>
      <div class="field">
        <span class="label">尺寸</span>
        <NSelect
          :value="modelValue.size || 'cover'"
          :options="sizeOptions"
          size="small"
          class="ctrl"
          @update:value="val => patch({ size: val })"
        />
      </div>
      <div class="field">
        <span class="label">位置</span>
        <NSelect
          :value="modelValue.position || 'center'"
          :options="positionOptions"
          size="small"
          class="ctrl"
          @update:value="val => patch({ position: val })"
        />
      </div>
      <div v-if="modelValue.image" class="field">
        <span class="label">预览</span>
        <div class="bg-preview" :style="previewStyle" />
      </div>
    </template>
  </div>
</template>

<style scoped>
.lrbg-block {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 12px;
  width: 100%;
}
.field {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.span-2 {
  grid-column: 1 / -1;
}
/* 2026-10-10：label 从 64px 对齐到全局 110px 等宽锁，否则本块与其它块的
 * 控件起始位置错开（对不齐 = 用户说的「不整齐」）。
 * width + flex + max-width 三锁，保证「名称：/颜色：/透明度：」起点完全一致。 */
.label {
  width: 110px;
  flex: 0 0 110px;
  max-width: 110px;
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  line-height: 28px;
  white-space: nowrap;
  overflow: visible;
}
/* width:auto !important 是必需的（见 config-block.css「铁律①」）：
 * naive-ui 的 NInput/NColorPicker 根节点自带 width:100%，只写 flex:1
 * 会被反扑（色块拉成整条 / 输入框被挤成竖排单字）。 */
.ctrl {
  flex: 1 1 0;
  width: auto !important;
  min-width: 0;
}
.ctrl-inline {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1 1 0;
  width: auto !important;
  min-width: 0;
}
.color-text {
  flex: 1;
  min-width: 0;
}
.is-hidden {
  display: none;
}
.presets {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  flex: 1;
}
.preset {
  height: 22px;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  cursor: pointer;
}
.preset.active {
  outline: 2px solid #3b82f6;
  outline-offset: 1px;
}
.bg-preview {
  flex: 1;
  height: 36px;
  border-radius: 4px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  background-color: var(--fill-2, rgb(247, 248, 250));
}
</style>

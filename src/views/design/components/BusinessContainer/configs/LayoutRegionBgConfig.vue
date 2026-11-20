<script lang="ts" setup>
/**
 * 20260914-chenweihua-布局容器区域背景配置块（一行两列）
 */
import { computed, ref } from 'vue';
import { ElMessage } from 'element-plus';
import type { LayoutBgType, LayoutRegionBackground } from '@/views/design/types/businessContainer';
import { uploadDesignAsset } from '@/views/design/api/file';
import { toLayoutBgStyle } from '@/views/design/utils/layoutBackground';
import GradientEditor from '@/layouts/modules/theme-drawer/components/gradient-editor.vue';

const props = defineProps<{
  modelValue: LayoutRegionBackground;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: LayoutRegionBackground): void;
}>();

const model = computed(() => props.modelValue);
const uploading = ref(false);
const fileInputRef = ref<HTMLInputElement | null>(null);

const gradientPresets = [
  'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
  'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
  'linear-gradient(135deg, #30cfd0 0%, #330867 100%)',
  'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
  'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
  'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
  'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)'
];

const previewStyle = computed(() => toLayoutBgStyle(model.value));

function patch(partial: Partial<LayoutRegionBackground>) {
  emit('update:modelValue', { ...model.value, ...partial });
}

function onTypeChange(type: LayoutBgType) {
  patch({ type });
}

function onColorChange(color: string | null) {
  // 20260914-chenweihua-清空取色器时回落到白色，保证仍触发刷画布
  patch({ color: color || '#ffffff' });
}

function pickFile() {
  fileInputRef.value?.click();
}

async function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  uploading.value = true;
  try {
    const url = await uploadDesignAsset(file);
    if (url) {
      patch({ image: url, type: 'image' });
      ElMessage.success('背景图上传成功');
    }
  } catch (err) {
    console.error(err);
    ElMessage.error('背景图上传失败');
  } finally {
    uploading.value = false;
  }
}
</script>

<template>
  <!-- 20260914-chenweihua-单区域背景：一行两列 -->
  <div class="layout-region-bg">
    <div class="field">
      <span class="label">背景类型</span>
      <ElSelect :model-value="model.type" class="ctrl" @change="onTypeChange">
        <ElOption label="无背景" value="none" />
        <ElOption label="纯色" value="color" />
        <ElOption label="渐变" value="gradient" />
        <ElOption label="背景图" value="image" />
      </ElSelect>
    </div>

    <div v-if="model.type === 'color'" class="field">
      <span class="label">背景色</span>
      <div class="ctrl-inline">
        <ElColorPicker
          :model-value="model.color"
          show-alpha
          @change="onColorChange"
          @active-change="
            (c: string | null) => {
              if (c) patch({ color: c });
            }
          "
        />
        <ElInput :model-value="model.color" class="color-text" @input="(v: string) => patch({ color: v })" />
      </div>
    </div>

    <div v-if="model.type === 'gradient'" class="field span-2">
      <GradientEditor
        :value="model.gradient"
        :presets="gradientPresets"
        @update:value="(v: string) => patch({ gradient: v })"
      />
    </div>

    <template v-if="model.type === 'image'">
      <div class="field">
        <span class="label">图片地址</span>
        <ElInput
          :model-value="model.image"
          placeholder="https://..."
          class="ctrl"
          @input="(v: string) => patch({ image: v })"
        />
      </div>
      <div class="field">
        <span class="label">上传</span>
        <ElButton type="primary" size="small" :loading="uploading" @click="pickFile">上传背景图</ElButton>
        <input ref="fileInputRef" type="file" accept="image/*" class="hidden-input" @change="onFileChange" />
      </div>
      <div class="field">
        <span class="label">重复</span>
        <ElSelect :model-value="model.repeat" class="ctrl" @change="(v: string) => patch({ repeat: v as any })">
          <ElOption label="不重复" value="no-repeat" />
          <ElOption label="重复" value="repeat" />
          <ElOption label="水平重复" value="repeat-x" />
          <ElOption label="垂直重复" value="repeat-y" />
        </ElSelect>
      </div>
      <div class="field">
        <span class="label">尺寸</span>
        <ElSelect :model-value="model.size" class="ctrl" @change="(v: string) => patch({ size: v as any })">
          <ElOption label="覆盖铺满" value="cover" />
          <ElOption label="完整显示" value="contain" />
          <ElOption label="原始尺寸" value="auto" />
        </ElSelect>
      </div>
      <div class="field">
        <span class="label">位置</span>
        <ElSelect :model-value="model.position" class="ctrl" @change="(v: string) => patch({ position: v })">
          <ElOption label="居中" value="center" />
          <ElOption label="左上" value="left top" />
          <ElOption label="右上" value="right top" />
          <ElOption label="左下" value="left bottom" />
          <ElOption label="右下" value="right bottom" />
          <ElOption label="正中" value="center center" />
        </ElSelect>
      </div>
      <div v-if="model.image" class="field">
        <span class="label">预览</span>
        <div class="bg-preview" :style="previewStyle" />
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
.layout-region-bg {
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

.label {
  flex: 0 0 64px;
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  line-height: 28px;
}

.ctrl {
  flex: 1;
  min-width: 0;
}

.ctrl-inline {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
}

.color-text {
  flex: 1;
  min-width: 0;
}

.hidden-input {
  display: none;
}

.bg-preview {
  flex: 1;
  height: 36px;
  border-radius: 4px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  background-color: var(--fill-2, rgb(247, 248, 250));
}
</style>

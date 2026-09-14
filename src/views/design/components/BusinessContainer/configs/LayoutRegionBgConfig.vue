<script lang="ts" setup>
/**
 * 20260914-chenweihua-布局容器区域背景配置块
 * 交互对齐主题配置「通用背景设置」：无背景 / 纯色 / 渐变 / 背景图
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
  if (color) patch({ color });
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
  <!-- 20260914-chenweihua-单区域背景设置（对齐主题「通用背景设置」） -->
  <div class="layout-region-bg">
    <div class="config-row">
      <span class="label">背景类型</span>
      <ElSelect :model-value="model.type" class="flex-1" @change="onTypeChange">
        <ElOption label="无背景" value="none" />
        <ElOption label="纯色" value="color" />
        <ElOption label="渐变" value="gradient" />
        <ElOption label="背景图" value="image" />
      </ElSelect>
    </div>

    <template v-if="model.type === 'color'">
      <div class="config-row">
        <span class="label">背景色</span>
        <ElColorPicker :model-value="model.color" show-alpha @change="onColorChange" />
        <ElInput :model-value="model.color" class="color-text" @change="(v: string) => patch({ color: v })" />
      </div>
    </template>

    <template v-if="model.type === 'gradient'">
      <GradientEditor
        :value="model.gradient"
        :presets="gradientPresets"
        @update:value="(v: string) => patch({ gradient: v })"
      />
    </template>

    <template v-if="model.type === 'image'">
      <div class="config-row">
        <span class="label">图片地址</span>
        <ElInput
          :model-value="model.image"
          placeholder="https://..."
          class="flex-1"
          @change="(v: string) => patch({ image: v })"
        />
      </div>
      <div class="config-row">
        <span class="label">上传</span>
        <ElButton type="primary" size="small" :loading="uploading" @click="pickFile">上传背景图</ElButton>
        <input ref="fileInputRef" type="file" accept="image/*" class="hidden-input" @change="onFileChange" />
      </div>
      <div class="config-row">
        <span class="label">重复</span>
        <ElSelect :model-value="model.repeat" class="flex-1" @change="(v: string) => patch({ repeat: v as any })">
          <ElOption label="不重复" value="no-repeat" />
          <ElOption label="重复" value="repeat" />
          <ElOption label="水平重复" value="repeat-x" />
          <ElOption label="垂直重复" value="repeat-y" />
        </ElSelect>
      </div>
      <div class="config-row">
        <span class="label">尺寸</span>
        <ElSelect :model-value="model.size" class="flex-1" @change="(v: string) => patch({ size: v as any })">
          <ElOption label="覆盖(cover)" value="cover" />
          <ElOption label="包含(contain)" value="contain" />
          <ElOption label="原始(auto)" value="auto" />
        </ElSelect>
      </div>
      <div v-if="model.image" class="config-row">
        <span class="label">预览</span>
        <div class="bg-preview" :style="previewStyle" />
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
.layout-region-bg {
  width: 100%;
}

.config-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 10px;

  .label {
    flex: 0 0 88px;
    font-size: 13px;
    color: #606266;
    line-height: 32px;
  }

  .flex-1 {
    flex: 1;
    min-width: 140px;
  }

  .color-text {
    width: 140px;
  }
}

.hidden-input {
  display: none;
}

.bg-preview {
  width: 100%;
  max-width: 220px;
  height: 56px;
  border-radius: 4px;
  border: 1px solid #ebeef5;
  background-color: #f5f7fa;
}
</style>

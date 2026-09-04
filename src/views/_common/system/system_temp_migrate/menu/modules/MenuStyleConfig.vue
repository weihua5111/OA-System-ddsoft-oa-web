<script setup lang="ts">
/**
 * 菜单样式配置面板组件
 * 支持：选中颜色、背景颜色、字体颜色、字体大小、字体粗细、自定义样式JSON
 */
import { computed, ref, watch } from 'vue';
import { NFormItem, NColorPicker, NInputNumber, NSelect, NSwitch, NInput, NGrid, NFormItemGi } from 'naive-ui';
import type { SelectOption } from 'naive-ui';


import { $t } from '@/locales';

defineOptions({
  name: 'MenuStyleConfig'
});

interface MenuStyleConfig {
  /** 选中颜色 */
  selectedColor?: string;
  /** 背景颜色 */
  backgroundColor?: string;
  /** 字体颜色 */
  fontColor?: string;
  /** 字体大小 */
  fontSize?: number;
  /** 字体粗细 */
  fontWeight?: string | number;
  /** 自定义样式JSON */
  customStyle?: string;
}

interface Props {
  modelValue?: MenuStyleConfig;
  menuId?: number;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => ({
    selectedColor: undefined,
    backgroundColor: undefined,
    fontColor: undefined,
    fontSize: 14,
    fontWeight: 'normal',
    customStyle: ''
  }),
  menuId: undefined
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: MenuStyleConfig): void;
  (e: 'change', value: MenuStyleConfig): void;
}>();

const localConfig = ref<MenuStyleConfig>({
  selectedColor: undefined,
  backgroundColor: undefined,
  fontColor: undefined,
  fontSize: 14,
  fontWeight: 'normal',
  customStyle: ''
});

// 字体粗细选项
const fontWeightOptions: SelectOption[] = [
  { label: '正常', value: 'normal' },
  { label: '中等', value: '500' },
  { label: '粗体', value: 'bold' },
  { label: '特粗', value: '800' }
];

// 字体大小预设
const fontSizePresets = [12, 14, 16, 18, 20, 24];

// 是否显示高级样式
const showAdvancedStyle = ref(false);

// 监听外部值变化
watch(
  () => props.modelValue,
  newVal => {
    if (newVal) {
      localConfig.value = { ...newVal };
    }
  },
  { immediate: true, deep: true }
);

// 本地变化同步到外部
watch(
  localConfig,
  () => {
    emit('update:modelValue', localConfig.value);
    emit('change', localConfig.value);
  },
  { deep: true }
);

// 暴露方法
defineExpose({
  getConfig: () => localConfig.value
});
</script>

<template>
  <div class="menu-style-config">
    <NGrid :cols="2" :x-gap="16" :y-gap="12" responsive="screen" item-responsive>
      <!-- 选中颜色 -->
      <NFormItemGi :span="1" :label="$t('page.system.menu.style.selectedColor')">
        <NColorPicker
          v-model:value="localConfig.selectedColor"
          :show-alpha="true"
          :modes="['hex', 'rgb', 'hsl']"
          :label="$t('page.system.menu.style.selectedColor')"
          class="w-full"
        />
      </NFormItemGi>

      <!-- 背景颜色 -->
      <NFormItemGi :span="1" :label="$t('page.system.menu.style.backgroundColor')">
        <NColorPicker
          v-model:value="localConfig.backgroundColor"
          :show-alpha="true"
          :modes="['hex', 'rgb', 'hsl']"
          :label="$t('page.system.menu.style.backgroundColor')"
          class="w-full"
        />
      </NFormItemGi>

      <!-- 字体颜色 -->
      <NFormItemGi :span="1" :label="$t('page.system.menu.style.fontColor')">
        <NColorPicker
          v-model:value="localConfig.fontColor"
          :show-alpha="true"
          :modes="['hex', 'rgb', 'hsl']"
          :label="$t('page.system.menu.style.fontColor')"
          class="w-full"
        />
      </NFormItemGi>

      <!-- 字体大小 -->
      <NFormItemGi :span="1" :label="$t('page.system.menu.style.fontSize')">
        <NInputNumber
          v-model:value="localConfig.fontSize"
          :min="10"
          :max="32"
          :step="1"
          :show-button="true"
          class="w-full"
        >
          <template #suffix>px</template>
        </NInputNumber>
      </NFormItemGi>

      <!-- 字体粗细 -->
      <NFormItemGi :span="1" :label="$t('page.system.menu.style.fontWeight')">
        <NSelect
          v-model:value="localConfig.fontWeight"
          :options="fontWeightOptions"
          :placeholder="$t('page.system.menu.style.fontWeightPlaceholder')"
          class="w-full"
        />
      </NFormItemGi>
    </NGrid>

    <!-- 自定义样式JSON -->
    <NFormItem :label="$t('page.system.menu.style.customStyle')" class="mt-16px">
      <NInput
        v-model:value="localConfig.customStyle"
        type="textarea"
        :rows="3"
        :placeholder="$t('page.system.menu.style.customStylePlaceholder')"
      />
    </NFormItem>

    <!-- 预览区域 -->
    <div class="style-preview mt-16px">
      <div class="preview-label">{{ $t('page.system.menu.style.preview') }}</div>
      <div
        class="preview-item"
        :style="{
          color: localConfig.fontColor,
          backgroundColor: localConfig.backgroundColor,
          fontSize: localConfig.fontSize ? `${localConfig.fontSize}px` : '14px',
          fontWeight: localConfig.fontWeight
        }"
      >
        {{ $t('page.system.menu.style.previewText') }}
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.menu-style-config {
  padding: 8px 0;

  .style-preview {
    padding: 12px;
    background: var(--n-color);
    border-radius: 6px;

    .preview-label {
      font-size: 12px;
      color: var(--n-text-color-3);
      margin-bottom: 8px;
    }

    .preview-item {
      padding: 8px 16px;
      border-radius: 4px;
      border: 1px solid var(--n-border-color);
      display: inline-block;
    }
  }
}
</style>

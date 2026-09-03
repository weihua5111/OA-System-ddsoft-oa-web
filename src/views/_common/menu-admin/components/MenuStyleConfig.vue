<script setup lang="ts">
/**
 * 菜单样式配置组件 - Menu Style Configuration Component
 *
 * 功能：
 * 1. 提供完整的菜单样式配置
 * 2. 颜色配置（主色、背景、文字、边框）
 * 3. 字体配置（大小、粗细、样式）
 * 4. 边框和阴影配置
 * 5. 悬停效果配置
 * 6. 图标样式配置
 * 7. 预设模板和实时预览
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { defineOptions, ref, computed, watch, onMounted } from 'vue';
import {
  NForm,
  NFormItem,
  NInput,
  NColorPicker,
  NButton,
  NSpace,
  NGrid,
  NGi,
  NInputNumber,
  NSwitch,
  NCard,
  NIcon,
  NSelect,
  NSlider,
  NDivider,
  NText,
  useMessage
} from 'naive-ui';
import {
  RefreshOutline,
  CopyOutline,
  CheckmarkOutline,
  DownloadOutline,
  TextOutline
} from '@vicons/ionicons5';;;

export interface MenuStyleConfig {
  // 颜色配置
  primaryColor: string;
  backgroundColor: string;
  textColor: string;
  textHoverColor: string;
  borderColor: string;
  borderHoverColor: string;
  activeColor: string;
  activeBackgroundColor: string;

  // 字体配置
  fontSize: number;
  fontWeight: string;
  fontFamily: string;
  textAlign: 'left' | 'center' | 'right';

  // 边框配置
  borderWidth: number;
  borderStyle: 'solid' | 'dashed' | 'dotted';
  borderRadius: number;

  // 阴影配置
  boxShadowEnabled: boolean;
  boxShadow: string;
  boxShadowHover: string;

  // 悬停效果
  hoverEffect: 'none' | 'scale' | 'translateUp' | 'shadow' | 'glow';
  hoverScale: number;
  hoverTranslateY: number;
  hoverTransitionDuration: number;

  // 图标配置
  iconSize: number;
  iconColor: string;
  iconMarginRight: number;
  showIcon: boolean;

  // 间距配置
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
  marginBottom: number;
}

defineOptions({ name: 'MenuStyleConfig' });

const props = defineProps<{
  modelValue?: MenuStyleConfig;
  configKey?: string;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: MenuStyleConfig): void;
  (e: 'change', value: MenuStyleConfig): void;
}>();

const message = useMessage();

// ==================== 默认配置 ====================
const defaultConfig: MenuStyleConfig = {
  primaryColor: '#1890ff',
  backgroundColor: '#ffffff',
  textColor: '#333333',
  textHoverColor: '#1890ff',
  borderColor: '#e8e8e8',
  borderHoverColor: '#1890ff',
  activeColor: '#1890ff',
  activeBackgroundColor: '#e6f7ff',
  fontSize: 14,
  fontWeight: 'normal',
  fontFamily: 'inherit',
  textAlign: 'left',
  borderWidth: 1,
  borderStyle: 'solid',
  borderRadius: 4,
  boxShadowEnabled: false,
  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
  boxShadowHover: '0 4px 16px rgba(0, 0, 0, 0.15)',
  hoverEffect: 'none',
  hoverScale: 1,
  hoverTranslateY: 0,
  hoverTransitionDuration: 300,
  iconSize: 16,
  iconColor: '#666666',
  iconMarginRight: 8,
  showIcon: true,
  paddingTop: 8,
  paddingRight: 16,
  paddingBottom: 8,
  paddingLeft: 16,
  marginBottom: 0
};

// 预设模板
const presetTemplates: Array<{
  name: string;
  config: MenuStyleConfig;
}> = [
  {
    name: '默认样式',
    config: { ...defaultConfig }
  },
  {
    name: '扁平简约',
    config: {
      ...defaultConfig,
      borderRadius: 0,
      borderWidth: 0,
      boxShadowEnabled: false,
      paddingTop: 10,
      paddingBottom: 10
    }
  },
  {
    name: '卡片风格',
    config: {
      ...defaultConfig,
      borderRadius: 8,
      borderWidth: 0,
      boxShadowEnabled: true,
      boxShadow: '0 2px 12px rgba(0, 0, 0, 0.08)',
      paddingTop: 12,
      paddingBottom: 12
    }
  },
  {
    name: '按钮风格',
    config: {
      ...defaultConfig,
      borderRadius: 20,
      primaryColor: '#1890ff',
      backgroundColor: '#1890ff',
      textColor: '#ffffff',
      borderWidth: 0,
      hoverEffect: 'scale',
      hoverScale: 1.05
    }
  },
  {
    name: '科技感',
    config: {
      ...defaultConfig,
      primaryColor: '#722ed1',
      activeColor: '#722ed1',
      activeBackgroundColor: 'rgba(114, 46, 209, 0.1)',
      borderColor: 'rgba(114, 46, 209, 0.3)',
      borderHoverColor: '#722ed1',
      hoverEffect: 'glow',
      borderRadius: 4,
      boxShadowEnabled: true,
      boxShadow: '0 0 10px rgba(114, 46, 209, 0.2)'
    }
  },
  {
    name: '渐变风格',
    config: {
      ...defaultConfig,
      primaryColor: '#1890ff',
      backgroundColor: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      textColor: '#ffffff',
      borderWidth: 0,
      borderRadius: 8,
      hoverEffect: 'scale',
      hoverScale: 1.02
    }
  }
];

// 当前配置
const localConfig = ref<MenuStyleConfig>({ ...defaultConfig });

// 字体粗细选项
const fontWeightOptions = [
  { label: '正常', value: 'normal' },
  { label: '细体', value: '300' },
  { label: '中等', value: '500' },
  { label: '粗体', value: 'bold' }
];

// 文字对齐选项
const textAlignOptions = [
  { label: '左对齐', value: 'left' },
  { label: '居中', value: 'center' },
  { label: '右对齐', value: 'right' }
];

// 边框样式选项
const borderStyleOptions = [
  { label: '实线', value: 'solid' },
  { label: '虚线', value: 'dashed' },
  { label: '点线', value: 'dotted' }
];

// 悬停效果选项
const hoverEffectOptions = [
  { label: '无', value: 'none' },
  { label: '缩放', value: 'scale' },
  { label: '上移', value: 'translateUp' },
  { label: '阴影', value: 'shadow' },
  { label: '发光', value: 'glow' }
];

// ==================== 方法 ====================

/** 初始化配置 */
function initConfig() {
  if (props.modelValue) {
    localConfig.value = { ...props.modelValue };
  } else {
    localConfig.value = { ...defaultConfig };
  }
}

/** 应用预设模板 */
function applyPreset(index: number) {
  const template = presetTemplates[index];
  if (template) {
    localConfig.value = { ...template.config };
    emit('update:modelValue', localConfig.value);
    emit('change', localConfig.value);
    message.success(`已应用"${template.name}"模板`);
  }
}

/** 重置为默认 */
function resetToDefault() {
  localConfig.value = { ...defaultConfig };
  emit('update:modelValue', localConfig.value);
  emit('change', localConfig.value);
  message.success('已重置为默认配置');
}

/** 复制配置 */
function copyConfig() {
  const configStr = JSON.stringify(localConfig.value, null, 2);
  navigator.clipboard.writeText(configStr).then(() => {
    message.success('配置已复制到剪贴板');
  }).catch(() => {
    message.error('复制失败，请手动复制');
  });
}

/** 导入配置 */
function importConfig() {
  const configStr = prompt('请粘贴JSON配置:');
  if (configStr) {
    try {
      const config = JSON.parse(configStr);
      if (typeof config === 'object' && config !== null) {
        localConfig.value = { ...defaultConfig, ...config };
        emit('update:modelValue', localConfig.value);
        emit('change', localConfig.value);
        message.success('配置导入成功');
      }
    } catch {
      message.error('配置导入失败，请检查JSON格式');
    }
  }
}

/** 获取预览样式 */
const previewStyle = computed(() => {
  const c = localConfig.value;
  return {
    color: c.textColor,
    fontSize: `${c.fontSize}px`,
    fontWeight: c.fontWeight,
    fontFamily: c.fontFamily,
    textAlign: c.textAlign,
    backgroundColor: c.backgroundColor,
    border: `${c.borderWidth}px ${c.borderStyle} ${c.borderColor}`,
    borderRadius: `${c.borderRadius}px`,
    boxShadow: c.boxShadowEnabled ? c.boxShadow : 'none',
    padding: `${c.paddingTop}px ${c.paddingRight}px ${c.paddingBottom}px ${c.paddingLeft}px`,
    marginBottom: `${c.marginBottom}px`,
    cursor: 'pointer',
    transition: `all ${c.hoverTransitionDuration}ms ease`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: c.textAlign === 'center' ? 'center' : c.textAlign === 'right' ? 'flex-end' : 'flex-start',
    gap: c.showIcon ? `${c.iconMarginRight}px` : '0'
  };
});

// 监听配置变化
watch(localConfig, (newConfig) => {
  emit('update:modelValue', newConfig);
  emit('change', newConfig);
}, { deep: true });

// 监听外部配置变化
watch(() => props.modelValue, (newVal) => {
  if (newVal) {
    localConfig.value = { ...newVal };
  }
}, { deep: true });

// ==================== 生命周期 ====================
onMounted(() => {
  initConfig();
});

const formatScale = (value: number) => {
  return value.toFixed(2);
};
</script>

<template>
  <div class="menu-style-config">
    <!-- 预设模板 -->
    <NCard title="预设样式模板" size="small" class="mb-4">
      <template #header-extra>
        <NButton size="tiny" @click="resetToDefault">
          <template #icon>
            <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
          </template>
          重置为默认
        </NButton>
      </template>
      <NSpace>
        <NButton
          v-for="(template, index) in presetTemplates"
          :key="template.name"
          size="small"
          @click="applyPreset(index)"
        >
          <template #icon>
            <NIcon aria-hidden="true"><CheckmarkOutline /></NIcon>
          </template>
          {{ template.name }}
        </NButton>
      </NSpace>
    </NCard>

    <!-- 颜色配置 -->
    <NCard title="颜色配置" size="small" class="mb-4">
      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem label="主题色" label-placement="top">
            <NColorPicker
              v-model:value="localConfig.primaryColor"
              :show-alpha="false"
              :swatches="['#1890ff', '#52c41a', '#faad14', '#f5222d', '#722ed1', '#13c2c2', '#eb2f96', '#fa8c16']"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="背景色" label-placement="top">
            <NColorPicker
              v-model:value="localConfig.backgroundColor"
              :show-alpha="true"
              :show-alpha-text="false"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="文字颜色" label-placement="top">
            <NColorPicker
              v-model:value="localConfig.textColor"
              :show-alpha="false"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="悬停文字色" label-placement="top">
            <NColorPicker
              v-model:value="localConfig.textHoverColor"
              :show-alpha="false"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="边框颜色" label-placement="top">
            <NColorPicker
              v-model:value="localConfig.borderColor"
              :show-alpha="false"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="激活色" label-placement="top">
            <NColorPicker
              v-model:value="localConfig.activeColor"
              :show-alpha="false"
            />
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 字体配置 -->
    <NCard title="字体配置" size="small" class="mb-4">
      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem label="字体大小" label-placement="top">
            <NSpace vertical>
              <NText depth="3">{{ localConfig.fontSize }}px</NText>
              <NSlider
                v-model:value="localConfig.fontSize"
                :min="10"
                :max="24"
                :step="1"
              />
            </NSpace>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="字体粗细" label-placement="top">
            <NSelect
              v-model:value="localConfig.fontWeight"
              :options="fontWeightOptions"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="文字对齐" label-placement="top">
            <NSelect
              v-model:value="localConfig.textAlign"
              :options="textAlignOptions"
            />
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 边框配置 -->
    <NCard title="边框配置" size="small" class="mb-4">
      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem label="边框宽度" label-placement="top">
            <NSpace vertical>
              <NText depth="3">{{ localConfig.borderWidth }}px</NText>
              <NSlider
                v-model:value="localConfig.borderWidth"
                :min="0"
                :max="5"
                :step="1"
              />
            </NSpace>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="边框样式" label-placement="top">
            <NSelect
              v-model:value="localConfig.borderStyle"
              :options="borderStyleOptions"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="圆角" label-placement="top">
            <NSpace vertical>
              <NText depth="3">{{ localConfig.borderRadius }}px</NText>
              <NSlider
                v-model:value="localConfig.borderRadius"
                :min="0"
                :max="50"
                :step="1"
              />
            </NSpace>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 悬停效果 -->
    <NCard title="悬停效果" size="small" class="mb-4">
      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem label="悬停效果" label-placement="top">
            <NSelect
              v-model:value="localConfig.hoverEffect"
              :options="hoverEffectOptions"
            />
          </NFormItem>
        </NGi>
        <NGi v-if="localConfig.hoverEffect === 'scale'">
          <NFormItem label="缩放比例" label-placement="top">
            <NSpace vertical>
              <NText depth="3">{{ formatScale(localConfig.hoverScale) }}</NText>
              <NSlider
                v-model:value="localConfig.hoverScale"
                :min="1"
                :max="1.5"
                :step="0.05"
              />
            </NSpace>
          </NFormItem>
        </NGi>
        <NGi v-if="localConfig.hoverEffect === 'translateUp'">
          <NFormItem label="上移距离" label-placement="top">
            <NSpace vertical>
              <NText depth="3">{{ localConfig.hoverTranslateY }}px</NText>
              <NSlider
                v-model:value="localConfig.hoverTranslateY"
                :min="0"
                :max="20"
                :step="1"
              />
            </NSpace>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="过渡时长" label-placement="top">
            <NSpace vertical>
              <NText depth="3">{{ localConfig.hoverTransitionDuration }}ms</NText>
              <NSlider
                v-model:value="localConfig.hoverTransitionDuration"
                :min="100"
                :max="1000"
                :step="50"
              />
            </NSpace>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 图标配置 -->
    <NCard title="图标配置" size="small" class="mb-4">
      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem label="显示图标" label-placement="top">
            <NSwitch v-model:value="localConfig.showIcon" />
          </NFormItem>
        </NGi>
        <NGi v-if="localConfig.showIcon">
          <NFormItem label="图标大小" label-placement="top">
            <NSpace vertical>
              <NText depth="3">{{ localConfig.iconSize }}px</NText>
              <NSlider
                v-model:value="localConfig.iconSize"
                :min="12"
                :max="32"
                :step="2"
              />
            </NSpace>
          </NFormItem>
        </NGi>
        <NGi v-if="localConfig.showIcon">
          <NFormItem label="图标颜色" label-placement="top">
            <NColorPicker
              v-model:value="localConfig.iconColor"
              :show-alpha="false"
            />
          </NFormItem>
        </NGi>
        <NGi v-if="localConfig.showIcon">
          <NFormItem label="图标右边距" label-placement="top">
            <NSpace vertical>
              <NText depth="3">{{ localConfig.iconMarginRight }}px</NText>
              <NSlider
                v-model:value="localConfig.iconMarginRight"
                :min="0"
                :max="20"
                :step="2"
              />
            </NSpace>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 间距配置 -->
    <NCard title="间距配置" size="small" class="mb-4">
      <NGrid :cols="2" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem label="内边距" label-placement="top">
            <NSpace vertical>
              <NText depth="3">
                上: {{ localConfig.paddingTop }}px | 右: {{ localConfig.paddingRight }}px | 下: {{ localConfig.paddingBottom }}px | 左: {{ localConfig.paddingLeft }}px
              </NText>
              <NGrid :cols="4" :x-gap="8">
                <NGi>
                  <NInputNumber
                    v-model:value="localConfig.paddingTop"
                    :min="0"
                    :max="50"
                    size="small"
                    placeholder="上"
                  />
                </NGi>
                <NGi>
                  <NInputNumber
                    v-model:value="localConfig.paddingRight"
                    :min="0"
                    :max="50"
                    size="small"
                    placeholder="右"
                  />
                </NGi>
                <NGi>
                  <NInputNumber
                    v-model:value="localConfig.paddingBottom"
                    :min="0"
                    :max="50"
                    size="small"
                    placeholder="下"
                  />
                </NGi>
                <NGi>
                  <NInputNumber
                    v-model:value="localConfig.paddingLeft"
                    :min="0"
                    :max="50"
                    size="small"
                    placeholder="左"
                  />
                </NGi>
              </NGrid>
            </NSpace>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="下边距" label-placement="top">
            <NSpace vertical>
              <NText depth="3">{{ localConfig.marginBottom }}px</NText>
              <NSlider
                v-model:value="localConfig.marginBottom"
                :min="0"
                :max="20"
                :step="1"
              />
            </NSpace>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 实时预览 -->
    <NCard title="实时预览" size="small" class="mb-4">
      <div class="preview-container">
        <div :style="previewStyle">
          <NIcon aria-hidden="true"><TextOutline /></NIcon>
          <span>菜单项文本</span>
        </div>
        <div :style="previewStyle" class="mt-2">
          <NIcon aria-hidden="true"><TextOutline /></NIcon>
          <span>激活的菜单项</span>
        </div>
      </div>
    </NCard>

    <!-- 操作按钮 -->
    <NSpace justify="end">
      <NButton @click="copyConfig">
        <template #icon>
          <NIcon aria-hidden="true"><CopyOutline /></NIcon>
        </template>
        复制配置
      </NButton>
      <NButton @click="importConfig">
        <template #icon>
          <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
        </template>
        导入配置
      </NButton>
    </NSpace>
  </div>
</template>

<style scoped>
.menu-style-config {
  padding: 16px;
}

.mb-4 {
  margin-bottom: 16px;
}

.mt-2 {
  margin-top: 8px;
}

.preview-container {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}
</style>

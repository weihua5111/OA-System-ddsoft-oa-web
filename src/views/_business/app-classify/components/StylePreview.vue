<script setup lang="ts">
/**
 * 样式预览组件
 * 功能：实时预览应用分类的样式效果，支持多种展示样式
 */
import { computed, ref } from 'vue';
import { NSlider, NInputNumber, NSwitch, NSelect, NButton, NSpace } from 'naive-ui';

import { useAppStore } from '@/store/modules/app';
import SvgIcon from '@/components/custom/svg-icon.vue';

defineOptions({
  name: 'StylePreview'
});

const appStore = useAppStore();

/** 翻译函数 */
function tr(zh: string, en: string) {
  return !appStore.locale || appStore.locale === 'zh-CN' ? zh : en;
}

interface Props {
  icon?: string;
  name?: string;
  color?: string;
  backgroundColor?: string;
  styleType?: Api.ClassifyStyleType;
  iconSize?: number;
  showIcon?: boolean;
  showName?: boolean;
  showBackground?: boolean;
  borderRadius?: number;
  padding?: number;
}

const props = withDefaults(defineProps<Props>(), {
  icon: 'material-symbols:folder-outline',
  name: '',
  color: '#333333',
  backgroundColor: '#ffffff',
  styleType: 'default',
  iconSize: 48,
  showIcon: true,
  showName: true,
  showBackground: true,
  borderRadius: 8,
  padding: 16
});

interface Emits {
  (e: 'update:iconSize', value: number): void;
  (e: 'update:showIcon', value: boolean): void;
  (e: 'update:showName', value: boolean): void;
  (e: 'update:showBackground', value: boolean): void;
  (e: 'update:borderRadius', value: number): void;
  (e: 'update:padding', value: number): void;
}

const emit = defineEmits<Emits>();

const zhStyleOptions = [
  { label: '默认样式', value: 'default' },
  { label: '图标卡片', value: 'icon-card' },
  { label: '列表样式', value: 'list' },
  { label: '网格样式', value: 'grid' },
  { label: '横幅样式', value: 'banner' }
];

const enStyleOptions = [
  { label: 'Default Style', value: 'default' },
  { label: 'Icon Card', value: 'icon-card' },
  { label: 'List Style', value: 'list' },
  { label: 'Grid Style', value: 'grid' },
  { label: 'Banner Style', value: 'banner' }
];

const styleTypeOptions = computed(() => {
  const isZh = !appStore.locale || appStore.locale === 'zh-CN';
  return isZh ? zhStyleOptions : enStyleOptions;
});

/** 计算预览样式 */
const previewStyle = computed(() => {
  const style: Record<string, string> = {};

  if (props.showBackground) {
    style.backgroundColor = props.backgroundColor || '#ffffff';
  }

  style.borderRadius = `${props.borderRadius || 8}px`;
  style.padding = `${props.padding || 16}px`;

  if (props.styleType === 'banner') {
    style.width = '100%';
    style.justifyContent = 'flex-start';
    style.gap = '16px';
  }

  return style;
});

/** 图标样式 */
const iconStyle = computed(() => ({
  fontSize: `${props.iconSize || 48}px`,
  color: props.color || '#333333'
}));

/** 文字样式 */
const textStyle = computed(() => ({
  color: props.color || '#333333',
  fontSize: '16px',
  fontWeight: '500'
}));

/** 图标卡片样式 */
const iconCardStyle = computed(() => ({
  display: 'flex',
  flexDirection: 'column' as const,
  alignItems: 'center',
  justifyContent: 'center',
  width: '120px',
  height: '120px',
  backgroundColor: props.showBackground ? (props.backgroundColor || '#ffffff') : 'transparent',
  borderRadius: `${props.borderRadius || 8}px`,
  padding: `${props.padding || 16}px`,
  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
  transition: 'all 0.3s ease'
}));

/** 列表样式 */
const listItemStyle = computed(() => ({
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  padding: `${props.padding || 16}px`,
  backgroundColor: props.showBackground ? (props.backgroundColor || '#ffffff') : 'transparent',
  borderRadius: `${props.borderRadius || 8}px`
}));

/** 横幅样式 */
const bannerStyle = computed(() => ({
  display: 'flex',
  alignItems: 'center',
  gap: '16px',
  width: '100%',
  padding: `${props.padding || 16}px`,
  backgroundColor: props.showBackground ? (props.backgroundColor || '#ffffff') : 'transparent',
  borderRadius: `${props.borderRadius || 8}px`
}));

/** 网格样式 */
const gridItemStyle = computed(() => ({
  display: 'flex',
  flexDirection: 'column' as const,
  alignItems: 'center',
  justifyContent: 'center',
  width: '80px',
  height: '80px',
  backgroundColor: props.showBackground ? (props.backgroundColor || '#ffffff') : 'transparent',
  borderRadius: `${props.borderRadius || 8}px`,
  padding: `${props.padding || 16}px`
}));
</script>

<template>
  <div class="style-preview-container">
    <!-- 样式预览区 -->
    <div class="preview-section">
      <div class="preview-title">{{ tr('样式预览', 'Style Preview') }}</div>
      <div class="preview-area">
        <!-- 默认样式 -->
        <template v-if="styleType === 'default'">
          <div class="preview-item default-style" :style="previewStyle">
            <SvgIcon v-if="showIcon && icon" :icon="icon" :style="iconStyle" />
            <span v-if="showName" :style="textStyle">{{ name || tr('分类名称', 'Classify Name') }}</span>
          </div>
        </template>

        <!-- 图标卡片样式 -->
        <template v-else-if="styleType === 'icon-card'">
          <div class="preview-item icon-card-style" :style="iconCardStyle">
            <SvgIcon v-if="showIcon && icon" :icon="icon" :style="{ ...iconStyle, fontSize: '32px' }" />
            <span v-if="showName" :style="textStyle" class="mt-8px">{{ name || tr('分类名称', 'Classify Name') }}</span>
          </div>
        </template>

        <!-- 列表样式 -->
        <template v-else-if="styleType === 'list'">
          <div class="preview-item list-style" :style="listItemStyle">
            <SvgIcon v-if="showIcon && icon" :icon="icon" :style="{ ...iconStyle, fontSize: '24px' }" />
            <span v-if="showName" :style="textStyle">{{ name || tr('分类名称', 'Classify Name') }}</span>
          </div>
        </template>

        <!-- 横幅样式 -->
        <template v-else-if="styleType === 'banner'">
          <div class="preview-item banner-style" :style="bannerStyle">
            <SvgIcon v-if="showIcon && icon" :icon="icon" :style="{ ...iconStyle, fontSize: '36px' }" />
            <div v-if="showName" class="flex-col">
              <span :style="textStyle">{{ name || tr('分类名称', 'Classify Name') }}</span>
              <span :style="{ ...textStyle, fontSize: '12px', opacity: 0.7 }">描述文字</span>
            </div>
          </div>
        </template>

        <!-- 网格样式 -->
        <template v-else>
          <div class="preview-item grid-style" :style="gridItemStyle">
            <SvgIcon v-if="showIcon && icon" :icon="icon" :style="{ ...iconStyle, fontSize: '28px' }" />
            <span v-if="showName" :style="{ ...textStyle, fontSize: '12px' }">{{ name || tr('分类名称', 'Classify Name') }}</span>
          </div>
        </template>
      </div>
    </div>

    <!-- 样式配置区 -->
    <div class="config-section">
      <div class="config-title">{{ tr('样式配置', 'Style Config') }}</div>

      <div class="config-item">
        <span class="config-label">{{ tr('样式类型', 'Style Type') }}</span>
        <NSelect
          :value="styleType"
          :options="styleTypeOptions"
          class="config-input"
          disabled
        />
      </div>

      <div class="config-item">
        <span class="config-label">{{ tr('图标大小', 'Icon Size') }}</span>
        <div class="config-slider">
          <NSlider
            :value="iconSize"
            :min="16"
            :max="96"
            :step="4"
            @update:value="emit('update:iconSize', $event)"
          />
          <NInputNumber
            :value="iconSize"
            :min="16"
            :max="96"
            size="small"
            class="w-70px"
            @update:value="emit('update:iconSize', $event || 48)"
          />
        </div>
      </div>

      <div class="config-item">
        <span class="config-label">{{ tr('显示图标', 'Show Icon') }}</span>
        <NSwitch
          :value="showIcon"
          @update:value="emit('update:showIcon', $event)"
        />
      </div>

      <div class="config-item">
        <span class="config-label">{{ tr('显示名称', 'Show Name') }}</span>
        <NSwitch
          :value="showName"
          @update:value="emit('update:showName', $event)"
        />
      </div>

      <div class="config-item">
        <span class="config-label">{{ tr('显示背景', 'Show Background') }}</span>
        <NSwitch
          :value="showBackground"
          @update:value="emit('update:showBackground', $event)"
        />
      </div>

      <div class="config-item">
        <span class="config-label">{{ tr('圆角', 'Border Radius') }}</span>
        <div class="config-slider">
          <NSlider
            :value="borderRadius"
            :min="0"
            :max="24"
            :step="2"
            @update:value="emit('update:borderRadius', $event)"
          />
          <NInputNumber
            :value="borderRadius"
            :min="0"
            :max="24"
            size="small"
            class="w-70px"
            @update:value="emit('update:borderRadius', $event || 0)"
          />
        </div>
      </div>

      <div class="config-item">
        <span class="config-label">{{ tr('内边距', 'Padding') }}</span>
        <div class="config-slider">
          <NSlider
            :value="padding"
            :min="4"
            :max="32"
            :step="4"
            @update:value="emit('update:padding', $event)"
          />
          <NInputNumber
            :value="padding"
            :min="4"
            :max="32"
            size="small"
            class="w-70px"
            @update:value="emit('update:padding', $event || 8)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.style-preview-container {
  display: flex;
  flex-direction: column;
  gap: 24px;

  .preview-section,
  .config-section {
    background: var(--n-color);
    border-radius: 8px;
    padding: 16px;
  }

  .preview-title,
  .config-title {
    font-size: 14px;
    font-weight: 500;
    margin-bottom: 16px;
    color: var(--n-text-color);
  }

  .preview-area {
    display: flex;
    justify-content: center;
    padding: 24px;
    background: var(--hover-bg-color);
    border-radius: 8px;
    min-height: 150px;
    align-items: center;

    .preview-item {
      transition: transform 0.3s ease, opacity 0.3s ease, background-color 0.3s ease, border-color 0.3s ease, color 0.3s ease, box-shadow 0.3s ease;

      &:hover {
        transform: scale(1.02);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
      }

      &.default-style {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 8px;
      }

      &.banner-style {
        width: 100%;
      }
    }
  }

  .config-section {
    .config-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 0;
      border-bottom: 1px solid var(--n-border-color);

      &:last-child {
        border-bottom: none;
      }

      .config-label {
        font-size: 14px;
        color: var(--n-text-color);
      }

      .config-input {
        width: 160px;
      }

      .config-slider {
        display: flex;
        align-items: center;
        gap: 12px;
        flex: 1;
        max-width: 240px;

        :deep(.n-slider) {
          flex: 1;
        }
      }
    }
  }
}
</style>

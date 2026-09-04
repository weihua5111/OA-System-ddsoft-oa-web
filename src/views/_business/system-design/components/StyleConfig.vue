<script setup lang="ts">
/**
 * 样式配置组件
 */
import { NButton, NCard, NColorPicker, NDivider, NForm, NFormItem, NGrid, NGridItem, NInput, NInputNumber, NSelect, NSpace } from 'naive-ui';


interface StyleConfig {
  backgroundColor: string;
  padding: string;
  margin: string;
  borderRadius: string;
  boxShadow: string;
  fontSize: string;
  fontFamily: string;
  color: string;
  width: string;
  height: string;
}

interface Props {
  styleConfig: StyleConfig;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update', key: string, value: string): void;
}>();

// 字体大小选项
const fontSizeOptions = [
  { label: '12px', value: '12px' },
  { label: '14px', value: '14px' },
  { label: '16px', value: '16px' },
  { label: '18px', value: '18px' },
  { label: '20px', value: '20px' },
  { label: '24px', value: '24px' }
];

// 字体选项
const fontFamilyOptions = [
  { label: '继承', value: 'inherit' },
  { label: '微软雅黑', value: 'Microsoft YaHei' },
  { label: '宋体', value: 'SimSun' },
  { label: '黑体', value: 'SimHei' },
  { label: 'Arial', value: 'Arial' },
  { label: 'sans-serif', value: 'sans-serif' }
];

// 边框阴影选项
const boxShadowOptions = [
  { label: '无阴影', value: 'none' },
  { label: '轻微阴影', value: '0 1px 3px rgba(0,0,0,0.1)' },
  { label: '中等阴影', value: '0 2px 8px rgba(0,0,0,0.15)' },
  { label: '强阴影', value: '0 4px 16px rgba(0,0,0,0.2)' },
  { label: '内阴影', value: 'inset 0 2px 4px rgba(0,0,0,0.1)' }
];

// 更新样式
function handleUpdate(key: string, value: string | number) {
  emit('update', key, String(value));
}

// 重置样式
function resetStyles() {
  const defaultStyles = {
    backgroundColor: '#ffffff',
    padding: '16px',
    margin: '0',
    borderRadius: '8px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
    fontSize: '14px',
    fontFamily: 'inherit',
    color: '#333333',
    width: '100%',
    height: 'auto'
  };
  
  Object.entries(defaultStyles).forEach(([key, value]) => {
    emit('update', key, value);
  });
}

// 预览样式
const previewStyle = {
  backgroundColor: props.styleConfig.backgroundColor,
  padding: props.styleConfig.padding,
  margin: props.styleConfig.margin,
  borderRadius: props.styleConfig.borderRadius,
  boxShadow: props.styleConfig.boxShadow,
  fontSize: props.styleConfig.fontSize,
  fontFamily: props.styleConfig.fontFamily,
  color: props.styleConfig.color,
  width: props.styleConfig.width,
  height: props.styleConfig.height
};
</script>

<template>
  <div class="style-config">
    <!-- 样式预览 -->
    <NCard title="样式预览" :bordered="false" size="small" class="mb-16px">
      <div class="style-preview" :style="previewStyle">
        <p>这是样式预览区域</p>
        <p>当前字号: {{ styleConfig.fontSize }}</p>
        <p>当前字体: {{ styleConfig.fontFamily }}</p>
      </div>
    </NCard>

    <!-- 基础样式 -->
    <NCard title="基础样式" :bordered="false" size="small" class="mb-16px">
      <NGrid :cols="2" :x-gap="16" :y-gap="16">
        <NGridItem>
          <NFormItem label="背景颜色" path="backgroundColor">
            <NColorPicker
              :value="styleConfig.backgroundColor"
              @update:value="handleUpdate('backgroundColor', $event)"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="文字颜色" path="color">
            <NColorPicker
              :value="styleConfig.color"
              @update:value="handleUpdate('color', $event)"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="内边距" path="padding">
            <NInput
              :value="styleConfig.padding"
              placeholder="如: 16px"
              @update:value="handleUpdate('padding', $event)"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="外边距" path="margin">
            <NInput
              :value="styleConfig.margin"
              placeholder="如: 0"
              @update:value="handleUpdate('margin', $event)"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="圆角" path="borderRadius">
            <NInput
              :value="styleConfig.borderRadius"
              placeholder="如: 8px"
              @update:value="handleUpdate('borderRadius', $event)"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="阴影" path="boxShadow">
            <NSelect
              :value="styleConfig.boxShadow"
              :options="boxShadowOptions"
              @update:value="handleUpdate('boxShadow', $event)"
            />
          </NFormItem>
        </NGridItem>
      </NGrid>
    </NCard>

    <!-- 字体样式 -->
    <NCard title="字体样式" :bordered="false" size="small" class="mb-16px">
      <NGrid :cols="2" :x-gap="16" :y-gap="16">
        <NGridItem>
          <NFormItem label="字体大小" path="fontSize">
            <NSelect
              :value="styleConfig.fontSize"
              :options="fontSizeOptions"
              @update:value="handleUpdate('fontSize', $event)"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="字体类型" path="fontFamily">
            <NSelect
              :value="styleConfig.fontFamily"
              :options="fontFamilyOptions"
              @update:value="handleUpdate('fontFamily', $event)"
            />
          </NFormItem>
        </NGridItem>
      </NGrid>
    </NCard>

    <!-- 尺寸样式 -->
    <NCard title="尺寸样式" :bordered="false" size="small" class="mb-16px">
      <NGrid :cols="2" :x-gap="16" :y-gap="16">
        <NGridItem>
          <NFormItem label="宽度" path="width">
            <NInput
              :value="styleConfig.width"
              placeholder="如: 100% 或 1200px"
              @update:value="handleUpdate('width', $event)"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="高度" path="height">
            <NInput
              :value="styleConfig.height"
              placeholder="如: auto 或 400px"
              @update:value="handleUpdate('height', $event)"
            />
          </NFormItem>
        </NGridItem>
      </NGrid>
    </NCard>

    <!-- 操作按钮 -->
    <NSpace justify="end">
      <NButton @click="resetStyles">重置样式</NButton>
    </NSpace>
  </div>
</template>

<style scoped lang="scss">
.style-config {
  .mb-16px {
    margin-bottom: 16px;
  }

  .style-preview {
    min-height: 120px;
    border: 1px solid var(--n-border-color);
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 8px;

    p {
      margin: 0;
      font-size: 14px;
    }
  }
}
</style>

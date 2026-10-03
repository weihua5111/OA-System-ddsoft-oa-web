<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useMainStore } from '@/views/design/store';
import useCanvas from '@/views/design/views/Canvas/useCanvas';

const mainStore = useMainStore();
const { canvasObject } = storeToRefs(mainStore);
const [canvas] = useCanvas();

const fontFamilyList = ['微软雅黑', '宋体黑体', '黑体', '幼圆', '仿宋', 'Arial', 'Times New Roman'];

// 获取内嵌文字对象
const textObj = computed(() => {
  const obj = canvasObject.value as any;
  return obj?._shapeTextObj;
});

// 文字属性
const fontFamily = ref('微软雅黑');
const fontSize = ref(14);
const fontWeight = ref('normal');
const fontStyle = ref('normal');
const underline = ref(false);
const linethrough = ref(false);
const fill = ref('#333333');

// 监听选中元素变化，同步文字属性
watch(
  () => textObj.value,
  newTextObj => {
    if (newTextObj) {
      fontFamily.value = newTextObj.fontFamily || '微软雅黑';
      fontSize.value = newTextObj.fontSize || 14;
      fontWeight.value = newTextObj.fontWeight || 'normal';
      fontStyle.value = newTextObj.fontStyle || 'normal';
      underline.value = newTextObj.underline || false;
      linethrough.value = newTextObj.linethrough || false;
      fill.value = newTextObj.fill || '#333333';
    }
  },
  { immediate: true }
);

// 更新文字样式
const updateTextStyle = (prop: string, value: any) => {
  if (!textObj.value) return;
  textObj.value.set(prop, value);
  textObj.value.dirty = true;
  canvas.requestRenderAll();
};

// 切换样式
const toggleStyle = (prop: string) => {
  if (!textObj.value) return;

  switch (prop) {
    case 'fontWeight':
      fontWeight.value = fontWeight.value === 'bold' ? 'normal' : 'bold';
      updateTextStyle('fontWeight', fontWeight.value);
      break;
    case 'fontStyle':
      fontStyle.value = fontStyle.value === 'italic' ? 'normal' : 'italic';
      updateTextStyle('fontStyle', fontStyle.value);
      break;
    case 'underline':
      underline.value = !underline.value;
      updateTextStyle('underline', underline.value);
      break;
    case 'linethrough':
      linethrough.value = !linethrough.value;
      updateTextStyle('linethrough', linethrough.value);
      break;
  }
};
</script>

<template>
  <div v-if="textObj" class="shape-text-style">
    <div class="section-title">内嵌文字</div>

    <!-- 字体和字号 -->
    <ElRow class="mt-10">
      <ElCol :span="14">
        <ElSelect v-model="fontFamily" size="small" @change="updateTextStyle('fontFamily', $event)">
          <ElOption v-for="font in fontFamilyList" :key="font" :label="font" :value="font" />
        </ElSelect>
      </ElCol>
      <ElCol :span="10">
        <ElInputNumber
          v-model="fontSize"
          :min="8"
          :max="200"
          size="small"
          controls-position="right"
          style="width: 100%"
          @change="updateTextStyle('fontSize', $event)"
        />
      </ElCol>
    </ElRow>

    <!-- 文字样式 -->
    <ElRow class="mt-10">
      <ElCol :span="24">
        <ElButtonGroup class="full-width-group">
          <ElTooltip content="加粗" placement="top" :hide-after="0">
            <ElButton size="small" :type="fontWeight === 'bold' ? 'primary' : ''" @click="toggleStyle('fontWeight')">
              B
            </ElButton>
          </ElTooltip>
          <ElTooltip content="斜体" placement="top" :hide-after="0">
            <ElButton size="small" :type="fontStyle === 'italic' ? 'primary' : ''" @click="toggleStyle('fontStyle')">
              I
            </ElButton>
          </ElTooltip>
          <ElTooltip content="下划线" placement="top" :hide-after="0">
            <ElButton size="small" :type="underline ? 'primary' : ''" @click="toggleStyle('underline')">U</ElButton>
          </ElTooltip>
          <ElTooltip content="删除线" placement="top" :hide-after="0">
            <ElButton size="small" :type="linethrough ? 'primary' : ''" @click="toggleStyle('linethrough')">S</ElButton>
          </ElTooltip>
        </ElButtonGroup>
      </ElCol>
    </ElRow>

    <!-- 文字颜色 -->
    <ElRow class="mt-10">
      <ElCol :span="6"><span class="label">颜色:</span></ElCol>
      <ElCol :span="18">
        <ElColorPicker v-model="fill" size="small" @change="updateTextStyle('fill', $event)" />
      </ElCol>
    </ElRow>
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 内嵌文字面板统一分区标题与紧凑布局
.shape-text-style {
  // 分区标题：与全局面板风格一致
  .section-title {
    font-weight: 500;
    font-size: 12px;
    margin-bottom: 8px;
    color: $textPrimary;
  }

  .mt-10 {
    margin-top: 8px;
  }

  .label {
    line-height: 32px;
    font-size: 12px;
    color: $textPrimary;
  }

  .full-width-group {
    display: flex;
    width: 100%;

    .el-button {
      flex: 1;
    }

    // 样式按钮组首尾圆角衔接，整体成圆角组
    :deep(.el-button:first-child) {
      border-radius: 6px 0 0 6px;
    }
    :deep(.el-button:last-child) {
      border-radius: 0 6px 6px 0;
    }
  }
}
</style>

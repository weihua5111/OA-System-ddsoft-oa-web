<script lang="ts" setup>
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import type { Path } from 'fabric';
import { useMainStore } from '@/views/design/store';
import ElementPosition from '../Components/ElementPosition.vue';
import ElementOpacity from '../Components/ElementOpacity.vue';
import ElementOutline from '../Components/ElementOutline.vue';
import ElementShadow from '../Components/ElementShadow.vue';
import ElementFlip from '../Components/ElementFlip.vue';
import ElementClip from '../Components/ElementClip.vue';
import ElementText from '../Components/ElementText.vue';
import ElementStroke from '../Components/ElementStroke.vue';
import ElementFill from '../Backgrounds/ElementFill.vue';
import ShapeRadius from './Components/ShapeRadius.vue';
import ShapeTextStyle from './Components/ShapeTextStyle.vue';

const mainStore = useMainStore();
const { canvasObject } = storeToRefs(mainStore);
const handleElement = computed(() => canvasObject.value as Path);
const hasShadow = computed(() => Boolean(handleElement.value.shadow));
const hasStroke = computed(() => Boolean(handleElement.value.stroke));

// 是否有内嵌文字
const hasShapeText = computed(() => {
  const obj = canvasObject.value as any;
  return obj?._shapeTextObj && obj._shapeTextObj.text;
});
</script>

<template>
  <div class="shape-style-panel">
    <ElementPosition />
    <ElDivider style="margin: 12px 0" />
    <ShapeRadius />
    <!-- 内嵌文字属性 -->
    <template v-if="hasShapeText">
      <ElDivider style="margin: 12px 0" />
      <ShapeTextStyle />
    </template>
    <ElDivider style="margin: 12px 0" />
    <ElementFill />
    <ElDivider style="margin: 12px 0" />
    <ElementFlip />
    <!--
 <el-divider style="margin: 12px 0" />
    <ElementClip /> 
-->
    <ElDivider style="margin: 12px 0" />
    <ElementStroke :has-stroke="hasStroke" />
    <ElDivider style="margin: 12px 0" />
    <ElementShadow :has-shadow="hasShadow" />
    <ElDivider style="margin: 12px 0" />
    <ElementOpacity />
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 路径面板统一紧凑布局
.shape-style-panel {
  user-select: none;
}
.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}
.font-size-btn {
  padding: 0;
}
.slider {
  flex: 3;
}
.mb-10 {
  margin-bottom: 8px;
}
.full-row {
  flex: 1;
  width: 100%;
}

.gradient-box {
  display: flex;
  flex: 1;
  .el-button {
    width: 100%;
  }
}

.mt-10 {
  margin-top: 8px;
}
.full-group {
  display: flex;
  flex: 1;
  .el-button {
    width: 50%;
  }
}

.tooltip-popover {
  .el-button {
    width: 100%;
    border-radius: 0;
  }
  .font-color {
    border-top-left-radius: 4px;
    border-bottom-left-radius: 4px;
    border-right: 0;
  }
  .high-light {
    border-right: 0;
  }
}
.font-size {
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}
</style>

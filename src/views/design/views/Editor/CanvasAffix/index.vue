<script lang="ts" setup>
import { ref } from 'vue';
import { storeToRefs } from 'pinia';
import type { CanvasElement } from '@/views/design/types/canvas';
import { WorkSpaceClipType, WorkSpaceSafeType } from '@/views/design/configs/canvas';
import { useFabricStore, useKeyboardStore, useMainStore } from '@/views/design/store';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import useI18n from '@/views/design/hooks/useI18n';

const fabricStore = useFabricStore();
const mainStore = useMainStore();
const keyboardStore = useKeyboardStore();
const { showClip, showSafe } = storeToRefs(fabricStore);
const { unitMode } = storeToRefs(mainStore);
const { t } = useI18n();
const showWorkLines = ref<string[]>([]);
const isDrag = ref(false);

const changeWorkLines = () => {
  showClip.value = showWorkLines.value.filter(item => item === 'clip').length > 0;
  showSafe.value = showWorkLines.value.filter(item => item === 'safe').length > 0;
  isDrag.value = showWorkLines.value.filter(item => item === 'drag').length > 0;
  keyboardStore.setSpaceKeyState(isDrag.value);
  const [canvas] = useCanvas();
  const WorkSpaceClip = canvas.getObjects().filter(ele => (ele as CanvasElement).id === WorkSpaceClipType);
  const WorkSpaceSafe = canvas.getObjects().filter(ele => (ele as CanvasElement).id === WorkSpaceSafeType);
  if (!WorkSpaceClip && !WorkSpaceSafe) return;
  WorkSpaceClip.map(item => item.set({ visible: showClip.value }));
  WorkSpaceSafe.map(item => item.set({ visible: showSafe.value }));
  canvas.renderAll();
};
</script>

<template>
  <div>
    <ElAffix v-show="unitMode === 0" position="bottom" :offset="25" style="width: calc(100%)">
      <ElCheckboxGroup v-model="showWorkLines" @change="changeWorkLines">
        <ElTooltip
          placement="top"
          :hide-after="0"
          :content="showClip ? t('message.hideBloodsLine') : t('message.showBloodsLine')"
        >
          <ElCheckboxButton type="primary" class="clip-btn" value="clip" :checked="showClip">
            <IconCuttingOne />
          </ElCheckboxButton>
        </ElTooltip>
        <ElTooltip placement="top" :hide-after="0" :content="t('message.draggingCanvas')">
          <ElCheckboxButton type="primary" value="drag" :checked="isDrag">
            <IconClickTap />
          </ElCheckboxButton>
        </ElTooltip>
        <ElTooltip
          placement="top"
          :hide-after="0"
          :content="showSafe ? t('message.showSafeLine') : t('message.hideSafeLine')"
        >
          <ElCheckboxButton type="primary" class="safe-btn" value="safe" :checked="showSafe">
            <IconShield />
          </ElCheckboxButton>
        </ElTooltip>
      </ElCheckboxGroup>
    </ElAffix>
  </div>
</template>

<style>
.center-affix .el-affix .el-affix--fixed {
  display: flex;
  justify-content: center;
}
/* 20260914-chenweihua-Apple 扁平化：底部悬浮条整体由 999px 胶囊改为 12px 大圆角
   扁平工具栏：纯白表面 + hairline 描边 + 单一柔和投影；add shadow 承托浮起感 */
.el-affix .el-checkbox-group {
  background: #ffffff;
  border: 1px solid var(--apple-hairline);
  border-radius: 12px;
  padding: 3px 4px;
  box-shadow: var(--apple-shadow-card);
}
.el-affix .el-checkbox-group .clip-btn .el-checkbox-button__inner {
  border-top-left-radius: 10px;
  border-bottom-left-radius: 10px;
}
.el-affix .el-checkbox-group .safe-btn .el-checkbox-button__inner {
  border-top-right-radius: 10px;
  border-bottom-right-radius: 10px;
}
/* 20260914-chenweihua-Figma 风格：底部悬浮条中性白底灰边胶囊，
   选中态淡蓝底 + 主题蓝字，替代大面积主题蓝；仅作用于编辑器底部 affix 上下文 */
.el-affix .el-checkbox-group .el-checkbox-button__inner {
  background-color: #fff;
  border-color: transparent;
  color: #606266;
  box-shadow: none;
}
.el-affix .el-checkbox-group .el-checkbox-button:hover .el-checkbox-button__inner {
  /* 20260914-chenweihua-Apple 扁平化：hover 统一浅灰填充 */
  background-color: var(--apple-fill-hover);
  color: #333;
  box-shadow: none;
}
.el-affix .el-checkbox-group .el-checkbox-button.is-checked .el-checkbox-button__inner {
  /* 20260914-chenweihua-Apple 扁平化：选中态加深为 14% 蓝底 + 细蓝描边，胶囊选中更清晰 */
  background-color: rgba(13, 153, 255, 0.14);
  border-color: rgba(13, 153, 255, 0.4);
  color: #0d99ff;
  box-shadow: none;
}
.el-affix .el-checkbox-group .el-checkbox-button.is-checked:hover .el-checkbox-button__inner {
  background-color: rgba(13, 153, 255, 0.14);
  color: #0d99ff;
}
</style>

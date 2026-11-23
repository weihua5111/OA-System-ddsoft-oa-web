<script lang="ts" setup>
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import type { Object as FabricObject, Group } from 'fabric';
import { ElementNames } from '@/views/design/types/elements';
import { useFabricStore, useMainStore, useSnapshotStore, useTemplatesStore } from '@/views/design/store';
import useI18n from '@/views/design/hooks/useI18n';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import useHandleTool from '@/views/design/hooks/useHandleTool';
import useCanvasScale from '@/views/design/hooks/useCanvasScale';
import useHandleElement from '@/views/design/hooks/useHandleElement';
import useHistorySnapshot from '@/views/design/hooks/useHistorySnapshot';
// 20260321-陈伟华-顶部栏语言切换
import Lang from '@/views/design/components/Lang/index.vue';
import { usePageVersionStore } from '@/views/design/store/modules/pageVersion';

const fabricStore = useFabricStore();
const pv = usePageVersionStore();
const mainStore = useMainStore();
const templatesStore = useTemplatesStore();
const { t } = useI18n();
const { alignElement, layerElement } = useHandleTool();
const { setCanvasScalePercentage, scaleCanvas, resetCanvas } = useCanvasScale();
const { combineElements, uncombineElements, intersectElements } = useHandleElement();
const { zoom } = storeToRefs(fabricStore);
const { canvasObject } = storeToRefs(mainStore);

const scaleRef = ref();
const canvasZoom = computed(() => `${Math.round(zoom.value * 100)}%`);
const canvasZoomPresets = [200, 150, 100, 80, 50];

const { canUndo, canRedo } = storeToRefs(useSnapshotStore());

const { redo, undo } = useHistorySnapshot();

const handleElement = computed(() => canvasObject.value as FabricObject);

const canGroup = computed(() => {
  if (!handleElement.value) return false;
  return handleElement.value.type === ElementNames.ACTIVE;
});
const canUnGroup = computed(() => {
  if (!handleElement.value) return false;
  return handleElement.value.type === ElementNames.GROUP;
});

const canIntersection = computed(() => {
  if (!handleElement.value) return false;
  // 2026-09-17 chenweihua：画布未就绪时不算可相交，避免 render 期 require 抛错
  const [canvas] = useCanvas();
  if (!canvas || typeof (canvas as any).getActiveObjects !== 'function') return false;
  if (handleElement.value.type === ElementNames.GROUP) {
    const groupObject = handleElement.value as Group;
    const sonObjects = groupObject._objects.filter(ele => ele.type === ElementNames.PATH);
    if (groupObject._objects.length === 2 && sonObjects && sonObjects.length === 2) return true;
    return false;
  }
  if (handleElement.value.type !== ElementNames.ACTIVE) return false;

  const activeObjects = canvas.getActiveObjects();
  return activeObjects.length === 2 && activeObjects.filter(ele => ele.type === ElementNames.PATH).length === 2;
});

// 组合
const group = () => {
  if (!handleElement.value || handleElement.value.type !== ElementNames.ACTIVE) return;
  combineElements();
};

// 解除组合
const ungroup = () => {
  if (!handleElement.value || handleElement.value.type !== ElementNames.GROUP) return;
  uncombineElements();
};

// 标尺显示隐藏
const changeRuler = () => {
  const [canvas] = useCanvas();
  if (!canvas.ruler) return;
  canvas.ruler.enabled = !canvas.ruler.enabled;
};

const intersection = (val: number) => {
  if (!handleElement.value) return;
  intersectElements(val);
};

const applyCanvasPresetScale = (value: number) => {
  setCanvasScalePercentage(value);
};
// const setZoom = ()
</script>

<template>
  <div>
    <div class="left-handler">
      <ElTooltip placement="top" :hide-after="0">
        <template #content>{{ t('message.undo') }}</template>
        <IconBack class="handler-item" :class="{ disable: !canUndo }" @click="undo()" />
      </ElTooltip>
      <ElTooltip placement="top" :hide-after="0">
        <template #content>{{ t('message.redo') }}</template>
        <IconNext class="handler-item" :class="{ disable: !canRedo }" @click="redo()" />
      </ElTooltip>
      <ElTooltip placement="top" :hide-after="0">
        <template #content>{{ t('message.group') }}</template>
        <IconGroup v-show="canGroup" class="handler-item" :class="{ disable: !canGroup }" @click="group()" />
      </ElTooltip>
      <ElTooltip placement="top" :hide-after="0">
        <template #content>{{ t('message.ungroup') }}</template>
        <IconUngroup v-show="canUnGroup" class="handler-item" :class="{ disable: !canUnGroup }" @click="ungroup()" />
      </ElTooltip>
      <ElTooltip placement="top" :hide-after="0">
        <template #content>{{ t('message.ruler') }}</template>
        <!-- <i class="handler-item iconfont icon-ruler" @click="changeRuler()" /> -->
        <IconRuler class="handler-item" @click="changeRuler()" />
      </ElTooltip>
      <!-- 20260321-陈伟华-语言切换从右侧栏移至顶部栏右侧 -->
      <div class="lang-in-header">
        <Lang />
        <!-- 20260321-陈伟华-版本按钮靠右语言切换，避免右侧栏溢出 -->
        <ElButton size="small" class="version-btn" @click="pv.versionDialogVisible = true">版本</ElButton>
      </div>
    </div>

    <div v-show="canIntersection" class="center-handler">
      <ElDropdown trigger="click">
        <span class="handler-dropdown">
          <ElTooltip placement="top" :hide-after="0">
            <template #content>{{ t('message.union') }}</template>
            <IconUnionSelection class="handler-icon" />
          </ElTooltip>
          <IconDown class="handler-icon icon-down" />
        </span>
        <template #dropdown>
          <ElDropdownMenu>
            <ElDropdownItem @click="intersection(0)">
              <IconUnionSelection class="handler-item" />
              {{ t('message.union') }}
            </ElDropdownItem>
            <ElDropdownItem @click="intersection(1)">
              <IconSubtractSelectionOne class="handler-item" />
              {{ t('message.difference') }}
            </ElDropdownItem>
            <ElDropdownItem @click="intersection(2)">
              <IconIntersectSelection class="handler-item" />
              {{ t('message.intersection') }}
            </ElDropdownItem>
            <ElDropdownItem @click="intersection(3)">
              <IconExcludeSelection class="handler-item" />
              {{ t('message.xor') }}
            </ElDropdownItem>
          </ElDropdownMenu>
        </template>
      </ElDropdown>
    </div>
    <div class="right-handler">
      <IconMinus class="handler-item" @click="scaleCanvas('-')" />
      <ElPopover placement="bottom" trigger="click" width="100" popper-class="viewport-size">
        <template #reference>
          <span ref="scaleRef" class="text">{{ canvasZoom }}</span>
        </template>
        <div class="viewport-size-preset">
          <div
            v-for="item in canvasZoomPresets"
            :key="item"
            class="preset-item"
            role="button"
            tabindex="0"
            @click="applyCanvasPresetScale(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            {{ item }}%
          </div>
          <div
            class="preset-item"
            role="button"
            tabindex="0"
            @click="resetCanvas()"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <IconFullScreen class="handler-item" />
          </div>
        </div>
      </ElPopover>
      <IconPlus class="handler-item" @click="scaleCanvas('+')" />
      <!--
 <el-tooltip placement="top">
        <template #content>{{ t("message.undo") }}</template>
        <IconFullScreen class="handler-item" @click="resetCanvas()" />
      </el-tooltip> 
-->
      <!-- <Lang /> -->
    </div>
  </div>
</template>

<style lang="scss" scoped>
.left-handler {
  display: flex;
  align-items: center;
}
/* 20260914-chenweihua-Figma 风格：顶栏图标放大热区为 28px，hover 灰底圆角反馈更精致 */
.left-handler .handler-item,
.right-handler > .handler-item {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin: 0 2px;
  border-radius: 8px;
  transition: background-color 0.15s ease;

  &:hover {
    /* 20260914-chenweihua-Apple 扁平化：hover 统一浅灰填充，替代首轮较实的 #f0f0f0 */
    background: var(--apple-fill-hover);
  }
}
/* 20260914-chenweihua-Figma 风格：语言/版本按钮与左侧历史操作区用细分隔线分组 */
.lang-in-header {
  display: flex;
  align-items: center;
  margin-left: 10px;
  padding-left: 10px;
  border-left: 1px solid var(--apple-hairline);
}
.lang-in-header :deep(.handler-dropdown) {
  margin: 0;
}
.lang-in-header :deep(.el-button) {
  padding: 4px 8px;
}
/* 20260321-陈伟华-版本按钮影响语言切换，无边框，扁平化样式*/
.version-btn {
  margin-left: 4px;
  padding: 4px 10px;
  border: none !important;
  background: transparent !important;
}
/* 20260914-chenweihua-Apple 扁平化：版本按钮改为白底 hairline 描边圆角"气泡按钮"，
   hover 浅灰填充，与顶栏白面层次一致（仍无边框阴影，符合 EP 无边框约定） */
.lang-in-header :deep(.version-btn) {
  border-radius: 8px;
  box-shadow: inset 0 0 0 1px var(--apple-hairline) !important;
  color: #4e5969;
  transition: background-color 0.15s ease;

  &:hover,
  &:focus {
    background: var(--apple-fill-hover) !important;
    color: #1f2329;
  }
}
.center-handler {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  .handler-icon {
    font-size: 14px;
    width: 18px;
  }
  .icon-down {
    transition: margin-top 0.05s;
  }
  .handler-item {
    width: 32px;
    height: 24px;
    display: flex;
    justify-content: center;
    align-items: center;
    margin: 0 2px;
    border-radius: $borderRadius;
  }
}
.handler-item {
  margin: 0 10px;
  font-size: 14px;
  overflow: hidden;
  cursor: pointer;

  &.disable {
    opacity: 0.5;
    cursor: not-allowed;
  }
}
.right-handler {
  display: flex;
  align-items: center;

  .text {
    width: 40px;
    text-align: center;
    cursor: pointer;
  }
}
.preset-item {
  padding: 8px 20px;
  text-align: center;
  cursor: pointer;

  &:hover {
    color: $themeColor;
  }
}
.center-handler .handler-dropdown {
  display: flex;
  width: 42px;
  height: 24px;
  align-items: center;
  padding: 2px;
  justify-content: center;
  border-radius: $borderRadius;
  &:hover {
    background: #f1f1f1;
    .icon-down {
      margin-top: 3px;
    }
  }
}
</style>

<style>
.el-popover.el-popper.viewport-size {
  min-width: 100px;
  padding: 0;
}
</style>

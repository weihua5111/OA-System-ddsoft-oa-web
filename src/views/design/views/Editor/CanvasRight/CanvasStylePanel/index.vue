<script lang="ts" setup>
import { computed, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { ElMessage } from 'element-plus';
import type { Rect } from 'fabric';
import { mm2px, px2mm } from '@/views/design/utils/image';
import useI18n from '@/views/design/hooks/useI18n';
import { useFabricStore, useMainStore, useTemplatesStore } from '@/views/design/store';
import { WorkSpaceClipType, WorkSpaceDrawType, WorkSpaceMaskType } from '@/views/design/configs/canvas';
import { DesignSizeMode, DesignUnitMode, MaxSize, MinSize } from '@/views/design/configs/background';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import useHistorySnapshot from '@/views/design/hooks/useHistorySnapshot';
import useCanvasScale from '@/views/design/hooks/useCanvasScale';
import Backgrounds from '../Backgrounds/index.vue';
import Watermark from './Watermark/index.vue';

const { t } = useI18n();

const mainStore = useMainStore();
const templatesStore = useTemplatesStore();
const fabricStore = useFabricStore();
const { addHistorySnapshot } = useHistorySnapshot();
const { sizeMode, unitMode } = storeToRefs(mainStore);
const { currentTemplate } = storeToRefs(templatesStore);
const { clip, safe, zoom, opacity } = storeToRefs(fabricStore);
const { setCanvasSize, resetCanvas } = useCanvasScale();

// 20260318-陈伟华-预览显示方式（原版大小、自动比例），绑定当前设置并同步后台
const previewDisplayMode = computed({
  get: () => (currentTemplate.value?.previewDisplayMode === 'autoScale' ? 'autoScale' : 'original'),
  set: (v: 'original' | 'autoScale') => {
    templatesStore.updateTemplate({ previewDisplayMode: v });
  }
});
const changePreviewDisplayMode = () => {
  // 单选框已通过 v-model 写回，updateTemplate 在 set 中触发；此处只需确保历史快照
  addHistorySnapshot();
};

const templateWidth = computed(() => {
  // const [ canvas ] = useCanvas()
  // if (!canvas) return 0
  // 20260129-陈伟华-修复，模板数据未加载时，currentTemplate.value 可能为 null
  if (!currentTemplate.value || !currentTemplate.value.width) {
    return 1920; // 返回默认宽度
  }
  const workWidth = currentTemplate.value.width / currentTemplate.value.zoom;
  if (unitMode.value === 0) return px2mm(workWidth);
  if (unitMode.value === 2) return 100; // 百分比模式下默认100%
  return workWidth;
});

const templateHeight = computed(() => {
  // const [ canvas ] = useCanvas()
  // if (!canvas) return 0
  // 20260129-陈伟华-修复，模板数据未加载时，currentTemplate.value 可能为 null
  if (!currentTemplate.value || !currentTemplate.value.height) {
    return 1080; // 返回默认高度
  }
  const workHeight = currentTemplate.value.height / currentTemplate.value.zoom;
  if (unitMode.value === 0) return px2mm(workHeight);
  if (unitMode.value === 2) return 100; // 百分比模式下默认100%
  return workHeight;
});

// const canvasWidth = ref<number>(px2mm(currentTemplate.value.width / currentTemplate.value.zoom))
const canvasWidth = ref<number>(templateWidth.value);
const canvasHeight = ref<number>(templateHeight.value);

// 基准尺寸（用于百分比计算）
// 20260129-陈伟华-修复，模板数据未加载时，使用默认值
const baseWidth = ref<number>(
  currentTemplate.value?.width ? currentTemplate.value.width / currentTemplate.value.zoom : 1920
);
const baseHeight = ref<number>(
  currentTemplate.value?.height ? currentTemplate.value.height / currentTemplate.value.zoom : 1080
);

// 固定宽高
const isFixed = ref(false);

// 圆角圆角
const isRound = ref(false);

// 20260109-陈伟华-网格颜色改为从后端获取，不再使用localStorage
const gridColorRecent = ref<string[][]>([]);

// 获取画布尺寸
const getCanvasSize = () => {
  let width: number;
  let height: number;

  if (unitMode.value === 0) {
    // mm 模式
    width = mm2px(canvasWidth.value);
    height = mm2px(canvasHeight.value);
  } else if (unitMode.value === 2) {
    // % 百分比模式
    width = baseWidth.value * (canvasWidth.value / 100);
    height = baseHeight.value * (canvasHeight.value / 100);
  } else {
    // px 模式
    width = canvasWidth.value;
    height = canvasHeight.value;
  }

  width *= zoom.value;
  height *= zoom.value;
  return { width, height };
};

// 修改画布宽度
const changeTemplateWidth = () => {
  const [canvas] = useCanvas();
  const workSpaceDraw = canvas.getObjects().filter(item => item.id === WorkSpaceDrawType)[0];
  if (!workSpaceDraw) return;
  // 20260129-陈伟华-修复，模板数据未加载时，使用默认比例
  const ratio =
    currentTemplate.value?.height && currentTemplate.value?.width
      ? currentTemplate.value.height / currentTemplate.value.width
      : 1080 / 1920;
  let { width, height } = getCanvasSize();
  if (width / zoom.value < mm2px(MinSize)) {
    ElMessage({
      message: t('style.minimumSizeLimit') + MinSize,
      type: 'warning'
    });
    width = mm2px(MinSize) * zoom.value;
  }
  if (width / zoom.value > mm2px(MaxSize)) {
    ElMessage({
      message: t('style.maximumSizeLimit') + MaxSize,
      type: 'warning'
    });
    width = mm2px(MaxSize) * zoom.value;
  }
  height = isFixed.value ? width * ratio : height;
  workSpaceDraw.set({ width: width / zoom.value, height: height / zoom.value });
  templatesStore.setSize(width, height, zoom.value);
  sizeMode.value = 2;
  canvas.renderAll();
  // resetCanvas()
  addHistorySnapshot();
};

// 修改画布高度
const changeTemplateHeight = () => {
  const [canvas] = useCanvas();
  const workSpaceDraw = canvas.getObjects().filter(item => item.id === WorkSpaceDrawType)[0];
  if (!workSpaceDraw) return;
  // 20260129-陈伟华-修复，模板数据未加载时，使用默认比例
  const ratio =
    currentTemplate.value?.height && currentTemplate.value?.width
      ? currentTemplate.value.height / currentTemplate.value.width
      : 1080 / 1920;
  let { width, height } = getCanvasSize();
  if (height / zoom.value < mm2px(MinSize)) {
    ElMessage({
      message: t('style.minimumSizeLimit') + MinSize,
      type: 'warning'
    });
    height = mm2px(MinSize) * zoom.value;
  }
  if (height / zoom.value > mm2px(MaxSize)) {
    ElMessage({
      message: t('style.maximumSizeLimit') + MaxSize,
      type: 'warning'
    });
    height = mm2px(MaxSize) * zoom.value;
  }
  width = isFixed.value ? height / ratio : width;
  workSpaceDraw.set({ width: width / zoom.value, height: height / zoom.value });
  templatesStore.setSize(width, height, zoom.value);
  sizeMode.value = 2;
  canvas.renderAll();
  // resetCanvas()
  addHistorySnapshot();
};

// 修改出血尺寸
const changeTemplateClip = async () => {
  templatesStore.setClip(clip.value);
  await templatesStore.renderTemplate();
};

// 修改安全尺寸
const changeTemplateSafe = async () => {
  safe.value = Number(safe.value);
  await templatesStore.renderTemplate();
};

// 修改固定宽高比
const changeFixedRatio = (fixedStatus: boolean) => {
  isFixed.value = fixedStatus;
};

// 修改圆角圆角
const changeWorkRound = (roundStatus: boolean) => {
  const [canvas] = useCanvas();
  const workSpaceclip = canvas
    .getObjects()
    .filter(item => WorkSpaceClipType === item.id && item.isType('Rect'))[0] as Rect;
  let rx = 0;
  let ry = 0;
  isRound.value = roundStatus;
  if (isRound.value) rx = ry = 10;
  workSpaceclip.set({ rx, ry });
  canvas.renderAll();
};

// 修改尺寸单位
const changeUnitMode = async () => {
  // 20260129-陈伟华-修复，模板数据未加载时，使用默认值
  const width = currentTemplate.value?.width ? currentTemplate.value.width / currentTemplate.value.zoom : 1920;
  const heigth = currentTemplate.value?.height ? currentTemplate.value.height / currentTemplate.value.zoom : 1080;

  // 更新基准尺寸
  baseWidth.value = width;
  baseHeight.value = heigth;

  if (unitMode.value === 0) {
    // mm 模式
    canvasWidth.value = px2mm(width);
    canvasHeight.value = px2mm(heigth);
    clip.value = 2;
    safe.value = 3;
  } else if (unitMode.value === 2) {
    // % 百分比模式
    canvasWidth.value = 100;
    canvasHeight.value = 100;
    clip.value = safe.value = 0;
  } else {
    // px 模式
    canvasWidth.value = width;
    canvasHeight.value = heigth;
    clip.value = safe.value = 0;
  }
  await changeTemplateClip();
  await changeTemplateSafe();

  // 20260109-陈伟华-保存单位模式到后台
  templatesStore.saveToServer();
};

// 应用背景到所有页面
const changeAllBackgroud = () => {
  templatesStore.templates.forEach(item => {
    item.workSpace = currentTemplate.value.workSpace;
    const currentWorkSpace = currentTemplate.value.objects.filter(ele => ele.id === WorkSpaceDrawType)[0];
    item.objects = item.objects.map(ele => (ele.id === WorkSpaceDrawType ? currentWorkSpace : ele)) as any;
  });
};

// 20260109-陈伟华-从后端加载最近使用的网格颜色
onMounted(() => {
  const recentGrids = templatesStore.getRecentGrids();
  if (recentGrids && recentGrids.length > 0) {
    gridColorRecent.value = recentGrids;
  }
});

// 20260109-陈伟华-保存最近使用的网格颜色到后台
watch(
  gridColorRecent,
  () => {
    if (gridColorRecent.value && gridColorRecent.value.length > 0) {
      templatesStore.updateRecentGrids(gridColorRecent.value);
    }
  },
  { deep: true }
);

const changeMaskOpacity = () => {
  const [canvas] = useCanvas();
  const workMask = canvas.getObjects().filter(ele => ele.id === WorkSpaceMaskType)[0];
  if (!workMask) return;
  workMask.set('opacity', opacity.value);
  canvas.renderAll();
};
</script>

<template>
  <div class="canvas-design-panel">
    <div class="mb-10">
      <b>{{ t('style.canvasSize') }}</b>
    </div>
    <div class="mb-10">
      <ElRow class="size-row">
        <ElCol :span="11">
          <ElInput
            v-model="canvasWidth"
            :value="Math.round(canvasWidth * 100) / 100"
            oninput="value = value.replace(/[^\d.]/g, '')"
            @change="changeTemplateWidth"
          >
            <template #prepend>{{ t('style.w') }}</template>
          </ElInput>
        </ElCol>
        <ElCol :span="2" class="fixed-ratio">
          <ElTooltip v-if="isFixed" effect="dark" placement="top" :content="t('style.unlockAspectRatio')">
            <IconLock class="icon-btn" @click="changeFixedRatio(false)" />
          </ElTooltip>
          <ElTooltip v-else effect="dark" placement="top" :content="t('style.lockAspectRatio')">
            <IconUnlock class="icon-btn" @click="changeFixedRatio(true)" />
          </ElTooltip>
        </ElCol>
        <ElCol :span="11">
          <ElInput
            v-model="canvasHeight"
            :value="Math.round(canvasHeight * 100) / 100"
            oninput="value = value.replace(/[^\d.]/g, '')"
            @change="changeTemplateHeight"
          >
            <template #prepend>{{ t('style.h') }}</template>
          </ElInput>
        </ElCol>
      </ElRow>
    </div>
    <div class="mb-10">
      <ElRow>
        <ElCol :span="11">
          <ElInput
            v-model="clip"
            oninput="value = value.replace(/[^\d]/g, '')"
            :disabled="unitMode !== 0"
            @change="changeTemplateClip"
          >
            <template #prepend>
              <ElTooltip placement="top" :hide-after="0" :content="t('style.bleedingLine')">
                <IconCuttingOne />
              </ElTooltip>
            </template>
          </ElInput>
        </ElCol>
        <ElCol :span="2" class="fixed-ratio">
          <ElTooltip v-if="isRound" effect="dark" placement="top" :content="t('style.fillet')">
            <IconRound class="icon-btn" @click="changeWorkRound(false)" />
          </ElTooltip>
          <ElTooltip v-else effect="dark" placement="top" :content="t('style.rightAngle')">
            <IconRightAngle class="icon-btn" @click="changeWorkRound(true)" />
          </ElTooltip>
        </ElCol>
        <ElCol :span="11">
          <ElInput
            v-model="safe"
            oninput="value = value.replace(/[^\d]/g, '')"
            :disabled="unitMode !== 0"
            @change="changeTemplateSafe"
          >
            <template #prepend>
              <ElTooltip placement="top" :hide-after="0" :content="t('style.safetyLine')">
                <IconShield />
              </ElTooltip>
            </template>
          </ElInput>
        </ElCol>
      </ElRow>
    </div>
    <div class="mt-10">
      <ElRow>
        <ElCol :span="11">
          <ElSelect v-model="unitMode" @change="changeUnitMode">
            <template #prefix>
              <ElTooltip placement="top" :hide-after="0" :content="t('style.unit')">
                <IconRuler />
              </ElTooltip>
            </template>
            <ElOption v-for="item in DesignUnitMode" :key="item.id" :label="item.name" :value="item.id"></ElOption>
          </ElSelect>
        </ElCol>
        <ElCol :span="2"></ElCol>
        <ElCol :span="11">
          <ElSelect v-model="sizeMode">
            <template #prefix>
              <ElTooltip placement="top" :hide-after="0" :content="t('style.template')">
                <IconIdCard />
              </ElTooltip>
            </template>
            <ElOption
              v-for="item in DesignSizeMode"
              :key="item.id"
              :label="item.name"
              :value="item.id"
              :disabled="item.disabled"
            ></ElOption>
          </ElSelect>
        </ElCol>
      </ElRow>
    </div>

    <ElDivider style="margin: 12px 0" />

    <div class="title">
      <b>{{ t('style.canvasFill') }}</b>
    </div>
    <div class="row">
      <ElButton class="full-row" @click="changeAllBackgroud">{{ t('style.applyCanvasToAll') }}</ElButton>
    </div>
    <Backgrounds />

    <ElDivider style="margin: 12px 0" />

    <Watermark />

    <ElDivider style="margin: 12px 0" />

    <div class="title">
      <b>{{ t('style.canvasMask') }}</b>
    </div>
    <ElRow>
      <ElCol :span="7" class="slider-name">{{ t('style.opacity') }}：</ElCol>
      <ElCol :span="13">
        <ElSlider v-model="opacity" :min="0.1" :max="1" :step="0.01" @change="changeMaskOpacity"></ElSlider>
      </ElCol>
      <ElCol :span="4" class="slider-num">{{ opacity }}</ElCol>
    </ElRow>

    <!-- 20260318-陈伟华-预览显示方式：原版大小显示、自动比例显示，默认原版大小，该值存后台 -->
    <ElDivider style="margin: 12px 0" />
    <div class="title">
      <b>{{ t('style.previewDisplay') }}</b>
    </div>
    <!-- 20260319-Claude-升级 Element Plus 3.0 兼容，el-radio 的 label 属性将废弃作为值使用，改为 value -->
    <!-- 旧写法（Element Plus 2.x）：<el-radio label="original">，Element Plus 3.0 报错，label act as value is about to be deprecated -->
    <!-- 新写法（Element Plus 3.0）：<el-radio value="original">，label 仅用于显示文案，不再充当值 -->
    <!-- 参考：https://element-plus.org/en-US/component/radio.html -->
    <ElRadioGroup v-model="previewDisplayMode" class="preview-display-radio" @change="changePreviewDisplayMode">
      <ElRadio value="original">{{ t('style.originalSizeDisplay') }}</ElRadio>
      <ElRadio value="autoScale">{{ t('style.autoScaleDisplay') }}</ElRadio>
    </ElRadioGroup>
  </div>
</template>

<style lang="scss" scoped>
.icon-btn {
  cursor: pointer;
}
.canvas-design-panel {
  user-select: none;
}
.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 10px;
}
.title {
  margin-bottom: 10px;
}

// 20260318-陈伟华-预览显示单选框纵向排列并左对齐
.preview-display-radio {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-start;
  :deep(.el-radio) {
    margin-left: 0;
    margin-right: 0;
  }
}

.fixed-ratio {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.slider-name {
  display: flex;
  align-items: center;
}

.mb-10 {
  margin-bottom: 10px;
}
.full-row {
  flex: 1;
  width: 100%;
}

.full-group {
  display: flex;
  flex: 1;
  .el-button {
    width: 50%;
  }
}

.full-ratio {
  display: flex;
  flex: 1;
  .el-radio-button {
    width: 50%;
  }
  .el-radio-button__inner {
    width: 100%;
  }
}

.background-image {
  height: 0;
  padding-bottom: 56.25%;
  border: 1px dashed var(--el-border-color);
  border-radius: $borderRadius;
  position: relative;
  transition: all $transitionDelay;

  &:hover {
    border-color: var(--el-color-primary);
    color: var(--el-color-primary);
  }

  .content {
    @include absolute-0();

    display: flex;
    justify-content: center;
    align-items: center;
    background-position: center;
    background-size: contain;
    background-repeat: no-repeat;
    cursor: pointer;
  }
}

.theme-list {
  @include flex-grid-layout();
}
.theme-item {
  @include flex-grid-layout-children(2, 48%);

  padding-bottom: 30%;
  border-radius: $borderRadius;
  position: relative;
  cursor: pointer;

  .theme-item-content {
    @include absolute-0();

    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 8px;
    border: 1px solid $borderColor;
  }

  .text {
    font-size: 16px;
  }
  .colors {
    display: flex;
  }
  .color-block {
    margin-top: 8px;
    width: 12px;
    height: 12px;
    margin-right: 2px;
  }

  &:hover .btns {
    display: flex;
  }

  .btns {
    @include absolute-0();

    flex-direction: column;
    justify-content: center;
    align-items: center;
    display: none;
    background-color: rgba($color: #000, $alpha: 0.25);
  }
  .btn {
    width: 72px;
    padding: 5px 0;
    text-align: center;
    background-color: $themeColor;
    color: #fff;
    font-size: 12px;
    border-radius: $borderRadius;

    &:hover {
      background-color: #c42f19;
    }

    & + .btn {
      margin-top: 5px;
    }
  }
}

.mt-10 {
  margin-top: 10px;
}

.slider-num {
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>

<style scoped>
:deep(.el-input .el-input-group__prepend) {
  padding: 0 5px;
}
:deep(.el-input .el-input-group__append) {
  padding: 0 5px;
}
:deep(.full-ratio .el-radio-button__inner) {
  width: 100%;
}
:deep(.size-row .el-input-group__prepend) {
  min-width: 24px;
}
</style>

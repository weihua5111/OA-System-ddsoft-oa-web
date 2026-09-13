<script lang="ts" setup>
import type { PropType } from 'vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { StaticCanvas } from 'fabric';
import type { CanvasElement, Template } from '@/views/design/types/canvas';
import { useTemplatesStore } from '@/views/design/store';
import { ensurePageObjectsLoaded } from '@/views/design/store/modules/template';
import { WorkSpaceDrawType, WorkSpaceThumbType } from '@/views/design/configs/canvas';
import { getObjectsBoundingBox } from '@/views/design/extension/util/common';
import type { IDisposable } from '@/views/design/utils/async';
import { runWhenIdle } from '@/views/design/utils/async';

const props = defineProps({
  template: {
    type: Object as PropType<Template>,
    required: true
  },
  size: {
    type: Number,
    required: true
  },
  visible: {
    type: Boolean,
    default: true
  }
});

const templatesStore = useTemplatesStore();
const { templateCanvas } = storeToRefs(templatesStore);
const viewportRatio = computed(() => props.template.height / props.template.width);
const height = computed(() => props.size * viewportRatio.value);
const thumbnailTemplate = ref<HTMLCanvasElement | null>(null);
let thumbCanvas: StaticCanvas | undefined;

/** 已具备 objects 时可挂 canvas；meta 占位先占位文案，空闲后再拉 */
const canPaint = ref((props.template as any).objectsLoaded !== false);
const loadFailed = ref(false);
const placeholderText = computed(() => (loadFailed.value ? '加载失败' : '加载中...'));

let idleHandle: IDisposable | null = null;
let paintGen = 0;

const isObjectsReady = () => (props.template as any).objectsLoaded !== false;

const ensureThumbCanvas = async () => {
  await nextTick();
  if (!thumbnailTemplate.value) return false;
  if (!thumbCanvas) {
    thumbCanvas = new StaticCanvas(thumbnailTemplate.value, {
      width: props.size,
      height: props.size * viewportRatio.value,
      backgroundColor:
        props.template.workSpace?.fillType === 0 && props.template.workSpace?.fill
          ? (props.template.workSpace.fill as string)
          : '#fff',
      renderOnAddRemove: false
    });
    if (props.template.id) {
      templateCanvas.value.set(props.template.id, thumbCanvas as any);
    }
  }
  return true;
};

const paintThumbnail = async () => {
  if (!thumbCanvas) return;
  await thumbCanvas.loadFromJSON(props.template);
  const thumbWorkSpaceDraw = thumbCanvas
    .getObjects()
    .filter(item => (item as CanvasElement).id === WorkSpaceDrawType)[0];
  thumbCanvas
    .getObjects()
    .filter(item => WorkSpaceThumbType.includes((item as CanvasElement).id))
    .forEach(item => {
      (item as CanvasElement).visible = false;
    });
  const width = props.template.width / (props.template.zoom || 1);
  const thumbZoom = props.size / width;
  thumbCanvas.setDimensions({
    width: props.size,
    height: props.size * viewportRatio.value
  });
  thumbCanvas.setZoom(thumbZoom);
  const thumbViewportTransform = thumbCanvas.viewportTransform;
  if (!thumbViewportTransform) return;
  const objects = thumbCanvas.getObjects().filter(ele => !WorkSpaceThumbType.includes((ele as CanvasElement).id));
  const boundingBox = getObjectsBoundingBox(objects);
  let left = 0;
  let top = 0;
  if (thumbWorkSpaceDraw) {
    left = thumbWorkSpaceDraw.left || 0;
    top = thumbWorkSpaceDraw.top || 0;
  } else if (boundingBox) {
    left = boundingBox.centerX - boundingBox.width / 2;
    top = boundingBox.centerY - boundingBox.height / 2;
  }
  thumbViewportTransform[4] = -left * thumbZoom;
  thumbViewportTransform[5] = -top * thumbZoom;
  thumbCanvas.setViewportTransform(thumbViewportTransform);
  if (typeof (thumbCanvas as any).requestRenderAll === 'function') {
    (thumbCanvas as any).requestRenderAll();
  } else {
    thumbCanvas.renderAll();
  }
};

/**
 * 20260913-chenweihua-首屏不阻塞：meta 占位页等 idle 再 getDesignPage，避免与主画布抢带宽/主线程
 */
const prepareAndPaint = async () => {
  if (!props.visible) return;
  const gen = ++paintGen;
  loadFailed.value = false;

  if (!isObjectsReady()) {
    canPaint.value = false;
    idleHandle?.dispose();
    await new Promise<void>(resolve => {
      idleHandle = runWhenIdle(() => resolve(), 2500);
    });
    idleHandle = null;
    if (gen !== paintGen || !props.visible) return;

    const ok = await ensurePageObjectsLoaded(props.template);
    if (gen !== paintGen) return;
    if (!ok) {
      loadFailed.value = true;
      return;
    }
  }

  canPaint.value = true;
  if (!(await ensureThumbCanvas())) return;
  if (gen !== paintGen) return;
  await paintThumbnail();
};

onMounted(() => {
  void prepareAndPaint();
});

onBeforeUnmount(() => {
  paintGen += 1;
  idleHandle?.dispose();
  idleHandle = null;
  if (props.template.id) {
    templateCanvas.value.delete(props.template.id);
  }
  thumbCanvas?.dispose();
  thumbCanvas = undefined;
});

watch(
  () => props.visible,
  v => {
    if (v) void prepareAndPaint();
  }
);

watch(
  () => [
    props.template.id,
    (props.template as any).objectsLoaded,
    Array.isArray(props.template.objects) ? props.template.objects.length : 0,
    props.size
  ],
  () => {
    if (props.visible) void prepareAndPaint();
  }
);
</script>

<template>
  <div
    class="thumbnail-slide"
    :style="{
      width: props.size + 'px',
      height: height + 'px'
    }"
  >
    <div v-if="visible && canPaint">
      <canvas ref="thumbnailTemplate"></canvas>
    </div>
    <div v-else-if="visible" class="placeholder">{{ placeholderText }}</div>
  </div>
</template>

<style lang="scss" scoped>
.thumbnail-slide {
  background-color: #fff;
  overflow: hidden;
  user-select: none;
}
.elements {
  transform-origin: 0 0;
}
.background {
  width: 100%;
  height: 100%;
  background-position: center;
  position: absolute;
}
.placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 12px;
  color: #999;
}
</style>

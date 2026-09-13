import { computed } from 'vue';
import { useElementBounding } from '@vueuse/core';
import { storeToRefs } from 'pinia';
import { Point } from 'fabric';
import { useFabricStore, useTemplatesStore } from '@/views/design/store';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import useCenter from '@/views/design/views/Canvas/useCenter';

export default () => {
  const fabricStore = useFabricStore();
  const { zoom, wrapperRef, scalePercentage } = storeToRefs(fabricStore);
  const canvasScalePercentage = computed(() => `${Math.round(zoom.value * 100)}%`);

  /**
   * 缩放画布百分比
   * @param command 缩放命令：放大、缩小
   */
  const scaleCanvas = (command: '+' | '-') => {
    const [canvas] = useCanvas();
    let percentage = Math.round(zoom.value * 100);
    const step = 5;
    const max = 500;
    const min = 10;
    if (command === '+' && percentage <= max) percentage += step;
    if (command === '-' && percentage >= min) percentage -= step;
    const { centerPoint } = useCenter();
    canvas.zoomToPoint(centerPoint, percentage / 100);
    canvas.absolutePan(
      new Point(centerPoint.x, centerPoint.y).scalarMultiply(canvas.getZoom()).subtract(canvas.getCenterPoint()),
      true
    );
    zoom.value = canvas.getZoom();
  };

  /**
   * 设置画布缩放比例
   * 但不是直接设置该值，而是通过设置画布可视区域百分比来动态计算
   * @param value 目标画布缩放比例
   */
  const setCanvasScalePercentage = (value: number) => {
    const [canvas] = useCanvas();
    const { centerPoint } = useCenter();
    canvas.zoomToPoint(centerPoint, value / 100);
    canvas.absolutePan(
      new Point(centerPoint.x, centerPoint.y).scalarMultiply(canvas.getZoom()).subtract(canvas.getCenterPoint())
    );
    zoom.value = canvas.getZoom();
  };

  const setWorkSpace = (width: number, height: number) => {
    const [canvas] = useCanvas();
    if (!canvas) return;
    const fabricStore = useFabricStore();
    const templatesStore = useTemplatesStore();
    const { scalePercentage, zoom, clip } = storeToRefs(fabricStore);
    const { currentTemplate } = storeToRefs(templatesStore);
    const scalePercentageVal = scalePercentage.value / 100;
    let zoomVal = 1;
    const workWidth = currentTemplate.value.width / currentTemplate.value.zoom;
    const workHeight = currentTemplate.value.height / currentTemplate.value.zoom;
    if (width < workWidth / scalePercentageVal || height < workHeight / scalePercentageVal) {
      // 按照宽度缩放
      if (workWidth / width > workHeight / height) {
        zoomVal = workWidth / (width * scalePercentageVal);
      }
      // 按照高度缩放
      else {
        zoomVal = workHeight / (height * scalePercentageVal);
      }
    }
    zoom.value = 1 / zoomVal;
    clip.value = currentTemplate.value.clip;
    canvas.setZoom(zoom.value);
    return {
      workWidth,
      workHeight
    };
  };

  // 更新视图区尺寸
  // 20260913-chenweihua-优先按 WorkSpaceDrawType 居中；无 boundingBox 时不再静默 return（切页后易白块飞出视口）
  const setCanvasTransform = () => {
    const [canvas] = useCanvas();
    if (!canvas) return;
    const { zoom } = storeToRefs(fabricStore);
    const { width, height, centerPoint } = useCenter();
    if (!width || !height || !Number.isFinite(width) || !Number.isFinite(height)) return;
    // 20260913-chenweihua-钳制异常缩放（字符串几何曾把 zoom 拉到千万级，br 上亿像素）
    let nextZoom = (Math.min(canvas.getWidth() / width, canvas.getHeight() / height) * scalePercentage.value) / 100;
    if (!Number.isFinite(nextZoom) || nextZoom <= 0) return;
    nextZoom = Math.min(Math.max(nextZoom, 0.01), 20);
    zoom.value = nextZoom;
    canvas.setZoom(nextZoom);
    const cx = Number(centerPoint.x);
    const cy = Number(centerPoint.y);
    if (!Number.isFinite(cx) || !Number.isFinite(cy)) return;
    canvas.absolutePan(new Point(cx, cy).scalarMultiply(nextZoom).subtract(canvas.getCenterPoint()), true);
  };

  /**
   * 重置画布尺寸和位置
   */
  const resetCanvas = () => {
    setCanvasTransform();
  };

  const setCanvasSize = () => {
    const [canvas] = useCanvas();
    const { width, height } = useElementBounding(wrapperRef.value);
    canvas.setDimensions({ width: width.value, height: height.value });
  };

  return {
    canvasScalePercentage,
    setCanvasScalePercentage,
    setCanvasTransform,
    setWorkSpace,
    scaleCanvas,
    resetCanvas,
    setCanvasSize
  };
};

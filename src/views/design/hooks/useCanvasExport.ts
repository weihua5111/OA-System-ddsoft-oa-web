import { ref } from 'vue';
import { storeToRefs } from 'pinia';
import { saveAs } from 'file-saver';
import type { ImageFormat, StaticCanvas } from 'fabric';
import { changeDpiDataUrl } from 'changedpi';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { useFabricStore, useTemplatesStore } from '@/views/design/store';
import {
  WorkSpaceClipType,
  WorkSpaceCommonType,
  WorkSpaceSafeType,
  WorkSpaceThumbType,
  propertiesToInclude
} from '@/views/design/configs/canvas';
import { downloadLinkFile, downloadSVGFile } from '@/views/design/utils/download';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import useCenter from '@/views/design/views/Canvas/useCenter';
import { exportFile } from '@/views/design/api/file';
import { ElementNames } from '@/views/design/types/elements';

export default () => {
  const Exporting = ref(false);
  const { showClip, showSafe } = storeToRefs(useFabricStore());
  const { currentTemplate, templateCanvas, templates } = storeToRefs(useTemplatesStore());
  // 导出图片
  // 20260321-开发-性能优化：缓存getObjects结果避免重复遍历，替换map为forEach减少中间数组创建
  const exportImage = (format: ImageFormat, quality: number, dpi: number, ignoreClip = true) => {
    Exporting.value = true;
    const [canvas] = useCanvas();
    const { left, top, width, height } = useCenter();
    const zoom = canvas.getZoom();
    const viewportTransform = canvas.viewportTransform;
    const activeObject = canvas.getActiveObject();

    // 20260321-开发-性能优化：一趟性能获所有对象，避免导出过程中多次调用getObjects()重复遍历
    const allObjects = canvas.getObjects();
    const ignoreIds = format === 'jpeg' ? WorkSpaceThumbType : WorkSpaceCommonType;
    const ignoreObjects = allObjects.filter(obj => ignoreIds.includes(obj.id));

    if (ignoreClip) {
      // 20260321-开发-性能优化：使用forEach替换map，避免创建中间数组
      ignoreObjects.forEach(item => item.set({ visible: false }));
      canvas.renderAll();
    }
    if (activeObject) canvas.discardActiveObject();
    // 20260321-开发-性能优化：复用缓存的 allObjects，避免再次调用getObjects()
    const referenceLines = allObjects.filter(item => item.type === ElementNames.REFERENCELINE && item.visible === true);
    referenceLines.forEach(item => item.set({ visible: false }));
    canvas.set({ background: 'rgba(255,255,255,0)' });
    canvas.renderAll();
    let result = canvas.toDataURL({
      multiplier: 1 / zoom,
      // multiplier: 2,
      quality,
      format,
      width: width * zoom,
      height: height * zoom,
      left: left * zoom + viewportTransform[4],
      top: top * zoom + viewportTransform[5]
    });
    result = changeDpiDataUrl(result, dpi);
    saveAs(result, `yft-design-${Date.now()}.${format}`);
    Exporting.value = false;
    // 20260321-开发-性能优化：复用缓存的 allObjects
    ignoreObjects.forEach(item => item.set({ visible: true }));
    const clipObjects = allObjects.filter(obj => obj.id === WorkSpaceClipType);
    clipObjects.forEach(item => item.set({ visible: showClip.value }));
    const safeObjects = allObjects.filter(obj => obj.id === WorkSpaceSafeType);
    safeObjects.forEach(item => item.set({ visible: showSafe.value }));
    if (activeObject) canvas.setActiveObject(activeObject);
    referenceLines.forEach(item => item.set({ visible: true }));
    canvas.renderAll();
  };

  // 20260321-开发-性能优化：替换map为forEach，缓存getObjects结果
  const getSVGData = () => {
    const [canvas] = useCanvas();
    const { left, top, width, height } = useCenter();
    // 20260321-开发-性能优化：一趟性能获并缓存
    const allObjects = canvas.getObjects();
    const referenceLines = allObjects.filter(item => item.type === ElementNames.REFERENCELINE && item.visible === true);
    referenceLines.forEach(item => item.set({ visible: false }));
    canvas.renderAll();
    const data = canvas.toSVG(
      {
        viewBox: {
          x: left,
          y: top,
          width,
          height
        },
        width: `${width}px`,
        height: `${height}px`
      },
      element => element
    );
    referenceLines.forEach(item => item.set({ visible: true }));
    canvas.renderAll();
    // 20261112-chenweihua：fabric 6.x 的 SVG 序列化存在存储型 XSS（审计 M13，
    // 升级 7.x 前先在出口消毒）——DOMPurify 保留 SVG 白名单标签、剥 script/on*/危险协议
    return sanitizeRichTextHtml(data);
  };

  const getJSONData = () => {
    const [canvas] = useCanvas();
    const serializer = canvas.toObject(propertiesToInclude);
    serializer.workSpace = currentTemplate.value.workSpace;
    serializer.zoom = currentTemplate.value.zoom;
    serializer.width = currentTemplate.value.width;
    serializer.height = currentTemplate.value.height;
    // console.log(JSON.stringify(serializer));

    return serializer;
  };

  // 20260321-开发-性能优化：替换map为forEach，减少中间数组创建
  const exportSVG = () => {
    const [canvas] = useCanvas();
    // 20260321-开发-性能优化：一趟性能获并缓存，避免多次调用getObjects()
    const allObjects = canvas.getObjects();
    const ignoreObjects = allObjects.filter(obj => WorkSpaceThumbType.includes(obj.id));
    ignoreObjects.forEach(item => item.set({ visible: false }));
    canvas.renderAll();
    const data = getSVGData();
    downloadSVGFile(data, `yft-design-${Date.now()}.svg`);
    ignoreObjects.forEach(item => item.set({ visible: true }));
    const clipObjects = allObjects.filter(obj => obj.id === WorkSpaceClipType);
    clipObjects.forEach(item => item.set({ visible: showClip.value }));
    const safeObjects = allObjects.filter(obj => obj.id === WorkSpaceSafeType);
    safeObjects.forEach(item => item.set({ visible: showSafe.value }));
    canvas.renderAll();
  };

  // 导出PDF
  const exportPDF = async (rangeType: string) => {
    convertFile('pdf', rangeType);
  };

  // 导出PSD
  const exportPSD = async () => {
    convertFile('psd');
  };

  // 20260321-开发-性能优化：替换map为forEach，减少中间数组创建
  const convertFile = async (filetype: string, rangeType?: string) => {
    Exporting.value = true;
    const svgData: string[] = [];
    if (rangeType === 'all') {
      for (let i = 0; i < templates.value.length; i++) {
        const template = templates.value[i];
        const width = template.width / template.zoom;
        const height = template.height / template.zoom;
        const thumpCanvas = templateCanvas.value.get(template.id) as StaticCanvas;
        // 20260321-开发-性能优化：一趟性能获并缓存，避免多次调用getObjects()
        const allObjects = thumpCanvas.getObjects();
        const referenceLines = allObjects.filter(
          item => item.type === ElementNames.REFERENCELINE && item.visible === true
        );
        referenceLines.forEach(item => item.set({ visible: false }));
        const svg = thumpCanvas.toSVG(
          {
            viewBox: {
              x: 0,
              y: 0,
              width,
              height
            },
            width: `${width}px`,
            height: `${height}px`
          },
          element => element
        );
        svgData.push(btoa(unescape(encodeURIComponent(sanitizeRichTextHtml(svg)))));
        referenceLines.forEach(item => item.set({ visible: true }));
      }
    } else {
      svgData.push(btoa(unescape(encodeURIComponent(getSVGData()))));
    }
    const content = {
      data: svgData,
      filetype,
      width: currentTemplate.value.width / currentTemplate.value.zoom,
      height: currentTemplate.value.height / currentTemplate.value.zoom
    };
    const result = await exportFile(content);
    if (result && result.data.link) {
      downloadLinkFile(result.data.link, `yft-design-${Date.now()}.${filetype}`);
    }
    Exporting.value = false;
  };

  // 导出json
  const exportJSON = () => {
    const serializer = getJSONData();
    const blob = new Blob([JSON.stringify(serializer)]);
    saveAs(blob, `yft-design-${Date.now()}.json`);
  };

  return {
    exportImage,
    exportPDF,
    exportPSD,
    exportJSON,
    exportSVG,
    getJSONData,
    getSVGData,
    Exporting
  };
};

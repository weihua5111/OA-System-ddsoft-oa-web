import { defineStore } from 'pinia';
import type { Object as FabricObject } from 'fabric';
import { customAlphabet } from 'nanoid';
import { SYS_FONTS } from '@/views/design/configs/images';
import { ImageCategoryInfo } from '@/views/design/configs/key';
import { getSupportFonts } from '@/views/design/utils/fonts';
import type { CanvasElement } from '@/views/design/types/canvas';
import type { ImageCategoryData, PointElement } from '@/views/design/types/elements';
import { RightStates } from '@/views/design/types/elements';
import type { ExportTypes, PoolType, SystemFont } from '@/views/design/types/common';
import { getFontInfo } from '@/views/design/api/static/font';
import { FontInfo } from '@/views/design/api/static/types';
import useCanvas from '@/views/design/views/Canvas/useCanvas';

export interface MainState {
  canvasObject: FabricObject | undefined;
  hoveredObject: FabricObject | undefined;
  leavedObject: FabricObject | undefined;
  clonedObject: FabricObject | undefined;
  currentPoint: PointElement | null;
  rightState: RightStates;
  imageCategoryType: string[];
  imageCategoryData: ImageCategoryData[];
  illustrationCategoryType: string[];
  illustrationCategoryData: ImageCategoryData[];
  handleElementId: string;
  sizeMode: number;
  unitMode: number;
  gridColorSelf: [string[]];
  databaseId: string;
  selectedTemplatesIndex: number[];
  thumbnailsFocus: boolean;
  drawAreaFocus: boolean;
  systemFonts: SystemFont[];
  onlineFonts: SystemFont[];
  disableHotkeys: boolean;
  exportType: ExportTypes;
  lastHelp: PoolType;
  lastEdit: PoolType;
  poolType: PoolType;
  poolShow: boolean;
  /** 20260327-陈伟华-设计编辑器首屏骨架屏：false 时显示占位，数据/画布就绪后设为 true */
  editorShellReady: boolean;
  /** 2026-09-17 chenweihua：Fabric 实例已创建；未就绪时禁止亮屏与工具栏操作 */
  fabricCanvasReady: boolean;
}

const nanoid = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz');
export const databaseId = nanoid(10);

export const useMainStore = defineStore('main', {
  state: (): MainState => ({
    canvasObject: undefined,
    clonedObject: undefined,
    hoveredObject: undefined,
    leavedObject: undefined,
    currentPoint: null,
    rightState: RightStates.ELEMENT_CANVAS,
    imageCategoryType: [],
    imageCategoryData: ImageCategoryInfo,
    illustrationCategoryType: [],
    illustrationCategoryData: ImageCategoryInfo,
    handleElementId: '', // 正在操作的元素ID
    sizeMode: 0, // 模板样式
    unitMode: 1, // 单位
    gridColorSelf: [[]], // 自定义颜色
    databaseId, // 标识当前应用的indexedDB数据库ID
    selectedTemplatesIndex: [],
    thumbnailsFocus: false, // 左侧导航缩略图区域聚焦
    drawAreaFocus: false, // 编辑区聚焦
    systemFonts: SYS_FONTS, // 系统字体
    onlineFonts: [], // 在线字体
    disableHotkeys: false, // 禁用快捷键
    exportType: 'json', // 2026-09-15 chenweihua：默认 JSON；海报图/PDF/SVG 由开关控制
    lastEdit: 'editor', // 左边栏
    lastHelp: 'editor', // 左边栏
    poolType: 'editor', // 左边栏
    poolShow: false, // 显示左边栏
    editorShellReady: false,
    fabricCanvasReady: false
  }),

  getters: {
    activeElementList() {
      //   const slidesStore = useSlidesStore()
      //   const currentSlide = slidesStore.currentSlide
      //   if (!currentSlide || !currentSlide.elements) return []
    },

    handleElement() {
      //   const slidesStore = useSlidesStore()
      //   const currentSlide = slidesStore.currentSlide
      //   if (!currentSlide || !currentSlide.elements) return null
      //   return currentSlide.elements.find(element => state.handleElementId === element.id) || null
    }
  },

  actions: {
    setCanvasObject(canvasObject: FabricObject | undefined) {
      this.canvasObject = canvasObject;
      // this.getFonts()
    },

    setHoveredObject(hoveredObject: FabricObject | undefined) {
      this.hoveredObject = hoveredObject;
    },

    setLeaveddObject(leavedObject: FabricObject | undefined) {
      this.leavedObject = leavedObject;
    },

    setActiveObject() {
      const [canvas] = useCanvas();
      if (!canvas) return;
      const activeObject = canvas._activeObject as CanvasElement | null;
    },
    // setHandleElementId(handleElementId: string) {
    //   this.handleElementId = handleElementId
    // },

    // setActiveGroupElementId(activeGroupElementId: string) {
    //   this.activeGroupElementId = activeGroupElementId
    // },

    // setHiddenElementIdList(hiddenElementIdList: string[]) {
    //   this.hiddenElementIdList = hiddenElementIdList
    // },

    // setCanvasDragged(isDragged: boolean) {
    //   this.canvasDragged = isDragged
    // },
    setPoolType(poolType: PoolType) {
      if (poolType === 'help') this.lastHelp = this.poolType;
      // if (poolType === 'editor') this.lastEdit = this.poolType
      this.poolType = poolType;
    },

    setRightState(rightState: RightStates) {
      this.rightState = rightState;
    },

    setThumbnailsFocus(isFocus: boolean) {
      this.thumbnailsFocus = isFocus;
    },

    getFonts() {
      this.getSystemFonts();
      this.getOnlineFonts();
    },

    getSystemFonts() {
      this.systemFonts = getSupportFonts(SYS_FONTS);
    },

    async getOnlineFonts() {
      const res = await getFontInfo();
      if (res.data.code === 200) {
        // this.onlineFonts = res.data.data
        const style = document.createElement('style');
        style.type = 'text/css';
        res.data.data.forEach(fontInfo => {
          this.onlineFonts.push({ label: fontInfo.fontname, value: fontInfo.fontname });
          style.appendChild(
            document.createTextNode(
              `@font-face {font-family: '${fontInfo.fontname}'; src: url(${fontInfo.url}) format('truetype');}`
            )
          );
        });
        document.head.appendChild(style);
      }
    },

    setExportType(type: ExportTypes) {
      this.exportType = type;
    },

    setDrawAreaFocus(status: boolean) {
      this.drawAreaFocus = status;
    },

    setEditorShellReady(ready: boolean) {
      this.editorShellReady = ready;
    },

    setFabricCanvasReady(ready: boolean) {
      this.fabricCanvasReady = ready;
    },

    // setDisableHotkeysState(disable: boolean) {
    //   this.disableHotkeys = disable
    // },

    // setGridLineSize(size: number) {
    //   this.gridLineSize = size
    // },

    // setRulerState(show: boolean) {
    //   this.showRuler = show
    // },

    // setClipingImageElementId(elId: string) {
    //   this.clipingImageElementId = elId
    // },

    // setSelectedTableCells(cells: string[]) {
    //   this.selectedTableCells = cells
    // },

    // setScalingState(isScaling: boolean) {
    //   this.isScaling = isScaling
    // },

    updateSelectedTemplatesIndex(selectedTemplatesIndex: number[]) {
      this.selectedTemplatesIndex = selectedTemplatesIndex;
    }

    // setDialogForColor(show: boolean) {
    //   this.dialogForColor = show
    // },

    // saveDialogForColor(colors: string[]) {
    //   this.dialogForColor = false
    //   this.colorSelfStore.push(colors)
    // },

    // setDialogForTemplate(show: boolean) {
    //   this.dialogForTemplate = show
    // },

    // setSelectPanelState(show: boolean) {
    //   this.showSelectPanel = show
    // },
  }
});

import { defineStore } from 'pinia';
import type { Point } from 'fabric/fabric-impl';
import type { horizontalLine, verticalLine } from '@/views/design/types/elements';

export interface IFabricState {
  wrapperRef: null | HTMLDivElement;
  canvasRef: null | HTMLCanvasElement;
  zoom: number;
  clip: number; // 裁剪尺寸
  safe: number; // 安全尺寸
  round: number; // 圆角尺寸
  diagonal: number; // 对角线
  opacity: number; // 透明度0-1
  showClip: boolean; // 显示裁剪线
  showSafe: boolean; // 显示安全线
  isDragging: boolean;
  isDrawing: boolean;
  isCropping: boolean;
  isTexting: boolean;
  isCtrlKey: boolean;
  isModifed: boolean;
  isChecked: boolean;
  verticalLines: verticalLine[];
  horizontalLines: horizontalLine[];
  elementCoords: Point[];
  elementHover: string;
  scalePercentage: number;
  gridEnabled: boolean;
  gridSize: number;
  gridVisible: boolean;
  gridStyle: 'solid';
  gridColor: string;
}

export const useFabricStore = defineStore('fabric', {
  id: 'fabricStore',
  state: (): IFabricState => {
    return {
      wrapperRef: null,
      canvasRef: null,
      zoom: 1,
      clip: 2,
      safe: 5,
      round: 0,
      diagonal: 18,
      opacity: 0.1,
      showClip: false,
      showSafe: false,
      isDragging: false,
      isDrawing: false,
      isTexting: false,
      isCropping: false,
      isCtrlKey: false,
      isModifed: false,
      isChecked: false,
      verticalLines: [],
      horizontalLines: [],
      elementCoords: [],
      elementHover: '',
      scalePercentage: 100,
      gridEnabled: false,
      gridSize: 10,
      gridVisible: false,
      gridStyle: 'solid',
      gridColor: '#e0e0e0'
    };
  },
  getters: {},
  actions: {
    getWidth() {
      return this.wrapperRef?.offsetWidth || window.innerWidth - 420;
    },
    getHeight() {
      return this.wrapperRef?.offsetHeight || window.innerHeight - 40;
    },
    setZoom(val: number) {
      this.zoom = val;
    },
    setCanvasPercentage(val: number) {
      this.scalePercentage = val;
    },
    setIsDraggingState(flag: boolean) {
      this.isDragging = flag;
    },
    setGridEnabled(flag: boolean) {
      this.gridEnabled = flag;
    },
    setGridVisible(flag: boolean) {
      this.gridVisible = flag;
    },
    setGridSize(size: number) {
      // 2026-09-16 chenweihua：兼容历史 string，保证绑定 ElInputNumber 为 number
      const n = Number(size);
      this.gridSize = Number.isFinite(n) && n > 0 ? n : 10;
    },
    setGridStyle(_style?: 'dashed' | 'solid') {
      // 2026-09-14 chenweihua：网格固定实线，忽略外部样式设置
      this.gridStyle = 'solid';
    },
    setGridColor(color: string) {
      this.gridColor = color;
    },
    setGridConfig(
      config: Partial<{
        enabled: boolean;
        visible: boolean;
        size: number;
        style: 'dashed' | 'solid';
        color: string;
      }>
    ) {
      if (typeof config.enabled === 'boolean') this.gridEnabled = config.enabled;
      if (typeof config.visible === 'boolean') this.gridVisible = config.visible;
      if (config.size != null) {
        const n = Number(config.size);
        if (Number.isFinite(n) && n > 0) this.gridSize = n;
      }
      // 样式固定实线，不读 config.style
      this.gridStyle = 'solid';
      if (config.color) this.gridColor = config.color;
    }
  }
});

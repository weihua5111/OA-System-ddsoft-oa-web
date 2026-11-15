<script setup lang="ts">
/**
 * Canvas - BPMN 画布组件
 *
 * 功能：
 * 1. 初始化 bpmn.js Modeler 实例
 * 2. 配置 Flowable 命名空间支持
 * 3. 添加中文翻译
 * 4. 提供画布缩放控制
 * 5. 小地图支持
 * 6. 导入/导出 XML
 *
 * 使用方式：
 * ```vue
 * <Canvas
 *   ref="canvasRef"
 *   @ready="handleCanvasReady"
 *   @change="handleChange"
 *   @error="handleError"
 * />
 * ```
 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NButton, NText, NTooltip } from 'naive-ui';
import type { Element as BpmnElement, BpmnModeler as BpmnModelerType } from 'bpmn-js';
import customTranslate from '../utils/custom-translate';

const props = defineProps<{
  /** BPMN XML 字符串 */
  xml?: string;
  /** 是否只读模式 */
  readonly?: boolean;
}>();

const emit = defineEmits<{
  (e: 'ready', modeler: BpmnModelerType): void;
  (e: 'change'): void;
  (e: 'error', error: Error): void;
}>();

// 20260822-性能优化：bpmn-js 内核与小地图模块改为“初始化画布时按需加载”。
// 原实现顶层静态引入，使流程设计器页面所在依赖链无条件携带约 600KB 的 bpmn 内核；
// 现在首次 initBpmn 时才下载（模块系统自带缓存，重复挂载不会重复下载）。
// 注意：下方 <style> 中的 @import 仅涉及少量 CSS，保持静态即可。
async function loadBpmnModules() {
  const [{ default: BpmnModeler }, { default: minimapModule }] = await Promise.all([
    import('bpmn-js/lib/Modeler'),
    import('bpmn-js-minimap'),
    // 样式与内核并行加载
    import('bpmn-js/dist/assets/diagram-js.css'),
    import('bpmn-js/dist/assets/bpmn-js.css'),
    import('bpmn-js-minimap/dist/assets/minimap.css')
  ]);
  return { BpmnModeler, minimapModule };
}

// ==================== 状态 ====================

/** 画布容器引用 */
const containerRef = ref<HTMLDivElement>();

/** BPMN 画布引用 */
const canvasRef = ref<HTMLDivElement>();

/** BPMN Modeler 实例 */
let bpmnModeler: BpmnModelerType | null = null;

/** 当前缩放级别 */
const zoomLevel = ref(100);

/** 小地图视口样式 */
const viewportStyle = ref({
  left: '0%',
  top: '0%',
  width: '100%',
  height: '100%'
});

// ==================== 生命周期 ====================

onMounted(() => {
  nextTick(() => {
    initBpmn();
  });
});

onBeforeUnmount(() => {
  destroyBpmn();
});

watch(
  () => props.xml,
  async newXml => {
    if (newXml && bpmnModeler) {
      await importXml(newXml);
    }
  }
);

// ==================== 核心方法 ====================

/**
 * 初始化 BPMN Modeler
 */
async function initBpmn() {
  if (!canvasRef.value) {
    console.error('Canvas 容器未找到');
    return;
  }

  try {

    // 20260822-性能优化：按需加载 bpmn-js 内核与小地图（模块系统自带缓存）
    const { BpmnModeler, minimapModule } = await loadBpmnModules();

    // 创建 bpmn.js Modeler 实例
    bpmnModeler = new BpmnModeler({
      container: canvasRef.value,
      keyboard: {
        bindTo: document
      },
      // 配置 Flowable 命名空间
      moddleExtensions: {
        flowable: {
          name: 'Flowable',
          uri: 'http://flowable.org/bpmn',
          prefix: 'flowable',
          xml: {
            tagAlias: 'lowerCase'
          }
        }
      },
      // 附加模块
      additionalModules: [
        customTranslate,
        // 小地图模块
        minimapModule
      ],
      // 小地图配置
      minimap: {
        open: true,
        scale: true
      }
    });


    // 监听事件
    setupEventListeners();

    // 初始化默认流程
    await initializeDefaultDiagram();

    // 通知父组件
    emit('ready', bpmnModeler);

  } catch (error) {
    console.error('BPMN Modeler 初始化失败:', error);
    emit('error', error as Error);
  }
}

/**
 * 设置事件监听
 */
function setupEventListeners() {
  if (!bpmnModeler) return;

  // 命令栈变化
  bpmnModeler.on('commandStack.changed', () => {
    emit('change');
    updateViewport();
  });

  // 选择变化
  bpmnModeler.on('selection.changed', (event: { newSelection: BpmnElement[] }) => {
    updateViewport();
  });

  // 缩放变化
  bpmnModeler.on('zoom.changed', (event: { newZoom: number }) => {
    zoomLevel.value = Math.round(event.newZoom * 100);
    updateViewport();
  });

  // 模型变化
  bpmnModeler.on('shape.added', () => updateViewport());
  bpmnModeler.on('shape.removed', () => updateViewport());
  bpmnModeler.on('connection.added', () => updateViewport());
  bpmnModeler.on('connection.removed', () => updateViewport());
}

/**
 * 初始化默认流程图
 */
async function initializeDefaultDiagram() {
  if (!bpmnModeler) return;

  const defaultXml = `<?xml version="1.0" encoding="UTF-8"?>
<definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL"
             xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
             xmlns:omgdc="http://www.omg.org/spec/DD/20100524/DC"
             xmlns:omgdi="http://www.omg.org/spec/DD/20100524/DI"
             xmlns:flowable="http://flowable.org/bpmn"
             targetNamespace="http://flowable.org/test">
  <process id="process_1" name="新流程" isExecutable="true">
    <startEvent id="startEvent1" name="开始"/>
  </process>
  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="process_1">
      <bpmndi:BPMNShape id="BPMNShape_startEvent1" bpmnElement="startEvent1">
        <omgdc:Bounds x="150" y="100" width="36" height="36"/>
      </bpmndi:BPMNShape>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</definitions>`;

  try {
    if (props.xml) {
      await importXml(props.xml);
    } else {
      await bpmnModeler.importXML(defaultXml);
      const canvas = bpmnModeler.get('canvas');
      canvas.zoom('fit-viewport');
      zoomLevel.value = Math.round(canvas.zoom() * 100);
    }
  } catch (error) {
    console.error('初始化流程图失败:', error);
    throw error;
  }
}

/**
 * 更新小地图视口
 */
function updateViewport() {
  if (!bpmnModeler) return;

  try {
    const canvas = bpmnModeler.get('canvas');
    const viewbox = canvas.viewbox();

    if (viewbox) {
      const { x, y, width, height } = viewbox;
      const canvasElement = canvasRef.value;
      if (canvasElement) {
        const containerRect = canvasElement.getBoundingClientRect();
        // 计算视口百分比
        viewportStyle.value = {
          left: `${(x / width) * 100}%`,
          top: `${(y / height) * 100}%`,
          width: `${(containerRect.width / width) * 100}%`,
          height: `${(containerRect.height / height) * 100}%`
        };
      }
    }
  } catch (error) {
    // 忽略小地图更新错误
  }
}

/**
 * 销毁 BPMN Modeler
 */
function destroyBpmn() {
  if (bpmnModeler) {
    bpmnModeler.destroy();
    bpmnModeler = null;
  }
}

// ==================== 导入/导出方法 ====================

/**
 * 导入 XML
 * @param xml - BPMN XML 字符串
 */
async function importXml(xml: string): Promise<void> {
  if (!bpmnModeler) return;

  try {
    const result = await bpmnModeler.importXML(xml);
    const canvas = bpmnModeler.get('canvas');
    canvas.zoom('fit-viewport');
    zoomLevel.value = Math.round(canvas.zoom() * 100);
  } catch (error) {
    console.error('XML 导入失败:', error);
    throw error;
  }
}

/**
 * 导出 XML
 * @returns BPMN XML 字符串
 */
async function exportXml(): Promise<string> {
  if (!bpmnModeler) return '';

  try {
    const { xml } = await bpmnModeler.saveXML({ format: true });
    return xml || '';
  } catch (error) {
    console.error('XML 导出失败:', error);
    throw error;
  }
}

// ==================== 缩放控制方法 ====================

/**
 * 放大
 */
function handleZoomIn() {
  if (!bpmnModeler) return;
  const canvas = bpmnModeler.get('canvas');
  const newZoom = Math.min(canvas.zoom() * 1.2, 3);
  canvas.zoom(newZoom);
  zoomLevel.value = Math.round(newZoom * 100);
}

/**
 * 缩小
 */
function handleZoomOut() {
  if (!bpmnModeler) return;
  const canvas = bpmnModeler.get('canvas');
  const newZoom = Math.max(canvas.zoom() / 1.2, 0.3);
  canvas.zoom(newZoom);
  zoomLevel.value = Math.round(newZoom * 100);
}

/**
 * 自适应画布
 */
function handleZoomFit() {
  if (!bpmnModeler) return;
  const canvas = bpmnModeler.get('canvas');
  canvas.zoom('fit-viewport');
  zoomLevel.value = Math.round(canvas.zoom() * 100);
}

/**
 * 重置缩放
 */
function handleZoomReset() {
  if (!bpmnModeler) return;
  const canvas = bpmnModeler.get('canvas');
  canvas.zoom(1);
  zoomLevel.value = 100;
}

// ==================== 公共方法 ====================

/**
 * 获取 Modeler 实例
 */
function getModeler(): BpmnModelerType | null {
  return bpmnModeler;
}

/**
 * 添加形状
 */
function addShape(type: string, x: number, y: number, options?: Record<string, unknown>) {
  if (!bpmnModeler) return null;

  const elementFactory = bpmnModeler.get('elementFactory');
  const modeling = bpmnModeler.get('modeling');
  const canvas = bpmnModeler.get('canvas');

  const shape = elementFactory.createShape({
    type,
    ...options
  });

  modeling.addShape(shape, {
    x,
    y
  });

  return shape;
}

/**
 * 添加连线
 */
function addConnection(source: BpmnElement, target: BpmnElement, type = 'bpmn:SequenceFlow') {
  if (!bpmnModeler || !source || !target) return null;

  const elementFactory = bpmnModeler.get('elementFactory');
  const modeling = bpmnModeler.get('modeling');

  const connection = elementFactory.createShape({
    type,
    source,
    target
  });

  modeling.addConnection(connection);

  return connection;
}

/**
 * 删除元素
 */
function removeElements(elements: BpmnElement[]) {
  if (!bpmnModeler || !elements.length) return;

  const modeling = bpmnModeler.get('modeling');
  modeling.removeElements(elements);
}

/**
 * 选中元素
 */
function selectElement(element: BpmnElement) {
  if (!bpmnModeler || !element) return;

  const selection = bpmnModeler.get('selection');
  selection.select(element);
}

/**
 * 清除选择
 */
function clearSelection() {
  if (!bpmnModeler) return;

  const selection = bpmnModeler.get('selection');
  selection.deselectAll();
}

// ==================== 暴露方法 ====================

defineExpose({
  importXml,
  exportXml,
  getModeler,
  handleZoomIn,
  handleZoomOut,
  handleZoomFit,
  handleZoomReset,
  addShape,
  addConnection,
  removeElements,
  selectElement,
  clearSelection
});
</script>

<template>
  <div ref="containerRef" class="bpmn-canvas">
    <!-- BPMN.js 画布容器 -->
    <div ref="canvasRef" class="bpmn-canvas__canvas" />

    <!-- 缩放控制 -->
    <div class="bpmn-canvas__zoom-controls">
      <NTooltip trigger="hover">
        <template #trigger>
          <NButton size="small" quaternary circle @click="handleZoomOut">
            <template #icon>
              <MinusOutlined />
            </template>
          </NButton>
        </template>
        缩小
      </NTooltip>

      <NText class="bpmn-canvas__zoom-level">{{ zoomLevel }}%</NText>

      <NTooltip trigger="hover">
        <template #trigger>
          <NButton size="small" quaternary circle @click="handleZoomIn">
            <template #icon>
              <PlusOutlined />
            </template>
          </NButton>
        </template>
        放大
      </NTooltip>

      <NTooltip trigger="hover">
        <template #trigger>
          <NButton size="small" quaternary circle @click="handleZoomReset">
            <template #icon>
              <ReloadOutlined />
            </template>
          </NButton>
        </template>
        重置
      </NTooltip>

      <NTooltip trigger="hover">
        <template #trigger>
          <NButton size="small" quaternary circle @click="handleZoomFit">
            <template #icon>
              <FullscreenOutlined />
            </template>
          </NButton>
        </template>
        自适应
      </NTooltip>
    </div>

    <!-- 小地图 -->
    <div class="bpmn-canvas__mini-map">
      <div class="bpmn-canvas__mini-map-title">小地图</div>
      <div class="bpmn-canvas__mini-map-viewport" :style="viewportStyle" />
    </div>

    <!-- 画布边界提示层 -->
    <div class="canvas-boundary-overlay">
      <div class="safe-zone-border" />
      <div class="warning-zone left" />
      <div class="warning-zone top" />
    </div>
  </div>
</template>

<style scoped>
.bpmn-canvas {
  position: relative;
  width: 100%;
  height: 100%;
  background: var(--surface-bg-color);
  overflow: hidden;
}

.bpmn-canvas__canvas {
  width: 100%;
  height: 100%;
}

/* 缩放控制 */
.bpmn-canvas__zoom-controls {
  position: absolute;
  bottom: 16px;
  right: 230px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  z-index: 100;
}

.bpmn-canvas__zoom-level {
  min-width: 50px;
  text-align: center;
  font-size: 13px;
  color: var(--text-2);
  font-weight: 500;
}

/* 小地图 */
.bpmn-canvas__mini-map {
  position: absolute;
  bottom: 16px;
  left: 16px;
  width: 200px;
  height: 150px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  overflow: hidden;
  z-index: 100;
}

.bpmn-canvas__mini-map-title {
  padding: 6px 10px;
  font-size: 12px;
  color: var(--text-3);
  background: var(--surface-bg-color);
  border-bottom: 1px solid var(--line-color);
}

.bpmn-canvas__mini-map-viewport {
  position: absolute;
  border: 2px solid rgb(var(--primary-color));
  background: rgba(24, 144, 255, 0.1);
  pointer-events: none;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}

/* 画布边界提示层 */
.canvas-boundary-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  z-index: 1;
}

/* 安全区域边框 */
.safe-zone-border {
  position: absolute;
  top: 50px;
  left: 50px;
  right: 50px;
  bottom: 50px;
  border: 2px dashed #52c41a;
  border-radius: 4px;
  background: transparent;
}

.safe-zone-border::before {
  content: '安全区域';
  position: absolute;
  top: -28px;
  left: 0;
  padding: 4px 10px;
  background: #52c41a;
  color: white;
  font-size: 11px;
  border-radius: 4px;
  white-space: nowrap;
}

/* 警告区域 */
.warning-zone {
  position: absolute;
  background: repeating-linear-gradient(
    45deg,
    rgba(255, 77, 79, 0.08),
    rgba(255, 77, 79, 0.08) 10px,
    rgba(255, 77, 79, 0.03) 10px,
    rgba(255, 77, 79, 0.03) 20px
  );
}

.warning-zone.left {
  top: 0;
  left: 0;
  width: 50px;
  height: 100%;
  border-right: 2px solid #ff4d4f;
}

.warning-zone.left::after {
  content: '危险区域';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%) rotate(-90deg);
  color: #ff4d4f;
  font-size: 11px;
  font-weight: bold;
  white-space: nowrap;
}

.warning-zone.top {
  top: 0;
  left: 50px;
  right: 50px;
  height: 50px;
  border-bottom: 2px solid #ff4d4f;
}

.warning-zone.top::after {
  content: '危险区域（元素放这里旧编辑器看不到）';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: #ff4d4f;
  font-size: 11px;
  font-weight: bold;
  white-space: nowrap;
}
</style>

<style>
/* 全局样式 - BPMN 相关 */
@import 'bpmn-js/dist/assets/diagram-js.css';
@import 'bpmn-js/dist/assets/bpmn-font/css/bpmn.css';
@import 'bpmn-js/dist/assets/bpmn-font/css/bpmn-codes.css';
@import 'bpmn-js/dist/assets/bpmn-font/css/bpmn-embedded.css';

/* 自定义 Palette 样式 */
.djs-palette {
  background: rgb(var(--container-bg-color)) !important;
  border: 1px solid var(--line-color) !important;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08) !important;
  border-radius: 8px !important;
}

.djs-palette .djs-palette-toggle {
  opacity: 0.6;
}

.djs-palette .djs-palette-toggle:hover {
  opacity: 1;
}

/* 自定义 ContextPad 样式 */
.djs-context-pad {
  background: rgb(var(--container-bg-color)) !important;
  border: 1px solid var(--line-color) !important;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12) !important;
  border-radius: 8px !important;
  padding: 4px !important;
}

.djs-context-pad .entry {
  border-radius: 4px;
  transition: background-color 0.2s;
}

.djs-context-pad .entry:hover {
  background: var(--surface-bg-color);
}

/* 确保连接线可见 */
.djs-connection {
  stroke: var(--text-1) !important;
  stroke-width: 2px !important;
  fill: none !important;
}

.djs-connection .djs-visual > path {
  stroke: var(--text-1) !important;
  stroke-width: 2px !important;
  fill: none !important;
}

/* 确保箭头标记可见 */
.djs-connection .djs-visual > path[marker-end],
.djs-connection .djs-visual > path[marker-start] {
  stroke: var(--text-1) !important;
}

/* SVG marker 定义 */
svg defs marker {
  overflow: visible !important;
}

svg defs marker path {
  fill: var(--text-1) !important;
  stroke: var(--text-1) !important;
}

/* 选中状态 */
.djs-connection.selected .djs-visual > path {
  stroke: rgb(var(--primary-color)) !important;
  stroke-width: 3px !important;
}

.djs-connection.selected .djs-visual > path[marker-end] path,
.djs-connection.selected .djs-visual > path[marker-start] path {
  fill: rgb(var(--primary-color)) !important;
  stroke: rgb(var(--primary-color)) !important;
}

/* 悬停状态 */
.djs-connection.hover .djs-visual > path {
  stroke: rgb(var(--primary-color)) !important;
  stroke-width: 3px !important;
}

/* 高亮显示 */
.djs-element.highlighted .djs-visual {
  fill: rgba(24, 144, 255, 0.1) !important;
  stroke: rgb(var(--primary-color)) !important;
}

/* 所有 SVG 元素可见 */
.djs-visual {
  pointer-events: all !important;
}

/* 标签样式 */
.djs-label {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif !important;
  font-size: 13px !important;
  fill: #262626 !important;
}

/* 任务节点样式 */
.bpmn-icon-user,
.bpmn-icon-servicetask {
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.1));
}

/* 网关样式 */
.bpmn-icon-gateway-xor,
.bpmn-icon-gateway-or,
.bpmn-icon-gateway-and {
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.1));
}

/* 事件样式 */
.bpmn-icon-start-event-none,
.bpmn-icon-end-event-none {
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.1));
}

/* 小地图样式覆盖 */
.bpmn-js-minimap {
  background: var(--hover-bg-color) !important;
}

.bpmn-js-minimap .minimap-svg {
  background: var(--hover-bg-color) !important;
}
</style>

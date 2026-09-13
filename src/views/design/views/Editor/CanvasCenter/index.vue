<script lang="ts" setup>
import { onMounted, onUnmounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { ElMessage } from 'element-plus';
import { debounce } from 'lodash-es';
import { useFabricStore, useMainStore, useTemplatesStore } from '@/views/design/store';
import { getTemplateData } from '@/views/design/api/template';
import { contextMenus } from '@/views/design/configs/contextMenu';
import useCanvas, { initEditor } from '@/views/design/views/Canvas/useCanvas';
import useCanvasHotkey from '@/views/design/hooks/useCanvasHotkey';
import BusinessContainerWrapper from '@/views/design/components/BusinessContainer/index.vue';
// 20260109-新增：导入用户模板API
// 20260317-新增：导入useCanvas用于获取canvas实例
import useCanvas from '@/views/design/views/Canvas/useCanvas';

const fabricStore = useFabricStore();
const mainStore = useMainStore();
const router = useRouter();
const templatesStore = useTemplatesStore();
const { wrapperRef, canvasRef, gridEnabled, gridSize, gridVisible, gridStyle, gridColor } = storeToRefs(fabricStore);
const { drawAreaFocus } = storeToRefs(mainStore);
const { keydownListener, keyupListener, pasteListener } = useCanvasHotkey();

// 画布网格对齐设置状态
let canvasInstance: any = null;

// 性能优化：只尝试一次+事件驱动替换反反复复轮询setTimeout
// 之前版本最多轮询10次，每次间隔100ms初始化延迟500ms最大耗时1.5s
// 优化后：只尝试一次，不成功则注册一次性事件，等待initEditor完成后触发除非超时
const initGridSettings = () => {
  const attempt = () => {
    const [canvas] = useCanvas();
    if (canvas && canvas.drawGrid) {
      canvasInstance = canvas;
      canvas.gridSize = fabricStore.gridSize;
      canvas.gridStyle = fabricStore.gridStyle;
      canvas.gridColor = fabricStore.gridColor;
      canvas.gridEnabled = fabricStore.gridEnabled;
      canvas.gridVisible = fabricStore.gridVisible;
      watchCanvasInstance();
    } else {
      // canvas 未就绪稍后注册一次性事件，initEditor 完成时会触发 __canvas_ready__ 事件
      window.addEventListener(
        '__canvas_ready__',
        () => {
          const [c2] = useCanvas();
          if (c2 && c2.drawGrid) {
            canvasInstance = c2;
            c2.gridSize = fabricStore.gridSize;
            c2.gridStyle = fabricStore.gridStyle;
            c2.gridColor = fabricStore.gridColor;
            c2.gridEnabled = fabricStore.gridEnabled;
            c2.gridVisible = fabricStore.gridVisible;
            watchCanvasInstance();
          }
        },
        { once: true }
      );
    }
  };
  setTimeout(attempt, 0);
};

// 监听 canvasRef 切换页面后不动态网格布局
const unwatchFns: Array<() => void> = [];
const watchCanvasInstance = () => {
  unwatchFns.forEach(fn => fn());
  unwatchFns.length = 0;
  const { canvasRef } = storeToRefs(fabricStore);
  const stop = watch(canvasRef, () => {
    if (!canvasInstance) return;
    canvasInstance.gridSize = fabricStore.gridSize;
    canvasInstance.gridStyle = fabricStore.gridStyle;
    canvasInstance.gridColor = fabricStore.gridColor;
    canvasInstance.gridEnabled = fabricStore.gridEnabled;
    canvasInstance.gridVisible = fabricStore.gridVisible;
    if (canvasInstance.drawGrid) canvasInstance.drawGrid();
  });
  unwatchFns.push(stop);
};

// 画布启用/禁用网格对齐
const handleGridEnabledChange = (value: boolean) => {
  fabricStore.setGridEnabled(value);
};

// 画布改变网格大小
const handleGridSizeChange = (value: number) => {
  fabricStore.setGridSize(value);
};

// 画布显示/隐藏网格线
const handleGridVisibleChange = (value: boolean) => {
  fabricStore.setGridVisible(value);
};

// 画布改变网格线样式
const handleGridStyleChange = (value: 'dashed' | 'solid') => {
  fabricStore.setGridStyle(value);
};

// 画布改变网格线颜色
const handleGridColorChange = (value: string) => {
  fabricStore.setGridColor(value);
};

// 画布网格设置变化动态保存板后统一处理：
const saveGridConfigToServer = debounce(() => {
  templatesStore.saveToServer();
}, 1000);

// 画布监听网格状态变化，动态绘制网格并保存板后？
watch(gridEnabled, value => {
  if (!canvasInstance) return;
  canvasInstance.gridEnabled = value;
  canvasInstance.saveGridConfig();
  saveGridConfigToServer();
});

watch(gridVisible, value => {
  if (!canvasInstance) return;
  canvasInstance.gridVisible = value;
  canvasInstance.saveGridConfig();
  canvasInstance.drawGrid();
  saveGridConfigToServer();
});

watch(gridSize, value => {
  if (!canvasInstance) return;
  canvasInstance.gridSize = value;
  if (canvasInstance.gridVisible) {
    canvasInstance.drawGrid();
  }
  canvasInstance.saveGridConfig();
  saveGridConfigToServer();
});

watch(gridStyle, value => {
  if (!canvasInstance) return;
  canvasInstance.gridStyle = value;
  if (canvasInstance.gridVisible) {
    canvasInstance.drawGrid();
  }
  canvasInstance.saveGridConfig();
  saveGridConfigToServer();
});

watch(gridColor, value => {
  if (!canvasInstance) return;
  canvasInstance.gridColor = value;
  if (canvasInstance.gridVisible) {
    canvasInstance.drawGrid();
  }
  canvasInstance.saveGridConfig();
  saveGridConfigToServer();
});

const addDrawAreaFocus = () => {
  if (!drawAreaFocus.value) mainStore.setDrawAreaFocus(true);
};

const remDrawAreaFocus = () => {
  if (drawAreaFocus.value) mainStore.setDrawAreaFocus(false);
};

// 性能优化：解包函数版改为异步导入，crypto-js + pako 不在首屏加载路径中
const getTemplateDetail = async (pk: number) => {
  const result = await getTemplateData(pk);
  if (result.data && result.data.code === 200 && result.data.data) {
    try {
      router.push(`${router.currentRoute.value.path}?template=${pk}`);
      // 之前担心crypto 模块crypto-js + pako 不再阻塞首屏覆层
      const { unzip } = await import('@/utils/crypto');
      const data = unzip(result.data.data.data);
      await templatesStore.changeTemplate(data);
    } catch (error) {
      ElMessage({
        type: 'error',
        message: '模板加载失败，请联系管理员修改bug。'
      });
    }
    return true;
  }
  ElMessage.error('模板数据不存在');
  return false;
};

onMounted(async () => {
  const query = router.currentRoute.value.query;

  // 画布初始化网格设置
  initGridSettings();

  // 使用此模板时：duplicate 会先加载工作区再添加一页，避免页面列表未显示模板过多>
  if (query.templateId && query.appendToWorkspace === '1') {
    const tid = query.templateId as string;
    try {
      const ok = await templatesStore.appendUserTemplateFromDuplicate(tid);
      if (ok) {
        await router.replace({ name: 'editor' });
        initEditor(undefined);
        document.addEventListener('keydown', keydownListener);
        document.addEventListener('keyup', keyupListener);
        window.addEventListener('blur', keyupListener);
        window.addEventListener('paste', pasteListener as any);
        mainStore.setEditorShellReady(true);
        return;
      }
      // 如果失败则回退为仅打开该模板场景（旧与旧行为一致）
      await router.replace({ name: 'editor', query: { templateId: tid } });
      const loaded = await loadUserTemplate(tid);
      if (loaded) {
        initEditor(undefined);
        document.addEventListener('keydown', keydownListener);
        document.addEventListener('keyup', keyupListener);
        window.addEventListener('blur', keyupListener);
        window.addEventListener('paste', pasteListener as any);
        mainStore.setEditorShellReady(true);
        return;
      }
    } catch (e) {
      console.error(e);
    }
    mainStore.setEditorShellReady(true);
  }

  // 支持通过模板ID访问独立编辑该模板而不加载工作区>
  if (query.templateId) {
    const loaded = await loadUserTemplate(query.templateId as string);
    if (loaded) {
      initEditor(undefined);
      document.addEventListener('keydown', keydownListener);
      document.addEventListener('keyup', keyupListener);
      window.addEventListener('blur', keyupListener);
      window.addEventListener('paste', pasteListener as any);
      mainStore.setEditorShellReady(true);
      return;
    }
    mainStore.setEditorShellReady(true);
  }

  // 优先处理用户模板复制key栨模板ID：
  if (query.userTemplate) {
    const loaded = await loadUserTemplate(query.userTemplate as string);
    if (loaded) {
      initEditor(undefined);
      document.addEventListener('keydown', keydownListener);
      document.addEventListener('keyup', keyupListener);
      window.addEventListener('blur', keyupListener);
      window.addEventListener('paste', pasteListener as any);
      mainStore.setEditorShellReady(true);
      return;
    }
    mainStore.setEditorShellReady(true);
  }

  initEditor(query.template);
  document.addEventListener('keydown', keydownListener);
  document.addEventListener('keyup', keyupListener);
  window.addEventListener('blur', keyupListener);
  window.addEventListener('paste', pasteListener as any);
});

onUnmounted(() => {
  document.removeEventListener('keydown', keydownListener);
  document.removeEventListener('keyup', keyupListener);
  window.removeEventListener('blur', keyupListener);
  window.removeEventListener('paste', pasteListener as any);
});
</script>

<template>
  <div
    ref="wrapperRef"
    v-design-contextmenu="contextMenus"
    v-click-outside="remDrawAreaFocus"
    class="canvas-center-wrapper"
    @mousedown="addDrawAreaFocus"
  >
    <canvas ref="canvasRef" class="background-grid"></canvas>
    <!-- 画布网格对齐工作栏 -->
    <div class="grid-toolbar">
      <div class="grid-toolbar-item">
        <ElSwitch v-model="gridEnabled" size="small" @change="handleGridEnabledChange" />
        <span class="grid-toolbar-label">对齐</span>
      </div>
      <div v-if="gridEnabled" class="grid-toolbar-item">
        <ElSwitch v-model="gridVisible" size="small" @change="handleGridVisibleChange" />
        <span class="grid-toolbar-label">网格</span>
      </div>
      <div v-if="gridEnabled && gridVisible" class="grid-toolbar-divider"></div>
      <div v-if="gridEnabled && gridVisible" class="grid-toolbar-item">
        <ElSelect v-model="gridStyle" size="small" style="width: 70px" @change="handleGridStyleChange">
          <ElOption label="虚线" value="dashed" />
          <ElOption label="实线" value="solid" />
        </ElSelect>
      </div>
      <div v-if="gridEnabled && gridVisible" class="grid-toolbar-item">
        <ElColorPicker v-model="gridColor" size="small" @change="handleGridColorChange" />
      </div>
      <div v-if="gridEnabled" class="grid-toolbar-item">
        <ElInputNumber
          v-model="gridSize"
          :min="5"
          :max="100"
          :step="5"
          size="small"
          style="width: 70px"
          @change="handleGridSizeChange"
        />
        <span class="grid-toolbar-unit">px</span>
      </div>
    </div>
    <!-- 业务容器工具栏和面板 -->
    <BusinessContainerWrapper />
  </div>
</template>

<style lang="scss" scoped>
.full-size {
  height: 100%;
  width: 100%;
}
.background-grid {
  --offsetX: 0px;
  --offsetY: 0px;
  --size: 8px;
  --color: #dedcdc;
  background-image:
    linear-gradient(45deg, var(--color) 25%, transparent 0, transparent 75%, var(--color) 0),
    linear-gradient(45deg, var(--color) 25%, transparent 0, transparent 75%, var(--color) 0);
  background-position:
    var(--offsetX) var(--offsetY),
    calc(var(--size) + var(--offsetX)) calc(var(--size) + var(--offsetY));
  background-size: calc(var(--size) * 2) calc(var(--size) * 2);
}

.canvas-center-wrapper {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  isolation: isolate;
}

.grid-toolbar {
  font-family: 'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', sans-serif;
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 100;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 6px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.grid-toolbar-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.grid-toolbar-label {
  font-size: 12px;
  color: #606266;
}

.grid-toolbar-unit {
  font-size: 11px;
  color: #909399;
  margin-left: 2px;
}

.grid-toolbar-divider {
  width: 1px;
  height: 20px;
  background: #e8e8e8;
}
</style>

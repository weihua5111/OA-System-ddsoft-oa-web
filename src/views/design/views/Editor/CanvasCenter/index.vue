<script lang="ts" setup>
import { defineAsyncComponent, onMounted, onUnmounted, watch } from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { ElMessage } from 'element-plus';
import { debounce } from 'lodash-es';
import { useFabricStore, useMainStore, useTemplatesStore } from '@/views/design/store';
import { getTemplateData } from '@/views/design/api/template';
import { contextMenus } from '@/views/design/configs/contextMenu';
import useCanvas, { ensureDesignCanvas, initEditor } from '@/views/design/views/Canvas/useCanvas';
import useCanvasHotkey from '@/views/design/hooks/useCanvasHotkey';
// 2026-09-16 chenweihua：BC 外壳异步挂载，避免首开 CanvasCenter 同步拉 Toolbar/Settings 大包
// 2026-09-17 chenweihua：不设 timeout，避免与画布大包首编叠在一起误报 30s 超时
const BusinessContainerWrapper = defineAsyncComponent({
  loader: () => import('@/views/design/components/BusinessContainer/index.vue'),
  delay: 0
});

const fabricStore = useFabricStore();
const mainStore = useMainStore();
const router = useRouter();
const templatesStore = useTemplatesStore();
const { wrapperRef, canvasRef, gridEnabled, gridSize, gridVisible, gridColor } = storeToRefs(fabricStore);
const { drawAreaFocus } = storeToRefs(mainStore);
const { keydownListener, keyupListener, pasteListener } = useCanvasHotkey();

// 画布网格对齐设置状态
let canvasInstance: any = null;
/** 2026-09-17 chenweihua：canvasRef 监听停句柄，卸载时释放 */
let stopCanvasRefWatch: (() => void) | null = null;

// 性能优化：只尝试一次 + 事件驱动，替代反复轮询 setTimeout
// 之前版本最多轮询 10 次、间隔 100ms、初始化延迟 500ms，最大约 1.5s
// 优化后：只尝试一次；失败则注册一次性事件，等 initEditor 完成触发
const initGridSettings = () => {
  const attempt = () => {
    const [canvas] = useCanvas();
    if (canvas && canvas.drawGrid) {
      canvasInstance = canvas;
      canvas.gridSize = fabricStore.gridSize;
      canvas.gridStyle = 'solid';
      canvas.gridColor = fabricStore.gridColor;
      canvas.gridEnabled = fabricStore.gridEnabled;
      canvas.gridVisible = fabricStore.gridVisible;
      watchCanvasInstance();
    } else {
      // canvas 未就绪：注册一次性事件，initEditor 完成时触发 __canvas_ready__
      window.addEventListener(
        '__canvas_ready__',
        () => {
          const [c2] = useCanvas();
          if (c2 && c2.drawGrid) {
            canvasInstance = c2;
            c2.gridSize = fabricStore.gridSize;
            c2.gridStyle = 'solid';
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

// 监听 canvasRef：切页后同步网格配置
const unwatchFns: Array<() => void> = [];
const watchCanvasInstance = () => {
  unwatchFns.forEach(fn => fn());
  unwatchFns.length = 0;
  const { canvasRef: canvasRefWatch } = storeToRefs(fabricStore);
  const stop = watch(canvasRefWatch, () => {
    if (!canvasInstance) return;
    canvasInstance.gridSize = fabricStore.gridSize;
    canvasInstance.gridStyle = 'solid';
    canvasInstance.gridColor = fabricStore.gridColor;
    canvasInstance.gridEnabled = fabricStore.gridEnabled;
    canvasInstance.gridVisible = fabricStore.gridVisible;
    if (canvasInstance.drawGrid) canvasInstance.drawGrid();
  });
  unwatchFns.push(stop);
};

// 启用 / 关闭网格对齐
const handleGridEnabledChange = (value: boolean) => {
  fabricStore.setGridEnabled(value);
};

// 修改网格大小
const handleGridSizeChange = (value: number) => {
  fabricStore.setGridSize(value);
};

// 显示 / 隐藏网格线
const handleGridVisibleChange = (value: boolean) => {
  fabricStore.setGridVisible(value);
};

// 修改网格线颜色
const handleGridColorChange = (value: string) => {
  fabricStore.setGridColor(value);
};

// 网格设置变更防抖写库
const saveGridConfigToServer = debounce(() => {
  templatesStore.saveToServer();
}, 1000);

// 监听网格状态，同步画布并保存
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

/**
 * 2026-09-17 chenweihua：按用户模板 ID 独立打开编辑（原先调用未定义会直接抛错）。
 */
const loadUserTemplate = async (userTemplateId: string): Promise<boolean> => {
  if (!userTemplateId) return false;
  try {
    const { getUserTemplateDetail } = await import('@/views/design/api/userTemplate');
    const { isBizSuccess, bizErrorMessage } = await import('@/views/design/utils/apiResponse');
    const response = await getUserTemplateDetail(userTemplateId);
    if (!isBizSuccess(response) || !response.data) {
      ElMessage.error(bizErrorMessage(response, '获取用户模板失败'));
      return false;
    }
    const fullTemplate = response.data as any;
    const raw = fullTemplate.data ? JSON.parse(fullTemplate.data) : null;
    if (!raw) {
      ElMessage.error('模板数据为空');
      return false;
    }
    templatesStore.editingUserTemplateId = userTemplateId;
    templatesStore.editingUserTemplateSnapshot = {
      category: fullTemplate.category,
      isPublic: fullTemplate.isPublic != null ? String(fullTemplate.isPublic) : '0',
      preview: fullTemplate.preview || '',
      description: fullTemplate.description || '',
      extraJson: fullTemplate.extraJson ?? fullTemplate.extra_json ?? null
    };
    const ok = await templatesStore.changeTemplate(raw, {
      fromUserTemplate: true,
      skipWorkspaceSave: true
    });
    return Boolean(ok);
  } catch (e) {
    console.error('[CanvasCenter] loadUserTemplate 失败', e);
    ElMessage.error('用户模板加载失败');
    return false;
  }
};

// 模板详情：crypto-js + pako 异步导入，不堵首屏
const getTemplateDetail = async (pk: number) => {
  const result = await getTemplateData(pk);
  if (result.data && result.data.code === 200 && result.data.data) {
    try {
      router.push(`${router.currentRoute.value.path}?template=${pk}`);
      // 20261113-chenweihua：原误引 @/utils/crypto（接口加密 AES 模块，无 unzip 导出，
      // 模板加载必失败）；zip/unzip 在 design 自己的 utils/crypto（pako 实现）
      const { unzip } = await import('../../../utils/crypto');
      const data = unzip(result.data.data.data);
      await templatesStore.changeTemplate(data);
    } catch (_error) {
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

  // 初始化网格设置
  initGridSettings();

  // 2026-09-17 chenweihua：DOM canvas 一出现就强制创建 Fabric，不允许「壳在画布不在」
  stopCanvasRefWatch?.();
  stopCanvasRefWatch = watch(
    canvasRef,
    el => {
      if (!el) return;
      void ensureDesignCanvas(8000).catch(err => {
        console.error('[CanvasCenter] canvasRef 就绪后仍无法创建画布', err);
        ElMessage.error('画布必须存在，创建失败请刷新页面');
        mainStore.setFabricCanvasReady(false);
      });
    },
    { immediate: true }
  );

  const bootEditor = async (templateId?: number) => {
    try {
      // 2026-09-17 chenweihua：必须 await；画布不存在则抛错，不得 setEditorShellReady
      await initEditor(templateId);
    } catch (e) {
      console.error('[CanvasCenter] initEditor 失败', e);
      ElMessage.error('画布必须存在，初始化失败请刷新页面');
      mainStore.setFabricCanvasReady(false);
      throw e;
    }
  };

  // 使用此模板且 appendToWorkspace：duplicate 先加载工作区再加一页
  if (query.templateId && query.appendToWorkspace === '1') {
    const tid = query.templateId as string;
    try {
      const ok = await templatesStore.appendUserTemplateFromDuplicate(tid);
      if (ok) {
        await router.replace({ name: 'editor' });
        await bootEditor(undefined);
        document.addEventListener('keydown', keydownListener);
        document.addEventListener('keyup', keyupListener);
        window.addEventListener('blur', keyupListener);
        window.addEventListener('paste', pasteListener as any);
        mainStore.setEditorShellReady(true);
        return;
      }
      // 失败则回退为仅打开该模板
      await router.replace({ name: 'editor', query: { templateId: tid } });
      const loaded = await loadUserTemplate(tid);
      if (loaded) {
        await bootEditor(undefined);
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

  // 通过模板 ID 独立编辑该模板，不加载工作区
  if (query.templateId) {
    const loaded = await loadUserTemplate(query.templateId as string);
    if (loaded) {
      try {
        await bootEditor(undefined);
        document.addEventListener('keydown', keydownListener);
        document.addEventListener('keyup', keyupListener);
        window.addEventListener('blur', keyupListener);
        window.addEventListener('paste', pasteListener as any);
        mainStore.setEditorShellReady(true);
      } catch {
        /* bootEditor 已提示 */
      }
      return;
    }
    mainStore.setEditorShellReady(true);
  }

  // 优先处理用户模板复制 key
  if (query.userTemplate) {
    const loaded = await loadUserTemplate(query.userTemplate as string);
    if (loaded) {
      try {
        await bootEditor(undefined);
        document.addEventListener('keydown', keydownListener);
        document.addEventListener('keyup', keyupListener);
        window.addEventListener('blur', keyupListener);
        window.addEventListener('paste', pasteListener as any);
        mainStore.setEditorShellReady(true);
      } catch {
        /* bootEditor 已提示 */
      }
      return;
    }
    mainStore.setEditorShellReady(true);
  }

  try {
    await bootEditor(query.template as number | undefined);
    document.addEventListener('keydown', keydownListener);
    document.addEventListener('keyup', keyupListener);
    window.addEventListener('blur', keyupListener);
    window.addEventListener('paste', pasteListener as any);
  } catch {
    /* bootEditor 已提示；保持 fabricCanvasReady=false，壳不亮屏 */
  }
});

onUnmounted(() => {
  stopCanvasRefWatch?.();
  stopCanvasRefWatch = null;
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
    <canvas ref="canvasRef"></canvas>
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

.canvas-center-wrapper {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  isolation: isolate;
  /* 2026-09-17 chenweihua：编辑区底纹放到 wrapper；画布须透明才能透出下层 BC Overlay */
  --offsetX: 0px;
  --offsetY: 0px;
  --size: 8px;
  --color: #e2e2e2;
  background-color: #f0f0f0;
  background-image:
    linear-gradient(45deg, var(--color) 25%, transparent 0, transparent 75%, var(--color) 0),
    linear-gradient(45deg, var(--color) 25%, transparent 0, transparent 75%, var(--color) 0);
  background-position:
    var(--offsetX) var(--offsetY),
    calc(var(--size) + var(--offsetX)) calc(var(--size) + var(--offsetY));
  background-size: calc(var(--size) * 2) calc(var(--size) * 2);

  // 2026-09-17 chenweihua：Fabric 画布压在 BC Overlay 之上，栈序与矩形一致
  :deep(.canvas-container) {
    position: absolute !important;
    z-index: 2;
    background: transparent !important;
  }
  :deep(.lower-canvas),
  :deep(.upper-canvas) {
    background: transparent !important;
  }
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
  /* 20260914-chenweihua-Figma 风格：悬浮工具栏更亮、圆角 8px、细边框，投影更轻。
     Apple 扁平化叠加：实白表面 + 12px 大圆角 + hairline 描边 + 单一柔和投影 */
  background: #ffffff;
  border: 1px solid var(--apple-hairline);
  border-radius: 12px;
  box-shadow: var(--apple-shadow-card);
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
  /* 20260914-chenweihua-Apple 扁平化：分隔线 hairline 化 */
  background: var(--apple-hairline);
}
</style>

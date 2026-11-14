<script setup lang="ts">
/**
 * 挂在 App 根节点：
 * 1) 全站唯一预览弹窗
 * 2) 自动拦截「点文件」→ 统一预览（业务页无需再对接）
 */
import { onMounted, onUnmounted } from 'vue';
import CascadeFilePreviewModal from './CascadeFilePreviewModal.vue';
import { installFilePreviewAutoOpen, uninstallFilePreviewAutoOpen } from './file-preview-auto';
import { markFilePreviewHostMounted } from './host-bootstrap';
import { closeFilePreview, downloadCurrentPreviewFile, useFilePreviewState } from './open-file-preview';
import { prefetchFilePreviewEngines } from './prefetch-engines';

defineOptions({ name: 'FilePreviewHost' });

const state = useFilePreviewState();

function onUpdateShow(show: boolean) {
  if (!show) closeFilePreview();
  else state.show = true;
}

/**
 * 20261114-chenweihua：脑图编辑保存。
 *
 * <p>编辑器只负责产出数据，落盘方式由打开它的业务注入（state.onSaveMindMap）；
 * 没注入时保持安静 —— 编辑器自身的「导出 SVG」仍可用，不会让用户误以为存上了。</p>
 *
 * <p>函数名刻意与事件名（save-mindmap → onSaveMindmap）区分开：二者大小写只差一个字母，
 * 模板里写成同名时限会被编译成 _ctx.xxx，一旦热更新残留旧 render，就会报
 * "Property onSaveMindMap was accessed during render but is not defined"。</p>
 */
async function handleSaveMindMap(data: any) {
  if (!state.onSaveMindMap) {
    window.$message?.warning('当前场景未配置保存目标，可用「导出 SVG」保存到本地');
    return;
  }
  try {
    await state.onSaveMindMap(data);
  } catch (err: any) {
    window.$message?.error(err?.message || '脑图保存失败');
  }
}

/**
 * 20261114-chenweihua：脑图「另存为」。
 *
 * <p>与保存分开是因为落盘目标不同：保存覆盖原 fileId，另存为要新建一个文件。
 * 业务没注入时明确告知，而不是静默什么都不做。</p>
 */
async function handleSaveMindMapAs(blob: Blob) {
  if (!state.onSaveMindMapAs) {
    window.$message?.warning('当前场景不支持另存为，可用工具栏「导出」下载到本地');
    return;
  }
  try {
    await state.onSaveMindMapAs(blob);
  } catch (err: any) {
    window.$message?.error(err?.message || '脑图另存失败');
  }
}

onMounted(() => {
  // 自动拦截始终安装：这是「点文件即预览」的入口，代价只有事件监听，与预热无关
  installFilePreviewAutoOpen();
  // 20261012-chenweihua：宿主改为按需加载后，必须回报挂载完成 ——
  // 紧急通道（点击文件）会 await 这个信号，否则 openFilePreview 改了 state
  // 却没有任何组件渲染它，表现为「点了没反应」。
  markFilePreviewHostMounted();
  // 20261012-chenweihua：kk 状态同步 + 引擎预热不再无条件跑。
  // 原实现挂载即问后台 kk 状态并紧接着预热 3.9MB 预览引擎，和设计器、工作台等
  // 页面抢首屏带宽 —— 而绝大多数页面根本没有文件可预览。
  // 是否预热由 prefetchFilePreviewEngines 按路由白名单 + 12s 空闲窗决定
  // （含省流模式判断），这里不再额外触发一次后台请求。
  prefetchFilePreviewEngines();
});

onUnmounted(() => {
  uninstallFilePreviewAutoOpen();
});
</script>

<template>
  <CascadeFilePreviewModal
    :show="state.show"
    :file-name="state.fileName"
    :file-href="state.fileHref"
    :viewer-url="state.viewerUrl"
    :file-id="state.fileId"
    :mode="state.mode"
    :skip-online="state.skipOnline"
    :skip-reason="state.skipReason"
    :engine-hint="state.engineHint"
    @update:show="onUpdateShow"
    @download="downloadCurrentPreviewFile"
    @save-mindmap="handleSaveMindMap"
    @save-mindmap-as="handleSaveMindMapAs"
  />
</template>

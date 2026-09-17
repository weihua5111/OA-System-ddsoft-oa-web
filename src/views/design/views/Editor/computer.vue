<!--
 * @Author: June 1601745371@qq.com
 * @Date: 2024-04-12 11:31:10
 * @LastEditors: June 1601745371@qq.com
 * @LastEditTime: 2024-04-18 17:20:58
 * @FilePath: \yft-design\src\views\Editor\index.vue
 * @Description: 这是默认设置,请设置`customMade`, 打开koroFileHeader查看配置 进行设置: https://github.com/OBKoro1/koro1FileHeader/wiki/%E9%85%8D%E7%BD%AE
-->
<script lang="ts" setup>
import { computed, defineAsyncComponent, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import PageVersionAutoSave from '@/views/design/components/PageVersion/PageVersionAutoSave.vue';
import PageVersionDialog from '@/views/design/components/PageVersion/PageVersionDialog.vue';
import { usePageVersionStore } from '@/views/design/store/modules/pageVersion';
import { useMainStore } from '@/views/design/store';
import EditorPageSkeleton from './EditorPageSkeleton.vue';

// 20260810-陈伟华-性能优化：Computer 内 Canvas* 改为 defineAsyncComponent，减小首包。
// 2026-09-16 chenweihua：左右栏同挂、壳未就绪时预拉 chunk；亮屏时左右一起出现，避免右栏后弹卡顿
// 2026-09-17 chenweihua：关键四栏取消 30s 超时——首编/HMR 后 chunk 重，超时只会白屏报错；已有骨架+onMounted 预拉
const loadCanvasLeft = () => import('./CanvasLeft/index.vue');
const loadCanvasRight = () => import('./CanvasRight/index.vue');
const loadCanvasHeader = () => import('./CanvasHeader/index.vue');
const loadCanvasCenter = () => import('./CanvasCenter/index.vue');

const loadWithRetry =
  (loader: () => Promise<any>, retries = 1) =>
  async () => {
    let lastErr: unknown;
    for (let i = 0; i <= retries; i++) {
      try {
        return await loader();
      } catch (e) {
        lastErr = e;
        console.warn(`[Editor] 异步面板加载失败，重试 ${i + 1}/${retries}`, e);
      }
    }
    throw lastErr;
  };

const CanvasLeft = defineAsyncComponent({
  loader: loadWithRetry(loadCanvasLeft),
  delay: 0
});
const CanvasHeader = defineAsyncComponent({
  loader: loadWithRetry(loadCanvasHeader),
  delay: 0
});
const CanvasCenter = defineAsyncComponent({
  loader: loadWithRetry(loadCanvasCenter),
  delay: 0
});
const CanvasRight = defineAsyncComponent({
  loader: loadWithRetry(loadCanvasRight),
  delay: 0
});
const CanvasFooter = defineAsyncComponent({
  loader: () => import('./CanvasFooter/index.vue'),
  delay: 200,
  timeout: 60000
});
const CanvasICP = defineAsyncComponent({
  loader: () => import('./CanvasICP/index.vue'),
  delay: 200,
  timeout: 60000
});
const CanvasAffix = defineAsyncComponent({
  loader: () => import('./CanvasAffix/index.vue'),
  delay: 200,
  timeout: 60000
});
const CanvasDom = defineAsyncComponent({
  loader: () => import('./CanvasDom/index.vue'),
  delay: 200,
  timeout: 60000
});

const { versionDialogVisible: pvVersionVisible } = storeToRefs(usePageVersionStore());
const mainStore = useMainStore();
const { editorShellReady, fabricCanvasReady } = storeToRefs(mainStore);

/** 2026-09-16 chenweihua：左右/顶栏/中心 chunk 全部到位才允许撤骨架，避免亮屏后面板再弹 */
/** 2026-09-17 chenweihua：再加 fabricCanvasReady，禁止「画布未初始化」仍可点工具栏 */
const shellPanelsReady = ref(false);
const shellVisible = computed(() => editorShellReady.value && shellPanelsReady.value && fabricCanvasReady.value);

onMounted(async () => {
  try {
    await Promise.all([loadCanvasLeft(), loadCanvasRight(), loadCanvasHeader(), loadCanvasCenter()]);
  } finally {
    shellPanelsReady.value = true;
  }
});
</script>

<template>
  <div class="editor-computer-root relative h-full min-h-0 overflow-hidden">
    <!-- 20260327-陈伟华-主页骨架屏：数据与左右栏 chunk 都齐才撤 -->
    <EditorPageSkeleton v-if="!shellVisible" />
    <div class="layout-content flex" :class="{ 'editor-shell-dim': !shellVisible }">
      <!-- 2026-09-16 chenweihua：左右栏始终挂载（dim 下预热），亮屏同步可见，不再右栏 v-if 后弹 -->
      <CanvasLeft />
      <div class="layout-content-center">
        <CanvasHeader class="center-header relative h-[39px] flex select-none justify-between py-[10px] text-[14px]" />
        <CanvasCenter
          v-drop-image="{ url: 'UploadUrl', highlightStyle: { backgroundColor: 'lightblue' } }"
          class="center-body"
        />
        <!-- 次要浮层仍等壳可见后再挂 -->
        <template v-if="shellVisible">
          <CanvasAffix class="center-affix" />
          <CanvasICP />
        </template>
      </div>
      <CanvasRight class="layout-content-right h-full min-h-0 flex flex-col shrink-0 bg-[#fff]" />
      <CanvasDom v-if="shellVisible" class="absolute -left-[300px] -z-[200]" />
    </div>
    <!-- 20260321-陈伟华-编辑器内页面版本自动保存（无UI）-->
    <PageVersionAutoSave />
    <!-- 20260321-陈伟华-版本窗口置至页头触发，挂在此处确保收右边栏时仍可打开 -->
    <PageVersionDialog v-if="shellVisible" v-model="pvVersionVisible" />
  </div>
</template>

<style lang="scss" scoped>
/* 20260914-chenweihua-编辑器内 Figma 风格主题：仅作用域本编辑器，不影响其他页面 */
.editor-computer-root {
  min-height: 100%;

  --el-color-primary: #0d99ff;
  --el-color-primary-light-3: #4db3ff;
  --el-color-primary-light-5: #80c7ff;
  --el-color-primary-light-7: #b3daff;
  --el-color-primary-light-8: #cce5ff;
  --el-color-primary-light-9: #e5f3ff;
  --el-color-primary-dark-2: #0a7acc;
  --el-border-radius-base: 8px;
  --el-border-color: #e2e2e2;
  --el-fill-color-light: #f5f5f5;
  /* 20260914-chenweihua-叠加 Apple 扁平化：灰/线/影 token 供子级复用
     （CSS 变量随 DOM 继承，避免各文件重复写死，职责单一） */
  --apple-fill-hover: rgba(0, 0, 0, 0.05); /* 行/图标 hover 统一填充 */
  --apple-hairline: rgba(0, 0, 0, 0.08); /* hairline 细分割 */
  --apple-shadow-card: 0 2px 8px rgba(0, 0, 0, 0.08); /* 浮层柔和投影 */
  --apple-shadow-raise: 0 4px 12px rgba(0, 0, 0, 0.1); /* hover 抬升投影 */

  /* 20260914-chenweihua-Apple 扁平化排版：系统字体平滑，标题类视觉更干净 */
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
.layout-content.editor-shell-dim {
  opacity: 0;
  pointer-events: none;
  user-select: none;
}
.layout-content {
  height: calc(100% - 40px);
  min-height: 0;
}
.layout-content-center {
  flex: 1;
  min-width: 0;
  min-height: 0;

  /* 20260914-chenweihua-顶栏扁平化：纯白表面 + hairline 底边，
     对应 Apple 扁平化工具栏层次（白面浮于浅灰台面之上） */
  .center-header {
    background: #ffffff;
    border-bottom: 1px solid var(--apple-hairline);
  }
  .center-body {
    height: 100%;
    // margin: 100px;
  }
  .center-footer {
    border-top: 1px solid $borderColor;
    background-color: $lightGray;
  }
}
</style>

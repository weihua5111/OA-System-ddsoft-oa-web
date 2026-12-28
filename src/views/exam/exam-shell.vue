<script setup lang="ts">
// 20261115-chenweihua：考试管理演示外壳（决策 E1 临时演示层）。父路由常驻布局，子页经嵌套 RouterView 渲染。
// 依赖：vue-router、app store、demo/store、demo/mode、demo/source、ExSidebar/ExTopbar、主项目 ThemeDrawer。
// 被依赖：routes/index.ts 里 /exam 父路由（view.examShell）。
// 约束：UI 配色完全继承主项目主题（--ex-* 别名映射 :root 令牌，明暗联动）；
//   演示开关读写同切、不静默回退；tick 每 30s 推导考试状态并自动交卷；后端落地后整层移除。
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { type GlobalThemeOverrides, NConfigProvider } from 'naive-ui';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import type { ExamRole } from '@/types/api/exam';
import { currentRole, dismissToast, pushToast, setRole, tick, toasts } from './demo/store';
import { demoMode, setDemoMode } from './demo/mode';
import { ensureExamData, reloadExamData } from './demo/source';
import ExSidebar from './components/ExSidebar.vue';
import ExTopbar from './components/ExTopbar.vue';

const ThemeDrawer = defineAsyncComponent(() => import('@/layouts/modules/theme-drawer/index.vue'));

// 控件高度统一 30px（与伙伴模块同一手法：abstract provider 覆盖 common 令牌，不逐页传 size）
const exThemeOverrides: GlobalThemeOverrides = {
  common: {
    heightSmall: '30px',
    heightMedium: '30px'
  }
};

const route = useRoute();

/** 20261228-chenweihua：与侧栏/顶栏共享收起状态；收起后主内容左右不留白 */
const sideCollapsed = useSidebarCollapsed('exam');

const pageTitle = computed(() => (route.meta.title as string) || '考试管理');

const contentEl = ref<HTMLElement | null>(null);
watch(
  () => route.path,
  () => {
    nextTick(() => {
      if (contentEl.value) contentEl.value.scrollTop = 0;
    });
  }
);

let timer: number | null = null;
onMounted(() => {
  tick();
  timer = window.setInterval(tick, 30_000);
});
onBeforeUnmount(() => {
  if (timer !== null) window.clearInterval(timer);
});

function onToggleDemo(on: boolean): void {
  setDemoMode(on);
  reloadExamData();
}
function onChangeRole(role: ExamRole): void {
  setRole(role);
  pushToast('info', '已切换视角，菜单与操作按角色收敛');
}

// 数据初始化放 setup 同步执行：外壳是父组件，子页 mounted 先于外壳 mounted，
// 演示态分支无 await，保证子页 setup/mounted 时数据已播种（与伙伴模块同口径）。
ensureExamData();
</script>

<template>
  <div class="ex-app page-root" :class="{ 'ex-app--side-collapsed': sideCollapsed }">
    <ExSidebar />
    <div class="ex-main">
      <ExTopbar
        :title="pageTitle"
        :demo-mode="demoMode"
        :role="currentRole"
        @toggle-demo="onToggleDemo"
        @change-role="onChangeRole"
      />
      <main ref="contentEl" class="ex-content">
        <NConfigProvider abstract :theme-overrides="exThemeOverrides">
          <RouterView v-slot="{ Component, route: leafRoute }">
            <component :is="Component" :key="leafRoute.path" />
          </RouterView>
        </NConfigProvider>
      </main>
    </div>

    <TransitionGroup name="ex-toast" tag="div" class="toast-wrap">
      <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">
        <span class="toast-ico" />
        <span class="toast-text">{{ t.text }}</span>
        <button
          v-if="t.undo"
          class="toast-undo"
          @click="
            t.undo();
            dismissToast(t.id);
          "
        >
          撤销
        </button>
        <button class="toast-close" @click="dismissToast(t.id)">×</button>
      </div>
    </TransitionGroup>

    <ThemeDrawer />
  </div>
</template>

<style>
/* 演示层全局滚动条（继承主题文字色，后端落地后移除） */
.ex-app,
.ex-app * {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--base-text-color) / 0.25) transparent;
}
.ex-app ::-webkit-scrollbar {
  width: 9px;
  height: 9px;
}
.ex-app ::-webkit-scrollbar-track {
  background: transparent;
}
.ex-app ::-webkit-scrollbar-thumb {
  background: rgb(var(--base-text-color) / 0.22);
  border-radius: 8px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.ex-app ::-webkit-scrollbar-thumb:hover {
  background: rgb(var(--base-text-color) / 0.35);
  background-clip: content-box;
}
</style>

<style scoped>
/* 主项目主题变量别名：全部映射 :root 主题令牌，随主题色/明暗联动 */
.ex-app {
  --ex-primary: rgb(var(--primary-color));
  --ex-primary-soft: rgb(var(--primary-color) / 0.12);
  --ex-primary-softer: rgb(var(--primary-color) / 0.07);
  --ex-surface: rgb(var(--container-bg-color));
  --ex-layout: rgb(var(--layout-bg-color));
  --ex-text: rgb(var(--base-text-color));
  --ex-text-2: rgb(var(--base-text-color) / 0.72);
  --ex-muted: rgb(var(--base-text-color) / 0.55);
  --ex-faint: rgb(var(--base-text-color) / 0.38);
  --ex-border: rgb(var(--base-text-color) / 0.12);
  --ex-border-soft: rgb(var(--base-text-color) / 0.08);
  --ex-fill: rgb(var(--base-text-color) / 0.045);
  --ex-radius: 6px;
  --ex-radius-sm: 4px;
  --ex-success: rgb(var(--success-color));
  --ex-warning: rgb(var(--warning-color));
  --ex-error: rgb(var(--error-color));
  --ex-info: rgb(var(--info-color));

  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: stretch;
  height: 100%;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  box-sizing: border-box;
  padding: 12px;
  color: var(--ex-text);
  background: var(--ex-layout);
  font-family: inherit;
}
.ex-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.ex-content {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  padding-right: 0;
}

/* 表格统一卡片化（一处生效，覆盖全部考试页） */
:deep(.ex-body .n-data-table) {
  background: var(--ex-surface);
  border: 1px solid var(--ex-border);
  border-radius: var(--ex-radius);
  overflow: hidden;
}
:deep(.ex-body .n-data-table .n-data-table__pagination) {
  padding: 12px 16px;
  border-top: 1px solid var(--ex-border-soft);
}

.toast-wrap {
  position: fixed;
  right: 24px;
  bottom: 24px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  z-index: 3000;
}
.toast {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--ex-surface);
  border-radius: var(--ex-radius);
  padding: 12px 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  border: 1px solid var(--ex-border-soft);
  border-left: 3px solid var(--ex-primary);
  min-width: 260px;
  max-width: 380px;
}
.toast.success {
  border-left-color: var(--ex-success);
}
.toast.warning {
  border-left-color: var(--ex-warning);
}
.toast.error {
  border-left-color: var(--ex-error);
}
.toast.info {
  border-left-color: var(--ex-info);
}
.toast-ico {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
}
.toast.success .toast-ico {
  color: var(--ex-success);
}
.toast.warning .toast-ico {
  color: var(--ex-warning);
}
.toast.error .toast-ico {
  color: var(--ex-error);
}
.toast.info .toast-ico {
  color: var(--ex-info);
}
.toast-text {
  flex: 1;
  font-size: 13px;
  color: var(--ex-text);
}
.toast-undo {
  background: var(--ex-primary);
  color: #fff;
  border: 0;
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.toast-close {
  background: transparent;
  border: 0;
  color: var(--ex-faint);
  font-size: 18px;
  cursor: pointer;
  line-height: 1;
}
.ex-toast-enter-active,
.ex-toast-leave-active {
  transition: all 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.ex-toast-enter-from {
  opacity: 0;
  transform: translateX(40px);
}
.ex-toast-leave-to {
  opacity: 0;
  transform: translateX(40px) scale(0.95);
}

/* 20261228-chenweihua：侧栏收起后主内容左右贴边、无左右留白；展开态保持原样（左侧有留白、右侧无留白） */
/* 20261228-chenweihua：侧栏收起后保留外壳默认四周边距，使左右间距与上下间距一致；仅内容区去掉额外左右内边距 */
.ex-app--side-collapsed .ex-content {
  margin-left: 0;
  margin-right: 0;
  padding-left: 0;
  padding-right: 0;
}
</style>

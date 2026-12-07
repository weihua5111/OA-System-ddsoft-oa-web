<script setup lang="ts">
/**
 * IM 悬浮球全局宿主
 *
 * 20261113-chenweihua：
 *   悬浮球原先写在 BaseLayout 内部，只有走「完整框架布局」的页面才有；
 *   项目里大量 layout.blank 页面（登录、/svc/*、/wecom/training、日历、门户、
 *   匿名分享、设计器等）不挂载 BaseLayout，于是这些页面既没有悬浮球、也没有角标数据，
 *   表现为「有的页面显示、有的不显示」。
 *   现把悬浮球 + 消息面板浮层 + IM 轻量引导整体提到根组件 App.vue（挂在 RouterView 之外），
 *   与布局无关，因此 base / blank 两套布局下的所有页面都会显示，真正做到全局。
 *
 * 判据补充 isLogin：悬浮球是 IM 入口，未登录（登录页 / 错误页 / 匿名分享页）不该出现，
 * 故仅在登录态下渲染，并只在登录态下启动 IM 引导与读取开关。
 */
import { computed, defineAsyncComponent, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useAppStore } from '@/store/modules/app';
import { useAuthStore } from '@/store/modules/auth';
import { bootstrapImRuntime } from '../composables/useImBootstrap';
// 悬浮球显隐开关（后端 user-config：IM 设置 → 启动悬浮IM），与设置页共享同一个模块级 ref
import { loadImFloatSetting, useImFloatSetting } from '../composables/useImFloatSetting';

// 悬浮球本身与点开后弹出的全屏消息面板，均异步懒加载，不进首屏关键路径
const ImFloatButton = defineAsyncComponent(() => import('./ImFloatButton.vue'));
const ImFloatChatModal = defineAsyncComponent(() => import('./ImFloatChatModal.vue'));

const route = useRoute();
const appStore = useAppStore();
const authStore = useAuthStore();

/** 「启动悬浮IM」开关（模块级单例，设置页保存即生效） */
const { enabled: imFloatEnabled } = useImFloatSetting();

/** 点悬浮球打开的全屏消息面板显隐 */
const imModalVisible = ref(false);

/**
 * 消息面板是否已挂载过（首次点击才置 true）。
 * 挂载与「下载 chunk」是两件事：chunk 由全局「真闲」预加载调度器（@/utils/idle-preload）
 * 与悬浮球 hover 预热提前拉好，组件实例只在真点过悬浮球后才创建，避免没点过就整套跑起来。
 */
const imModalMounted = ref(false);

/** 点悬浮球 → 就地弹出全屏消息面板（不跳路由，故无 URL 进度条、无切页白屏） */
function openImModal() {
  imModalMounted.value = true;
  imModalVisible.value = true;
}

/* ────────── 面板 chunk 预热（消除「点了好久才弹出」） ────────── */

/**
 * 面板异步 chunk 总量不小（ImFloatChatModal + wecom-chat + 会话列表 + 消息区 + 输入框
 * 及各类弹窗，静态依赖图约数百 KB）。只在首次点击时才去下载、解析、编译，这段耗时
 * 全压在点击到弹框出现之间，网络稍差就是肉眼可见的「卡好久」。
 *
 * 预热思路：提前把同一个模块 import 一次，让它进入 ES Module 缓存 ——
 * defineAsyncComponent 内部用的也是 import()，命中缓存后 loader 立即 resolve，
 * 点击时几乎只剩渲染耗时。
 */

/** 是否已发起过预热（失败会复位，允许悬停/再次点击重试） */
let prefetched = false;

/** 加载面板 chunk；失败仅复位标记，不抛错、不影响任何现有功能 */
function prefetchImModal() {
  if (prefetched) return;
  prefetched = true;
  import('./ImFloatChatModal.vue').catch(() => {
    prefetched = false;
  });
}

/**
 * 悬浮球显隐判据（按「登录态 + 开关 + 移动端 + 路径」算，与挂在哪个布局无关）：
 * - 未登录不显示（登录页 / 错误页 / 匿名分享页）；
 * - 「启动悬浮IM」关掉则任何页面都不显示；
 * - 移动端不显示；
 * - 仅 /wecom 与 /wecom/chat 隐藏：前者是企业微信 IM 主页外壳，后者是独立聊天整页，
 *   悬浮球点开的全屏面板内嵌的就是同款聊天组件，在这两页不重复叠加第二个入口。
 *
 * 20261113-chenweihua：修正上一版误伤 —— 旧判据用 !path.startsWith('/wecom/') 把
 * /wecom/workbench（OA 工作台，默认首页）、/wecom/apps、/wecom/services、/wecom/training、
 * /wecom/hall/* 等一并排除，导致这些常规业务页也不显示悬浮球。它们只是共用 /wecom 前缀，
 * 并非 IM 页面，应正常显示。故这里只精确排除 /wecom 与 /wecom/chat 两条 IM 页面路径。
 */
const showImFloatButton = computed(() => {
  if (!authStore.isLogin) return false;
  if (!imFloatEnabled.value) return false;
  if (appStore.isMobile) return false;
  const path = route.path || '';
  return path !== '/wecom' && path !== '/wecom/chat';
});

/**
 * 空闲预挂载消息面板（20261207-chenweihua）。
 *
 * 目标：点悬浮球要「立即打开、数据立即显示」。
 * 只预下载 chunk 还不够 —— 真正耗时的是首次挂载整棵聊天组件（会话列表/消息区/输入框）。
 * 这里在 IM 运行时（会话列表 + 实时通道）就绪后的浏览器空闲期，把面板以隐藏状态挂载好，
 * 点击时只剩 NModal 的显隐切换，不再有组件挂载与首次渲染的成本。
 *
 * 只做一次；手机端、当前页不显示悬浮球、或用户已经点开过面板时直接跳过。
 */
let prewarmStarted = false;

function schedulePrewarmImModal() {
  if (prewarmStarted) return;
  prewarmStarted = true;
  const run = () => {
    // 条件不满足（如还在 /wecom IM 页、已点开过、移动端）时复位标记，
    // 等下次路由切到普通业务页再重新排一次空闲预挂载。
    if (!showImFloatButton.value || imModalVisible.value) {
      prewarmStarted = false;
      return;
    }
    imModalMounted.value = true;
  };
  const win = window as unknown as {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
  };
  if (typeof win.requestIdleCallback === 'function') win.requestIdleCallback(run, { timeout: 5000 });
  else setTimeout(run, 3000);
}

/** 悬浮球从不可见变为可见（登录完成 / 离开 IM 页面）时补排一次预挂载 */
watch(showImFloatButton, visible => {
  if (visible && authStore.isLogin) schedulePrewarmImModal();
});

/**
 * 登录后启动 IM 运行时（幂等）：
 * 1) bootstrapImRuntime —— 会话列表 + IM 实时通道，悬浮球角标全靠它实时刷新；
 * 2) loadImFloatSetting —— 读取「启动悬浮IM」开关，失败 / 未存过一律按开启处理。
 *
 * 用 watch(isLogin, immediate) 触发，而不是放 onMounted：
 * 本组件挂在 App.vue，SPA 生命周期内不随登录/登出重新挂载，onMounted 只在应用启动那次跑，
 * 会导致「先开登录页再登录」时漏掉引导；immediate 同时覆盖「带会话直接刷新进来」的场景。
 */
watch(
  () => authStore.isLogin,
  isLogin => {
    if (!isLogin) return;
    // 运行时就绪（会话列表已入 store）后再空闲预挂载，保证预挂载出来的面板里有数据可渲染
    bootstrapImRuntime()
      .catch(() => undefined)
      .finally(schedulePrewarmImModal);
    void loadImFloatSetting(); // eslint-disable-line no-void
    // 20261204-chenweihua：登录后立即预热消息面板 chunk，不再依赖 hover / 空闲调度是否命中，
    // 否则首点悬浮球要等 chunk 下载解析，表现就是「点了没反应」。
    prefetchImModal();
  },
  { immediate: true }
);
</script>

<template>
  <!--
    单根节点：两个子组件均为脱离文档流的固定定位 / 弹层，外层空 div 高度恒为 0，不影响布局。
    消息面板用 :show + @update:show 显式双向绑定（项目 eslint 规则不接受 v-model: 带参数写法）。
  -->
  <div>
    <!-- 悬浮球 + 消息面板浮层：所有页面（base / blank 两套布局）统一在此挂载 -->
    <!-- 指针移入即立刻预热（用户已表现出意向，不再等空闲），点击时 chunk 多已就绪 -->
    <ImFloatButton v-if="showImFloatButton" @click="openImModal" @pointerenter="prefetchImModal" />
    <ImFloatChatModal
      v-if="showImFloatButton && imModalMounted"
      :show="imModalVisible"
      :prewarm="!imModalVisible"
      @update:show="imModalVisible = $event"
    />
  </div>
</template>

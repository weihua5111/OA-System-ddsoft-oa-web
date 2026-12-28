<script setup lang="ts">
/**
 * IM 消息浮层全局宿主
 *
 * 20261113-chenweihua：
 *   悬浮球原先写在 BaseLayout 内部，只有走「完整框架布局」的页面才有；
 *   项目里大量 layout.blank 页面（登录、/svc/*、/wecom/training、日历、门户、
 *   匿名分享、设计器等）不挂载 BaseLayout，于是这些页面既没有悬浮球、也没有角标数据，
 *   表现为「有的页面显示、有的不显示」。
 *   现把悬浮球 + 消息面板浮层 + IM 轻量引导整体提到根组件 App.vue（挂在 RouterView 之外），
 *   与布局无关，因此 base / blank 两套布局下的所有页面都会显示，真正做到全局。
 *
 * 20261227-chenweihua：全站只保留 AiFloatingAssistant 一个悬浮入口（合并 IM 未读角标）。
 *   原 IM 独立悬浮球不再渲染；点击统一悬浮球通过 useImFloatModal 桥接打开本组件承载的消息面板，
 *   面板内嵌的 wecom-chat 会话列表首位固定「AI 助手」虚拟会话承接 AI 对话。
 *   本组件继续负责 IM 运行时引导、面板 chunk 预热预挂载与浮层显隐。
 */
import { defineAsyncComponent, ref, watch } from 'vue';
import { useAppStore } from '@/store/modules/app';
import { useAuthStore } from '@/store/modules/auth';
import { bootstrapImRuntime } from '../composables/useImBootstrap';
// 悬浮球显隐开关（后端 user-config：IM 设置 → 启动悬浮IM），与设置页共享同一个模块级 ref
import { loadImFloatSetting } from '../composables/useImFloatSetting';
// 统一悬浮入口与 IM 消息浮层之间的显隐桥接（模块级 ref）
import { imFloatModalVisible, setImFloatModalVisible } from '../composables/useImFloatModal';

// 点开后弹出的全屏消息面板均异步懒加载，不进首屏关键路径
const ImFloatChatModal = defineAsyncComponent(() => import('./ImFloatChatModal.vue'));

const appStore = useAppStore();
const authStore = useAuthStore();

/**
 * 消息面板是否已挂载过（登录后桌面端预热，或首次点击时置 true）。
 * 挂载与「下载 chunk」是两件事：chunk 由登录后预下载提前拉好，组件实例只在预热/真点开后创建。
 */
const imModalMounted = ref(false);

/* ────────── 面板 chunk 预热（消除「点了好久才弹出」） ────────── */

/**
 * 面板异步 chunk 总量不小（ImFloatChatModal + wecom-chat + 会话列表 + 消息区 + 输入框
 * 及各类弹窗，静态依赖图约数百 KB）。只在首次点击时才去下载、解析、编译，这段耗时
 * 全压在点击到弹框出现之间，网络稍差就是肉眼可见的「卡好久」。
 *
 * 预热思路：提前把同一个模块 import 一次，让它进入 ES Module 缓存 ——
 * defineAsyncComponent 内部用的也是 import()，命中缓存后 loader 立即 resolve。
 * 20261227-chenweihua：顺手预取 AI 对话面板（IM 内「AI 助手」会话），首次切换零等待。
 */

/** 是否已发起过预热（失败会复位，允许再次点击重试） */
let prefetched = false;

/** 加载面板 chunk；失败仅复位标记，不抛错、不影响任何现有功能 */
function prefetchImModal() {
  if (prefetched) return;
  prefetched = true;
  Promise.all([
    import('./ImFloatChatModal.vue'),
    import('@/components/AiFloatingAssistant/AiAssistantPanel.vue')
  ]).catch(() => {
    prefetched = false;
  });
}

/**
 * 预挂载消息面板（20261207-chenweihua）。
 *
 * 目标：点悬浮球弹框立即出现、消息立即显示。
 * 这里把整个面板（含聊天本体）在登录后挂载好，面板自身用「移出视口 + visibility」
 * 隐藏，布局与尺寸照常计算 —— 点击时只切一次可见性。隐藏态不会误标已读。
 * 20261227-chenweihua：移动端跳过预挂载与预取，首次点击时再懒挂载，避免额外内存占用。
 */
function prewarmImModal() {
  if (!authStore.isLogin || appStore.isMobile || imFloatModalVisible.value) return;
  imModalMounted.value = true;
}

/** 统一悬浮球点击打开浮层时，兜底确保浮层已挂载并完成 chunk 预取（覆盖移动端等未预热场景） */
watch(imFloatModalVisible, visible => {
  if (!visible) return;
  imModalMounted.value = true;
  prefetchImModal();
});

/**
 * 登录后启动 IM 运行时（幂等）：
 * 1) bootstrapImRuntime —— 会话列表 + IM 实时通道，统一悬浮球未读角标全靠它实时刷新；
 * 2) loadImFloatSetting —— 读取「启动悬浮IM」开关，失败 / 未存过一律按开启处理；
 * 3) 预挂载面板 + 下载 chunk —— 首次点击或切到 AI 助手会话不再等加载。
 *
 * 用 watch(isLogin, immediate) 触发，而不是放 onMounted：
 * 本组件挂在 App.vue，SPA 生命周期内不随登录/登出重新挂载，onMounted 只在应用启动那次跑，
 * 会导致「先开登录页再登录」时漏掉引导；immediate 同时覆盖「带会话直接刷新进来」的场景。
 */
watch(
  () => authStore.isLogin,
  isLogin => {
    if (!isLogin) {
      // 登出时关闭可能仍打开的消息浮层，避免下一个账号看到上一账号的会话
      setImFloatModalVisible(false);
      return;
    }
    void bootstrapImRuntime(); // eslint-disable-line no-void
    void loadImFloatSetting(); // eslint-disable-line no-void
    prefetchImModal();
    prewarmImModal();
  },
  { immediate: true }
);
</script>

<template>
  <!--
    单根节点：子组件为脱离文档流的固定弹层，外层空 div 高度恒为 0，不影响布局。
    消息面板用 :show + @update:show 显式双向绑定（项目 eslint 规则不接受 v-model: 带参数写法）。
  -->
  <div>
    <ImFloatChatModal
      v-if="authStore.isLogin && imModalMounted"
      :show="imFloatModalVisible"
      @update:show="setImFloatModalVisible"
    />
  </div>
</template>

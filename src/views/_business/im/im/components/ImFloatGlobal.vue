<script setup lang="ts">
/**
 * IM 悬浮球全局宿主
 *
 * 20261113-chenweihua：
 *   悬浮球原先写在 BaseLayout 内部，只有走「完整框架布局」的页面才有；
 *   项目里大量 layout.blank 页面（登录、/svc/*、/wecom/training、日历、门户、
 *   匿名分享、设计器等）不挂载 BaseLayout，于是这些页面既没有悬浮球、也没有角标数据，
 *   表现为「有的页面显示、有的不显示」。
 *   现把悬浮球 + 全屏消息面板 + IM 轻量引导整体提到根组件 App.vue（挂在 RouterView 之外），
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
 * 配套上面 defineAsyncComponent：不这么做，模板里只要渲染该组件就会立刻去拉它的异步
 * chunk（wecom-chat + MessageArea + SendBox 一整套），每个页面都白下载一份。
 * 只有真的点过悬浮球，才会加载并使用这份消息面板代码。
 */
const imModalMounted = ref(false);

/** 点悬浮球 → 就地弹出全屏消息面板（不跳路由，故无 URL 进度条、无切页白屏） */
function openImModal() {
  imModalMounted.value = true;
  imModalVisible.value = true;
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
    void bootstrapImRuntime(); // eslint-disable-line no-void
    void loadImFloatSetting(); // eslint-disable-line no-void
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
    <!-- 悬浮球 + 全屏消息面板：所有页面（base / blank 两套布局）统一在此挂载 -->
    <ImFloatButton v-if="showImFloatButton" @click="openImModal" />
    <ImFloatChatModal
      v-if="showImFloatButton && imModalMounted"
      :show="imModalVisible"
      @update:show="imModalVisible = $event"
    />
  </div>
</template>

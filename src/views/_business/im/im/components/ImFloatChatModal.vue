<script setup lang="ts">
/**
 * 悬浮 IM —— 消息面板浮层
 *
 * 20261112-chenweihua：
 *   点悬浮球不再 `router.push('/wecom')`，而是在当前页弹出消息面板，
 *   弹框里直接 import /wecom/chat 的聊天组件 WecomChat。组件内嵌意味着：
 *     - 不产生路由跳转 → 框架的「URL 访问进度条」不会出现，也没有切页白屏；
 *     - 当前页的表单滚动位置、已填内容全部保留，关掉弹框就回到原处。
 *
 * 20261207-chenweihua：弹框由全屏改为固定尺寸浮层（见 modalStyle）——
 *   全屏会整块盖住业务页面，而悬浮球只是随手看消息，不需要吃掉整个视口。
 *
 * 为什么只嵌 WecomChat、不嵌整个 /wecom 外壳：
 *   /wecom 外壳还带左侧模块导航（消息/通讯录/应用/服务/我的）与子 Tab 栏。
 *   悬浮球的定位是「随手看一眼消息」，那些入口在 /wecom 页面里本来就齐全，
 *   搬进弹框只会塞满用不上的导航。需要完整工作台时用户仍可自行访问 /wecom。
 *
 * 数据来源（重要）：
 *   WecomChat 不使用 props.chatList，全部读写共享 Pinia Store（useSystemDesignStore），
 *   与 /wecom 是同一份会话/消息数据，不存在「复制一个页面各维护一份」。
 *   布局挂载时已跑过 bootstrapImRuntime（会话列表 + 实时通道），这里只需在
 *   首次打开时补一次 useWecomIm().initialize()，拿到只有完整聊天才需要的
 *   全量数据（联系人、部门树、用户映射、最近会话历史预热、IM 应用列表）。
 *   之后每次打开直接复用内存数据，不重复发请求。
 *
 * 关闭时为什么不调用 im.disconnectWs()：
 *   /wecom/index.vue 的 onUnmounted 会 disconnectWs()，那是「整个聊天页离场」的清理。
 *   本弹框关闭只是隐藏，全局悬浮球未读角标仍依赖这条连接，
 *   在这里断连会把其它页面的实时能力一起拆掉，故不调用。
 */
import { ref, watch } from 'vue';
import { NModal } from 'naive-ui';
import { useAuthStore } from '@/store/modules/auth';
import { $t } from '@/locales';
// 聊天本体：直接引用 /wecom/chat 的组件（该组件零 useRoute/useRouter，可脱离路由使用）
import WecomChat from '@/views/wecom/components/wecom-chat.vue';
import { useWecomIm } from '@/views/wecom/composables/useWecomIm';
import { fetchSensitiveWordConfig } from '../api';
import { sensitiveWordFilter } from '../utils/sensitive-word-filter';

const props = defineProps<{
  /** 显隐（父组件用 v-model:show 绑定） */
  show: boolean;
  /**
   * 预挂载模式（20261207-chenweihua）：
   * 父组件在浏览器空闲时先把本弹框挂载好（show=false 隐藏），聊天组件也一并渲染，
   * 用户真正点击悬浮球时只剩一次显隐切换，做到「点开即出现、数据已在」。
   */
  prewarm?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
}>();

const im = useWecomIm();
const authStore = useAuthStore();

/** 首次打开标记：全量初始化只做一次，避免每次开关弹框都重拉一遍数据 */
let inited = false;
/** 正在做全量初始化（期间盖一层 loading，避免会话列表空窗期看起来像坏了） */
const initializing = ref(false);

/**
 * 聊天本体是否已挂载（20261207-chenweihua）。
 * WecomChat 体量大（会话列表 + 消息区 + 输入框 + 各类弹窗），与弹框壳同帧挂载会把首帧
 * 拖到几百毫秒甚至更久，表现就是「点了悬浮球好久才弹出」。
 * 现在首帧只画弹框壳，聊天本体放到首帧绘制完成后再挂载，点击到弹框出现不再等待它。
 */
const chatReady = ref(false);

/**
 * 把任务推迟到当前帧绘制之后执行。
 * 用双 rAF 而不是 setTimeout(0)：rAF 与渲染帧对齐，第二帧回调时弹框壳已经真正画到屏幕上；
 * 无 rAF 的低版本环境退化为 32ms 定时器（约两帧）兜底。
 */
function afterPaint(task: () => void) {
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => requestAnimationFrame(task));
    return;
  }
  setTimeout(task, 32);
}

/** 预挂载：父组件在空闲时就把聊天组件渲染好（弹框此时仍隐藏），点击时零挂载开销 */
watch(
  () => props.prewarm,
  prewarm => {
    if (prewarm) chatReady.value = true;
  },
  { immediate: true }
);

/**
 * 弹框尺寸（20261207-chenweihua：由全屏 100vw×100vh 改为固定尺寸浮层）。
 * 悬浮球是「随手看一眼消息」的入口，全屏会遮住当前业务页面、关掉后还要重新找回位置；
 * 这里给聊天三栏（会话列表 / 消息区 / 资料面板）够用的宽高，屏幕更小时按 92vw/86vh 收缩。
 * 不传 top/left/margin，交给 naive 默认居中；maxWidth/maxHeight 兜底防止超出视口。
 * 卡片纵向 flex：内容区 flex:1 吃掉全部高度，聊天面板的「会话列表 / 消息区 / 输入框」
 * 三段才有可伸展的父级。
 */
const modalStyle = {
  width: 'min(1240px, 92vw)',
  height: 'min(760px, 86vh)',
  borderRadius: '12px',
  maxWidth: '92vw',
  maxHeight: '86vh',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  /* 20261207-chenweihua：清零卡片内边距变量。naive 的 preset card 会用这些变量给
     header/content 补 16px 内边距，聊天面板要铺满整个弹框，这里彻底关掉。 */
  '--n-padding-top': '0px',
  '--n-padding-bottom': '0px',
  '--n-padding-left': '0px',
  '--n-padding-right': '0px'
} as const;

/**
 * 内容区：内边距/外边距全部清零。
 * 注意 naive 的 content-soft-segmented 会给 .n-card-content 加 margin: 0 16px，
 * 只清 padding 会留下左右各 16px 的缝，必须把 margin 一起写成 0。
 * 同时必须是 flex 列，下面 .im-modal-body 的 flex:1 才有效。
 */
const contentStyle = {
  flex: 1,
  minHeight: '0',
  margin: '0',
  display: 'flex',
  flexDirection: 'column',
  padding: '0',
  overflow: 'hidden'
} as const;

/**
 * 打开弹框时直达有未读消息的会话。
 * 判据与悬浮球角标完全一致（store.messageList 上的 badge 字段），
 * 保证「球上显示有未读」和「点开后进的是同一个会话」不会打架。
 * 已经选中同一个会话时不重复点（clickChat 会清未读、重拉历史，没必要再来一遍）。
 */
async function selectUnreadSession() {
  const target = (im.store.messageList || []).find((s: any) => Number(s.badge || 0) > 0);
  if (!target) return;
  const sessionId = String(target.sessionId || target.msgSessionId || target.chatSessionId || target.id || '');
  if (!sessionId || String(im.store.selectMsgIndex ?? '') === sessionId) return;
  await im.selectSession(sessionId, target.type === 'group' ? 'group' : 'friend');
}

/** 敏感词配置：与 /wecom 同一份全局过滤器，只在首次打开时装载一次 */
async function loadSensitiveWords() {
  if (!authStore.isLogin) return;
  try {
    const res: any = await fetchSensitiveWordConfig();
    if (res?.data) sensitiveWordFilter.init(res.data);
  } catch (e) {
    console.warn('[ImFloatChatModal] 敏感词配置加载失败:', e);
  }
}

/**
 * 打开后的数据初始化（20261207-chenweihua：从 watch 内联改为独立函数，便于延后到首帧之后执行）。
 * 顺序不变：先直达未读会话（本地缓存秒出），再做首次全量初始化。
 */
async function bootstrapOnOpen() {
  selectUnreadSession().catch(e => console.warn('[ImFloatChatModal] 直达未读会话失败:', e));
  // 先占位再 await：初始化期间用户反复开关也不会触发第二次全量加载
  if (inited) return;
  inited = true;
  initializing.value = true;
  try {
    await im.initialize();
  } catch (e) {
    console.warn('[ImFloatChatModal] IM 初始化失败:', e);
  } finally {
    initializing.value = false;
  }
  // 首次登录本地没有缓存时，列表到位后再选一次；已有选中的会话则不打断用户
  if (!im.store.selectMsgIndex) {
    selectUnreadSession().catch(e => console.warn('[ImFloatChatModal] 直达未读会话失败:', e));
  }
  // 敏感词只用于发送校验，后台加载即可，不占首屏等待
  loadSensitiveWords().catch(e => console.warn('[ImFloatChatModal] 敏感词配置加载失败:', e));
}

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    // 首帧只出弹框壳：数据初始化（IndexedDB 补齐 + 会话列表等请求）与聊天本体挂载
    // 全部推到首帧绘制之后，避免点击瞬间主线程被初始化/大组件渲染占住而迟迟不弹框。
    afterPaint(() => {
      chatReady.value = true;
      bootstrapOnOpen();
    });
  },
  // 20261112-必须 immediate：本组件是 defineAsyncComponent 且由父组件「点击时才挂载」，
  // 挂载那一刻 show 已经是 true，之后不会再变化。不加 immediate 的话首帧这次打开
  // 根本不会触发 watch → 不做初始化 → 弹框里是一片空会话列表。
  { immediate: true }
);
</script>

<template>
  <!--
    20261207-chenweihua：display-directive 由 if 改为 show。
    if 会在关闭时把聊天组件整棵卸载，下次点开又要重新挂载（会话列表/消息区全部重建），
    表现就是「每次点都要等好久」；show 只切显隐，首次打开后再次点击立即出现。
  -->
  <NModal
    :show="props.show"
    preset="card"
    :closable="false"
    display-directive="show"
    transform-origin="center"
    :bordered="false"
    :segmented="{ content: 'soft' }"
    :auto-focus="false"
    :style="modalStyle"
    :content-style="contentStyle"
    @update:show="emit('update:show', $event)"
  >
    <div class="im-modal-body">
      <!-- 右上角关闭按钮：替代原 n-card-header 里的 close，去掉标题行后单独浮动在此 -->
      <button type="button" class="im-modal-close" aria-label="close" @click="emit('update:show', false)">
        <svg viewBox="0 0 12 12" width="14" height="14" aria-hidden="true">
          <path
            fill="currentColor"
            fill-rule="nonzero"
            d="M2.08859116,2.2156945 L2.14644661,2.14644661 C2.32001296,1.97288026 2.58943736,1.95359511 2.7843055,2.08859116 L2.85355339,2.14644661 L6,5.293 L9.14644661,2.14644661 C9.34170876,1.95118446 9.65829124,1.95118446 9.85355339,2.14644661 C10.0488155,2.34170876 10.0488155,2.65829124 9.85355339,2.85355339 L6.707,6 L9.85355339,9.14644661 C10.0271197,9.32001296 10.0464049,9.58943736 9.91140884,9.7843055 L9.85355339,9.85355339 C9.67998704,10.0271197 9.41056264,10.0464049 9.2156945,9.91140884 L9.14644661,9.85355339 L6,6.707 L2.85355339,9.85355339 C2.65829124,10.0488155 2.34170876,10.0488155 2.14644661,9.85355339 C1.95118446,9.65829124 1.95118446,9.34170876 2.14644661,9.14644661 L5.293,6 L2.14644661,2.85355339 C1.97288026,2.67998704 1.95359511,2.41056264 2.08859116,2.2156945 L2.14644661,2.14644661 L2.08859116,2.2156945 Z"
          />
        </svg>
      </button>

      <!-- 首帧占位：聊天本体推迟到弹框壳绘制完成后再挂载，保证点击后弹框立即可见 -->
      <div v-if="!chatReady" class="im-modal-placeholder">{{ $t('wecom.loading') }}</div>

      <!-- chatList 传空数组：组件内声明了该 prop（仅父组件兼容用），真实数据走共享 Store -->
      <!-- active：预挂载（隐藏）期间为 false，聊天组件据此推迟后台任务并在真正显示时补滚到底部 -->
      <WecomChat v-else class="im-modal-chat" :chat-list="[]" :active="props.show" />

      <!--
        20261204-chenweihua：原先是整块遮罩 + 转圈，首开必须等会话/历史全部拉完才能用，
        体感就是「一直消息加载中」。改为顶部细条提示：不遮挡、不拦截点击，
        下面的聊天面板用本地缓存立即渲染，数据到了自动刷新。
      -->
      <div v-if="initializing" class="im-modal-sync">消息同步中…</div>
    </div>
  </NModal>
</template>

<style scoped>
.im-modal-body {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

/* 首帧占位：聊天本体尚未挂载时撑满内容区，只显示一行「加载中…」 */
.im-modal-placeholder {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: var(--text-3);
}

/* 聊天面板根元素吃掉内容区全部高度（组件自身 height:100% 依赖这里的确定高度） */
.im-modal-chat {
  flex: 1;
  min-height: 0;
}

/* 20261207-chenweihua：右侧资料面板贴齐弹框右边缘。
   SessionInfoPanel 自身带 margin-right: 8px（/wecom 整页需要这段留白），
   弹框里要铺满整个卡片，这里仅在弹框作用域内把这段留白去掉。 */
.im-modal-chat :deep(.session-info-panel) {
  margin-right: 0;
}

/* 同步提示条：非阻塞（不吃点击），数据到位后自动消失 */
.im-modal-sync {
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 3;
  pointer-events: none;
  padding: 2px 10px;
  border-radius: 10px;
  font-size: 12px;
  line-height: 18px;
  color: var(--text-2);
  background: rgb(var(--container-bg-color) / 0.92);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

/* 右上角关闭按钮：绝对定位浮在面板内容之上（z-index 高于同步提示，初始化期间也能关）
   20261207-chenweihua：卡片改为浮层后不再贴屏幕右边，按钮收回到卡片内，避免被圆角裁掉 */
.im-modal-close {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 6px;
  color: var(--text-3);
  background: transparent;
  cursor: pointer;
  transition:
    color 0.15s ease,
    background-color 0.15s ease;
}

.im-modal-close:hover {
  color: var(--text-1);
  background: var(--hover-color, rgba(0, 0, 0, 0.06));
}

.im-modal-close:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px rgb(var(--primary-color) / 35%);
}
</style>

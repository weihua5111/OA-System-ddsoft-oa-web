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
 * 20261207-chenweihua：弹框由全屏改为固定尺寸浮层（见 .im-float-card 样式）——
 *   全屏会整块盖住业务页面，而悬浮球只是随手看消息，不需要吃掉整个视口。
 *   浮层不再用 NModal：NModal 隐藏是 display:none，无法安全预挂载聊天本体（虚拟列表量不到行高）。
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
import { onBeforeUnmount, ref, watch } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
// 聊天本体：直接引用 /wecom/chat 的组件（该组件零 useRoute/useRouter，可脱离路由使用）
import WecomChat from '@/views/wecom/components/wecom-chat.vue';
import { useWecomIm } from '@/views/wecom/composables/useWecomIm';
import { fetchSensitiveWordConfig } from '../api';
import { sensitiveWordFilter } from '../utils/sensitive-word-filter';

const props = defineProps<{
  /** 显隐（父组件用 v-model:show 绑定） */
  show: boolean;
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
 * 弹框壳在登录后即预挂载，聊天本体也随之渲染（隐藏但保留布局），
 * 点击悬浮球只是把浮层从 visibility:hidden 切回可见，做到「点开即出现、数据已在」。
 *
 * 关键：不能用 NModal / display:none 做隐藏 —— 消息区虚拟列表依赖真实行高测量，
 * display:none 下所有行高为 0，显示后气泡会叠在一起。这里改成「移出视口 + visibility 隐藏」，
 * 布局与尺寸照常计算，测量始终准确，也不会被 IntersectionObserver 误判为已读。
 */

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

/** 关闭浮层（关闭按钮 / 遮罩 / ESC 共用） */
function closeModal() {
  emit('update:show', false);
}

/** ESC 关闭：只在可见时监听，避免全局常驻 */
function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') closeModal();
}

/** 记住打开前的 body overflow，关闭/卸载时原样恢复（替代原 NModal 的背景滚动锁定） */
let prevBodyOverflow = '';
/** 只在自己锁过的时候还原，避免把页面上其它弹框的滚动锁定一起解掉 */
let bodyLocked = false;

function lockBodyScroll(lock: boolean) {
  if (lock) {
    if (bodyLocked) return;
    prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    bodyLocked = true;
    return;
  }
  if (!bodyLocked) return;
  document.body.style.overflow = prevBodyOverflow;
  bodyLocked = false;
}

watch(
  () => props.show,
  visible => {
    // 显隐只是切换 visibility（见下方样式），这里只维护数据初始化、键盘监听与滚动锁定：
    // 浮层与聊天本体在登录后已预挂载，点击瞬间就能出现，无任何挂载/渲染等待。
    if (!visible) {
      window.removeEventListener('keydown', onKeydown);
      lockBodyScroll(false);
      return;
    }
    window.addEventListener('keydown', onKeydown);
    lockBodyScroll(true);
    bootstrapOnOpen();
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  lockBodyScroll(false);
});
</script>

<template>
  <!--
    20261207-chenweihua：浮层由 NModal 改为自绘，隐藏用 visibility 而不是 display:none。
    原因：悬浮球要「点开即出现」，聊天本体必须提前在后台渲染好；
    而 display:none 下消息区虚拟列表量不到真实行高，显示后气泡会叠在一起。
    visibility:hidden 会保留完整布局与尺寸，测量始终准确，点击只切一下可见性。
  -->
  <div class="im-float-layer" :class="{ 'is-hidden': !props.show }" @click.self="closeModal">
    <div class="im-float-card" role="dialog" aria-modal="true">
      <div class="im-modal-body">
        <!-- 右上角关闭按钮：替代原 n-card-header 里的 close，去掉标题行后单独浮动在此 -->
        <button type="button" class="im-modal-close" aria-label="close" @click="closeModal">
          <svg viewBox="0 0 12 12" width="14" height="14" aria-hidden="true">
            <path
              fill="currentColor"
              fill-rule="nonzero"
              d="M2.08859116,2.2156945 L2.14644661,2.14644661 C2.32001296,1.97288026 2.58943736,1.95359511 2.7843055,2.08859116 L2.85355339,2.14644661 L6,5.293 L9.14644661,2.14644661 C9.34170876,1.95118446 9.65829124,1.95118446 9.85355339,2.14644661 C10.0488155,2.34170876 10.0488155,2.65829124 9.85355339,2.85355339 L6.707,6 L9.85355339,9.14644661 C10.0271197,9.32001296 10.0464049,9.58943736 9.91140884,9.7843055 L9.85355339,9.85355339 C9.67998704,10.0271197 9.41056264,10.0464049 9.2156945,9.91140884 L9.14644661,9.85355339 L6,6.707 L2.85355339,9.85355339 C2.65829124,10.0488155 2.34170876,10.0488155 2.14644661,9.85355339 C1.95118446,9.65829124 1.95118446,9.34170876 2.14644661,9.14644661 L5.293,6 L2.14644661,2.85355339 C1.97288026,2.67998704 1.95359511,2.41056264 2.08859116,2.2156945 L2.14644661,2.14644661 L2.08859116,2.2156945 Z"
            />
          </svg>
        </button>

        <!-- chatList 传空数组：组件内声明了该 prop（仅父组件兼容用），真实数据走共享 Store -->
        <WecomChat class="im-modal-chat" :chat-list="[]" />

        <!--
          20261204-chenweihua：原先是整块遮罩 + 转圈，首开必须等会话/历史全部拉完才能用，
          体感就是「一直消息加载中」。改为顶部细条提示：不遮挡、不拦截点击，
          下面的聊天面板用本地缓存立即渲染，数据到了自动刷新。
        -->
        <div v-if="initializing" class="im-modal-sync">消息同步中…</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/*
  浮层：全屏遮罩 + 居中固定尺寸卡片。
  隐藏时把整层移出视口（保留布局与尺寸），不参与点击与绘制；
  不做任何显隐过渡动画 —— 点击到出现之间不额外加 0.2~0.3s 的淡入。
*/
.im-float-layer {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}

/*
  隐藏态：整体平移到视口左侧外 + visibility:hidden。
  · 不用 display:none：消息区虚拟列表靠 ResizeObserver 量行高，display:none 下量到 0，
    重新显示后气泡会叠在一起；
  · 必须移出视口：消息区的已读判定用 IntersectionObserver，它只看几何相交、不看可见性，
    若只加 visibility:hidden，弹框关着时消息仍会被判定为「已看到」而误清未读。
*/
.im-float-layer.is-hidden {
  left: -10000px;
  visibility: hidden;
  pointer-events: none;
}

/* 卡片尺寸：给聊天三栏（会话列表 / 消息区 / 资料面板）够用的宽高，小屏按比例收缩 */
.im-float-card {
  position: relative;
  display: flex;
  flex-direction: column;
  width: min(1240px, 92vw);
  height: min(760px, 86vh);
  max-width: 92vw;
  max-height: 86vh;
  overflow: hidden;
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.18);
}

.im-modal-body {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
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

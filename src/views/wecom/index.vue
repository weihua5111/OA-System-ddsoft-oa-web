<script setup lang="ts">
/**
 * 企业微信 - 主容器（Store 统一数据流版）
 *
 * 数据流：
 *   后台 /fe/im/* API（结构化消息协议，非 LayIM）
 *   → useWecomIm (桥接层) → useSystemDesignStore (共享 Pinia Store)
 *   → wecom-chat.vue / wecom-contact.vue 直接从 Store 读写
 */
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
// 20261022-chenweihua：NTabs 实例类型，仅用于首帧后同步选中下划线位置（见 subTabsRef）
import type { TabsInst } from 'naive-ui';
import { useAuthStore } from '@/store/modules/auth';
import { $t } from '@/locales';
import SvgIcon from '@/components/custom/svg-icon.vue';
import AiAssistantPage from '@/views/_business/ai/assistant/index.vue';
import { sensitiveWordFilter } from '@/views/_business/im/im/utils/sensitive-word-filter';
import { fetchSensitiveWordConfig } from '@/views/_business/im/im/api';
import RiliCalendar from '@/views/_business/rili-calendar/index.vue';
import { fetchApprovalCountsShared } from './composables/shared-request';
import { useWecomIm } from './composables/useWecomIm';
import WecomSideNav from './components/wecom-side-nav.vue';
import WecomIcon from './components/WecomIcon.vue';
import WecomChat from './components/wecom-chat.vue';
import WecomContact from './components/wecom-contact.vue';
import WecomWorkbench from './components/wecom-workbench.vue';
import WecomApps from './components/wecom-apps.vue';
import WecomHall from './components/wecom-hall.vue';
import WecomServices from './components/wecom-services.vue';
import WecomServicesEditor from './components/wecom-services-editor.vue';
import WecomProfile from './components/wecom-profile.vue';
import GroupInviteJoinDialog from './components/GroupInviteJoinDialog.vue';
// 20261022：「待办」子 Tab 在页内内容区直接承载日程管理页（与独立路由 /rili-calendar 同一组件）
// 智能体页面（页内右侧承载，不跳新窗口）

type TabKey = 'chat' | 'workai' | 'contact' | 'workbench' | 'service' | 'profile' | 'service-settings';
/**
 * 消息模块内的子 Tab
 * 20261022-chenweihua：
 *   - 新增 'contact'：消息子 Tab 栏在「消息」右侧加「通讯录」，内容与左侧导航「通讯录」
 *     打开的是同一个组件 WecomContact（同一份 Store 数据，不是复制一份页面）。
 *   - 'todo' 语义变更：原静态待办列表页已删除，现在承载日程管理组件 RiliCalendar
 *     （与独立路由 /rili-calendar 同一个组件），在子 Tab 栏下方的原区域整块展开，不跳新页面。
 */
type ChatSubTab = 'chat' | 'contact' | 'todo' | 'workbench';

// 20261119-chenweihua：嵌入场景的可选开关——宿主（如应用中心「消息」tab）嵌本外壳时传 no-side-nav
// 撤掉左侧导航；路由入口（/wecom、/wecom/apps 等）不传该 prop，行为与原来完全一致
const props = defineProps<{ noSideNav?: boolean }>();

/**
 * 20261108-chenweihua：「应用」的独立路由地址。
 * 20261112-chenweihua：由单值常量升级为「path → 选中 Tab」映射表，再加独立地址只多一行表项。
 * /wecom 与 /wecom/apps 共用本组件（视图 view.wecom），靠 path 决定初始选中哪个 Tab，
 * 这样直接在地址栏打开独立地址也能正常渲染，不依赖从工作台点进来。
 * 表里没有的 path（/wecom 本体、深链落地页等）一律回落默认「消息」，行为与改造前一致。
 * 注：/wecom/chat（消息）不另做页面 —— 它指向本组件，只是下面 hideSideNav 会撤掉左侧导航。
 * Partial 的作用：索引访问返回 TabKey | undefined，下面的 ?? 与 if (tab) 才是真实分支而非死代码。
 */
const TAB_BY_ROUTE_PATH: Partial<Record<string, TabKey>> = {
  '/wecom/apps': 'workbench',
  '/wecom/chat': 'chat'
};

const route = useRoute();
const router = useRouter();

/** 初始选中：独立路由按映射表直达对应 Tab，其余入口（/wecom）保持原来的「消息」 */
const activeTab = ref<TabKey>(TAB_BY_ROUTE_PATH[route.path] ?? 'chat');
const chatSubTab = ref<ChatSubTab>('chat');

/**
 * 20261112-chenweihua：/wecom/chat 只要聊天本身，不渲染左侧导航（WecomSideNav）。
 *
 * 为什么在这里判一下、而不是再拆一个独立页面：
 *   聊天面板依赖外壳里的一整套初始化 —— im.initialize()（会话/群/用户映射/联系人 + WebSocket）、
 *   敏感词配置、sessionId 深链（openSessionFromRoute 的会话名兜底查询）。复制一份薄页就等于把这些
 *   逻辑维护两遍，之后改聊天必然两边不同步。这里一个 computed 就切掉导航条，两个地址共用
 *   同一份组件与同一份 Pinia 数据，天然一致。
 * 布局侧配套：/wecom/chat 用 layout.base$view.wecom 并在 meta 里声明 standalone: true，
 * 这样菜单里可选【tab标签页】（带 _nav=1 → 框架 + 顶部标签栏），地址栏直连仍是全屏。
 * 20261119-chenweihua：追加 prop noSideNav——被应用中心「消息」tab 嵌入时同样撤掉左侧导航，
 * 复用下面 .no-side-nav 的既有布局适配（高度 100% + 左沿补 12px 留白），不另写一套样式。
 */
const hideSideNav = computed(() => props.noSideNav || route.path === '/wecom/chat');

/**
 * 「裸面板」状态：撤掉 .wecom-main 这层白卡片背衬，让内容直接铺在画布 / 系统背景上。
 * 20261022-chenweihua：工作台组件自身没有 background，
 * 独立路由 /wecom/workbench 直接透明铺在系统背景上；
 * 而嵌在 /wecom 里时，白底来自外层 .wecom-main 卡片（Tab 导航条另有一层实色），
 * 同一个组件在两个入口的观感不一致（这边卡片后面是白，那边是透明）。
 * 20261022-修正：只撤 .wecom-main 卡片这一层，Tab 导航条保留自身底色——
 * 撤到底会让导航条和工作台内容糊在同一层画布上，看不出有导航栏。
 * 20261022-补充：「服务设置」模块同样纳入裸面板。该模块内部卡片密集
 * （侧栏 .side-card、功能卡、Banner 卡全是 rgb(var(--container-bg-color)) 白底 + 投影），
 * 再垫一层白卡片背衬就是「白上叠白」，只剩投影区分层次；撤掉后与独立路由
 * /wecom/services 观感一致，两个入口同一个组件不再有两种底色。
 * 其余子 Tab（消息 / 通讯录 / 待办）仍保留白卡片，左侧导航与其它模块不受影响。
 */
const isBarePane = computed(
  () => activeTab.value === 'service-settings' || (activeTab.value === 'chat' && chatSubTab.value === 'workbench')
);

const authStore = useAuthStore();
const currentUserId = computed(() => (authStore.userInfo.user as any)?.userId?.toString() || '');
const isEditMode = computed(() => route.path === '/wecom/edit');

// IM 状态（统一使用 useWecomIm）
const im = useWecomIm();

// 全局未读数（来自共享 Store）
const totalUnread = computed(() => im.totalUnread.value);

/**
 * 子 Tab 角标数据（与 unread-num / todo-tab-badge 风格一致）
 * 20261106-T6：原取 data.ts 静态 todoList 条数（假数据），改为 /workflow/task/counts
 * 的「待我办理」真实数（与 /wecom/workbench 待办卡一级 tab 角标同源同字段）。
 * 待办 tab 与工作台 tab 角标共用本值，与改造前「两个 tab 显示同一个数」的行为保持一致。
 */
const todoCount = ref(0);

/** 加载待办角标数；接口失败保持 0（不渲染角标），绝不回填演示数 */
async function loadTodoCount() {
  if (!authStore.isLogin) return;
  try {
    const { data, error } = await fetchApprovalCountsShared(currentUserId.value || undefined);
    if (!error && data) todoCount.value = Number(data.todoCount) || 0;
  } catch (e) {
    console.warn('[wecom] 待办角标加载失败:', e);
  }
}

// 事件处理

/**
 * NTabs 面板切换：框架的 value 类型是 string | number，
 * 这里收窄回 ChatSubTab 联合类型（面板 name 只有这 4 个取值，断言安全）。
 */
function handleSubTabChange(name: string | number) {
  chatSubTab.value = name as ChatSubTab;
}

/**
 * NTabs 实例引用（20261022-chenweihua）
 * 选中下划线的宽度由 naive-ui 内部导航条的 ResizeObserver 首帧回调算出；
 * 本页首帧时子 Tab 栏所在容器还没参与布局，回调里「宽高都为 0」会被直接跳过，
 * 下划线因此一直停在初始的 width: 0（看不见），点一次 Tab 才会出现。
 * 这里在实例创建后补一次框架公开的 syncBarPosition()：
 * 用 nextTick + requestAnimationFrame 保证是在浏览器完成布局之后测量，
 * 且左侧导航切走再切回（v-else-if 重新挂载 NTabs）时同样会触发。
 */
const subTabsRef = ref<TabsInst | null>(null);
watch(subTabsRef, inst => {
  if (!inst) return;
  nextTick(() => {
    requestAnimationFrame(() => inst.syncBarPosition());
  });
});

/** 通讯录点击"发消息" → 切换到聊天 Tab + 创建/定位会话 */
async function handleContactChat(userData: { id: string; type: string; username?: string; avatar?: string }) {
  // 20260808-修复：之前只改了 chatSubTab，但 activeTab 还是 'contact'，
  // 整个聊天 Tab 都在 <template v-if="activeTab === 'chat'"> 里，用户视觉上没有任何变化。
  // 现在先切到顶部聊天 Tab，再切到"消息"子 Tab，最后调 startChat 创建/定位会话。
  activeTab.value = 'chat';
  chatSubTab.value = 'chat';
  await im.startChat(userData);
}

/**
 * 20260808-新增：通讯录点击群聊 / 新建群聊成功
 * 与 handleContactChat 共用同一条"切到聊天 Tab → im.startChat"链路，
 * 区别只是 type='group'，由 store.clickChat 走 groupId 匹配分支。
 */
async function handleOpenGroup(groupData: { id: string; type: string; name: string; avatar?: string }) {
  activeTab.value = 'chat';
  chatSubTab.value = 'chat';
  await im.startChat(groupData);
}

/**
 * Tab 切换（侧边导航统一入口）
 * 20261109-chenweihua：只切页内 activeTab，不再 router.push 改地址栏。
 * /wecom 与 /wecom/apps 是两条独立的 vue 路由，push 会让 GlobalContent
 * 按 route.path 重新给页面组件换 key，整个 Wecom 外壳（侧栏 + 聊天区）被卸载重挂，
 * WebSocket 重连、会话状态清空，用户看到的就是「点侧栏整页刷新」。
 * 地址栏直达 /wecom/apps 的初始选中仍由下方 activeTab 初始化负责，能力不变。
 */
function handleTabChange(tab: string) {
  switchTab(tab as TabKey);
}

/** 统一的 Tab 切换实现：仅更新选中态，同页内切换，不触发路由与组件重挂 */
function switchTab(tab: TabKey) {
  activeTab.value = tab;
}

function openService() {
  activeTab.value = 'service';
}

function openServiceEditor() {
  router.push('/wecom/edit');
}

// 生命周期

/** 从路由 / 深链打开指定 IM 会话（通知 / 外链 / 二维码） */
async function openSessionFromRoute() {
  const fromQuery = route.query.sessionId
    ? {
        sessionId: String(route.query.sessionId),
        chatType: (String(route.query.type || 'friend') === 'group' ? 'group' : 'friend') as 'friend' | 'group',
        from: route.query.from ? String(route.query.from) : undefined
      }
    : null;
  const fromLocation =
    typeof window !== 'undefined'
      ? (await import('@/views/_business/im/im/utils/im-deeplink')).parseImDeepLinkFromLocation()
      : null;
  const target = fromQuery || fromLocation;
  if (!target?.sessionId) return;

  const sessionId = target.sessionId;
  const type = target.chatType || 'friend';
  activeTab.value = 'chat';
  chatSubTab.value = 'chat';
  try {
    const list = im.store.messageList || [];
    const exists = list.some((s: any) => {
      const keys = [s.sessionId, s.msgSessionId, s.id, s.toUserId, s.targetUserId, s.groupId, s.fromid].map(x =>
        String(x || '')
      );
      return keys.includes(String(sessionId));
    });
    if (exists) {
      await im.selectSession(String(sessionId), type);
    } else {
      let name =
        type === 'group'
          ? $t('wecom.routeGroupFallback', { id: sessionId })
          : $t('wecom.routeUserFallback', { id: sessionId });
      if (type === 'friend') {
        const cached = im.store.getImUserProfileById?.(sessionId) as any;
        name = cached?.name || cached?.nickName || cached?.userName || name;
        if (name === $t('wecom.routeUserFallback', { id: sessionId })) {
          try {
            const { request } = await import('@/service/request');
            const res: any = await request({
              url: '/fe/im/session/userInfo',
              method: 'get',
              params: { userId: sessionId }
            });
            const info = res?.data || res;
            name = info?.nickName || info?.userName || info?.name || name;
          } catch {
            /* 名称失败不阻塞开聊 */
          }
        }
      }
      await im.startChat({
        id: String(sessionId),
        type,
        name
      });
      await im.selectSession(String(sessionId), type);
    }
  } catch (e) {
    console.warn('[wecom] 打开路由会话失败:', sessionId, e);
  }
}

/* ────────── 群邀请落地（20261206-chenweihua） ──────────
 * 群二维码/邀请链接形如 /wecom?inviteToken=xxx：落地后由 GroupInviteJoinDialog
 * 拉取邀请信息并确认入群；成功后这里刷新群列表、打开该群会话，并清掉地址栏 token。
 */
const inviteToken = computed(() => (route.query.inviteToken ? String(route.query.inviteToken) : ''));

/** 清掉地址栏里的 inviteToken，避免刷新页面后重复弹出入群确认 */
function clearInviteToken() {
  if (!route.query.inviteToken) return;
  const query = { ...route.query };
  delete query.inviteToken;
  router.replace({ path: route.path, query });
}

/** 入群成功：刷新群聊列表并直接进入该群会话 */
async function onGroupInviteJoined(payload: { groupId: string; groupName: string }) {
  clearInviteToken();
  try {
    await im.store.getGroupChatList();
  } catch {
    // 群列表刷新失败不影响进入会话本身
  }
  activeTab.value = 'chat';
  chatSubTab.value = 'chat';
  // clickChat 在会话不存在时会按群资料本地补一条群会话并拉历史，
  // 正好覆盖「刚入群、还没有任何群消息/会话行」的情况。
  await im.startChat({ id: payload.groupId, type: 'group', name: payload.groupName });
}

onMounted(async () => {
  await im.initialize();
  await openSessionFromRoute();
  loadTodoCount();
  // 20260912-新增：加载敏感词配置（仅在已登录时加载，避免未登录场景触发 401）
  if (authStore.isLogin) {
    try {
      const res: any = await fetchSensitiveWordConfig();
      if (res?.data) {
        sensitiveWordFilter.init(res.data);
      }
    } catch (e) {
      console.warn('[SensitiveWord] 敏感词配置加载失败:', e);
    }
  }
});

watch(
  () => [route.query.sessionId, route.query.type],
  async () => {
    if (route.path === '/wecom' || route.path.startsWith('/wecom/')) {
      await openSessionFromRoute();
    }
  }
);

/**
 * 20261108-chenweihua：路由变化时同步侧边导航选中态。
 * 20261112-chenweihua：判定条件由「等于应用路径」改为「查映射表」，再加独立地址只多一行表项，
 * 不必每加一个就新增一个分支。
 * 覆盖浏览器前进/后退等「非本页主动切换」的场景：
 *   - 进入 /wecom/apps → 选中「应用」；
 *   - 从应用页退回 /wecom → 应用 Tab 已没有对应地址，回落「消息」。
 * 主动切换时 activeTab 已经先改好，回到 /wecom 的其它 Tab 不会被误改回消息。
 */
watch(
  () => route.path,
  path => {
    const tab = TAB_BY_ROUTE_PATH[path];
    if (tab) {
      activeTab.value = tab;
    } else if (path === '/wecom' && activeTab.value === 'workbench') {
      activeTab.value = 'chat';
    }
  }
);

onUnmounted(() => {
  im.disconnectWs();
});
</script>

<template>
  <WecomServicesEditor v-if="isEditMode" @exit="router.push('/wecom')" />
  <div v-else class="wecom-app" :class="{ 'no-side-nav': hideSideNav }">
    <!-- 左侧导航栏：独立地址 /wecom/chat 不渲染，整屏只留聊天（见 hideSideNav） -->
    <WecomSideNav v-if="!hideSideNav" :active-tab="activeTab" :total-unread="totalUnread" @change="handleTabChange" />

    <!-- 右侧内容区域：is-bare-pane 时整张白卡片转透明（见 isBarePane 注释） -->
    <main class="wecom-main" :class="{ 'is-bare-pane': isBarePane }">
      <!-- 编辑模式：独立路由 /wecom/edit 直达，优先级最高，不影响原入口 -->
      <WecomServicesEditor v-if="isEditMode" @exit="router.push('/wecom')" />

      <!-- 消息模块 -->
      <template v-else-if="activeTab === 'chat'">
        <!--
          20261022-chenweihua：子 Tab 栏由自研胶囊分段控件（.chat-sub-tab-bar + 4 个 div）
          改为 UI 框架 naive-ui 的 NTabs（type="line"：文字 Tab + 底部滑动下划线）。
          要点：
           1. 内容由「Tab 栏 + 同级 v-else-if 内容区」收进各 NTabPane 的默认插槽，
              NTabs 默认 display-directive="if"，切换时同样销毁旧面板、挂载新面板，
              与原先 v-if/v-else-if 链的生命周期完全一致（组件的挂载/卸载回归无需重做）。
           2. 图标 + 文字 + 角标放 #tab 插槽（框架自定义 Tab 标签的标准做法）；
              角标改为行内排布，原因是 naive 的 .n-tabs-nav-scroll-wrapper 是 overflow:hidden，
              绝对定位伸出 Tab 上沿的角标会被裁掉。
           3. 「新建会话」按钮放 #suffix 插槽，它渲染在导航条右侧（nav 是 flex，
              scroll-wrapper flex:1 会把它顶到最右），无需再自造 space-between 容器。
        -->
        <NTabs
          ref="subTabsRef"
          :value="chatSubTab"
          type="line"
          class="chat-sub-tabs"
          @update:value="handleSubTabChange"
        >
          <!-- 消息子Tab → wecom-chat 内部通过 useWecomIm 自行管理数据 -->
          <NTabPane name="chat">
            <template #tab>
              <span class="chat-sub-tab-label">
                <WecomIcon name="message" :size="15" />
                {{ $t('wecom.navMessages') }}
                <span v-if="totalUnread > 0" class="chat-sub-badge" :class="{ 'is-many': totalUnread > 99 }">
                  {{ totalUnread > 99 ? '99+' : totalUnread }}
                </span>
              </span>
            </template>
            <WecomChat class="chat-sub-content" :chat-list="[]" :show-ai-entry="true" />
          </NTabPane>

          <!-- 通讯录子Tab内容：复用左侧导航「通讯录」的同一个组件，交互（发消息 / 进群聊）也走同一组处理函数 -->
          <NTabPane name="contact">
            <template #tab>
              <span class="chat-sub-tab-label">
                <WecomIcon name="contacts" :size="15" />
                {{ $t('wecom.navContacts') }}
              </span>
            </template>
            <WecomContact class="chat-sub-content" @chat-user="handleContactChat" @open-group="handleOpenGroup" />
          </NTabPane>

          <!-- 待办子Tab内容：页内承载日程管理（与 /rili-calendar 同一组件，同一份逻辑与样式） -->
          <NTabPane name="todo">
            <template #tab>
              <span class="chat-sub-tab-label">
                <!-- 20261022：图标由 list-checks（圆点列表）换成 list-todo（勾选框清单），语义更贴合「待办」 -->
                <WecomIcon name="list-todo" :size="15" />
                {{ $t('wecom.subTabTodo') }}
                <span v-if="todoCount > 0" class="chat-sub-badge" :class="{ 'is-many': todoCount > 99 }">
                  {{ todoCount > 99 ? '99+' : todoCount }}
                </span>
              </span>
            </template>
            <RiliCalendar class="chat-sub-content" />
          </NTabPane>

          <!-- 工作台子Tab内容 -->
          <NTabPane name="workbench">
            <template #tab>
              <span class="chat-sub-tab-label">
                <WecomIcon name="grid" :size="15" />
                {{ $t('wecom.subTabWorkbench') }}
                <span v-if="todoCount > 0" class="chat-sub-badge" :class="{ 'is-many': todoCount > 99 }">
                  {{ todoCount > 99 ? '99+' : todoCount }}
                </span>
              </span>
            </template>
            <WecomWorkbench class="chat-sub-content" />
          </NTabPane>

          <template #suffix>
            <div class="chat-sub-actions">
              <!-- 20261022：用离线图标包的 carbon:add 替换纯文本「+」，风格与页面其它线性图标统一 -->
              <button
                v-if="chatSubTab === 'chat'"
                class="sub-action-btn"
                :title="$t('wecom.newChat')"
                :aria-label="$t('wecom.newChat')"
              >
                <SvgIcon icon="carbon:add" class="iconfont" />
              </button>
            </div>
          </template>
        </NTabs>
      </template>

      <!-- 智能体模块（页内右侧承载 WorkAi Agent 完整页面，带自己的 sidebar+main） -->
      <AiAssistantPage v-else-if="activeTab === 'workai'" class="wecom-workai-wrap" />

      <!-- 通讯录模块（内部通过 Store 获取数据） -->
      <WecomContact v-else-if="activeTab === 'contact'" @chat-user="handleContactChat" @open-group="handleOpenGroup" />

      <!--
        应用模块
        20261109-chenweihua：壳内与独立页统一使用 /app-admin 同源数据，避免两处显示不一致；
        点击应用由组件内部按【设置链接】新窗口打开，与 /app-admin「查看」一致
      -->
      <WecomApps v-else-if="activeTab === 'workbench'" use-app-admin-source />

      <!-- 服务模块：左侧 nav 第3个 "服务" 按钮 → 政务服务办事大厅 -->
      <WecomHall v-else-if="activeTab === 'service'" />

      <!-- 服务设置：恢复原来的页面，不做编辑模式替换 -->
      <WecomServices v-else-if="activeTab === 'service-settings'" />

      <!-- 我的模块 -->
      <WecomProfile v-else-if="activeTab === 'profile'" />
    </main>
  </div>

  <!-- 群邀请落地确认框：地址栏带 inviteToken 时弹出（NModal 内部 teleport，不受布局影响） -->
  <GroupInviteJoinDialog :token="inviteToken" @joined="onGroupInviteJoined" @dismiss="clearInviteToken" />
</template>

<style scoped>
/* ─── 应用根容器：全屏铺满，柔和背景 ─── */
.wecom-app {
  /*
   * 20261022-统一圆角与阴影语言：
   *   页面里同时出现过 12px（子 Tab 栏）、9px（胶囊容器）、6px（按钮/胶囊项）、
   *   var(--app-radius)（侧栏，主题默认 8px）四种圆角 —— 同一屏里圆角不一致是
   *   「不像大厂」最直接的来源。这里收敛成三档：
   *     --wecom-radius     卡片级（容器 / 面板）
   *     --wecom-radius-sm 控件级（分段控件 / 按钮 / 导航项）
   *   阴影同样收敛成两档：卡片 1 级、浮层 2 级。
   */
  --wecom-radius: var(--app-radius, 8px);
  --wecom-radius-sm: 6px;
  --wecom-elevation-card: 0 1px 2px rgba(15, 23, 42, 0.04), 0 6px 16px rgba(15, 23, 42, 0.06);
  /*
   * 20261022-画布底色：整屏「浅灰画布 + 白卡片」是这套 IM 外壳最关键的一层关系。
   * 改之前侧栏卡片、Tab 栏、内容区用的全是同一个 rgb(var(--container-bg-color))（纯白），
   * 整屏所有层级糊成一片，只剩一条极淡描边能区分 —— 这正是「像原型不像成品」的主因：
   * 卡片没有底色差异，就没有「浮在桌面上」的体积感。
   * 画布取比卡片深一档的中性灰（大厂 IM 的标准做法：#f1f3f7 / 暗色 #151517）。
   * 注意：用户设置了「系统自定义背景」时，global.css 的 html.has-custom-bg .page-root 规则
   * 会用 !important 把这里的底色盖成透明，系统背景照常透出，不需要额外处理。
   */
  --wecom-canvas: #f1f3f7;
  width: 100%;
  height: 100vh;
  display: flex;
  overflow: hidden;
  background: var(--wecom-canvas);
  /* 20261126：字体走全局 --font-sans 变量（开源可商用族，见 reset.css :root）。 */
  font-family: var(--font-sans);
  /* 20260903-隔离 global.css 的 .page-host > div 干预。
     9601c3c 给 page-host 直接子 div 加了 flex:1 + flex-direction:column，
     目的是让普通后台页面的卡片自适应剩余高度；但 wecom 是独立全屏应用布局
    （左侧固定导航 + 右侧内容区），必须保持 row 方向，且不参与 flex 伸缩分配。
     加 !important 确保不被全局样式覆盖。 */
  flex-direction: row !important;
  flex: none !important;
}

/* 暗色主题：画布要比卡片（44,44,46）再深一档，否则白卡片与画布拉不开层次 */
html.dark .wecom-app {
  --wecom-canvas: #151517;
}

/* ─── 内容主区域：白卡片 ─── */
.wecom-main {
  flex: 1;
  /* 20261022：高度由 100vh 改为「视口 - 上下各 12px 画布留白」，
     与左侧导航卡的上下留白对齐，两张卡片才在同一基线上。 */
  height: calc(100vh - 24px);
  /* 20261022：右侧 / 上下各 12px 画布留白；左侧的 12px 间隙由侧栏卡片的 margin-right 提供，
     两张卡片之间因此有 12px 的「桌面」分隔，而不是两块白板直接贴在一起。 */
  margin: 12px 12px 12px 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  /* 20261022：内缩去掉 —— 这张卡片本身就是内容的容器，
     内部六个模块（消息 / 智能体 / 通讯录 / 应用 / 服务 / 我的）共用这一层白底与圆角，
     不再各自去刷底色；overflow:hidden 负责把模块内容裁进圆角里。 */
  padding: 0;
  min-width: 0;
  min-height: 0;
  background: rgb(var(--container-bg-color));
  border-radius: var(--wecom-radius);
  box-shadow: var(--wecom-elevation-card);
}

/*
 * 20261112-chenweihua：/wecom/chat 的两处适配（同一条路径，一个 .no-side-nav 收口）。
 * 1) 高度交给框架：本页用 layout.base 承载（菜单要按【tab标签页】打开才有顶部标签栏），
 *    而外壳默认的 100vh 在框架里比内容区高出一个头部 + 标签栏，底部被顶出视口、
 *    整页多出一条滚动条。page-host 本身就是 h-full，改成 100% 即正好填满内容区；
 *    地址栏直连那条分支（无 _nav → 全屏）外层同样是 h-full，两种模式都贴合。
 * 2) 撤掉左侧导航后补回 12px 画布留白：这段留白原本由侧栏卡片的 margin-right 撑出来，
 *    侧栏一不渲染，内容卡片就会直接贴屏幕左沿。
 */
.wecom-app.no-side-nav {
  height: 100%;
  min-height: 0;
}

.wecom-app.no-side-nav .wecom-main {
  margin-left: 12px;
}

/* 暗色主题下投影几乎不可见，改用一圈内描边把卡片边界交代清楚 */
html.dark .wecom-main {
  box-shadow:
    inset 0 0 0 1px var(--line-color),
    0 6px 16px rgba(0, 0, 0, 0.35);
}

/*
 * 「裸面板」：工作台子 Tab 激活时撤掉内容区的背衬，向独立路由 /wecom/workbench 对齐。
 * 只动背景与投影，不动尺寸 / 圆角 / overflow ——
 * margin、高度、圆角裁剪链保持原样，切回其它子 Tab 时布局不会跳变。
 *
 * 20261022：撤背衬的范围只到卡片这一层，Tab 导航条不参与 ——
 * 原先这里还有一条 `.is-bare-pane :deep(.n-tabs-nav) { background: transparent }`，
 * 作用是把整块区域一起摊平，结果是 Tab 条与工作台内容糊在同一层画布上，
 * 视觉上「没有导航栏」；删掉后导航条回落到下方 `.chat-sub-tabs :deep(.n-tabs-nav)`
 * 的 rgb(var(--container-bg-color))：浅色主题就是白底，暗色主题是深容器底（44 44 46），
 * 与画布 --wecom-canvas（暗色 #151517）天然差一档，故暗色无需另写规则。
 */
.wecom-main.is-bare-pane {
  background: transparent;
  box-shadow: none;
}

/*
 * 暗色描边需要单独一条：scoped 编译后 html.dark .wecom-main 是「类+类+属性+元素」，
 * 特异性高于 .wecom-main.is-bare-pane（类+类+属性），
 * 只写上面那条压不住那圈 inset 描边，透明底上会留下一道无内容的矩形边框。
 */
html.dark .wecom-main.is-bare-pane {
  box-shadow: none;
}

/* ═══ 消息子 Tab 栏：naive-ui NTabs（type="line"）═══ */
/* 根容器：导航条 + 面板整体吃掉 wecom-main 的剩余高度，滚动交给各面板内部 */
.chat-sub-tabs {
  flex: 1;
  min-height: 0;
}

/* 导航条：保留原自研 Tab 栏的「容器底色 + 顶部圆角」。
   内缩从 nav 本身移到内部元素上 —— naive 的 line 类型在 nav 的两个子元素
   （scroll-content 与 suffix）上各画了 1px border-bottom，
   如果内缩挂在 nav 上，下划线两端就会各空出 12px，看起来像「线没画全」。
   原 .chat-sub-tab-bar 的 border-bottom 因此删除，否则两条线会叠成 2px。
   --container-bg-color 本身是主题变量（浅色 255 255 255 / 暗色 44 44 46），
   这一条同时管住普通子 Tab 与「裸面板」两种状态，所以不必再配 html.dark 版本；
   不能写成死白色，否则暗色下导航条会变成一块刺眼的白横幅。 */
.chat-sub-tabs :deep(.n-tabs-nav) {
  background: rgb(var(--container-bg-color));
  border-radius: var(--wecom-radius) var(--wecom-radius) 0 0;
  flex-shrink: 0;
}

/* Tab 文字区的左右内缩（12px，与侧栏卡片的外边距同值，整屏留白节奏才一致） */
.chat-sub-tabs :deep(.n-tabs-nav-scroll-content) {
  padding: 0 12px;
}

/* suffix 插槽（新建会话按钮）：默认带 16px 左内边距，与文字区内缩叠加后右侧留白过大 */
.chat-sub-tabs :deep(.n-tabs-nav__suffix) {
  padding-left: 0;
  padding-right: 12px;
}

/*
 * 面板容器：naive 的 .n-tabs-pane-wrapper 默认是 block + auto 高度，
 * 面板本身（.n-tab-pane）也就没有可伸展的父级 ——
 * 只给 .n-tab-pane 写 flex:1 是无效的（父级不是 flex 容器）。
 * 结果是内容区塌成「内容多高就多高」：聊天区只剩几行，往下翻要靠页面级滚动。
 * 这里把 pane-wrapper 改成 flex 列并吃掉剩余高度，高度链才真正贯通：
 *   .wecom-main(flex column) → .n-tabs(flex:1) → .n-tabs-pane-wrapper(flex:1)
 *   → .n-tab-pane(flex:1) → .chat-sub-content(height:100%)
 */
.chat-sub-tabs :deep(.n-tabs-pane-wrapper) {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

/* 面板：清掉 naive 的面板内边距，用 flex 列让内部组件按 .chat-sub-content 撑满剩余高度 */
.chat-sub-tabs :deep(.n-tab-pane) {
  flex: 1;
  min-height: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

/* Tab 标签：图标 + 文字 + 角标 */
.chat-sub-tab-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

/*
 * 20261022-只处理「工作台」这一个 Tab：选中时整块呈四角圆角的小胶囊。
 *
 * 为什么要连着底色一起给：naive 的 line 类型在选中态只改文字色与字重
 * （tabs/styles/index.cssr 的 line-type 分支里 .n-tabs-tab--active 只有 color / font-weight），
 * 元素本身没有底色也没有圆角 —— 单独写 border-radius 是看不见的。
 * 底色用 global.css 的次级填充 token --fill-2（浅色 rgb(247,248,250)、
 * 暗色 rgb(58,58,60)），叠在导航条的 rgb(var(--container-bg-color)) 上刚好差一档，
 * 两个主题都自动跟随，不写死色值。
 *
 * 为什么要补左右内缩：line 类型的 --n-tab-padding 是「10px 0」，左右为 0，
 * Tab 之间的间距全靠相邻的 .n-tabs-tab-pad 撑，直接铺底色会让色块紧贴图标和角标。
 * 这里只覆盖左右各 8px，纵向仍走 naive 的变量，所以 Tab 高度、下划线位置都不变。
 *
 * 为什么用 [data-name] 而不是 :nth-child：data-name 是 naive 自己写在 Tab 元素上的
 * 属性（Tabs.mjs 就是靠 querySelector([data-name=...]) 定位下划线的），
 * 语义明确、不受增减 Tab 的顺序影响，也保证其余三个 Tab 完全不动。
 *
 * 特异性够，不需要 !important：编译后是
 * .chat-sub-tabs[data-v-x] .n-tabs-tab[data-name=workbench].n-tabs-tab--active（4 类 + 2 属性），
 * 高于 naive 运行时的 .n-tabs--line-type .n-tabs-tab--active。
 */
.chat-sub-tabs :deep(.n-tabs-tab[data-name='workbench'].n-tabs-tab--active) {
  padding-right: 8px;
  padding-left: 8px;
  background: var(--fill-2);
  border-radius: var(--wecom-radius-sm);
}

/* 消息子Tab下的内容容器 */
:deep(.chat-sub-content) {
  flex: 1;
  min-height: 0;
  border-radius: 0 0 var(--wecom-radius) var(--wecom-radius) !important;
}

/* 子Tab角标（红底白字胶囊）：原来是绝对定位压在胶囊右上角，改为行内跟随文字 ——
   naive 的 .n-tabs-nav-scroll-wrapper 是 overflow:hidden，
   向上溢出 Tab 上沿的绝对定位角标会被直接裁掉。 */
.chat-sub-badge {
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #ef4444;
  color: #ffffff;
  font-size: 10px;
  font-weight: 600;
  border-radius: 8px;
  line-height: 16px;
  flex-shrink: 0;
  box-sizing: border-box;
  margin-left: 2px;
}
.chat-sub-badge.is-many {
  padding: 0 3px;
  font-size: 9px;
}

.chat-sub-actions {
  display: flex;
  gap: 4px;
}

.sub-action-btn {
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  border-radius: var(--wecom-radius-sm);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-2);
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.sub-action-btn:hover {
  background: var(--fill-3);
  color: rgb(var(--primary-color));
}

/* 20261022：图标尺寸（Iconify 的 svg 是 1em × 1em，靠 font-size 控制） */
.sub-action-btn .iconfont {
  font-size: 18px;
}

/* :focus-visible 只在键盘导航时画焦点环，鼠标点击后不留「常驻按下」态 */
.sub-action-btn:focus-visible {
  outline: 1px solid rgb(var(--primary-color));
  outline-offset: -1px;
}

/*
 * 原「确保 wecom-chat 跟在 sub-tab-bar 下面」规则（.wecom-main > .wecom-chat）
 * 在改成 NTabs 后已失效 —— WecomChat 现在挂在 .n-tab-pane 里，不再是 .wecom-main 的直接子元素。
 * 底部圆角改由上面的 :deep(.chat-sub-content) 统一负责（含工作台 / 通讯录 / 日程四个面板）。
 */

/* 通知特有样式 */
.notice-item {
  align-items: flex-start;
}

.notice-item-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  flex-shrink: 0;
}

.notice-title {
  font-size: 15px;
  font-weight: 600;
}

.notice-summary {
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.5;
  margin-bottom: 4px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>

<!--
  ═══ 全局：统一 wecom 内的滚动条表现（保留滚动能力）═══
  非 scoped，作用域由 .wecom-app 前缀限定，不会污染其他页面。

  20261022-从「全部隐藏」改为「6px 细滚动条」：
  原实现把 .wecom-app 内所有滚动条 width 置 0 且 display:none，
  后果是会话列表 / 通讯录 / 工作台里「下面还有内容」完全没有任何提示 ——
  用户只能靠盲滚才知道，这是「不像大厂」最直观的一条。
  隐藏轨道还会连带干掉 naive-ui NScrollbar 的 thumb（thumb 在轨道里），
  于是聊天消息区连 hover 提示都没有。

  改为业界通行的「细滚动条 + 轨道透明」：默认就是一道 6px 的浅灰滑块，
  鼠标悬停时加深，既不喧宾夺主，又明确传达「可滚动」。
-->
<style>
/* Firefox / IE / 旧 Edge */
.wecom-app,
.wecom-app * {
  scrollbar-width: thin;
  scrollbar-color: var(--fill-3) transparent;
}

/* Chrome / Edge / Safari 原生滚动条 */
.wecom-app::-webkit-scrollbar,
.wecom-app *::-webkit-scrollbar {
  width: 6px !important;
  height: 6px !important;
}

.wecom-app::-webkit-scrollbar-track,
.wecom-app *::-webkit-scrollbar-track {
  background: transparent;
}

.wecom-app::-webkit-scrollbar-thumb,
.wecom-app *::-webkit-scrollbar-thumb {
  background-color: var(--fill-3);
  border-radius: 3px;
}

.wecom-app *::-webkit-scrollbar-thumb:hover {
  background-color: var(--text-4);
}

/*
 * naive-ui NScrollbar 的模拟滚动条轨道（聊天消息区在用）：
 * 不再整条隐藏 —— 隐藏轨道会把 thumb 一起干掉，等于彻底没有滚动反馈。
 * 保留 naive-ui 自带的「悬停才出现滑块」行为，宽度沿用其默认值。
 */
</style>

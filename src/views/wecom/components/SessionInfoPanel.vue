<!--
  SessionInfoPanel - 右侧常驻的聊天对象信息卡片
  ----------------------------------------------------------------------
  按用户提供设计稿实现（企业微信/医联体风格）：
    - 头部：头像 + 名字 + 状态行（在线状态 | 职位 | ID）
    - 中部：浅色底彩色文字标签
    - 信息概况：蓝色左边框节标题 + 两列 label/value 布局，电话/邮箱可复制
    - 工作动态：蓝色左边框节标题 + 活动列表（静态数据）
    - 本月任务类别占比：环形图 + 图例（静态数据）
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NModal, NSwitch, useMessage } from 'naive-ui';
import { getImUserStatus } from '@/service/api/im-status';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { $t } from '@/locales';
import CarbonIcon from '@/components/icon/CarbonIcon.vue';
import AddGroupMemberDialog from '@/views/_business/im/im/components/AddGroupMemberDialog.vue';
import MyDevicesPanel from '@/views/_business/im/im/components/MyDevicesPanel.vue';
import { resolveImAvatarUrl } from '@/views/_business/im/im/utils/media-url';
import { sessionPeerId } from '@/views/_business/im/im/utils/im-ids';
import { fetchGroupMembers } from '../api';

interface SessionData {
  id?: string | number;
  sessionId?: string | number;
  groupId?: string;
  toUserId?: string;
  toUserName?: string;
  toUserPhoto?: string;
  name?: string;
  username?: string;
  userName?: string;
  userId?: string;
  type?: 'friend' | 'group' | string;
  sessionType?: 'friend' | 'group' | string;
  onlineStatus?: string;
  userState?: boolean | string;
  avatar?: string;
  avatarColor?: string;
  memberCount?: number | string;
  groupUserCount?: number | string;
  lastChatTime?: string;
  lastLoginTime?: string;
  loginTime?: string;
  createTime?: string;
  age?: number | string;
  dept?: string;
  department?: string;
  hospital?: string;
  companyName?: string;
  gender?: 'male' | 'female' | 'unknown' | string;
  position?: string;
  title?: string;
  jobTitle?: string;
  jobNo?: string;
  workNo?: string;
  employeeNo?: string;
  userNo?: string;
  phone?: string;
  mobile?: string;
  email?: string;
  tags?: string[];
}

interface Props {
  session: SessionData | null | undefined;
  visible?: boolean;
}

const props = withDefaults(defineProps<Props>(), { visible: true });
const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void;
  (e: 'close'): void;
}>();

/* ────────── 临时关闭状态 ────────── */
const collapsed = ref(false);
function closePanel() {
  collapsed.value = true;
  emit('close');
}

/**
 * 「实时状态与设备」弹框开关（20261022-chenweihua）
 * 这块内容原先常驻侧栏（.panel-section-devices），长期占掉一屏高度却极少用到，
 * 现改为点击头部在线状态（.hero-status）后才弹框展示。
 * 注意：弹框内不再提供「我的状态」下拉 —— 在线与否由 IM 长连接的实际状态决定，
 * 不允许手动设置（详见 MyDevicesPanel）。
 */
const devicesVisible = ref(false);

/* ────────── 工作动态（静态数据） ────────── */
const activities = [
  {
    id: 1,
    icon: 'document',
    bg: 'rgba(24,144,255,0.12)',
    color: '#1890FF',
    title: $t('wecom.actPublishReqDoc'),
    desc: $t('wecom.actPublishReqDocDesc'),
    time: $t('wecom.actTimeToday')
  },
  {
    id: 2,
    icon: 'task',
    bg: 'rgba(82,196,26,0.12)',
    color: '#52C41A',
    title: $t('wecom.actFinishResearch'),
    desc: $t('wecom.actFinishResearchDesc'),
    time: $t('wecom.actTimeToday')
  },
  {
    id: 3,
    icon: 'calendar',
    bg: 'rgba(250,140,22,0.12)',
    color: '#FAAD14',
    title: $t('wecom.actArrangeReview'),
    desc: $t('wecom.actArrangeReviewDesc'),
    time: $t('wecom.actTimeToday')
  }
];

/* ────────── 本月任务类别占比（静态数据） ────────── */
const taskStats = [
  { name: $t('wecom.taskMarketing'), count: 40, color: '#1890FF' },
  { name: $t('wecom.taskOpportunity'), count: 25, color: '#52C41A' },
  { name: $t('wecom.taskPostLoan'), count: 15, color: '#FAAD14' },
  { name: $t('wecom.taskCustom'), count: 12, color: '#F5222D' },
  { name: $t('wecom.taskOther'), count: 8, color: '#87E8DE' }
];
const taskTotal = computed(() => taskStats.reduce((sum, item) => sum + item.count, 0));

/* ────────── 派生属性 ────────── */
const isGroup = computed(() => {
  const t = String(props.session?.type || props.session?.sessionType || '').toLowerCase();
  return t === 'group';
});

const sessionName = computed(() => {
  const s = props.session;
  if (!s) return '';
  return s.name || s.toUserName || s.username || s.userName || '';
});

const avatarText = computed(() => {
  const n = sessionName.value;
  return n ? n.charAt(0) : '?';
});

const avatarStyle = computed(() => {
  const color = props.session?.avatarColor || 'rgb(var(--primary-color))';
  return { backgroundColor: color };
});

const memberCount = computed(() => props.session?.memberCount || props.session?.groupUserCount || 0);

const sessionIdText = computed(() => {
  const id = props.session?.sessionId || props.session?.id || '';
  return id ? String(id) : '—';
});

/** 侧栏在线态：优先拉 /fe/im/status，再回落会话字段 */
const peerLiveStatus = ref('');
const peerIdForStatus = computed(() => {
  if (isGroup.value || !props.session) return '';
  return sessionPeerId(props.session as any) || String(props.session.toUserId || props.session.userId || '');
});

watch(
  peerIdForStatus,
  async uid => {
    peerLiveStatus.value = '';
    if (!uid) return;
    try {
      const res = await getImUserStatus(uid);
      const data = (res as any)?.data || res;
      if (data?.status) peerLiveStatus.value = String(data.status);
    } catch {
      // 忽略网络失败，用会话缓存态
    }
  },
  { immediate: true }
);

const resolvedOnlineStatus = computed(() => {
  const s = props.session;
  if (!s || isGroup.value) return '';
  return peerLiveStatus.value || s.onlineStatus || (s.userState ? 'online' : 'offline') || 'offline';
});

const onlineClass = computed(() => {
  if (!props.session || isGroup.value) return '';
  return `online-${resolvedOnlineStatus.value || 'offline'}`;
});

const onlineLabel = computed(() => {
  if (!props.session || isGroup.value) return '';
  const online = resolvedOnlineStatus.value;
  const map: Record<string, string> = {
    online: $t('wecom.statusOnline'),
    busy: $t('wecom.statusBusy'),
    away: $t('wecom.statusAway'),
    offline: $t('wecom.statusOffline')
  };
  return map[String(online)] || String(online);
});

const deptText = computed(() => props.session?.dept || props.session?.department || '');
const titleText = computed(() => props.session?.title || props.session?.position || props.session?.jobTitle || '');
const phoneText = computed(() => props.session?.phone || props.session?.mobile || '');
const emailText = computed(() => props.session?.email || '');

const emptyOrDash = (val: string | undefined | null) => val?.trim() || '—';

/* ────────── 复制到剪贴板 ────────── */
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // 剪贴板不可用时静默失败（如非安全上下文）
  }
}

/* ────────── 群聊信息（微信群风格） ────────── */
const store = useSystemDesignStore();
const message = useMessage();

/** 群成员展示模型 */
interface GroupMemberView {
  id: string;
  name: string;
  avatar: string;
  color: string;
}

/** 群 ID：优先 groupId，其次用会话 peerId 兜底（新建的本地群会话只有 sessionId） */
const groupId = computed(() => {
  if (!props.session) return '';
  return String(props.session.groupId || sessionPeerId(props.session as any) || '');
});

/** 群成员（最多展示 19 个，第 20 格固定为「添加」） */
const groupMembers = ref<GroupMemberView[]>([]);
const visibleGroupMembers = computed(() => groupMembers.value.slice(0, 19));
/** 已存在成员 ID（传给添加成员弹窗做去重，computed 避免每次渲染新建数组） */
const existingMemberIds = computed(() => groupMembers.value.map(m => m.id));

/** 添加群成员弹窗 */
const addMemberVisible = ref(false);

/** 重要消息仍然通知（本地偏好，群维度暂未接后端） */
const importantNotify = ref(false);

/** 成员头像底色：按名称哈希取色，保证同一个人颜色稳定 */
const AVATAR_COLORS = ['#1485FF', '#FA5151', '#FF8C00', '#9C27B0', '#1AAD19', '#B47AEC', '#6F4F28'];
function avatarColorOf(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) % 997;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

/** 拉取群成员；非群聊或群 ID 为空时直接清空 */
async function loadGroupMembers() {
  const gid = groupId.value;
  if (!isGroup.value || !gid) {
    groupMembers.value = [];
    return;
  }
  try {
    const res: any = await fetchGroupMembers(gid);
    const body: any = res?.data ?? res;
    const raw: any[] = Array.isArray(body) ? body : (body?.list ?? body?.data ?? []);
    groupMembers.value = raw
      .map((m: any) => {
        const id = String(m.userId ?? m.id ?? '');
        const name = m.userName || m.name || m.nickname || '群成员';
        return {
          id,
          name,
          avatar: resolveImAvatarUrl(m.userAvatar || m.avatar || m.photo || ''),
          color: avatarColorOf(name)
        };
      })
      .filter(m => m.id);
  } catch {
    groupMembers.value = [];
  }
}

/** 群切换时重新拉成员（只在群聊时请求，单聊零开销） */
watch(
  () => [isGroup.value, groupId.value, props.session?.sessionId] as const,
  () => {
    void loadGroupMembers();
  },
  { immediate: true }
);

/** 添加成员成功后刷新成员列表 */
function onMembersAdded() {
  void loadGroupMembers();
}

/** 消息免打扰开关（复用系统会话的免打扰接口，群聊同样生效） */
const muteOn = computed(() => Boolean((props.session as any)?.notDisturb || (props.session as any)?.isDisturb));
const muteLoading = ref(false);
async function toggleGroupMute(value: boolean) {
  const sid = String(props.session?.sessionId || props.session?.id || groupId.value || '');
  if (!sid) return;
  muteLoading.value = true;
  try {
    await store.setMessageIsDisturb({ id: sid, isDisturb: value });
  } catch {
    message.error($t('wecom.groupMuteFailed'));
  } finally {
    muteLoading.value = false;
  }
}

/** 头像加载失败时隐藏 img，露出底下的姓名首字（不显示破图） */
function hideBrokenGroupAvatar(e: Event) {
  const img = e.target as HTMLImageElement;
  img.style.display = 'none';
}

/** 群应用入口（展示型，交互后续接入具体业务） */
const groupApps = computed(() => [
  { key: 'files', label: $t('wecom.groupAppFiles'), icon: 'folder', bg: 'rgba(24,144,255,0.12)', color: '#1890FF' },
  { key: 'album', label: $t('wecom.groupAppAlbum'), icon: 'image', bg: 'rgba(82,196,26,0.12)', color: '#52C41A' },
  {
    key: 'highlights',
    label: $t('wecom.groupAppHighlights'),
    icon: 'star-filled',
    bg: 'rgba(250,140,22,0.12)',
    color: '#FAAD14'
  },
  { key: 'flash', label: $t('wecom.groupAppFlash'), icon: 'flash', bg: 'rgba(156,39,176,0.12)', color: '#9C27B0' }
]);
</script>

<template>
  <div v-if="visible && session && !collapsed" class="session-info-panel">
    <!-- 右上角关闭按钮（临时收起整个信息卡片） -->
    <button type="button" class="panel-close-btn" :title="$t('wecom.closeInfoCard')" @click="closePanel">
      <CarbonIcon name="close" :size="14" />
    </button>

    <!-- 群聊：微信群风格信息（群成员 / 群资料 / 群应用 / 消息设置） -->
    <template v-if="isGroup">
      <div class="gp-section">
        <div class="gp-section-title">{{ $t('wecom.groupMembersTitle') }}</div>
        <div class="gp-member-grid">
          <div v-for="m in visibleGroupMembers" :key="m.id" class="gp-member">
            <div class="gp-avatar" :style="{ backgroundColor: m.color }">
              <span class="gp-avatar-text">{{ m.name.charAt(0) }}</span>
              <img v-if="m.avatar" :src="m.avatar" :alt="m.name" class="gp-avatar-img" @error="hideBrokenGroupAvatar" />
            </div>
            <span class="gp-member-name">{{ m.name }}</span>
          </div>
          <button type="button" class="gp-member gp-member-add" @click="addMemberVisible = true">
            <span class="gp-avatar gp-add-avatar"><CarbonIcon name="add" :size="16" /></span>
            <span class="gp-member-name">{{ $t('wecom.groupMemberAdd') }}</span>
          </button>
        </div>
        <button type="button" class="gp-more" @click="addMemberVisible = true">
          <span>{{ $t('wecom.groupMoreMembers') }}</span>
          <span v-if="memberCount" class="gp-more-count">({{ memberCount }})</span>
          <CarbonIcon name="chevron-right" :size="12" />
        </button>
      </div>

      <div class="gp-section gp-rows">
        <div class="gp-row">
          <span class="gp-row-label">{{ $t('wecom.groupNameLabel') }}</span>
          <span class="gp-row-value">{{ sessionName }}</span>
        </div>
        <div class="gp-row">
          <span class="gp-row-label">{{ $t('wecom.groupQrCode') }}</span>
          <span class="gp-row-value">—</span>
        </div>
        <div class="gp-row">
          <span class="gp-row-label">{{ $t('wecom.groupNotice') }}</span>
          <span class="gp-row-value">{{ $t('wecom.groupNoticeEmpty') }}</span>
        </div>
      </div>

      <div class="gp-section">
        <div class="gp-section-title">{{ $t('wecom.groupApps') }}</div>
        <div class="gp-apps">
          <div v-for="app in groupApps" :key="app.key" class="gp-app">
            <span class="gp-app-icon" :style="{ backgroundColor: app.bg, color: app.color }">
              <CarbonIcon :name="app.icon" :size="16" />
            </span>
            <span>{{ app.label }}</span>
          </div>
        </div>
      </div>

      <div class="gp-section gp-rows">
        <div class="gp-row">
          <span class="gp-row-label">{{ $t('wecom.groupMute') }}</span>
          <NSwitch :value="muteOn" :loading="muteLoading" size="small" @update:value="toggleGroupMute" />
        </div>
        <div class="gp-row">
          <span class="gp-row-label">{{ $t('wecom.groupRemindWay') }}</span>
          <span class="gp-row-value">{{ $t('wecom.groupRemindAll') }}</span>
        </div>
        <div class="gp-row">
          <span class="gp-row-label">{{ $t('wecom.groupImportantNotify') }}</span>
          <NSwitch v-model:value="importantNotify" size="small" />
        </div>
      </div>

      <AddGroupMemberDialog
        v-model:visible="addMemberVisible"
        :group-id="groupId"
        :existing-member-ids="existingMemberIds"
        @success="onMembersAdded"
      />
    </template>

    <!-- 单聊：个人信息头部（头像在左，信息在右） -->
    <div v-if="!isGroup" class="panel-hero">
      <div class="avatar" :style="avatarStyle">
        {{ avatarText }}
      </div>
      <div class="hero-info">
        <div class="hero-name">{{ sessionName }}</div>
        <div class="hero-status-line">
          <!-- 20261022：在线状态改为可点击 —— 点击后弹框展示「实时状态与设备」；状态本身只读，不可手动设置 -->
          <span
            class="hero-status is-clickable"
            :class="onlineClass"
            :title="$t('wecom.viewRealtimeStatus')"
            @click="devicesVisible = true"
          >
            <span class="status-dot" />
            <span class="status-label">{{ onlineLabel }}</span>
          </span>
          <span class="hero-divider">|</span>
          <span>{{ titleText || '—' }}</span>
          <span class="hero-divider">|</span>
          <span>ID: {{ sessionIdText }}</span>
        </div>
      </div>
    </div>

    <!-- 标签行（浅色底 + 彩色文字，仅单聊） -->
    <div v-if="!isGroup" class="panel-tags">
      <span class="tag tag-blue">{{ $t('wecom.tagProductDept') }}</span>
      <span class="tag tag-pink">{{ $t('wecom.tagDesigner') }}</span>
      <span class="tag tag-orange">{{ $t('wecom.tagAge') }}</span>
    </div>

    <!-- 信息概况（仅单聊） -->
    <div v-if="!isGroup" class="panel-section">
      <div class="section-title">{{ $t('wecom.infoOverview') }}</div>
      <div class="section-grid">
        <div class="grid-row">
          <span class="grid-label">{{ $t('wecom.dept') }}</span>
          <span class="grid-value">{{ emptyOrDash(deptText) }}</span>
        </div>
        <div class="grid-row">
          <span class="grid-label">{{ $t('wecom.position') }}</span>
          <span class="grid-value">{{ emptyOrDash(titleText) }}</span>
        </div>
        <div class="grid-row">
          <span class="grid-label">{{ $t('wecom.directLeader') }}</span>
          <span class="grid-value">—</span>
        </div>
        <div class="grid-row">
          <span class="grid-label">{{ $t('wecom.phone') }}</span>
          <span class="grid-value">
            {{ emptyOrDash(phoneText) }}
            <button
              v-if="phoneText"
              type="button"
              class="copy-btn"
              :title="$t('wecom.copyPhone')"
              @click="copyText(phoneText)"
            >
              <CarbonIcon name="copy" :size="12" />
            </button>
          </span>
        </div>
        <div class="grid-row">
          <span class="grid-label">{{ $t('wecom.email') }}</span>
          <span class="grid-value">
            {{ emptyOrDash(emailText) }}
            <button
              v-if="emailText"
              type="button"
              class="copy-btn"
              :title="$t('wecom.copyEmail')"
              @click="copyText(emailText)"
            >
              <CarbonIcon name="copy" :size="12" />
            </button>
          </span>
        </div>
      </div>
    </div>

    <!-- 工作动态（仅单聊） -->
    <div v-if="!isGroup" class="panel-section">
      <div class="section-title section-title-flex">
        <span>{{ $t('wecom.workActivity') }}</span>
        <span class="section-more">{{ $t('wecom.viewAll') }}</span>
      </div>
      <div class="activity-list">
        <div v-for="item in activities" :key="item.id" class="activity-item">
          <div class="activity-icon" :style="{ backgroundColor: item.bg, color: item.color }">
            <CarbonIcon :name="item.icon" :size="14" />
          </div>
          <div class="activity-body">
            <div class="activity-title">{{ item.title }}</div>
            <div class="activity-desc">{{ item.desc }}</div>
          </div>
          <div class="activity-time">{{ item.time }}</div>
        </div>
      </div>
    </div>

    <!-- 本月任务类别占比（仅单聊） -->
    <div v-if="!isGroup" class="panel-section">
      <div class="section-title">{{ $t('wecom.taskCategoryRatio') }}</div>
      <div class="task-stats">
        <div class="donut-wrap">
          <div class="donut" />
          <div class="donut-center">
            <div class="donut-total-label">{{ $t('wecom.taskTotal') }}</div>
            <div class="donut-total-num">{{ taskTotal }}</div>
          </div>
        </div>
        <div class="donut-legend">
          <div v-for="item in taskStats" :key="item.name" class="legend-row">
            <span class="legend-dot" :style="{ backgroundColor: item.color }" />
            <span class="legend-name">{{ item.name }}</span>
            <span class="legend-num">{{ item.count }}</span>
          </div>
        </div>
      </div>
    </div>

    <!--
      「实时状态与设备」弹框（20261022）：
      点击头部在线状态后打开。MyDevicesPanel 用 naive 默认的 display-directive="if"，
      每次打开都会重新挂载 → 组件内 onMounted 的设备列表请求即为最新数据，无需额外刷新逻辑。
    -->
    <NModal
      v-model:show="devicesVisible"
      preset="card"
      :title="$t('wecom.realtimeStatus')"
      :style="{ width: '420px', maxWidth: '92vw' }"
    >
      <MyDevicesPanel />
    </NModal>
  </div>
</template>

<style scoped>
/* ─── 容器：融入 chat-main 背景，四边 1px 描边 ─── */
.session-info-panel {
  position: relative; /* 为折叠按钮提供定位上下文 */
  width: 320px;
  flex-shrink: 0;
  background: transparent;
  margin: 0 8px 0 0;
  padding-left: 12px;
  /* 20261022：原「仅左边框」扩为四边 1px 实线，面板边界才闭合。
     颜色跟着主题走：--line-color 在暗色卡片底(rgb(44,44,46))上的合成值约 #464647，
     与实测目标色一致；浅色主题下落到 rgba(0,0,0,.08)，不会出现深黑框。
     顺带替换掉写死的 #e4e7ed —— 它不随主题切换，暗色下偏亮。 */
  border: 1px solid var(--line-color);
  display: flex;
  flex-direction: column;
  font-size: 13px;
  align-self: stretch;
  height: auto;
  overflow-y: auto;
}

/* ─── 右上角关闭按钮 ─── */
.panel-close-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 22px;
  height: 22px;
  border-radius: 4px;
  border: none;
  background: transparent;
  color: var(--text-3);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  z-index: 10;
  transition:
    background 0.15s ease,
    color 0.15s ease;
}
.panel-close-btn:hover {
  background: #ff4d4f;
  color: #ffffff;
}
.panel-close-btn:active {
  transform: scale(0.92);
}

/* ─── 头部：头像在左，信息在右（节省行） ─── */
.panel-hero {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 12px 10px;
  flex-shrink: 0;
}

.avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 20px;
  font-weight: 600;
  flex-shrink: 0;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
}

.hero-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hero-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  letter-spacing: 0.3px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 状态行：在线状态 | 职位 | ID */
.hero-status-line {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
  color: var(--text-3);
}

.hero-status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

/*
 * 在线状态可点击（20261022）：点击后弹框展示「实时状态与设备」。
 * hover 只加浅底色 + 指针，不改文字颜色 —— 各状态色由下面 .online-xxx 规则决定，
 * 若在这里覆盖 color 会把「在线绿 / 忙碌红 / 离石灰」统一刷成同一个颜色。
 */
.hero-status.is-clickable {
  cursor: pointer;
  padding: 1px 4px;
  margin: -1px -4px;
  border-radius: 4px;
  transition: background-color 0.15s ease;
}
.hero-status.is-clickable:hover {
  background: var(--fill-3, #f2f3f5);
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #52c41a;
}
.online-busy .status-dot {
  background: #ff4d4f;
}
.online-away .status-dot {
  background: #faad14;
}
.online-offline .status-dot {
  background: #bfbfbf;
}

/**
 * 20261016-状态文字跟随圆点变色。
 * 原先只给 .status-dot 按状态上了色，文字仍继承父级 .hero-status-line 的
 * var(--text-3) 灰色 —— 圆点是绿的、字是灰的，在线/离线看起来没有区别。
 * 这里让文字与圆点用同一套色板（online 沿用微信绿 #07c160，与聊天头部保持一致）。
 */
.online-busy,
.online-busy .status-label {
  color: #ff4d4f;
}
.online-away,
.online-away .status-label {
  color: #faad14;
}
.online-offline,
.online-offline .status-label {
  color: #bfbfbf;
}
.online-online,
.online-online .status-label {
  color: #07c160;
}

.hero-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.hero-divider {
  color: #d9d9d9;
}

/* ─── 标签行（浅色底 + 彩色文字） ─── */
.panel-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0 14px 12px;
  align-items: center;
  flex-shrink: 0;
}

.tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.6;
}
.tag-blue {
  background: #e6f7ff;
  color: #1890ff;
}
.tag-pink {
  background: #fff0f6;
  color: #eb2f96;
}
.tag-orange {
  background: #fff7e6;
  color: #fa8c16;
}

/* ─── 区块（信息概况 / 工作动态 / 任务占比） ─── */
.panel-section {
  padding: 10px 14px;
  border-top: 1px solid var(--line-color);
}

/* 节标题：蓝色左边框 */
.section-title {
  display: inline-flex;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  border-left: 4px solid #1890ff;
  padding-left: 8px;
  margin-bottom: 10px;
}

.section-title-flex {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.section-more {
  font-size: 12px;
  font-weight: 400;
  color: #1890ff;
  cursor: pointer;
}
.section-more:hover {
  text-decoration: underline;
}

/* 信息概况：两列布局 */
.section-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.grid-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12.5px;
  line-height: 1.6;
}

.grid-label {
  color: var(--text-3);
  flex-shrink: 0;
}

.grid-value {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--text-1);
  text-align: right;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 190px;
}

/* 复制按钮 */
.copy-btn {
  width: 18px;
  height: 18px;
  border: none;
  border-radius: 3px;
  background: transparent;
  color: var(--text-3);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  flex-shrink: 0;
  transition:
    background 0.15s ease,
    color 0.15s ease;
}
.copy-btn:hover {
  background: #e6f7ff;
  color: #1890ff;
}

/* 工作动态：活动列表 */
.activity-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.activity-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.activity-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.activity-body {
  flex: 1;
  min-width: 0;
}

.activity-title {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-1);
  line-height: 1.5;
}

.activity-desc {
  font-size: 11.5px;
  color: var(--text-3);
  line-height: 1.5;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.activity-time {
  font-size: 11px;
  color: var(--text-4);
  flex-shrink: 0;
  margin-top: 2px;
}

/* 本月任务类别占比：环形图 + 图例 */
.task-stats {
  display: flex;
  align-items: center;
  gap: 16px;
}

.donut-wrap {
  position: relative;
  width: 110px;
  height: 110px;
  flex-shrink: 0;
}

/* 环形图：conic-gradient 分段 + 中间镂空 */
.donut {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: conic-gradient(#1890ff 0% 40%, #52c41a 40% 65%, #faad14 65% 80%, #f5222d 80% 92%, #87e8de 92% 100%);
  -webkit-mask: radial-gradient(circle, transparent 58%, #000 59%);
  mask: radial-gradient(circle, transparent 58%, #000 59%);
}

.donut-center {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.donut-total-label {
  font-size: 11px;
  color: var(--text-3);
}

.donut-total-num {
  font-size: 22px;
  font-weight: 700;
  color: var(--text-1);
  line-height: 1.2;
}

.donut-legend {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

.legend-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}

.legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex-shrink: 0;
}

.legend-name {
  color: #595959;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.legend-num {
  color: var(--text-1);
  font-weight: 500;
}

/* ─── 群聊信息（微信群风格） ─── */
.gp-section {
  /* 左侧留白由容器 padding-left 提供，这里只补右侧，避免内容贴住描边 */
  padding: 12px 12px 12px 0;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.06));
}

.gp-section:last-of-type {
  border-bottom: none;
}

.gp-section-title {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 10px;
}

/* 群成员九宫格：4 列，头像 + 昵称 */
.gp-member-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px 6px;
}

.gp-member {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 0;
  padding: 0;
  border: none;
  background: transparent;
  cursor: default;
  font-family: inherit;
}

.gp-member-add {
  cursor: pointer;
}

.gp-avatar {
  position: relative;
  width: 40px;
  height: 40px;
  border-radius: 6px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 15px;
  font-weight: 500;
  flex-shrink: 0;
}

.gp-avatar-text {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 头像图片盖在姓名首字上，加载失败时隐藏、露出底色首字 */
.gp-avatar-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  z-index: 1;
}

.gp-add-avatar {
  background: #f2f4f7;
  color: var(--text-3, #999);
}

.gp-member-name {
  width: 100%;
  font-size: 11px;
  color: var(--text-2, #666);
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 更多群成员 */
.gp-more {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 100%;
  margin-top: 10px;
  padding: 6px 0 0;
  border: none;
  background: transparent;
  cursor: pointer;
  font-size: 12px;
  color: var(--text-3, #999);
  font-family: inherit;
}

.gp-more:hover {
  color: rgb(var(--primary-color));
}

.gp-more-count {
  margin-left: 2px;
}

/* 群资料/设置行 */
.gp-rows {
  display: flex;
  flex-direction: column;
}

.gp-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 32px;
  font-size: 12.5px;
}

.gp-row-label {
  color: var(--text-2, #666);
  flex-shrink: 0;
}

.gp-row-value {
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: right;
}

/* 群应用 4 宫格 */
.gp-apps {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px 4px;
}

.gp-app {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--text-2, #666);
}

.gp-app-icon {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>

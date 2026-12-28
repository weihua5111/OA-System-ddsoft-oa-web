<!--
  SessionInfoPanel - 右侧常驻的聊天对象信息卡片
  按用户提供设计稿实现（企业微信/医联体风格）：
    - 头部：头像 + 名字 + 状态行（在线状态 | 职位 | 对方用户ID）
    - 信息概况：蓝色左边框节标题 + 两列 label/value 布局，电话/邮箱可复制
    - 群聊：群名称 / 群公告 / 群文件夹 / 群应用 / 消息设置 / 退群
  20261204-chenweihua：原稿里的「标签行 / 工作动态 / 本月任务类别占比 / 直属领导 / 群二维码」
  都是写死的演示数据，与真实聊天对象无关，已移除，只保留可核实的真实资料。
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NInput, NModal, NPopconfirm, NSwitch, useMessage } from 'naive-ui';
import { encodeData, rendererRect } from 'beautify-qrcode';
import { getImUserStatus } from '@/service/api/im-status';
import { addBlacklist, checkBlacklist, removeBlacklist } from '@/service/api/im-social';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { formatDateTime } from '@/utils/format';
import { safeOpenUrl } from '@/utils/safeUrl';
import { $t } from '@/locales';
import CarbonIcon from '@/components/icon/CarbonIcon.vue';
import AddGroupMemberDialog from '@/views/_business/im/im/components/AddGroupMemberDialog.vue';
import MyDevicesPanel from '@/views/_business/im/im/components/MyDevicesPanel.vue';
import { buildGroupInviteLink } from '@/views/_business/im/im/utils/im-deeplink';
import { resolveImAvatarUrl, resolveImStaticUrl } from '@/views/_business/im/im/utils/media-url';
import { sessionPeerId } from '@/views/_business/im/im/utils/im-ids';
import { getCurrentUserId } from '@/views/_business/im/im/utils/user-cache';
import {
  fetchAnnouncementList,
  fetchBackfillGroupFiles,
  fetchCreateGroupInvite,
  fetchDeleteAnnouncement,
  fetchDisbandGroup,
  fetchGroupFiles,
  fetchGroupInfo,
  fetchGroupMembers,
  fetchLeaveGroup,
  fetchMarkAnnouncementRead,
  fetchPublishAnnouncement,
  fetchRemoveGroupMember,
  fetchSetGroupAllMute,
  fetchSetGroupMute,
  fetchSetGroupRole,
  fetchTransferGroupOwner,
  fetchUpdateGroup
} from '../api';
import type { GroupFileItem } from '../types/im';

interface SessionData {
  id?: string | number;
  sessionId?: string | number;
  groupId?: string;
  toUserId?: string;
  toUserName?: string;
  toUserPhoto?: string;
  userPhoto?: string;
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
  /** 20261228-chenweihua：嵌入右侧分段面板时隐藏自身关闭按钮（改由顶部分段器切换） */
  hideClose?: boolean;
}

const props = withDefaults(defineProps<Props>(), { visible: true, hideClose: false });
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

/* ────────── 工作动态 / 本月任务占比 ──────────
 * 20261204-chenweihua：这两块以及头部标签行原先是写死的演示数据（产品部/设计师/年龄、
 * 三条固定动态、固定占比），与实际聊天对象无关，已整体移除，面板只保留可核实的真实资料。
 */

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

/**
 * 单聊对端用户 ID。
 * 20261204-chenweihua：头部「ID」要展示对方用户 ID，而不是会话键（如 1_211859… 的拼接串）。
 */
const peerUserId = computed(() => {
  const s = props.session;
  if (!s || isGroup.value) return '';
  return String(sessionPeerId(s as any) || s.toUserId || s.userId || '');
});

/**
 * 单聊头像地址。
 * sys_user.avatar 是 bigint 附件 ID，不是 URL；只有路径/完整链接才当图片渲染，
 * 其余（空值、纯数字）继续用姓名首字色块，避免出现破图。
 */
const avatarUrl = computed(() => {
  const raw = String(props.session?.toUserPhoto || props.session?.userPhoto || '').trim();
  return /^(https?:\/\/|\/)/.test(raw) ? resolveImAvatarUrl(raw) : '';
});

/** 头像图片加载失败时退回首字色块 */
const avatarLoadFailed = ref(false);
watch(
  () => avatarUrl.value,
  () => {
    avatarLoadFailed.value = false;
  }
);

const avatarStyle = computed(() => {
  const color = props.session?.avatarColor || 'rgb(var(--primary-color))';
  return { backgroundColor: color };
});

const memberCount = computed(() => props.session?.memberCount || props.session?.groupUserCount || 0);

/** 头部展示的用户标识：单聊为对端用户 ID（原先是会话键，看不出是谁） */
const sessionIdText = computed(() => peerUserId.value || '—');

/** 侧栏在线态：优先拉 /fe/im/status，再回落会话字段 */
const peerLiveStatus = ref('');
const peerIdForStatus = computed(() => (isGroup.value ? '' : peerUserId.value));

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

/* ────────── 单聊隐私：拉黑（20261206-chenweihua） ──────────
 * 拉黑后对方发来的单聊消息会被后端拒收（提示「对方拒收了你的消息」），群聊不受影响。
 * 状态按对端用户ID随会话切换重新查询，避免切换会话后按钮沿用上一个用户的状态。
 */
const blocked = ref(false);
const blockLoading = ref(false);

watch(
  peerIdForStatus,
  async uid => {
    blocked.value = false;
    if (!uid) return;
    try {
      const res: any = await checkBlacklist(uid);
      // flatRequest 断网/超时只会 resolve 成 { data: null, error }，必须显式判定
      if (res?.error) return;
      blocked.value = Boolean(res?.data ?? res);
    } catch {
      // 查询失败按「未拉黑」展示，不阻断面板其余内容
    }
  },
  { immediate: true }
);

/** 拉黑 / 解除拉黑（按钮状态由 blocked 决定，请求期间禁用防重复点击） */
async function toggleBlock() {
  const uid = peerIdForStatus.value;
  if (!uid || blockLoading.value) return;
  blockLoading.value = true;
  const next = !blocked.value;
  try {
    const res: any = next ? await addBlacklist(uid) : await removeBlacklist(uid);
    if (res?.error) throw res.error;
    blocked.value = next;
    message.success(next ? $t('wecom.blockSuccess') : $t('wecom.unblockSuccess'));
  } catch (err: any) {
    // 后端 R.fail 的文案在 response.data.msg；err.message 只是 flatRequest 的通用英文串
    message.error(err?.response?.data?.msg || (next ? $t('wecom.blockFailed') : $t('wecom.unblockFailed')));
  } finally {
    blockLoading.value = false;
  }
}

/** 群成员展示模型 */
interface GroupMemberView {
  id: string;
  name: string;
  avatar: string;
  color: string;
  /** 群内角色：1-群主 2-管理员 3-普通成员 */
  position: string;
  /** 是否被禁言 */
  isEstoppel: boolean;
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

/**
 * 群二维码弹窗开关。
 * 声明在切群 watch（immediate）之前：切群时要先关掉上一个群的二维码弹窗，
 * 否则会在新群的资料卡上展示旧群的邀请链接。
 */
const inviteVisible = ref(false);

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
          color: avatarColorOf(name),
          position: String(m.position ?? '3'),
          isEstoppel: Boolean(m.isEstoppel ?? m.estoppel)
        };
      })
      .filter(m => m.id);
  } catch {
    groupMembers.value = [];
  }
}

/** 群详情：除了群应用/群文件夹，还带群名称与全员禁言状态，改名/开关后无需刷新页面即可回显 */
const groupInfo = ref<{
  groupName?: string;
  appListJson?: string;
  folderId?: string;
  folderName?: string;
  allMuted?: boolean;
}>({});

/** 拉取群详情；非群聊或群 ID 为空时清空 */
async function loadGroupInfo() {
  const gid = groupId.value;
  if (!isGroup.value || !gid) {
    groupInfo.value = {};
    return;
  }
  try {
    const res: any = await fetchGroupInfo(gid);
    const body: any = res?.data ?? res;
    groupInfo.value = body && typeof body === 'object' ? body : {};
  } catch {
    groupInfo.value = {};
  }
}

/* ────────── 群公告 ────────── */

/** 群公告列表（后端倒序，第一条即最新公告） */
const announcements = ref<
  {
    id: string;
    content: string;
    publisherName: string;
    publishTime: string;
    isRead: boolean;
    readCount: number;
  }[]
>([]);
const latestAnnouncement = computed(() => announcements.value[0] || null);

/** 发布公告弹窗状态 */
const noticeVisible = ref(false);
const noticeContent = ref('');
const noticeSubmitting = ref(false);

/** 拉取群公告列表 */
async function loadAnnouncements() {
  const gid = groupId.value;
  if (!isGroup.value || !gid) {
    announcements.value = [];
    return;
  }
  try {
    const res: any = await fetchAnnouncementList(gid);
    const body: any = res?.data ?? res;
    const raw: any[] = Array.isArray(body) ? body : (body?.list ?? []);
    announcements.value = raw
      .filter(item => item && item.content)
      .map(item => ({
        id: String(item.id ?? ''),
        content: String(item.content),
        publisherName: item.publisherName || '',
        publishTime: item.publishTime || '',
        isRead: Boolean(item.isRead),
        readCount: Number(item.readCount) || 0
      }));
    // 面板已展示最新公告，视为已读：失败不影响面板加载，成功后本地回填已读人数
    const latest = announcements.value[0];
    if (latest && !latest.isRead) {
      fetchMarkAnnouncementRead(gid, latest.id)
        .then(() => {
          latest.isRead = true;
          latest.readCount += 1;
        })
        .catch(() => undefined);
    }
  } catch {
    announcements.value = [];
  }
}

/** 打开公告编辑弹窗（有公告时回填内容，便于修改后重新发布） */
function openNoticeEditor() {
  noticeContent.value = latestAnnouncement.value?.content || '';
  noticeVisible.value = true;
}

/** 提交群公告 */
async function submitAnnouncement() {
  const gid = groupId.value;
  const content = noticeContent.value.trim();
  if (!gid) return;
  if (!content) {
    message.warning($t('wecom.groupNoticeRequired'));
    return;
  }
  noticeSubmitting.value = true;
  try {
    await fetchPublishAnnouncement(gid, content);
    message.success($t('wecom.groupNoticePublished'));
    noticeVisible.value = false;
    noticeContent.value = '';
    await loadAnnouncements();
  } catch (err: any) {
    message.error(err?.message || $t('wecom.groupNoticePublishFailed'));
  } finally {
    noticeSubmitting.value = false;
  }
}

/* ────────── 群公告历史（20261206-chenweihua） ──────────
 * 后端早已提供 list/detail/read/delete，但面板只展示最新一条，
 * 旧公告既看不到也删不掉。这里补上「全部公告」入口：
 *   · 所有群成员可查看历史（内容 / 发布人 / 时间 / 已读数 / 自己是否已读）
 *   · 群主、管理员可删除（后端按公告所属群再校验一次权限）
 */

/** 公告历史弹窗开关 */
const noticeHistoryVisible = ref(false);
/** 正在删除的公告ID（用于禁用按钮，防止重复点击） */
const noticeDeletingId = ref('');

/** 打开公告历史：立即展示已加载的数据，同时刷新一次保证是最新 */
function openNoticeHistory() {
  noticeHistoryVisible.value = true;
  loadAnnouncements().catch(() => undefined);
}

/** 删除公告：成功后重新拉取列表，最新公告被删时面板同步回退 */
async function removeAnnouncement(id: string) {
  if (!id) return;
  noticeDeletingId.value = id;
  try {
    const res: any = await fetchDeleteAnnouncement(id);
    // flatRequest 对断网/超时只返回 error 而不抛错，必须显式判定，
    // 否则会提示「已删除」但列表未变，用户会反复点击
    if (res?.error) throw res.error;
    message.success($t('wecom.groupNoticeDeleted'));
    await loadAnnouncements();
  } catch (err: any) {
    message.error(err?.message || $t('wecom.groupNoticeDeleteFailed'));
  } finally {
    noticeDeletingId.value = '';
  }
}

/* ────────── 群成员管理（角色 / 禁言 / 移出 / 转让群主） ────────── */
/** 当前登录用户ID（模块内缓存，模板里直接比较，避免重复读取） */
const currentUserId = getCurrentUserId();
/** 当前用户在该群中的角色（不在成员列表里则为空） */
const myMember = computed(() => groupMembers.value.find(m => m.id === currentUserId));
/** 只有群主(1)/管理员(2)才能移除成员与发布公告，和后端权限保持一致 */
const canManageGroup = computed(() => {
  const pos = myMember.value?.position;
  return pos === '1' || pos === '2';
});
/** 是否群主（转让群主、解散群聊、回填群文件仅群主可用） */
const isGroupOwner = computed(() => myMember.value?.position === '1');

/** 群名称：优先用接口回填的新名称，改名前回退到会话名称 */
const groupDisplayName = computed(() => groupInfo.value.groupName || sessionName.value);

/** 正在移除的成员ID（用于按钮 loading，防止重复点击） */
const removingId = ref('');
/** 成员操作弹窗状态（点击成员头像打开） */
const memberActionsVisible = ref(false);

/** 移除群成员 */
async function removeMember(member: GroupMemberView) {
  const gid = groupId.value;
  if (!gid || removingId.value) return;
  removingId.value = member.id;
  try {
    await fetchRemoveGroupMember(gid, member.id);
    message.success($t('wecom.groupMemberRemoved'));
    memberActionsVisible.value = false;
    await loadGroupMembers();
  } catch (err: any) {
    message.error(err?.message || $t('wecom.groupMemberRemoveFailed'));
  } finally {
    removingId.value = '';
  }
}

/* ── 成员操作弹窗：点击成员头像打开，按权限过滤可操作项 ── */
const selectedMember = ref<GroupMemberView | null>(null);
/** 操作请求进行中，避免重复点击 */
const memberActionLoading = ref(false);

/** 移除当前选中成员（模板里 ref 自动解包后可能为 null，这里统一兜底） */
async function removeSelectedMember() {
  const member = selectedMember.value;
  if (member) await removeMember(member);
}

/**
 * 是否能管理该成员：
 * 群主可管理除自己外所有成员；管理员只能管理普通成员（不能动群主与其他管理员）。
 */
function canManageMember(member: GroupMemberView) {
  if (!canManageGroup.value || member.id === currentUserId) return false;
  if (member.position === '1') return false;
  if (!isGroupOwner.value && member.position === '2') return false;
  return true;
}

/** 打开成员操作弹窗（无权限时点了也不弹） */
function openMemberActions(member: GroupMemberView) {
  if (!canManageMember(member)) return;
  selectedMember.value = member;
  memberActionsVisible.value = true;
}

/** 设置/取消管理员 */
async function toggleMemberAdmin() {
  const member = selectedMember.value;
  const gid = groupId.value;
  if (!member || !gid || memberActionLoading.value) return;
  const nextPosition = member.position === '2' ? '3' : '2';
  memberActionLoading.value = true;
  try {
    await fetchSetGroupRole(gid, member.id, nextPosition);
    message.success(nextPosition === '2' ? $t('wecom.groupSetAdminSuccess') : $t('wecom.groupCancelAdminSuccess'));
    memberActionsVisible.value = false;
    await loadGroupMembers();
  } catch (err: any) {
    message.error(err?.message || $t('wecom.groupRoleFailed'));
  } finally {
    memberActionLoading.value = false;
  }
}

/** 禁言/解除禁言 */
async function toggleMemberMute() {
  const member = selectedMember.value;
  const gid = groupId.value;
  if (!member || !gid || memberActionLoading.value) return;
  const nextMuted = !member.isEstoppel;
  memberActionLoading.value = true;
  try {
    await fetchSetGroupMute(gid, member.id, nextMuted);
    message.success(nextMuted ? $t('wecom.groupMuteMemberSuccess') : $t('wecom.groupUnmuteMemberSuccess'));
    memberActionsVisible.value = false;
    await loadGroupMembers();
  } catch (err: any) {
    message.error(err?.message || $t('wecom.groupMuteMemberFailed'));
  } finally {
    memberActionLoading.value = false;
  }
}

/** 转让群主（仅群主，二次确认在模板里用 NPopconfirm 包裹） */
async function transferOwnership() {
  const member = selectedMember.value;
  const gid = groupId.value;
  if (!member || !gid || memberActionLoading.value) return;
  memberActionLoading.value = true;
  try {
    await fetchTransferGroupOwner(gid, member.id);
    message.success($t('wecom.groupTransferOwnerSuccess'));
    memberActionsVisible.value = false;
    await Promise.all([loadGroupMembers(), loadGroupInfo()]);
  } catch (err: any) {
    message.error(err?.message || $t('wecom.groupTransferOwnerFailed'));
  } finally {
    memberActionLoading.value = false;
  }
}

/* ── 群名称修改（群主/管理员） ── */
const groupNameEditing = ref(false);
const groupNameInput = ref('');
const groupNameSaving = ref(false);

/** 打开改名弹窗，回填当前群名 */
function openGroupNameEditor() {
  if (!canManageGroup.value) return;
  groupNameInput.value = groupDisplayName.value;
  groupNameEditing.value = true;
}

/** 提交改名 */
async function submitGroupName() {
  const gid = groupId.value;
  const name = groupNameInput.value.trim();
  if (!gid || groupNameSaving.value) return;
  if (!name) {
    message.warning($t('wecom.groupNameRequired'));
    return;
  }
  if (name === groupDisplayName.value) {
    groupNameEditing.value = false;
    return;
  }
  groupNameSaving.value = true;
  try {
    await fetchUpdateGroup(gid, name);
    // 本地立即回显，避免等待下一次群详情请求
    groupInfo.value = { ...groupInfo.value, groupName: name };
    message.success($t('wecom.groupNameUpdated'));
    groupNameEditing.value = false;
  } catch (err: any) {
    message.error(err?.message || $t('wecom.groupNameUpdateFailed'));
  } finally {
    groupNameSaving.value = false;
  }
}

/* ── 退群 / 解散群（不可逆，二次确认） ── */
const groupLeaveLoading = ref(false);
const groupDisbandLoading = ref(false);

/** 退出群聊：成功后关闭信息面板，会话由下次加载时自然消失 */
async function leaveGroup() {
  const gid = groupId.value;
  if (!gid || groupLeaveLoading.value) return;
  groupLeaveLoading.value = true;
  try {
    await fetchLeaveGroup(gid);
    message.success($t('wecom.groupLeaveSuccess'));
    emit('update:visible', false);
    emit('close');
  } catch (err: any) {
    message.error(err?.message || $t('wecom.groupLeaveFailed'));
  } finally {
    groupLeaveLoading.value = false;
  }
}

/** 解散群聊（仅群主） */
async function disbandGroup() {
  const gid = groupId.value;
  if (!gid || groupDisbandLoading.value) return;
  groupDisbandLoading.value = true;
  try {
    await fetchDisbandGroup(gid);
    message.success($t('wecom.groupDisbandSuccess'));
    emit('update:visible', false);
    emit('close');
  } catch (err: any) {
    message.error(err?.message || $t('wecom.groupDisbandFailed'));
  } finally {
    groupDisbandLoading.value = false;
  }
}

/** 群切换时重新拉成员 / 群详情 / 公告（只在群聊时请求，单聊零开销） */
watch(
  () => [isGroup.value, groupId.value, props.session?.sessionId] as const,
  () => {
    // 切群/切单聊时收起二维码弹窗，避免把上一个群的邀请链接留在新会话上
    inviteVisible.value = false;
    loadGroupMembers().catch(() => undefined);
    loadGroupInfo().catch(() => undefined);
    loadAnnouncements().catch(() => undefined);
  },
  { immediate: true }
);

/** 添加成员成功后刷新成员列表 */
function onMembersAdded() {
  loadGroupMembers().catch(() => undefined);
}

/* ────────── 群二维码 / 邀请链接（20261206-chenweihua） ──────────
 * 原先只能由群主/管理员从通讯录逐个拉人，群外用户没有自助入群入口。
 * 现在由后端签发邀请 token，前端展示链接 + 二维码；扫码/打开链接的人在
 * /wecom 落地页确认后自助入群（见 GroupInviteJoinDialog）。
 * 入口仅对群主/管理员展示，与后端 createGroupInvite 的权限校验一致。
 */
const inviteLoading = ref(false);
/** 邀请落地链接：二维码内容与可复制文本完全一致 */
const inviteLink = ref('');
const inviteQrUrl = ref('');
/** 有效期展示文案（后端返回的 expireTime） */
const inviteExpireText = ref('');

/** 文本转二维码 SVG data URL；编码失败返回空串，弹窗里仍可复制链接 */
function toQrDataUrl(text: string): string {
  try {
    const svg = rendererRect(encodeData({ text, width: 220, height: 220, correctLevel: 0, isSpace: false }));
    return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
  } catch {
    return '';
  }
}

/** 打开群二维码弹窗：拉取（或复用）邀请链接后再渲染二维码 */
async function openGroupInvite() {
  const gid = groupId.value;
  if (!gid || inviteLoading.value) return;
  inviteVisible.value = true;
  inviteLoading.value = true;
  inviteLink.value = '';
  inviteQrUrl.value = '';
  inviteExpireText.value = '';
  try {
    const res: any = await fetchCreateGroupInvite(gid);
    // 业务失败会被 flatRequest 抛错；断网/超时只 resolve 出 error，需显式判定
    if (res?.error) throw res.error;
    const data: any = res?.data ?? res;
    if (!data?.token) throw new Error($t('wecom.groupQrCodeFailed'));
    inviteLink.value = buildGroupInviteLink(String(data.token));
    inviteQrUrl.value = toQrDataUrl(inviteLink.value);
    inviteExpireText.value = data.expireTime ? formatDateTime(data.expireTime) : '';
  } catch (err: any) {
    message.error(err?.response?.data?.msg || err?.message || $t('wecom.groupQrCodeFailed'));
    inviteVisible.value = false;
  } finally {
    inviteLoading.value = false;
  }
}

/** 复制邀请链接（剪贴板不可用场景给明确提示，不静默失败） */
async function copyInviteLink() {
  if (!inviteLink.value) return;
  try {
    await navigator.clipboard.writeText(inviteLink.value);
    message.success($t('wecom.groupQrCodeCopied'));
  } catch {
    message.error($t('wecom.groupQrCodeCopyFailed'));
  }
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

/** 全员禁言开关（仅群主可操作）：开启后普通成员不能发言，群主与管理员不受限制 */
const allMuteLoading = ref(false);
const allMuted = computed(() => Boolean(groupInfo.value.allMuted));
async function toggleAllMute(value: boolean) {
  const gid = groupId.value;
  if (!gid || allMuteLoading.value) return;
  allMuteLoading.value = true;
  try {
    await fetchSetGroupAllMute(gid, value);
    // 本地回填开关状态，避免为一次开关再拉一遍群详情
    groupInfo.value = { ...groupInfo.value, allMuted: value };
    message.success(value ? $t('wecom.groupAllMuteOnSuccess') : $t('wecom.groupAllMuteOffSuccess'));
  } catch (err: any) {
    message.error(err?.message || $t('wecom.groupAllMuteFailed'));
  } finally {
    allMuteLoading.value = false;
  }
}

/** 头像加载失败时隐藏 img，露出底下的姓名首字（不显示破图） */
function hideBrokenGroupAvatar(e: Event) {
  const img = e.target as HTMLImageElement;
  img.style.display = 'none';
}

/** 群应用配色（按顺序循环，保证展示层次） */
const GROUP_APP_COLORS = [
  { bg: 'rgba(24,144,255,0.12)', color: '#1890FF' },
  { bg: 'rgba(82,196,26,0.12)', color: '#52C41A' },
  { bg: 'rgba(250,140,22,0.12)', color: '#FAAD14' },
  { bg: 'rgba(156,39,176,0.12)', color: '#9C27B0' }
];

/**
 * 群应用：解析建群时保存的 appListJson。
 * 兼容两种历史格式：["id1","id2"]（旧）与 [{"id":"1","name":"审批"}]（新）。
 * 没有配置应用时返回空数组，前端展示「未配置群应用」，不再使用占位应用。
 */
const groupApps = computed(() => {
  const raw = groupInfo.value.appListJson;
  if (!raw) return [];
  let parsed: any[] = [];
  try {
    const data = JSON.parse(raw);
    if (Array.isArray(data)) parsed = data;
  } catch {
    parsed = [];
  }
  return parsed
    .map((item: any, index: number) => {
      const isString = typeof item === 'string' || typeof item === 'number';
      const id = isString ? String(item) : String(item?.id ?? '');
      const name = isString ? String(item) : item?.name || item?.appName || id;
      const icon = isString ? '' : item?.icon || item?.webIcon || '';
      const theme = GROUP_APP_COLORS[index % GROUP_APP_COLORS.length];
      return {
        key: id || `app-${index}`,
        label: name || `应用${index + 1}`,
        // 应用图标若是 http(s)/绝对路径则用 img 渲染，否则用通用 Carbon 图标
        iconUrl: /^(https?:)?\//.test(icon) ? resolveImAvatarUrl(icon) : '',
        bg: theme.bg,
        color: theme.color
      };
    })
    .filter(app => app.label);
});

/** 群文件夹名称（建群时配置才有值） */
const groupFolderName = computed(() => groupInfo.value.folderName || '');

/* ────────── 群文件（建群时绑定的文件管理目录） ────────── */

/** 群文件分页大小 */
const GROUP_FILES_PAGE_SIZE = 50;

/** 群文件弹窗状态与列表 */
const groupFilesVisible = ref(false);
const groupFilesLoading = ref(false);
const groupFiles = ref<GroupFileItem[]>([]);
/** 群文件总数（后端分页返回） */
const groupFilesTotal = ref(0);
/** 群文件关键字筛选 */
const groupFilesKeyword = ref('');
/** 是否还有下一页（用于「加载更多」） */
const groupFilesHasMore = computed(() => groupFiles.value.length < groupFilesTotal.value);

/**
 * 加载群文件。
 * 20261109：改用 /fe/im/group/files —— 权限由后端按「是否群成员」动态判定，
 * 不能直接用文件管理的目录接口，否则退群成员仍可访问、新成员看不到历史文件。
 * @param reset 是否清空现有列表（首次打开/搜索时为 true，加载更多为 false）
 */
async function loadGroupFiles(reset = true) {
  const gid = groupId.value;
  if (!gid || groupFilesLoading.value) return;
  groupFilesLoading.value = true;
  try {
    const pageNo = reset ? 1 : Math.floor(groupFiles.value.length / GROUP_FILES_PAGE_SIZE) + 1;
    const res: any = await fetchGroupFiles({
      groupId: gid,
      keyword: groupFilesKeyword.value.trim() || undefined,
      pageNo,
      pageSize: GROUP_FILES_PAGE_SIZE
    });
    const body: any = res?.data ?? res;
    const list: GroupFileItem[] = Array.isArray(body?.list) ? body.list : [];
    groupFiles.value = reset ? list : [...groupFiles.value, ...list];
    groupFilesTotal.value = Number(body?.total ?? list.length);
  } catch {
    if (reset) groupFiles.value = [];
    message.error($t('wecom.groupFilesLoadFailed'));
  } finally {
    groupFilesLoading.value = false;
  }
}

/** 打开群文件弹窗（每次打开都刷新，保证刚发送的文件可见） */
function openGroupFiles() {
  if (!groupInfo.value.folderId) return;
  groupFilesKeyword.value = '';
  groupFilesVisible.value = true;
  loadGroupFiles(true).catch(() => undefined);
}

/** 搜索群文件（回车触发，回到第一页） */
function searchGroupFiles() {
  loadGroupFiles(true).catch(() => undefined);
}

/** 文件大小格式化（B/KB/MB/GB），未知返回占位符 */
function formatFileSize(size?: number | null) {
  if (!size || size < 0) return '—';
  if (size < 1024) return `${size} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = size / 1024;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(1)} ${units[index]}`;
}

/** 打开群文件：静态附件直接新窗口打开 */
function openGroupFile(file: GroupFileItem) {
  const href = resolveImStaticUrl(file.fileHref || '');
  // 20261112-chenweihua：fileHref 来自聊天消息（对端可控），打开前过协议白名单（审计 M10 同源收口）
  if (href && !safeOpenUrl(href, '_blank', 'noopener')) console.warn('链接不安全，已拦截', href);
}

/** 回填历史群文件（仅群主）：把聊天记录里已有的附件补登记到群文件夹 */
const backfilling = ref(false);
async function backfillGroupFiles() {
  const gid = groupId.value;
  if (!gid || backfilling.value) return;
  backfilling.value = true;
  try {
    const res: any = await fetchBackfillGroupFiles(gid);
    const body: any = res?.data ?? res;
    const archived = Number(body?.archived ?? 0);
    message.success($t('wecom.groupFilesBackfillDone', { count: archived }));
    await loadGroupFiles(true);
  } catch (err: any) {
    message.error(err?.message || $t('wecom.groupFilesBackfillFailed'));
  } finally {
    backfilling.value = false;
  }
}
</script>

<template>
  <div v-if="visible && session && !collapsed" class="session-info-panel">
    <!-- 右上角关闭按钮（临时收起整个信息卡片；嵌入右侧分段面板时由分段器切换，不再渲染） -->
    <button
      v-if="!hideClose"
      type="button"
      class="panel-close-btn"
      :title="$t('wecom.closeInfoCard')"
      @click="closePanel"
    >
      <CarbonIcon name="close" :size="14" />
    </button>

    <!-- 群聊：微信群风格信息（群成员 / 群资料 / 群应用 / 消息设置） -->
    <template v-if="isGroup">
      <div class="gp-section">
        <div class="gp-section-title">{{ $t('wecom.groupMembersTitle') }}</div>
        <div class="gp-member-grid">
          <div
            v-for="m in visibleGroupMembers"
            :key="m.id"
            class="gp-member"
            :class="{ 'gp-member-clickable': canManageMember(m) }"
            @click="openMemberActions(m)"
          >
            <div class="gp-avatar" :style="{ backgroundColor: m.color }">
              <span class="gp-avatar-text">{{ m.name.charAt(0) }}</span>
              <img v-if="m.avatar" :src="m.avatar" :alt="m.name" class="gp-avatar-img" @error="hideBrokenGroupAvatar" />
              <!-- 群主/管理员可移除成员：不能移除自己，也不能移除群主 -->
              <NPopconfirm v-if="canManageMember(m)" placement="top" @positive-click="removeMember(m)">
                <template #trigger>
                  <button type="button" class="gp-member-del" :title="$t('wecom.groupMemberRemove')" @click.stop>
                    <CarbonIcon name="close" :size="10" />
                  </button>
                </template>
                {{ $t('wecom.groupMemberRemoveConfirm') }}
              </NPopconfirm>
            </div>
            <span class="gp-member-name">
              {{ m.name }}
              <!-- 角色与禁言状态：让群主/管理员一眼看清谁能发消息 -->
              <span v-if="m.position === '1'" class="gp-member-tag">{{ $t('wecom.groupOwnerTag') }}</span>
              <span v-else-if="m.position === '2'" class="gp-member-tag">{{ $t('wecom.groupAdminTag') }}</span>
              <span v-if="m.isEstoppel" class="gp-member-tag gp-member-tag-muted">{{ $t('wecom.groupMutedTag') }}</span>
            </span>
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
        <div
          class="gp-row gp-row-editable"
          :class="{ 'gp-row-clickable': canManageGroup }"
          @click="openGroupNameEditor"
        >
          <span class="gp-row-label">{{ $t('wecom.groupNameLabel') }}</span>
          <span class="gp-row-value gp-row-value-ellipsis" :title="groupDisplayName">{{ groupDisplayName }}</span>
          <CarbonIcon v-if="canManageGroup" name="edit" :size="12" class="gp-row-edit" />
        </div>
        <!-- 20261204-chenweihua：群二维码原先恒为「—」，没有真实来源，移除该行 -->
        <!-- 群公告：有内容展示最新一条，群主/管理员可发布或修改 -->
        <div class="gp-row gp-row-notice">
          <span class="gp-row-label">{{ $t('wecom.groupNotice') }}</span>
          <span v-if="latestAnnouncement" class="gp-row-value gp-notice-text" :title="latestAnnouncement.content">
            {{ latestAnnouncement.content }}
          </span>
          <span v-else-if="!canManageGroup" class="gp-row-value">{{ $t('wecom.groupNoticeEmpty') }}</span>
          <!-- 已读人数：让群主/管理员直观看到公告触达情况 -->
          <span v-if="latestAnnouncement" class="gp-notice-read">
            {{ $t('wecom.groupNoticeReadCount', { count: latestAnnouncement.readCount }) }}
          </span>
          <button v-if="canManageGroup" type="button" class="gp-notice-btn" @click="openNoticeEditor">
            {{ latestAnnouncement ? $t('wecom.groupNoticeEdit') : $t('wecom.groupNoticePublish') }}
          </button>
          <!-- 全部公告：所有成员可查看历史，群主/管理员在弹窗内可删除 -->
          <button v-if="announcements.length" type="button" class="gp-notice-btn" @click="openNoticeHistory">
            {{ $t('wecom.groupNoticeHistory') }}
          </button>
        </div>
        <!-- 群二维码：群主/管理员点击生成可分享的邀请链接与二维码（20261206-chenweihua） -->
        <div v-if="canManageGroup" class="gp-row gp-row-folder" @click="openGroupInvite">
          <span class="gp-row-label">{{ $t('wecom.groupQrCode') }}</span>
          <span class="gp-row-value gp-folder">{{ $t('wecom.groupQrCodeEntryHint') }}</span>
          <CarbonIcon name="chevron-right" :size="12" class="gp-folder-arrow" />
        </div>
        <!-- 群文件夹：建群时配置了才展示；点击查看群聊中发送过的文件 -->
        <div v-if="groupFolderName" class="gp-row gp-row-folder" @click="openGroupFiles">
          <span class="gp-row-label">{{ $t('wecom.groupFolder') }}</span>
          <span class="gp-row-value gp-folder" :title="groupFolderName">{{ groupFolderName }}</span>
          <CarbonIcon name="chevron-right" :size="12" class="gp-folder-arrow" />
        </div>
      </div>

      <div class="gp-section">
        <div class="gp-section-title">{{ $t('wecom.groupApps') }}</div>
        <div v-if="groupApps.length" class="gp-apps">
          <div v-for="app in groupApps" :key="app.key" class="gp-app">
            <span class="gp-app-icon" :style="{ backgroundColor: app.bg, color: app.color }">
              <img v-if="app.iconUrl" :src="app.iconUrl" class="gp-app-icon-img" alt="" />
              <CarbonIcon v-else name="application" :size="16" />
            </span>
            <span class="gp-app-name" :title="app.label">{{ app.label }}</span>
          </div>
        </div>
        <div v-else class="gp-apps-empty">{{ $t('wecom.groupAppsEmpty') }}</div>
      </div>

      <div class="gp-section gp-rows">
        <div class="gp-row">
          <span class="gp-row-label">{{ $t('wecom.groupMute') }}</span>
          <NSwitch :value="muteOn" :loading="muteLoading" size="small" @update:value="toggleGroupMute" />
        </div>
        <!-- 全员禁言：仅群主可操作，开启后普通成员不能发言 -->
        <div v-if="isGroupOwner" class="gp-row">
          <span class="gp-row-label">{{ $t('wecom.groupAllMute') }}</span>
          <NSwitch :value="allMuted" :loading="allMuteLoading" size="small" @update:value="toggleAllMute" />
        </div>
        <div class="gp-row">
          <span class="gp-row-label">{{ $t('wecom.groupRemindWay') }}</span>
          <span class="gp-row-value">{{ $t('wecom.groupRemindAll') }}</span>
        </div>
      </div>

      <!-- 群管理操作区：退群所有成员可用；解散仅群主可用 -->
      <div class="gp-section gp-section-actions">
        <NPopconfirm placement="top" @positive-click="leaveGroup">
          <template #trigger>
            <NButton block size="small" :loading="groupLeaveLoading" :disabled="isGroupOwner">
              {{ $t('wecom.groupLeave') }}
            </NButton>
          </template>
          {{ $t('wecom.groupLeaveConfirm') }}
        </NPopconfirm>
        <NPopconfirm v-if="isGroupOwner" placement="top" @positive-click="disbandGroup">
          <template #trigger>
            <NButton block size="small" type="error" ghost :loading="groupDisbandLoading">
              {{ $t('wecom.groupDisband') }}
            </NButton>
          </template>
          {{ $t('wecom.groupDisbandConfirm') }}
        </NPopconfirm>
      </div>

      <AddGroupMemberDialog
        :visible="addMemberVisible"
        :group-id="groupId"
        :existing-member-ids="existingMemberIds"
        @update:visible="addMemberVisible = $event"
        @success="onMembersAdded"
      />

      <!-- 群二维码 / 邀请链接：群主/管理员生成，群外用户扫码或打开链接后确认入群 -->
      <NModal
        :show="inviteVisible"
        preset="card"
        :title="$t('wecom.groupQrCodeTitle')"
        :style="{ width: '360px' }"
        @update:show="inviteVisible = $event"
      >
        <div class="gp-invite">
          <div v-if="inviteLoading" class="gp-invite-loading">{{ $t('wecom.groupQrCodeLoading') }}</div>
          <template v-else>
            <img v-if="inviteQrUrl" :src="inviteQrUrl" class="gp-invite-qr" alt="qr" />
            <!-- 链接完整可选中，扫码不便时可直接复制发给对方 -->
            <div class="gp-invite-link" :title="inviteLink">{{ inviteLink }}</div>
            <div class="gp-invite-tip">{{ $t('wecom.groupQrCodeTip') }}</div>
            <div v-if="inviteExpireText" class="gp-invite-tip">
              {{ $t('wecom.groupQrCodeExpire', { time: inviteExpireText }) }}
            </div>
          </template>
        </div>
        <template #footer>
          <div class="notice-modal-footer">
            <NButton size="small" :disabled="!inviteLink" @click="copyInviteLink">
              {{ $t('wecom.groupQrCodeCopy') }}
            </NButton>
            <NButton size="small" type="primary" @click="inviteVisible = false">
              {{ $t('common.confirm') }}
            </NButton>
          </div>
        </template>
      </NModal>

      <!-- 发布/修改群公告 -->
      <NModal
        :show="noticeVisible"
        preset="card"
        :title="$t('wecom.groupNoticePublish')"
        :style="{ width: '420px' }"
        :mask-closable="false"
        @update:show="noticeVisible = $event"
      >
        <NInput
          :value="noticeContent"
          type="textarea"
          :rows="5"
          :maxlength="500"
          show-count
          :placeholder="$t('wecom.groupNoticePlaceholder')"
          @update:value="noticeContent = $event"
        />
        <template #footer>
          <div class="notice-modal-footer">
            <NButton size="small" @click="noticeVisible = false">{{ $t('common.cancel') }}</NButton>
            <NButton size="small" type="primary" :loading="noticeSubmitting" @click="submitAnnouncement">
              {{ $t('common.confirm') }}
            </NButton>
          </div>
        </template>
      </NModal>

      <!-- 群公告历史：成员可查看全部公告，群主/管理员可删除 -->
      <NModal
        :show="noticeHistoryVisible"
        preset="card"
        :title="$t('wecom.groupNoticeHistoryTitle')"
        :style="{ width: '480px' }"
        @update:show="noticeHistoryVisible = $event"
      >
        <div v-if="announcements.length" class="gp-notice-list">
          <div v-for="item in announcements" :key="item.id" class="gp-notice-item">
            <div class="gp-notice-item-content">{{ item.content }}</div>
            <div class="gp-notice-item-meta">
              <span>{{ item.publisherName || '—' }}</span>
              <span v-if="item.publishTime">
                {{
                  formatDateTime(item.publishTime, {
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit'
                  })
                }}
              </span>
              <span>{{ $t('wecom.groupNoticeReadCount', { count: item.readCount }) }}</span>
              <span v-if="!item.isRead" class="gp-notice-unread">{{ $t('wecom.groupNoticeUnread') }}</span>
              <NPopconfirm v-if="canManageGroup" placement="top" @positive-click="removeAnnouncement(item.id)">
                <template #trigger>
                  <button type="button" class="gp-notice-delete" :disabled="noticeDeletingId === item.id">
                    {{ $t('common.delete') }}
                  </button>
                </template>
                {{ $t('wecom.groupNoticeDeleteConfirm') }}
              </NPopconfirm>
            </div>
          </div>
        </div>
        <div v-else class="gp-files-empty">{{ $t('wecom.groupNoticeEmpty') }}</div>
      </NModal>

      <!-- 群文件：展示群文件夹中的聊天文件（后端按群成员动态鉴权） -->
      <NModal
        :show="groupFilesVisible"
        preset="card"
        :title="$t('wecom.groupFilesTitle')"
        :style="{ width: '480px' }"
        @update:show="groupFilesVisible = $event"
      >
        <div class="gp-files-toolbar">
          <NInput
            :value="groupFilesKeyword"
            size="small"
            clearable
            :placeholder="$t('wecom.groupFilesSearchPlaceholder')"
            @update:value="groupFilesKeyword = $event"
            @keyup.enter="searchGroupFiles"
          />
          <!-- 历史文件回填：仅群主且已绑定群文件夹时可用（未绑定文件夹时直接读聊天记录，无需回填） -->
          <NButton
            v-if="isGroupOwner && groupInfo.folderId"
            size="small"
            :loading="backfilling"
            :disabled="groupFilesLoading"
            @click="backfillGroupFiles"
          >
            {{ $t('wecom.groupFilesBackfill') }}
          </NButton>
        </div>
        <div v-if="groupFilesLoading && !groupFiles.length" class="gp-files-empty">{{ $t('common.loading') }}</div>
        <div v-else-if="groupFiles.length" class="gp-files-list">
          <button
            v-for="file in groupFiles"
            :key="file.msgId || file.id"
            type="button"
            class="gp-file-item"
            :title="file.fileName"
            @click="openGroupFile(file)"
          >
            <CarbonIcon name="document" :size="16" class="gp-file-icon" />
            <span class="gp-file-name">{{ file.fileName }}</span>
            <span class="gp-file-size">{{ formatFileSize(file.fileSize) }}</span>
          </button>
          <button
            v-if="groupFilesHasMore"
            type="button"
            class="gp-files-more"
            :disabled="groupFilesLoading"
            @click="loadGroupFiles(false)"
          >
            {{ groupFilesLoading ? $t('common.loading') : $t('wecom.groupFilesLoadMore') }}
          </button>
        </div>
        <div v-else class="gp-files-empty">{{ $t('wecom.groupFilesEmpty') }}</div>
      </NModal>

      <!-- 成员操作：点击成员头像打开，按群主/管理员权限展示可操作项 -->
      <NModal
        :show="memberActionsVisible"
        preset="card"
        :title="selectedMember?.name || ''"
        :style="{ width: '340px' }"
        @update:show="memberActionsVisible = $event"
      >
        <div v-if="selectedMember" class="gp-member-actions">
          <div class="gp-member-action-meta">
            <span>{{ $t('wecom.groupMemberRole') }}：</span>
            <span>
              {{
                selectedMember.position === '1'
                  ? $t('wecom.groupOwnerTag')
                  : selectedMember.position === '2'
                    ? $t('wecom.groupAdminTag')
                    : $t('wecom.groupMemberTag')
              }}
            </span>
          </div>
          <!-- 角色切换：群主可设/撤管理员，管理员只能撤普通成员之外不能动其他管理员 -->
          <NButton
            v-if="isGroupOwner || (canManageGroup && selectedMember.position === '3')"
            block
            size="small"
            :loading="memberActionLoading"
            @click="toggleMemberAdmin"
          >
            {{ selectedMember.position === '2' ? $t('wecom.groupCancelAdmin') : $t('wecom.groupSetAdmin') }}
          </NButton>
          <NButton block size="small" :loading="memberActionLoading" @click="toggleMemberMute">
            {{ selectedMember.isEstoppel ? $t('wecom.groupUnmuteMember') : $t('wecom.groupMuteMember') }}
          </NButton>
          <!-- 转让群主：仅群主可见，二次确认 -->
          <NPopconfirm
            v-if="isGroupOwner && selectedMember.position !== '1'"
            placement="top"
            @positive-click="transferOwnership"
          >
            <template #trigger>
              <NButton block size="small" :loading="memberActionLoading">
                {{ $t('wecom.groupTransferOwner') }}
              </NButton>
            </template>
            {{ $t('wecom.groupTransferOwnerConfirm', { name: selectedMember.name }) }}
          </NPopconfirm>
          <NPopconfirm placement="top" @positive-click="removeSelectedMember">
            <template #trigger>
              <NButton block size="small" type="error" ghost>{{ $t('wecom.groupMemberRemove') }}</NButton>
            </template>
            {{ $t('wecom.groupMemberRemoveConfirm') }}
          </NPopconfirm>
        </div>
      </NModal>

      <!-- 修改群名称（群主/管理员） -->
      <NModal
        :show="groupNameEditing"
        preset="card"
        :title="$t('wecom.groupNameEditTitle')"
        :style="{ width: '400px' }"
        :mask-closable="false"
        @update:show="groupNameEditing = $event"
      >
        <NInput
          :value="groupNameInput"
          :maxlength="40"
          show-count
          :placeholder="$t('wecom.groupNamePlaceholder')"
          @update:value="groupNameInput = $event"
          @keyup.enter="submitGroupName"
        />
        <template #footer>
          <div class="notice-modal-footer">
            <NButton size="small" @click="groupNameEditing = false">{{ $t('common.cancel') }}</NButton>
            <NButton size="small" type="primary" :loading="groupNameSaving" @click="submitGroupName">
              {{ $t('common.confirm') }}
            </NButton>
          </div>
        </template>
      </NModal>
    </template>

    <!-- 单聊：个人信息头部（头像在左，信息在右） -->
    <div v-if="!isGroup" class="panel-hero">
      <div class="avatar" :style="avatarStyle">
        <!-- 20261204-chenweihua：有真实头像地址才渲染图片，否则仍用姓名首字，避免破图 -->
        <img
          v-if="avatarUrl && !avatarLoadFailed"
          :src="avatarUrl"
          class="avatar-img"
          alt=""
          @error="avatarLoadFailed = true"
        />
        <template v-else>{{ avatarText }}</template>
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

    <!-- 信息概况（仅单聊）：只保留能从通讯录核实到的字段 -->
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

    <!-- 隐私设置（仅单聊，20261206-chenweihua）：拉黑后对方无法再给你发单聊消息 -->
    <div v-if="!isGroup" class="panel-section">
      <div class="section-title">{{ $t('wecom.privacyTitle') }}</div>
      <div class="section-grid">
        <div class="grid-row">
          <span class="grid-label">{{ $t('wecom.blockUser') }}</span>
          <NPopconfirm placement="top" @positive-click="toggleBlock">
            <template #trigger>
              <NButton size="tiny" ghost :type="blocked ? 'default' : 'error'" :loading="blockLoading">
                {{ blocked ? $t('wecom.unblockUser') : $t('wecom.blockUserAction') }}
              </NButton>
            </template>
            {{ blocked ? $t('wecom.unblockConfirm') : $t('wecom.blockConfirm') }}
          </NPopconfirm>
        </div>
      </div>
      <div class="block-hint">{{ blocked ? $t('wecom.blockHintOn') : $t('wecom.blockHintOff') }}</div>
    </div>

    <!--
      「实时状态与设备」弹框（20261022）：
      点击头部在线状态后打开。MyDevicesPanel 用 naive 默认的 display-directive="if"，
      每次打开都会重新挂载 → 组件内 onMounted 的设备列表请求即为最新数据，无需额外刷新逻辑。
    -->
    <NModal
      :show="devicesVisible"
      preset="card"
      :title="$t('wecom.realtimeStatus')"
      :style="{ width: '420px', maxWidth: '92vw' }"
      @update:show="devicesVisible = $event"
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
/* 20261118 chenweihua：左移 12px，与全屏消息面板右上角关闭按钮同处顶行时错开，避免重叠 */
.panel-close-btn {
  position: absolute;
  top: 8px;
  right: 20px;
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
  overflow: hidden; /* 真实头像图片按圆形裁切 */
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
}

/* 20261204-chenweihua：真实头像图片 */
.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: inherit;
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

/* ─── 区块（信息概况） ─── */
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
  border-left: 4px solid rgb(var(--primary-color));
  padding-left: 8px;
  margin-bottom: 10px;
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

/* 拉黑提示（仅单聊隐私区） */
.block-hint {
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-3);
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
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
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
  overflow: hidden;
}

/* 群应用真实图标（app-admin 的 webIcon 为图片地址时使用） */
.gp-app-icon-img {
  width: 20px;
  height: 20px;
  object-fit: contain;
}

/* 应用名称单行省略，避免长名称撑破四宫格 */
.gp-app-name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 未配置群应用时的空态 */
.gp-apps-empty {
  padding: 6px 0;
  font-size: 12px;
  color: var(--text-3, #999);
}

/* 成员移除按钮：悬停头像右上角出现，群主/管理员可见 */
.gp-member-del {
  position: absolute;
  top: 0;
  right: 0;
  width: 16px;
  height: 16px;
  padding: 0;
  border: none;
  border-radius: 0 0 0 6px;
  background: rgba(0, 0, 0, 0.45);
  color: #fff;
  display: none;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.gp-member:hover .gp-member-del {
  display: flex;
}

/* 群公告行：内容单行省略 + 行内发布/修改按钮 */
.gp-row-notice .gp-notice-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gp-notice-btn {
  flex-shrink: 0;
  margin-left: 8px;
  padding: 0;
  border: none;
  background: none;
  color: rgb(var(--primary-color));
  font-size: 12px;
  cursor: pointer;
}

/* 群公告已读人数：小号灰字，不抢公告内容 */
.gp-notice-read {
  flex-shrink: 0;
  margin-left: 8px;
  font-size: 11px;
  color: var(--text-3, #999);
}

.gp-notice-btn:hover {
  opacity: 0.8;
}

/* 群文件夹名称单行省略 */
.gp-folder {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 群文件夹行：整行可点击查看群文件 */
.gp-row-folder {
  cursor: pointer;
}

.gp-row-folder:hover .gp-folder {
  color: rgb(var(--primary-color));
}

.gp-folder-arrow {
  flex-shrink: 0;
  color: var(--text-3, #999);
}

/* 群文件列表 */
.gp-files-list {
  display: flex;
  flex-direction: column;
  max-height: 360px;
  overflow-y: auto;
}

.gp-file-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 4px;
  border: none;
  border-bottom: 1px solid var(--divider-color, #f0f0f0);
  background: none;
  text-align: left;
  cursor: pointer;
}

.gp-file-item:hover {
  background: var(--hover-color, rgba(0, 0, 0, 0.03));
}

.gp-file-icon {
  flex-shrink: 0;
  color: rgb(var(--primary-color));
}

.gp-file-name {
  flex: 1;
  overflow: hidden;
  font-size: 13px;
  color: var(--text-1, #333);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gp-file-size {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--text-3, #999);
}

.gp-files-empty {
  padding: 24px 0;
  font-size: 12px;
  color: var(--text-3, #999);
  text-align: center;
}

/* 公告弹窗底部按钮 */
.notice-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

/* 公告历史列表（20261206-chenweihua） */
.gp-notice-list {
  display: flex;
  flex-direction: column;
  max-height: 420px;
  overflow-y: auto;
}

.gp-notice-item {
  padding: 10px 4px;
  border-bottom: 1px solid var(--divider-color, #f0f0f0);
}

.gp-notice-item:last-child {
  border-bottom: none;
}

/* 公告正文保留换行，长文本自动折行 */
.gp-notice-item-content {
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-1, #333);
  word-break: break-word;
  white-space: pre-wrap;
}

.gp-notice-item-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 6px;
  font-size: 11px;
  color: var(--text-3, #999);
}

/* 未读提醒：与已读数的灰字区分开 */
.gp-notice-unread {
  color: rgb(var(--warning-color));
}

.gp-notice-delete {
  margin-left: auto;
  padding: 0;
  border: none;
  background: none;
  color: rgb(var(--error-color));
  font-size: 11px;
  cursor: pointer;
}

.gp-notice-delete:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

/* ────────── 20261109：群管理增强样式 ────────── */

/* 群成员可点击（群主/管理员才有操作菜单） */
.gp-member-clickable {
  cursor: pointer;
}

.gp-member-clickable:hover .gp-member-name {
  color: rgb(var(--primary-color));
}

/* 成员角色/禁言小标签 */
.gp-member-tag {
  display: inline-block;
  margin-left: 2px;
  padding: 0 3px;
  border-radius: 2px;
  background: rgb(var(--primary-color));
  color: #fff;
  font-size: 9px;
  line-height: 13px;
  vertical-align: 1px;
}

.gp-member-tag-muted {
  background: #f0a020;
}

/* 可编辑行（群名称）：整行点击进入编辑 */
.gp-row-clickable {
  cursor: pointer;
}

.gp-row-clickable:hover .gp-row-value {
  color: rgb(var(--primary-color));
}

.gp-row-value-ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gp-row-edit {
  flex-shrink: 0;
  color: var(--text-3, #999);
}

/* 群管理操作区（退群/解散） */
.gp-section-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 4px;
}

/* 群二维码弹窗：二维码居中 + 链接可选中复制 + 说明文案（20261206-chenweihua） */
.gp-invite {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.gp-invite-loading {
  padding: 40px 0;
  font-size: 13px;
  color: var(--text-2, #666);
}

.gp-invite-qr {
  width: 200px;
  height: 200px;
  object-fit: contain;
  border: 1px solid var(--divider-color, #eee);
  border-radius: 8px;
  background: #fff;
  padding: 8px;
}

.gp-invite-link {
  width: 100%;
  padding: 6px 8px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-2, #666);
  word-break: break-all;
  text-align: center;
  background: var(--body-color, #f7f8fa);
  border-radius: 6px;
  user-select: all;
}

.gp-invite-tip {
  font-size: 12px;
  color: var(--text-3, #999);
  text-align: center;
}

/* 成员操作弹窗内容 */
.gp-member-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.gp-member-action-meta {
  font-size: 12px;
  color: var(--text-2, #666);
}

/* 群文件工具栏（搜索 + 回填） */
.gp-files-toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}

.gp-files-toolbar > :first-child {
  flex: 1;
}

/* 群文件加载更多 */
.gp-files-more {
  padding: 8px 0;
  border: none;
  background: none;
  color: rgb(var(--primary-color));
  font-size: 12px;
  cursor: pointer;
}

.gp-files-more:disabled {
  color: var(--text-3, #999);
  cursor: default;
}
</style>

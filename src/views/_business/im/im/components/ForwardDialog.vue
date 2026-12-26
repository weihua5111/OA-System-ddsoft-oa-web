<script setup lang="ts">
/**
 * 消息转发弹窗组件
 * 使用公共 UserSelector 组件
 * @author chenweihua
 */
import { computed, nextTick, ref, watch } from 'vue';
import { NImage, NModal, useMessage } from 'naive-ui';
import { request } from '@/service/request';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { resolveImStaticUrl } from '../utils/media-url';
import { messageFromId, messageKey } from '../utils/im-ids';
import { getCurrentUserId, getCurrentUserName, getCurrentUserPhoto } from '../utils/user-cache';

interface MessageItem {
  msgId?: string;
  cid?: string;
  id?: string;
  /** 发送者 ID（父级传入的完整 Message 携带，messageFromId 读取） */
  fromId?: string | number;
  userId?: string | number;
  content?: string;
  contentType?: string;
  fileName?: string;
  fileSize?: string;
  fileType?: string;
  fileUrl?: string;
  avatar?: string;
  fromName?: string;
}

interface UserItem {
  id: string | number;
  name?: string;
  groupname?: string;
  username?: string;
  avatar?: string;
  photo?: string;
  type?: string;
}

const props = defineProps<{
  visible: boolean;
  /** 要转发的消息列表 */
  messages?: MessageItem[];
  /** 转发模式：single=逐条，merge=合并 */
  mode?: 'single' | 'merge';
  /** 当前用户名（发送者） */
  fromName?: string;
  /** 原始会话的对方名称（用于生成正确的聊天记录标题） */
  sessionName?: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

const userSelectorRef = ref<{
  show: (users?: UserItem[]) => void;
} | null>(null);

const message = useMessage();
const systemDesignStore = useSystemDesignStore();

const API_PROXY_PREFIX = (import.meta.env.VITE_APP_BASE_API || '/dev-api').replace(/\/$/, '');

// 用户信息缓存（避免重复请求）
const userInfoCache = ref<Record<string, any>>({});

/** 根据 fromId 获取用户名称 */
async function getSenderNameByFromId(msg: MessageItem): Promise<string> {
  // 先从消息字段获取
  const fromname = (msg as any).fromusername || msg.fromName || (msg as any).username || (msg as any).fromUserName;
  if (fromname) return fromname;

  // 从 userId 尝试从用户资料缓存获取
  const fromId = messageFromId(msg);
  if (fromId) {
    const idStr = String(fromId);

    // 先从内存缓存获取
    if (userInfoCache.value[idStr]) {
      const info = userInfoCache.value[idStr];
      return info.nickName || info.userName || '未知用户';
    }

    // 从 store 获取（ImUserProfile 真实字段为 nickName/realName）
    const profile = systemDesignStore.getImUserProfileById(fromId);
    if (profile?.nickName || profile?.realName) {
      return profile.nickName || profile.realName || '未知用户';
    }

    // 20260911：优先内存/本地缓存；缺省再走单用户 userInfo（合并转发场景已用 usersInfo 批量预热）
    try {
      const res: any = await request({
        url: '/fe/im/session/userInfo',
        method: 'get',
        params: { userId: idStr }
      });

      if (res?.data) {
        const info = res.data;
        userInfoCache.value[idStr] = info;
        return info.nickName || info.userName || '未知用户';
      }
    } catch (e) {
      console.warn('[ForwardDialog] 获取用户信息失败:', e);
    }
  }

  return '未知用户';
}

// 同步版本（使用缓存或默认值）
function getSenderNameByFromIdSync(msg: MessageItem): string {
  // 优先从消息字段直接获取发送者名称
  const fromname = (msg as any).fromusername || msg.fromName || (msg as any).username || (msg as any).fromUserName;
  if (fromname) return fromname;

  // 如果消息中没有用户名，再尝试从缓存获取
  const fromId = messageFromId(msg);
  if (fromId) {
    const idStr = String(fromId);
    if (userInfoCache.value[idStr]) {
      const info = userInfoCache.value[idStr];
      return info.nickName || info.userName || `用户${idStr}`;
    }

    const profile = systemDesignStore.getImUserProfileById(fromId);
    if (profile?.nickName || profile?.realName) {
      return profile.nickName || profile.realName || `用户${idStr}`;
    }

    // 缓存和 profile 都找不到，返回"用户"+ID
    return `用户${idStr}`;
  }

  return '未知用户';
}

/** 内容类型映射（与 HistoryMessage.vue 一致） */
function normalizeContentType(raw: any): string {
  // 优先检测文件 URL（无 contentType 但有 fileUrl/fileName）
  if (raw === null || raw === undefined || raw === '') {
    return 'TEXT';
  }
  const value = String(raw).trim().toUpperCase();
  // 兼容后端数字类型：0-文本 1-图片 2-文件 3-语音 4-视频 5-合并转发 6-位置
  if (value === '0') return 'TEXT';
  if (value === '1') return 'IMAGE';
  if (value === '2') return 'FILE';
  if (value === '3') return 'VOICE';
  if (value === '4') return 'VIDEO';
  if (value === '5') return 'MERGE_FORWARD';
  if (value === '6') return 'LOCATION';
  // 如果是字符串类型且非标准值，检查是否包含文件特征
  if (value === 'FILE') return 'FILE';
  if (value === 'LOCATION') return 'LOCATION';
  // 默认返回文本
  return 'TEXT';
}

function normalizeMediaUrl(url?: string) {
  return resolveImStaticUrl(url);
}

function getPreviewImageUrl(msg: MessageItem) {
  return normalizeMediaUrl(msg.fileUrl || msg.content);
}

function getPreviewFileUrl(msg: MessageItem) {
  return normalizeMediaUrl(msg.fileUrl || msg.content);
}

function openPreviewImage(msg: MessageItem) {
  const url = getPreviewImageUrl(msg);
  if (!url) {
    message.warning('图片地址无效');
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

function handleFileClick(msg: MessageItem) {
  const url = getPreviewFileUrl(msg);
  if (!url) {
    message.warning('文件地址无效');
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

function getAvatarUrl(user: UserItem) {
  const avatar = user.avatar || user.photo;
  return avatar ? normalizeMediaUrl(avatar) : '/image/touxiang.svg';
}

// 状态
const selectedMessages = ref<MessageItem[]>([]);
const selectedUsers = ref<UserItem[]>([]);
const confirmLoading = ref(false);

// 当前用户信息
const currentUser = computed(() => ({
  id: getCurrentUserId(),
  name: getCurrentUserName(),
  avatar: getCurrentUserPhoto()
}));

// 显示用户选择器
function handleShowUserSelector() {
  if (selectedMessages.value.length === 0) {
    message.warning('请先选择要转发的消息');
    return;
  }

  nextTick(() => {
    if (!userSelectorRef.value?.show) {
      message.error('用户选择器未初始化，请稍后重试');
      return;
    }
    userSelectorRef.value.show(selectedUsers.value);
  });
}

// 用户选择确认
async function handleUserConfirm(users: UserItem[]) {
  selectedUsers.value = users;

  if (users.length === 0) {
    message.warning('请至少选择一个联系人');
    return;
  }

  // 执行转发
  await executeForward(users);
}

// 执行转发
async function executeForward(users: UserItem[]) {
  confirmLoading.value = true;
  try {
    const forwardMode = props.mode === 'merge' ? 'merge' : 'single';

    /**
     * 20261206-chenweihua：逐条核对后端结果，避免「假成功」。
     * flatRequest 只在业务码失败时抛错，断网/超时会 resolve 成 { data: null, error }，
     * 原来直接 await 后统一提示「转发成功」，用户以为发出去了，实际一条都没到。
     * 另外刻意不传原消息 msgId：后端 send 会把 msgId 当作 clientMsgId 做幂等键，
     * 多接收人循环时第 2 条会被判定为「重复的消息请求」直接返回第 1 条，
     * 等于只转发给了第一个人。
     */
    let sentCount = 0;
    let failedCount = 0;
    const sendForward = async (payload: Record<string, unknown>) => {
      try {
        const res: any = await request({ url: '/fe/im/message/send', method: 'post', data: payload });
        if (res?.error) throw res.error;
        sentCount += 1;
        // 后端只把消息推给接收方，发送者本地收不到回显：
        // 把落库结果直接并入本地会话，转发后立刻能看到消息与新建的会话（addMessageToSession 按 msgId 去重）
        const dto = res?.data;
        if (dto && typeof dto === 'object' && dto.msgId) {
          systemDesignStore.addMessageToSession(dto);
        }
      } catch (e) {
        failedCount += 1;
        console.warn('[ForwardDialog] 单条转发失败:', e);
      }
    };

    for (const user of users) {
      const toUserId = String(user.id ?? '').trim();
      const chatType = user.type || 'friend';
      if (!toUserId) {
        throw new Error('接收人ID为空，无法转发');
      }

      if (forwardMode === 'merge') {
        const date = Date.now();
        // 合并转发的标题是「原会话参与者」的聊天记录：对方(props.sessionName) 与 当前用户(props.fromName)。
        // 原代码此处直接引用未声明的 fromName（脚本里必须取 props.），一进合并分支就抛
        // ReferenceError 并被外层 catch 成「转发失败」，该功能实际不可用。
        const fromName = props.fromName || getCurrentUserName() || '我';
        const titleFrom = props.sessionName || fromName;

        // 预加载所有消息发送者的用户信息
        const uniqueFromIds = [
          ...new Set(selectedMessages.value.map(msg => String(messageFromId(msg) || '')).filter(Boolean))
        ];

        if (uniqueFromIds.length > 0) {
          try {
            const res: any = await request({
              url: '/fe/im/session/usersInfo',
              method: 'get',
              params: { ids: uniqueFromIds.join(',') }
            });
            const map = res?.data || res || {};
            if (map && typeof map === 'object') {
              userInfoCache.value = { ...userInfoCache.value, ...map };
            }
          } catch (e) {
            console.warn('[ForwardDialog] 批量用户资料预热失败，回退本地名称:', e);
          }
        }

        const mergePayload = {
          title: `${titleFrom}与${fromName}的聊天记录`,
          createdAt: date,
          from: titleFrom,
          to: fromName,
          items: selectedMessages.value.map(msg => {
            // 根据 contentType 和文件字段综合判断类型
            const contentType = normalizeContentType(msg.contentType);
            const hasFileUrl = Boolean(msg.fileUrl || (msg as any).url || (msg as any)._parsed?.url || msg.content);
            const hasFileName = Boolean(msg.fileName);

            // 如果有文件名或文件 URL，优先判定为文件类型
            let type = contentType;
            if (hasFileName && type === 'TEXT') {
              type = 'FILE';
            }
            if (hasFileUrl && type === 'TEXT' && !msg.content?.trim()) {
              type = 'FILE';
            }

            // 兼容多种 URL 字段：fileUrl, url, _parsed.url, content（语音勿把时长当 URL）
            let rawFileUrl = (msg as any).fileUrl || (msg as any).url || (msg as any)._parsed?.url || msg.content || '';
            if (type === 'VOICE' && /^\d{1,4}(\.\d+)?$/.test(String(rawFileUrl).trim())) {
              rawFileUrl = (msg as any).fileUrl || (msg as any).url || '';
            }
            return {
              sender: getSenderNameByFromIdSync(msg),
              type,
              text: type === 'TEXT' ? msg.content || '' : '',
              fileName: msg.fileName || '',
              fileUrl: type !== 'TEXT' ? normalizeMediaUrl(rawFileUrl) : '',
              duration: (msg as any).duration,
              time: (msg as any).timestamp || (msg as any).sendTime || (msg as any).date || date
            };
          })
        };

        const payload = {
          toUserId,
          type: chatType,
          contentType: 'MERGE_FORWARD',
          content: JSON.stringify(mergePayload),
          fileName: '',
          fileSize: null,
          fileUrl: ''
        };

        await sendForward(payload);
        continue;
      }

      for (const msg of selectedMessages.value) {
        const contentType = String(msg.contentType || 'TEXT').toUpperCase();
        const mediaUrl = String(msg.fileUrl || (msg as any).url || '').trim();
        const rawContent = String(msg.content || '').trim();
        const content =
          contentType === 'VOICE' || contentType === 'VIDEO'
            ? mediaUrl || (/^\d{1,4}(\.\d+)?$/.test(rawContent) ? '' : rawContent)
            : rawContent || mediaUrl;
        const durationNum = Number((msg as any).duration);
        const payload: Record<string, unknown> = {
          toUserId,
          type: chatType,
          contentType,
          content,
          fileName: msg.fileName || '',
          fileSize: msg.fileSize ? Number(msg.fileSize) : null,
          fileUrl: mediaUrl || (contentType === 'VOICE' || contentType === 'VIDEO' ? content : '')
        };
        if (contentType === 'VOICE' && Number.isFinite(durationNum) && durationNum > 0) {
          payload.duration = Math.round(durationNum);
        }
        if (contentType === 'VIDEO' && Number.isFinite(durationNum) && durationNum > 0) {
          payload.duration = Math.round(durationNum);
        }

        await sendForward(payload);
      }
    }

    // 只要有一条成功就刷新会话列表；全失败时保留弹窗，用户可直接重试
    if (sentCount === 0) {
      message.error('转发失败，请稍后重试');
      return;
    }
    if (failedCount > 0) {
      message.warning(`部分转发失败：成功 ${sentCount} 条，失败 ${failedCount} 条`);
    } else {
      message.success('转发成功');
    }
    emit('success');
    handleClose();
  } catch (e: any) {
    console.error('转发失败', e);
    message.error(e?.message || '转发失败');
  } finally {
    confirmLoading.value = false;
  }
}

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
  selectedMessages.value = [];
  selectedUsers.value = [];
}

// 初始化（外部调用）
function init(messages: MessageItem[]) {
  selectedMessages.value = messages;
  nextTick(() => {
    userSelectorRef.value?.show(selectedUsers.value);
  });
}

// 监听 visible
watch(
  () => props.visible,
  val => {
    if (!val) {
      selectedMessages.value = [];
      selectedUsers.value = [];
    } else if (props.messages && props.messages.length > 0) {
      // 使用外部传入的消息列表
      selectedMessages.value = [...props.messages];
    }
  },
  { immediate: true }
);

// 暴露方法
defineExpose({
  init
});
</script>

<template>
  <NModal
    :show="visible"
    class="forward-dialog-modal"
    preset="dialog"
    title="转发消息"
    :width="520"
    :mask-closable="false"
    :confirm-loading="confirmLoading"
    style="border-radius: 10px"
    @update:show="val => emit('update:visible', val)"
  >
    <div class="forward-container">
      <!-- 已选消息预览 -->
      <div class="message-preview">
        <div class="preview-header">
          <span>已选消息 ({{ selectedMessages.length }})</span>
        </div>
        <div class="preview-list">
          <div v-for="(msg, index) in selectedMessages" :key="index" class="preview-item">
            <template v-if="msg.contentType === 'TEXT'">
              <div class="text-content">{{ msg.content }}</div>
            </template>
            <template v-else-if="msg.contentType === 'IMAGE'">
              <div
                class="image-content clickable"
                role="button"
                tabindex="0"
                @click="openPreviewImage(msg)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <NImage
                  :src="getPreviewImageUrl(msg)"
                  width="60"
                  height="60"
                  object-fit="cover"
                  :preview-disabled="false"
                />
              </div>
            </template>
            <template v-else-if="msg.contentType === 'FILE'">
              <div
                class="msg-file-content clickable"
                role="button"
                tabindex="0"
                @click="handleFileClick(msg)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <i class="i-carbon-document" />
                <span>{{ msg.fileName || '文件' }}</span>
              </div>
            </template>
            <template v-else>
              <div class="text-content">[{{ msg.contentType }}]</div>
            </template>
          </div>
          <div v-if="selectedMessages.length === 0" class="empty-tip">暂无选择的转发消息</div>
        </div>
      </div>

      <!-- 已选用户预览 -->
      <div v-if="selectedUsers.length > 0" class="user-preview">
        <div class="preview-header">
          <span>转发给 ({{ selectedUsers.length }})</span>
        </div>
        <div class="selected-users">
          <div v-for="user in selectedUsers" :key="user.id" class="selected-user">
            <NImage :src="getAvatarUrl(user)" width="32" height="32" :img-props="{ style: 'border-radius: 50%;' }" />
            <span>{{ user.name || user.username || user.groupname }}</span>
          </div>
        </div>
      </div>
    </div>

    <template #action>
      <div class="dialog-actions">
        <button class="btn btn-default" :disabled="selectedMessages.length === 0" @click="handleShowUserSelector">
          <i class="i-carbon-add" />
          添加接收人
        </button>
        <div class="action-right">
          <button class="btn btn-default" @click="handleClose">取消</button>
          <button
            class="btn btn-primary"
            :disabled="selectedUsers.length === 0 || confirmLoading"
            @click="executeForward(selectedUsers)"
          >
            {{ confirmLoading ? '转发中...' : '转发' }}
          </button>
        </div>
      </div>
    </template>
  </NModal>

  <!-- 用户选择器 -->
  <UserSelector ref="userSelectorRef" :limit="10" @confirm="handleUserConfirm" />
</template>

<style scoped>
.forward-container {
  min-height: 200px;
}

.message-preview {
  margin-bottom: 16px;
}

.preview-header {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
}

.preview-list {
  max-height: 200px;
  overflow-y: auto;
}

.preview-item {
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  margin-bottom: 8px;
}

.preview-item:last-child {
  margin-bottom: 0;
}

.text-content {
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.image-content :deep(.n-image) {
  border-radius: 4px;
}

.msg-file-content {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-2);
}

.clickable {
  cursor: pointer;
}

.clickable:hover {
  opacity: 0.9;
}

.msg-file-content .icon-carbon {
  font-size: 20px;
  color: rgb(var(--primary-color));
}

.user-preview {
  margin-bottom: 16px;
}

.selected-users {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.selected-user {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: rgb(var(--primary-color) / 0.06);
  border-radius: 20px;
  font-size: 13px;
}

.selected-user span {
  max-width: 100px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.empty-tip {
  text-align: center;
  color: var(--text-3);
  font-size: 13px;
  padding: 20px;
}

.dialog-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}

.action-right {
  display: flex;
  gap: 12px;
}

.dialog-actions > .btn {
  margin-right: 16px;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  transition:
    transform 0.15s,
    opacity 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
}

.btn-default {
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  color: var(--text-2);
}

.btn-default:hover {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}

.btn-default:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background: rgb(var(--primary-color));
  border: 1px solid rgb(var(--primary-color));
  color: #fff;
}

.btn-primary:hover {
  background: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color));
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>

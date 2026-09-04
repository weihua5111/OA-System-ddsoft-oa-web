<script setup lang="ts">
/**
 * 消息转发弹窗组件
 * 使用公共 UserSelector 组件
 * @author chenweihua
 */
import { ref, computed, watch, nextTick } from 'vue';
import { NModal, NImage, useMessage } from 'naive-ui';

import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { request } from '@/service/request';

interface MessageItem {
  msgId?: string;
  cid?: string;
  id?: string;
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

const userSelectorRef = ref<{
  show: (users?: UserItem[]) => void;
} | null>(null);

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
  const fromId = (msg as any).fromid || (msg as any).fromId || (msg as any).userId || (msg as any).userid;
  if (fromId) {
    const idStr = String(fromId);

    // 先从内存缓存获取
    if (userInfoCache.value[idStr]) {
      const info = userInfoCache.value[idStr];
      return info.nickName || info.userName || '未知用户';
    }

    // 从 store 获取
    const profile = systemDesignStore.getImUserProfileById(fromId);
    if (profile?.name || profile?.nickName || profile?.userName) {
      return profile.name || profile.nickName || profile.userName;
    }

    // 20260807-迁移到 V2：/admin/mmLayIMData/getUsersInfo → GET /fe/im/session/userInfo?userId
    // 说明：V2 无批量接口，这里按单用户查询；响应体直接是用户资料（非按 id 键控的对象）。
    try {
      const res: any = await request({
        url: '/fe/im/session/userInfo',
        method: 'get',
        params: { userId: idStr },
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
  const fromId = (msg as any).fromid || (msg as any).fromId || (msg as any).userId || (msg as any).userid;
  if (fromId) {
    const idStr = String(fromId);
    if (userInfoCache.value[idStr]) {
      const info = userInfoCache.value[idStr];
      return info.nickName || info.userName || '用户' + idStr;
    }

    const profile = systemDesignStore.getImUserProfileById(fromId);
    if (profile?.name || profile?.nickName || profile?.userName) {
      return profile.name || profile.nickName || profile.userName;
    }

    // 缓存和 profile 都找不到，返回"用户"+ID
    return '用户' + idStr;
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
  // 兼容后端数字类型：0-文本 1-图片 2-文件 3-语音 4-视频 5-合并转发
  if (value === '0') return 'TEXT';
  if (value === '1') return 'IMAGE';
  if (value === '2') return 'FILE';
  if (value === '3') return 'VOICE';
  if (value === '4') return 'VIDEO';
  if (value === '5') return 'MERGE_FORWARD';
  // 如果是字符串类型且非标准值，检查是否包含文件特征
  if (value === 'FILE') return 'FILE';
  // 默认返回文本
  return 'TEXT';
}

function normalizeMediaUrl(url?: string) {
  const raw = (url || '').trim();
  if (!raw) return '';

  // Handle localhost URLs first - extract path and convert to /dev-api/ prefix
  // This must come before the generic http check
  if (raw.startsWith('http://localhost:8080/') || raw.startsWith('https://localhost:8080/')) {
    try {
      const parsed = new URL(raw);
      if (parsed.pathname.startsWith('/files/')) {
        return `/dev-api${parsed.pathname}${parsed.search}`;
      }
      if (parsed.pathname.startsWith('/api/files/')) {
        return `/dev-api${parsed.pathname.replace('/api', '')}${parsed.search}`;
      }
    } catch {
      // ignore
    }
  }

  // Handle localhost:8080/files/ pattern (alternative check)
  if (raw.includes('localhost:8080/files/')) {
    const match = raw.match(/localhost:8080(\/files\/.*)/);
    if (match) {
      return `/dev-api${match[1]}`;
    }
  }

  // Already has /dev-api/ pattern - keep as is
  if (raw.startsWith('/dev-api/')) {
    return raw;
  }

  // Already has /files/ pattern - add /dev-api/ prefix
  if (raw.startsWith('/files/')) {
    return '/dev-api' + raw;
  }

  // Handle files/xxx pattern (without leading slash)
  if (raw.startsWith('files/')) {
    return '/dev-api/' + raw;
  }

  // Handle /api/files/xxx pattern - convert to /dev-api/files/xxx
  if (raw.startsWith('/api/files/')) {
    return raw.replace('/api/files/', '/dev-api/files/');
  }

  // For relative paths starting with /, treat as /dev-api/ prefix
  if (raw.startsWith('/')) {
    return '/dev-api' + raw;
  }

  return raw;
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
  id: localStorage.getItem('USER_ID') || '',
  name: localStorage.getItem('USER_NAME') || '',
  avatar: localStorage.getItem('USER_PHOTO') || '',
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

    for (const user of users) {
      const toUserId = String(user.id ?? '').trim();
      const chatType = user.type || 'friend';
      if (!toUserId) {
        throw new Error('接收人ID为空，无法转发');
      }

      if (forwardMode === 'merge') {
        const date = Date.now();
        // 标题用原始会话的参与者名称
        // sessionName = 原始对话的对方(A), fromName = 当前用户(B)
        // 标题应该是 "A与B的聊天记录"
        const originalFromName = props.sessionName || '未知';
        const originalToName = props.fromName || '我';
        const toName = user.name || user.username || '好友';

        // 预加载所有消息发送者的用户信息
        const uniqueFromIds = [...new Set(
          selectedMessages.value
            .map(msg => String((msg as any).fromid || (msg as any).fromId || (msg as any).userId || (msg as any).userid || ''))
            .filter(Boolean)
        )];

        if (uniqueFromIds.length > 0) {
          console.log('[ForwardDialog] 准备获取用户信息的 IDs:', uniqueFromIds);
          // TODO(后端待补)：旧 /admin/mmLayIMData/getUsersInfo 批量接口在 V2 无对应；
          // V2 仅提供单用户 GET /fe/im/session/userInfo?userId，这里先跳过批量预加载，
          // 发送者名称由 getSenderNameByFromIdSync 的本地缓存兜底。如需完整名称可改为逐条查询。
          void uniqueFromIds;
        } else {
          console.log('[ForwardDialog] 没有找到 fromId');
        }

        // 调试：检查每条消息的 fromId
        selectedMessages.value.forEach((msg, idx) => {
          const fromId = (msg as any).fromid || (msg as any).fromId || (msg as any).userId || (msg as any).userid;
          const fromusername = (msg as any).fromusername || msg.fromName || (msg as any).username || (msg as any).fromUserName;
          console.log(`[ForwardDialog] 消息[${idx}] fromId: ${fromId}, fromusername: ${fromusername}`);
          console.log(`[ForwardDialog] 消息[${idx}] 完整字段:`, JSON.stringify(msg));
        });

        const mergePayload = {
          title: `${fromName}与${toName}的聊天记录`,
          createdAt: date,
          from: fromName,
          to: toName,
          items: selectedMessages.value.map((msg) => {
            // 根据 contentType 和文件字段综合判断类型
            const contentType = normalizeContentType(msg.contentType);
            const hasFileUrl = !!(msg.fileUrl || (msg as any).url || (msg as any)._parsed?.url || msg.content);
            const hasFileName = !!(msg.fileName);
            
            // 如果有文件名或文件 URL，优先判定为文件类型
            let type = contentType;
            if (hasFileName && type === 'TEXT') {
              type = 'FILE';
            }
            if (hasFileUrl && type === 'TEXT' && !msg.content?.trim()) {
              type = 'FILE';
            }
            
            // 兼容多种 URL 字段：fileUrl, url, _parsed.url, content
            const rawFileUrl = (msg as any).fileUrl || (msg as any).url || (msg as any)._parsed?.url || msg.content || '';
            return {
              sender: getSenderNameByFromIdSync(msg),
              type,
              text: type === 'TEXT' ? (msg.content || '') : '',
              fileName: msg.fileName || '',
              fileUrl: type !== 'TEXT' ? normalizeMediaUrl(rawFileUrl) : '',
              time: (msg as any).timestamp || (msg as any).sendTime || (msg as any).date || date,
            };
          }),
        };

        const payload = {
          toUserId,
          type: chatType,
          contentType: 'MERGE_FORWARD',
          content: JSON.stringify(mergePayload),
          fileName: '',
          fileSize: null,
          fileUrl: '',
        };

        // 20260807-迁移到 V2：/admin/mmLayIMData/message/send → POST /fe/im/message/send
        await request({
          url: '/fe/im/message/send',
          method: 'post',
          data: payload,
        });
        continue;
      }

      for (const msg of selectedMessages.value) {
        const contentType = String(msg.contentType || 'TEXT').toUpperCase();
        const payload = {
          toUserId,
          type: chatType,
          contentType,
          content: msg.content || msg.fileUrl || '',
          fileName: msg.fileName || '',
          fileSize: msg.fileSize ? Number(msg.fileSize) : null,
          fileUrl: msg.fileUrl || '',
        };

        // 20260807-迁移到 V2：/admin/mmLayIMData/message/send → POST /fe/im/message/send
        await request({
          url: '/fe/im/message/send',
          method: 'post',
          data: payload,
        });
      }
    }

    message.success('转发成功');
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
watch(() => props.visible, (val) => {
  if (!val) {
    selectedMessages.value = [];
    selectedUsers.value = [];
  } else if (props.messages && props.messages.length > 0) {
    // 使用外部传入的消息列表
    selectedMessages.value = [...props.messages];
  }
}, { immediate: true });

// 暴露方法
defineExpose({
  init,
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
    @update:show="(val) => emit('update:visible', val)"
  >
    <div class="forward-container">
      <!-- 已选消息预览 -->
      <div class="message-preview">
        <div class="preview-header">
          <span>已选消息 ({{ selectedMessages.length }})</span>
        </div>
        <div class="preview-list">
          <div
            v-for="(msg, index) in selectedMessages"
            :key="index"
            class="preview-item"
          >
            <template v-if="msg.contentType === 'TEXT'">
              <div class="text-content">{{ msg.content }}</div>
            </template>
            <template v-else-if="msg.contentType === 'IMAGE'">
              <div class="image-content clickable" @click="openPreviewImage(msg)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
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
              <div class="file-content clickable" @click="handleFileClick(msg)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <i class="i-carbon-document" />
                <span>{{ msg.fileName || '文件' }}</span>
              </div>
            </template>
            <template v-else>
              <div class="text-content">[{{ msg.contentType }}]</div>
            </template>
          </div>
          <div v-if="selectedMessages.length === 0" class="empty-tip">
            暂无选择的转发消息
          </div>
        </div>
      </div>

      <!-- 已选用户预览 -->
      <div v-if="selectedUsers.length > 0" class="user-preview">
        <div class="preview-header">
          <span>转发给 ({{ selectedUsers.length }})</span>
        </div>
        <div class="selected-users">
          <div
            v-for="user in selectedUsers"
            :key="user.id"
            class="selected-user"
          >
            <NImage
              :src="getAvatarUrl(user)"
              width="32"
              height="32"
              :img-props="{ style: 'border-radius: 50%;' }"
            />
            <span>{{ user.name || user.username || user.groupname }}</span>
          </div>
        </div>
      </div>
    </div>

    <template #action>
      <div class="dialog-actions">
        <button class="btn btn-default" @click="handleShowUserSelector" :disabled="selectedMessages.length === 0">
          <i class="i-carbon-add" />
          添加接收人
        </button>
        <div class="action-right">
          <button class="btn btn-default" @click="handleClose">取消</button>
          <button
            class="btn btn-primary"
            @click="executeForward(selectedUsers)"
            :disabled="selectedUsers.length === 0 || confirmLoading"
          >
            {{ confirmLoading ? '转发中...' : '转发' }}
          </button>
        </div>
      </div>
    </template>
  </NModal>

  <!-- 用户选择器 -->
  <UserSelector
    ref="userSelectorRef"
    :limit="10"
    @confirm="handleUserConfirm"
  />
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

.file-content {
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

.file-content .icon-carbon {
  font-size: 20px;
  color: #1890ff;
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
  background: #e6f7ff;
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
  transition: transform 0.15s, opacity 0.15s, background-color 0.15s, border-color 0.15s, color 0.15s, box-shadow 0.15s;
}

.btn-default {
  background: rgb(var(--container-bg-color));
  border: 1px solid #d9d9d9;
  color: var(--text-2);
}

.btn-default:hover {
  border-color: #1890ff;
  color: #1890ff;
}

.btn-default:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background: #1890ff;
  border: 1px solid #1890ff;
  color: #fff;
}

.btn-primary:hover {
  background: #40a9ff;
  border-color: #40a9ff;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>


<script setup lang="ts">
/**
 * 会议分享弹窗
 *
 * 支持选择分享人员，设置分享类型（聊天/系统消息/短信）
 */
import { ref, computed, onMounted } from 'vue';
import {
  NModal,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NSpace,
  NSelect,
  NAvatar,
  NTag,
  NCheckbox,
  NCheckboxGroup,
  useMessage
} from 'naive-ui';
;
import type { UserInfo } from '@/types';
import { shareMeeting } from '../api';

const props = defineProps<{
  visible: boolean;
  meetingId: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void;
}>();

const message = useMessage();

/** 提交状态 */
const loading = ref(false);

/** 分享人员列表 */
const userList = ref<Array<{ id: number; name: string; photo?: string }>>([]);

/** 分享类型 */
const shareType = ref<string>('2,3');

/** 分享类型选项 */
const shareTypeOptions = [
  { label: '发到聊天', value: '1' },
  { label: '系统消息', value: '2,3' },
  { label: '短信通知', value: '4' }
];

/** 获取分享类型选中状态 */
function getShareTypeChecked(val: string): boolean {
  return shareType.value.indexOf(val) !== -1;
}

/** 设置分享类型 */
function setShareType(val: string) {
  let type = shareType.value;

  if (type.indexOf(val) < 0) {
    type = type + ',' + val;
  } else {
    type = type.replace(val, '');
  }

  // 清理重复逗号
  type = type.replace(/,+/g, ',').replace(/^,|,$/g, '');

  shareType.value = type;
}

/** 添加分享人员 */
function handleAddUser() {
  // TODO: 调用用户选择器
  message.info('用户选择器功能开发中');
}

/** 移除分享人员 */
function handleRemoveUser(index: number) {
  userList.value.splice(index, 1);
}

/** 复制分享链接 */
function handleCopyLink() {
  const shareUrl = `${window.location.origin}/meeting/meetingDetails?id=${props.meetingId}`;
  navigator.clipboard.writeText(shareUrl);
  message.success('链接已复制到剪贴板');
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
}

/** 提交分享 */
async function handleSubmit() {
  if (userList.value.length === 0) {
    message.error('请选择分享用户');
    return;
  }

  loading.value = true;

  try {
    await shareMeeting({
      meetingId: props.meetingId,
      userIds: userList.value.map(u => u.id),
      shareType: shareType.value,
      contentUrl: '/meeting/meetingDetails?id=',
      appContentUrl: '/app/index.html#/meeting/meetingDetails?id='
    });
    message.success('分享成功');
    handleClose();
  } catch (error) {
    console.error('分享失败:', error);
    message.error('分享失败');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="会议分享"
    style="width: 500px;"
    @close="handleClose"
  >
    <NSpace vertical :size="20">
      <!-- 分享链接 -->
      <div class="share-link-section">
        <div class="section-label">分享链接</div>
        <NSpace>
          <NInput
            :value="`${window.location.origin}/meeting/meetingDetails?id=${meetingId}`"
            readonly
            style="flex: 1;"
          />
          <NButton type="primary" @click="handleCopyLink">复制链接</NButton>
        </NSpace>
      </div>

      <!-- 分享人员 -->
      <div class="user-select-section">
        <div class="section-label">分享人员</div>
        <div class="user-list">
          <div
            v-for="(user, index) in userList"
            :key="user.id"
            class="user-item"
          >
            <NAvatar :size="32" round>{{ user.name?.charAt(0) || 'U' }}</NAvatar>
            <span class="user-name">{{ user.name }}</span>
            <NButton
              quaternary
              circle
              size="small"
              @click="handleRemoveUser(index)"
            >
              <template #icon>
                <NIcon :component="CloseOutline" aria-hidden="true" />
              </template>
            </NButton>
          </div>
          <NButton quaternary @click="handleAddUser">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            添加
          </NButton>
        </div>
      </div>

      <!-- 分享类型 -->
      <div class="share-type-section">
        <div class="section-label">分享方式</div>
        <NSpace>
          <NButton
            v-for="opt in shareTypeOptions"
            :key="opt.value"
            :type="getShareTypeChecked(opt.value) ? 'primary' : 'default'"
            @click="setShareType(opt.value)"
          >
            {{ opt.label }}
          </NButton>
        </NSpace>
      </div>
    </NSpace>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="loading" @click="handleSubmit">
          分享
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.share-link-section,
.user-select-section,
.share-type-section {
  .section-label {
    font-size: 14px;
    font-weight: 500;
    color: #666;
    margin-bottom: 8px;
  }
}

.user-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 8px;
  min-height: 60px;

  .user-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 8px;
    background: rgb(var(--container-bg-color));
    border-radius: 20px;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);

    .user-name {
      max-width: 80px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}
</style>

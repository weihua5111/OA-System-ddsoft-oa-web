<script setup lang="tsx">
/**
 * 文件分享弹窗组件
 */
import { ref, computed, onMounted } from 'vue';
import {
  NModal,
  NCard,
  NIcon,
  NButton,
  NSpace,
  NInput,
  NInputGroup,
  NList,
  NListItem,
  NTag,
  NAvatar,
  NEmpty,
  NSpin,
  NText,
  useMessage
} from 'naive-ui';
import type { FileItem } from '@/types/api/file';
import { fetchShareToUser } from '@/service/api/file';
import { Icon } from '@iconify/vue';;

defineOptions({
  name: 'ShareModal'
});

interface Props {
  /** 是否显示 */
  visible: boolean;
  /** 要分享的文件 */
  file: FileItem | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
  (e: 'close'): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const selectedUsers = ref<Array<{ id: string | number; name: string; avatar?: string }>>([]);
const searchKeyword = ref('');

// 模拟用户列表（实际应从API获取）
const userList = ref<Array<{ id: string | number; name: string; nickName: string; avatar?: string }>>([
  { id: 1, name: '张三', nickName: 'zhangsan' },
  { id: 2, name: '李四', nickName: 'lisi' },
  { id: 3, name: '王五', nickName: 'wangwu' },
  { id: 4, name: '赵六', nickName: 'zhaoliu' }
]);

// 过滤后的用户列表
const filteredUsers = computed(() => {
  if (!searchKeyword.value) return userList.value;
  const keyword = searchKeyword.value.toLowerCase();
  return userList.value.filter(
    u => u.name.toLowerCase().includes(keyword) || u.nickName.toLowerCase().includes(keyword)
  );
});

// 选中的用户ID集合
const selectedUserIds = computed(() => new Set(selectedUsers.value.map(u => u.id)));

// 是否已选择某用户
function isUserSelected(userId: string | number): boolean {
  return selectedUserIds.value.has(userId);
}

// 切换用户选择
function toggleUser(user: { id: string | number; name: string; avatar?: string }) {
  const index = selectedUsers.value.findIndex(u => u.id === user.id);
  if (index > -1) {
    selectedUsers.value.splice(index, 1);
  } else {
    selectedUsers.value.push({ id: user.id, name: user.name, avatar: user.avatar });
  }
}

// 移除已选用户
function removeUser(userId: string | number) {
  const index = selectedUsers.value.findIndex(u => u.id === userId);
  if (index > -1) {
    selectedUsers.value.splice(index, 1);
  }
}

// 确认分享
async function handleConfirm() {
  if (selectedUsers.value.length === 0) {
    message.warning('请选择要分享的用户');
    return;
  }
  
  if (!props.file) {
    message.error('文件信息无效');
    return;
  }

  loading.value = true;
  try {
    const res = await fetchShareToUser({
      fileId: props.file.id,
      users: selectedUsers.value.map(u => u.id),
      pcAccessUrl: '/file',
      appAccessUrl: '/FileSystem'
    });

    if (res.code === 0 || res.code === '0') {
      message.success('文件分享成功');
      emit('success');
      handleClose();
    } else {
      message.error(res.message || res.msg || '分享失败');
    }
  } catch (error) {
    console.error('分享失败:', error);
    message.error('分享失败');
  } finally {
    loading.value = false;
  }
}

// 关闭弹窗
function handleClose() {
  selectedUsers.value = [];
  searchKeyword.value = '';
  emit('update:visible', false);
  emit('close');
}
</script>

<template>
  <NModal
    :show="props.visible"
    preset="card"
    title="文件分享"
    :style="{ width: '500px' }"
    :mask-closable="false"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <div class="share-modal-content">
      <!-- 已选用户 -->
      <div v-if="selectedUsers.length > 0" class="selected-users">
        <div class="section-title">
          <Icon icon="ion:-share-outline" aria-hidden="true" />
          <span>已选择 {{ selectedUsers.length }} 人</span>
        </div>
        <div class="selected-user-tags">
          <NTag
            v-for="user in selectedUsers"
            :key="user.id"
            closable
            @close="removeUser(user.id)"
            size="small"
          >
            {{ user.name }}
          </NTag>
        </div>
      </div>

      <!-- 用户搜索 -->
      <div class="user-search">
        <NInput
          v-model:value="searchKeyword"
          placeholder="搜索用户..."
          clearable
          size="small"
        >
          <template #prefix>
            <Icon icon="ion:-person-add-outline" aria-hidden="true" />
          </template>
        </NInput>
      </div>

      <!-- 用户列表 -->
      <div class="user-list">
        <NEmpty v-if="filteredUsers.length === 0" description="暂无用户" size="small" />
        <div
          v-for="user in filteredUsers"
          :key="user.id"
          class="user-item"
          :class="{ 'is-selected': isUserSelected(user.id) }"
          @click="toggleUser(user)"
         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          <NAvatar :size="32" round>
            {{ user.name?.charAt(0) || '?' }}
          </NAvatar>
          <div class="user-info">
            <div class="user-name">{{ user.name }}</div>
            <div class="user-nick">@{{ user.nickName }}</div>
          </div>
          <Icon icon="ion:-checkmark-circle" aria-hidden="true" />
        </div>
      </div>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton
          type="primary"
          :loading="loading"
          :disabled="selectedUsers.length === 0"
          @click="handleConfirm"
        >
          确认分享
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.share-modal-content {
  .section-title {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    color: #666;
    margin-bottom: 8px;
  }

  .selected-users {
    margin-bottom: 16px;
    padding: 12px;
    background: var(--hover-bg-color);
    border-radius: 8px;

    .selected-user-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
  }

  .user-search {
    margin-bottom: 12px;
  }

  .user-list {
    max-height: 300px;
    overflow-y: auto;

    .user-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 12px;
      border-radius: 8px;
      cursor: pointer;
      transition: background 0.2s;

      &:hover {
        background: var(--hover-bg-color);
      }

      &.is-selected {
        background: #e8f4fd;
      }

      .user-info {
        flex: 1;

        .user-name {
          font-size: 14px;
          color: #333;
        }

        .user-nick {
          font-size: 12px;
          color: #999;
        }
      }
    }
  }
}
</style>

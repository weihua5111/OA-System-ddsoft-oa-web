<script setup lang="ts">
/**
 * 人员选择器组件
 * @author chenweihua
 */
import { ref, computed } from 'vue';
import { NModal, NInput, NButton, NEmpty, NAvatar, NSpace, NSpin } from 'naive-ui';

import type { ContractMember } from '@/service/api/contract-types';

defineOptions({ name: 'UserSelector' });

interface Props {
  visible: boolean;
  selectedUsers?: ContractMember[];
  limit?: number; // 0表示不限制
  title?: string;
}

const props = withDefaults(defineProps<Props>(), {
  selectedUsers: () => [],
  limit: 0,
  title: '选择人员'
});

const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void;
  (e: 'confirm', users: ContractMember[]): void;
  (e: 'cancel'): void;
}>();

const loading = ref(false);
const searchKeyword = ref('');
const selectedUsersLocal = ref<ContractMember[]>([]);

// 模拟用户列表数据
const userList = ref<ContractMember[]>([
  { id: 1, name: '张三', userImage: '', photo: '' },
  { id: 2, name: '李四', userImage: '', photo: '' },
  { id: 3, name: '王五', userImage: '', photo: '' }
]);

// 过滤后的用户列表
const filteredUsers = computed(() => {
  if (!searchKeyword.value) return userList.value;
  return userList.value.filter(user => 
    user.name?.includes(searchKeyword.value) || user.userName?.includes(searchKeyword.value)
  );
});

// 选中的用户
const isSelected = (user: ContractMember) => {
  return selectedUsersLocal.value.some(u => u.id === user.id || u.userId === user.id);
};

// 切换选择
function toggleSelect(user: ContractMember) {
  const index = selectedUsersLocal.value.findIndex(u => u.id === user.id || u.userId === user.id);
  if (index > -1) {
    selectedUsersLocal.value.splice(index, 1);
  } else {
    if (props.limit === 1) {
      selectedUsersLocal.value = [user];
    } else if (props.limit === 0 || selectedUsersLocal.value.length < props.limit) {
      selectedUsersLocal.value.push(user);
    }
  }
}

// 移除用户
function removeUser(index: number) {
  selectedUsersLocal.value.splice(index, 1);
}

// 确认选择
function handleConfirm() {
  emit('confirm', selectedUsersLocal.value);
  handleCancel();
}

// 取消
function handleCancel() {
  emit('update:visible', false);
  emit('cancel');
}

// 初始化选中用户
function initSelected() {
  selectedUsersLocal.value = [...props.selectedUsers];
}

// 监听visible变化
import { watch } from 'vue';
watch(() => props.visible, (val) => {
  if (val) {
    initSelected();
  }
});
</script>

<template>
  <n-modal
    :show="visible"
    :mask-closable="false"
    preset="card"
    :title="title"
    style="width: 600px; max-width: 90vw;"
    @update:show="(val) => emit('update:visible', val)"
  >
    <div class="user-selector">
      <!-- 已选用户 -->
      <div v-if="selectedUsersLocal.length > 0" class="selected-area">
        <div class="selected-title">已选人员 ({{ selectedUsersLocal.length }}<span v-if="limit > 0">/{{ limit }}</span>)</div>
        <div class="selected-list">
          <div
            v-for="(user, index) in selectedUsersLocal"
            :key="user.id || index"
            class="selected-item"
          >
            <n-avatar
              :src="user.userImage || user.photo"
              :size="32"
              round
            />
            <span class="user-name">{{ user.name || user.userName }}</span>
            <n-button text size="small" @click="removeUser(index)">
              <icon-park-outline-close />
            </n-button>
          </div>
        </div>
      </div>

      <!-- 搜索 -->
      <div class="search-area">
        <n-input
          v-model:value="searchKeyword"
          placeholder="搜索人员..."
          clearable
        >
          <template #prefix>
            <icon-park-outline-search />
          </template>
        </n-input>
      </div>

      <!-- 用户列表 -->
      <div class="user-list">
        <n-spin :show="loading">
          <div v-if="filteredUsers.length === 0" class="empty">
            <n-empty description="暂无数据" />
          </div>
          <div v-else class="user-grid">
            <div
              v-for="user in filteredUsers"
              :key="user.id || user.userId"
              class="user-item"
              :class="{ 'is-selected': isSelected(user) }"
              @click="toggleSelect(user)"
             role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <n-avatar
                :src="user.userImage || user.photo"
                :size="48"
                round
              />
              <div class="user-info">
                <div class="user-name">{{ user.name || user.userName }}</div>
              </div>
              <div v-if="isSelected(user)" class="selected-badge">
                <icon-park-outline-check />
              </div>
            </div>
          </div>
        </n-spin>
      </div>
    </div>

    <template #footer>
      <n-space justify="end">
        <n-button @click="handleCancel">取消</n-button>
        <n-button type="primary" @click="handleConfirm">确定</n-button>
      </n-space>
    </template>
  </n-modal>
</template>

<style scoped>
.user-selector {
  min-height: 300px;
  max-height: 500px;
  display: flex;
  flex-direction: column;
}

.selected-area {
  margin-bottom: 16px;
  padding: 12px;
  background: var(--n-color);
  border-radius: 8px;
}

.selected-title {
  font-size: 13px;
  color: var(--n-text-color-3);
  margin-bottom: 8px;
}

.selected-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.selected-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  background: var(--n-color-hover);
  border-radius: 16px;
}

.selected-item .user-name {
  font-size: 13px;
}

.search-area {
  margin-bottom: 16px;
}

.user-list {
  flex: 1;
  overflow-y: auto;
}

.empty {
  padding: 40px 0;
}

.user-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.user-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 8px;
  background: var(--n-color);
  border-radius: 8px;
  cursor: pointer;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
  border: 2px solid transparent;
}

.user-item:hover {
  background: var(--n-color-hover);
}

.user-item.is-selected {
  border-color: var(--n-primary-color);
  background: var(--n-primary-color-hover);
}

.user-info {
  margin-top: 8px;
  text-align: center;
}

.user-info .user-name {
  font-size: 13px;
  color: var(--n-text-color);
}

.selected-badge {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 20px;
  height: 20px;
  background: var(--n-primary-color);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 12px;
}
</style>

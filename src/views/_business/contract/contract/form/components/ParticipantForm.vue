<script setup lang="ts">
/**
 * 参与方表单组件
 *
 * 提供合同负责人、成员和抄送人的选择管理
 */
import { ref, computed } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import {
  NCard,
  NButton,
  NIcon,
  NSpace,
  NAvatar,
  NPopconfirm,
  NEmpty,
  NGrid,
  NGi,
  NTag,
  NText
} from 'naive-ui';
;
import type { ContractFormData } from '../../types';

interface Props {
  /** 表单数据 */
  modelValue: ContractFormData;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: ContractFormData): void;
}>();

const authStore = useAuthStore();

/** 负责人列表 */
const principalList = computed({
  get: () => props.modelValue.principalList || [],
  set: (val) => {
    emit('update:modelValue', {
      ...props.modelValue,
      principalList: val
    });
  }
});

/** 成员列表 */
const contractMember = computed({
  get: () => props.modelValue.contractMember || [],
  set: (val) => {
    emit('update:modelValue', {
      ...props.modelValue,
      contractMember: val
    });
  }
});

/** 抄送成员列表 */
const ccPersonnel = computed({
  get: () => props.modelValue.cCpersonnel || [],
  set: (val) => {
    emit('update:modelValue', {
      ...props.modelValue,
      cCpersonnel: val
    });
  }
});

/** 当前选择类型 */
const currentSelectType = ref<'principal' | 'member' | 'cc'>('principal');

/** 模拟用户选择器弹窗 */
const userSelectorVisible = ref(false);

/** 模拟用户列表 */
const mockUserList = ref([
  { id: '1', name: '张三', photo: '/image/touxiang.svg', dept: '技术部', post: '经理' },
  { id: '2', name: '李四', photo: '/image/touxiang.svg', dept: '市场部', post: '主管' },
  { id: '3', name: '王五', photo: '/image/touxiang.svg', dept: '财务部', post: '会计' },
  { id: '4', name: '赵六', photo: '/image/touxiang.svg', dept: '人事部', post: '专员' },
  { id: '5', name: '孙七', photo: '/image/touxiang.svg', dept: '技术部', post: '工程师' }
]);

/** 已选择的用户 */
const selectedUsers = ref<Array<{ id: string; name: string; photo?: string }>>([]);

/** 打开用户选择器 */
function openUserSelector(type: 'principal' | 'member' | 'cc') {
  currentSelectType.value = type;

  // 根据类型初始化已选用户
  if (type === 'principal') {
    selectedUsers.value = [...principalList.value];
  } else if (type === 'member') {
    selectedUsers.value = [...contractMember.value];
  } else {
    selectedUsers.value = [...ccPersonnel.value];
  }

  userSelectorVisible.value = true;
}

/** 确认选择用户 */
function handleConfirmSelect() {
  if (currentSelectType.value === 'principal') {
    principalList.value = [...selectedUsers.value];
  } else if (currentSelectType.value === 'member') {
    contractMember.value = [...selectedUsers.value];
  } else {
    ccPersonnel.value = [...selectedUsers.value];
  }

  userSelectorVisible.value = false;
}

/** 取消选择 */
function handleCancelSelect() {
  userSelectorVisible.value = false;
}

/** 添加用户到选择列表 */
function handleAddUser(user: typeof mockUserList.value[0]) {
  if (currentSelectType.value === 'principal') {
    // 负责人只能选一个
    selectedUsers.value = [user];
  } else {
    // 检查是否已存在
    const exists = selectedUsers.value.some(u => u.id === user.id);
    if (!exists) {
      selectedUsers.value.push(user);
    }
  }
}

/** 从选择列表移除用户 */
function handleRemoveUser(index: number) {
  selectedUsers.value.splice(index, 1);
}

/** 获取头像URL */
function getAvatarUrl(photo?: string): string {
  return photo || '/image/touxiang.svg';
}

/** 删除负责人 */
function handleDeletePrincipal(index: number) {
  const list = [...principalList.value];
  list.splice(index, 1);
  principalList.value = list;
}

/** 删除成员 */
function handleDeleteMember(index: number) {
  const list = [...contractMember.value];
  list.splice(index, 1);
  contractMember.value = list;
}

/** 删除抄送人 */
function handleDeleteCC(index: number) {
  const list = [...ccPersonnel.value];
  list.splice(index, 1);
  ccPersonnel.value = list;
}

/** 检查用户是否已选 */
function isUserSelected(userId: string): boolean {
  return selectedUsers.value.some(u => u.id === userId);
}
</script>

<template>
  <div class="participant-form">
    <NGrid :cols="3" :x-gap="16" :y-gap="16">
      <!-- 负责人 -->
      <NGi>
        <NCard title="合同负责人" :bordered="false" size="small">
          <template #header-extra>
            <NButton size="tiny" type="primary" @click="openUserSelector('principal')">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              选择
            </NButton>
          </template>

          <div class="user-list">
            <div v-if="principalList.length === 0" class="empty-placeholder">
              <NText depth="3">暂无负责人</NText>
            </div>

            <div v-for="(user, index) in principalList" :key="user.id" class="user-item">
              <NAvatar
                :size="40"
                round
                :src="getAvatarUrl(user.photo)"
              />
              <div class="user-info">
                <div class="user-name">{{ user.name }}</div>
              </div>
              <NPopconfirm
                @positive-click="handleDeletePrincipal(index)"
              >
                <template #trigger>
                  <NButton size="tiny" text type="error">
                    <template #icon>
                      <NIcon :component="TrashOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                </template>
                确定移除该负责人？
              </NPopconfirm>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 合同成员 -->
      <NGi>
        <NCard title="合同成员" :bordered="false" size="small">
          <template #header-extra>
            <NButton size="tiny" type="primary" @click="openUserSelector('member')">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              添加
            </NButton>
          </template>

          <div class="user-list">
            <div v-if="contractMember.length === 0" class="empty-placeholder">
              <NText depth="3">暂无成员</NText>
            </div>

            <div v-for="(user, index) in contractMember" :key="user.id" class="user-item">
              <NAvatar
                :size="40"
                round
                :src="getAvatarUrl(user.photo)"
              />
              <div class="user-info">
                <div class="user-name">{{ user.name }}</div>
              </div>
              <NPopconfirm
                @positive-click="handleDeleteMember(index)"
              >
                <template #trigger>
                  <NButton size="tiny" text type="error">
                    <template #icon>
                      <NIcon :component="TrashOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                </template>
                确定移除该成员？
              </NPopconfirm>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 抄送成员 -->
      <NGi>
        <NCard title="抄送成员" :bordered="false" size="small">
          <template #header-extra>
            <NButton size="tiny" type="primary" @click="openUserSelector('cc')">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              添加
            </NButton>
          </template>

          <div class="user-list">
            <div v-if="ccPersonnel.length === 0" class="empty-placeholder">
              <NText depth="3">暂无抄送人</NText>
            </div>

            <div v-for="(user, index) in ccPersonnel" :key="user.id" class="user-item">
              <NAvatar
                :size="40"
                round
                :src="getAvatarUrl(user.photo)"
              />
              <div class="user-info">
                <div class="user-name">{{ user.name }}</div>
              </div>
              <NPopconfirm
                @positive-click="handleDeleteCC(index)"
              >
                <template #trigger>
                  <NButton size="tiny" text type="error">
                    <template #icon>
                      <NIcon :component="TrashOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                </template>
                确定移除该抄送人？
              </NPopconfirm>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 用户选择器弹窗（模拟） -->
    <NCard
      v-model:show="userSelectorVisible"
      title="选择用户"
      :bordered="false"
      class="user-selector-modal"
      :segmented="{ content: true, footer: true }"
    >
      <template #header-extra>
        <NTag v-if="currentSelectType === 'principal'" type="warning" size="small">负责人（单选）</NTag>
        <NTag v-else type="info" size="small">成员/抄送人（多选）</NTag>
      </template>

      <div class="selector-content">
        <!-- 已选用户 -->
        <div class="selected-users">
          <div class="section-title">已选用户</div>
          <div v-if="selectedUsers.length === 0" class="empty-selected">
            <NText depth="3">请从右侧选择用户</NText>
          </div>
          <div v-else class="selected-list">
            <div v-for="(user, index) in selectedUsers" :key="user.id" class="selected-item">
              <NAvatar :size="32" round :src="getAvatarUrl(user.photo)" />
              <span class="selected-name">{{ user.name }}</span>
              <NButton size="tiny" text @click="handleRemoveUser(index)">
                <template #icon>
                  <NIcon :component="TrashOutline" aria-hidden="true" />
                </template>
              </NButton>
            </div>
          </div>
        </div>

        <!-- 可选用户列表 -->
        <div class="available-users">
          <div class="section-title">可选用户</div>
          <div class="user-grid">
            <div
              v-for="user in mockUserList"
              :key="user.id"
              class="user-card"
              :class="{ selected: isUserSelected(user.id) }"
              @click="handleAddUser(user)"
             role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <NAvatar :size="48" round :src="getAvatarUrl(user.photo)" />
              <div class="user-card-info">
                <div class="user-card-name">{{ user.name }}</div>
                <div class="user-card-dept">{{ user.dept }} / {{ user.post }}</div>
              </div>
              <NTag v-if="isUserSelected(user.id)" type="success" size="tiny" round>已选</NTag>
            </div>
          </div>
        </div>
      </div>

      <template #footer>
        <div class="selector-footer">
          <NSpace justify="end">
            <NButton @click="handleCancelSelect">取消</NButton>
            <NButton type="primary" @click="handleConfirmSelect">确定</NButton>
          </NSpace>
        </div>
      </template>
    </NCard>
  </div>
</template>

<style scoped>
.participant-form {
  padding: 8px 0;
}

.user-list {
  min-height: 100px;
}

.empty-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 0;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid #f0f0f0;
}

.user-item:last-child {
  border-bottom: none;
}

.user-info {
  flex: 1;
}

.user-name {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.user-selector-modal {
  max-width: 800px;
}

.selector-content {
  display: grid;
  grid-template-columns: 200px 1fr;
  gap: 16px;
  min-height: 300px;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  color: #666;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #f0f0f0;
}

.selected-users {
  padding-right: 16px;
  border-right: 1px solid #f0f0f0;
}

.empty-selected {
  padding: 24px 0;
  text-align: center;
}

.selected-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.selected-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.selected-name {
  flex: 1;
  font-size: 13px;
}

.available-users {
  overflow-y: auto;
}

.user-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.user-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  cursor: pointer;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.user-card:hover {
  border-color: #0088fe;
  background: #f0f7ff;
}

.user-card.selected {
  border-color: #67c23a;
  background: #f0f9eb;
}

.user-card-info {
  flex: 1;
}

.user-card-name {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.user-card-dept {
  font-size: 12px;
  color: #999;
  margin-top: 2px;
}

.selector-footer {
  padding-top: 12px;
}
</style>

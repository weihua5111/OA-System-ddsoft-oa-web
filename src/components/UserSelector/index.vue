<script setup lang="ts">
/**
 * 公共用户选择器组件
 * 支持：消息会话、群聊、联系人搜索选择
 * 与j前端 forwardMessage.vue 100% 对齐
 * @author chenweihua
 */
import { computed, ref, watch } from 'vue';
import { NCheckbox, NImage, NInput, NModal, NSpin, NTabPane, NTabs, useMessage } from 'naive-ui';
import { request } from '@/service/request';
import { useAuthStore } from '@/store/modules/auth';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { $t } from '@/locales';

interface UserItem {
  id: string | number;
  name?: string;
  groupname?: string;
  username?: string;
  avatar?: string;
  photo?: string;
  status?: string;
  type?: string;
}

interface Props {
  visible: boolean;
  /** 选择模式：single 单选，multiple 多选 */
  mode?: 'single' | 'multiple';
  /** 是否显示已选用户区域 */
  showSelected?: boolean;
  /** 最大选择数量（multiple 模式有效） */
  maxSelect?: number;
  /** 是否禁止选择自己 */
  disabledMe?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  mode: 'multiple',
  showSelected: true,
  maxSelect: 0,
  disabledMe: false
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', users: UserItem[]): void;
  (e: 'cancel'): void;
}>();

const message = useMessage();
const systemDesignStore = useSystemDesignStore();
const authStore = useAuthStore();

// 状态
const activeTab = ref('1');
const searchValue = ref('');
const searchUserList = ref<UserItem[]>([]);
const searchLoading = ref(false);
const confirmLoading = ref(false);
const selectedUsers = ref<UserItem[]>([]);
const searchTimer = ref<ReturnType<typeof setTimeout> | null>(null);

// 当前用户ID：以 auth store 为准（USER_ID 键早已无人写入，裸读恒为空）
const currentUserId = computed(() => String(authStore?.userInfo?.user?.userId || ''));

// 消息会话列表
const messageList = computed(() => systemDesignStore.messageList || []);

// 群聊列表
const groupChatList = computed(() => systemDesignStore.groupChatList || []);

// 部门数据
const deptData = computed(() => systemDesignStore.deptData || []);

// 常用联系人
const oftenData = computed(() => systemDesignStore.oftenData || []);

// 收藏联系人
const favData = computed(() => systemDesignStore.favData || []);

// 已选ID列表
const selectedIds = computed(() => selectedUsers.value.map(u => String(u.id)));

// 初始化
async function init() {
  // 确保联系人数据已加载
  if (deptData.value.length === 0) {
    await systemDesignStore.getDeptUserDataAction();
  }
}

// 搜索用户
async function searchUsers(keyword: string) {
  if (!keyword.trim()) {
    searchUserList.value = [];
    return;
  }

  searchLoading.value = true;
  try {
    const res = await request({
      url: '/admin/userselector/list',
      method: 'get',
      params: {
        id: '$search',
        name: keyword.trim(),
        pageSize: 50
      }
    });

    const list = Array.isArray(res) ? res : res?.data || res || [];
    searchUserList.value = list.map((item: any) => ({
      ...item,
      type: 'friend'
    }));
  } catch (e) {
    console.error('搜索用户失败', e);
    searchUserList.value = [];
  } finally {
    searchLoading.value = false;
  }
}

// 防抖搜索
watch(searchValue, val => {
  if (searchTimer.value) {
    clearTimeout(searchTimer.value);
  }
  searchTimer.value = setTimeout(() => {
    searchUsers(val);
  }, 500);
});

// 加载部门用户
async function loadDeptUsers(dept: any) {
  if (dept.users) return; // 已有用户列表
  try {
    const res = await request({
      url: '/admin/userselector/list',
      method: 'get',
      params: {
        id: dept.key,
        pageSize: 9999
      }
    });
    const list = Array.isArray(res) ? res : res?.data || res || [];
    dept.users = list;
  } catch (e) {
    console.error('加载部门用户失败', e);
  }
}

// 点击用户（选择/取消）
function clickUser(user: UserItem) {
  const userId = String(user.id);

  // 禁止选择自己
  if (props.disabledMe && userId === currentUserId.value) {
    return;
  }

  const index = selectedIds.value.indexOf(userId);
  if (index >= 0) {
    // 已选中，取消选择
    selectedUsers.value.splice(index, 1);
  } else {
    // 未选中，添加选择
    if (props.mode === 'single') {
      // 单选模式
      selectedUsers.value = [user];
    } else {
      // 多选模式
      if (props.maxSelect > 0 && selectedUsers.value.length >= props.maxSelect) {
        message.warning($t('selector.maxSelectWarning', { n: props.maxSelect }));
        return;
      }
      selectedUsers.value.push(user);
    }
  }
}

// 判断用户是否已选中
function isSelected(user: UserItem): boolean {
  return selectedIds.value.includes(String(user.id));
}

// 移除已选用户
function removeUser(user: UserItem) {
  const index = selectedUsers.value.findIndex(u => String(u.id) === String(user.id));
  if (index >= 0) {
    selectedUsers.value.splice(index, 1);
  }
}

// 头像URL处理
function getAvatarUrl(user: UserItem): string {
  const avatar = user.avatar || user.photo || '';
  if (!avatar) return '/image/touxiang.svg';
  return avatar.startsWith('/') ? `/api${avatar}` : avatar;
}

// 名称处理
function getName(user: UserItem): string {
  return user.name || user.username || user.groupname || $t('selector.unknown');
}

// 获取用户类型
function getUserType(user: UserItem): string {
  return user.type || 'friend';
}

// 头像加载失败
function handleAvatarError(e: Event) {
  const target = e.target as HTMLImageElement;
  target.src = '/image/touxiang.svg';
}

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

// 确认选择
function handleConfirm() {
  if (selectedUsers.value.length === 0) {
    message.warning($t('selector.pleaseSelectAtLeastOne'));
    return;
  }
  confirmLoading.value = true;
  emit('confirm', [...selectedUsers.value]);
  emit('update:visible', false);
  confirmLoading.value = false;
}

// 监听 visible 变化
watch(
  () => props.visible,
  val => {
    if (val) {
      init();
    } else {
      // 重置状态
      activeTab.value = '1';
      searchValue.value = '';
      searchUserList.value = [];
    }
  }
);

// 暴露方法
defineExpose({
  init,
  getSelectedUsers: () => [...selectedUsers.value],
  clearSelected: () => {
    selectedUsers.value = [];
  }
});
</script>

<template>
  <NModal
    :show="visible"
    class="user-selector-modal"
    preset="dialog"
    :title="$t('selector.title')"
    :width="1400"
    :mask-closable="false"
    :confirm-loading="confirmLoading"
    style="border-radius: 10px"
    @update:show="val => emit('update:visible', val)"
  >
    <div class="user-selector-container">
      <!-- 左侧选择区域 -->
      <div class="selector-left">
        <NTabs v-model:value="activeTab" type="line" size="small">
          <!-- 消息会话 -->
          <NTabPane name="1" :tab="$t('selector.tabMessages')">
            <div class="user-list">
              <div
                v-for="item in messageList"
                :key="item.id"
                class="user-item"
                :class="[{ 'is-selected': isSelected(item) }]"
                role="button"
                tabindex="0"
                @click="clickUser(item)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <NCheckbox :checked="isSelected(item)" />
                <NImage
                  :src="getAvatarUrl(item)"
                  width="32"
                  height="32"
                  :img-props="{ style: 'border-radius: 4px;', onerror: 'this.src=\'/image/touxiang.svg\'' }"
                />
                <span class="user-name">{{ getName(item) }}</span>
              </div>
              <div v-if="messageList.length === 0" class="empty-tip">{{ $t('selector.emptyConversations') }}</div>
            </div>
          </NTabPane>

          <!-- 群聊 -->
          <NTabPane name="2" :tab="$t('selector.tabGroups')">
            <div class="user-list">
              <div
                v-for="item in groupChatList"
                :key="item.id"
                class="user-item"
                :class="[{ 'is-selected': isSelected(item) }]"
                role="button"
                tabindex="0"
                @click="clickUser({ ...item, type: 'group' })"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <NCheckbox :checked="isSelected(item)" />
                <NImage
                  :src="getAvatarUrl(item)"
                  width="32"
                  height="32"
                  :img-props="{ style: 'border-radius: 4px;', onerror: 'this.src=\'/image/touxiang.svg\'' }"
                />
                <span class="user-name">{{ getName(item) }}</span>
              </div>
              <div v-if="groupChatList.length === 0" class="empty-tip">{{ $t('selector.emptyGroups') }}</div>
            </div>
          </NTabPane>

          <!-- 联系人 -->
          <NTabPane name="3" :tab="$t('selector.tabContacts')">
            <!-- 搜索框 -->
            <div class="search-box">
              <NInput v-model:value="searchValue" :placeholder="$t('selector.searchPeople')" clearable size="small">
                <template #prefix>
                  <i class="icon-carbon:search" />
                </template>
              </NInput>
            </div>

            <!-- 搜索结果 -->
            <div v-if="searchValue.trim()" class="user-list">
              <NSpin :show="searchLoading">
                <div
                  v-for="item in searchUserList"
                  :key="item.id"
                  class="user-item"
                  :class="[{ 'is-selected': isSelected(item) }]"
                  role="button"
                  tabindex="0"
                  @click="clickUser(item)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NCheckbox :checked="isSelected(item)" />
                  <NImage
                    :src="getAvatarUrl(item)"
                    width="32"
                    height="32"
                    :img-props="{ style: 'border-radius: 50%;', onerror: 'this.src=\'/image/touxiang.svg\'' }"
                  />
                  <span class="user-name">{{ getName(item) }}</span>
                </div>
                <div v-if="!searchLoading && searchUserList.length === 0" class="empty-tip">
                  {{ $t('selector.noUserFound') }}
                </div>
              </NSpin>
            </div>

            <!-- 组织架构树 -->
            <div v-else class="dept-tree">
              <!-- 常用联系人 -->
              <div v-if="oftenData.length > 0" class="dept-section">
                <div class="dept-title">{{ $t('selector.recentContacts') }}</div>
                <div
                  v-for="item in oftenData"
                  :key="item.id"
                  class="user-item"
                  :class="[{ 'is-selected': isSelected(item) }]"
                  role="button"
                  tabindex="0"
                  @click="clickUser(item)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NCheckbox :checked="isSelected(item)" />
                  <NImage
                    :src="getAvatarUrl(item)"
                    width="32"
                    height="32"
                    :img-props="{ style: 'border-radius: 50%;', onerror: 'this.src=\'/image/touxiang.svg\'' }"
                  />
                  <span class="user-name">{{ getName(item) }}</span>
                </div>
              </div>

              <!-- 收藏联系人 -->
              <div v-if="favData.length > 0" class="dept-section">
                <div class="dept-title">{{ $t('selector.myFavorites') }}</div>
                <div
                  v-for="item in favData"
                  :key="item.id"
                  class="user-item"
                  :class="[{ 'is-selected': isSelected(item) }]"
                  role="button"
                  tabindex="0"
                  @click="clickUser(item)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NCheckbox :checked="isSelected(item)" />
                  <NImage
                    :src="getAvatarUrl(item)"
                    width="32"
                    height="32"
                    :img-props="{ style: 'border-radius: 50%;', onerror: 'this.src=\'/image/touxiang.svg\'' }"
                  />
                  <span class="user-name">{{ getName(item) }}</span>
                </div>
              </div>

              <!-- 组织架构 -->
              <div v-for="dept in deptData" :key="dept.key || dept.id" class="dept-section">
                <div
                  class="dept-title"
                  role="button"
                  tabindex="0"
                  @click="loadDeptUsers(dept)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <i class="icon-carbon:folder" />
                  {{ dept.name }}
                  <span class="dept-count">({{ dept.num || dept.users?.length || 0 }})</span>
                </div>
                <div v-if="dept.users" class="dept-users">
                  <div
                    v-for="item in dept.users"
                    :key="item.id"
                    class="user-item"
                    :class="[{ 'is-selected': isSelected(item) }]"
                    role="button"
                    tabindex="0"
                    @click="clickUser(item)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <NCheckbox :checked="isSelected(item)" />
                    <NImage
                      :src="getAvatarUrl(item)"
                      width="32"
                      height="32"
                      :img-props="{ style: 'border-radius: 50%;', onerror: 'this.src=\'/image/touxiang.svg\'' }"
                    />
                    <span class="user-name">{{ getName(item) }}</span>
                  </div>
                </div>
              </div>

              <div v-if="deptData.length === 0 && oftenData.length === 0 && favData.length === 0" class="empty-tip">
                {{ $t('selector.emptyContacts') }}
              </div>
            </div>
          </NTabPane>
        </NTabs>
      </div>

      <!-- 右侧已选区域 -->
      <div v-if="showSelected" class="selector-right">
        <div class="selected-header">
          <span>
            {{ $t('selector.selectedCount', { n: selectedUsers.length }) }}
          </span>
          <span v-if="maxSelect > 0" class="max-tip">{{ $t('selector.maxSelected', { n: maxSelect }) }}</span>
        </div>
        <div class="selected-list">
          <div v-for="item in selectedUsers" :key="item.id" class="selected-item">
            <NImage
              :src="getAvatarUrl(item)"
              width="32"
              height="32"
              :img-props="{ style: 'border-radius: 50%;', onerror: 'this.src=\'/image/touxiang.svg\'' }"
            />
            <span class="selected-name">{{ getName(item) }}</span>
            <span v-if="String(item.id) === currentUserId" class="self-tag">{{ $t('selector.me') }}</span>
            <i class="icon-carbon:close remove-btn" @click="removeUser(item)" />
          </div>
          <div v-if="selectedUsers.length === 0" class="empty-selected">{{ $t('selector.clickToSelect') }}</div>
        </div>
      </div>
    </div>

    <template #action>
      <div class="modal-actions">
        <button class="cancel-btn" @click="handleClose">{{ $t('common.cancel') }}</button>
        <button class="confirm-btn" @click="handleConfirm">{{ $t('common.confirm') }}</button>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.user-selector-modal :deep(.n-modal) {
  border-radius: 10px;
}

.user-selector-container {
  display: flex;
  gap: 16px;
  min-height: 400px;
  max-height: 500px;
}

.selector-left {
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.selector-right {
  width: 300px;
  border-left: 1px solid var(--line-color);
  padding-left: 16px;
  display: flex;
  flex-direction: column;
}

.user-list {
  max-height: 350px;
  overflow-y: auto;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  cursor: pointer;
  border-radius: 6px;
  transition: background-color 0.15s;
}

.user-item:hover {
  background: var(--hover-bg-color);
}

.user-item.is-selected {
  background: rgb(var(--primary-color) / 0.06);
}

.user-item .n-image {
  flex-shrink: 0;
}

.user-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
}

.empty-tip,
.empty-selected {
  text-align: center;
  color: var(--text-3);
  font-size: 13px;
  padding: 20px;
}

.search-box {
  padding: 8px 0;
  margin-bottom: 8px;
}

.search-box .n-input {
  width: 100%;
}

.dept-tree {
  max-height: 320px;
  overflow-y: auto;
}

.dept-section {
  margin-bottom: 12px;
}

.dept-title {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
  cursor: pointer;
}

.dept-title:hover {
  background: var(--hover-bg-color);
}

.dept-count {
  color: var(--text-3);
  font-weight: normal;
}

.dept-users {
  padding-left: 12px;
}

/* 右侧已选区域 */
.selected-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
  margin-bottom: 12px;
  font-size: 13px;
  color: var(--text-2);
}

.selected-header strong {
  color: rgb(var(--primary-color));
}

.max-tip {
  font-size: 12px;
  color: var(--text-3);
}

.selected-list {
  flex: 1;
  overflow-y: auto;
}

.selected-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 4px;
  border-radius: 6px;
}

.selected-item:hover {
  background: var(--hover-bg-color);
}

.selected-name {
  flex: 1;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.self-tag {
  font-size: 11px;
  color: var(--text-3);
  background: var(--fill-3);
  padding: 1px 6px;
  border-radius: 10px;
}

.remove-btn {
  cursor: pointer;
  color: var(--text-3);
  font-size: 14px;
  padding: 4px;
  border-radius: 50%;
  transition:
    transform 0.15s,
    opacity 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
}

.remove-btn:hover {
  background: #ff4d4f;
  color: #fff;
}

/* 操作按钮 */
.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.cancel-btn,
.confirm-btn {
  padding: 8px 20px;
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

.cancel-btn {
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  color: var(--text-2);
}

.cancel-btn:hover {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}

.confirm-btn {
  background: rgb(var(--primary-color));
  border: 1px solid rgb(var(--primary-color));
  color: #fff;
}

.confirm-btn:hover {
  background: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color));
}
</style>

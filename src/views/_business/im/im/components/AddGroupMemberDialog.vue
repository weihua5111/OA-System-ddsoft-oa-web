<script setup lang="ts">
/**
 * FlowEngine IM 添加群成员弹窗组件
 * 完整实现：搜索、选择成员、添加群成员
 * 与j前端 addUserGroup.vue 100% 对齐
 * @author chenweihua
 */
import { ref, computed, watch, onMounted } from 'vue';
import {
  NModal,
  NInput,
  NImage,
  NCheckbox,
  NButton,
  NSpin,
  useMessage,
} from 'naive-ui';
import OrgCollapse from './OrgCollapse.vue';
import { request } from '@/service/request';
import { isOk, extractList } from '@/utils/response';
import ImEmpty from './ImEmpty.vue';

interface Props {
  visible: boolean;
  /** 群ID */
  groupId?: string | number;
  /** 已存在的成员ID列表 */
  existingMemberIds?: string[];
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  groupId: '',
  existingMemberIds: () => [],
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success', memberIds: string[]): void;
}>();

const message = useMessage();

// ========== 响应式数据 ==========

/** 弹窗显示状态 */
const show = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val),
});

/** 搜索关键字 */
const searchValue = ref('');

/** 搜索结果 */
const searchResults = ref<any[]>([]);

/** 搜索防抖定时器 */
let searchTimer: ReturnType<typeof setTimeout> | null = null;

/** 已选择的成员列表 */
const selectedMembers = ref<any[]>([]);

/** 提交加载中 */
const submitLoading = ref(false);

/** 当前用户信息 */
const currentUser = ref({
  id: localStorage.getItem('USER_ID') || '',
  name: localStorage.getItem('USER_NAME') || '',
  photo: localStorage.getItem('USER_PHOTO') || '',
});

// ========== 计算属性 ==========

/** 已选择的ID集合 */
const selectedIds = computed(() => new Set(selectedMembers.value.map((m) => m.id)));

// ========== 格式化方法 ==========

/** 获取头像URL */
function getAvatarUrl(user: any): string {
  const avatar = user.photo || user.avatar || '';
  if (!avatar) return '/image/touxiang.svg';
  return avatar.startsWith('/') ? `/api${avatar}` : avatar;
}

/** 判断是否可选中 */
function isDisabled(userId: string): boolean {
  if (userId === currentUser.value.id) return true;
  if (props.existingMemberIds.includes(userId)) return true;
  return false;
}

// ========== API 请求 ==========

/** 搜索用户 */
async function searchUsers(keyword: string) {
  if (!keyword.trim()) {
    searchResults.value = [];
    return;
  }

  try {
    // 20260807-修正错位 URL：/system/user/selectorList → GET /admin/userselector/list
    // 参数修复：V2 字段名 keyword（非 name）。
    const res = await request({
      url: '/admin/userselector/list',
      method: 'get',
      params: { keyword, pageSize: 9999 },
    });

    if (isOk(res)) {
      searchResults.value = extractList(res);
    }
  } catch {
    searchResults.value = [];
  }
}

/** 添加群成员 */
async function handleSubmit() {
  if (selectedMembers.value.length === 0) {
    message.warning('请选择要添加的成员');
    return;
  }

  submitLoading.value = true;
  try {
    // 20260807-迁移到 V2：/admin/mmLayIMData/appendGroupUser → POST /fe/im/group/addMember
    // 参数修复：V2 用 memberIds/memberNames 逗号分隔字符串（非 groupid/addIds/addIdNames）。
    const res = await request({
      url: '/fe/im/group/addMember',
      method: 'post',
      data: {
        groupId: props.groupId,
        memberIds: selectedMembers.value.map((m) => m.id).join(','),
        memberNames: selectedMembers.value.map((m) => m.name).join(','),
      },
    });

    if (isOk(res)) {
      message.success('添加成功');
      show.value = false;
      selectedMembers.value = [];
      searchResults.value = [];
      searchValue.value = '';
      emit('success', selectedMembers.value.map((m) => m.id));
    } else {
      message.error(res?.msg || res?.message || '添加失败');
    }
  } catch (err: any) {
    message.error(err?.message || '添加失败');
  } finally {
    submitLoading.value = false;
  }
}

// ========== 事件处理 ==========

/** 选择/取消选择成员 */
function handleSelect(user: any) {
  if (isDisabled(user.id)) return;

  const index = selectedMembers.value.findIndex((m) => m.id === user.id);
  if (index === -1) {
    selectedMembers.value.push(user);
  } else {
    selectedMembers.value.splice(index, 1);
  }
}

/** 删除已选择的成员 */
function handleRemove(userId: string) {
  selectedMembers.value = selectedMembers.value.filter((m) => m.id !== userId);
}

/** 关闭弹窗 */
function handleClose() {
  show.value = false;
  selectedMembers.value = [];
  searchResults.value = [];
  searchValue.value = '';
}

// ========== 监听器 ==========

/** 搜索防抖 */
watch(searchValue, (val) => {
  if (searchTimer) clearTimeout(searchTimer);
  if (val.trim()) {
    searchTimer = setTimeout(() => {
      searchUsers(val);
    }, 500);
  } else {
    searchResults.value = [];
  }
});
</script>

<template>
  <NModal
    v-model:show="show"
    preset="card"
    title="添加人员"
    :width="700"
    :mask-closable="false"
    :confirm-loading="submitLoading"
    style="max-width: 700px;"
    @close="handleClose"
    @positive-click="handleSubmit"
    positive-text="确定"
    negative-text="取消"
  >
    <div class="add-member-container">
      <!-- 左侧：成员选择区 -->
      <div class="left-sider">
        <!-- 搜索框 -->
        <div class="search-box">
          <NInput
            v-model:value="searchValue"
            placeholder="搜索人员"
            clearable
            size="small"
          >
            <template #prefix>
              <i class="i-carbon-search" />
            </template>
          </NInput>
        </div>

        <!-- 搜索结果 -->
        <div v-if="searchValue.trim()" class="user-list">
          <div
            v-for="user in searchResults"
            :key="user.id"
            class="user-item"
            :class="{
              'is-selected': selectedIds.has(user.id),
              'is-disabled': isDisabled(user.id),
            }"
            @click="handleSelect(user)"
           role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <NCheckbox
              :checked="selectedIds.has(user.id)"
              :disabled="isDisabled(user.id)"
              @click.stop
              @update:checked="handleSelect(user)"
            />
            <NImage
              :src="getAvatarUrl(user)"
              width="28"
              height="28"
              :img-props="{ style: 'border-radius: 4px;', onerror: 'this.src=\'/image/touxiang.svg\'' }"
            />
            <span class="user-name">{{ user.name }}</span>
            <i
              v-if="user.isfav"
              class="i-carbon-star-filled fav-icon"
              @click.stop
            />
          </div>
          <ImEmpty v-if="searchResults.length === 0" text="未找到用户" size="small" />
        </div>

        <!-- 组织架构树 -->
        <OrgCollapse
          v-else
          :is-select="true"
          :disabled-me="true"
          :selected-ids="Array.from(selectedIds)"
          :user-ids="existingMemberIds"
          @select="handleSelect"
        />
      </div>

      <!-- 右侧：已选择列表 -->
      <div class="right-sider">
        <div class="selected-header">
          <span class="selected-title">群聊人员</span>
          <span class="selected-count">
            已选 <strong>{{ selectedMembers.length }}</strong> 个联系人
          </span>
        </div>
        <div class="selected-list">
          <div
            v-for="user in selectedMembers"
            :key="user.id"
            class="selected-item"
          >
            <NImage
              :src="getAvatarUrl(user)"
              width="28"
              height="28"
              :img-props="{ style: 'border-radius: 4px;', onerror: 'this.src=\'/image/touxiang.svg\'' }"
            />
            <span class="selected-name">
              {{ user.name }}
              <span v-if="user.id === currentUser.id" class="self-tag">（我）</span>
            </span>
            <i
              class="i-carbon-close remove-btn"
              @click="handleRemove(user.id)"
            />
          </div>
          <ImEmpty v-if="selectedMembers.length === 0" text="请从左侧选择成员" size="small" />
        </div>
      </div>
    </div>
  </NModal>
</template>

<style scoped>
.add-member-container {
  display: grid;
  grid-template-columns: 290px 1fr;
  gap: 20px;
  min-height: 500px;
  max-height: 600px;
}

/* 左侧成员选择区 */
.left-sider {
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--line-color);
  padding-right: 16px;
  overflow: hidden;
}

.search-box {
  margin-bottom: 12px;
}

.user-list {
  flex: 1;
  overflow-y: auto;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 4px;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.15s;
}

.user-item:hover:not(.is-disabled) {
  background: var(--hover-bg-color);
}

.user-item.is-selected {
  background: #e6f7ff;
}

.user-item.is-disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.user-name {
  flex: 1;
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fav-icon {
  color: #ff685e;
  font-size: 14px;
}

/* 右侧已选择列表 */
.right-sider {
  display: flex;
  flex-direction: column;
  padding-left: 4px;
  overflow: hidden;
}

.selected-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid var(--line-color);
}

.selected-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.selected-count {
  font-size: 12px;
  color: var(--text-3);
}

.selected-count strong {
  color: #1890ff;
}

.selected-list {
  flex: 1;
  overflow-y: auto;
  padding-top: 12px;
}

.selected-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 4px;
  border-radius: 4px;
  transition: background-color 0.15s;
}

.selected-item:hover {
  background: var(--hover-bg-color);
}

.selected-name {
  flex: 1;
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.self-tag {
  color: var(--text-3);
  font-size: 12px;
}

.remove-btn {
  font-size: 14px;
  color: var(--text-3);
  cursor: pointer;
  padding: 4px;
  transition: color 0.15s;
  flex-shrink: 0;
}

.remove-btn:hover {
  color: #ff4d4f;
}
</style>

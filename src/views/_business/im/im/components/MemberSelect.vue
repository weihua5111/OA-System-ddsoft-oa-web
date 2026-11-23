<script setup lang="ts">
/**
 * FlowEngine IM 群成员选择组件
 * 完整实现：搜索、选择成员、常用/收藏联系人
 * @author chenweihua
 */
import { computed, ref, watch } from 'vue';
import { NButton, NImage, NInput, NScrollbar, useMessage } from 'naive-ui';
import { request } from '@/service/request';
import { extractList, isOk } from '@/utils/response';
import { resolveImStaticUrl } from '../utils/media-url';
import { getCurrentUserId } from '../utils/user-cache';
import ImEmpty from './ImEmpty.vue';

interface Member {
  id: string;
  name: string;
  avatar?: string;
  photo?: string;
  deptName?: string;
  dept?: string;
}

interface Props {
  /** 已选成员列表 */
  selectedMembers?: Member[];
  /** 最大选择数量 */
  maxCount?: number;
  /** 是否禁用本人 */
  disabledMe?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  selectedMembers: () => [],
  maxCount: 200,
  disabledMe: false
});

const emit = defineEmits<{
  (e: 'update', members: Member[]): void;
}>();

const message = useMessage();

// ========== 响应式数据 ==========

/** 搜索关键字 */
const searchKeyword = ref('');

/** 搜索结果 */
const searchResults = ref<Member[]>([]);

/** 搜索加载中 */
const searchLoading = ref(false);

/** 常用联系人 */
const oftenUsers = ref<Member[]>([]);

/** 收藏联系人 */
const favUsers = ref<Member[]>([]);

/** 部门联系人 */
const deptUsers = ref<Member[]>([]);

/** 加载状态 */
const loading = ref(false);

/** 搜索防抖定时器 */
let searchTimer: ReturnType<typeof setTimeout> | null = null;

// ========== 计算属性 ==========

/** 已选择的 ID 集合 */
const selectedIds = computed(() => new Set(props.selectedMembers.map(m => m.id)));

// ========== API 请求 ==========

/** 获取常用联系人 */
async function fetchOftenUsers() {
  try {
    // 20260807-修正错位 URL：/system/user/deptUserData 后端不存在，迁移到 V2：GET /admin/userselector/tree
    const res = await request({
      url: '/admin/userselector/tree',
      method: 'get',
      params: { type: '$often' }
    });
    if (isOk(res)) {
      const users: Member[] = [];
      extractList(res).forEach((dept: any) => {
        if (dept.list?.length) {
          dept.list.forEach((user: any) => {
            users.push({ ...user, deptName: dept.name });
          });
        }
      });
      oftenUsers.value = users;
    }
  } catch {
    oftenUsers.value = [];
  }
}

/** 获取收藏联系人 */
async function fetchFavUsers() {
  try {
    // 20260807-修正错位 URL：/system/user/deptUserData 后端不存在，迁移到 V2：GET /admin/userselector/tree
    const res = await request({
      url: '/admin/userselector/tree',
      method: 'get',
      params: { type: '$favorite' }
    });
    if (isOk(res)) {
      const users: Member[] = [];
      extractList(res).forEach((dept: any) => {
        if (dept.list?.length) {
          dept.list.forEach((user: any) => {
            users.push({ ...user, deptName: dept.name });
          });
        }
      });
      favUsers.value = users;
    }
  } catch {
    favUsers.value = [];
  }
}

/** 获取部门联系人 */
async function fetchDeptUsers() {
  loading.value = true;
  try {
    // 20260807-修正错位 URL：/system/user/deptUserData 后端不存在，迁移到 V2：GET /admin/userselector/tree
    const res = await request({
      url: '/admin/userselector/tree',
      method: 'get',
      params: { type: '$dept' }
    });
    if (isOk(res)) {
      const users: Member[] = [];
      extractList(res).forEach((dept: any) => {
        if (dept.list?.length) {
          dept.list.forEach((user: any) => {
            users.push({ ...user, deptName: dept.name });
          });
        }
      });
      deptUsers.value = users;
    }
  } catch {
    deptUsers.value = [];
  } finally {
    loading.value = false;
  }
}

/** 搜索用户 */
async function searchUsers(keyword: string) {
  if (!keyword.trim()) {
    searchResults.value = [];
    return;
  }

  searchLoading.value = true;
  try {
    // 20260807-修正错位 URL：/system/user/selectorList → GET /admin/userselector/list
    // 参数修复：V2 字段名 keyword（非 name）。
    const res = await request({
      url: '/admin/userselector/list',
      method: 'get',
      params: { keyword, pageSize: 9999 }
    });
    if (isOk(res)) {
      searchResults.value = extractList(res);
    }
  } catch {
    searchResults.value = [];
  } finally {
    searchLoading.value = false;
  }
}

// ========== 事件处理 ==========

/** 获取头像 URL */
function getAvatarUrl(user: Member): string {
  const avatar = user.avatar || user.photo || '';
  if (!avatar) return '/image/touxiang.svg';
  return resolveImStaticUrl(avatar);
}

/** 判断用户是否可选中 */
function isDisabled(user: Member): boolean {
  if (props.disabledMe && user.id === getCurrentUserId()) {
    return true;
  }
  return false;
}

/** 切换成员选择 */
function toggleMember(user: Member) {
  if (isDisabled(user)) return;

  const index = props.selectedMembers.findIndex(m => m.id === user.id);
  let newMembers: Member[];

  if (index === -1) {
    if (props.selectedMembers.length >= props.maxCount) {
      message.warning(`最多只能选择${props.maxCount}人`);
      return;
    }
    newMembers = [...props.selectedMembers, user];
  } else {
    newMembers = props.selectedMembers.filter(m => m.id !== user.id);
  }

  emit('update', newMembers);
}

/** 判断用户是否已选择 */
function isSelected(userId: string): boolean {
  return selectedIds.value.has(userId);
}

// ========== 过滤后的列表 ==========

/** 过滤后的收藏联系人 */
const filteredFavUsers = computed(() => {
  if (searchKeyword.value.trim()) return [];
  return favUsers.value;
});

/** 过滤后的常用联系人 */
const filteredOftenUsers = computed(() => {
  if (searchKeyword.value.trim()) return [];
  return oftenUsers.value;
});

/** 过滤后的部门联系人 */
const filteredDeptUsers = computed(() => {
  if (searchKeyword.value.trim()) return [];
  const kw = searchKeyword.value.toLowerCase();
  return deptUsers.value.filter(u => u.name?.toLowerCase().includes(kw));
});

// ========== 监听器 ==========

/** 搜索防抖 */
watch(searchKeyword, val => {
  if (searchTimer) clearTimeout(searchTimer);
  if (val.trim()) {
    searchTimer = setTimeout(() => {
      searchUsers(val);
    }, 300);
  } else {
    searchResults.value = [];
  }
});

/** 初始化数据 */
watch(
  () => props.selectedMembers,
  () => {
    if (props.selectedMembers.length === 0) {
      fetchOftenUsers();
      fetchFavUsers();
      fetchDeptUsers();
    }
  },
  { immediate: true }
);
</script>

<template>
  <div class="member-select-container">
    <!-- 搜索框 -->
    <div class="search-box">
      <NInput v-model:value="searchKeyword" placeholder="搜索人员" clearable size="small">
        <template #prefix>
          <i class="i-carbon-search" />
        </template>
      </NInput>
    </div>

    <!-- 搜索结果 -->
    <div v-if="searchKeyword.trim()" class="user-list">
      <div
        v-for="user in searchResults"
        :key="user.id"
        class="user-item"
        :class="{
          'is-selected': isSelected(user.id),
          'is-disabled': isDisabled(user)
        }"
        role="button"
        tabindex="0"
        @click="toggleMember(user)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <NImage
          :src="getAvatarUrl(user)"
          width="28"
          height="28"
          :img-props="{ style: 'border-radius: 4px;', onerror: `this.src='/image/touxiang.svg'` }"
        />
        <div class="user-info">
          <span class="user-name">{{ user.name }}</span>
          <span v-if="user.deptName || user.dept" class="user-dept">{{ user.deptName || user.dept }}</span>
        </div>
        <i v-if="isSelected(user.id)" class="check-icon i-carbon-checkmark" />
      </div>
      <ImEmpty v-if="searchResults.length === 0 && !searchLoading" text="未找到用户" size="small" />
    </div>

    <!-- 联系人列表 -->
    <NScrollbar v-else style="max-height: 350px">
      <div class="user-list">
        <!-- 收藏联系人 -->
        <div v-if="filteredFavUsers.length > 0" class="user-section">
          <div class="section-title">收藏联系人</div>
          <div
            v-for="user in filteredFavUsers"
            :key="user.id"
            class="user-item"
            :class="{
              'is-selected': isSelected(user.id),
              'is-disabled': isDisabled(user)
            }"
            role="button"
            tabindex="0"
            @click="toggleMember(user)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NImage
              :src="getAvatarUrl(user)"
              width="28"
              height="28"
              :img-props="{ style: 'border-radius: 4px;', onerror: `this.src='/image/touxiang.svg'` }"
            />
            <span class="user-name">{{ user.name }}</span>
            <i v-if="user.isfav" class="fav-icon i-carbon-star-filled" />
            <i v-if="isSelected(user.id)" class="check-icon i-carbon-checkmark" />
          </div>
        </div>

        <!-- 常用联系人 -->
        <div v-if="filteredOftenUsers.length > 0" class="user-section">
          <div class="section-title">常用联系人</div>
          <div
            v-for="user in filteredOftenUsers"
            :key="user.id"
            class="user-item"
            :class="{
              'is-selected': isSelected(user.id),
              'is-disabled': isDisabled(user)
            }"
            role="button"
            tabindex="0"
            @click="toggleMember(user)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NImage
              :src="getAvatarUrl(user)"
              width="28"
              height="28"
              :img-props="{ style: 'border-radius: 4px;', onerror: `this.src='/image/touxiang.svg'` }"
            />
            <span class="user-name">{{ user.name }}</span>
            <i v-if="isSelected(user.id)" class="check-icon i-carbon-checkmark" />
          </div>
        </div>

        <!-- 部门联系人 -->
        <div class="user-section">
          <div class="section-title">按部门</div>
          <div
            v-for="user in filteredDeptUsers"
            :key="user.id"
            class="user-item"
            :class="{
              'is-selected': isSelected(user.id),
              'is-disabled': isDisabled(user)
            }"
            role="button"
            tabindex="0"
            @click="toggleMember(user)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NImage
              :src="getAvatarUrl(user)"
              width="28"
              height="28"
              :img-props="{ style: 'border-radius: 4px;', onerror: `this.src='/image/touxiang.svg'` }"
            />
            <div class="user-info">
              <span class="user-name">{{ user.name }}</span>
              <span v-if="user.deptName || user.dept" class="user-dept">{{ user.deptName || user.dept }}</span>
            </div>
            <i v-if="isSelected(user.id)" class="check-icon i-carbon-checkmark" />
          </div>
          <ImEmpty v-if="filteredDeptUsers.length === 0" text="暂无数据" size="small" />
        </div>
      </div>
    </NScrollbar>

    <!-- 已选成员预览 -->
    <div v-if="selectedMembers.length > 0" class="selected-preview">
      <div class="preview-header">已选 {{ selectedMembers.length }} 人</div>
      <div class="preview-avatars">
        <NImage
          v-for="user in selectedMembers.slice(0, 8)"
          :key="user.id"
          :src="getAvatarUrl(user)"
          width="28"
          height="28"
          :img-props="{ style: 'border-radius: 50%;', onerror: `this.src='/image/touxiang.svg'` }"
        />
        <span v-if="selectedMembers.length > 8" class="more-count">+{{ selectedMembers.length - 8 }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.member-select-container {
  display: flex;
  flex-direction: column;
  gap: 12px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  padding: 12px;
}

.search-box {
  flex-shrink: 0;
}

.user-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.user-section {
  margin-bottom: 12px;
}

.section-title {
  font-size: 12px;
  color: var(--text-3);
  padding: 4px 0;
  margin-bottom: 4px;
  font-weight: 500;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.15s;
}

.user-item:hover:not(.is-disabled) {
  background: var(--fill-3);
}

.user-item.is-selected {
  background: rgb(var(--primary-color) / 0.06);
}

.user-item.is-disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.user-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.user-name {
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-dept {
  font-size: 11px;
  color: var(--text-3);
}

.check-icon {
  font-size: 16px;
  color: rgb(var(--primary-color));
  flex-shrink: 0;
}

.fav-icon {
  font-size: 14px;
  color: #ff685e;
  flex-shrink: 0;
}

.selected-preview {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: rgb(var(--container-bg-color));
  border-radius: 6px;
  border: 1px solid var(--line-color);
}

.preview-header {
  font-size: 12px;
  color: var(--text-2);
}

.preview-avatars {
  display: flex;
  align-items: center;
  gap: -8px;
}

.preview-avatars :deep(.n-image) {
  margin-left: -8px;
}

.preview-avatars :deep(.n-image:first-child) {
  margin-left: 0;
}

.more-count {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin-left: -8px;
  border-radius: 50%;
  background: var(--fill-3);
  font-size: 10px;
  color: var(--text-2);
}
</style>

<script setup lang="ts">
/**
 * FlowEngine IM 组织架构树组件
 * 收藏/最近/部门三级分类、在线状态、收藏操作
 * @author chenweihua
 *
 * 20261109 重构修复（新建群成员选择）：
 * 1. 数据源统一为 GET /admin/userselector/tree：一次请求返回完整部门树 + 各部门人员，
 *    不再依赖需要 system:dept:query 权限的 /system/dept/lazyTree（该接口返回 label 字段，
 *    导致部门名称显示为空、所有人显示"暂无人员"）；
 * 2. 删除原「递归渲染 <OrgCollapse :data="dept.children" />」写法：data 并非组件 props，
 *    子组件会重新拉取整棵树并再次渲染子组件，形成无限嵌套；现改为将部门树拍平为
 *    带层级的列表，一次性渲染，既无递归也无重复请求；
 * 3. 收藏/最近改用 GET /admin/userselector/list?id=$favorite|$often（原 tree 接口不支持 type）；
 * 4. 收藏写入按后端契约提交 { userIds: [...] } 全量覆盖（原 adduserids/deluserids 后端不识别）；
 * 5. 头像字段兼容后端 avatar 字段。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { NCheckbox, NCollapse, NCollapseItem, NImage, NInput, NScrollbar, useMessage } from 'naive-ui';
import { request } from '@/service/request';
import { isOk } from '@/utils/response';
// IM模块样式
import '../styles/im-module.scss';
import { resolveImStaticUrl } from '../utils/media-url';
import { getCurrentUserId, getCurrentUserName, getCurrentUserPhoto } from '../utils/user-cache';
import ImEmpty from './ImEmpty.vue';

/** 人员节点 */
interface DeptUser {
  id: string;
  name: string;
  photo?: string;
  dept?: string;
  position?: string;
  status?: string;
  isfav?: boolean;
}

/** 拍平后的部门节点：level 用于渲染缩进层级 */
interface DeptNode {
  id: string;
  name: string;
  level: number;
  users: DeptUser[];
}

interface Props {
  /** 是否显示选中模式（用于创建群等场景） */
  isSelect?: boolean;
  /** 禁止选择自己 */
  disabledMe?: boolean;
  /** 只显示部门 */
  onlyDept?: boolean;
  /** 已选择的用户ID列表 */
  selectedIds?: string[];
  /** 已存在于群中的用户ID列表（禁止重复选择） */
  userIds?: string[];
  /** 是否显示添加模式 */
  isAdd?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isSelect: false,
  disabledMe: false,
  onlyDept: false,
  selectedIds: () => [],
  userIds: () => [],
  isAdd: false
});

const emit = defineEmits<{
  (e: 'select', user: DeptUser): void;
  (e: 'change', users: DeptUser[]): void;
  (e: 'expand', dept: DeptNode): void;
}>();

const message = useMessage();

// 响应式数据

/** 搜索关键字 */
const searchValue = ref('');

/** 搜索结果 */
const searchResults = ref<DeptUser[]>([]);

/** 搜索防抖定时器 */
let searchTimer: ReturnType<typeof setTimeout> | null = null;

/** 收藏联系人列表 */
const favData = ref<DeptUser[]>([]);

/** 最近联系人列表 */
const oftenData = ref<DeptUser[]>([]);

/** 拍平后的部门列表（含人员） */
const deptTree = ref<DeptNode[]>([]);

/** 部门展开项（受控，加载完成后默认展开第一个有人员的部门） */
const expandedDeptNames = ref<string[]>([]);

/** 加载状态 */
const loading = ref(false);

/** 当前用户信息 */
const currentUser = ref({
  id: getCurrentUserId(),
  name: getCurrentUserName(),
  photo: getCurrentUserPhoto()
});

/** 在线用户列表（来自 Vuex） */
const onlineUserList = computed(() => {
  const store = (window as any).$store;
  return store?.state?.systemDesign?.onlineUserList || [];
});

/** 当前选中的ID集合（统一转字符串，避免数字/字符串比较失败） */
const selectedIdSet = computed(() => new Set(props.selectedIds.map(String)));

/** 已在群中/禁选的ID集合 */
const disabledIdSet = computed(() => new Set(props.userIds.map(String)));

/** 收藏ID集合：用于渲染星标状态 */
const favIdSet = computed(() => new Set(favData.value.map(u => String(u.id))));

// 格式化方法

/** 获取头像URL（后端字段为 avatar，历史字段为 photo） */
function getAvatarUrl(user: DeptUser): string {
  const avatar = user.photo || (user as any).avatar || '';
  return avatar ? resolveImStaticUrl(avatar) : '';
}

/** 是否存在真实头像（有才显示图片，没有就不显示） */
function hasAvatar(user: DeptUser): boolean {
  return Boolean(user.photo || (user as any).avatar);
}

/** 判断用户是否在线 */
function isOnline(user: DeptUser): boolean {
  return onlineUserList.value.includes(user.id);
}

/** 判断是否可选中 */
function isDisabled(user: DeptUser): boolean {
  if (props.disabledMe && String(user.id) === String(currentUser.value.id)) return true;
  return disabledIdSet.value.has(String(user.id));
}

/** 是否收藏 */
function isFav(user: DeptUser): boolean {
  return favIdSet.value.has(String(user.id));
}

/** 统一人员字段：id 转字符串，兼容 avatar/photo、nickname/name */
function normalizeUser(user: any, deptName?: string): DeptUser {
  return {
    ...user,
    id: String(user?.id ?? user?.userId ?? ''),
    name: user?.name || user?.nickname || user?.username || '',
    photo: user?.avatar || user?.photo || '',
    dept: user?.dept || user?.deptName || deptName
  };
}

/** 兼容拦截器解包后的两种形态：数组 / { data: [] } */
function unwrapList(res: any): any[] {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.data)) return res.data;
  return [];
}

// API 请求

/** 获取收藏联系人 */
async function fetchFavUsers() {
  try {
    const res = await request({
      url: '/admin/userselector/list',
      method: 'get',
      params: { id: '$favorite', pageNum: 1, pageSize: 9999 }
    });
    favData.value = unwrapList(res).map((u: any) => normalizeUser(u));
  } catch {
    favData.value = [];
  }
}

/** 获取最近联系人 */
async function fetchOftenUsers() {
  try {
    const res = await request({
      url: '/admin/userselector/list',
      method: 'get',
      params: { id: '$often', pageNum: 1, pageSize: 9999 }
    });
    oftenData.value = unwrapList(res).map((u: any) => normalizeUser(u));
  } catch {
    oftenData.value = [];
  }
}

/** 取部门节点ID（后端字段为 key，兼容 deptId/id） */
function pickDeptId(node: any): string {
  return String(node?.key || node?.deptId || node?.id || '');
}

/** 归一化部门下的人员列表 */
function normalizeDeptUsers(raw: any[], deptName?: string): DeptUser[] {
  return (raw || []).map((u: any) => normalizeUser(u, deptName));
}

/** 将后端部门树拍平为带层级的列表 */
function flattenDepts(nodes: any[], level: number): DeptNode[] {
  const result: DeptNode[] = [];
  (nodes || []).forEach(node => {
    const deptId = pickDeptId(node);
    if (!deptId) return;
    const deptName = node?.name || node?.label || node?.deptName || '';
    result.push({
      id: deptId,
      name: deptName,
      level,
      users: normalizeDeptUsers(node?.users || node?.list, deptName)
    });
    const children = node?.children;
    if (Array.isArray(children) && children.length > 0) {
      result.push(...flattenDepts(children, level + 1));
    }
  });
  return result;
}

/** 获取完整部门树（含人员），只发一次请求 */
async function fetchDeptTree() {
  loading.value = true;
  try {
    const res = await request({
      url: '/admin/userselector/tree',
      method: 'get'
    });
    const roots = unwrapList(res);
    // 后端返回 [{ key: '$dept', children: [部门树] }]
    const root = roots[0] || {};
    const deptNodes = Array.isArray(root.children) && root.children.length > 0 ? root.children : roots;
    deptTree.value = flattenDepts(deptNodes, 0);
    // 默认展开第一个有人员的部门，让用户直观看到人员列表
    const firstWithUsers = deptTree.value.find(d => d.users.length > 0);
    expandedDeptNames.value = firstWithUsers ? [firstWithUsers.id] : [];
  } catch {
    deptTree.value = [];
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

  try {
    const res = await request({
      url: '/admin/userselector/list',
      method: 'get',
      params: { keyword, pageNum: 1, pageSize: 9999 }
    });
    searchResults.value = unwrapList(res).map((u: any) => normalizeUser(u));
  } catch {
    searchResults.value = [];
  }
}

/** 切换收藏状态：后端为全量覆盖，需提交完整 userIds */
async function toggleFav(user: DeptUser) {
  const ids = new Set(favData.value.map(u => String(u.id)));
  const userId = String(user.id);
  const willFav = !ids.has(userId);
  if (willFav) ids.add(userId);
  else ids.delete(userId);

  try {
    const res = await request({
      url: '/admin/userselector/setfavuser',
      method: 'post',
      data: { userIds: Array.from(ids) }
    });
    if (isOk(res)) {
      message.success(willFav ? '收藏成功' : '取消收藏成功');
      await fetchFavUsers();
    }
  } catch {
    message.error('操作失败');
  }
}

// 事件处理

/** 点击用户 */
function handleClickUser(user: DeptUser) {
  if (isDisabled(user)) return;

  if (props.isSelect) {
    emit('select', user);
  } else {
    // 非选择模式：点击发起聊天
    const store = (window as any).$store;
    if (store) {
      store.commit('systemDesign/changeTabs', { tabValue: '1' });
      store.commit('systemDesign/clickChat', {
        id: user.id,
        toUserId: user.id,
        fromId: user.id,
        type: 'friend',
        name: user.name,
        avatar: user.photo,
        dept: user.dept,
        position: user.position
      });
    }
  }
}

/** 部门展开变化：人员已随树接口返回，无需再请求，仅向外抛事件 */
function handleDeptChange(names: Array<string | number>) {
  const dept = deptTree.value.find(d => d.id === String(names[0]));
  if (dept) emit('expand', dept);
}

/** 头像加载失败 */
function handleAvatarError(e: Event) {
  const target = e.target as HTMLImageElement;
  target.src = '/image/touxiang.svg';
}

// 监听器

/** 搜索防抖 */
watch(searchValue, val => {
  if (searchTimer) clearTimeout(searchTimer);
  if (val.trim()) {
    searchTimer = setTimeout(() => {
      searchUsers(val);
    }, 500);
  } else {
    searchResults.value = [];
  }
});

// 生命周期

onMounted(() => {
  fetchDeptTree();
  if (!props.onlyDept) {
    fetchFavUsers();
    fetchOftenUsers();
  }
});
</script>

<template>
  <div class="org-collapse">
    <!-- 搜索框 -->
    <div class="search-box">
      <NInput v-model:value="searchValue" placeholder="搜索人员" clearable size="small">
        <template #prefix>
          <i class="i-carbon-search" />
        </template>
      </NInput>
    </div>

    <!-- 搜索结果 -->
    <div v-if="searchValue.trim()" class="search-results">
      <div
        v-for="user in searchResults"
        :key="user.id"
        class="user-item"
        :class="{ 'is-disabled': isDisabled(user) }"
        role="button"
        tabindex="0"
        @click="handleClickUser(user)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <NCheckbox
          v-if="isSelect"
          :checked="selectedIdSet.has(String(user.id))"
          :disabled="isDisabled(user)"
          @click.stop
          @update:checked="handleClickUser(user)"
        />
        <div class="user-avatar-wrap">
          <NImage
            v-if="hasAvatar(user)"
            :src="getAvatarUrl(user)"
            width="28"
            height="28"
            :img-props="{ style: 'border-radius: 4px;', onError: handleAvatarError }"
          />
          <span v-if="isOnline(user)" class="online-dot" />
        </div>
        <div class="user-name" :class="{ 'is-online': isOnline(user) }">
          {{ user.name }}
        </div>
        <i
          v-if="!props.onlyDept"
          class="fav-icon i-carbon-star"
          :class="{ 'is-fav': isFav(user) }"
          @click.stop="toggleFav(user)"
        />
      </div>
      <ImEmpty v-if="searchResults.length === 0" text="未找到用户" size="small" />
    </div>

    <!-- 正常列表 -->
    <NScrollbar v-else style="max-height: 500px">
      <NCollapse v-if="!onlyDept" :default-expanded-names="['fav', 'often']" accordion>
        <!-- 收藏联系人 -->
        <NCollapseItem v-if="favData.length > 0" name="fav">
          <template #header>
            <span class="collapse-header">我的收藏 ({{ favData.length }})</span>
          </template>
          <div
            v-for="user in favData"
            :key="user.id"
            class="user-item"
            :class="{ 'is-disabled': isDisabled(user) }"
            role="button"
            tabindex="0"
            @click="handleClickUser(user)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NCheckbox
              v-if="isSelect"
              :checked="selectedIdSet.has(String(user.id))"
              :disabled="isDisabled(user)"
              @click.stop
              @update:checked="handleClickUser(user)"
            />
            <div class="user-avatar-wrap">
              <NImage
                v-if="hasAvatar(user)"
                :src="getAvatarUrl(user)"
                width="28"
                height="28"
                :img-props="{ style: 'border-radius: 4px;', onError: handleAvatarError }"
              />
              <span v-if="isOnline(user)" class="online-dot" />
            </div>
            <div class="user-name" :class="{ 'is-online': isOnline(user) }">
              {{ user.name }}
            </div>
            <i class="fav-icon is-fav i-carbon-star" @click.stop="toggleFav(user)" />
          </div>
        </NCollapseItem>

        <!-- 最近联系人 -->
        <NCollapseItem v-if="oftenData.length > 0" name="often">
          <template #header>
            <span class="collapse-header">最近联系 ({{ oftenData.length }})</span>
          </template>
          <div
            v-for="user in oftenData"
            :key="user.id"
            class="user-item"
            :class="{ 'is-disabled': isDisabled(user) }"
            role="button"
            tabindex="0"
            @click="handleClickUser(user)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NCheckbox
              v-if="isSelect"
              :checked="selectedIdSet.has(String(user.id))"
              :disabled="isDisabled(user)"
              @click.stop
              @update:checked="handleClickUser(user)"
            />
            <div class="user-avatar-wrap">
              <NImage
                v-if="hasAvatar(user)"
                :src="getAvatarUrl(user)"
                width="28"
                height="28"
                :img-props="{ style: 'border-radius: 4px;', onError: handleAvatarError }"
              />
              <span v-if="isOnline(user)" class="online-dot" />
            </div>
            <div class="user-name" :class="{ 'is-online': isOnline(user) }">
              {{ user.name }}
            </div>
            <i
              v-if="!props.onlyDept"
              class="fav-icon i-carbon-star"
              :class="{ 'is-fav': isFav(user) }"
              @click.stop="toggleFav(user)"
            />
          </div>
        </NCollapseItem>
      </NCollapse>

      <!-- 部门列表：已拍平为带层级的列表，避免递归组件重复请求 -->
      <div class="dept-section">
        <div v-if="loading" class="loading-tip">部门加载中...</div>
        <ImEmpty v-else-if="deptTree.length === 0" text="暂无部门数据" size="small" />
        <NCollapse v-else v-model:expanded-names="expandedDeptNames" @change="handleDeptChange">
          <NCollapseItem v-for="dept in deptTree" :key="dept.id" :name="dept.id">
            <template #header>
              <span class="collapse-header" :style="{ paddingLeft: `${dept.level * 14}px` }">
                {{ dept.name || '未命名部门' }}
                <em v-if="dept.users.length" class="dept-count">({{ dept.users.length }})</em>
              </span>
            </template>
            <div v-if="!dept.users.length" class="loading-tip">暂无人员</div>
            <template v-else>
              <div
                v-for="user in dept.users"
                :key="user.id"
                class="user-item"
                :class="{ 'is-disabled': isDisabled(user) }"
                role="button"
                tabindex="0"
                :style="{ paddingLeft: `${12 + dept.level * 14}px` }"
                @click="handleClickUser(user)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <NCheckbox
                  v-if="isSelect"
                  :checked="selectedIdSet.has(String(user.id))"
                  :disabled="isDisabled(user)"
                  @click.stop
                  @update:checked="handleClickUser(user)"
                />
                <div class="user-avatar-wrap">
                  <NImage
                    v-if="hasAvatar(user)"
                    :src="getAvatarUrl(user)"
                    width="28"
                    height="28"
                    :img-props="{ style: 'border-radius: 4px;', onError: handleAvatarError }"
                  />
                  <span v-if="isOnline(user)" class="online-dot" />
                </div>
                <div class="user-name" :class="{ 'is-online': isOnline(user) }">
                  {{ user.name }}
                </div>
                <i
                  v-if="!props.onlyDept"
                  class="fav-icon i-carbon-star"
                  :class="{ 'is-fav': isFav(user) }"
                  @click.stop="toggleFav(user)"
                />
              </div>
            </template>
          </NCollapseItem>
        </NCollapse>
      </div>
    </NScrollbar>
  </div>
</template>

<style scoped>
.org-collapse {
  display: flex;
  flex-direction: column;
}

.search-box {
  padding: 8px 12px;
  border-bottom: 1px solid var(--line-color);
}

.search-results {
  padding: 8px 12px;
}

.collapse-header {
  /* 20261227-chenweihua：部门名称单行展示不换行，超长时省略号截断，避免树行高抖动 */
  display: block;
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* NCollapse 标题主体允许收缩，配合标题省略号 */
.org-collapse :deep(.n-collapse-item__header-main) {
  min-width: 0;
}

/* 部门人数 */
.dept-count {
  margin-left: 4px;
  font-style: normal;
  color: var(--text-4);
}

.user-item {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  gap: 10px;
  cursor: pointer;
  border-radius: 4px;
  transition: background-color 0.15s;
}

.user-item:hover {
  background: var(--hover-bg-color);
}

.user-item.is-disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.user-avatar-wrap {
  position: relative;
  flex-shrink: 0;
}

.online-dot {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 8px;
  height: 8px;
  background: #52c41a;
  border-radius: 50%;
  border: 1px solid #fff;
}

.user-name {
  flex: 1;
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-name.is-online {
  color: #52c41a;
}

.fav-icon {
  font-size: 14px;
  color: var(--text-4);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.2s;
  flex-shrink: 0;
}

.user-item:hover .fav-icon {
  opacity: 1;
}

.dept-section {
  padding: 4px 0;
}

.loading-tip {
  padding: 16px 12px;
  font-size: 12px;
  color: var(--text-3);
  text-align: center;
}

.fav-icon.is-fav {
  color: #ff685e;
  opacity: 1;
}
</style>

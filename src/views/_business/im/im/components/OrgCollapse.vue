<script setup lang="ts">
/**
 * FlowEngine IM 组织架构树组件
 * 完整实现：收藏/最近/部门三级分类、在线状态、收藏操作
 * 与j前端 collapse.vue 100% 对齐
 * @author chenweihua
 */
import { ref, computed, watch, onMounted } from 'vue';
import {
  NCollapse,
  NCollapseItem,
  NInput,
  NScrollbar,
  NImage,
  NCheckbox,
  NSpin,
  useMessage,
} from 'naive-ui';
import { request } from '@/service/request';
import { isOk } from '@/utils/response';
import ImEmpty from './ImEmpty.vue';
// IM模块样式 - 与j前端 collapse.vue 100% 对齐
import '../styles/im-module.scss';

interface DeptUser {
  id: string;
  name: string;
  photo?: string;
  dept?: string;
  position?: string;
  status?: string;
  isfav?: boolean;
  users?: DeptUser[];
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
  isAdd: false,
});

const emit = defineEmits<{
  (e: 'select', user: DeptUser): void;
  (e: 'change', users: DeptUser[]): void;
  (e: 'expand', dept: DeptUser): void;
}>();

const message = useMessage();

// ========== 响应式数据 ==========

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

/** 部门树数据 */
const deptTree = ref<DeptUser[]>([]);

/** 加载状态 */
const loading = ref(false);

/** 当前用户信息 */
const currentUser = ref({
  id: localStorage.getItem('USER_ID') || '',
  name: localStorage.getItem('USER_NAME') || '',
  photo: localStorage.getItem('USER_PHOTO') || '',
});

/** 在线用户列表（来自 Vuex） */
const onlineUserList = computed(() => {
  const store = (window as any).$store;
  return store?.state?.systemDesign?.onlineUserList || [];
});

/** 当前选中的ID集合 */
const selectedIdSet = computed(() => new Set(props.selectedIds));

// ========== 格式化方法 ==========

/** 获取头像URL */
function getAvatarUrl(user: DeptUser): string {
  const avatar = user.photo || '';
  if (!avatar) return '/image/touxiang.svg';
  return avatar.startsWith('/') ? `/api${avatar}` : avatar;
}

/** 判断用户是否在线 */
function isOnline(user: DeptUser): boolean {
  return onlineUserList.value.includes(user.id);
}

/** 判断是否可选中 */
function isDisabled(user: DeptUser): boolean {
  if (props.disabledMe && user.id === currentUser.value.id) return true;
  if (props.userIds.includes(user.id)) return true;
  return false;
}

// ========== API 请求 ==========

/**
 * 【2026-08-08 修复】解包 R 统一响应。
 * 项目内 request 拦截器（src/service/request/index.ts transform）已经会把
 * 后端 R.data 解包后返回（数组/对象），但 OrgCollapse 旧代码一直按"未解包"
 * 的 res.code / res.data 写，导致所有 5 个接口都拿不到数据、组件空白。
 *
 * 修复策略：定义统一解包函数，兼容两种形态（数组直接返回 / R 包装返回 res.data）。
 * 后续如果有调用方忘了改，unwrap 会兜底成空数组，避免空白渲染。
 */
function unwrapResponse<T = any>(res: any, fallback: T[] = []): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    if (Array.isArray(res.data)) return res.data as T[];
  }
  return fallback;
}

/** 获取收藏联系人 */
async function fetchFavUsers() {
  try {
    // 20260807-修正错位 URL：/system/user/deptUserData 后端不存在，迁移到 V2：GET /admin/userselector/tree
    // 注意：V2 tree 不分 type，返回完整通讯录；如需按收藏/最近过滤需后端支持，这里先下发 type 由后端决定。
    const res = await request({
      url: '/admin/userselector/tree',
      method: 'get',
      params: { type: '$favorite' },
    });

    // 20260808-修复：res 已被拦截器解包，按数组直接处理。
    // data 形态：[{ id, name, list: [...users] }, ...]
    const tree = unwrapResponse<any>(res, []);
    const users: DeptUser[] = [];
    tree.forEach((dept: any) => {
      (dept.list || []).forEach((user: DeptUser) => {
        users.push({ ...user, dept: dept.name });
      });
    });
    favData.value = users;
  } catch {
    favData.value = [];
  }
}

/** 获取最近联系人 */
async function fetchOftenUsers() {
  try {
    // 20260807-修正错位 URL：/system/user/deptUserData 后端不存在，迁移到 V2：GET /admin/userselector/tree
    const res = await request({
      url: '/admin/userselector/tree',
      method: 'get',
      params: { type: '$often' },
    });

    // 20260808-修复：res 已被拦截器解包，按数组直接处理。
    const tree = unwrapResponse<any>(res, []);
    const users: DeptUser[] = [];
    tree.forEach((dept: any) => {
      (dept.list || []).forEach((user: DeptUser) => {
        users.push({ ...user, dept: dept.name });
      });
    });
    oftenData.value = users;
  } catch {
    oftenData.value = [];
  }
}

/** 获取部门树 */
async function fetchDeptTree() {
  loading.value = true;
  try {
    const res = await request({
      url: '/system/dept/lazyTree',
      method: 'get',
    });

    // 20260808-修复：res 已被拦截器解包为数组，不再走 res.code / res.data。
    // 后端 R<List<Tree<Long>>> → res 是 List<Tree<Long>>。
    const list = unwrapResponse<any>(res, []);
    if (list.length > 0) {
      deptTree.value = buildTree(list);
    }
  } catch {
    deptTree.value = [];
  } finally {
    loading.value = false;
  }
}

/** 构建树结构 */
function buildTree(data: any[]): DeptUser[] {
  return (data || []).map((item) => ({
    id: item.id,
    name: item.name,
    users: [],
    children: item.children?.length > 0 ? buildTree(item.children) : [],
  }));
}

/** 懒加载部门用户 */
async function loadDeptUsers(dept: DeptUser) {
  if (dept.users?.length) return; // 已加载

  try {
    // 20260807-修正错位 URL：/system/user/selectorList → GET /admin/userselector/list
    // 参数修复：V2 字段名 deptId/pageNum/keyword（非 id/pageNo/name）。
    const res = await request({
      url: '/admin/userselector/list',
      method: 'get',
      params: { deptId: dept.id, pageNum: 1, pageSize: 9999 },
    });

    // 20260808-修复：res 已被拦截器解包。
    // 后端 V2 接口形态待对齐：暂时按数组兜底，未来如后端返 R<Page> 时再适配。
    const list = unwrapResponse<DeptUser>(res, []);
    dept.users = list;
    // 更新在线状态
    dept.users.forEach((user: DeptUser) => {
      if (user.status === 'online' && !onlineUserList.value.includes(user.id)) {
        const store = (window as any).$store;
        store?.commit?.('systemDesign/updateOnlineUserList', [user.id]);
      }
    });
  } catch {
    dept.users = [];
  }
}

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

    // 20260808-修复：res 已被拦截器解包。
    searchResults.value = unwrapResponse<DeptUser>(res, []);
  } catch {
    searchResults.value = [];
  }
}

/** 切换收藏状态 */
async function toggleFav(user: DeptUser) {
  try {
    const obj: { adduserids?: string[]; deluserids?: string[] } = {};
    if (user.isfav) {
      obj.deluserids = [user.id];
    } else {
      obj.adduserids = [user.id];
    }

    // 20260807-修正错位 URL：/system/user/setFavcate → POST /admin/userselector/setfavuser {adduserids,deluserids}
    const res = await request({
      url: '/admin/userselector/setfavuser',
      method: 'post',
      data: obj,
    });

    if (isOk(res)) {
      user.isfav = !user.isfav;
      message.success(user.isfav ? '收藏成功' : '取消收藏成功');
      // 刷新收藏列表
      fetchFavUsers();
    }
  } catch {
    message.error('操作失败');
  }
}

// ========== 事件处理 ==========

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
        cid: Date.now(),
        id: user.id,
        fromid: user.id,
        type: 'friend',
        name: user.name,
        avatar: user.photo,
        dept: user.dept,
        position: user.position,
      });
    }
  }
}

/** 点击部门（展开） */
function handleExpandDept(dept: DeptUser) {
  loadDeptUsers(dept);
  emit('expand', dept);
}

/** 头像加载失败 */
function handleAvatarError(e: Event) {
  const target = e.target as HTMLImageElement;
  target.src = '/image/touxiang.svg';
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

// ========== 生命周期 ==========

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
    <div v-if="searchValue.trim()" class="search-results">
      <div
        v-for="user in searchResults"
        :key="user.id"
        class="user-item"
        :class="{ 'is-disabled': isDisabled(user) }"
        @click="handleClickUser(user)"
       role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
        <NCheckbox
          v-if="isSelect"
          :checked="selectedIdSet.has(user.id)"
          :disabled="isDisabled(user)"
          @click.stop
          @update:checked="handleClickUser(user)"
        />
        <div class="user-avatar-wrap">
          <NImage
            :src="getAvatarUrl(user)"
            width="28"
            height="28"
            :img-props="{ style: 'border-radius: 4px;', onerror: handleAvatarError }"
          />
          <span v-if="isOnline(user)" class="online-dot" />
        </div>
        <div class="user-name" :class="{ 'is-online': isOnline(user) }">
          {{ user.name }}
        </div>
        <i
          v-if="!props.onlyDept"
          class="i-carbon-star fav-icon"
          :class="{ 'is-fav': user.isfav }"
          @click.stop="toggleFav(user)"
        />
      </div>
      <ImEmpty v-if="searchResults.length === 0" text="未找到用户" size="small" />
    </div>

    <!-- 正常列表 -->
    <NScrollbar v-else style="max-height: 500px">
      <NCollapse
        v-if="!onlyDept"
        :default-expanded-names="['fav', 'often']"
        accordion
      >
        <!-- 收藏联系人 -->
        <NCollapseItem v-if="favData.length > 0" name="fav">
          <template #header>
            <span class="collapse-header">
              我的收藏 ({{ favData.length }})
            </span>
          </template>
          <div
            v-for="user in favData"
            :key="user.id"
            class="user-item"
            :class="{ 'is-disabled': isDisabled(user) }"
            @click="handleClickUser(user)"
           role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <NCheckbox
              v-if="isSelect"
              :checked="selectedIdSet.has(user.id)"
              :disabled="isDisabled(user)"
              @click.stop
              @update:checked="handleClickUser(user)"
            />
            <div class="user-avatar-wrap">
              <NImage
                :src="getAvatarUrl(user)"
                width="28"
                height="28"
                :img-props="{ style: 'border-radius: 4px;', onerror: handleAvatarError }"
              />
              <span v-if="isOnline(user)" class="online-dot" />
            </div>
            <div class="user-name" :class="{ 'is-online': isOnline(user) }">
              {{ user.name }}
            </div>
            <i
              class="i-carbon-star fav-icon is-fav"
              @click.stop="toggleFav(user)"
            />
          </div>
        </NCollapseItem>

        <!-- 最近联系人 -->
        <NCollapseItem v-if="oftenData.length > 0" name="often">
          <template #header>
            <span class="collapse-header">
              最近联系 ({{ oftenData.length }})
            </span>
          </template>
          <div
            v-for="user in oftenData"
            :key="user.id"
            class="user-item"
            :class="{ 'is-disabled': isDisabled(user) }"
            @click="handleClickUser(user)"
           role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <NCheckbox
              v-if="isSelect"
              :checked="selectedIdSet.has(user.id)"
              :disabled="isDisabled(user)"
              @click.stop
              @update:checked="handleClickUser(user)"
            />
            <div class="user-avatar-wrap">
              <NImage
                :src="getAvatarUrl(user)"
                width="28"
                height="28"
                :img-props="{ style: 'border-radius: 4px;', onerror: handleAvatarError }"
              />
              <span v-if="isOnline(user)" class="online-dot" />
            </div>
            <div class="user-name" :class="{ 'is-online': isOnline(user) }">
              {{ user.name }}
            </div>
            <i
              v-if="!props.onlyDept"
              class="i-carbon-star fav-icon"
              :class="{ 'is-fav': user.isfav }"
              @click.stop="toggleFav(user)"
            />
          </div>
        </NCollapseItem>
      </NCollapse>

      <!-- 部门列表 -->
      <div class="dept-section">
        <div v-if="loading" class="loading-tip">部门加载中...</div>
        <ImEmpty
          v-else-if="deptTree.length === 0"
          text="暂无部门数据"
          size="small"
        />
        <NCollapse
          v-else
          :default-expanded-names="deptTree.slice(0, 1).map(d => String(d.id))"
          @change="(names: string[]) => {
            const dept = deptTree.find(d => String(d.id) === String(names[0]));
            if (dept) handleExpandDept(dept);
          }"
        >
          <NCollapseItem
            v-for="dept in deptTree"
            :key="dept.id"
            :name="String(dept.id)"
          >
            <template #header>
              <span class="collapse-header">
                {{ dept.name }}
              </span>
            </template>
            <div v-if="!dept.users?.length" class="loading-tip">
              暂无人员
            </div>
            <template v-else>
              <div
                v-for="user in dept.users"
                :key="user.id"
                class="user-item"
                :class="{ 'is-disabled': isDisabled(user) }"
                @click="handleClickUser(user)"
               role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <NCheckbox
                  v-if="isSelect"
                  :checked="selectedIdSet.has(user.id)"
                  :disabled="isDisabled(user)"
                  @click.stop
                  @update:checked="handleClickUser(user)"
                />
                <div class="user-avatar-wrap">
                  <NImage
                    :src="getAvatarUrl(user)"
                    width="28"
                    height="28"
                    :img-props="{ style: 'border-radius: 4px;', onerror: handleAvatarError }"
                  />
                  <span v-if="isOnline(user)" class="online-dot" />
                </div>
                <div class="user-name" :class="{ 'is-online': isOnline(user) }">
                  {{ user.name }}
                </div>
                <i
                  v-if="!props.onlyDept"
                  class="i-carbon-star fav-icon"
                  :class="{ 'is-fav': user.isfav }"
                  @click.stop="toggleFav(user)"
                />
              </div>
            </template>

            <!-- 递归子部门 -->
            <template v-if="dept.children?.length > 0">
              <OrgCollapse
                :data="dept.children"
                :is-select="isSelect"
                :disabled-me="disabledMe"
                :only-dept="onlyDept"
                :selected-ids="selectedIds"
                :user-ids="userIds"
                @select="$emit('select', $event)"
                @expand="$emit('expand', $event)"
              />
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
  font-size: 13px;
  color: var(--text-2);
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

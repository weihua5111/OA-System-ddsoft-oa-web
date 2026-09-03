<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :bordered="false"
    style="width: 1160px; max-width: 95vw"
    :mask-closable="false"
    :close-on-esc="false"
    :on-after-enter="handleDialogOpened"
    class="user-selector-modal"
  >
    <!-- 单选限制提示 banner -->
    <NAlert
      v-if="showSingleLimitTip && props.limit === 1"
      type="warning"
      :show-icon="true"
      :closable="false"
      title="单选限制"
      style="margin-bottom: 12px"
    >
      本场景只允许选择 1 人，请先在已选人员中移除当前人员，再选择其他人。
    </NAlert>

    <div class="user-main">
      <!-- 顶部 header：tabs + 搜索 + 新建分组 -->
      <div class="user-header">
        <NTabs
          v-model:value="activeTab"
          type="line"
          animated
          class="tabs"
          @update:value="handleTabChange"
        >
          <NTabPane name="recent">
            <template #tab>
              <span class="tab-item">
                最近<span v-if="recentUsers.length > 0" class="ml-4px">{{ recentUsers.length }}</span>
              </span>
            </template>
          </NTabPane>

          <NTabPane name="org">
            <template #tab>
              <span class="tab-item">
                组织<span v-if="orgCount > 0" class="ml-4px">{{ orgCount }}</span>
              </span>
            </template>
          </NTabPane>

          <NTabPane name="group">
            <template #tab>
              <span class="tab-item">分组</span>
            </template>
          </NTabPane>

          <NTabPane name="favorite">
            <template #tab>
              <span class="tab-item">
                收藏<span v-if="favoriteUsers.length > 0" class="ml-4px">{{ favoriteUsers.length }}</span>
              </span>
            </template>
          </NTabPane>
        </NTabs>

        <div class="search-select">
          <NInput
            ref="searchInputRefInst"
            v-model:value="searchKeyword"
            placeholder="请输入"
            clearable
            @clear="handleSearchClear"
            @keyup.enter="handleSearchEnter"
          >
            <template #suffix>
              <NButton text type="primary" @click="handleSearchEnter">搜索</NButton>
            </template>
          </NInput>

          <NButton type="primary" @click="openCreateGroup">新建分组</NButton>
        </div>
      </div>

      <!-- 三列主区域：左侧分类列表 / 中间人员表格 / 右侧已选 -->
      <div class="main-row">
        <!-- 左侧 -->
        <div class="left-panel">
          <div v-if="activeTab === 'recent'" class="box-scroll">
            <div
              v-for="(item, index) in recentUsers"
              :key="item.id"
              class="contacts"
              @click="handleSideItemClick(index, 'recent')"
             role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <NCheckbox
                class="select"
                :checked="Boolean(item.isChecked)"
                :disabled="item.onTheJob === '0'"
                @update:checked="(val) => selectPerson(index, 'recent', val)"
                @click.stop
              />
              <img
                :src="getUserAvatar(item)"
                :data-sex-name="item.sexName"
                :data-gender-name="item.genderName"
                :data-sex="item.sex"
                :data-gender="item.gender"
                :data-user-sex="item.userSex"
                class="avatar"
                @error="onAvatarError"
              />
              <span
                v-if="item.status && item.status !== 'offline'"
                class="is-cn-online"
              />
              <div class="contacts-details">
                <label>{{ item.name }}</label>
                <span v-if="item.onTheJob === '0'">（离职）</span>
                <span v-else-if="item.onTheJob === '1'">（在职）</span>
                <span v-else-if="item.onTheJob === '2'">（停职）</span>
              </div>
            </div>
          </div>

          <NTree
            v-else-if="activeTab === 'org'"
            class="box-scroll tree-scroll"
            :data="orgTree"
            :key-field="'key'"
            :label-field="'name'"
            :children-field="'children'"
            block-line
            :selectable="true"
            :render-switcher-icon="() => null"
            @node-click="node => handleOrgNodeClick(node)"
          >
            <template #default="node">
              <span class="tree-node-clickable">
                <span>{{ node.name }}</span>
                <!-- 即使 0 人也显示 "（0）"，让用户清楚树形结构和空部门 -->
                <span :class="['tree-count', (node.num ?? 0) === 0 && 'is-empty']">({{ node.num ?? 0 }})</span>
              </span>
            </template>
          </NTree>

          <NTree
            v-else-if="activeTab === 'group'"
            class="box-scroll tree-scroll"
            :data="groupTree"
            :key-field="'key'"
            :label-field="'title'"
            :children-field="'children'"
            block-line
            default-expand-all
            :selectable="true"
            :render-switcher-icon="() => null"
            @node-click="node => handleGroupNodeClick(node)"
          >
            <template #default="node">
              <span class="group-node">
                <span class="group-title">{{ node.title || node.name }}</span>
                <span class="group-actions">
                  <NButton text size="small" @click.stop="editGroup(node)">编辑</NButton>
                  <NButton text size="small" type="error" @click.stop="removeGroup(node)">删除</NButton>
                </span>
              </span>
            </template>
          </NTree>

          <div v-else class="box-scroll">
            <template v-if="favoriteUsers.length > 0">
              <div
                v-for="(item, index) in favoriteUsers"
                :key="item.id"
                class="contacts"
                @click="handleSideItemClick(index, 'favorite')"
               role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <NCheckbox
                  class="select"
                  :checked="Boolean(item.isChecked)"
                  :disabled="item.onTheJob === '0'"
                  @update:checked="(val) => selectPerson(index, 'favorite', val)"
                  @click.stop
                />
                <img
                  :src="getUserAvatar(item)"
                  :data-sex-name="item.sexName"
                  :data-gender-name="item.genderName"
                  :data-sex="item.sex"
                  :data-gender="item.gender"
                  :data-user-sex="item.userSex"
                  class="avatar"
                  @error="onAvatarError"
                />
                <span
                  v-if="item.status && item.status !== 'offline'"
                  class="is-cn-online"
                />
                <div class="contacts-details">
                  <label>{{ item.name }}</label>
                  <span v-if="item.onTheJob === '0'">（离职）</span>
                  <span v-else-if="item.onTheJob === '1'">（在职）</span>
                  <span v-else-if="item.onTheJob === '2'">（停职）</span>
                </div>
              </div>
            </template>
            <NEmpty v-else description="暂无数据" class="empty-block" />
          </div>
        </div>

        <!-- 中间：人员表格 -->
        <div class="select-middle">
          <div class="table-toolbar">
            <NButton size="small" @click="handleSelectCurrentPage(true)">全选当前页</NButton>
            <NButton size="small" @click="handleSelectCurrentPage(false)">取消当前页</NButton>
          </div>

          <NDataTable
            ref="tableRef"
            :data="tableData"
            :columns="tableColumns"
            :row-key="(row: UserItem) => String(row.id)"
            :pagination="false"
            :bordered="false"
            :flex-height="true"
            :checked-row-keys="currentPageCheckedKeys"
            @update:checked-row-keys="handleTableCheckedChange"
            style="flex: 1 1 auto; min-height: 0"
            @row-click="handleTableRowClick"
          />

          <div class="table-footer">
            <div class="pagination-left">
              <NCheckbox v-model:checked="selectAll" @update:checked="handleSelectAllChange">
                全选
              </NCheckbox>
              <span class="total-text">共 {{ pagination.total }} 条</span>
            </div>

            <div class="pagination-right">
              <NPagination
                v-model:page="pagination.current"
                v-model:page-size="pagination.pageSize"
                :item-count="pagination.total"
                :page-sizes="[6, 10, 20, 100, 150, 200]"
                show-size-picker
                @update:page="handlePageChange"
                @update:page-size="handleSizeChange"
              />
              <div class="jump-box">
                <span>前往</span>
                <NInputNumber
                  v-model:value="jumpPage"
                  :min="1"
                  :max="maxPage"
                  :step="1"
                  :show-button="false"
                  size="small"
                  @keyup.enter="handleJumpPage"
                  @update:value="handleJumpPage"
                />
                <span>页</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 右侧：已选人员 -->
        <div class="selected-panel border-radius-12">
          <div class="right-title">
            已选人员
            <span v-if="selectedUsers.length > 0" class="selected-count">（{{ selectedUsers.length }}人）</span>
            <NButton
              v-if="selectedUsers.length > 0 && props.limit === 1"
              text
              type="error"
              size="small"
              style="margin-left: 8px"
              @click="clearAllSelect"
            >
              清空
            </NButton>
          </div>

          <div class="select-right">
            <span
              v-for="item in selectedUsers"
              :key="item.id"
              class="right-selected"
              @mouseenter="item.actives = true"
              @mouseleave="item.actives = false"
            >
              <span class="select-name" :class="{ actives: item.actives }">{{ item.name }}</span>
              <label @click="removeSelected(item.id)">
                  <NIcon :class="{ actives: item.actives }" :size="14" aria-hidden="true">
                    <CloseCircle />
                  </NIcon>
              </label>
            </span>
          </div>

          <div class="btn-bottom">
            <NButton @click="handleCancel">取消</NButton>
            <NButton type="primary" @click="handleConfirm">确定</NButton>
          </div>
        </div>
      </div>
    </div>
  </NModal>

  <!-- 分组编辑弹窗 -->
  <NModal
    v-model:show="groupDialogVisible"
    preset="card"
    style="width: 500px"
    :title="groupEditId ? '编辑分组' : '新建分组'"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="80">
      <NFormItem label="分组名称">
        <NInput v-model:value="groupForm.title" placeholder="请输入分组名称" />
      </NFormItem>
      <NFormItem label="选择人员">
        <NButton type="primary" @click="openInnerUserSelect">选择</NButton>
      </NFormItem>
    </NForm>

    <div class="group-selected-list">
      <span
        v-for="item in groupSelectedUsers"
        :key="item.id"
        class="right-selected"
        @mouseenter="item.actives = true"
        @mouseleave="item.actives = false"
      >
        <img
          :src="getUserAvatar(item)"
          :data-sex-name="item.sexName"
          :data-gender-name="item.genderName"
          :data-sex="item.sex"
          :data-gender="item.gender"
          :data-user-sex="item.userSex"
          class="right-avatar"
          @error="onAvatarError"
        />
        <span class="select-name" :class="{ actives: item.actives }">{{ item.name }}</span>
        <label @click="removeGroupSelected(item.id)">
                  <NIcon :class="{ actives: item.actives }" :size="14" aria-hidden="true">
                    <CloseCircle />
                  </NIcon>
        </label>
      </span>
    </div>

    <template #footer>
      <NButton @click="groupDialogVisible = false">取消</NButton>
      <NButton type="primary" @click="submitGroup">确定</NButton>
    </template>
  </NModal>
</template>

<script setup lang="ts">
import { computed, h, nextTick, reactive, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCheckbox,
  NDataTable,
  NEmpty,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NTabPane,
  NTabs,
  NTree,
  type DataTableColumns
} from 'naive-ui';
import { CloseCircle, Star, StarOutline } from '@vicons/ionicons5';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import {
  addUserSelectorGroup,
  deleteUserSelectorGroup,
  getUserSelectorList,
  getUserSelectorTree,
  setUserFavcate,
  setUserSelectorGroupUsers,
  setUserSelectorOftenuser,
  updateUserSelectorGroup
} from '@/views/design/api/user';
import { getDefaultAvatarBySex } from '@/utils/avatar';
import { extractList, extractTotal, isOk } from '@/utils/response';
import { $t } from '@/locales';
import { useMessage, useDialog } from 'naive-ui';

defineOptions({ inheritAttrs: false });

interface UserItem {
  id: string | number;
  key?: string | number;
  name: string;
  title?: string;
  photo?: string;
  position?: string;
  dept?: string;
  onTheJob?: string;
  isfav?: boolean;
  isChecked?: boolean;
  status?: string;
  sort?: number;
  actives?: boolean;
}

interface TreeNode {
  key: string;
  name?: string;
  title?: string;
  num?: number;
  children?: TreeNode[];
  pid?: string;
  pids?: string;
  list?: UserItem[];
}

interface Props {
  limit?: number;
}

const props = withDefaults(defineProps<Props>(), { limit: 0 });

const emit = defineEmits<{
  (e: 'confirm', users: UserItem[]): void;
  (e: 'cancel'): void;
}>();

const systemDesignStore = useSystemDesignStore();
const message = useMessage();
const dialog = useDialog();

const visible = ref(false);

type TabKey = 'recent' | 'org' | 'group' | 'favorite';
const activeTab = ref<TabKey>('recent');

const searchKeyword = ref('');

const recentUsers = ref<UserItem[]>([]);
const favoriteUsers = ref<UserItem[]>([]);
const orgTree = ref<TreeNode[]>([]);
const groupTree = ref<TreeNode[]>([]);

const tableData = ref<UserItem[]>([]);
const allDataSource = ref<UserItem[]>([]);
const selectedUsers = ref<UserItem[]>([]);
const selectedIds = ref<Array<string | number>>([]);
const selectAll = ref(false);

const currentAttr = ref('name');
const currentAttrVal = ref('');
const sortSeed = ref(1);
const isSyncingTableSelection = ref(false);

/** 单选限制时的弹窗内提示 */
const showSingleLimitTip = ref(false);

const tableRef = ref<InstanceType<typeof NDataTable> | null>(null);
const searchInputRefInst = ref<InstanceType<typeof NInput> | null>(null);

const RECENT_USAGE_KEY = 'im-user-selector-recent-usage';
const RECENT_USERS_KEY = 'im-user-selector-recent-users';

const groupDialogVisible = ref(false);
const groupEditId = ref('');
const groupSelectedUsers = ref<UserItem[]>([]);
const groupForm = reactive({ title: '' });

const pagination = ref({ current: 1, pageSize: 8, total: 0 });
const jumpPage = ref(1);

const maxPage = computed(() => {
  const total = Number(pagination.value.total || 0);
  const pageSize = Number(pagination.value.pageSize || 1) || 1;
  return Math.max(1, Math.ceil(total / pageSize));
});

/**
 * 当前页已勾选的行 key（Naive UI NDataTable 需要此 prop 来渲染勾选状态）
 * = selectedIds 在当前页数据里的子集
 */
const currentPageCheckedKeys = computed(() => {
  return tableData.value
    .filter(item => hasId(selectedIds.value, item.id))
    .map(item => String(item.id));
});

/**
 * NDataTable 勾选变化（替代 el-table 的 selection-change 事件）
 * 找出本次变化涉及的 id 集合，调用 applySelection
 */
function handleTableCheckedChange(keys: Array<string | number>) {
  if (isSyncingTableSelection.value) return;
  const currentPageIds = tableData.value.map(item => item.id);
  const newKeySet = new Set(keys.map(k => toId(k)));

  // 找出本次新增的勾选（newKeySet 有但 selectedIds 没有）
  const newCheckedIds = currentPageIds.filter(id => newKeySet.has(toId(id)) && !hasId(selectedIds.value, id));
  // 找出本次取消的勾选（newKeySet 没有但 selectedIds 有）
  const uncheckedIds = currentPageIds.filter(
    id => !newKeySet.has(toId(id)) && hasId(selectedIds.value, id)
  );

  if (newCheckedIds.length) applySelection(newCheckedIds, true);
  if (uncheckedIds.length) applySelection(uncheckedIds, false);
}

const photoUrl = '/api';

const orgCount = computed(() => {
  const countNodes = (nodes: TreeNode[] = []): number => {
    return nodes.reduce((sum, item) => {
      const selfCount = Number(item.num || 0);
      const childCount = item.children?.length ? countNodes(item.children) : 0;
      return sum + selfCount + childCount;
    }, 0);
  };
  return countNodes(orgTree.value);
});

/** ========== 表格列定义（Naive UI） ========== */
const tableColumns = computed<DataTableColumns<UserItem>>(() => [
  {
    type: 'selection',
    width: 50,
    disabled: (row: UserItem) => row.onTheJob === '0'
  },
  {
    title: '人员',
    key: 'name',
    minWidth: 130,
    render(row) {
      return h('span', { class: 'name-action' }, [
        h('img', {
          src: getUserAvatar(row),
          'data-sex-name': row.sexName,
          'data-gender-name': row.genderName,
          'data-sex': row.sex,
          'data-gender': row.gender,
          'data-user-sex': row.userSex,
          class: 'table-avatar',
          onError: onAvatarError
        }),
        row.status && row.status !== 'offline'
          ? h('span', { class: 'is-online' })
          : null,
        h('span', null, row.name || ''),
        row.onTheJob === '0'
          ? h('span', null, '（离职）')
          : row.onTheJob === '1'
            ? h('span', null, '（在职）')
            : row.onTheJob === '2'
              ? h('span', null, '（停职）')
              : null
      ]);
    }
  },
  {
    title: '岗位',
    key: 'position',
    minWidth: 120
  },
  {
    title: '部门',
    key: 'dept',
    minWidth: 150
  },
  {
    title: '收藏',
    key: 'isfav',
    width: 72,
    align: 'center',
    render(row) {
      return h(
        NButton,
        {
          text: true,
          onClick: (e: MouseEvent) => {
            e.stopPropagation();
            toggleFavorite(row);
          }
        },
        {
          default: () =>
            h(
              NIcon,
              { class: ['star-icon', { active: row.isfav }], size: 18 },
              {
                default: () => h(row.isfav ? Star : StarOutline)
              }
            )
        }
      );
    }
  }
]);

/** ========== Local storage helpers ========== */
function getRecentUsageMap() {
  try {
    const raw = localStorage.getItem(RECENT_USAGE_KEY);
    if (!raw) return {} as Record<string, number>;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, number>)
      : ({} as Record<string, number>);
  } catch {
    return {} as Record<string, number>;
  }
}

function saveRecentUsageMap(map: Record<string, number>) {
  try {
    localStorage.setItem(RECENT_USAGE_KEY, JSON.stringify(map));
  } catch {}
}

function getRecentUserMap() {
  try {
    const raw = localStorage.getItem(RECENT_USERS_KEY);
    if (!raw) return {} as Record<string, UserItem>;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, UserItem>)
      : ({} as Record<string, UserItem>);
  } catch {
    return {} as Record<string, UserItem>;
  }
}

function saveRecentUserMap(map: Record<string, UserItem>) {
  try {
    localStorage.setItem(RECENT_USERS_KEY, JSON.stringify(map));
  } catch {}
}

function applyRecentUsageOrder(list: UserItem[]) {
  const usageMap = getRecentUsageMap();
  return [...list].sort((a, b) => {
    const diff = Number(usageMap[toId(b.id)] || 0) - Number(usageMap[toId(a.id)] || 0);
    if (diff !== 0) return diff;
    return String(a.name || '').localeCompare(String(b.name || ''), 'zh-Hans-CN');
  });
}

function mergeRecentUsersWithLocal(list: UserItem[]) {
  const merged = new Map<string, UserItem>();
  for (const item of list) merged.set(toId(item.id), normalizeUser(item));
  const usageMap = getRecentUsageMap();
  const localMap = getRecentUserMap();
  for (const [id, user] of Object.entries(localMap)) {
    if (Number(usageMap[id] || 0) > 0 && !merged.has(id))
      merged.set(id, normalizeUser(user));
  }
  return applyRecentUsageOrder(Array.from(merged.values()));
}

function recordRecentUsage(users: UserItem[]) {
  if (!users.length) return;
  const usageMap = getRecentUsageMap();
  const recentUserMap = getRecentUserMap();
  for (const user of users) {
    const id = toId(user.id);
    usageMap[id] = Number(usageMap[id] || 0) + 1;
    recentUserMap[id] = normalizeUser(user);
  }
  saveRecentUsageMap(usageMap);
  saveRecentUserMap(recentUserMap);
}

function resolveUserId(user: Record<string, any>) {
  const candidates = [
    user.id,
    user.userId,
    user.userid,
    user.uid,
    user.useridStr,
    user.user_id,
    user.useridstr,
    user.userNo,
    user.userno
  ];
  for (const candidate of candidates) {
    const text = String(candidate ?? '').trim();
    if (!text || text === 'null' || text === 'undefined') continue;
    return text;
  }
  const fallbackParts = [
    user.name,
    user.account,
    user.mobile,
    user.dept,
    user.position,
    user.email,
    user.photo
  ]
    .map(item => String(item ?? '').trim())
    .filter(Boolean);
  if (fallbackParts.length > 0) return `fallback:${fallbackParts.join('|')}`;
  return `fallback:anonymous:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
}

function warnDuplicateUserIds(_scene: string, _list: UserItem[]) {
  // 关闭重复 ID 警告
}

function normalizeUser(user: Record<string, any>): UserItem {
  const isfavValue = user.isfav;
  const isfav =
    isfavValue === true ||
    isfavValue === 1 ||
    isfavValue === '1' ||
    isfavValue === 'true';
  const normalizedId = resolveUserId(user);
  return {
    ...user,
    id: normalizedId,
    key: normalizedId,
    name: user.name,
    isfav,
    isChecked: Boolean(user.isChecked)
  };
}

function getUserAvatar(user: UserItem) {
  return getDefaultAvatarBySex(user);
}

function onAvatarError(event: Event) {
  const target = event.target as HTMLImageElement;
  const fallback = getDefaultAvatarBySex({
    sexName: target.dataset.sexName,
    genderName: target.dataset.genderName,
    sex: target.dataset.sex,
    gender: target.dataset.gender,
    userSex: target.dataset.userSex
  });
  if (target.src === fallback) return;
  target.src = fallback;
}

function toId(value: string | number | undefined | null) {
  return String(value ?? '');
}

function hasId(list: Array<string | number>, id: string | number) {
  const target = toId(id);
  return list.some(item => toId(item) === target);
}

function mergeAllData(list: UserItem[]) {
  for (const item of list) {
    if (
      !allDataSource.value.some(
        existing => toId(existing.id) === toId(item.id)
      )
    )
      allDataSource.value.push({ ...item });
  }
}

function syncListCheckedState(
  list: UserItem[],
  ids: Array<string | number>,
  checked: boolean
) {
  for (const item of list) {
    if (ids.some(id => toId(id) === toId(item.id))) {
      item.isChecked = checked;
    }
  }
}

function syncListCheckedBySelected(list: UserItem[]) {
  for (const item of list) {
    item.isChecked = hasId(selectedIds.value, item.id);
  }
}

function syncAllChecked(ids: Array<string | number>, checked: boolean) {
  syncListCheckedState(tableData.value, ids, checked);
  syncListCheckedState(allDataSource.value, ids, checked);
  syncListCheckedState(recentUsers.value, ids, checked);
  syncListCheckedState(favoriteUsers.value, ids, checked);
}

function updateSelectAllState() {
  const validRows = tableData.value.filter(item => item.onTheJob !== '0');
  selectAll.value =
    validRows.length > 0 &&
    validRows.every(item =>
      selectedIds.value.some(id => String(id) === String(item.id))
    );
}

function refreshSelectedUsers() {
  const combined = [
    ...allDataSource.value,
    ...recentUsers.value,
    ...favoriteUsers.value,
    ...selectedUsers.value
  ];
  const uniqueMap = new Map<string, UserItem>();
  for (const item of combined) {
    if (
      selectedIds.value.some(id => String(id) === String(item.id)) &&
      !uniqueMap.has(String(item.id))
    )
      uniqueMap.set(String(item.id), item);
  }
  selectedUsers.value = selectedIds.value
    .map(id => uniqueMap.get(String(id)))
    .filter((item): item is UserItem => Boolean(item))
    .sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0));
  updateSelectAllState();
}

function tagSortForSelection(ids: Array<string | number>, checked: boolean) {
  for (const item of allDataSource.value) {
    if (hasId(ids, item.id)) {
      if (checked && !item.sort) {
        sortSeed.value += 1;
        item.sort = sortSeed.value;
      }
      if (!checked) item.sort = undefined;
    }
  }
  for (const item of [...recentUsers.value, ...favoriteUsers.value]) {
    if (hasId(ids, item.id)) {
      if (checked && !item.sort) {
        sortSeed.value += 1;
        item.sort = sortSeed.value;
      }
      if (!checked) item.sort = undefined;
    }
  }
}

function clearAllSelect() {
  selectedUsers.value = [];
  selectedIds.value = [];
  selectAll.value = false;
  showSingleLimitTip.value = false;
  syncAllChecked(
    allDataSource.value.map(item => item.id),
    false
  );
  for (const item of allDataSource.value) item.sort = undefined;
  for (const item of recentUsers.value) item.sort = undefined;
  for (const item of favoriteUsers.value) item.sort = undefined;
  // Naive UI 的 data-table 通过 rowKey 和 v-model:checked-row-keys 控制选择
  // 我们用 selectedIds 自己管理，所以不需要 clearSelection
}

function syncTableSelection() {
  // Naive UI 的 NDataTable 通过 :checked-row-keys 自动响应 selectedIds 变化
  // 无需手动调用任何 API
  isSyncingTableSelection.value = false;
}

function buildUserSnapshotByIds(ids: Array<string | number>): UserItem[] {
  const snapshotMap = new Map<string, UserItem>();
  const allUsers = [
    ...tableData.value,
    ...allDataSource.value,
    ...recentUsers.value,
    ...favoriteUsers.value,
    ...selectedUsers.value
  ];
  for (const user of allUsers) {
    const id = toId(user.id);
    if (!snapshotMap.has(id)) snapshotMap.set(id, normalizeUser(user));
  }
  return ids
    .map(id => snapshotMap.get(toId(id)))
    .filter((item): item is UserItem => Boolean(item));
}

function applySelection(ids: Array<string | number>, checked: boolean) {
  let nextIds = [...selectedIds.value];

  if (props.limit === 1 && checked && nextIds.length >= 1) {
    showSingleLimitTip.value = true;
    return;
  }

  for (const id of ids) {
    if (checked) {
      if (!hasId(nextIds, id)) nextIds.push(id);
    } else {
      nextIds = nextIds.filter(item => toId(item) !== toId(id));
    }
  }

  if (props.limit === 1 && !checked) {
    showSingleLimitTip.value = false;
  }

  tagSortForSelection(ids, checked);
  selectedIds.value = nextIds;
  syncAllChecked(ids, checked);

  if (checked) {
    const snapshot = buildUserSnapshotByIds(ids);
    for (const user of snapshot) {
      if (!selectedUsers.value.some(u => String(u.id) === String(user.id))) {
        selectedUsers.value.push(user);
      }
    }
    recordRecentUsage(snapshot);
    recentUsers.value = mergeRecentUsersWithLocal(recentUsers.value);
    syncListCheckedState(recentUsers.value, selectedIds.value, true);
    if (activeTab.value === 'recent') {
      nextTick(syncTableSelection);
    }
  } else {
    selectedUsers.value = selectedUsers.value.filter(u => !ids.some(id => String(id) === String(u.id)));
  }

  refreshSelectedUsers();
  nextTick(syncTableSelection);
}

async function loadTable(params: Record<string, any>) {
  const response: any = await getUserSelectorList(params);
  const list = extractList(response).map((item: Record<string, any>) =>
    normalizeUser(item)
  );
  warnDuplicateUserIds('loadTable', list);
  mergeAllData(list);
  syncListCheckedState(list, selectedIds.value, true);
  tableData.value = list;
  pagination.value.total = extractTotal(response);
  nextTick(syncTableSelection);
}

async function loadRecentUsers() {
  const response: any = await getUserSelectorList({ id: '$often', pageSize: 100 });
  const list = extractList(response).map((item: Record<string, any>) =>
    normalizeUser(item)
  );
  recentUsers.value = mergeRecentUsersWithLocal(list);
  syncListCheckedBySelected(recentUsers.value);
}

async function loadFavoriteUsers() {
  const response: any = await getUserSelectorList({
    id: '$favorite',
    pageSize: 100
  });
  favoriteUsers.value = extractList(response).map((item: Record<string, any>) =>
    normalizeUser(item)
  );
  syncListCheckedState(favoriteUsers.value, selectedIds.value, true);
}

function findNodeByKeyKeyword(nodes: TreeNode[], keyword: string): TreeNode | null {
  for (const node of nodes) {
    if (String(node.key || '').includes(keyword)) return node;
    if (node.children?.length) {
      const found = findNodeByKeyKeyword(node.children, keyword);
      if (found) return found;
    }
  }
  return null;
}

function normalizeOrgTreeNode(node: Record<string, any>): TreeNode {
  // 兼容多字段：list / users / userList
  const users = Array.isArray(node.list)
    ? node.list
    : Array.isArray(node.users)
      ? node.users
      : Array.isArray(node.userList)
        ? node.userList
        : [];
  const children = Array.isArray(node.children)
    ? node.children.map((child: Record<string, any>) => normalizeOrgTreeNode(child))
    : [];
  // 本节点人数 = 用户列表长度；后端有时会自带 num 字段做冗余兜底
  const selfCount = users.length > 0 ? users.length : Number(node.num || 0);
  // 子节点递归累计人数（子节点的 num 已经是 normalizeOrgTreeNode 算好的）
  const childCount = children.reduce(
    (sum, child) => sum + Number(child.num || 0),
    0
  );
  return {
    ...node,
    name: node.name || node.title,
    title: node.title || node.name,
    list: users,
    children,
    num: selfCount + childCount
  };
}

function flattenOrgUsers(nodes: TreeNode[]): UserItem[] {
  const result: UserItem[] = [];
  const walk = (items: TreeNode[]) => {
    for (const item of items) {
      // 兼容多种字段名：list / users / userList
      const directUsers = Array.isArray((item as any).list)
        ? (item as any).list
        : Array.isArray((item as any).users)
          ? (item as any).users
          : Array.isArray((item as any).userList)
            ? (item as any).userList
            : [];
      if (directUsers.length > 0) {
        result.push(
          ...directUsers.map((user: Record<string, any>) => normalizeUser(user))
        );
      }
      if (Array.isArray(item.children) && item.children.length > 0)
        walk(item.children);
    }
  };
  walk(nodes);
  return result;
}

async function loadTreeData() {
  await systemDesignStore.getDeptUserDataAction();
  const deptData = Array.isArray(systemDesignStore.deptData)
    ? systemDesignStore.deptData
    : [];
  orgTree.value = deptData.map((item: Record<string, any>) =>
    normalizeOrgTreeNode(item)
  );
  const response: any = await getUserSelectorTree();
  const treeData = Array.isArray(response)
    ? response
    : Array.isArray(response?.data)
      ? response.data
      : Array.isArray(response?.data?.data)
        ? response.data.data
        : [];
  const groupNode = findNodeByKeyKeyword(treeData, '$grp');
  groupTree.value = groupNode?.children || [];
}

async function loadInitialData() {
  await Promise.all([loadTreeData(), loadRecentUsers(), loadFavoriteUsers()]);
  await searchTable('');
}

async function searchTable(keyword: string) {
  pagination.value.current = 1;
  currentAttr.value = 'name';
  currentAttrVal.value = keyword;
  await loadTable({
    name: keyword,
    pageNo: 1,
    pageSize: pagination.value.pageSize
  });
}

function handleSearchClear() {
  void searchTable('');
}

function handleSearchEnter() {
  void searchTable(searchKeyword.value.trim());
}

function handleSelectCurrentPage(checked: boolean) {
  const ids = tableData.value
    .filter(item => item.onTheJob !== '0')
    .map(item => item.id);
  if (!ids.length) return;
  applySelection(ids, checked);
}

function handleTabChange() {
  nextTick(syncTableSelection);
}

async function handleOrgNodeClick(data: TreeNode) {
  if (!data) return;
  // 优先尝试本地扁平化（deptData 来自 systemDesignStore，每个节点 list/users 已包含本部门用户）
  // 这样可以避免额外的接口调用，并且拿到子部门的用户更全（递归）
  const usersFromNode = flattenOrgUsers([data]);
  if (usersFromNode.length > 0) {
    const list = usersFromNode.map(item => normalizeUser(item));
    mergeAllData(list);
    syncListCheckedState(list, selectedIds.value, true);
    tableData.value = list;
    pagination.value.current = 1;
    pagination.value.total = list.length;
    nextTick(syncTableSelection);
    return;
  }
  if (!data?.key) return;
  pagination.value.current = 1;
  currentAttr.value = 'id';
  currentAttrVal.value = data.key;
  // 后端 /admin/userselector/list 的普通查询分支按 deptId 过滤部门用户
  // (id 仅用于 $often / $favorite 特殊标识)
  // 兼容 deptId 字段缺失的情况：把 data.key 转成 number 兜底
  const deptId = data.deptId ?? (Number.isFinite(Number(data.key)) ? Number(data.key) : undefined);
  await loadTable({
    deptId,
    pageNo: 1,
    pageSize: pagination.value.pageSize
  });
}

async function handleGroupNodeClick(data: TreeNode) {
  if (!data?.key) return;
  pagination.value.current = 1;
  currentAttr.value = 'id';
  currentAttrVal.value = data.key;
  await loadTable({
    id: data.key,
    pageNo: 1,
    pageSize: pagination.value.pageSize
  });
}

function selectPerson(
  index: number,
  type: 'recent' | 'favorite',
  checked: boolean | string | number
) {
  const list = type === 'recent' ? recentUsers.value : favoriteUsers.value;
  if (!list[index]) return;
  list[index].isChecked = Boolean(checked);
  applySelection([list[index].id], Boolean(checked));
}

function handleSideItemClick(index: number, type: 'recent' | 'favorite') {
  const list = type === 'recent' ? recentUsers.value : favoriteUsers.value;
  const row = list[index];
  if (!row || row.onTheJob === '0') return;
  const checked = !row.isChecked;
  row.isChecked = checked;
  applySelection([row.id], checked);
}

function handleTableRowClick(row: UserItem, _column: unknown, event: MouseEvent) {
  const target = event.target as HTMLElement | null;
  if (
    target?.closest('.n-checkbox') ||
    target?.closest('button') ||
    target?.closest('.star-icon')
  )
    return;
  toggleTableRow(row);
}

function toggleTableRow(row: UserItem) {
  if (row.onTheJob === '0') return;
  applySelection([row.id], !hasId(selectedIds.value, row.id));
}

async function handlePageChange(page: number) {
  pagination.value.current = page;
  jumpPage.value = page;
  const params: Record<string, any> = {
    pageNo: page,
    pageSize: pagination.value.pageSize
  };
  params[currentAttr.value] = currentAttrVal.value;
  await loadTable(params);
}

async function handleSizeChange(size: number) {
  pagination.value.pageSize = size;
  pagination.value.current = 1;
  jumpPage.value = 1;
  const params: Record<string, any> = { pageNo: 1, pageSize: size };
  params[currentAttr.value] = currentAttrVal.value;
  await loadTable(params);
}

async function handleJumpPage(value?: number | null) {
  const raw = value ?? jumpPage.value;
  if (raw === null || raw === undefined || Number.isNaN(Number(raw))) {
    jumpPage.value = pagination.value.current;
    return;
  }
  const targetPage = Math.min(maxPage.value, Math.max(1, Number(raw)));
  jumpPage.value = targetPage;
  if (targetPage === pagination.value.current) return;
  await handlePageChange(targetPage);
}

async function handleSelectAllChange(checked: boolean | string | number) {
  if (!checked) {
    clearAllSelect();
    return;
  }
  const response: any = await getUserSelectorList({
    pageNo: 1,
    pageSize: 99999,
    id: '$All'
  });
  const list = extractList(response)
    .map((item: Record<string, any>) => normalizeUser(item))
    .filter((item: UserItem) => item.onTheJob !== '0');
  mergeAllData(list);
  applySelection(
    list.map(item => item.id),
    true
  );
}

async function toggleFavorite(user: UserItem) {
  const nextIsFav = !Boolean(user.isfav);
  const userId = toId(user.id);
  const tryPayloads = nextIsFav
    ? [{ adduserids: [userId] }, { userids: [userId] }]
    : [{ deluserids: [userId] }, { canceluserids: [userId] }, { userids: [userId] }];
  let response: any = null;
  for (const payload of tryPayloads) {
    response = await setUserFavcate(payload);
    if (isOk(response)) break;
  }
  if (isOk(response)) {
    user.isfav = nextIsFav;
    for (const item of allDataSource.value) {
      if (toId(item.id) === userId) item.isfav = nextIsFav;
    }
    for (const item of tableData.value) {
      if (toId(item.id) === userId) item.isfav = nextIsFav;
    }
    for (const item of recentUsers.value) {
      if (toId(item.id) === userId) item.isfav = nextIsFav;
    }
    for (const item of favoriteUsers.value) {
      if (toId(item.id) === userId) item.isfav = nextIsFav;
    }
    if (!nextIsFav)
      favoriteUsers.value = favoriteUsers.value.filter(
        item => toId(item.id) !== userId
      );
    message.success(nextIsFav ? '收藏成功' : '取消收藏成功');
    await loadFavoriteUsers();
    return;
  }
  message.error(response?.msg || '收藏接口不可用，请联系后端确认入参');
}

function removeSelected(id: string | number) {
  applySelection([id], false);
}

function resetGroupDialog() {
  groupEditId.value = '';
  groupForm.title = '';
  groupSelectedUsers.value = [];
}

function openCreateGroup() {
  resetGroupDialog();
  groupDialogVisible.value = true;
}

async function editGroup(data: TreeNode) {
  groupEditId.value = String(data.key || '');
  groupForm.title = data.title || data.name || '';
  groupDialogVisible.value = true;
  const response: any = await getUserSelectorList({ id: data.key });
  groupSelectedUsers.value = extractList(response).map((item: Record<string, any>) =>
    normalizeUser(item)
  );
}

async function removeGroup(data: TreeNode) {
  await new Promise<void>((resolve, reject) => {
    dialog.warning({
      title: '提示',
      content: `确认删除分组"${data.title || data.name}"吗？`,
      positiveText: '确定',
      negativeText: '取消',
      onPositiveClick: () => resolve(),
      onNegativeClick: () => reject(),
      onClose: () => reject()
    }).catch(() => {});
  });
  const key = String(data.key || '');
  const id = key.startsWith('$grp_') ? key.slice(5) : key;
  const response = await deleteUserSelectorGroup({ groupid: id, id });
  if (isOk(response)) {
    message.success('删除成功');
    await loadTreeData();
  }
}

function openInnerUserSelect() {
  visible.value = false;
  nextTick(() => show(groupSelectedUsers.value));
}

function removeGroupSelected(id: string | number) {
  groupSelectedUsers.value = groupSelectedUsers.value.filter(
    item => item.id !== id
  );
}

async function submitGroup() {
  if (!groupForm.title.trim()) {
    message.error('请输入分组名称');
    return;
  }
  if (groupSelectedUsers.value.length <= 0) {
    message.error('请选择人员');
    return;
  }
  if (!groupEditId.value) {
    const createResponse = await addUserSelectorGroup({
      title: groupForm.title.trim(),
      ordnum: 10
    });
    if (!isOk(createResponse)) return;
    const groupKey = String(createResponse.data?.key || '');
    const groupId = groupKey.startsWith('$grp_') ? groupKey.slice(5) : groupKey;
    const memberResponse = await setUserSelectorGroupUsers({
      groupid: groupId,
      adduserids: groupSelectedUsers.value.map(item => item.id)
    });
    if (isOk(memberResponse)) {
      message.success('新建成功');
      groupDialogVisible.value = false;
      await loadTreeData();
    }
    return;
  }
  const updateKey = String(groupEditId.value);
  const updateId = updateKey.startsWith('$grp_')
    ? updateKey.slice(5)
    : updateKey;
  const updateResponse = await updateUserSelectorGroup({
    key: updateKey,
    id: updateId,
    title: groupForm.title.trim(),
    ordnum: 10
  });
  if (!isOk(updateResponse)) return;
  const memberResponse = await setUserSelectorGroupUsers({
    groupid: updateId,
    adduserids: groupSelectedUsers.value.map(item => item.id)
  });
  if (isOk(memberResponse)) {
    message.success('保存成功');
    groupDialogVisible.value = false;
    await loadTreeData();
  }
}

async function handleConfirm() {
  if (selectedUsers.value.length > 0) {
    await setUserSelectorOftenuser({
      userids: selectedUsers.value.map(item => item.id)
    });
  }
  recordRecentUsage(selectedUsers.value);
  emit('confirm', [...selectedUsers.value]);
  visible.value = false;
}

function handleCancel() {
  visible.value = false;
  emit('cancel');
}

function handleDialogOpened() {
  nextTick(() => {
    (searchInputRefInst.value as any)?.focus?.();
  });
}

watch(visible, value => {
  if (!value) return;
  nextTick(() => {
    (searchInputRefInst.value as any)?.focus?.();
  });
});

function show(users: UserItem[] = []) {
  visible.value = true;
  allDataSource.value = [];
  sortSeed.value = 1;
  searchKeyword.value = '';
  selectAll.value = false;
  showSingleLimitTip.value = false;

  const normalizedUsers = users.map((item, index) => ({
    ...normalizeUser(item),
    sort: index + 1
  }));
  selectedUsers.value = normalizedUsers;
  selectedIds.value = normalizedUsers.map(item => item.id);
  activeTab.value = 'recent';
  void loadInitialData();
}

defineExpose({ show });
</script>

<style scoped lang="scss">
.user-main {
  min-height: 600px;
}

.user-header {
  padding: 0 15px;
  background: #fff;
  border-radius: 12px 12px 0 0;
  height: 53px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.tabs {
  width: 360px;
  display: inline-block;
}

.tab-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.ml-4px {
  margin-left: 4px;
}

.search-select {
  position: relative;
  z-index: 5;
  height: 50px;
  width: 400px;
  display: flex;
  gap: 15px;
  align-items: center;
}

.main-row {
  padding: 0;
  margin: 0 !important;
  min-height: 627px;
  display: grid;
  grid-template-columns: 5fr 12fr 7fr;
  gap: 12px;
}

.left-panel {
  min-height: 627px;
  min-width: 0;
}

.box-scroll {
  overflow-y: auto;
  overflow-x: hidden;
  height: 627px;
  background: #fff;
  padding-top: 5px;
  border-radius: 12px;
  border: 1px solid #e9edf5;
}

.contacts {
  height: 50px;
  padding-left: 20px;
  position: relative;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 5px;
}

.contacts .select {
  flex: 0 0 auto;
}

.avatar {
  width: 35px;
  height: 35px;
  border-radius: 50%;
  margin: 5px 5px 0 5px;
  object-fit: cover;
  background: transparent;
  flex: 0 0 35px;
}

.contacts-details {
  line-height: 20px;
  margin-top: 8px;
  display: flex;
  flex-direction: column;
}

.contacts-details label {
  font-size: 12px;
  display: inline-block;
  color: #505050;
  margin-top: 4px;
}

.contacts-details span {
  font-size: 10px;
  color: #a6a6a6;
  display: inline-block;
}

:deep(.n-tree-node-content) {
  margin-bottom: 10px;
}

:deep(.n-tree-node-content .n-tree-node-content__text) {
  width: 250px;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
  border-radius: 6px;
}

:deep(.n-tree-node--selected .n-tree-node-content) {
  background: rgba(226, 229, 238, 0.89) !important;
}

.tree-count {
  color: #1890ff;
  padding-left: 5px;
  font-weight: 500;
}

/* 空部门用灰色显示，视觉上区分有人的部门和没人部门 */
.tree-count.is-empty {
  color: #c0c4cc;
  font-weight: 400;
}

.group-node {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.group-title {
  width: 100px;
  display: inline-block;
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
}

.group-actions {
  display: inline-flex;
  justify-content: flex-end;
}

.table-toolbar {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-bottom: 8px;
}

.select-middle {
  border: 1px solid #e9edf5;
  border-radius: 12px;
  background: #fff;
  padding: 8px 10px 10px;
  height: 627px;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

/* h() 渲染函数不会带作用域属性，需要 :deep() */
:deep(.name-action) {
  text-decoration: none;
  position: relative;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
}

/* h() 渲染函数创建的 img 不会带 data-v-* 作用域属性，需要用 :deep() 才能命中 */
:deep(.table-avatar) {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  vertical-align: middle;
  object-fit: cover;
  flex: 0 0 32px;
  background: transparent;
}

:deep(.star-icon) {
  color: #c0c4cc;
  font-size: 18px;
}

:deep(.star-icon.active) {
  color: #ff8d1a;
}

.table-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 10px;
  white-space: nowrap;
  flex-wrap: nowrap;
  min-height: 56px;
}

.pagination-left,
.pagination-right,
.jump-box {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
  flex-wrap: nowrap;
}

.pagination-right {
  justify-content: flex-end;
}

.selected-panel {
  background: #fff;
  border-radius: 12px;
  height: 627px;
  display: flex;
  flex-direction: column;
  border: 1px solid #e9edf5;
  min-width: 0;
}

.border-radius-12 {
  border-radius: 12px;
}

.right-title {
  width: 100%;
  height: 50px;
  padding: 15px;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

.selected-count {
  color: #1890ff;
}

.select-right,
.group-selected-list {
  position: relative;
  overflow: auto;
  min-height: 160px;
  text-align: left;
  padding: 10px 16px 0;
}

.select-right {
  flex: 1 1 auto;
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 10px;
}

.right-selected {
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: calc((100% - 20px) / 3);
  min-width: 0;
  border-radius: 20px;
  height: 40px;
  background-color: #f3f5fb;
  line-height: 40px;
  position: relative;
  text-align: center;
  padding: 0 24px 0 12px;
}

.right-avatar {
  display: inline-block;
  width: 35px;
  height: 35px;
  border-radius: 50%;
  flex: 0 0 35px;
  object-fit: cover;
}

.select-name {
  overflow: hidden;
  width: 100%;
  text-overflow: ellipsis;
  display: block;
  white-space: nowrap;
  position: static;
  top: auto;
  text-align: center;
}

.right-selected label {
  position: absolute;
  top: -4px;
  right: -4px;
  cursor: pointer;
  color: #b8bece;
  line-height: 1;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background-color: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
  transition: color 0.15s, background-color 0.15s, transform 0.15s;
}

.right-selected label:hover {
  color: #ffffff;
  background-color: #f56c6c;
  transform: scale(1.1);
}

.btn-bottom {
  text-align: center;
  padding: 16px 10px;
  margin-top: auto;
  border-top: 1px solid #f0f0f0;
  background: #fff;
  flex: 0 0 auto;
  display: flex;
  justify-content: center;
  gap: 24px;
}

.empty-block {
  margin-top: 137px;
}

.actives {
  color: #1890ff !important;
}

.is-online {
  position: absolute;
  bottom: -7px;
  left: 28px;
  background-color: #00d33c;
  height: 8px;
  width: 8px;
  border-radius: 4px;
}

.is-cn-online {
  position: absolute;
  bottom: 10px;
  left: 74px;
  background-color: #00d33c;
  height: 8px;
  width: 8px;
  border-radius: 4px;
}

:deep(.n-card) {
  border-radius: 12px;
}

:deep(.user-selector-modal .n-card__content) {
  padding: 0;
  background: #f6f6f6;
}
</style>
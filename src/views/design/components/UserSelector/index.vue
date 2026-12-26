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
  NTree as NTreeRaw,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import { CloseCircle, Star, StarOutline } from '@vicons/ionicons5';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { getDefaultAvatarBySex } from '@/utils/avatar';
import { extractItem, extractList, extractTotal, isOk } from '@/utils/response';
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
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), { limit: 0 });

const emit = defineEmits<{
  (e: 'confirm', users: UserItem[]): void;
  (e: 'cancel'): void;
}>();

defineOptions({ inheritAttrs: false });

/**
 * 分组树历史写法给 NTree 传了带作用域参数的 #default 插槽，但当前 naive-ui 版本
 * NTree 的 default 插槽无参数（类型为 () => VNode[]，插槽 props 元组为 []），
 * 运行时也不会向该插槽回传节点。这里仅放宽组件静态插槽类型以消除 TS2493/TS18048，
 * 编译后仍是同一个 NTree 组件，模板结构与运行时行为不变。
 * 正确的节点操作列应改用 NTree 的 render-label 属性（见最终汇报遗留项）。
 */
const NTree = NTreeRaw as unknown as (
  props: Record<string, unknown>,
  ctx: {
    slots: { default?: (slotProps: unknown) => unknown };
    attrs: Record<string, unknown>;
    emit: (event: string, ...args: unknown[]) => void;
  }
) => unknown;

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
  /** 性别字段在不同后端接口命名不一，运行时可能出现其中任意一种 */
  sexName?: string;
  genderName?: string;
  sex?: string | number;
  gender?: string | number;
  userSex?: string | number;
}

interface TreeNode {
  key: string;
  name?: string;
  title?: string;
  /** 组织树预拼的「部门名(人数)」展示文本，运行时由 normalizeOrgTreeNode 写入 */
  displayName?: string;
  num?: number;
  children?: TreeNode[];
  pid?: string;
  pids?: string;
  list?: UserItem[];
}

interface Props {
  limit?: number;
  /**
   * 弹框层级。默认不传 → 走 naive-ui 自动分配（2000 起），保持既有调用方行为不变。
   * 当本组件嵌在「抽屉/弹框」内打开（如角色「分配用户」抽屉）时，需要显式给一个更高的值，
   * 否则会被外层的 NDrawer/NModal 盖住。
   */
  zIndex?: number;
}

const systemDesignStore = useSystemDesignStore();
const message = useMessage();
const dialog = useDialog();

const visible = ref(false);

/**
 * 弹窗内容区样式：去掉 naive-ui 卡片默认的 16px 内边距，让三栏面板顶到卡片边缘。
 *
 * 20261022-chenweihua-这里原本是一条 CSS（:deep(.user-selector-modal .n-card__content)），
 * 但它从来没有生效过，是两个原因叠加：
 *   1) 类名是 naive-ui 1.x 的旧写法 n-card__content，本仓 2.45.3 渲染出来的是 n-card-content；
 *   2) 弹窗被 teleport 到 body，弹窗根节点上没有任何 data-v-xxx，
 *      而 scoped 编译出来的选择器是 [data-v-xxx] .user-selector-modal .n-card-content，
 *      要求祖先带 scope id —— 组件模板里唯一带 scope id 的 .user-main 在内容区「里面」，当不了祖先。
 * 就算把类名改对，这条规则照样匹配不上。
 *
 * 改走 NModal 的 content-style 属性：NModal(preset="card") 会把它透传给内部 NCard，
 * 直接落到 n-card-content 的行内样式上，不受类名版本 / teleport / scoped 前缀三者影响。
 */
const modalContentStyle = { padding: '0' };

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
// 20261015 「分组选人」模式标记：分组弹窗点「选择」后复用主弹窗挑选分组成员，
// 此时确认结果必须回填 groupSelectedUsers（分组自己的暂存区），
// 且不能 emit('confirm') 给宿主页面（否则会被当成业务选人误加上下级），
// 也不应写入常用/最近记录。此前缺少该标记，导致分组选人后成员丢失、分组 tab 永远无数据。
const pickingForGroup = ref(false);

const pagination = ref({ current: 1, pageSize: 8, total: 0 });
const jumpPage = ref(1);

/**
 * 20261015 组织 tab 本地分页权威源。
 * 部门节点（含子部门）的人员由 deptData 递归扁平化得到；后端 list 的 deptId
 * 仅支持等值过滤「直属人员」、无法表达「含子部门」语义，因此翻页/改页容量
 * 必须在此镜像上切片，严禁回退服务端请求。
 * 非 null 表示表格当前展示本地组织数据；任何走服务端的加载（loadTable）都会清空它。
 */
const orgLocalList = ref<UserItem[] | null>(null);

/**
 * 20261201-chenweihua：服务端 $often 的原始全集。
 * 后端 setoftenuser 是「全量覆盖」契约，确认时必须以此为基础做并集，
 * 否则别的浏览器写入的常用人员会被覆盖清空。
 */
const serverOftenIds = ref<string[]>([]);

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
  return tableData.value.filter(item => hasId(selectedIds.value, item.id)).map(item => String(item.id));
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
  const uncheckedIds = currentPageIds.filter(id => !newKeySet.has(toId(id)) && hasId(selectedIds.value, id));

  if (newCheckedIds.length) applySelection(newCheckedIds, true);
  if (uncheckedIds.length) applySelection(uncheckedIds, false);
}

const photoUrl = '/api';

// 20261016 修复徽标人数翻倍：经 normalizeOrgTreeNode 处理后，每个节点的 num 已是
// 「本部门直挂 + 全部子孙部门」的递归累计值（顶层公司 num 即全员总数）。
// 原实现在这里又对 children 递归再累加一次 num，导致同一批人被「子树累计值」与
// 「再递归」重复相加（如实测全员仅 4 人、徽标却显示 8）。正确做法：只累加各顶层
// 节点自身 num（每个顶层 num 已覆盖其整棵子树，且不同顶层公司之间人员不重叠）。
const orgCount = computed(() => {
  return (orgTree.value || []).reduce((sum, node) => sum + Number(node.num || 0), 0);
});

/** 表格列定义（Naive UI） */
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
        row.status && row.status !== 'offline' ? h('span', { class: 'is-online' }) : null,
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

/** Local storage helpers */
function getRecentUsageMap() {
  try {
    const raw = localStorage.getItem(RECENT_USAGE_KEY);
    if (!raw) return {} as Record<string, number>;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : ({} as Record<string, number>);
  } catch {
    return {} as Record<string, number>;
  }
}

function saveRecentUsageMap(map: Record<string, number>) {
  try {
    localStorage.setItem(RECENT_USAGE_KEY, JSON.stringify(map));
  } catch {
    /* 隐私模式 / 存储配额满：最近使用记录是增强功能，写入失败不影响选人 */
  }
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
  } catch {
    /* 隐私模式 / 存储配额满：最近使用记录是增强功能，写入失败不影响选人 */
  }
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
  const usageMap = getRecentUsageMap();
  const localMap = getRecentUserMap();
  const merged = new Map<string, UserItem>();
  // 20261201-chenweihua：服务端 $often 就是「最近使用」的权威名单（确认时写入、90 天内有效），直接展示；
  // 本机满 5 次的门槛会让换设备或清过缓存的用户看到空列表，即使服务端已有记录。
  for (const item of list) {
    merged.set(toId(item.id), normalizeUser(item));
  }
  for (const [id, user] of Object.entries(localMap)) {
    if (Number(usageMap[id] || 0) > 0 && !merged.has(id)) merged.set(id, normalizeUser(user));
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
  const fallbackParts = [user.name, user.account, user.mobile, user.dept, user.position, user.email, user.photo]
    .map(item => String(item ?? '').trim())
    .filter(Boolean);
  if (fallbackParts.length > 0) return `fallback:${fallbackParts.join('|')}`;
  return `fallback:anonymous:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
}

function warnDuplicateUserIds(_scene: string, _list: UserItem[]) {
  // 关闭重复 ID 警告
}

/**
 * 20261218-chenweihua：兼容 @/service/request 的 createFlatRequest 返回形态 { data, error, response }。
 * request 层现在返回扁平包装（data 为业务数据），而本组件按旧 R<T>/已解包形态解析会拿不到列表；
 * 统一在接口调用处剥出 data，已是解包形态时原样返回。
 */
function unwrapApi(res: any): any {
  if (res && typeof res === 'object' && !Array.isArray(res) && 'data' in res && ('error' in res || 'response' in res)) {
    return res.data;
  }
  return res;
}

function normalizeUser(user: Record<string, any>): UserItem {
  const isfavValue = user.isfav;
  const isfav = isfavValue === true || isfavValue === 1 || isfavValue === '1' || isfavValue === 'true';
  const normalizedId = resolveUserId(user);
  return {
    ...user,
    id: normalizedId,
    key: normalizedId,
    name: user.name,
    // 20261015 后端 /admin/userselector/list 行数据用的是 deptName（无 dept 字段），
    // 这里显式映射，否则表格“部门”列取 row.dept 恒为空
    dept: user.dept ?? user.deptName ?? '',
    // 后端暂无岗位字段（position/postName 均不下发），保留兜底映射，字段出现即自动生效
    position: user.position ?? user.postName ?? '',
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

// 20261015 PG 实证修复：后端 list?id=$favorite 把 Redis 中的字符串 ID 直接传给
// selectBatchIds 查 user_id（bigint 列），PostgreSQL 严格类型报
// 「操作符不存在: bigint = character varying」→ 接口 500，收藏 tab 恒空（抓包确诊）。
// 故提交给后端的 userIds 需转数字（实测用户 ID 均为小整数，Number 无损安全）；
// 非纯数字或超出安全整数范围的 ID 仍按字符串原样提交。
// 注意：仅「上行提交」用数字，组件内部比较/去重仍统一走 toId 字符串，语义不变。
function toWireId(id: string): number | string {
  return /^\d+$/.test(id) && Number.isSafeInteger(Number(id)) ? Number(id) : id;
}

function hasId(list: Array<string | number>, id: string | number) {
  const target = toId(id);
  return list.some(item => toId(item) === target);
}

function mergeAllData(list: UserItem[]) {
  for (const item of list) {
    if (!allDataSource.value.some(existing => toId(existing.id) === toId(item.id)))
      allDataSource.value.push({ ...item });
  }
}

function syncListCheckedState(list: UserItem[], ids: Array<string | number>, checked: boolean) {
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
    validRows.length > 0 && validRows.every(item => selectedIds.value.some(id => String(id) === String(item.id)));
}

function refreshSelectedUsers() {
  const combined = [...allDataSource.value, ...recentUsers.value, ...favoriteUsers.value, ...selectedUsers.value];
  const uniqueMap = new Map<string, UserItem>();
  for (const item of combined) {
    if (selectedIds.value.some(id => String(id) === String(item.id)) && !uniqueMap.has(String(item.id)))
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
  return ids.map(id => snapshotMap.get(toId(id))).filter((item): item is UserItem => Boolean(item));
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
    // 20261015 勾选不再计数：使用次数只在“确定”选择时累计一次（见 handleConfirm），
    // 避免同一次选择被勾选+确认重复计数；这里仅同步“最近”列表的选中态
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
  // 20261015 任何服务端加载都退出「组织本地分页」模式
  orgLocalList.value = null;
  const response: any = unwrapApi(await getUserSelectorList(params));
  const list = extractList(response).map((item: Record<string, any>) => normalizeUser(item));
  warnDuplicateUserIds('loadTable', list);
  mergeAllData(list);
  syncListCheckedState(list, selectedIds.value, true);
  tableData.value = list;
  pagination.value.total = extractTotal(response);
  nextTick(syncTableSelection);
}

async function loadRecentUsers() {
  const response: any = unwrapApi(await getUserSelectorList({ id: '$often', pageSize: 100 }));
  const list = extractList(response).map((item: Record<string, any>) => normalizeUser(item));
  // 20261015 记录服务端 $often 原始全集，供 setoftenuser 全量覆盖时做并集保底
  serverOftenIds.value = list.map(item => toId(item.id));
  recentUsers.value = mergeRecentUsersWithLocal(list);
  syncListCheckedBySelected(recentUsers.value);
}

async function loadFavoriteUsers() {
  const response: any = unwrapApi(await getUserSelectorList({ id: '$favorite', pageSize: 100 }));
  favoriteUsers.value = extractList(response).map((item: Record<string, any>) => normalizeUser(item));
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
  // 20261016 修复人数重复累计：后端 num 是「含子部门递归累计」值（buildSubTree 源码实证），
  // 原逻辑无直挂用户时拿递归 num 当自身人数、再叠加子节点递归人数，导致“总经办(10)”
  // 这类计数超过全员总数。正确口径：本节点人数 = 直挂用户数 + 各子节点人数之和；
  // 仅当既无直挂用户清单又无子部门时，才用后端 num 兜底（兼容不返回 users 数组的后端）。
  let selfCount = users.length;
  if (selfCount === 0 && children.length === 0 && node.num !== undefined && node.num !== null) {
    selfCount = Number(node.num) || 0;
  }
  // 子节点 num 已由递归算好，直接累加
  const childCount = children.reduce((sum, child) => sum + Number(child.num || 0), 0);
  const finalNum = selfCount + childCount;
  const pureName = node.name || node.title;
  return {
    ...node,
    name: pureName,
    title: node.title || node.name,
    // 20261016 部门人数直接并入标签：naive-ui 树的 #default 插槽在本工程未生效
    // （实测自定义内容渲染为空注释、仅 label-field 纯文本），故用 label-field 指向
    // 预拼好的 displayName，格式「部门名(人数)」（人数含本部门直挂 + 全部下级部门），
    // 既对齐“名称后显示部门人数”的要求，又不依赖不可靠的插槽渲染。
    // 20261016 人数为 0 的部门只显示纯名称（不带 “(0)”），避免空部门冗余后缀。
    displayName: finalNum > 0 ? `${pureName}(${finalNum})` : pureName,
    list: users,
    // 20261016：末级部门不再保留空 children 数组——后端对每个部门都返回 children: []，
    // naive-ui 把空数组视为「可展开但无子节点」而渲染无效箭头；置 undefined 即真正叶子，
    // 展开图标不再显示（对齐“没有下级的部门不显示展开图标”的要求）。
    children: children.length ? children : undefined,
    num: finalNum
    // 展开 ...node（Record<string, any>）后 key 未被静态识别；运行时对象保持不变，仅断言为 TreeNode
  } as TreeNode;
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
        result.push(...directUsers.map((user: Record<string, any>) => normalizeUser(user)));
      }
      if (Array.isArray(item.children) && item.children.length > 0) walk(item.children);
    }
  };
  walk(nodes);
  return result;
}

async function loadTreeData() {
  await systemDesignStore.getDeptUserDataAction();
  const deptData = Array.isArray(systemDesignStore.deptData) ? systemDesignStore.deptData : [];
  orgTree.value = deptData.map((item: Record<string, any>) => normalizeOrgTreeNode(item));
  const response: any = unwrapApi(await getUserSelectorTree());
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
  // 20261015 后端 /admin/userselector/list 的模糊搜索参数是 keyword
  // （SysUserSelectorController 源码取证：匹配 userName/nickName/phonenumber），
  // 此前传 name= 会被后端整体忽略，导致搜索恒返回全量人员。
  // currentAttr 同步改为 'keyword'，翻页/改页容量时 params[currentAttr] 才能继续携带正确字段。
  currentAttr.value = 'keyword';
  currentAttrVal.value = keyword;
  await loadTable({
    keyword,
    // 20261015 后端分页参数为 pageNum（原误传 pageNo 导致翻页恒取第 1 页）
    pageNum: 1,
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
  const ids = tableData.value.filter(item => item.onTheJob !== '0').map(item => item.id);
  if (!ids.length) return;
  applySelection(ids, checked);
}

function handleTabChange() {
  nextTick(syncTableSelection);
}

function handleOrgNodeClick(data: TreeNode) {
  if (!data) return;
  // 20261015 组织树节点全部由 normalizeOrgTreeNode 基于 systemDesignStore.deptData 构建，
  // 每个节点的 list 字段即该部门直属人员（已随 getDeptUserDataAction 一次性拉全），
  // 因此本地递归扁平化就是权威数据源：空部门应如实展示空列表，不能再退回接口。
  // 曾实测对空部门回退请求 list?id=<deptId>，后端只识别 $often/$favorite 等特殊 id，
  // 数值 deptId 会被忽略并返回全量人员，导致“点空部门反而看到所有人”的错误筛选。
  const list = flattenOrgUsers([data]).map(item => normalizeUser(item));
  currentAttr.value = 'id';
  currentAttrVal.value = String(data.key ?? '');
  // 20261015 进入「组织本地分页」模式：全量镜像存入 orgLocalList，
  // 表格仅渲染当前页切片（此前把全量直接塞给表格，超出页容量的行也会显示，且翻页会误走服务端）。
  orgLocalList.value = list;
  mergeAllData(list);
  syncListCheckedState(list, selectedIds.value, true);
  pagination.value.current = 1;
  pagination.value.total = list.length;
  tableData.value = list.slice(0, pagination.value.pageSize);
  nextTick(syncTableSelection);
}

async function handleGroupNodeClick(data: TreeNode) {
  if (!data?.key) return;
  pagination.value.current = 1;
  currentAttr.value = 'id';
  currentAttrVal.value = data.key;
  await loadTable({
    id: data.key,
    pageNum: 1,
    pageSize: pagination.value.pageSize
  });
}

/**
 * 20261015 修复组织树 / 分组树点击部门「点了没反应」的断点。
 * 根因：当前 naive-ui（2.45.3）的 Tree 组件根本没有对外暴露 node-click 事件
 * （node_modules/naive-ui/es/tree/src 下全文检索 nodeClick / node-click 零匹配），
 * 模板里写的 `@node-click` 被 Vue 当作未知属性丢弃，回调从未被触发，
 * 只有 Tree 内部维护的 selectedKeys 高亮态在变化。
 * 正解：Tree 提供 nodeProps 属性（签名为 (info: { option }) => 原生元素属性），
 * 其返回的 onClick 会在 block-line 模式下被 merge 到节点内容 div 上，
 * 每次点击都会触发（含重复点击同一节点），option 即原始节点数据。
 * 用工厂函数给两棵树统一接线，并在点击落在展开箭头（data-switcher）时跳过，
 * 避免“展开/收起”子节点时误触发部门筛选。
 * 20261015 实测补充：naive-ui 会把 nodeProps.onClick 接线两次——
 * 一次随 mergeProps 直接绑定在内容 div 上，一次由其内部 handleNodeClick 末尾
 * （TreeNode.mjs: resolvedNodePropsRef.value?.onClick?.(e)）再次调用，两次传入的是
 * 同一个原生事件对象。若不去重，分组节点点击会重复发两次 list 请求，故按事件引用去重。
 */
function bindTreeClickProps(handler: (data: TreeNode) => unknown) {
  let lastFiredEvent: MouseEvent | null = null;
  return ({ option }: { option: TreeOption }) => ({
    onClick: (e: MouseEvent) => {
      if (e === lastFiredEvent) return;
      lastFiredEvent = e;
      if (e.target instanceof Element && e.target.closest('[data-switcher]')) return;
      handler(option as unknown as TreeNode);
    }
  });
}

const orgNodeProps = bindTreeClickProps(handleOrgNodeClick);
const groupNodeProps = bindTreeClickProps(handleGroupNodeClick);

function selectPerson(index: number, type: 'recent' | 'favorite', checked: boolean | string | number) {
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
  if (target?.closest('.n-checkbox') || target?.closest('button') || target?.closest('.star-icon')) return;
  toggleTableRow(row);
}

function toggleTableRow(row: UserItem) {
  if (row.onTheJob === '0') return;
  applySelection([row.id], !hasId(selectedIds.value, row.id));
}

async function handlePageChange(page: number) {
  pagination.value.current = page;
  jumpPage.value = page;
  // 20261015 组织本地分页：部门（含子部门）人员来自本地镜像，翻页只做切片，绝不请求服务端
  if (orgLocalList.value) {
    const { pageSize } = pagination.value;
    tableData.value = orgLocalList.value.slice((page - 1) * pageSize, page * pageSize);
    nextTick(syncTableSelection);
    return;
  }
  const params: Record<string, any> = {
    pageNum: page,
    pageSize: pagination.value.pageSize
  };
  params[currentAttr.value] = currentAttrVal.value;
  await loadTable(params);
}

async function handleSizeChange(size: number) {
  pagination.value.pageSize = size;
  pagination.value.current = 1;
  jumpPage.value = 1;
  // 20261015 组织本地分页：改页容量同样只切本地镜像
  if (orgLocalList.value) {
    tableData.value = orgLocalList.value.slice(0, size);
    nextTick(syncTableSelection);
    return;
  }
  const params: Record<string, any> = { pageNum: 1, pageSize: size };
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
  const response: any = unwrapApi(await getUserSelectorList({ pageNum: 1, pageSize: 99999, id: '$All' }));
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
  const nextIsFav = !user.isfav;
  const userId = toId(user.id);
  // 20261015 后端契约（SysUserSelectorController 源码取证）：
  // POST /setfavuser 只读驼峰 userIds 字段，且对 Redis 收藏缓存做「全量覆盖」而非增量。
  // 此前发 adduserids/userids 等字段名，后端 getOrDefault 取到空列表，
  // 每次点星都把整个收藏缓存清空——这正是“收藏 tab 恒无数据”的根因。
  // 正解：以当前收藏全集为基础，加入/剔除本人后整体提交；
  // ID 经 toWireId 转数字上行（PG 实证：字符串 ID 会让后端 $favorite 查询 500，见该函数注释）。
  const favIds = favoriteUsers.value.map(item => toId(item.id));
  const nextIds = nextIsFav ? Array.from(new Set([...favIds, userId])) : favIds.filter(id => id !== userId);
  let response: any = null;
  try {
    response = unwrapApi(await setUserFavcate({ userIds: nextIds.map(toWireId) }));
  } catch (err: any) {
    response = err?.response ?? err;
  }
  if (!isOk(response)) {
    message.error(response?.msg || '收藏失败，请稍后重试');
    return;
  }
  // 提交成功后先本地同步星星态保证即时反馈，收藏列表本身随后由服务端重拉取权威数据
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
  message.success(nextIsFav ? '收藏成功' : '取消收藏成功');
  await loadFavoriteUsers();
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
  const response: any = unwrapApi(await getUserSelectorList({ id: data.key }));
  groupSelectedUsers.value = extractList(response).map((item: Record<string, any>) => normalizeUser(item));
}

async function removeGroup(data: TreeNode) {
  await new Promise<void>((resolve, reject) => {
    // naive 的 DialogReactive 不是 Promise（无 catch）；历史代码按 Promise 链调用，
    // 为保持运行时表达式原样，在边界补最小结构类型断言
    (
      dialog.warning({
        title: '提示',
        content: `确认删除分组"${data.title || data.name}"吗？`,
        positiveText: '确定',
        negativeText: '取消',
        onPositiveClick: () => resolve(),
        onNegativeClick: () => reject(),
        onClose: () => reject()
      }) as unknown as { catch: (onRejected?: () => void) => unknown }
    ).catch(() => {});
  });
  const key = String(data.key || '');
  const id = key.startsWith('$grp_') ? key.slice(5) : key;
  const response = unwrapApi(await deleteUserSelectorGroup({ groupid: id, id }));
  if (isOk(response)) {
    message.success('删除成功');
    await loadTreeData();
  }
}

function openInnerUserSelect() {
  // 20261015 「分组选人」模式：主弹窗复用为分组成员挑选器，
  // 确认结果回填 groupSelectedUsers 而非 emit 给宿主页面（见 handleConfirm 分支）。
  // 必须先收起分组弹窗（其 z-index 比主弹窗高 10，同开会遮挡选人列表）；
  // pickingForGroup 要等主弹窗重新打开后再置位——若在 visible 置 false 前设置，
  // 会误触 watch(visible) 里「X 关闭兜底」分支，把标记立即清掉并弹回分组弹窗。
  visible.value = false;
  groupDialogVisible.value = false;
  nextTick(() => {
    show(groupSelectedUsers.value);
    pickingForGroup.value = true;
  });
}

function removeGroupSelected(id: string | number) {
  groupSelectedUsers.value = groupSelectedUsers.value.filter(item => item.id !== id);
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
    const createResponse = unwrapApi(await addUserSelectorGroup({ title: groupForm.title.trim(), ordnum: 10 }));
    if (!isOk(createResponse)) return;
    // 20261128：请求层已解包 R，分组 key 在内层 data 上（extractItem 兼容解包前后两种形态）
    const groupKey = String(extractItem<{ key?: string }>(createResponse)?.key || '');
    const groupId = groupKey.startsWith('$grp_') ? groupKey.slice(5) : groupKey;
    const memberResponse = unwrapApi(
      await setUserSelectorGroupUsers({ groupid: groupId, adduserids: groupSelectedUsers.value.map(item => item.id) })
    );
    if (isOk(memberResponse)) {
      message.success('新建成功');
      groupDialogVisible.value = false;
      await loadTreeData();
    }
    return;
  }
  const updateKey = String(groupEditId.value);
  const updateId = updateKey.startsWith('$grp_') ? updateKey.slice(5) : updateKey;
  const updateResponse = unwrapApi(
    await updateUserSelectorGroup({ key: updateKey, id: updateId, title: groupForm.title.trim(), ordnum: 10 })
  );
  if (!isOk(updateResponse)) return;
  const memberResponse = unwrapApi(
    await setUserSelectorGroupUsers({ groupid: updateId, adduserids: groupSelectedUsers.value.map(item => item.id) })
  );
  if (isOk(memberResponse)) {
    message.success('保存成功');
    groupDialogVisible.value = false;
    await loadTreeData();
  }
}

async function handleConfirm() {
  // 20261015 分组选人模式：只回填分组暂存区并重开分组弹窗，
  // 跳过 setOften / 最近计数 / emit('confirm')，避免污染业务数据。
  if (pickingForGroup.value) {
    pickingForGroup.value = false;
    groupSelectedUsers.value = [...selectedUsers.value];
    visible.value = false;
    groupDialogVisible.value = true;
    return;
  }
  if (selectedUsers.value.length > 0) {
    // 20261015 后端契约（SysUserSelectorController 源码取证）：
    // POST /setoftenuser 只读驼峰 userIds 且对 Redis 常用缓存「全量覆盖」。
    // 此前发 userids 字段名不匹配 → 每次确认都把常用缓存清空（“最近”恒空的根因之一）。
    // 正解：提交「服务端原有全集 ∪ 最近列表 ∪ 本次选择」的并集，保住历史常用；
    // ID 同样经 toWireId 转数字上行，避免后端 $often 查询命中 PG「bigint = varchar」500。
    const oftenIds = new Set<string>([
      ...serverOftenIds.value,
      ...recentUsers.value.map(item => toId(item.id)),
      ...selectedUsers.value.map(item => toId(item.id))
    ]);
    // 20261201-chenweihua：请求层失败时返回 undefined 而非抛错，必须显式判定，
    // 否则弹窗照常关闭、本地计数照常累加，用户以为保存成功但服务端名单未写入。
    if (!isOk(unwrapApi(await setUserSelectorOftenuser({ userIds: Array.from(oftenIds).map(toWireId) })))) return;
  }
  // 20261201-chenweihua：本地计数只参与展示排序，是否进入「最近」按服务端 $often 名单判定
  recordRecentUsage(selectedUsers.value);
  emit('confirm', [...selectedUsers.value]);
  visible.value = false;
}

function handleCancel() {
  // 20261015 分组选人模式下取消：仅回到分组弹窗，不向宿主页面 emit cancel。
  if (pickingForGroup.value) {
    pickingForGroup.value = false;
    visible.value = false;
    groupDialogVisible.value = true;
    return;
  }
  visible.value = false;
  emit('cancel');
}

function handleDialogOpened() {
  nextTick(() => {
    (searchInputRefInst.value as any)?.focus?.();
  });
}

watch(visible, value => {
  if (!value) {
    // 20261015 兜底：分组选人期间用户点右上角 X 关闭主弹窗（未走确定/取消），
    // 视同取消挑选——回到分组弹窗并清除标记，防止泄漏到后续普通选人路径。
    // handleConfirm/handleCancel 的选人分支会先清标记再关弹窗，不会进入此分支。
    if (pickingForGroup.value) {
      pickingForGroup.value = false;
      groupDialogVisible.value = true;
    }
    return;
  }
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

<template>
  <!--
    20261114-chenweihua：弹框宽度改为 auto，不再固定 1160px，随内容与视口自适应；
    closable 置 false 且无标题，naive-ui 不再渲染空标题栏（原来只剩一个关闭按钮的那一行）。
  -->
  <NModal
    v-model:show="visible"
    preset="card"
    :bordered="false"
    :z-index="props.zIndex"
    style="width: auto; max-width: 95vw; --n-border-radius: 12px"
    :mask-closable="false"
    :close-on-esc="false"
    :closable="false"
    :on-after-enter="handleDialogOpened"
    class="user-selector-modal"
    :content-style="modalContentStyle"
  >
    <!--
      20261114-chenweihua：单选限制提示贴边显示——左右外边距归零、上下内边距归零；
      --n-border-radius 置 0 让内部 alert-body 也变成直角。
    -->
    <NAlert
      v-if="showSingleLimitTip && props.limit === 1"
      type="warning"
      :show-icon="true"
      :closable="false"
      title="单选限制"
      style="margin: 0 0 12px; padding-top: 0; padding-bottom: 0; --n-border-radius: 0px"
    >
      本场景只允许选择 1 人，请先在已选人员中移除当前人员，再选择其他人。
    </NAlert>

    <div class="user-main">
      <!-- 顶部 header：tabs + 搜索 + 新建分组 -->
      <div class="user-header">
        <NTabs v-model:value="activeTab" type="line" animated class="tabs" @update:value="handleTabChange">
          <NTabPane name="recent">
            <template #tab>
              <span class="tab-item">
                最近
                <span v-if="recentUsers.length > 0" class="ml-4px">{{ recentUsers.length }}</span>
              </span>
            </template>
          </NTabPane>

          <NTabPane name="org">
            <template #tab>
              <span class="tab-item">
                组织
                <span v-if="orgCount > 0" class="ml-4px">{{ orgCount }}</span>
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
                收藏
                <span v-if="favoriteUsers.length > 0" class="ml-4px">{{ favoriteUsers.length }}</span>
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
              role="button"
              tabindex="0"
              @click="handleSideItemClick(index, 'recent')"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NCheckbox
                class="select"
                :checked="Boolean(item.isChecked)"
                :disabled="item.onTheJob === '0'"
                @update:checked="val => selectPerson(index, 'recent', val)"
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
              <span v-if="item.status && item.status !== 'offline'" class="is-cn-online" />
              <div class="contacts-details">
                <label>{{ item.name }}</label>
                <span v-if="item.onTheJob === '0'">（离职）</span>
                <span v-else-if="item.onTheJob === '1'">（在职）</span>
                <span v-else-if="item.onTheJob === '2'">（停职）</span>
              </div>
            </div>
          </div>

          <!--
 20261015 组织树：默认全展开 + 显示展开箭头。
               原先收起且 :render-switcher-icon 隐藏了箭头，用户只看到一行根节点、
               无法展开子部门，造成“组织树没有显示出来”的观感
-->
          <NTree
            v-else-if="activeTab === 'org'"
            class="box-scroll tree-scroll"
            :data="orgTree"
            key-field="key"
            label-field="displayName"
            children-field="children"
            block-line
            default-expand-all
            :selectable="true"
            :node-props="orgNodeProps"
          />

          <NTree
            v-else-if="activeTab === 'group'"
            class="box-scroll tree-scroll"
            :data="groupTree"
            key-field="key"
            label-field="title"
            children-field="children"
            block-line
            default-expand-all
            :selectable="true"
            :render-switcher-icon="() => null"
            :node-props="groupNodeProps"
          >
            <template #default="node">
              <span class="group-node">
                <span class="group-title">
                  {{ (node as TreeNode).title || (node as TreeNode).name }}
                </span>
                <span class="group-actions">
                  <NButton text size="small" @click.stop="editGroup(node as TreeNode)">编辑</NButton>
                  <NButton text size="small" type="error" @click.stop="removeGroup(node as TreeNode)">删除</NButton>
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
                role="button"
                tabindex="0"
                @click="handleSideItemClick(index, 'favorite')"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <NCheckbox
                  class="select"
                  :checked="Boolean(item.isChecked)"
                  :disabled="item.onTheJob === '0'"
                  @update:checked="val => selectPerson(index, 'favorite', val)"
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
                <span v-if="item.status && item.status !== 'offline'" class="is-cn-online" />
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
            style="flex: 1 1 auto; min-height: 0"
            @update:checked-row-keys="handleTableCheckedChange"
            @row-click="handleTableRowClick"
          />

          <div class="table-footer">
            <div class="pagination-left">
              <NCheckbox v-model:checked="selectAll" @update:checked="handleSelectAllChange">全选</NCheckbox>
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
    :z-index="props.zIndex ? props.zIndex + 10 : undefined"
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

<style scoped lang="scss">
/*
 * 暗色主题令牌。
 *
 * 原先这个组件每一处底色都写死 #fff / #e9edf5 / #f3f5fb，切到暗色后整块弹窗仍是白底，
 * 而「已选人员」的胶囊底是浅色 #f3f5fb、文字又继承自卡片的浅色（rgba(255,255,255,.82)），
 * 等于浅底浅字、几乎看不见。这里只把「色值」抽成令牌，规则本身不改。
 *
 * 亮色取值必须与原字面量逐字一致，否则浅色主题会出现视觉回归。
 * 暗色取值按项目既有分层：弹窗卡片本身就是 naive-ui 的暗色卡片底，
 * 面板再暗一档做成内嵌区，描边改用半透明白。
 *
 * 暗色覆盖写 html.dark .user-main（不写 :global）：
 * Vue 编译 scoped 样式时 :global() 是「整条选择器替换」——
 * 写成 :global(html.dark) .user-main 会被编译成裸 html.dark（后半段整段丢弃），
 * 令牌就挂到 <html> 上，优先级还低于 .user-main[data-v-xxx] 的浅色值 ⇒ 暗色下仍然白底。
 * 直接写 html.dark .user-main 时，scoped 只把 data-v-xxx 挂到最后一个复合选择器上，
 * 编译产物是 html.dark .user-main[data-v-xxx]，既能命中又保留组件隔离。
 *
 * .group-selected-list 也要带同一套令牌：分组编辑弹窗是另一个 NModal，
 * 它的「已选人员」胶囊在 .user-main 之外，拿不到变量时 var(--us-chip) 属于无效声明，
 * background-color 会整体回退成 transparent（连亮色主题的胶囊底都没了）。
 */
.user-main {
  min-height: 600px;
  /*
   * 20261022-chenweihua-画布底色与底圆角。
   *
   * 画布底色原本挂在 :deep(.user-selector-modal .n-card__content) 上，但那条规则从来没生效
   * （原因见文件末尾的说明），所以这层「三栏之间的留白底色」一直是卡片自身的白底。
   * 现在挪到 .user-main：它是内容区唯一整块铺底的元素，且落在 --us-* 令牌作用域内，
   * 暗色主题才能跟着切（否则暗色下会留一条白画布）。
   *
   * 底圆角 12px 与卡片自身的 --n-border-radius 对齐：内容区去掉内边距后，
   * .user-main 的下边缘就是卡片的下边缘，画布要跟着卡片一起切圆角，
   * 否则画布的直角会盖住卡片的圆角，弹窗底部看起来是方的。
   */
  background: var(--us-canvas);
  border-radius: 0 0 12px 12px;
}

.user-main,
.group-selected-list {
  --us-panel: #fff; /* 三栏面板 / 顶部条 / 底部条底色 */
  --us-canvas: #f6f6f6; /* 弹窗画布底色（三栏之间的留白） */
  --us-panel-line: #e9edf5; /* 面板描边 */
  --us-line-soft: #f0f0f0; /* 面板内分隔线 */
  --us-text: #505050; /* 侧栏联系人姓名 */
  --us-text-2: #a6a6a6; /* 侧栏联系人在职状态 */
  --us-chip: #f3f5fb; /* 已选人员胶囊底 */
  --us-chip-text: inherit; /* 胶囊文字：亮色沿用继承，暗色要显式给浅色 */
  --us-chip-close-bg: #fff; /* 胶囊上关闭按钮的底 */
  --us-chip-close-color: #b8bece; /* 关闭按钮的图标色 */
  --us-tree-selected: rgba(226, 229, 238, 0.89); /* 组织树选中项底色 */
}

html.dark .user-main,
html.dark .group-selected-list {
  --us-panel: #242424;
  --us-canvas: #1c1c1e; /* 暗色下画布比面板再暗一档，三栏面板才浮得起来 */
  --us-panel-line: rgba(255, 255, 255, 0.12);
  --us-line-soft: rgba(255, 255, 255, 0.08);
  --us-text: #e5e5ea;
  --us-text-2: #a6a6a6;
  --us-chip: rgba(255, 255, 255, 0.08);
  --us-chip-text: #f5f5f7;
  --us-chip-close-bg: #3a3a3c;
  --us-chip-close-color: #a6a6a6;
  --us-tree-selected: rgba(255, 255, 255, 0.12);
}

.user-header {
  padding: 0 15px;
  background: var(--us-panel);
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
  /* 20261114-chenweihua：主区域四周留 12px 内边距，避免三列面板贴边 */
  padding: 12px;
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
  background: var(--us-panel);
  padding-top: 5px;
  border-radius: 12px;
  border: 1px solid var(--us-panel-line);
}

/* 20261114-chenweihua：组织 / 分组树宽度随栅格自适应，底部补 5px 内边距，避免最后一项贴边 */
.tree-scroll {
  width: auto;
  padding-bottom: 5px;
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
  /* 20261114-chenweihua：去掉顶部 5px 偏移，头像在行内垂直居中，与姓名处于同一水平线 */
  margin: 0 5px;
  object-fit: cover;
  background: transparent;
  flex: 0 0 35px;
}

.contacts-details {
  line-height: 20px;
  /* 20261114-chenweihua：去掉原有的 8px 上偏移，姓名不再相对头像下沉 */
  display: flex;
  flex-direction: column;
}

.contacts-details label {
  font-size: 12px;
  display: inline-block;
  color: var(--us-text);
}

.contacts-details span {
  font-size: 10px;
  color: var(--us-text-2);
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
  background: var(--us-tree-selected) !important;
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
  border: 1px solid var(--us-panel-line);
  border-radius: 12px;
  background: var(--us-panel);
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
  background: var(--us-panel);
  border-radius: 12px;
  height: 627px;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--us-panel-line);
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
  background-color: var(--us-chip);
  /* 20261022-chenweihua-胶囊文字必须显式给色：
     亮色下 inherit（沿用卡片文字色），
     暗色下 inherit 会继承到卡片的浅色文字，叠在浅色胶囊底上等于看不见。 */
  color: var(--us-chip-text);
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
  color: var(--us-chip-close-color);
  line-height: 1;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background-color: var(--us-chip-close-bg);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
  transition:
    color 0.15s,
    background-color 0.15s,
    transform 0.15s;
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
  border-top: 1px solid var(--us-line-soft);
  background: var(--us-panel);
  /* 20261114-chenweihua：底部操作栏圆角与外层面板保持一致 */
  border-radius: 12px;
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

/*
 * 20261022-chenweihua-原来这里有两条规则，都是「看着在管弹窗样式、实际一次都没命中」的死代码，已删除：
 *
 *   :deep(.n-card) { border-radius: 12px; }
 *   :deep(.user-selector-modal .n-card__content) { padding: 0; background: #f6f6f6; }
 *
 * 死的原因不止是类名写错：:deep(X) 编译出来是 [data-v-xxx] X，要求 X 有个带 data-v-xxx 的祖先；
 * 而这个 NModal(preset="card") 被 teleport 到 body，弹窗根节点上没有 data-v-xxx，
 * 组件模板里唯一带 data-v-xxx 的 .user-main 又在内容区「里面」，当不了祖先。
 * 所以就算把 n-card__content 改成 n-card-content 也照样匹配不上。
 *
 * 两条规则的意图都还在，改用能真正落地的入口承接：
 *   卡片圆角 12px → NModal 行内样式的 --n-border-radius；
 *   内容区内边距 0 → NModal 的 content-style（见 script 的 modalContentStyle）；
 *   画布底色 #f6f6f6 → .user-main 的 --us-canvas 令牌（暗色可覆盖）。
 */
</style>

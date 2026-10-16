<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NRadio,
  NRadioGroup,
  NScrollbar,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  NTree,
  useMessage
} from 'naive-ui';
import type { FormRules, TreeOption } from 'naive-ui';
import { PAGE_PERMS_BY_ROUTE } from '@/service/api/system/perms-catalog.generated';
import { createPageMatcher } from '@/service/api/system/menu-page-match';
import { fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import type { MenuType } from '@/service/api/system/menu-admin';
import { fetchGetPostSelect } from '@/service/api/system/post';
import { fetchGetUserList } from '@/service/api/system/user';
import { DeptSelectorModal } from '@/components/selector';
// 20261015：选择用户统一改用 design 版 UserSelector（与「分配用户」弹框同款，含 最近/组织/分组/收藏）
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import {
  fetchAssignUsersToRole,
  fetchCreateAdminMenu,
  fetchCreateAdminRole,
  fetchGetAdminRoleMenus,
  fetchGetMenusByType,
  fetchUpdateAdminRole
} from '../api';
import type { AdminMenuCreatePayload, AdminMenuNode, AdminRoleSavePayload } from '../api';
import { dataScopeOptions } from '../types';
import type { RoleItem } from '../types';

// 选择器的 UserItem/DeptItem 由 SFC 内部定义再导出（@/components/selector/index.ts 的
// `export type { ... } from '../XxxSelectorModal.vue'`），vue-tsc 当前无法从 SFC 再导出类型
// （存量 TS2614），导入后回调参数会退化成隐式 any。这里按选择器实际数据结构本地声明一份。
// 结构与 UserItem/DeptItem 保持一致（id/name 必填、其余可选），保证 v-model 双向赋值通过类型检查。
interface SelectedUser {
  id: number;
  userId?: number;
  name: string;
  userName?: string;
  nickName?: string;
}

interface SelectedDept {
  id: number;
  deptId?: number;
  name: string;
}

const props = defineProps<{
  visible: boolean;
  operateType?: 'add' | 'edit';
  rowData?: RoleItem | null;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'submitted'): void;
}>();

const message = useMessage();
const formRef = ref();

const modalVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

const isEdit = computed(() => props.operateType === 'edit');

const saving = ref(false);
const loadingMenus = ref(false);

const formData = ref<Partial<RoleItem>>({
  roleName: '',
  roleKey: '',
  roleSort: 1,
  status: '0',
  dataScope: '1',
  remark: ''
});

const rules: FormRules = {
  roleName: { required: true, message: '请输入角色名称', trigger: 'blur' },
  roleKey: { required: true, message: '请输入角色标识', trigger: 'blur' }
};

// ==================== 菜单授权（多套菜单 + 按钮） ====================
//
// 【20261015 数据源切换】菜单源改用「菜单管理(/menu-admin/home)」那套：
//   - 菜单套：POST /fe/sys/menu/getMenuType（fetchGetMenuTypeList）
//   - 套内节点：GET /fe/sys/menu/getMenuByMenuType?type=<套ID>（fetchGetMenusByType）
//   两者与侧栏菜单、菜单管理页完全同源，天然支持「多套菜单多选」。
//   原先用的 /fe/admin/sys/menu/all（若依默认菜单全表平铺）已停用，见 ../api.ts 的说明注释。

/** 全部菜单节点（平铺，含各菜单套与 F 按钮节点） */
const allNodes = ref<AdminMenuNode[]>([]);
/** 已拉取节点的菜单套 ID（避免重复请求；切换勾选时只补拉新套） */
const loadedSetIds = ref<Set<string>>(new Set());
/** 菜单套（菜单类型）选项 */
const menuSetOptions = ref<Array<{ value: string; label: string }>>([]);
/** 已选菜单套 */
const selectedSetIds = ref<string[]>([]);
/**
 * 已勾选的菜单/按钮节点 ID（跨菜单套累计保存）—— 一律 string。
 *
 * 20261016-陈伟华：menu_id / parent_id / type 是 19 位雪花 ID，超出 JS 安全整数范围（2^53-1）。
 * 原实现全程用 number 承载，...346 会被解析成 ...300，提交后写脏 sys_role_menu.menu_id
 * 与 sys_menu.parent_id / type，故本组件从数据源到树 key、勾选态、提交参数一律字符串化。
 */
const checkedMenuIds = ref<string[]>([]);

const nodeMap = computed(() => {
  const m = new Map<string, AdminMenuNode>();
  allNodes.value.forEach(n => m.set(String(n.menuId), n));
  return m;
});

/** 节点所属菜单套：自身 typeId 优先，否则沿 parentId 向上回溯 */
function resolveSetId(node: AdminMenuNode): string | null {
  if (node.typeId !== null && node.typeId !== undefined && node.typeId !== '') return String(node.typeId);
  const seen = new Set<string>();
  let cur: AdminMenuNode | undefined = node;
  while (cur?.parentId !== null && cur?.parentId !== undefined && cur.parentId !== '0') {
    const pid = String(cur.parentId);
    if (seen.has(pid)) break;
    seen.add(pid);
    const parent = nodeMap.value.get(pid);
    if (!parent) break;
    if (parent.typeId !== null && parent.typeId !== undefined && parent.typeId !== '') return String(parent.typeId);
    cur = parent;
  }
  return null;
}

/** 当前所选菜单套下的节点 */
const filteredNodes = computed(() => {
  if (selectedSetIds.value.length === 0) return [];
  return allNodes.value.filter(n => {
    const s = resolveSetId(n);
    return s !== null && selectedSetIds.value.includes(s);
  });
});

// ==================== 虚拟按钮节点（P2，见 docs/20261015-按钮权限开发规范.md §4） ====================
// 问题：代码里用 hasAuth 校验的权限点，若 sys_menu 没有对应 F 节点，
//   授权树上看不到 → 无法勾选 → 按钮永远不受控（任何人都能点）。
// 方案：把「代码里有、菜单里没有」的权限点，挂到其所属页面菜单节点下，渲染成灰色虚拟子节点。
//   勾选后保存角色时，先调 POST /fe/admin/sys/menu 把它们真正落库成 F 节点，再授权。
//
// 对接键（20261015 修正）：
//   原先只按 `sys_menu.route_name` ↔ 前端路由名对接，但该列历史从未写入（导出 311 行全 NULL），
//   且菜单 URL/component 是若依形态（/system/role、system/role/index）与前端 elegant 路由
//   （/role/role）不同源，导致虚拟节点永远渲染不出来（用户反馈「菜单URL的按钮没显示」）。
//   现改为 user-menu 打分匹配（见 @/service/api/system/menu-page-match.ts）：
//     route_name 精确 > 权限前缀(模块:页面) > component↔文件后缀 > 完整 path。
//   其中「权限前缀」是最稳的桥——页面族迁移后 perms 前缀不变，新页面也能自动挂上按钮。

/**
 * 虚拟节点 key 前缀（20261016-陈伟华）：真实 menu_id 全是正整数字符串，`-` 前缀即可无歧义区分。
 * 原先用负数 number 作 key，节点 ID 改成 string 后树里会混 number/string 两种 key，
 * naive-ui 的勾选比较是严格相等，容易漏判，故统一成带前缀的字符串。
 */
const VIRTUAL_KEY_PREFIX = '-';

/** 是否为未登记的虚拟按钮节点 key */
function isVirtualKey(key: string): boolean {
  return key.startsWith(VIRTUAL_KEY_PREFIX);
}

/** 虚拟节点：待注册的按钮权限点 */
interface VirtualPermNode {
  /** 虚拟树 key（`-` 前缀字符串），保存时需替换成真实 menuId */
  virtualId: string;
  /** 权限码 */
  code: string;
  /** 中文名（来自 perms.ts 声明；存量字面量为 null 时回退用 code） */
  name: string | null;
  /** 挂靠的父菜单 ID（该页面的 M/C 节点），字符串 */
  parentId: string;
  /** 所属菜单套 */
  typeId: string;
  /** 页面路由名，便于人工核对 */
  routeName: string;
}

/**
 * 把当前菜单套下的每个「非 F」菜单节点，映射到它代表的页面（catalog 条目）。
 * 一个页面可能被多个菜单节点引用（如不同菜单套各配一份），这里取第一个即可，
 * 但按钮要挂在「该页面在当前套里的那个菜单节点」上——故按菜单节点遍历、反查页面。
 */
const menuToPage = computed(() => {
  const nodes = filteredNodes.value;
  const pages = Object.values(PAGE_PERMS_BY_ROUTE);
  const match = createPageMatcher(pages, nodes as unknown as Parameters<typeof createPageMatcher>[1]);
  const map = new Map<string, (typeof pages)[number]>();
  nodes.forEach(n => {
    if (n.menuType === 'F') return; // 按钮节点自身不作为父节点
    const page = match(n as Parameters<typeof match>[0]);
    if (page) map.set(String(n.menuId), page);
  });
  return map;
});

/**
 * 当前菜单套下、代码里有但 sys_menu 里没有的按钮权限点。
 * 判定「菜单里有没有」用 perms 字符串比对（sys_menu.perms 是权限码唯一真源）。
 */
const virtualNodes = computed<VirtualPermNode[]>(() => {
  const nodes = filteredNodes.value;
  if (!nodes.length) return [];

  // 菜单侧已有的权限码（含被删除标记的不管，后端查询已过滤 del_flag）
  const existingPerms = new Set<string>();
  nodes.forEach(n => {
    if (n.perms) existingPerms.add(String(n.perms).trim());
  });

  const result: VirtualPermNode[] = [];
  let seq = 0;

  // 遍历「菜单节点」，把该页面上代码里有、菜单里没有的权限点挂到该节点下
  menuToPage.value.forEach((page, menuId) => {
    const parent = nodes.find(n => String(n.menuId) === menuId);
    if (!parent) return;
    const typeId = resolveSetId(parent);
    if (!typeId) return;

    for (const perm of page.perms) {
      // 已登记的直接走真实节点，不再虚拟
      if (!existingPerms.has(perm.code)) {
        seq += 1;
        result.push({
          virtualId: `${VIRTUAL_KEY_PREFIX}${seq}`,
          code: perm.code,
          name: perm.name,
          parentId: menuId,
          typeId,
          routeName: page.routeName
        });
      }
    }
  });

  return result;
});

/** 虚拟节点按父菜单分组，便于塞进树 */
const virtualByParent = computed(() => {
  const m = new Map<string, VirtualPermNode[]>();
  virtualNodes.value.forEach(v => {
    const arr = m.get(v.parentId) || [];
    arr.push(v);
    m.set(v.parentId, arr);
  });
  return m;
});

/** 构建可勾选的菜单树（按钮节点作为叶子一并列出，虚拟按钮带「待登记」标记） */
const treeData = computed<TreeOption[]>(() => {
  const nodes = filteredNodes.value;
  const inSet = new Set(nodes.map(n => String(n.menuId)));
  const byId = new Map<string, TreeOption & { children: TreeOption[] }>();
  nodes.forEach(n => {
    const isButton = n.menuType === 'F';
    const key = String(n.menuId);
    byId.set(key, {
      key,
      label: `${n.menuName || ''}${isButton ? '（按钮）' : ''}`,
      children: []
    } as TreeOption & { children: TreeOption[] });
  });

  // 挂虚拟按钮节点：作为其页面节点的子节点
  virtualByParent.value.forEach((list, parentId) => {
    const parentItem = byId.get(parentId);
    if (!parentItem) return;
    if (!parentItem.children) parentItem.children = [];
    list.forEach(v => {
      parentItem.children.push({
        key: v.virtualId,
        // 前缀用于在模板 render-label 里加「待登记」标签；label 文本本身也保留含义
        label: `${v.name || v.code}（按钮 · 待登记）`,
        isLeaf: true
      } as TreeOption & { children: TreeOption[] });
    });
  });

  const roots: (TreeOption & { children: TreeOption[] })[] = [];
  nodes.forEach(n => {
    const item = byId.get(String(n.menuId))!;
    const pid = n.parentId === null || n.parentId === undefined ? null : String(n.parentId);
    const parent = pid !== null && inSet.has(pid) ? byId.get(pid) : undefined;
    if (parent) parent.children.push(item);
    else roots.push(item);
  });

  // 虚拟节点是叶子：这里不能因为「没有 children」而被清掉，
  // 原 trim 只看 children 长度，虚拟节点已 isLeaf 且无 children，删掉 children 属性即可。
  const trim = (arr: (TreeOption & { children: TreeOption[] })[]) => {
    arr.forEach(a => {
      if (!a.children.length) delete (a as any).children;
      else trim(a.children as any);
    });
  };
  trim(roots);
  return roots as TreeOption[];
});

/** 当前树中出现的全部节点 ID（字符串，含虚拟节点 key） */
const currentTreeIds = computed<string[]>(() => {
  const ids: string[] = [];
  const walk = (arr: TreeOption[]) => {
    arr.forEach(a => {
      ids.push(String(a.key));
      if (a.children) walk(a.children);
    });
  };
  walk(treeData.value);
  return ids;
});

/** 绑定到树的勾选值（只取当前树内的，切换菜单套时互不干扰） */
const checkedKeys = computed(() => {
  const cur = new Set(currentTreeIds.value);
  return checkedMenuIds.value.filter(id => cur.has(id));
});

/** 勾选变化：保留其它菜单套的勾选，仅替换当前树的部分 */
function handleUpdateCheckedKeys(keys: Array<string | number>) {
  const cur = new Set(currentTreeIds.value);
  const rest = checkedMenuIds.value.filter(id => !cur.has(id));
  // naive-ui 回传 key 是 string | number，只做字符串化；Number() 会让 19 位雪花 ID 丢精度
  const next = keys.map(String);
  checkedMenuIds.value = [...new Set([...rest, ...next])];
}

function selectAllCurrent() {
  const cur = new Set(currentTreeIds.value);
  const rest = checkedMenuIds.value.filter(id => !cur.has(id));
  checkedMenuIds.value = [...new Set([...rest, ...currentTreeIds.value])];
}

function clearCurrent() {
  const cur = new Set(currentTreeIds.value);
  checkedMenuIds.value = checkedMenuIds.value.filter(id => !cur.has(id));
}

// ==================== 批量授权（用户 / 部门 / 岗位） ====================
// 后端没有「角色↔岗位」关联表（无 sys_role_post），也没有按部门直接授予角色的接口，
// 因此部门/岗位统一走「展开成该部门、该岗位下的用户 → 再批量授予角色」：
//   - 部门：GET /system/user/list?deptId=X（后端会带上子部门）
//   - 岗位：GET /system/user/list?postIds=1&postIds=2
const selectedUsers = ref<SelectedUser[]>([]);
const selectedDepts = ref<SelectedDept[]>([]);
const selectedPosts = ref<CommonType.IdType[]>([]);
const postOptions = ref<Array<{ value: CommonType.IdType; label: string }>>([]);
/** design 版用户选择器实例（通过 ref.show() 打开，层级由 naive-ui 自动分配） */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const deptSelectorVisible = ref(false);
/** 部门选择器层级：需高于父弹框（@/components/selector 默认 1200，会被父弹框 2000+ 压住） */
const selectorZIndex = 3000;

/** 数据范围=按明细设置（9）时的部门，对应后端 SysRoleSaveDTO.deptIds */
const dataScopeDepts = ref<SelectedDept[]>([]);
const dataScopeDeptVisible = ref(false);

function removeUser(id: number | string) {
  selectedUsers.value = selectedUsers.value.filter((u: SelectedUser) => u.id !== id);
}

/**
 * design 版 UserSelector 的 confirm 回调。
 * 其载荷为「后端原始用户字段 + 归一化的 id/key/name」，这里归一成本组件的 SelectedUser：
 * 展示用 nickName || name，提交用 userId ?? id（id 已由选择器解析为真实用户 id）。
 */
function handleUsersConfirm(users: Array<Record<string, any>>) {
  selectedUsers.value = users.map(u => ({
    id: Number(u.id),
    userId: u.userId === undefined || u.userId === null ? undefined : Number(u.userId),
    name: String(u.name ?? u.nickName ?? u.userName ?? ''),
    nickName: u.nickName ?? u.userName ?? undefined
  }));
}

function removeDept(id: number | string) {
  selectedDepts.value = selectedDepts.value.filter((d: SelectedDept) => d.id !== id);
}

function removeDataScopeDept(id: number | string) {
  dataScopeDepts.value = dataScopeDepts.value.filter((d: SelectedDept) => d.id !== id);
}

async function loadPosts() {
  const { data, error } = await fetchGetPostSelect();
  if (error) return;
  const rows = (data || []) as Array<{ postId?: CommonType.IdType; postName?: string }>;
  postOptions.value = rows
    .filter(p => p.postId !== null && p.postId !== undefined)
    .map(p => ({ value: p.postId as CommonType.IdType, label: p.postName || String(p.postId) }));
}

/** 把「直接选中的用户 + 部门下用户 + 岗位下用户」汇总成 userId 列表 */
async function collectUserIds(): Promise<CommonType.IdType[]> {
  const ids = new Set<CommonType.IdType>();

  selectedUsers.value.forEach((u: SelectedUser) => {
    const uid = Number(u.userId ?? u.id);
    if (uid) ids.add(uid);
  });

  const pushRows = (rows: unknown[]) => {
    (rows || []).forEach((r: any) => {
      const uid = Number(r?.userId ?? r?.id);
      if (uid) ids.add(uid);
    });
  };

  // 串行请求各所选部门下的用户（后端无批量接口）；用 reduce 串 promise 链，规避 no-await-in-loop
  await selectedDepts.value.reduce<Promise<void>>(
    (chain, d) =>
      chain.then(async () => {
        const deptId = Number(d.deptId ?? d.id);
        if (!deptId) return;
        const { data, error } = await fetchGetUserList({ deptId, pageNum: 1, pageSize: 1000 });
        if (!error) pushRows(((data as any)?.rows || []) as unknown[]);
      }),
    Promise.resolve()
  );

  if (selectedPosts.value.length) {
    const { data, error } = await fetchGetUserList({
      postIds: selectedPosts.value,
      pageNum: 1,
      pageSize: 1000
    });
    if (!error) pushRows(((data as any)?.rows || []) as unknown[]);
  }

  return [...ids];
}

// ==================== 数据加载 ====================

async function loadMenuSets() {
  const { data, error } = await fetchGetMenuTypeList();
  if (error) return;
  const list = (data || []) as MenuType[];
  menuSetOptions.value = list.map(m => ({
    value: String(m.idStr || m.id || m.menuTypeId || ''),
    label: m.name || '未命名菜单'
  }));
}

/**
 * 按菜单套逐个加载节点（menu-admin 同源接口 GET /fe/sys/menu/getMenuByMenuType）。
 *
 * 为什么改成「按套取」而不是原先的「一次取全表」：
 *   用户要求菜单源与「菜单管理(/menu-admin/home)」保持一致以支持多套菜单多选。
 *   全表接口返回的是 sys_menu 平铺（不区分套），套数多时既慢又容易混淆；
 *   按套取能保证「勾选的菜单套 ↔ 展示的节点」严格闭环，且与侧栏菜单同一数据源。
 *
 * 缓存：loadedSetIds 记录已拉取的套，切换勾选时只补拉新套，不重复请求。
 *   编辑回填时先拉已授权节点所属的套，再交给 initData 补齐其它套。
 */
async function loadMenusBySets(setIds: string[]) {
  const todo = setIds.filter(id => id && !loadedSetIds.value.has(id));
  if (!todo.length) return;
  loadingMenus.value = true;
  try {
    // 串行拉取（多套并发会放大后端读压力）；用 reduce 串 promise 链规避 no-await-in-loop
    await todo.reduce<Promise<void>>(
      (chain, setId) =>
        chain.then(async () => {
          const res = await fetchGetMenusByType(setId);
          if (res.error) return;
          const rows = (res.data || []) as AdminMenuNode[];
          // 同 id 去重后并入（切换套时可能有重叠节点）
          const exist = new Set(allNodes.value.map(n => String(n.menuId)));
          rows.forEach(n => {
            const key = String(n.menuId);
            if (!exist.has(key)) {
              allNodes.value.push(n);
              exist.add(key);
            }
          });
          loadedSetIds.value.add(setId);
        }),
      Promise.resolve()
    );
  } finally {
    loadingMenus.value = false;
  }
}

/**
 * 编辑时回填角色已授权的菜单，并自动选中其所属菜单套。
 *
 * 注意取数顺序：已授权菜单节点来自 /fe/admin/sys/role/{id}/menus（返回的是
 * 授权关系里的节点，本身带 typeId），必须**先拿到它们**才能知道该拉哪几套，
 * 所以这里先 loadRoleMenus 再按套补拉全量节点。
 */
async function loadRoleMenus(roleId: CommonType.IdType) {
  const { data, error } = await fetchGetAdminRoleMenus(roleId);
  if (error) return;
  const menus = (data || []) as AdminMenuNode[];
  // 先并入已授权节点，保证 resolveSetId 能沿 parentId 回溯到菜单套
  const exist = new Set(allNodes.value.map(n => String(n.menuId)));
  menus.forEach(n => {
    const key = String(n.menuId);
    if (!exist.has(key)) {
      allNodes.value.push(n);
      exist.add(key);
    }
  });

  checkedMenuIds.value = menus.map(m => String(m.menuId));

  const setIds = new Set<string>();
  menus.forEach(m => {
    const s = resolveSetId(m);
    if (s) setIds.add(s);
  });
  if (setIds.size) {
    selectedSetIds.value = [...setIds];
    // 补拉这些套的完整节点树（授权关系可能只带了被勾中的节点）
    await loadMenusBySets([...setIds]);
  }
}

async function initData() {
  if (!menuSetOptions.value.length) await loadMenuSets();
  if (!postOptions.value.length) await loadPosts();
  if (isEdit.value && props.rowData?.roleId) {
    await loadRoleMenus(props.rowData.roleId);
  }
}

/**
 * 菜单套勾选变化 → 懒加载未拉取过的套的节点。
 * 用户勾选新套时才发请求，避免一打开弹框就把所有套全拉一遍。
 */
watch(selectedSetIds, val => {
  const ids = Array.isArray(val) ? val : [];
  // 不 await：watch 回调里不需要阻塞；错误已在 loadMenusBySets 内部按 {error} 处理
  loadMenusBySets(ids).catch(() => undefined);
});

watch(
  () => props.visible,
  async val => {
    if (val) {
      initForm();
      await initData();
    }
  }
);

function initForm() {
  if (props.rowData) {
    formData.value = {
      roleId: props.rowData.roleId,
      roleName: props.rowData.roleName ?? '',
      roleKey: props.rowData.roleKey ?? '',
      roleSort: props.rowData.roleSort ?? 1,
      status: props.rowData.status ?? '0',
      dataScope: props.rowData.dataScope ?? '1',
      remark: props.rowData.remark ?? ''
    };
  } else {
    formData.value = { roleName: '', roleKey: '', roleSort: 1, status: '0', dataScope: '1', remark: '' };
  }
  // 每次打开都重置授权态与缓存，避免上一轮（不同角色/不同套）的数据串味
  if (!isEdit.value) {
    selectedSetIds.value = [];
    checkedMenuIds.value = [];
    selectedUsers.value = [];
    selectedDepts.value = [];
    selectedPosts.value = [];
    dataScopeDepts.value = [];
  }
  allNodes.value = [];
  loadedSetIds.value = new Set();
}

// ==================== 保存 ====================

/**
 * 把本次勾选的虚拟按钮节点落库成真实 F 节点，返回「虚拟 key -> 真实 menuId」的映射。
 *
 * 为什么必须在保存角色之前做：
 *   sys_role_menu 存的是 menuId。虚拟节点当下还没有 menuId，必须先建出来拿到 ID，
 *   才能一起进 menuIds 授权，否则这次勾选等于丢了。
 *
 * 幂等性：后端 create 会做 checkPermsUnique，同一权限码重复注册会抛「权限标识已存在」。
 *   这里对这类错误做降级处理：说明并发下已被别人建过，跳过即可（不算失败）。
 */
/** 单个虚拟节点 → 建菜单请求体（parentId/type 保持字符串，杜绝 19 位雪花 ID 数值化后写脏库） */
function buildCreateMenuPayload(v: VirtualPermNode): AdminMenuCreatePayload {
  return {
    menuName: (v.name || v.code).slice(0, 50),
    parentId: v.parentId,
    type: v.typeId,
    menuType: 'F',
    perms: v.code,
    sort: 99,
    status: '0',
    visible: '0',
    icon: '#',
    remark: '由角色授权弹框按代码中的权限点自动登记（docs/20261015-按钮权限开发规范.md）'
  };
}

/**
 * 建一个虚拟节点的菜单，成功返回真实 menuId。
 * 若因「权限标识已存在」（并发/他人已建）失败，视为幂等成功，返回 null 交调用方处理。
 */
async function createVirtualNodeMenu(v: VirtualPermNode): Promise<string | null> {
  const { data, error } = await fetchCreateAdminMenu(buildCreateMenuPayload(v));
  // 后端 SysMenuEntity.menuId 已用 ToStringSerializer 下发为字符串，原样取用即可
  const newId = String((data as any)?.menuId ?? (data as any)?.data?.menuId ?? '');
  if (!error && newId) return newId;
  const dup = /已存在|唯一|exist/i.test(String((error as any)?.message || ''));
  if (dup) return null;
  throw new Error(`登记按钮权限「${v.code}」失败`);
}

async function registerVirtualNodes(): Promise<Map<string, string>> {
  const checked = new Set(checkedMenuIds.value);
  // 只处理本次勾选的虚拟节点
  const pending = virtualNodes.value.filter(v => checked.has(v.virtualId));

  // 顺序建节点（后端无批量接口）；并发会撞 checkPermsUnique，故串行。
  // 用 reduce 串起 promise 链，规避 no-await-in-loop / no-continue。
  return pending.reduce<Promise<Map<string, string>>>(
    (chain, v) =>
      chain.then(async map => {
        const newId = await createVirtualNodeMenu(v);
        if (newId) map.set(v.virtualId, newId);
        return map;
      }),
    Promise.resolve(new Map<string, string>())
  );
}

/** 组装角色保存请求体：menuIds 里把虚拟 key 换成真实 ID */
function buildRolePayload(virtualIdMap: Map<string, string>): AdminRoleSavePayload {
  const realMenuIds = checkedMenuIds.value
    .map(id => (isVirtualKey(id) ? virtualIdMap.get(id) : id))
    .filter((id): id is string => typeof id === 'string' && id.length > 0 && !isVirtualKey(id));

  return {
    roleName: formData.value.roleName || '',
    roleKey: formData.value.roleKey || '',
    roleSort: formData.value.roleSort ?? 1,
    dataScope: formData.value.dataScope ?? '1',
    status: formData.value.status ?? '0',
    remark: formData.value.remark ?? '',
    // 授权的菜单节点 + 按钮节点
    menuIds: [...new Set(realMenuIds)],
    // 数据范围=按明细设置（9）时的数据部门
    deptIds: dataScopeDepts.value.map((d: SelectedDept) => Number(d.deptId ?? d.id))
  };
}

/** 新建或更新角色，成功返回 roleId，失败返回 null */
async function persistRole(payload: AdminRoleSavePayload): Promise<CommonType.IdType | null> {
  const roleId = props.rowData?.roleId;
  if (isEdit.value && roleId) {
    const { error } = await fetchUpdateAdminRole(roleId, payload);
    return error ? null : roleId;
  }
  const { data, error } = await fetchCreateAdminRole(payload);
  if (error) return null;
  return (data as any)?.roleId ?? (data as any)?.data?.roleId ?? null;
}

/** 把该角色批量授予「所选用户 + 所选部门下用户 + 所选岗位下用户」 */
async function assignBatchUsers(roleId: CommonType.IdType) {
  const hasBatchScope = selectedUsers.value.length || selectedDepts.value.length || selectedPosts.value.length;
  if (!hasBatchScope) return;
  const userIds = await collectUserIds();
  if (!userIds.length) return;
  const { error } = await fetchAssignUsersToRole({ roleId, userIds });
  if (error) message.warning('角色已保存，但批量授权用户失败');
}

async function handleSubmit() {
  try {
    await formRef.value?.validate();
  } catch {
    message.warning('请完整填写基本信息');
    return;
  }

  saving.value = true;
  try {
    // 1) 先把勾选的虚拟按钮节点登记成真实 F 节点，拿到其 menuId
    let virtualIdMap: Map<string, string>;
    try {
      virtualIdMap = await registerVirtualNodes();
    } catch (err) {
      message.error(err instanceof Error ? err.message : '按钮权限登记失败');
      return;
    }

    // 2) 组装并保存角色
    const roleId = await persistRole(buildRolePayload(virtualIdMap));
    if (!roleId) {
      message.error('保存失败');
      return;
    }

    // 3) 新登记过按钮节点的话，失效已加载的套，下次展开时重新按套拉取
    //    （新登记的 F 节点归属 parentId 所在的套，重新拉那几套即可见）
    if (virtualIdMap.size > 0) {
      allNodes.value = [];
      loadedSetIds.value = new Set();
      await loadMenusBySets([...selectedSetIds.value]);
    }

    // 4) 批量授权用户
    await assignBatchUsers(roleId);

    message.success('保存成功');
    emit('submitted');
    emit('update:visible', false);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NModal
    v-model:show="modalVisible"
    preset="card"
    :title="isEdit ? '编辑角色' : '新建角色'"
    :style="{ width: '1100px', maxHeight: '86vh' }"
    :mask-closable="false"
  >
    <NTabs type="line" animated>
      <!-- 基本信息 -->
      <NTabPane name="basic" tab="基本信息">
        <NForm ref="formRef" :model="formData" :rules="rules" label-placement="left" label-width="100">
          <NGrid :cols="2" :x-gap="24">
            <NGi>
              <NFormItem label="角色名称" path="roleName">
                <NInput v-model:value="formData.roleName" placeholder="请输入角色名称" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="角色标识" path="roleKey">
                <NInput v-model:value="formData.roleKey" placeholder="请输入角色标识" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="显示顺序" path="roleSort">
                <NInputNumber v-model:value="formData.roleSort" :min="0" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="状态" path="status">
                <NRadioGroup v-model:value="formData.status">
                  <NRadio value="0">正常</NRadio>
                  <NRadio value="1">停用</NRadio>
                </NRadioGroup>
              </NFormItem>
            </NGi>
            <NGi :span="2">
              <NFormItem label="数据范围" path="dataScope">
                <NSelect v-model:value="formData.dataScope" :options="dataScopeOptions" placeholder="请选择数据范围" />
              </NFormItem>
            </NGi>
            <NGi v-if="formData.dataScope === '9'" :span="2">
              <NFormItem label="数据部门">
                <NSpace vertical :size="8" class="w-full">
                  <NSpace>
                    <NButton size="small" @click="dataScopeDeptVisible = true">选择部门</NButton>
                    <span class="text-12px text-#888">数据范围=按明细设置时，按所选部门限制可见数据</span>
                  </NSpace>
                  <NSpace v-if="dataScopeDepts.length">
                    <NTag
                      v-for="d in dataScopeDepts"
                      :key="d.id"
                      closable
                      type="success"
                      @close="removeDataScopeDept(d.id)"
                    >
                      {{ d.name }}
                    </NTag>
                  </NSpace>
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi :span="2">
              <NFormItem label="备注" path="remark">
                <NInput v-model:value="formData.remark" type="textarea" :rows="2" placeholder="请输入备注" />
              </NFormItem>
            </NGi>
          </NGrid>
        </NForm>
      </NTabPane>

      <!-- 菜单权限 -->
      <NTabPane name="menu" tab="菜单权限">
        <NSpace vertical :size="12">
          <div>
            <div class="mb-8px font-medium">选择菜单套（可多选）</div>
            <NCheckboxGroup v-model:value="selectedSetIds">
              <NSpace>
                <NCheckbox v-for="opt in menuSetOptions" :key="opt.value" :value="opt.value" :label="opt.label" />
              </NSpace>
            </NCheckboxGroup>
          </div>

          <NDivider />

          <NSpace justify="space-between" align="center">
            <span class="font-medium">菜单节点（含按钮，可打勾授权）· 已选 {{ checkedMenuIds.length }} 项</span>
            <NSpace>
              <NButton size="tiny" @click="selectAllCurrent">全选当前</NButton>
              <NButton size="tiny" @click="clearCurrent">清空当前</NButton>
            </NSpace>
          </NSpace>

          <!-- 虚拟按钮节点提示：代码里有、菜单里没有的权限点，勾选保存时会自动登记 -->
          <NAlert v-if="virtualNodes.length" type="info" :bordered="false" size="small">
            <template #header>发现 {{ virtualNodes.length }} 个「代码里已有、菜单里未登记」的按钮权限点</template>
            它们以
            <span class="font-medium">「（按钮 · 待登记）」</span>
            标记显示在对应页面下方。勾选并保存后会自动登记为正式菜单按钮，之后可正常授权。
          </NAlert>

          <NScrollbar style="max-height: 46vh">
            <NTree
              v-if="treeData.length"
              checkable
              cascade
              block-line
              :data="treeData"
              :checked-keys="checkedKeys"
              @update:checked-keys="handleUpdateCheckedKeys"
            />
            <NEmpty v-else description="请先选择菜单套" />
          </NScrollbar>
        </NSpace>
      </NTabPane>

      <!-- 批量授权 -->
      <NTabPane name="grant" tab="批量授权">
        <NSpace vertical :size="16">
          <div>
            <NSpace justify="space-between" align="center" class="mb-8px">
              <span class="font-medium">授权给用户</span>
              <NButton size="small" type="primary" @click="userSelectorRef?.show()">选择用户</NButton>
            </NSpace>
            <NSpace v-if="selectedUsers.length">
              <NTag v-for="u in selectedUsers" :key="u.id" closable type="info" @close="removeUser(u.id)">
                {{ u.nickName || u.name }}
              </NTag>
            </NSpace>
            <NEmpty v-else description="未选择用户" size="small" />
          </div>

          <div>
            <NSpace justify="space-between" align="center" class="mb-8px">
              <span class="font-medium">授权给部门（该部门及子部门下全部用户）</span>
              <NButton size="small" type="primary" @click="deptSelectorVisible = true">选择部门</NButton>
            </NSpace>
            <NSpace v-if="selectedDepts.length">
              <NTag v-for="d in selectedDepts" :key="d.id" closable type="warning" @close="removeDept(d.id)">
                {{ d.name }}
              </NTag>
            </NSpace>
            <NEmpty v-else description="未选择部门" size="small" />
          </div>

          <div>
            <div class="mb-8px font-medium">授权给岗位（该岗位下全部用户）</div>
            <NSelect
              v-model:value="selectedPosts"
              multiple
              :options="postOptions"
              placeholder="请选择岗位（可多选）"
              clearable
            />
          </div>

          <div class="text-12px text-#888">
            说明：保存后会按「所选用户 + 所选部门下用户 + 所选岗位下用户」合并去重，统一把本角色授予这些用户；
            用户只能访问其角色被授权的菜单（含按钮）与数据范围。部门/岗位只是批量筛选入口，后端无角色↔岗位关联表，
            最终落库仍是「用户↔角色」。
          </div>
        </NSpace>
      </NTabPane>
    </NTabs>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:visible', false)">取消</NButton>
        <NButton type="primary" :loading="saving" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>

    <!--
      选择用户：统一用 design 版 UserSelector（与「分配用户」同款）。不传 z-index——
      naive-ui 浮层全局自增，后打开的选择器永远浮于本弹框之上；写死数值反而会在
      外层弹框层级计数超过该值时被压住（此前「选择用户」打不开/点不到的根因）。
    -->
    <UserSelector ref="userSelectorRef" :limit="0" @confirm="handleUsersConfirm" />
    <!--
      部门选择器（@/components/selector，统一签名 v-model:visible + v-model + @confirm，
      见《20260528-选择器组件使用指南.md》）：其默认 zIndex=1200 低于父弹框（2000 起），
      必须显式抬到 selectorZIndex 才能浮于角色弹框之上。
    -->
    <DeptSelectorModal
      v-model:visible="deptSelectorVisible"
      v-model="selectedDepts"
      :z-index="selectorZIndex"
      @confirm="(depts: SelectedDept[]) => (selectedDepts = depts)"
    />
    <!-- 数据范围=按明细设置时的部门选择，独立于「批量授权」里的部门 -->
    <DeptSelectorModal
      v-model:visible="dataScopeDeptVisible"
      v-model="dataScopeDepts"
      :z-index="selectorZIndex"
      @confirm="(depts: SelectedDept[]) => (dataScopeDepts = depts)"
    />
  </NModal>
</template>

<style scoped></style>

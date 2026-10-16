<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NDivider,
  NEmpty,
  NModal,
  NScrollbar,
  NSpace,
  NTree,
  useMessage
} from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import { PAGE_PERMS_BY_ROUTE } from '@/service/api/system/perms-catalog.generated';
import { createPageMatcher } from '@/service/api/system/menu-page-match';
import { fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import type { MenuType } from '@/service/api/system/menu-admin';
import { fetchAuthorizeAdminRole, fetchCreateAdminMenu, fetchGetAdminRoleMenus, fetchGetMenusByType } from '../api';
import type { AdminMenuCreatePayload, AdminMenuNode } from '../api';

// ==================== 菜单权限抽屉（20261015 数据源切换为 menu-admin） ====================
//
// 【为什么改造】本抽屉原先读 RuoYi 的 /system/menu/roleMenuTreeselect：
//   1) 返回体不带 `typeId`（菜单套），无法按「菜单套」分组、也无法多套菜单多选；
//   2) 与「菜单管理(/menu-admin/home)」不是同一取数路径，侧栏配置的菜单在这里看不到。
//   用户要求菜单源统一为菜单管理那套，故改为：
//   - 菜单套：POST /fe/sys/menu/getMenuType（fetchGetMenuTypeList）
//   - 套内节点：GET /fe/sys/menu/getMenuByMenuType?type=<套ID>（fetchGetMenusByType）
//   两者与 AddRoleModal（新建/编辑角色）完全同源，保证两个入口看到的菜单一致。
//
// 【若依默认菜单相关代码】已停用，见下方 loadRoleMenus 的注释块与 ../api.ts 的说明。

const props = defineProps<{
  visible: boolean;
  rowData?: { roleId?: CommonType.IdType; roleName?: string } | null;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'submitted'): void;
}>();

defineOptions({ name: 'RoleMenuDrawer' });

const message = useMessage();

const modalVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

const roleId = ref<CommonType.IdType | null>(null);
const saving = ref(false);

/** 全部菜单节点（平铺，只含已勾选的菜单套） */
const allNodes = ref<AdminMenuNode[]>([]);
/** 已拉取节点的菜单套（避免重复请求） */
const loadedSetIds = ref<Set<string>>(new Set());
/** 菜单套选项 */
const menuSetOptions = ref<Array<{ value: string; label: string }>>([]);
/** 已选菜单套 */
const selectedSetIds = ref<string[]>([]);
/**
 * 已勾选的菜单/按钮节点 ID（跨套累计）—— 一律 string。
 *
 * 20261016-陈伟华：menu_id / parent_id / type 是 19 位雪花 ID，超出 JS 安全整数范围。
 * 原先这里用 number，树 key 一路 Number() 转换会把 ...346 变成 ...300，
 * 保存时再作为 menuIds 提交，直接写脏 sys_role_menu.menu_id。
 * 所以本组件从数据源到树 key、勾选态、提交参数全程保持字符串，不做任何数值化。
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

// ==================== 虚拟按钮节点（P2，同 AddRoleModal） ====================
// 代码里用 hasAuth 校验、但 sys_menu 无对应 F 节点的权限点，挂到其页面菜单节点下
// 渲染成「（按钮 · 待登记）」子节点；勾选保存时先落库成 F 节点再授权。
// 匹配策略见 @/service/api/system/menu-page-match.ts（打分制，不依赖 route_name）。

/**
 * 虚拟节点 key 前缀：真实 menu_id 全是正整数字符串，用 `-` 前缀即可无歧义区分。
 *
 * 20261016-陈伟华：原先用负数数字（VIRTUAL_ID_BASE - seq）当 key，节点 ID 改成 string 后
 * 树里会混着 number 和 string 两种 key 类型，naive-ui 的比较是严格相等，容易漏判；
 * 统一成字符串 key，判定「是否虚拟节点」= isVirtualKey()。
 */
const VIRTUAL_KEY_PREFIX = '-';

/** 是否为未登记的虚拟按钮节点 key */
function isVirtualKey(key: string): boolean {
  return key.startsWith(VIRTUAL_KEY_PREFIX);
}

interface VirtualPermNode {
  virtualId: string;
  code: string;
  name: string | null;
  parentId: string;
  typeId: string;
}

/** 菜单节点 → 其代表的页面（反查 catalog） */
const menuToPage = computed(() => {
  const nodes = filteredNodes.value;
  const pages = Object.values(PAGE_PERMS_BY_ROUTE);
  const match = createPageMatcher(pages, nodes as unknown as Parameters<typeof createPageMatcher>[1]);
  const map = new Map<string, (typeof pages)[number]>();
  nodes.forEach(n => {
    if (n.menuType === 'F') return;
    const page = match(n as Parameters<typeof match>[0]);
    if (page) map.set(String(n.menuId), page);
  });
  return map;
});

const virtualNodes = computed<VirtualPermNode[]>(() => {
  const nodes = filteredNodes.value;
  if (!nodes.length) return [];
  const existingPerms = new Set<string>();
  nodes.forEach(n => {
    if (n.perms) existingPerms.add(String(n.perms).trim());
  });

  const result: VirtualPermNode[] = [];
  let seq = 0;
  menuToPage.value.forEach((page, menuId) => {
    const parent = nodes.find(n => String(n.menuId) === menuId);
    if (!parent) return;
    const typeId = resolveSetId(parent);
    if (!typeId) return;
    for (const perm of page.perms) {
      if (!existingPerms.has(perm.code)) {
        seq += 1;
        result.push({
          virtualId: `${VIRTUAL_KEY_PREFIX}${seq}`,
          code: perm.code,
          name: perm.name,
          parentId: menuId,
          typeId
        });
      }
    }
  });
  return result;
});

const virtualByParent = computed(() => {
  const m = new Map<string, VirtualPermNode[]>();
  virtualNodes.value.forEach(v => {
    const arr = m.get(v.parentId) || [];
    arr.push(v);
    m.set(v.parentId, arr);
  });
  return m;
});

/** 构建可勾选菜单树（按钮节点 + 虚拟按钮一并列出）；树 key 全程 string */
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

  virtualByParent.value.forEach((list, parentId) => {
    const parentItem = byId.get(parentId);
    if (!parentItem) return;
    list.forEach(v => {
      parentItem.children.push({
        key: v.virtualId,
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

  const trim = (arr: (TreeOption & { children: TreeOption[] })[]) => {
    arr.forEach(a => {
      if (!a.children.length) delete (a as any).children;
      else trim(a.children as any);
    });
  };
  trim(roots);
  return roots as TreeOption[];
});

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

const checkedKeys = computed(() => {
  const cur = new Set(currentTreeIds.value);
  return checkedMenuIds.value.filter(id => cur.has(id));
});

function handleUpdateCheckedKeys(keys: Array<string | number>) {
  const cur = new Set(currentTreeIds.value);
  const rest = checkedMenuIds.value.filter(id => !cur.has(id));
  // naive-ui 回传的 key 类型是 string | number，这里只做字符串化（绝不 Number()，大 ID 会丢精度）
  checkedMenuIds.value = [...new Set([...rest, ...keys.map(String)])];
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

/** 按菜单套逐个加载节点（只拉未加载过的套） */
async function loadMenusBySets(setIds: string[]) {
  const todo = setIds.filter(id => id && !loadedSetIds.value.has(id));
  if (!todo.length) return;
  await todo.reduce<Promise<void>>(
    (chain, setId) =>
      chain.then(async () => {
        const res = await fetchGetMenusByType(setId);
        if (res.error) return;
        const rows = (res.data || []) as AdminMenuNode[];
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
}

/**
 * 回填角色已授权菜单，并自动选中其所属菜单套。
 *
 * 【20261015 若依默认菜单代码已停用】
 * 原实现：
 *   const { data } = await fetchGetRoleMenuTreeSelect(roleId);   // GET /system/menu/roleMenuTreeselect/{roleId}
 *   checkedKeys.value = data?.checkedKeys;
 * 停用原因：该接口（RuoYi 默认菜单树）返回体不含 typeId，无法按菜单套分组，也就无法多套菜单多选；
 *   且其菜单集与「菜单管理(/menu-admin/home)」不是同一取数路径。改用 admin 侧
 *   /fe/admin/sys/role/{roleId}/menus（返回带 typeId 的授权节点）+ 按套补拉节点树。
 * 保留原文以便回滚（如需恢复，删掉下面注释并还原 checkedKeys 赋值即可）。
 */
async function loadRoleMenus(roleIdValue: CommonType.IdType) {
  const { data, error } = await fetchGetAdminRoleMenus(roleIdValue);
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
    await loadMenusBySets([...setIds]);
  }
}

async function handleOpen() {
  if (!props.rowData?.roleId) return;
  roleId.value = props.rowData.roleId;
  // 每次打开重置缓存，避免上一个角色的数据串味
  allNodes.value = [];
  loadedSetIds.value = new Set();
  selectedSetIds.value = [];
  checkedMenuIds.value = [];

  await loadMenuSets();
  await loadRoleMenus(props.rowData.roleId);
}

watch(
  () => props.visible,
  val => {
    if (val) handleOpen();
  }
);

/** 勾选新菜单套时懒加载其节点 */
watch(selectedSetIds, val => {
  const ids = Array.isArray(val) ? val : [];
  loadMenusBySets(ids).catch(() => undefined);
});

// ==================== 保存 ====================

/** 虚拟节点 → 建菜单请求体（parentId/type 保持字符串，避免 19 位雪花 ID 丢精度写脏 sys_menu） */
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
    remark: '由角色菜单权限抽屉按代码中的权限点自动登记（docs/20261015-按钮权限开发规范.md）'
  };
}

/** 建一个虚拟节点菜单；因权限码已存在（并发）失败时视为幂等成功返回 null */
async function createVirtualNodeMenu(v: VirtualPermNode): Promise<string | null> {
  const { data, error } = await fetchCreateAdminMenu(buildCreateMenuPayload(v));
  // 后端 SysMenuEntity.menuId 已序列化为字符串，这里原样取用，不做 Number() 转换
  const newId = String((data as any)?.menuId ?? (data as any)?.data?.menuId ?? '');
  if (!error && newId) return newId;
  if (/已存在|唯一|exist/i.test(String((error as any)?.message || ''))) return null;
  throw new Error(`登记按钮权限「${v.code}」失败`);
}

async function registerVirtualNodes(): Promise<Map<string, string>> {
  const checked = new Set(checkedMenuIds.value);
  const pending = virtualNodes.value.filter(v => checked.has(v.virtualId));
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

async function handleSave() {
  if (!roleId.value) return;
  saving.value = true;
  try {
    // 1) 先把勾选的虚拟按钮节点登记成真实 F 节点
    let virtualIdMap: Map<string, string>;
    try {
      virtualIdMap = await registerVirtualNodes();
    } catch (err) {
      message.error(err instanceof Error ? err.message : '按钮权限登记失败');
      return;
    }

    // 2) 虚拟 key 换成真实 ID 后一起授权
    //    走 /fe/admin/sys/role/{id}/authorize：只写 menuIds/deptIds，
    //    不校验 roleName/roleKey（本抽屉没有表单，用 PUT /system/role 会因 roleKey 为空失败）。
    const menuIds = checkedMenuIds.value
      .map(id => (isVirtualKey(id) ? virtualIdMap.get(id) : id))
      .filter((id): id is string => typeof id === 'string' && id.length > 0 && !isVirtualKey(id));

    const { error } = await fetchAuthorizeAdminRole(roleId.value, { menuIds: [...new Set(menuIds)] });
    if (error) {
      message.error('菜单权限保存失败');
      return;
    }
    message.success('菜单权限保存成功');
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
    :title="`菜单权限 - ${props.rowData?.roleName || ''}`"
    :style="{ width: '720px', maxHeight: '86vh' }"
  >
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

      <span class="font-medium">菜单节点（含按钮，可打勾授权）· 已选 {{ checkedMenuIds.length }} 项</span>

      <NAlert v-if="virtualNodes.length" type="info" :bordered="false" size="small">
        <template #header>发现 {{ virtualNodes.length }} 个「代码里已有、菜单里未登记」的按钮权限点</template>
        它们以
        <span class="font-medium">「（按钮 · 待登记）」</span>
        标记显示在对应页面下方，勾选保存后会自动登记为正式菜单按钮。
      </NAlert>

      <NScrollbar style="max-height: 52vh">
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

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:visible', false)">取消</NButton>
        <NButton type="primary" :loading="saving" @click="handleSave">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.mb-8px {
  margin-bottom: 8px;
}
</style>

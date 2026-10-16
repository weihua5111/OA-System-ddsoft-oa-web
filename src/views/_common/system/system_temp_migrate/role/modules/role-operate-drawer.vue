<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NAlert, NCheckbox, NCheckboxGroup, NDivider, NEmpty, NScrollbar, NSpace, NTree } from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import { jsonClone } from '@sa/utils';
import { useLoading } from '@sa/hooks';
import { fetchCreateRole, fetchUpdateRole } from '@/service/api/system/role';
import { PAGE_PERMS_BY_ROUTE } from '@/service/api/system/perms-catalog.generated';
import { createPageMatcher } from '@/service/api/system/menu-page-match';
import {
  fetchCreateAdminMenu,
  fetchGetAdminRoleMenus,
  fetchGetMenuTypeList,
  fetchGetMenusByType
} from '@/service/api/system/menu-admin';
import type { AdminMenuCreatePayload, AdminMenuNode, MenuType } from '@/service/api/system/menu-admin';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';
import { useDict } from '@/hooks/business/dict';
import { $t } from '@/locales';

// ==================== 菜单权限数据源（20261015 切换为 menu-admin） ====================
//
// 【为什么改造】本抽屉原先用共享组件 MenuTree（读 RuoYi 的 /system/menu/treeselect）：
//   1) 该接口返回体**不带 typeId（菜单套）**，无法按「菜单套」分组、也无法多套菜单多选；
//   2) 与「菜单管理(/menu-admin/home)」不是同一取数路径，侧栏配置的菜单在这里看不到；
//   3) 它读的是 RuoYi 默认菜单全表，与 /system/role 新页面（role/role）的授权语义不一致。
//   现改为与菜单管理同源：
//   - 菜单套：POST /fe/sys/menu/getMenuType（fetchGetMenuTypeList）
//   - 套内节点：GET /fe/sys/menu/getMenuByMenuType?type=<套ID>（fetchGetMenusByType）
//
// 【为什么不再复用 MenuTree 组件】该组件还被 menu-cascade-delete-modal、tenant-package
//   等模块使用，改它的内部数据源会波及它们；故本页在本地内联一份「多套菜单 + 按钮」树，
//   与 role/role 的 AddRoleModal / RoleMenuDrawer 保持同一套交互与数据结构。
//
// 【若依默认菜单相关代码】MenuTree 与 fetchGetRoleMenuTreeSelect 的用法已停用，
//   原始调用在下方 handleUpdateModelWhenEdit 内以注释块保留，并注明回滚方法。

const props = defineProps<Props>();

const emit = defineEmits<Emits>();

defineOptions({
  name: 'RoleOperateDrawer'
});

interface Props {
  /** the type of operation */
  operateType: NaiveUI.TableOperateType;
  /** the edit row data */
  rowData?: Api.System.Role | null;
}

interface Emits {
  (e: 'submitted'): void;
}

const visible = defineModel<boolean>('visible', {
  default: false
});

const { options: sysNormalDisableOptions } = useDict('sys_normal_disable', false);

const { loading: menuLoading, startLoading: startMenuLoading, endLoading: stopMenuLoading } = useLoading();

const { formRef, validate, restoreValidation } = useNaiveForm();
const { createRequiredRule } = useFormRules();

const title = computed(() => {
  // NaiveUI.TableOperateType 是联合类型（含 'view'），但本抽屉只处理 add/edit，
  // 故用 Partial + 兜底，避免「缺少 view 属性」的类型报错。
  const titles: Partial<Record<NaiveUI.TableOperateType, string>> = {
    add: '新增角色',
    edit: '编辑角色'
  };
  return titles[props.operateType] ?? '角色';
});

type Model = Api.System.RoleOperateParams;

const model = ref<Model>(createDefaultModel());

function createDefaultModel(): Model {
  return {
    menuIds: [],
    roleName: '',
    roleKey: '',
    roleSort: 1,
    menuCheckStrictly: true,
    status: '0',
    remark: ''
  };
}

type RuleKey = Extract<keyof Model, 'roleId' | 'roleName' | 'roleKey' | 'status'>;

const rules: Record<RuleKey, App.Global.FormRule> = {
  roleId: createRequiredRule('角色ID不能为空'),
  roleName: createRequiredRule('角色名称不能为空'),
  roleKey: createRequiredRule('角色权限字符串不能为空'),
  status: createRequiredRule('角色状态不能为空')
};

// ==================== 菜单授权（多套菜单 + 按钮，同 role/role） ====================

/** 全部菜单节点（平铺，只含已勾选菜单套） */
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
 * 20261016-陈伟华：menu_id / parent_id / type 是 19 位雪花 ID，超出 JS 安全整数范围，
 * 用 number 承载会把 ...346 变成 ...300 并写脏 sys_role_menu.menu_id，故全程字符串化。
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

// ---- 虚拟按钮节点（P2）：代码里有、sys_menu 没有的权限点，勾选保存时自动落库为 F 节点 ----

/**
 * 虚拟按钮节点 key 前缀。
 *
 * 20261016-陈伟华：原先用负数 number 作虚拟 key，有两个隐患——
 *   1) 树里 number 与 string key 混用，naive-ui 勾选态按严格相等比较会漏判；
 *   2) 为了拿到 number key，链路上必然出现 Number(menuId)，而这一步正是 19 位
 *      雪花 ID 丢精度的根源（...346 → ...300）。
 * 改为 `-` 前缀字符串，全程字符串流转，判定虚拟节点只需 startsWith。
 */
const VIRTUAL_KEY_PREFIX = '-';

function isVirtualKey(key: string): boolean {
  return key.startsWith(VIRTUAL_KEY_PREFIX);
}

interface VirtualPermNode {
  virtualId: string;
  code: string;
  name: string | null;
  /** 父菜单 menuId —— 必须 string，数值化会丢精度并把变形的 ID 写进 sys_menu.parent_id */
  parentId: string;
  typeId: string;
}

/** 菜单节点 → 其代表的页面（反查 catalog；打分匹配见 menu-page-match.ts） */
const menuToPage = computed(() => {
  const nodes = filteredNodes.value;
  const pages = Object.values(PAGE_PERMS_BY_ROUTE);
  const match = createPageMatcher(pages, nodes as unknown as Parameters<typeof createPageMatcher>[1]);
  // 以字符串 ID 建索引：数值化会把不同雪花 ID 折叠成同一个 key，按钮就挂错页面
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

/** 绑定到树的勾选值（只取当前树内的，切换菜单套互不干扰） */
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
        // 去重按字符串 ID 比较：雪花 ID 数值化后不同节点可能塌成同一个 key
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

async function handleUpdateModelWhenEdit() {
  allNodes.value = [];
  loadedSetIds.value = new Set();
  menuSetOptions.value = [];
  selectedSetIds.value = [];
  checkedMenuIds.value = [];
  model.value = createDefaultModel();

  await loadMenuSets();

  // 【新增角色】只需菜单套列表，节点等用户勾选套时懒加载（watch(selectedSetIds)）
  if (props.operateType === 'add') {
    return;
  }

  if (props.operateType === 'edit' && props.rowData) {
    startMenuLoading();
    try {
      Object.assign(model.value, jsonClone(props.rowData));

      // ==================== 若依默认菜单代码（已停用，保留备查） ====================
      //
      // 【20261015 停用原因】原实现读 RuoYi 默认菜单树，返回体不含 typeId，
      //   无法按「菜单套」分组、无法多套菜单多选，且与菜单管理(/menu-admin/home)不同源。
      //   改用 admin 侧带 typeId 的授权节点接口 + 按套补拉节点树（见下方新实现）。
      //
      // 原代码（共享组件 MenuTree 内部会请求 GET /system/menu/treeselect）：
      //   const { data, error } = await fetchGetRoleMenuTreeSelect(model.value.roleId!);
      //   if (error) return;
      //   model.value.menuIds = data.checkedKeys;
      //   menuOptions.value = data.menus;
      //
      // 模板侧原写法（<MenuTree v-model:checked-keys="model.menuIds" ... />）已替换为
      // 下方的「菜单套多选 + NTree」。如需回滚：恢复 MenuTree 引入与本注释块，并还原模板。
      // ============================================================================

      const roleId = model.value.roleId!;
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

      // 勾选态以 checkedMenuIds（string[]）为唯一来源；不再回填 model.menuIds ——
      // 该字段类型是 number[]（Api.System.Role），回填必然要 Number()，正是丢精度的一步，
      // 且模板里树绑的是 checkedKeys、提交时读的是 checkedMenuIds，model.menuIds 无人消费。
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
    } finally {
      stopMenuLoading();
    }
  }
}

/** 勾选新菜单套时懒加载其节点 */
watch(selectedSetIds, val => {
  const ids = Array.isArray(val) ? val : [];
  loadMenusBySets(ids).catch(() => undefined);
});

function closeDrawer() {
  visible.value = false;
}

// ==================== 虚拟按钮节点落库 ====================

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
    remark: '由角色编辑抽屉按代码中的权限点自动登记（docs/20261015-按钮权限开发规范.md）'
  };
}

/** 建虚拟节点菜单；因权限码已存在（并发）失败视为幂等成功返回 null */
async function createVirtualNodeMenu(v: VirtualPermNode): Promise<string | null> {
  const { data, error } = await fetchCreateAdminMenu(buildCreateMenuPayload(v));
  // 后端 SysMenuEntity.menuId 已序列化为字符串，这里原样取用，不做 Number() 转换
  const newId = String((data as any)?.menuId ?? (data as any)?.data?.menuId ?? '');
  if (!error && newId) return newId;
  if (/已存在|唯一|exist/i.test(String((error as any)?.message || ''))) return null;
  throw new Error(`登记按钮权限「${v.code}」失败`);
}

/** 把本次勾选的虚拟节点落库，返回「虚拟 key → 真实 menuId」映射 */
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

async function handleSubmit() {
  await validate();

  // 0) 先把勾选的虚拟按钮节点登记成真实 F 节点，拿到其 menuId
  let virtualIdMap: Map<string, string>;
  try {
    virtualIdMap = await registerVirtualNodes();
  } catch (err) {
    window.$message?.error(err instanceof Error ? err.message : '按钮权限登记失败');
    return;
  }

  // model 是 Api.System.RoleOperateParams（字段可为 null），而 fetchCreateRole/
  // fetchUpdateRole 收 Partial<RoleInfo>（字段为 undefined），故 null 统一归一为 undefined，
  // 既消除 15 处类型报错，也避免把 null 写进后端请求体。
  // 注：这里用 function 声明而非泛型箭头函数——`.vue` 的 TS 解析器会把 `<T>` 误判为 JSX 标签。
  function nn<T>(v: T | null | undefined): T | undefined {
    return v === null ? undefined : v;
  }
  const roleId = nn(model.value.roleId);
  const roleName = nn(model.value.roleName);
  const roleKey = nn(model.value.roleKey);
  const roleSort = nn(model.value.roleSort);
  const menuCheckStrictly = nn(model.value.menuCheckStrictly);
  const status = nn(model.value.status);
  const remark = nn(model.value.remark);

  // 虚拟 key 换成刚落库的真实 menuId；未登记的虚拟 key（如权限码已存在被幂等跳过）不进提交列表
  const menuIds = checkedMenuIds.value
    .map(id => (isVirtualKey(id) ? virtualIdMap.get(id) : id))
    .filter((id): id is string => typeof id === 'string' && id.length > 0 && !isVirtualKey(id));

  if (props.operateType === 'add') {
    const { error } = await fetchCreateRole({
      roleName,
      roleKey,
      roleSort,
      menuCheckStrictly,
      status,
      remark,
      menuIds
    });
    if (error) return;
  }

  if (props.operateType === 'edit') {
    const { error } = await fetchUpdateRole({
      roleId,
      roleName,
      roleKey,
      roleSort,
      menuCheckStrictly,
      status,
      remark,
      menuIds
    });
    if (error) return;
  }

  window.$message?.success($t('common.updateSuccess'));
  closeDrawer();
  emit('submitted');
}

watch(visible, () => {
  if (visible.value) {
    handleUpdateModelWhenEdit();
    restoreValidation();
  }
});
</script>

<template>
  <NDrawer v-model:show="visible" :title="title" display-directive="show" :width="800" class="max-w-90%">
    <NDrawerContent :title="title" :native-scrollbar="false" closable>
      <NForm ref="formRef" :model="model" :rules="rules">
        <NFormItem label="角色名称" path="roleName">
          <NInput v-model:value="model.roleName" placeholder="请输入角色名称" />
        </NFormItem>
        <NFormItem path="roleKey">
          <template #label>
            <div class="flex-center">
              <FormTip content="控制器中定义的权限字符串，如：@SaCheckRole('admin')" />
              <span class="pl-3px">权限字符</span>
            </div>
          </template>
          <NInput v-model:value="model.roleKey" placeholder="请输入权限字符" />
        </NFormItem>
        <NFormItem label="显示排序" path="roleSort">
          <NInputNumber v-model:value="model.roleSort" placeholder="请输入显示顺序" />
        </NFormItem>
        <NFormItem label="角色状态" path="status">
          <NRadioGroup v-model:value="model.status">
            <NRadio v-for="item in sysNormalDisableOptions" :key="item.value" :value="item.value" :label="item.label" />
          </NRadioGroup>
        </NFormItem>

        <!--
          菜单权限：多套菜单多选 + 按钮权限点（同 role/role 的授权交互）。
          原先这里用的是共享组件 <MenuTree>（读 RuoYi /system/menu/treeselect），
          因不带菜单套且与菜单管理不同源，已替换为下方内联树，见 script 顶部说明。
        -->
        <NFormItem label="菜单权限" path="menuIds" class="pr-24px">
          <NSpace vertical :size="10" class="w-full">
            <div>
              <div class="mb-6px text-12px text-#888">选择菜单套（可多选）</div>
              <NCheckboxGroup v-model:value="selectedSetIds">
                <NSpace>
                  <NCheckbox v-for="opt in menuSetOptions" :key="opt.value" :value="opt.value" :label="opt.label" />
                </NSpace>
              </NCheckboxGroup>
            </div>

            <NDivider class="my-4px" />

            <NAlert v-if="virtualNodes.length" type="info" :bordered="false" size="small">
              <template #header>发现 {{ virtualNodes.length }} 个「代码里已有、菜单里未登记」的按钮权限点</template>
              它们以「（按钮 · 待登记）」标记显示在对应页面下方，勾选保存后会自动登记为正式菜单按钮。
            </NAlert>

            <NScrollbar style="max-height: 320px">
              <NTree
                v-if="treeData.length"
                checkable
                cascade
                block-line
                :data="treeData"
                :checked-keys="checkedKeys"
                :loading="menuLoading"
                @update:checked-keys="handleUpdateCheckedKeys"
              />
              <NEmpty v-else description="请先选择菜单套" size="small" />
            </NScrollbar>
          </NSpace>
        </NFormItem>

        <NFormItem label="备注" path="remark">
          <NInput v-model:value="model.remark" :rows="3" type="textarea" placeholder="请输入备注" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace :size="16">
          <NButton @click="closeDrawer">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" @click="handleSubmit">{{ $t('common.confirm') }}</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped></style>

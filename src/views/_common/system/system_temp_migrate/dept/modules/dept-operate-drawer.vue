<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import {
  NButton,
  NForm,
  NFormItem,
  NFormItemGi,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NTag,
  NTreeSelect
} from 'naive-ui';
import { useLoading } from '@sa/hooks';
import { jsonClone } from '@sa/utils';
import { REG_EMAIL } from '@/constants/reg';
import {
  fetchCreateDept,
  fetchGetDept,
  fetchGetDeptList,
  fetchGetDeptListAll,
  fetchGetExcludeDeptList,
  fetchUpdateDept
} from '@/service/api/system/dept';
import { fetchGetDeptUserList, fetchGetUserListByIds } from '@/service/api/system/user';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';
import { useDict } from '@/hooks/business/dict';
import { handleTree } from '@/utils/common';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { $t } from '@/locales';

/** UserSelector 选中人员结构 */
interface UserSelectorItem {
  id: string | number;
  name: string;
  account?: string;
  organize?: string;
  organizeId?: string;
  headIcon?: string;
  gender?: number;
  enabledMark?: number;
}

const props = defineProps<Props>();

const emit = defineEmits<Emits>();

defineOptions({
  name: 'DeptOperateDrawer'
});

interface Props {
  operateType: NaiveUI.TableOperateType;
  rowData?: Api.System.Dept | null;
}

interface Emits {
  (e: 'submitted'): void;
}

const visible = defineModel<boolean>('visible', {
  default: false
});

const { formRef, validate, restoreValidation } = useNaiveForm();
const { createRequiredRule, patternRules } = useFormRules();

const { loading: deptLoading, startLoading: startDeptLoading, endLoading: endDeptLoading } = useLoading();
const { loading: userLoading, startLoading: startUserLoading, endLoading: endUserLoading } = useLoading();
const deptData = ref<Api.System.Dept[]>([]);
const userOptions = ref<CommonType.Option<CommonType.IdType>[]>([]);

/** 预加载部门表单所需的字典（避免 DictRadio 默认 immediate=false 导致无选项） */
useDict('sys_normal_disable');
useDict('sys_yes_no');

const deptCategoryOptions = ref<CommonType.Option<string>[]>([
  { label: '公司', value: 'company' },
  { label: '部门', value: 'department' },
  { label: '小组', value: 'group' },
  { label: '临时团队', value: 'temp_team' },
  { label: '外部组织', value: 'external' }
]);
/** 部门级别下拉（1-10） */
const deptLevelOptions = Array.from({ length: 10 }, (_, i) => ({
  label: String(i + 1),
  value: i + 1
}));
/** 审批人员枚举下拉 */
const approverOptions = [
  { label: '部门负责人', value: 'LEADER' },
  { label: '部门副负责人', value: 'DEPUTY_LEADER' },
  { label: '部门文员', value: 'CLERK' }
];

const placeholder = ref<string>($t('page.system.dept.placeholder.defaultLeaderPlaceHolder'));
// 【2026-08-09 修复】移除 disabled 状态管理。新增/编辑模式下"负责人 / 副负责人 / 部门文员"
// 都必须可点击弹窗选人。原代码把 disabled 绑到 NInput 的 :disabled，导致输入框置灰无法交互。
const expandedKeys = ref<CommonType.IdType[]>([]);

/** UserSelector 引用 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const deputyLeaderSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const clerkSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/** 负责人 */
const selectedLeader = ref<UserSelectorItem | null>(null);
const defaultSelectedLeaders = ref<UserSelectorItem[]>([]);
/** 副负责人（多选） */
const selectedDeputyLeaders = ref<UserSelectorItem[]>([]);
const defaultSelectedDeputyLeaders = ref<UserSelectorItem[]>([]);
/** 部门文员（多选） */
const selectedClerks = ref<UserSelectorItem[]>([]);
const defaultSelectedClerks = ref<UserSelectorItem[]>([]);

/**
 * 弹窗宽度跟随页面宽度的 80%，但不超过 1200px，最小 720px。
 * 设计考量：默认是 Naive UI Modal 居中弹窗，宽度写死 1000px 在高分辨率下显得拥挤，
 * 在低分辨率下又可能溢出；按页面宽度 80% 自适应最为合理。
 */
const modalStyle = computed(() => {
  // 优先用 window.innerWidth，避免 SSR 报错
  const w = (typeof window !== 'undefined' ? window.innerWidth : 1200) || 1200;
  const width = Math.min(1200, Math.max(720, Math.floor(w * 0.8)));
  return {
    width: `${width}px`,
    maxWidth: '95vw'
  };
});

const title = computed(() => {
  const titles: Record<NaiveUI.TableOperateType, string> = {
    add: $t('page.system.dept.addDept'),
    edit: $t('page.system.dept.editDept')
  };
  return titles[props.operateType];
});

type Model = Api.System.DeptOperateParams;

const model = ref<Model>(createDefaultModel());

function createDefaultModel(): Model {
  return {
    // 【2026-08-09 修复】add 模式下默认上级部门为 0（顶级部门），
    // 与 parentTreeOptions 中的"顶级部门"占位节点一致，NTreeSelect 会正确显示。
    parentId: props.rowData?.deptId ?? 0,
    deptCode: '',
    deptLevel: 1,
    deptName: '',
    deptCategory: '',
    orderNum: null,
    leader: null,
    deputyLeader: '',
    clerk: '',
    phone: '',
    email: '',
    address: '',
    status: '0',
    isEnable: '0',
    isApprove: 'N',
    approvers: ''
  };
}

/** 审批人员数组（用于 NSelect multiple），与 model.approvers（逗号分隔字符串）双向同步 */
const approverList = ref<string[]>([]);
watch(
  approverList,
  val => {
    model.value.approvers = val.join(',');
  },
  { deep: true }
);

/** 工具：userId 数组 -> JSON 字符串（保留字符串原始值，避免 snowflake id 精度丢失） */
function toJsonArray(ids: Array<string | number>): string {
  // 【2026-08-09 修复】不要再 Number() 转 number。
  //   snowflake id 是 19 位 long，超出 JS Number 安全范围（2^53-1 ≈ 9×10^15），
  //   Number("2086345396385181698") 会变成 "2086345396385181700"，丢失精度。
  //   一律保留字符串，后端 SysUserBo 的 userId 字段是 Long，Spring 接收字符串自动解析。
  return JSON.stringify(ids.filter(id => id !== null && id !== undefined && id !== '').map(id => String(id)));
}

/** 工具：JSON 字符串 -> userId 数组 */
function parseJsonArray(text: string | null | undefined): Array<string | number> {
  if (!text || typeof text !== 'string') return [];
  try {
    const arr = JSON.parse(text);
    if (Array.isArray(arr)) return arr.map(n => (typeof n === 'number' ? n : String(n)));
  } catch {
    return [];
  }
  return [];
}

/**
 * 反转义常见的 HTML 实体，避免数据库脏数据（如 `1&#64;qq.com`）显示给用户。
 * 处理：&#64; → @，&amp; → &，&lt; → <，&gt; → >，&quot; → "，&apos; → '
 */
function decodeHtmlEntities(text: string | null | undefined): string {
  if (text == null) return '';
  return String(text)
    .replace(/&#64;/gi, '@')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'");
}

type RuleKey = Extract<
  keyof Model,
  'deptId' | 'parentId' | 'orderNum' | 'deptName' | 'phone' | 'email' | 'deptCode' | 'deptLevel'
>;

/** 邮箱校验：空跳过，非空校验格式 */
const emailRule: App.Global.FormRule = {
  trigger: ['change', 'blur'],
  validator: (_rule, value) => {
    if (!value || String(value).trim() === '') return true;
    return REG_EMAIL.test(String(value).trim()) || new Error($t('form.email.invalid'));
  }
};

/** 机构编码校验：空跳过（后端自动生成），非空必须是 6-8 位数字 */
const deptCodeRule: App.Global.FormRule = {
  trigger: ['change', 'blur'],
  validator: (_rule, value) => {
    if (!value || String(value).trim() === '') return true;
    return /^\d{6,8}$/.test(String(value).trim()) || new Error('机构编码必须是 6-8 位数字');
  }
};

const rules: Record<RuleKey, App.Global.FormRule> = {
  deptId: createRequiredRule($t('page.system.dept.form.deptId.invalid')),
  parentId: createRequiredRule($t('page.system.dept.form.parentId.invalid')),
  orderNum: createRequiredRule($t('page.system.dept.form.orderNum.invalid')),
  deptName: createRequiredRule($t('page.system.dept.form.deptName.invalid')),
  phone: patternRules.phone,
  email: emailRule,
  deptCode: deptCodeRule,
  deptLevel: createRequiredRule('部门级别不能为空')
};

/**
 * 上级部门：树形结构（用于 NTreeSelect 可搜索下拉）
 * - 树形显示更直观，符合部门层级语义
 * - 顶部增加"顶级部门"占位节点（value=0），用于 add 模式下建立根部门
 * - 保留 children 字段让 NTreeSelect 自动渲染缩进
 * - 关键修复：handleTree 后的 deptData 节点如果 children=undefined（叶子），
 *   必须显式设 children=[]，否则 NTreeSelect 会因为字段缺失把该节点当成"未知状态"。
 * - 关键修复：顶级部门"和真实部门"是平级根节点，NTreeSelect 会全部展示，
 *   需要确保它们的 label/value/children 三个字段都是 Naive UI 期望的类型。
 */
const parentTreeOptions = computed<CommonType.Option<CommonType.IdType>[]>(() => {
  // 深拷贝 deptData.value，避免污染 store 缓存
  const cloned = deptData.value ? JSON.parse(JSON.stringify(deptData.value)) : [];
  // 规范化所有节点：补齐 children 字段，移除 children=undefined 的噪声
  const normalize = (nodes: any[]): any[] => {
    return nodes.map(n => {
      const node = {
        label: n.deptName || n.label || '',
        value: (n.deptId ?? n.value) as CommonType.IdType,
        isLeaf: !n.children || n.children.length === 0
      };
      if (n.children && n.children.length > 0) {
        (node as any).children = normalize(n.children);
      }
      return node;
    });
  };
  const deptTree = normalize(cloned);
  // 顶级部门作为第一个根节点（叶子节点 isLeaf=true）
  return [{ label: '顶级部门', value: 0 as CommonType.IdType, isLeaf: true }, ...deptTree];
});

/** 默认展开的根节点 key（让"顶级部门"和第一个根部门默认展开） */
const defaultExpandedDeptKeys = computed<CommonType.IdType[]>(() => {
  const keys: CommonType.IdType[] = [0];
  if (deptData.value && deptData.value.length > 0) {
    keys.push(deptData.value[0].deptId as CommonType.IdType);
  }
  return keys;
});

/** 上级部门搜索框输入（绑定到 NTreeSelect 的 :pattern） */
const parentSearchPattern = ref<string>('');

/** 把 id 列表转成 UserSelectorItem（找不到用户时用 id 作占位） */
function idsToItems(ids: Array<string | number>): UserSelectorItem[] {
  return ids.map(id => {
    const m = userOptions.value.find(opt => String(opt.value) === String(id));
    return {
      id,
      name: m ? String(m.label).split('|')[0]?.trim() || String(m.label) : String(id)
    };
  });
}

async function handleUpdateModelWhenEdit() {
  // 清理旧状态
  selectedLeader.value = null;
  defaultSelectedLeaders.value = [];
  selectedDeputyLeaders.value = [];
  defaultSelectedDeputyLeaders.value = [];
  selectedClerks.value = [];
  defaultSelectedClerks.value = [];
  approverList.value = [];
  model.value = createDefaultModel();

  if (props.operateType === 'edit' && props.rowData) {
    // 【2026-08-09 修复】"保存后打开编辑看不到保存时的内容" 问题。
    // 原因：之前用 `Object.assign(model.value, jsonClone(props.rowData))`，
    //      props.rowData 来自 index.vue 的 editingData（取自列表缓存）。
    //      如果列表缓存或脏数据导致不一致，编辑时回填的内容与最新落库内容不符。
    // 解决：直接从后端 `/system/dept/{deptId}` 拉取最新数据，保证回填的是真实最新数据。
    await loadAndApplyLatestDept();
  }
}

/**
 * 编辑模式：从后端拉取最新部门详情并应用到 model.value。
 * 同时处理 HTML 实体反转义、人员补全、审批人员回填等。
 */
async function loadAndApplyLatestDept(): Promise<void> {
  if (props.operateType !== 'edit' || !props.rowData?.deptId) return;
  const { data, error } = await fetchGetDept(props.rowData.deptId);
  if (error || !data) {
    console.warn('[DEPT-DEBUG][loadAndApplyLatestDept] 拉取部门详情失败', { error, data });
    // 失败时回退到 props.rowData
    Object.assign(model.value, jsonClone(props.rowData));
  } else {
    Object.assign(model.value, data);
  }
  // 反转义 HTML 实体（兼容脏数据）
  model.value.email = decodeHtmlEntities(model.value.email);
  model.value.phone = decodeHtmlEntities(model.value.phone);
  model.value.address = decodeHtmlEntities(model.value.address);
  model.value.deptName = decodeHtmlEntities(model.value.deptName);

  // 补全缺失的用户
  void preloadMissingUsersForEdit();

  // 负责人回填（兼容 number/string 类型）
  const leaderId = model.value.leader as unknown;
  if (leaderId != null && leaderId !== '' && leaderId !== 0) {
    const items = idsToItems([leaderId as string | number]);
    selectedLeader.value = items[0] || null;
    defaultSelectedLeaders.value = items;
  }
  // 副负责人回填
  const deputyIds = parseJsonArray(model.value.deputyLeader);
  if (deputyIds.length) {
    const items = idsToItems(deputyIds);
    selectedDeputyLeaders.value = items;
    defaultSelectedDeputyLeaders.value = items;
  }
  // 部门文员回填
  const clerkIds = parseJsonArray(model.value.clerk);
  if (clerkIds.length) {
    const items = idsToItems(clerkIds);
    selectedClerks.value = items;
    defaultSelectedClerks.value = items;
  }
  // 审批人员回填
  if (model.value.approvers) {
    approverList.value = model.value.approvers
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
  }
}

/**
 * 收集所有需要回填的人员 ID，对比 userOptions，找出缺失的 ID 并通过 fetchGetUserListByIds
 * 从后端补全；然后再次回填 NInput 显示的值（避免显示 "3" 这种 ID）。
 */
async function preloadMissingUsersForEdit(): Promise<void> {
  if (props.operateType !== 'edit' || !props.rowData) return;
  const knownIds = new Set(userOptions.value.map(o => String(o.value)));
  const needLoad = new Set<string>();

  // 负责人
  const leaderId = model.value.leader as unknown;
  if (leaderId != null && leaderId !== '' && leaderId !== 0) {
    const s = String(leaderId);
    if (!knownIds.has(s)) needLoad.add(s);
  }
  // 副负责人
  const deputyIds = parseJsonArray(model.value.deputyLeader);
  for (const id of deputyIds) {
    const s = String(id);
    if (!knownIds.has(s)) needLoad.add(s);
  }
  // 部门文员
  const clerkIds = parseJsonArray(model.value.clerk);
  for (const id of clerkIds) {
    const s = String(id);
    if (!knownIds.has(s)) needLoad.add(s);
  }
  if (needLoad.size === 0) return;

  // 【2026-08-09 修复】保留字符串，绝不调 Number() 转换 snowflake id。
  //   后端 SysUserController.listByIds 是 List<Long>，Spring 接收字符串数组自动解析。
  //   如果传 number 数组：(1) axios 默认序列化为 userIds[]=2086345396385181700 格式，
  //   Spring 不识别 userIds[] 这种带方括号参数名 → 报错 "Required request parameter 'userIds' is not present"。
  //   (2) 精度丢失，snowflake id 末尾 4 位变 0000。
  const idList = Array.from(needLoad);
  const { data, error } = await fetchGetUserListByIds(idList);
  if (error || !data || data.length === 0) {
    console.warn('[DEPT-DEBUG][preloadMissingUsersForEdit] 补全用户失败', { error, data });
    return;
  }
  // 追加到 userOptions（避免重复）
  const existingSet = new Set(userOptions.value.map(o => String(o.value)));
  for (const u of data) {
    const k = String(u.userId);
    if (existingSet.has(k)) continue;
    userOptions.value.push({
      label: `${u.userName} | ${u.nickName}`,
      value: u.userId as CommonType.IdType
    });
  }
  // 重新触发回填：再次设置 selectedLeader / selectedDeputyLeaders / selectedClerks
  // 这样 NInput 显示的就是 "张三（xx）" 而不是 "3"
  const leaderId2 = model.value.leader as unknown;
  if (leaderId2 != null && leaderId2 !== '' && leaderId2 !== 0) {
    const items = idsToItems([leaderId2 as string | number]);
    selectedLeader.value = items[0] || null;
    defaultSelectedLeaders.value = items;
  }
  const deputyIds2 = parseJsonArray(model.value.deputyLeader);
  if (deputyIds2.length) {
    const items = idsToItems(deputyIds2);
    selectedDeputyLeaders.value = items;
    defaultSelectedDeputyLeaders.value = items;
  }
  const clerkIds2 = parseJsonArray(model.value.clerk);
  if (clerkIds2.length) {
    const items = idsToItems(clerkIds2);
    selectedClerks.value = items;
    defaultSelectedClerks.value = items;
  }
}

function closeModal() {
  visible.value = false;
}

/** 负责人 */
function openUserSelector() {
  userSelectorRef.value?.show(defaultSelectedLeaders.value);
}
function handleUserConfirm(users: UserSelectorItem[]) {
  if (!users || users.length === 0) {
    selectedLeader.value = null;
    model.value.leader = null;
    return;
  }
  const user = users[0];
  selectedLeader.value = user;
  model.value.leader = user.id as CommonType.IdType;
}
function clearLeader() {
  selectedLeader.value = null;
  model.value.leader = null;
}

/** 副负责人 */
function openDeputyLeaderSelector() {
  deputyLeaderSelectorRef.value?.show(defaultSelectedDeputyLeaders.value);
}
function handleDeputyLeaderConfirm(users: UserSelectorItem[]) {
  selectedDeputyLeaders.value = users || [];
  defaultSelectedDeputyLeaders.value = selectedDeputyLeaders.value;
  model.value.deputyLeader = toJsonArray(selectedDeputyLeaders.value.map(u => u.id));
}
function clearDeputyLeaders() {
  selectedDeputyLeaders.value = [];
  defaultSelectedDeputyLeaders.value = [];
  model.value.deputyLeader = '';
}
function removeDeputyLeader(id: string | number) {
  selectedDeputyLeaders.value = selectedDeputyLeaders.value.filter(u => String(u.id) !== String(id));
  defaultSelectedDeputyLeaders.value = selectedDeputyLeaders.value;
  model.value.deputyLeader = toJsonArray(selectedDeputyLeaders.value.map(u => u.id));
}

/** 部门文员 */
function openClerkSelector() {
  clerkSelectorRef.value?.show(defaultSelectedClerks.value);
}
function handleClerkConfirm(users: UserSelectorItem[]) {
  selectedClerks.value = users || [];
  defaultSelectedClerks.value = selectedClerks.value;
  model.value.clerk = toJsonArray(selectedClerks.value.map(u => u.id));
}
function clearClerks() {
  selectedClerks.value = [];
  defaultSelectedClerks.value = [];
  model.value.clerk = '';
}
function removeClerk(id: string | number) {
  selectedClerks.value = selectedClerks.value.filter(u => String(u.id) !== String(id));
  defaultSelectedClerks.value = selectedClerks.value;
  model.value.clerk = toJsonArray(selectedClerks.value.map(u => u.id));
}

/**
 * 切换"是否审批"时清空审批人员。
 * 仅在从 Y（启用）→ N（不启用）时清空；N→Y 时不主动清空，让用户编辑。
 */
watch(
  () => model.value.isApprove,
  (newVal, oldVal) => {
    if (newVal !== oldVal && newVal === 'N') {
      model.value.approvers = '';
      approverList.value = [];
    }
  }
);

async function handleSubmit() {
  await validate();

  // 【2026-08-09 修复】提交前校验 parentId：
  // - "顶级部门"（value=0）允许通过
  // - 选中节点必须在 deptData 当前列表中存在（避免后端 selectById 找不到报"上级部门不存在"）
  // - 也许你看到这行注释时这个问题是因缓存/数据权限/不同数据库导致，但前端先做一次
  //   显式校验能给用户更明确的错误提示。
  // 【2026-08-09 修复】parentId 保留字符串原始值，绝不调 Number() 转 number。
  //   后端 SysDeptBo.parentId 是 Long，Spring 的 @RequestBody 反序列化会接收字符串再解析成 Long，
  //   路径变量 @PathVariable Long 也会接收字符串再解析。
  //   如果前端先 Number("2086281810862362626")，JS Number 精度丢失变成 2086281810862362600，
  //   后端拿到这个错的 Long 后 selectById 查不到 → 报"上级部门不存在/没有权限访问"。
  //   解决：所有 id 全程字符串处理，仅在最终对比「非 0」时判断。
  const rawParentId = model.value.parentId;
  const normalizedParentId: string =
    rawParentId !== null && rawParentId !== undefined && rawParentId !== '' && rawParentId !== 0
      ? String(rawParentId)
      : '0';

  if (props.operateType === 'add' && normalizedParentId !== '0') {
    // 【2026-08-09 修复】新增子部门时，主动调后端 /system/dept/{parentId} 二次校验父部门真实存在。
    //   原因：前端 getDeptListAll 拿到的 deptData 可能是缓存脏数据（数据库里其实已被删除），
    //   导致前端存在性检查通过，但后端 selectById 查不到，抛 "上级部门不存在，无法新增"。
    //   二次校验避免产生后端报错，提升用户体验。
    //   关键：直接传字符串 rawParentId，不调 Number()，避免 19 位 snowflake id 精度丢失。
    const { data: parentDept, error: parentError } = await fetchGetDept(String(rawParentId));
    if (parentError || !parentDept) {
      window.$message?.error(`上级部门（ID=${String(rawParentId)}）不存在或已删除，请重新选择`);
      return;
    }
  }

  if (normalizedParentId !== '0') {
    const exists = deptData.value.some(n => {
      // 递归查找：全程字符串比较，避免精度丢失
      const find = (nodes: any[]): boolean => {
        for (const it of nodes) {
          if (String(it.deptId) === normalizedParentId) return true;
          if (it.children?.length && find(it.children)) return true;
        }
        return false;
      };
      return find([n]);
    });
    if (!exists) {
      window.$message?.error('上级部门不存在或已删除，请重新选择');
      return;
    }
  }

  const submitData = {
    deptId: model.value.deptId,
    // 【2026-08-09 修复】直接传字符串，后端 Spring 反序列化时按 Long 解析。
    //   不要再 Number()，避免 snowflake id (19 位) 精度丢失。
    parentId: normalizedParentId,
    deptCode: model.value.deptCode,
    deptLevel: model.value.deptLevel,
    deptName: model.value.deptName,
    deptCategory: model.value.deptCategory,
    orderNum: model.value.orderNum,
    leader: model.value.leader,
    deputyLeader: model.value.deputyLeader,
    clerk: model.value.clerk,
    phone: model.value.phone,
    // 【2026-08-09 修复】提交时反转义 email/phone/address/deptName 里的 HTML 实体，
    // 防止数据库再次写入脏数据（如 `1&#64;qq.com` 这样的字符串）。
    email: decodeHtmlEntities(model.value.email),
    address: decodeHtmlEntities(model.value.address),
    status: model.value.status,
    isEnable: model.value.isEnable,
    isApprove: model.value.isApprove,
    approvers: model.value.approvers
  };

  // 【2026-08-09 调试日志】打印提交到后端的完整数据，方便诊断 parentId 类型/值问题
  console.log(
    '[DEPT-DEBUG][frontend submit]',
    JSON.stringify({
      operateType: props.operateType,
      parentId: submitData.parentId,
      parentIdType: typeof submitData.parentId,
      deptName: submitData.deptName,
      deptId: submitData.deptId,
      leader: submitData.leader,
      deputyLeader: submitData.deputyLeader,
      clerk: submitData.clerk
    })
  );

  if (props.operateType === 'add') {
    const { data, error } = await fetchCreateDept(submitData);
    console.log('[DEPT-DEBUG][frontend add response]', { data, error });
    if (error) return;
  }

  if (props.operateType === 'edit') {
    const { data, error } = await fetchUpdateDept(submitData);
    console.log('[DEPT-DEBUG][frontend edit response]', { data, error });
    if (error) return;
  }

  window.$message?.success($t('common.updateSuccess'));
  closeModal();
  emit('submitted');
}

async function getDeptData() {
  startDeptLoading();
  // 【2026-08-09 修复】add / edit 都用 fetchGetDeptListAll（不走 @DataPermission），
  //   edit 模式下前端本地过滤掉自己和子孙部门，保证不能选自己作为上级。
  //   原 fetchGetDeptList / fetchGetExcludeDeptList 都会按用户数据权限过滤，导致：
  //     1. 看不到其他顶级部门（无法成为新建立顶级部门的父节点）
  //     2. 列表里看到的部门与下拉里看到的部门不一致
  //     3. 选了"下拉里有但列表里没有"的部门保存后 → 后端按 deptId 找不到 → 报"上级部门不存在"
  const { data, error } = props.operateType === 'add' ? await fetchGetDeptListAll() : await fetchGetDeptListAll(); // edit 模式也先拿全量，下面前端再过滤

  if (error) {
    window.$message?.error(error.message || $t('page.system.dept.error.getDeptDataFail'));
    return;
  }

  if (data) {
    // edit 模式：前端过滤掉自己和子孙部门（与后端 excludeChild 一致）
    let filteredData = data;
    if (props.operateType === 'edit' && props.rowData?.deptId) {
      const excludeId = props.rowData.deptId;
      // 找出所有"以 excludeId 为祖先"的部门 ID
      const excludeIds = new Set<number>([excludeId]);
      // 第一遍：建立 id → ancestors 索引
      const ancestorsMap = new Map<number, string>();
      data.forEach((d: any) => ancestorsMap.set(d.deptId, d.ancestors || ''));
      // 第二遍：把所有 ancestors 包含 excludeId 的部门也加入
      data.forEach((d: any) => {
        if (d.deptId === excludeId) return;
        const ancestors = String(ancestorsMap.get(d.deptId) || '');
        if (ancestors.split(',').includes(String(excludeId))) {
          excludeIds.add(d.deptId);
        }
      });
      filteredData = data.filter((d: any) => !excludeIds.has(d.deptId));
    }

    const { tree } = handleTree(filteredData, { idField: 'deptId' });
    deptData.value = tree;
    if (deptData.value?.length) {
      expandedKeys.value = [deptData.value[0].deptId];
    }
    // 【2026-08-09 调试日志】打印后端返回的部门数据，方便诊断
    console.log(
      `[DEPT-DEBUG][getDeptData] operateType=${props.operateType} api=${
        props.operateType === 'add' ? 'fetchGetDeptList' : 'fetchGetExcludeDeptList'
      } deptCount=${data.length}`
    );
    console.log(
      '[DEPT-DEBUG][getDeptData] tree roots=',
      deptData.value.map((n: any) => `${n.deptId}:${n.deptName}`)
    );
    data.forEach((d: any) =>
      console.log(
        `[DEPT-DEBUG][getDeptData]   flat: id=${d.deptId} name=${d.deptName} parent=${d.parentId} delFlag=${d.delFlag} status=${d.status}`
      )
    );
  }
  endDeptLoading();
}

async function getUserData() {
  // 【2026-08-09 修复】原代码在 add 模式下直接把 disabled=true，导致"负责人 / 副负责人 / 部门文员"
  // 三个 NInput 输入框无法点击也无法弹窗选人。现在已彻底移除 disabled 状态管理，
  // add / edit 模式都允许选人。保留 placeholder 文案区分不同场景。
  placeholder.value = $t('page.system.dept.placeholder.defaultLeaderPlaceHolder');

  // add 模式下没有 rowData，无法调用 fetchGetDeptUserList
  if (props.operateType === 'add' || !props.rowData?.deptId) {
    userOptions.value = [];
    return;
  }
  startUserLoading();
  const { data, error } = await fetchGetDeptUserList(props.rowData.deptId);
  endUserLoading();
  if (error) {
    window.$message?.error(error.message || $t('page.system.dept.error.getDeptUserDataFail'));
    return;
  }
  if (!data || data.length === 0) {
    placeholder.value = $t('page.system.dept.placeholder.deptUserIsEmptyLeaderPlaceHolder');
    userOptions.value = [];
    return;
  }
  userOptions.value = data.map(item => ({
    label: `${item.userName} | ${item.nickName}`,
    value: item.userId
  }));
}

watch(visible, async () => {
  if (visible.value) {
    // 【2026-08-09 修复】不再设置 disabled；改为始终允许选人
    await Promise.all([getDeptData(), getUserData(), handleUpdateModelWhenEdit()]);
    await nextTick();
    restoreValidation();
  }
});

/** 关闭前重置 form（避免回填污染） */
function handleAfterLeave() {
  selectedLeader.value = null;
  defaultSelectedLeaders.value = [];
  selectedDeputyLeaders.value = [];
  defaultSelectedDeputyLeaders.value = [];
  selectedClerks.value = [];
  defaultSelectedClerks.value = [];
  approverList.value = [];
  model.value = createDefaultModel();
}
</script>

<template>
  <!--
    部门编辑/新增弹窗（Naive UI 风格）
    弹窗宽度 1000px + NGrid 三列布局（24栅格），充分利用横向空间
  -->
  <NModal
    v-model:show="visible"
    :title="title"
    preset="card"
    :style="modalStyle"
    :mask-closable="false"
    :close-on-esc="false"
    :on-after-leave="handleAfterLeave"
    class="dept-operate-modal"
    @close="handleAfterLeave"
  >
    <NForm
      ref="formRef"
      :model="model"
      :rules="rules"
      label-placement="left"
      label-width="90"
      require-mark-placement="right-hanging"
    >
      <NGrid :cols="24" :x-gap="16" :y-gap="0" responsive="screen" item-responsive>
        <!-- 第 1 列：上级部门（始终显示，可选"顶级部门"作为占位） -->
        <NFormItemGi :span="24" :label="$t('page.system.dept.parentId')" path="parentId">
          <!--
            【2026-08-09 改造】改用 NTreeSelect 树形下拉，专业支持：
            - 树形层级缩进显示（顶级 > 一级 > 二级...）
            - 可搜索（filterable + 自定义过滤：匹配中文/拼音前缀）
            - 显示选中节点的完整祖先路径（show-path）
            - 不可选项过滤（isLeaf / disabled 字段）
            - 不会触发"过滤的选项不存在"警告
            数据结构：parentTreeOptions 是树形数组 [{label,value,children:[]}]
          -->
          <NTreeSelect
            v-model:value="model.parentId"
            :options="parentTreeOptions"
            :default-expanded-keys="defaultExpandedDeptKeys"
            clearable
            filterable
            :pattern="parentSearchPattern"
            placeholder="请选择上级部门，支持搜索"
            key-field="value"
            label-field="label"
            children-field="children"
            show-path
            :cascade="false"
            :virtual-scroll="false"
            @update:pattern="(v: string) => (parentSearchPattern = v)"
          />
        </NFormItemGi>

        <!-- 部门名称（全宽突出） -->
        <NFormItemGi :span="24" :label="$t('page.system.dept.deptName')" path="deptName">
          <NInput v-model:value="model.deptName" :placeholder="$t('page.system.dept.form.deptName.required')" />
        </NFormItemGi>

        <!-- 第 2 列：机构编码 -->
        <NFormItemGi :span="8" label="机构编码" path="deptCode">
          <NInput v-model:value="model.deptCode" placeholder="留空自动生成" clearable :maxlength="8" />
        </NFormItemGi>

        <!-- 第 2 列：部门级别 -->
        <NFormItemGi :span="8" label="部门级别" path="deptLevel">
          <NSelect v-model:value="model.deptLevel" :options="deptLevelOptions" placeholder="请选择" />
        </NFormItemGi>

        <!-- 第 2 列：显示顺序 -->
        <NFormItemGi :span="8" :label="$t('page.system.dept.orderNum')" path="orderNum">
          <NInputNumber
            v-model:value="model.orderNum"
            class="w-full"
            :placeholder="$t('page.system.dept.form.orderNum.required')"
          />
        </NFormItemGi>

        <!-- 第 2 列：部门类别 -->
        <NFormItemGi :span="12" :label="$t('page.system.dept.deptCategory')" path="deptCategory">
          <NSelect
            v-model:value="model.deptCategory"
            :options="deptCategoryOptions"
            clearable
            :placeholder="$t('page.system.dept.form.deptCategory.required')"
          />
        </NFormItemGi>

        <!-- 第 2 列：电话 -->
        <NFormItemGi :span="12" :label="$t('page.system.dept.phone')" path="phone">
          <NInput v-model:value="model.phone" :placeholder="$t('page.system.dept.form.phone.required')" />
        </NFormItemGi>

        <!-- 第 2 列：邮箱 -->
        <NFormItemGi :span="12" :label="$t('page.system.dept.email')" path="email">
          <NInput v-model:value="model.email" :placeholder="$t('page.system.dept.form.email.required')" />
        </NFormItemGi>

        <!-- 第 2 列：地址 -->
        <NFormItemGi :span="12" label="地址" path="address">
          <NInput v-model:value="model.address" placeholder="请输入地址" />
        </NFormItemGi>

        <!-- 分割标题：负责人信息 -->
        <NGi :span="24">
          <div class="section-divider">
            <span class="section-title">负责人信息</span>
          </div>
        </NGi>

        <!-- 部门负责人（单选） -->
        <NFormItemGi :span="8" :label="$t('page.system.dept.leader')" path="leader">
          <NInput
            readonly
            :value="
              selectedLeader
                ? `${selectedLeader.name}${selectedLeader.organize ? `（${selectedLeader.organize}）` : ''}`
                : ''
            "
            :placeholder="placeholder"
            :disabled="false"
            class="cursor-pointer"
            @click="openUserSelector()"
          >
            <template #suffix>
              <NButton v-if="selectedLeader" text type="error" size="tiny" @click.stop="clearLeader">清空</NButton>
              <NButton v-else text type="primary" size="tiny" :disabled="false" @click.stop="openUserSelector">
                选择
              </NButton>
            </template>
          </NInput>
        </NFormItemGi>

        <!-- 部门副负责人（多选） -->
        <NFormItemGi :span="8" label="副负责人">
          <NInput
            readonly
            :value="
              selectedDeputyLeaders.length
                ? selectedDeputyLeaders.map(u => `${u.name}${u.organize ? `（${u.organize}）` : ''}`).join('、')
                : ''
            "
            placeholder="点击选择"
            :disabled="false"
            class="cursor-pointer"
            @click="openDeputyLeaderSelector()"
          >
            <template #suffix>
              <NButton
                v-if="selectedDeputyLeaders.length"
                text
                type="error"
                size="tiny"
                @click.stop="clearDeputyLeaders"
              >
                清空
              </NButton>
              <NButton v-else text type="primary" size="tiny" :disabled="false" @click.stop="openDeputyLeaderSelector">
                选择
              </NButton>
            </template>
          </NInput>
        </NFormItemGi>

        <!-- 部门文员（多选） -->
        <NFormItemGi :span="8" label="部门文员">
          <NInput
            readonly
            :value="
              selectedClerks.length
                ? selectedClerks.map(u => `${u.name}${u.organize ? `（${u.organize}）` : ''}`).join('、')
                : ''
            "
            placeholder="点击选择"
            :disabled="false"
            class="cursor-pointer"
            @click="openClerkSelector()"
          >
            <template #suffix>
              <NButton v-if="selectedClerks.length" text type="error" size="tiny" @click.stop="clearClerks">
                清空
              </NButton>
              <NButton v-else text type="primary" size="tiny" :disabled="false" @click.stop="openClerkSelector">
                选择
              </NButton>
            </template>
          </NInput>
        </NFormItemGi>

        <!-- 分割标题：系统设置 -->
        <NGi :span="24">
          <div class="section-divider">
            <span class="section-title">系统设置</span>
          </div>
        </NGi>

        <NFormItemGi :span="8" label="是否启用">
          <DictRadio v-model:value="model.isEnable" dict-code="sys_normal_disable" />
        </NFormItemGi>

        <NFormItemGi :span="8" :label="$t('page.system.dept.status')" path="status">
          <DictRadio v-model:value="model.status" dict-code="sys_normal_disable" />
        </NFormItemGi>

        <NFormItemGi :span="8" label="是否审批">
          <DictRadio v-model:value="model.isApprove" dict-code="sys_yes_no" />
        </NFormItemGi>

        <NFormItemGi v-if="model.isApprove === 'Y'" :span="24" label="审批人员">
          <NSelect
            v-model:value="approverList"
            multiple
            :options="approverOptions"
            placeholder="请选择审批人员（可多选）"
            clearable
          />
        </NFormItemGi>
      </NGrid>
    </NForm>

    <template #footer>
      <NSpace :size="16">
        <NButton @click="closeModal">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :loading="deptLoading" @click="handleSubmit">{{ $t('common.confirm') }}</NButton>
      </NSpace>
    </template>
  </NModal>

  <!-- UserSelector 渲染（保持组件本身不变） -->
  <UserSelector ref="userSelectorRef" :limit="1" @confirm="handleUserConfirm" />
  <UserSelector ref="deputyLeaderSelectorRef" :limit="0" @confirm="handleDeputyLeaderConfirm" />
  <UserSelector ref="clerkSelectorRef" :limit="0" @confirm="handleClerkConfirm" />
</template>

<style scoped>
.dept-operate-modal :deep(.n-card__content) {
  max-height: 70vh;
  overflow-y: auto;
}

.section-divider {
  margin: 8px 0 16px;
  padding-bottom: 8px;
  border-bottom: 1px solid #e8e8e8;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}
</style>

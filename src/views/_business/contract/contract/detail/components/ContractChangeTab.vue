<script setup lang="ts">
/**
 * 合同变更管理Tab组件
 *
 * 功能：变更申请（草稿）→ 提交审批 → 通过/驳回，附变更统计与字段级版本对比。
 *
 * 20261105-chenweihua 去 mock、接真实接口（/system/contract/change 系列）。下面每一条都是读过后端
 * 源码（SysContractChange / SysContractSubAppService / SysContractSubRepositoryAdapter）并打接口
 * 实测确认的约束，改代码前先看，别按 mock 时代的直觉回退：
 *  1) 数据自持：列表由本组件 fetchChangeList(contractId) 拉取，不再接收父层的 list / originalAmount /
 *     originalPeriod / stats 四个 prop，也不再 emit apply / view / compare / withdraw。父层详情现在
 *     用通用 <component :is> 只传 contract-id，老那份「父层内存数组」早就不喂数据了（list 恒为 []）。
 *  2) 整行覆盖：POST /change 带 id 时，Adapter 是 lambdaUpdate 显式 set 这 13 列
 *     contractId / changeNo / changeType / title / content / reason / originalValue / newValue /
 *     amountChange / status / applicantId / applicantName / applyTime，
 *     报文里没带的列一律写成 NULL。所以「编辑」必须以完整行为底：单号、申请人、申请时间、状态这
 *     四列表单里没有，也要原样回传（它们只在新增时由服务端生成，编辑时服务端不再兜底）。
 *     好在列表接口返回的就是实体全列，手上这行够用，不必为编辑再拉一次详情。
 *  3) 审批四列（approverId / approverName / approveTime / approveComment）只有 /change/{id}/approve
 *     会写，保存接口不碰，所以不用回传，也不会被整行覆盖抹掉。
 *  4) applyTime / approveTime 是 LocalDateTime，服务端 Jackson 只认 'yyyy-MM-dd HH:mm:ss'。
 *     界面从不自己造时间：一律把接口下发的原串原样带回去。草稿态 applyTime 为 null，提交时才写。
 *  5) 状态只有 draft / pending / approved / rejected。老组件里的「撤回」既没有字典值也没有接口，
 *     点下去是打一个不存在的 URL，已删除。draft→pending 走 POST /change/{id}/submit，
 *     pending→approved|rejected 走 POST /change/{id}/approve；这两个只动状态列，没有清列风险。
 *  6) 变更单只在草稿态可编辑/删除，口径与后端校验一致；已提交的只能走审批，避免绕过流程改内容。
 *  7) 文案：后端 decorateChange 会下发 changeTypeName / statusName，界面优先用它、本地字典兜底；
 *     NTag 配色后端拿不到，必须本地映射。
 *  8) 差异明细 diffList 只有 GET /change/detail/{id} 才返回，列表接口没有，所以「对比」要再拉一次详情；
 *     本表单没有差异行的录入口，历史数据多为空 —— 详情没有差异行时，回退展示主行的「原值 → 新值」，
 *     只用已有数据，不编造差异。
 *  9) amountChange 是 BigDecimal，全局序列化成字符串，api 层 toChange 已统一转成 number；
 *     changeNo 形如 BG20261105001。
 * 10) 相邻的任务/工单/结算 Tab 都是中文界面，这里原来的整片英文文案一并改齐。
 */
import { computed, h, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpace,
  NStatistic,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  AddOutline,
  CheckmarkCircleOutline,
  CloseCircleOutline,
  CreateOutline,
  DocumentTextOutline,
  EyeOutline,
  GitCompareOutline,
  PaperPlaneOutline,
  TrashOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import type { ChangeDiff, ChangeItem, ChangeStatus, ChangeType } from '../../types';
import { approveChange, deleteChange, fetchChangeDetail, fetchChangeList, saveChange, submitChange } from '../../api';

/** ========== Props ========== */

interface Props {
  /** 合同ID：详情路由 query.id 传入，是本 Tab 唯一的查询条件 */
  contractId: string;
  /**
   * 是否可编辑（新建/编辑/提交/审批/删除）
   * 20261105-chenweihua 默认值由 false 改为 true：父层通用分支只传 contract-id，
   * 留 false 会让「新建变更」永远点不到。
   */
  editable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  editable: true
});

/** ========== 常量定义 ========== */

/**
 * 变更类型字典（与后端 CHANGE_TYPE_NAMES 同文案）
 * 后端虽然也下发 changeTypeName，但配色只能本地定，索性文案也统一走这里，一处维护不漂移。
 */
const CHANGE_TYPE_MAP: Record<ChangeType, { label: string; color: string }> = {
  amount: { label: '金额变更', color: '#e6a23c' },
  period: { label: '工期变更', color: '#0088fe' },
  term: { label: '条款变更', color: '#67c23a' },
  party: { label: '主体变更', color: '#f56c6c' },
  other: { label: '其他变更', color: '#909399' }
};

/** 变更状态字典（后端没有 withdrawn，这里就不能留，否则类型对不上还多一个点不动的按钮） */
const CHANGE_STATUS_MAP: Record<
  ChangeStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  draft: { label: '草稿', type: 'default' },
  pending: { label: '待审批', type: 'warning' },
  approved: { label: '已通过', type: 'success' },
  rejected: { label: '已驳回', type: 'error' }
};

/** 变更类型下拉项：直接从字典生成，避免两处列表各写一遍 */
const CHANGE_TYPE_OPTIONS = (Object.keys(CHANGE_TYPE_MAP) as ChangeType[]).map(value => ({
  label: CHANGE_TYPE_MAP[value].label,
  value
}));

/** ========== 本地类型 ========== */

/**
 * 表单模型：只放用户真能填的列。
 * 单号/申请人/申请时间/状态不属于表单，编辑时从原行带回（见文件头第 2 条）。
 */
interface ChangeFormData {
  changeType: ChangeType;
  title: string;
  content: string;
  reason: string;
  originalValue: string;
  newValue: string;
  amountChange: number | null;
}

/**
 * 保存报文类型：直接取 api 层 saveChange 的入参，
 * 「哪些列必须齐」只在一处定义，前端改了字段，api 层签名不同步就会编译报错，
 * 而不是等运行时把后端列清成 NULL。
 */
type ChangeSaveBody = Parameters<typeof saveChange>[0];

/** 空表单 */
function emptyForm(): ChangeFormData {
  return {
    changeType: 'amount',
    title: '',
    content: '',
    reason: '',
    originalValue: '',
    newValue: '',
    amountChange: null
  };
}

/** ========== 小工具 ========== */

/** 千分位；后端 BigDecimal 下发的是字符串，这里只接已转好的 number */
function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '-';
  return value.toLocaleString(getLocale());
}

/** 接口给的是 'yyyy-MM-dd HH:mm:ss'，列表展示到分钟即可；空值统一 '-' */
function formatTime(value?: string | null): string {
  return value ? value.slice(0, 16) : '-';
}

/**
 * 金额变动的展示文本（带正负号，空值 '-'）。
 * 放在脚本里算而不是在模板里写三元：模板里 detailItem 是可空引用，
 * 同一个表达式访问两次属性拿不到非空收窄，容易招 vue-tsc 报错。
 */
function formatAmountChange(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '-';
  return `${value >= 0 ? '+' : ''}¥${formatNumber(value)}`;
}

/** ========== 响应式数据 ========== */

const message = useMessage();

/** 变更列表（本组件自持，父层不再传） */
const changeData = ref<ChangeItem[]>([]);

/** 列表加载中 */
const loading = ref(false);

/** 新建/编辑抽屉 */
const drawerVisible = ref(false);
const drawerTitle = ref('新建变更申请');
const saving = ref(false);
const formData = ref<ChangeFormData>(emptyForm());
/** 正在编辑的行：保存时用它补齐表单里没有的列，null 表示新建 */
const editingChange = ref<ChangeItem | null>(null);

/** 详情抽屉 */
const detailVisible = ref(false);
const detailItem = ref<ChangeItem | null>(null);

/** 对比抽屉（diffList 只在详情接口里，需二次拉取） */
const compareVisible = ref(false);
const compareLoading = ref(false);
const compareItem = ref<ChangeItem | null>(null);
const compareDiffs = ref<ChangeDiff[]>([]);

/** 审批抽屉 */
const approveVisible = ref(false);
const approveItem = ref<ChangeItem | null>(null);
const approveComment = ref('');
const approving = ref(false);

/**
 * 正在执行单行操作的变更ID
 * 只禁用当前行，不锁全表；同时防止重复点击把状态连推两格。
 */
const actionRowId = ref('');

/** ========== 计算属性 ========== */

/**
 * 顶部统计：从当前列表实时算，不再让父层传 stats。
 * 金额合计只累加「已通过」的变更 —— 待审批的还没生效，算进去会让数字骗人。
 */
const stats = computed(() => {
  let pendingCount = 0;
  let approvedCount = 0;
  let rejectedCount = 0;
  let totalAmountChange = 0;
  for (const item of changeData.value) {
    if (item.status === 'pending') pendingCount += 1;
    else if (item.status === 'approved') {
      approvedCount += 1;
      totalAmountChange += item.amountChange ?? 0;
    } else if (item.status === 'rejected') rejectedCount += 1;
  }
  return { pendingCount, approvedCount, rejectedCount, totalAmountChange };
});

/** 类型下拉：NSelect 的 value 是 string，这里包一层做 ChangeType 收窄，避免模板里写 as */
const changeTypeValue = computed<string>({
  get: () => formData.value.changeType,
  set: value => {
    formData.value.changeType = (value as ChangeType) ?? 'amount';
  }
});

/**
 * 对比抽屉要渲染的差异行。
 * 有 diffList 就用它；没有就回退成主行的「原值 → 新值」一行，
 * 两者都空则返回空数组，让界面显示“暂无差异”，绝不凭空造数。
 */
const displayDiffs = computed<ChangeDiff[]>(() => {
  if (compareDiffs.value.length) return compareDiffs.value;
  const item = compareItem.value;
  if (!item || (item.originalValue == null && item.newValue == null)) return [];
  return [
    {
      field: item.changeType,
      fieldName: CHANGE_TYPE_MAP[item.changeType]?.label ?? '变更内容',
      oldValue: item.originalValue ?? '-',
      newValue: item.newValue ?? '-'
    }
  ];
});

/** 对比抽屉金额提示的色调（金额变动为空时整块不渲染，所以这里只需判正负） */
const compareAmountTone = computed<'success' | 'error'>(() =>
  (compareItem.value?.amountChange ?? 0) >= 0 ? 'success' : 'error'
);

/** ========== 数据加载 ========== */

/** 抽屉里挂的是行引用，重拉列表后必须换成新数组里的同一行，否则详情/编辑会拿到旧数据 */
function rebind(row: ChangeItem | null): ChangeItem | null {
  if (!row) return null;
  return changeData.value.find(item => item.id === row.id) ?? null;
}

/**
 * 加载变更列表。
 * /change/{contractId} 没有分页参数，一次返回该合同全部变更，所以顶部统计直接由列表算。
 */
async function loadChangeList(): Promise<void> {
  const contractId = props.contractId;
  if (!contractId) {
    changeData.value = [];
    return;
  }
  loading.value = true;
  try {
    const res = await fetchChangeList(contractId);
    // 合同已经切走了，这份响应属于上一个合同，丢掉，别把两个合同的数据串成一张表
    if (props.contractId !== contractId) return;
    if (res.code === '0') {
      changeData.value = res.data ?? [];
      detailItem.value = rebind(detailItem.value);
      compareItem.value = rebind(compareItem.value);
      approveItem.value = rebind(approveItem.value);
      editingChange.value = rebind(editingChange.value);
    } else {
      message.error(res.message);
    }
  } finally {
    loading.value = false;
  }
}

// 一个触发口 cover「挂载」和「切换合同」两种时机，不再另写 onMounted
watch(
  () => props.contractId,
  () => void loadChangeList(),
  { immediate: true }
);

/** ========== 新建 / 编辑 ========== */

/** 打开新建抽屉 */
function openApplyDrawer() {
  drawerTitle.value = '新建变更申请';
  editingChange.value = null;
  formData.value = emptyForm();
  drawerVisible.value = true;
}

/** 打开编辑抽屉：列表行已是实体全列，直接回填，不必再拉详情 */
function openEditDrawer(item: ChangeItem) {
  drawerTitle.value = `编辑变更 ${item.changeNo}`;
  editingChange.value = item;
  formData.value = {
    changeType: item.changeType ?? 'other',
    title: item.title ?? '',
    content: item.content ?? '',
    reason: item.reason ?? '',
    originalValue: item.originalValue ?? '',
    newValue: item.newValue ?? '',
    amountChange: item.amountChange ?? null
  };
  drawerVisible.value = true;
}

/** 组装提交报文：编辑以原行为底把服务端生成的列补齐，新建让服务端自己生成 */
function buildChangeBody(): ChangeSaveBody {
  const base = editingChange.value;
  const form = formData.value;
  return {
    id: base?.id,
    contractId: props.contractId,
    // 以下 4 组列表单里没有，编辑时必须原样带回：整行覆盖漏一列就清一列（见文件头第 2 条）
    changeNo: base?.changeNo ?? '',
    status: base?.status ?? 'draft',
    applicantId: base?.applicantId ?? null,
    applicantName: base?.applicantName ?? null,
    applyTime: base?.applyTime ?? null,
    // 表单字段覆盖上去；空串一律转 null，别把空字符串写进库
    changeType: form.changeType,
    title: form.title.trim(),
    content: form.content.trim(),
    reason: form.reason.trim(),
    originalValue: form.originalValue.trim() || null,
    newValue: form.newValue.trim() || null,
    amountChange: form.amountChange
    // 不带 diffList：本次不动差异行（三态语义里的「不传=保留」）
  };
}

/** 保存变更（新建/编辑） */
async function handleSaveChange(): Promise<void> {
  if (!props.contractId) {
    message.error('缺少合同ID');
    return;
  }
  const form = formData.value;
  if (!form.title.trim()) {
    message.warning('请输入变更标题');
    return;
  }
  if (!form.content.trim()) {
    message.warning('请输入变更内容');
    return;
  }
  if (!form.reason.trim()) {
    message.warning('请输入变更原因');
    return;
  }
  const isEdit = Boolean(editingChange.value);
  saving.value = true;
  try {
    const res = await saveChange(buildChangeBody());
    if (res.code === '0') {
      drawerVisible.value = false;
      editingChange.value = null;
      message.success(isEdit ? '保存成功' : '变更申请已创建');
      await loadChangeList();
    } else {
      message.error(res.message);
    }
  } finally {
    saving.value = false;
  }
}

/** ========== 详情 / 对比 ========== */

/** 查看详情：列表行已经包含审批四列，不用再打接口 */
function openDetailDrawer(item: ChangeItem) {
  detailItem.value = item;
  detailVisible.value = true;
}

/**
 * 打开版本对比。
 * diffList 只有详情接口给，所以这里必须二次拉取；
 * 抽屉能在响应回来前被关掉/切换，await 之后要核对 id，避免把别的变更的差异灌进来。
 */
async function openCompareDrawer(item: ChangeItem): Promise<void> {
  compareItem.value = item;
  compareDiffs.value = [];
  compareVisible.value = true;
  compareLoading.value = true;
  try {
    const res = await fetchChangeDetail(item.id);
    if (compareItem.value?.id !== item.id) return;
    if (res.code === '0') {
      compareDiffs.value = res.data?.diffList ?? [];
    } else {
      message.error(res.message);
    }
  } finally {
    compareLoading.value = false;
  }
}

/** ========== 状态流转 ========== */

/**
 * 提交审批：POST /change/{id}/submit，只动状态与申请时间两列。
 * 提交后进入待审批、草稿不再可编辑，属于不可逆操作，所以界面上挂了二次确认。
 */
async function handleSubmitChange(item: ChangeItem): Promise<void> {
  actionRowId.value = item.id;
  try {
    const res = await submitChange(item.id);
    if (res.code === '0') {
      message.success('已提交审批');
      await loadChangeList();
    } else {
      message.error(res.message);
    }
  } finally {
    actionRowId.value = '';
  }
}

/** 打开审批抽屉 */
function openApproveDrawer(item: ChangeItem) {
  approveItem.value = item;
  approveComment.value = '';
  approveVisible.value = true;
}

/**
 * 审批：POST /change/{id}/approve，接口返回 R.ok()（data 为空），成功与否只看 code。
 * 并发下别人先审了、或这张单不在待审批态，后端直接抛「只有待审批的变更可以审批」，
 * 走 code != '0' 分支把原话显示出来即可，前端不必再判受影响行数。
 */
async function handleApprove(approved: boolean): Promise<void> {
  const item = approveItem.value;
  if (!item) return;
  const comment = approveComment.value.trim();
  if (!approved && !comment) {
    message.warning('驳回必须填写审批意见');
    return;
  }
  approving.value = true;
  try {
    const res = await approveChange(item.id, approved, comment);
    if (res.code === '0') {
      message.success(approved ? '已通过' : '已驳回');
      approveVisible.value = false;
      approveItem.value = null;
      await loadChangeList();
    } else {
      message.error(res.message);
    }
  } finally {
    approving.value = false;
  }
}

/** ========== 删除 ========== */

/** 删除变更：草稿/驳回态可删；成功后重拉列表，不做本地假删 */
async function handleDeleteChange(item: ChangeItem): Promise<void> {
  actionRowId.value = item.id;
  try {
    const res = await deleteChange(item.id);
    if (res.code === '0') {
      message.success('删除成功');
      if (detailItem.value?.id === item.id) detailVisible.value = false;
      if (compareItem.value?.id === item.id) compareVisible.value = false;
      if (editingChange.value?.id === item.id) drawerVisible.value = false;
      await loadChangeList();
    } else {
      message.error(res.message);
    }
  } finally {
    actionRowId.value = '';
  }
}

/** ========== 表格列定义 ========== */

const columns = computed<DataTableColumns<ChangeItem>>(() => [
  {
    title: '变更单号',
    key: 'changeNo',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '变更类型',
    key: 'changeType',
    width: 110,
    render(row) {
      const info = CHANGE_TYPE_MAP[row.changeType];
      if (!info) return h('span', row.changeTypeName || row.changeType || '-');
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          color: { color: `${info.color}20`, textColor: info.color }
        },
        { default: () => row.changeTypeName || info.label }
      );
    }
  },
  {
    title: '变更标题',
    key: 'title',
    minWidth: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    align: 'center',
    render(row) {
      const info = CHANGE_STATUS_MAP[row.status];
      return h(
        NTag,
        { type: info?.type ?? 'default', size: 'small', round: true },
        { default: () => row.statusName || info?.label || row.status }
      );
    }
  },
  {
    title: '申请人',
    key: 'applicantName',
    width: 100,
    ellipsis: { tooltip: true },
    render: row => row.applicantName || '-'
  },
  {
    title: '申请时间',
    key: 'applyTime',
    width: 140,
    render: row => formatTime(row.applyTime)
  },
  {
    title: '金额变动',
    key: 'amountChange',
    width: 130,
    align: 'right',
    render(row) {
      const value = row.amountChange;
      if (value === null || value === undefined || Number.isNaN(value)) return '-';
      return h('span', { style: { color: value >= 0 ? '#67c23a' : '#f56c6c' } }, formatAmountChange(value));
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: props.editable ? 260 : 130,
    fixed: 'right',
    render(row) {
      const busy = actionRowId.value === row.id;
      const actions: unknown[] = [
        h(
          NButton,
          { size: 'small', type: 'primary', text: true, onClick: () => openDetailDrawer(row) },
          {
            default: () => '查看',
            icon: () => h(NIcon, { component: EyeOutline, size: 14 })
          }
        ),
        h(
          NButton,
          { size: 'small', type: 'info', text: true, onClick: () => void openCompareDrawer(row) },
          {
            default: () => '对比',
            icon: () => h(NIcon, { component: GitCompareOutline, size: 14 })
          }
        )
      ];

      if (props.editable) {
        if (row.status === 'draft') {
          actions.push(
            h(
              NButton,
              {
                size: 'small',
                type: 'primary',
                text: true,
                disabled: busy,
                onClick: () => openEditDrawer(row)
              },
              {
                default: () => '编辑',
                icon: () => h(NIcon, { component: CreateOutline, size: 14 })
              }
            ),
            // 提交后不可撤回（后端没有撤回接口），所以挂二次确认
            h(
              NPopconfirm,
              { onPositiveClick: () => void handleSubmitChange(row) },
              {
                trigger: () =>
                  h(
                    NButton,
                    { size: 'small', type: 'warning', text: true, disabled: busy },
                    {
                      default: () => '提交',
                      icon: () => h(NIcon, { component: PaperPlaneOutline, size: 14 })
                    }
                  ),
                default: () => '提交后进入审批流程且不可撤回，确定提交？'
              }
            ),
            h(
              NPopconfirm,
              { onPositiveClick: () => void handleDeleteChange(row) },
              {
                trigger: () =>
                  h(
                    NButton,
                    { size: 'small', type: 'error', text: true, disabled: busy },
                    {
                      default: () => '删除',
                      icon: () => h(NIcon, { component: TrashOutline, size: 14 })
                    }
                  ),
                default: () => '确定删除该变更申请？'
              }
            )
          );
        } else if (row.status === 'pending') {
          actions.push(
            h(
              NButton,
              {
                size: 'small',
                type: 'success',
                text: true,
                disabled: busy,
                onClick: () => openApproveDrawer(row)
              },
              {
                default: () => '审批',
                icon: () => h(NIcon, { component: CheckmarkCircleOutline, size: 14 })
              }
            )
          );
        }
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);
</script>

<template>
  <div class="contract-change-tab">
    <!-- 变更统计 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="stats-grid">
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--pending">
          <NStatistic label="待审批" :value="stats.pendingCount">
            <template #prefix>
              <NIcon :component="DocumentTextOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--approved">
          <NStatistic label="已通过" :value="stats.approvedCount">
            <template #prefix>
              <NIcon :component="CheckmarkCircleOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--rejected">
          <NStatistic label="已驳回" :value="stats.rejectedCount">
            <template #prefix>
              <NIcon :component="CloseCircleOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--amount">
          <NStatistic label="已通过变更金额合计">
            <template #default>
              <span class="stat-value">
                <span class="stat-value__currency">¥</span>
                {{ formatNumber(stats.totalAmountChange) }}
              </span>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 操作栏 -->
    <div class="action-bar">
      <div class="action-bar__left">
        <NAlert type="info" :bordered="false" :show-icon="false">
          共 {{ changeData.length }} 条变更记录，仅草稿可编辑；提交后进入审批流程且不可撤回
        </NAlert>
      </div>
      <div class="action-bar__right">
        <NButton v-if="editable" type="primary" @click="openApplyDrawer">
          <template #icon>
            <NIcon :component="AddOutline" />
          </template>
          新建变更
        </NButton>
      </div>
    </div>

    <!-- 变更列表 -->
    <NCard :bordered="false" class="table-card">
      <NDataTable
        :columns="columns"
        :data="changeData"
        :loading="loading"
        :pagination="false"
        :row-key="(row: ChangeItem) => row.id"
        size="small"
        striped
        :scroll-x="1156"
      >
        <template #empty>
          <div />
        </template>
      </NDataTable>
      <NEmpty v-if="!loading && changeData.length === 0" description="暂无变更记录" class="empty-state">
        <template #extra>
          <NButton v-if="editable" size="small" type="primary" @click="openApplyDrawer">发起变更</NButton>
        </template>
      </NEmpty>
    </NCard>

    <!-- 新建/编辑变更抽屉 -->
    <NDrawer v-model:show="drawerVisible" :width="560">
      <NDrawerContent :title="drawerTitle" closable>
        <NForm :model="formData" label-placement="top">
          <NFormItem label="变更类型" required>
            <NSelect v-model:value="changeTypeValue" :options="CHANGE_TYPE_OPTIONS" />
          </NFormItem>

          <NFormItem label="变更标题" required>
            <NInput v-model:value="formData.title" placeholder="请输入变更标题" maxlength="100" show-count />
          </NFormItem>

          <NFormItem label="变更内容" required>
            <NInput
              v-model:value="formData.content"
              type="textarea"
              placeholder="请描述本次变更的具体内容"
              rows="4"
              maxlength="2000"
              show-count
            />
          </NFormItem>

          <NFormItem label="变更原因" required>
            <NInput
              v-model:value="formData.reason"
              type="textarea"
              placeholder="请说明变更原因"
              rows="3"
              maxlength="500"
              show-count
            />
          </NFormItem>

          <!-- 原值/新值：版本对比抽屉在没有字段级差异行时就回退展示这一对 -->
          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="变更前">
                <NInput v-model:value="formData.originalValue" placeholder="变更前的值" maxlength="200" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="变更后">
                <NInput v-model:value="formData.newValue" placeholder="变更后的值" maxlength="200" />
              </NFormItem>
            </NGi>
          </NGrid>

          <NFormItem label="金额变动（元）">
            <NInputNumber
              v-model:value="formData.amountChange"
              :precision="2"
              placeholder="增加填正数、减少填负数，非金额变更可留空"
              style="width: 100%"
            >
              <template #prefix>
                <span>¥</span>
              </template>
            </NInputNumber>
          </NFormItem>

          <NAlert type="info" :bordered="false">
            变更单号、申请人与申请时间由服务端生成，草稿提交审批后才会写入申请时间。
          </NAlert>
        </NForm>

        <template #footer>
          <div class="drawer-footer">
            <NButton @click="drawerVisible = false">取消</NButton>
            <NButton type="primary" :loading="saving" @click="handleSaveChange">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 变更详情抽屉 -->
    <NDrawer v-model:show="detailVisible" :width="620">
      <NDrawerContent title="变更详情" closable>
        <NDescriptions v-if="detailItem" :column="2" label-placement="left" bordered size="small">
          <NDescriptionsItem label="变更单号">{{ detailItem.changeNo || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="状态">
            <NTag :type="CHANGE_STATUS_MAP[detailItem.status]?.type ?? 'default'" size="small" round>
              {{ detailItem.statusName || CHANGE_STATUS_MAP[detailItem.status]?.label || detailItem.status }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="变更类型">
            {{ detailItem.changeTypeName || CHANGE_TYPE_MAP[detailItem.changeType]?.label || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="金额变动">{{ formatAmountChange(detailItem.amountChange) }}</NDescriptionsItem>
          <NDescriptionsItem label="变更标题" :span="2">{{ detailItem.title }}</NDescriptionsItem>
          <NDescriptionsItem label="变更前">{{ detailItem.originalValue || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="变更后">{{ detailItem.newValue || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="申请人">{{ detailItem.applicantName || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="申请时间">{{ formatTime(detailItem.applyTime) }}</NDescriptionsItem>
          <NDescriptionsItem label="审批人">{{ detailItem.approverName || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="审批时间">{{ formatTime(detailItem.approveTime) }}</NDescriptionsItem>
          <NDescriptionsItem label="审批意见" :span="2">{{ detailItem.approveComment || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="变更内容" :span="2">{{ detailItem.content || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="变更原因" :span="2">{{ detailItem.reason || '-' }}</NDescriptionsItem>
        </NDescriptions>

        <template #footer>
          <div class="drawer-footer">
            <NButton v-if="detailItem" @click="openCompareDrawer(detailItem)">版本对比</NButton>
            <NButton type="primary" @click="detailVisible = false">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 版本对比抽屉 -->
    <NDrawer v-model:show="compareVisible" :width="680">
      <NDrawerContent closable>
        <template #header>
          <div class="drawer-header">
            <NIcon :component="GitCompareOutline" :size="20" />
            <span>版本对比</span>
            <NTag v-if="compareItem" type="info" size="small">{{ compareItem?.changeNo }}</NTag>
          </div>
        </template>

        <div v-if="compareItem" class="compare-container">
          <NAlert type="info" :bordered="false">
            {{ compareItem?.title }}
          </NAlert>

          <div v-if="compareLoading" class="empty-state">正在加载差异明细…</div>

          <template v-else>
            <div class="compare-fields">
              <div v-for="diff in displayDiffs" :key="diff.field" class="compare-field">
                <span class="compare-field__label">{{ diff.fieldName }}</span>
                <div class="compare-card compare-card--before">
                  <div class="compare-field__value compare-field__value--old">{{ diff.oldValue || '-' }}</div>
                </div>
                <div class="compare-card compare-card--after">
                  <div class="compare-field__value compare-field__value--new">{{ diff.newValue || '-' }}</div>
                </div>
              </div>
            </div>

            <NEmpty v-if="displayDiffs.length === 0" description="该变更单没有记录差异字段" class="empty-state" />

            <!--
 20261105-chenweihua NAlert 只有 default / icon / header 三个插槽，没有 #alert：
                 原来写 <template #alert> 时这句标题连渲染都不渲染（vue-tsc 报 TS2339）。
                 改用组件自带的 title 属性，标题走 naive-ui 的 n-alert 标题样式。 
-->
            <NAlert v-if="compareItem?.amountChange" :type="compareAmountTone" :bordered="false" title="变更金额汇总">
              <div class="summary-content">
                <div class="summary-item">
                  <span class="summary-label">金额变动：</span>
                  <span>{{ formatAmountChange(compareItem?.amountChange) }}</span>
                </div>
              </div>
            </NAlert>

            <div class="summary-content">
              <div class="summary-item">
                <span class="summary-label">变更内容：</span>
                <span>{{ compareItem?.content || '-' }}</span>
              </div>
              <div class="summary-item">
                <span class="summary-label">变更原因：</span>
                <span>{{ compareItem?.reason || '-' }}</span>
              </div>
            </div>
          </template>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 审批抽屉 -->
    <NDrawer v-model:show="approveVisible" :width="480">
      <NDrawerContent closable>
        <template #header>
          <div class="drawer-header">
            <NIcon :component="CheckmarkCircleOutline" :size="20" />
            <span>变更审批</span>
            <NTag v-if="approveItem" type="warning" size="small">{{ approveItem?.changeNo }}</NTag>
          </div>
        </template>

        <div v-if="approveItem">
          <div class="summary-item">
            <span class="summary-label">变更标题：</span>
            <span>{{ approveItem.title }}</span>
          </div>
          <div class="summary-item">
            <span class="summary-label">变更类型：</span>
            <span>{{ approveItem.changeTypeName || CHANGE_TYPE_MAP[approveItem.changeType]?.label || '-' }}</span>
          </div>
          <div class="summary-item">
            <span class="summary-label">申请人：</span>
            <span>{{ approveItem.applicantName || '-' }}（{{ formatTime(approveItem.applyTime) }}提交）</span>
          </div>

          <div class="summary-item">
            <span class="summary-label">审批意见：</span>
          </div>
          <NInput
            v-model:value="approveComment"
            type="textarea"
            placeholder="请填写审批意见（驳回必填）"
            rows="4"
            maxlength="500"
            show-count
          />
        </div>

        <template #footer>
          <div class="drawer-footer">
            <NButton @click="approveVisible = false">取消</NButton>
            <NButton type="error" ghost :loading="approving" @click="handleApprove(false)">驳回</NButton>
            <NButton type="primary" :loading="approving" @click="handleApprove(true)">通过</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.contract-change-tab {
  padding: 16px;
}

/* Stats Grid */
.stats-grid {
  margin-bottom: 16px;
}

.stat-card {
  text-align: center;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-card--pending {
  background: linear-gradient(135deg, #fff9e6 0%, #fff3cc 100%);
  border-left: 3px solid #e6a23c;
}

.stat-card--approved {
  background: linear-gradient(135deg, #e6f7e9 0%, #d4edda 100%);
  border-left: 3px solid #67c23a;
}

.stat-card--rejected {
  background: linear-gradient(135deg, #fce8e8 0%, #f5c6c6 100%);
  border-left: 3px solid #f56c6c;
}

.stat-card--amount {
  background: linear-gradient(135deg, #e8f4fd 0%, #d0e8fc 100%);
  border-left: 3px solid rgb(var(--primary-color));
}

/* Action Bar */
.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 0 4px;
}

.action-bar__left {
  flex: 1;
}

.action-bar__right {
  flex-shrink: 0;
}

/* Table Card */
.table-card {
  border-radius: 8px;
}

.empty-state {
  padding: 48px 0;
}

/* Drawer Header */
.drawer-header {
  display: flex;
  align-items: center;
  font-weight: 600;
}

/* Drawer Footer */
.drawer-footer {
  padding: 16px;
  border-top: 1px solid var(--line-color);
}

/* Compare Container */
.compare-container {
  padding-bottom: 16px;
}

.compare-card {
  height: 100%;
  border-radius: 8px;
}

.compare-card--before {
  background: linear-gradient(180deg, #fff5f5 0%, #ffe8e8 100%);
  border: 1px solid #f5c6c6;
}

.compare-card--after {
  background: linear-gradient(180deg, #f0fdf4 0%, #dcfce7 100%);
  border: 1px solid #86efac;
}

.compare-fields {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.compare-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.compare-field__label {
  font-size: 12px;
  color: var(--text-2);
  font-weight: 500;
}

.compare-field__value {
  font-size: 14px;
  padding: 8px 12px;
  border-radius: 4px;
  font-weight: 500;
}

.compare-field__value--old {
  background: rgba(245, 108, 108, 0.1);
  color: #c45656;
  border: 1px dashed #f5c6c6;
}

.compare-field__value--new {
  background: rgba(103, 194, 58, 0.1);
  color: #4a8c2e;
  border: 1px dashed #86efac;
}

/* Summary Content */
.summary-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.summary-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.summary-label {
  width: 100px;
  color: var(--text-2);
  font-size: 13px;
}

/* Deep styles */
:deep(.n-card-header) {
  padding-bottom: 12px;
}

:deep(.n-statistic .n-statistic-value) {
  font-size: 24px;
  font-weight: 600;
}
</style>

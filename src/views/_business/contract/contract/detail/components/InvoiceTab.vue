<script setup lang="ts">
/**
 * 合同发票管理Tab组件
 *
 * 支持发票列表、开具发票、收到发票、发票认证、红冲管理、发票统计、关联核销
 */
import { computed, h, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDivider,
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
  // 20261105-chenweihua 需求6：删掉全文未被使用的 NP
  NPopconfirm,
  NPopover,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpace,
  NStatistic,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
// 20261105-chenweihua 需求6：同步去掉 TimeOutline / AlertCircleOutline —— 它们只出现在统计卡的
// <template #icon> 里，而 NStatistic 根本没有 icon 插槽（源码只认 default/label/prefix/suffix），
// 那段模板一个字都没渲染出来，等高改造要动统计卡，顺带把这两个不存在的图标声明一起清掉。
import { AddOutline, CreateOutline, ReceiptOutline } from '@vicons/ionicons5';
// 20261105-chenweihua 需求6：删掉 useI18n —— 本组件文案是硬编码中文，t() 全文一次都没调用过，
// 留着只会让人误以为这里走了语言包（真要走 i18n 时再引入，不在本次范围内）。
import { getLocale } from '@/utils/format';
// 20261104-chenweihua 改为真实接口：本组件此前在本文件内自写了 fetchInvoiceList / saveInvoice /
// deleteInvoice 三个同名 mock 函数（setTimeout 假延迟 + 写死四行数据 + inv_/temp_ 自造主键），
// 后端 /system/contract/invoice 一族已实现，路径与 api.ts 完全一致，这里直接复用 api.ts，
// 判据沿用合同各页面统一的 res.code === '0'（api.ts 的 request 已把响应封回 { code, message, data }）。
import { deleteInvoice, fetchInvoiceList, saveInvoice } from '../../api';
import type { InvoiceCertifyStatus, InvoiceItem, InvoiceType } from '../../types';

// ============ 类型定义 ============

/** 发票方向：与后端 sys_contract_invoice.type 的取值一致（issue-开票 receive-收票） */
type InvoiceCategory = 'issue' | 'receive';

// 20261104-chenweihua 行数据与发票种类一律用 types.ts 的真实契约类型（InvoiceItem / InvoiceType /
// InvoiceCertifyStatus）。本文件原先自写了一份同名 InvoiceItem，缺 contractId / createBy / createTime
// 三列，提交时补 contractId 就成了多余属性，故不再重复声明。

/** 发票表单数据 */
interface InvoiceFormData {
  id?: string;
  type: InvoiceCategory;
  invoiceType: InvoiceType;
  title: string;
  taxRate: number;
  amount: number;
  invoiceNo: string;
  invoiceDate: number | null;
  remark: string;
}

/**
 * 提交给后端的发票行
 *
 * 20261104-chenweihua 为什么不直接用 InvoiceItem：
 * 1) id —— 新增时前端没有主键（后端雪花ID由 @TableId(ASSIGN_ID) 生成），必须让该键缺席，
 *    绝不能自造 `temp_xxx` 之类的假 id（后端拿它 parse Long 会直接 400）。
 * 2) 三个日期 —— 后端 SysContractInvoice 是 LocalDate，JacksonConfig 注册了严格格式
 *    yyyy-MM-dd；空值必须传 null（字段整体覆盖式更新，set(null) 就是清空），
 *    传 '' 会因解析失败报 400，故这里比 InvoiceItem 放宽为 string | null。
 */
type InvoicePayload = Omit<InvoiceItem, 'id' | 'invoiceDate' | 'certifyDate' | 'redFlushDate'> & {
  id?: string;
  invoiceDate: string | null;
  certifyDate: string | null;
  redFlushDate: string | null;
};

/** 统计卡片数据 */
interface InvoiceStats {
  issuedTotal: number;
  issuedCount: number;
  receivedTotal: number;
  receivedCount: number;
  pendingCertifyCount: number;
  redFlushCount: number;
}

// ============ Props & Emits ============

interface Props {
  /** 合同ID */
  contractId: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

// ============ 状态 ============

const message = useMessage();

/** 发票列表（后端返回的全量，统计卡始终按它计算，不受筛选影响） */
const invoiceList = ref<InvoiceItem[]>([]);

/**
 * 列表的方向筛选条件（20261105-chenweihua 需求6）
 *
 * 为什么新增这个 ref 而不是复用 formData.type：
 * 原先浮层里点「仅开票」是把 formData.type 改掉再调 loadInvoiceList()，但
 * fetchInvoiceList(contractId) 的签名只吃 contractId，后端也不认 type 参数，
 * 于是筛选点了毫无反应（假筛选），还顺带把新增表单的默认方向给污染了。
 * 这里独立一份筛选态：'all' 是「全部」这一档（对应旧代码 formData.type = undefined! 的语义，
 * undefined 在联合类型上本就是靠 ! 硬压过去的，本地比较时 undefined 与 '' 还容易混）。
 */
const invoiceFilterType = ref<InvoiceCategory | 'all'>('all');

/** 加载状态 */
const loading = ref(false);

/** 分页状态 */
const pagination = ref({
  page: 1,
  pageSize: 10,
  itemCount: 0
});

/** 抽屉状态 */
const drawerVisible = ref(false);
const drawerTitle = ref('');
const isEdit = ref(false);

/**
 * 正在编辑的那一行原始数据（新增为 null）
 *
 * 20261104-chenweihua 为什么必须留底：后端 POST /system/contract/invoice 带 id 时是
 * 「整行覆盖」——updateInvoice 对每个列都显式 .set(...)，表单里没有的列（认证状态/认证日期/
 * 是否红冲/红冲日期/状态）一旦不传就会被写成 null，已认证的发票编辑一次就退回未认证。
 * 表单不回显这些字段，所以提交时从原始行原样带回。
 */
const editingInvoice = ref<InvoiceItem | null>(null);

/** 表单数据 */
const formData = ref<InvoiceFormData>({
  type: 'issue',
  invoiceType: 'normal',
  title: '',
  taxRate: 13,
  amount: 0,
  invoiceNo: '',
  invoiceDate: null,
  remark: ''
});

/**
 * 表单校验
 *
 * 20261105-chenweihua 需求6：message 全部中文化。required/type/trigger 一字未动——
 * trigger 决定 naive 何时重算校验，改了就会让「填完不blur就不报错」这类既有行为漂移。
 */
const formRules = {
  title: { required: true, message: '请输入发票抬头', trigger: 'blur' },
  amount: { required: true, type: 'number', message: '请输入发票金额', trigger: 'blur' },
  invoiceNo: { required: true, message: '请输入发票号码', trigger: 'blur' }
};

// ============ 选项配置 ============

/**
 * 发票种类选项
 *
 * 20261105-chenweihua 需求6：只把 label 换成中文，value 仍是后端存的 special / normal 英文码，
 * 提交链路（formData.invoiceType -> payload.invoiceType）完全不变，改 value 就是打接口。
 */
const invoiceTypeOptions = [
  { label: '增值税专用发票', value: 'special' },
  { label: '增值税普通发票', value: 'normal' }
];

/** 税率选项 */
const taxRateOptions = [
  { label: '0%', value: 0 },
  { label: '3%', value: 3 },
  { label: '5%', value: 5 },
  { label: '6%', value: 6 },
  { label: '9%', value: 9 },
  { label: '13%', value: 13 }
];

// ============ 计算属性 ============

/**
 * 统计卡片数据
 *
 * 20261105-chenweihua 需求6：口径按 invoiceList（后端返回的全量），不按筛选后的列表——
 * 统计卡是「这张合同一共开了多少、收了多少」，跟着筛选跳动会让用户以为数据变了。
 * 数据来源核查（需求6第5点）：api.ts 里发票只有 fetchInvoiceList / saveInvoice / deleteInvoice 三个函数，
 * GET /system/contract/invoice/{contractId} 返回的是明细数组，没有任何聚合字段（对比结算是有
 * /settlement/{contractId}/stats 的），所以开票总额/已收票/待认证/已红冲四个数全部由前端累加得出。
 */
const invoiceStats = computed<InvoiceStats>(() => {
  const issued = invoiceList.value.filter(item => item.type === 'issue');
  const received = invoiceList.value.filter(item => item.type === 'receive');

  return {
    issuedTotal: issued.reduce((sum, item) => sum + item.amount, 0),
    issuedCount: issued.length,
    receivedTotal: received.reduce((sum, item) => sum + item.amount, 0),
    receivedCount: received.length,
    pendingCertifyCount: received.filter(item => item.certifyStatus === 'pending').length,
    redFlushCount: invoiceList.value.filter(item => item.redFlushed).length
  };
});

/**
 * 表格实际渲染的数据：对已加载列表做本地过滤（20261105-chenweihua 需求6）
 *
 * 后端 /system/contract/invoice/{contractId} 只有路径参数、没有查询条件，接口不支持按方向筛，
 * 所以「塞参数重请求」这条路本来就走不通；列表是全量返回、分页也在前端做，
 * 在同一份数据上做一遍 filter 是零成本且行为一致的方案。'all' 直接复用原数组，不再拷贝一次。
 */
const filteredInvoiceList = computed<InvoiceItem[]>(() => {
  if (invoiceFilterType.value === 'all') return invoiceList.value;
  return invoiceList.value.filter(item => item.type === invoiceFilterType.value);
});

/** 当前筛选条件的中文名，直接回显在触发按钮上，省掉「点了不知道生效没」的困惑 */
const invoiceFilterLabel = computed(() => {
  const map: Record<InvoiceCategory | 'all', string> = { all: '全部', issue: '仅开票', receive: '仅收票' };
  return map[invoiceFilterType.value];
});

/** 空态文案：列表本来就没数据 vs 有数据但被筛没了，是两件不同的事，提示必须区分 */
const emptyDescription = computed(() => (invoiceList.value.length === 0 ? '暂无发票' : '没有符合筛选条件的发票'));

// ============ 日期格式转换 ============

/**
 * NDatePicker 的毫秒时间戳 -> 后端 LocalDate 要求的 'yyyy-MM-dd'
 *
 * 20261104-chenweihua 不能用 toISOString()：它给的是 UTC 的 'yyyy-MM-ddTHH:mm:ss.sssZ'，
 * 后端 LocalDate 反序列化按严格 yyyy-MM-dd 解析（JacksonConfig.DATE_FORMAT），
 * 提交直接 400；东八区零点用 toISOString 还会退成前一天。这里取本地日历字段。
 */
function tsToDateStr(ts: number | null): string | null {
  if (ts === null || ts === undefined) return null;
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * 服务端的 'yyyy-MM-dd' -> NDatePicker 需要的毫秒时间戳
 *
 * 20261104-chenweihua 先把 '-' 换成 '/'：'2026-04-15' 这种纯日期串在各引擎的时区口径不一致
 * （有的按 UTC、有的按本地），'2026/04/15' 一律按本地解析，回填后不会差一天；解析失败给 null，
 * 宁可让日期为空，也不把 NaN 塞进日期选择器。
 */
function dateStrToTs(s: string | null | undefined): number | null {
  if (!s) return null;
  const ts = new Date(s.replace(/-/g, '/')).getTime();
  return Number.isNaN(ts) ? null : ts;
}

// ============ 表格列定义 ============

/**
 * 20261105-chenweihua 需求6：列头与单元格枚举全部中文化。
 * 只改 title / NTag 的显示文字；key（后端字段名）与用来判断的 row.type、row.invoiceType、
 * row.certifyStatus、row.status 等英文码一个没动，比较分支照旧按英文码走。
 * 列宽保留原值：中文列头比英文短，只会出现富余，不会出现截断。
 */
const columns = computed<DataTableColumns<InvoiceItem>>(() => [
  {
    title: '发票方向',
    key: 'type',
    width: 90,
    align: 'center',
    render(row) {
      const isIssue = row.type === 'issue';
      return h(
        NTag,
        {
          type: isIssue ? 'info' : 'success',
          size: 'small',
          round: true
        },
        { default: () => (isIssue ? '开票' : '收票') }
      );
    }
  },
  {
    title: '发票种类',
    key: 'invoiceType',
    width: 100,
    align: 'center',
    render(row) {
      return h(
        NTag,
        {
          type: row.invoiceType === 'special' ? 'warning' : 'default',
          size: 'small',
          bordered: false
        },
        { default: () => (row.invoiceType === 'special' ? '专票' : '普票') }
      );
    }
  },
  {
    title: '发票抬头',
    key: 'title',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '税率',
    key: 'taxRate',
    width: 90,
    align: 'right',
    render(row) {
      return `${row.taxRate}%`;
    }
  },
  {
    title: '金额',
    key: 'amount',
    width: 120,
    align: 'right',
    render(row) {
      return `¥${row.amount.toLocaleString(getLocale())}`;
    }
  },
  {
    title: '税额',
    key: 'taxAmount',
    width: 100,
    align: 'right',
    render(row) {
      return `¥${row.taxAmount.toLocaleString(getLocale())}`;
    }
  },
  {
    title: '发票号码',
    key: 'invoiceNo',
    width: 130,
    ellipsis: { tooltip: true }
  },
  {
    title: '发票日期',
    key: 'invoiceDate',
    width: 110,
    render(row) {
      return row.invoiceDate || '-';
    }
  },
  {
    title: '认证状态',
    key: 'certifyStatus',
    width: 110,
    align: 'center',
    render(row) {
      // 键仍是后端英文码 pending/certified/rejected，只换 label；type（NTag 颜色）不动
      const statusMap: Record<
        InvoiceCertifyStatus,
        { label: string; type: 'default' | 'success' | 'warning' | 'error' }
      > = {
        pending: { label: '待认证', type: 'warning' },
        certified: { label: '已认证', type: 'success' },
        rejected: { label: '认证未通过', type: 'error' }
      };
      const status = statusMap[row.certifyStatus] || statusMap.pending;
      return h(
        NTag,
        {
          type: status.type,
          size: 'small',
          round: true
        },
        { default: () => status.label }
      );
    }
  },
  {
    title: '红冲',
    key: 'redFlushed',
    width: 90,
    align: 'center',
    render(row) {
      if (!row.redFlushed) return '-';
      return h(
        NTag,
        {
          type: 'error',
          size: 'small',
          round: true
        },
        { default: () => '已红冲' }
      );
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      return h(
        NTag,
        {
          type: row.status === 'completed' ? 'success' : 'info',
          size: 'small',
          bordered: false
        },
        { default: () => (row.status === 'completed' ? '已完成' : '未完成') }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    fixed: 'right',
    render(row) {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'small',
                type: 'primary',
                text: true,
                onClick: () => handleEdit(row)
              },
              { default: () => '编辑' }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(row)
              },
              {
                trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '删除' }),
                default: () => `确定删除发票「${row.invoiceNo || row.title}」吗？删除后不可恢复。`
              }
            )
          ]
        }
      );
    }
  }
]);

// ============ 方法 ============

/**
 * 加载发票列表（真实接口 GET /system/contract/invoice/{contractId}）
 *
 * 20261104-chenweihua 三条硬约定：
 * 1. contractId 为空（路由还没拿到 id / 无权限的合同）直接空列表返回，不发请求——
 *    后端路径正则是 /invoice/{contractId:\d+}，空串匹配不上，只会拿到 404 再弹一句看不懂的话。
 * 2. 成功判据是 res.code === '0'；api.ts 的 request 不抛异常，失败也返回信封，
 *    所以这里不需要 catch 编造英文文案，直接弹后端 message（如「合同不存在或已删除」）。
 * 3. 税率/金额/税额已由 api.ts 的 toInvoice 还原成 number（后端全局数字转字符串），
 *    统计卡 reduce 求和与 toLocaleString 才能正常工作。
 */
async function loadInvoiceList() {
  if (!props.contractId) {
    invoiceList.value = [];
    pagination.value.itemCount = 0;
    return;
  }
  loading.value = true;
  try {
    const res = await fetchInvoiceList(props.contractId);
    if (res.code === '0') {
      const data = res.data ?? [];
      invoiceList.value = data;
      pagination.value.itemCount = data.length;
      pagination.value.page = 1;
    } else {
      invoiceList.value = [];
      pagination.value.itemCount = 0;
      message.error(res.message);
    }
  } finally {
    loading.value = false;
  }
}

/**
 * 切换方向筛选（20261105-chenweihua 需求6：修「假筛选」）
 *
 * 原先三颗按钮的 @click 是 `formData.type = 'issue'; loadInvoiceList()`：
 * fetchInvoiceList 的入参只有 contractId，type 传不进去，请求回来还是全量，看着就是点了没反应；
 * 同时它还把新增表单的默认方向改了（下次打开抽屉方向被预选成上一次筛的那档）。
 * 改成只写本地筛选态并回到第一页——分页是前端分页，不回到第 1 页会出现
 * 「筛完只剩 2 条却停在第 5 页」的空表格。
 */
function setInvoiceFilter(type: InvoiceCategory | 'all') {
  invoiceFilterType.value = type;
  pagination.value.page = 1;
}

/** 打开新增抽屉 */
function handleAdd() {
  isEdit.value = false;
  // 20261104-chenweihua 新增没有主键，也不存在「上一行原始数据」，留底必须清空，
  // 否则会把上一次编辑行的认证状态/红冲标记写进新发票。
  editingInvoice.value = null;
  // 20261105-chenweihua 需求6：抽屉标题中文化
  drawerTitle.value = '新增发票';
  formData.value = {
    type: 'issue',
    invoiceType: 'normal',
    title: '',
    taxRate: 13,
    amount: 0,
    invoiceNo: '',
    invoiceDate: null,
    remark: ''
  };
  drawerVisible.value = true;
}

/**
 * 暴露给父层（详情页顶部「快捷操作」下拉，需求4）
 * <script setup> 默认全封闭，父层拿不到任何内部方法，必须显式 defineExpose。
 */
defineExpose({ handleAdd });

/** 打开编辑抽屉 */
function handleEdit(row: InvoiceItem) {
  isEdit.value = true;
  editingInvoice.value = row;
  // 20261105-chenweihua 需求6：抽屉标题中文化（handleAdd 同名改动，两档标题成对维护）
  drawerTitle.value = '编辑发票';
  formData.value = {
    // 20261104-chenweihua id 是后端雪花ID，全程按字符串传递，不做 Number()（会丢精度）
    id: row.id,
    type: row.type,
    invoiceType: row.invoiceType,
    title: row.title,
    taxRate: row.taxRate,
    amount: row.amount,
    invoiceNo: row.invoiceNo,
    invoiceDate: dateStrToTs(row.invoiceDate),
    remark: row.remark || ''
  };
  drawerVisible.value = true;
}

/** 删除发票（真实接口 DELETE /system/contract/invoice/{id}） */
async function handleDelete(row: InvoiceItem) {
  const res = await deleteInvoice(row.id);
  if (res.code !== '0') {
    message.error(res.message);
    return;
  }
  // 20261105-chenweihua 需求6：提示语中文化（失败分支弹的是后端 message，本就是中文，不动）
  message.success('发票删除成功');
  // 20261104-chenweihua 删完重新拉列表，不在本地 splice：后端是逻辑删除（@TableLogic del_flag），
  // 本地删一条会让「已删除」与表格行数短暂不一致，统计卡也会跟着算歪。
  await loadInvoiceList();
  emit('refresh');
}

/** 提交表单（真实接口 POST /system/contract/invoice：无 id 新增，有 id 整行覆盖） */
async function handleSubmit() {
  // 20261104-chenweihua contractId 必填：后端 requireContract 先判空再查合同是否存在，
  // 缺失直接抛「缺少合同ID」，这里提前拦下，省一次无意义的往返。
  if (!props.contractId) {
    message.error('缺少合同ID');
    return;
  }

  const origin = editingInvoice.value;
  const payload: InvoicePayload = {
    // 新增不传 id（后端雪花生成）；编辑必须带上原 id，否则后端按新增插一条重复行
    id: formData.value.id,
    contractId: props.contractId,
    type: formData.value.type,
    invoiceType: formData.value.invoiceType,
    title: formData.value.title,
    taxRate: formData.value.taxRate,
    amount: formData.value.amount,
    // 20261104-chenweihua 税额后端不计算，由前端按「价税合计拆税」公式落库，与表单展示同源
    taxAmount: calculatedTaxAmount.value,
    invoiceNo: formData.value.invoiceNo,
    invoiceDate: tsToDateStr(formData.value.invoiceDate),
    remark: formData.value.remark,
    // 表单里没有以下四列，编辑时原样带回（整行覆盖），新增时给后端认可的默认值
    certifyStatus: origin?.certifyStatus ?? 'pending',
    certifyDate: origin?.certifyDate || null,
    redFlushed: origin?.redFlushed ?? false,
    redFlushDate: origin?.redFlushDate || null,
    status: origin?.status ?? 'pending'
  };

  // types.ts 把三个日期声明为 string（后端实际可空），提交用 null 更贴合契约，故在此收敛
  const res = await saveInvoice(payload as InvoiceItem);
  if (res.code !== '0') {
    message.error(res.message);
    return;
  }
  // 20261105-chenweihua 需求6：提示语中文化；isEdit 判定与后端整行覆盖语义无关，保持原样
  message.success(isEdit.value ? '发票修改成功' : '发票新增成功');
  drawerVisible.value = false;
  // 20261104-chenweihua 新增的主键只有后端知道，成功必须重新拉列表，不能本地 push 自造对象
  await loadInvoiceList();
  emit('refresh');
}

/** 分页变化 */
function handlePageChange(page: number) {
  pagination.value.page = page;
}

function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  pagination.value.page = 1;
}

/** 计算税额 */
const calculatedTaxAmount = computed(() => {
  if (!formData.value.amount || !formData.value.taxRate) return 0;
  return Math.round(((formData.value.amount * formData.value.taxRate) / (100 + formData.value.taxRate)) * 100) / 100;
});

// ============ 初始化 ============

// 20261104-chenweihua immediate 覆盖「组件挂载即按 contractId 拉一次」，
// 同时合同详情路由参数变化（在同一组件里切合同）会自动重新拉取；
// contractId 为空时 loadInvoiceList 内部已直接返回空列表，不会发请求。
watch(() => props.contractId, loadInvoiceList, { immediate: true });
</script>

<template>
  <div class="invoice-tab">
    <!--
 20261105-chenweihua 需求6：四张统计卡全部中文化 + 等高。
 等高的做法（不靠编数据）：四张卡一律走「label + value + suffix」同一结构，suffix 一律是张数/单位，
 再由下面的 CSS 把 suffix 从内联 span 变成独立一行。原先只有前两张带 suffix，后两张天然少一行内容，
 高度差就是这么来的；而 suffix 内联时会不会折行完全取决于数字位数和卡片宽度，高度不可控。
 待认证 / 已红冲 两张卡原本的 <template #icon> 已删：NStatistic 压根没有 icon 插槽（源码只认
 default/label/prefix/suffix），那段模板从未渲染出任何东西；配套的 .text-warning / .text-error
 引用的 --n-warning-color / --n-error-color 在 NIcon、NCard 的主题变量上也不存在，等于双重死代码。
-->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="invoice-stats mb-4">
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="开票金额" :value="invoiceStats.issuedTotal">
            <template #suffix>
              <NText depth="3">{{ invoiceStats.issuedCount }} 张</NText>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="收票金额" :value="invoiceStats.receivedTotal">
            <template #suffix>
              <NText depth="3">{{ invoiceStats.receivedCount }} 张</NText>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="待认证" :value="invoiceStats.pendingCertifyCount">
            <template #suffix>
              <NText depth="3">张</NText>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="已红冲" :value="invoiceStats.redFlushCount">
            <template #suffix>
              <NText depth="3">张</NText>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <!-- Action Bar -->
    <div class="mb-4 flex items-center justify-between">
      <NSpace>
        <NPopover trigger="hover">
          <!--
 20261105-chenweihua 触发元素必须放进 #trigger 具名插槽：原先和浮层内容一起平铺在默认插槽里，
               NPopover 取不到 trigger，每次渲染抛 [naive/getFirstSlotVNode]: slot[trigger] is empty，
               并连带抛 [vueuc/follower]: slot[default] should have exactly one child（联调实测各 12 条）。 
-->
          <template #trigger>
            <NButton size="small">筛选：{{ invoiceFilterLabel }}</NButton>
          </template>
          <!--
 20261105-chenweihua 需求6：三颗按钮改调 setInvoiceFilter 做本地过滤。
 原来写的是 formData.type = 'issue' 再 loadInvoiceList()：接口只吃 contractId，type 传不进去，
 点了等于重新拉一遍全量（假筛选），还顺手把新增表单的默认方向给污染了。
 现在筛选态与表单态彻底分开，当前生效的那一档用实心色标出来，用户一眼能看出筛了什么。
-->
          <NSpace vertical>
            <NButton
              size="small"
              :type="invoiceFilterType === 'issue' ? 'info' : 'default'"
              @click="setInvoiceFilter('issue')"
            >
              仅开票
            </NButton>
            <NButton
              size="small"
              :type="invoiceFilterType === 'receive' ? 'success' : 'default'"
              @click="setInvoiceFilter('receive')"
            >
              仅收票
            </NButton>
            <NButton
              size="small"
              :type="invoiceFilterType === 'all' ? 'primary' : 'default'"
              @click="setInvoiceFilter('all')"
            >
              全部
            </NButton>
          </NSpace>
        </NPopover>
      </NSpace>

      <NButton type="primary" @click="handleAdd">
        <template #icon>
          <NIcon :component="AddOutline" aria-hidden="true" />
        </template>
        <!-- 20261105-chenweihua 需求6：按钮文案中文化；handleAdd 方法名不能改，父页面快捷操作按它调 -->
        新增发票
      </NButton>
    </div>

    <!-- Invoice Table -->
    <NCard :bordered="false" size="small">
      <NDataTable
        :columns="columns"
        :data="filteredInvoiceList"
        :loading="loading"
        :pagination="{
          page: pagination.page,
          pageSize: pagination.pageSize,
          pageSizes: [10, 20, 50],
          showSizePicker: true,
          showQuickJumper: true
        }"
        :row-key="(row: InvoiceItem) => row.id"
        striped
        size="small"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />

      <!--
 20261105-chenweihua 需求6：空态中文化，并把判定改成筛后的列表——
 只看 invoiceList 的话，「有数据但被筛空」时表格是空的却又不给空态，用户以为页面坏了。
-->
      <NEmpty v-if="!loading && filteredInvoiceList.length === 0" :description="emptyDescription" class="mt-4" />
    </NCard>

    <!-- Add/Edit Drawer -->
    <NDrawer v-model:show="drawerVisible" :width="480" :mask-closable="false">
      <NDrawerContent :title="drawerTitle" closable>
        <template #header>
          <NSpace vertical :size="0">
            <NText strong>{{ drawerTitle }}</NText>
            <NText depth="3" style="font-size: 12px">合同编号：{{ contractId }}</NText>
          </NSpace>
        </template>

        <NForm
          ref="formRef"
          :model="formData"
          :rules="formRules"
          label-placement="top"
          require-mark-placement="right-hanging"
        >
          <!--
 20261105-chenweihua 需求6：抽屉表单全部字段标签/占位文案中文化。
 label 只影响显示；path（校验字段名）、v-model 绑定的 formData 属性、radio 的 value="issue|receive"
 都是与后端对齐的契约，一律没动，提交出去的还是原来那套英文码。
-->
          <!-- 发票方向 -->
          <NFormItem label="发票方向">
            <NRadioGroup v-model:value="formData.type" name="invoiceCategory">
              <NRadioButton value="issue">
                <NSpace align="center" :size="4">
                  <NIcon :component="CreateOutline" aria-hidden="true" />
                  <span>开出发票</span>
                </NSpace>
              </NRadioButton>
              <NRadioButton value="receive">
                <NSpace align="center" :size="4">
                  <NIcon :component="ReceiptOutline" aria-hidden="true" />
                  <span>收到发票</span>
                </NSpace>
              </NRadioButton>
            </NRadioGroup>
          </NFormItem>

          <!-- 发票种类 -->
          <NFormItem label="发票种类">
            <NSelect v-model:value="formData.invoiceType" :options="invoiceTypeOptions" placeholder="请选择发票种类" />
          </NFormItem>

          <!-- 发票抬头 -->
          <NFormItem label="发票抬头" path="title">
            <NInput v-model:value="formData.title" placeholder="请输入发票抬头" maxlength="200" show-count />
          </NFormItem>

          <!-- 税率与金额 -->
          <NGrid :cols="2" :x-gap="12">
            <NGi>
              <NFormItem label="税率" path="taxRate">
                <NSelect v-model:value="formData.taxRate" :options="taxRateOptions" placeholder="请选择税率" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="金额（含税）" path="amount">
                <NInputNumber
                  v-model:value="formData.amount"
                  :min="0"
                  :precision="2"
                  placeholder="请输入发票金额"
                  style="width: 100%"
                >
                  <template #suffix>¥</template>
                </NInputNumber>
              </NFormItem>
            </NGi>
          </NGrid>

          <!-- 按「价税合计拆税」实时算出的税额，只读展示 -->
          <NFormItem label="税额（自动计算）">
            <NInput :value="`¥${calculatedTaxAmount.toLocaleString(getLocale())}`" disabled>
              <template #suffix>¥</template>
            </NInput>
          </NFormItem>

          <NDivider />

          <!-- 发票号码 -->
          <NFormItem label="发票号码" path="invoiceNo">
            <NInput v-model:value="formData.invoiceNo" placeholder="请输入发票号码" maxlength="50" />
          </NFormItem>

          <!-- 发票日期：绑定值仍是 NDatePicker 的毫秒时间戳，提交前由 tsToDateStr 转 yyyy-MM-dd -->
          <NFormItem label="发票日期">
            <NDatePicker
              v-model:value="formData.invoiceDate"
              type="date"
              style="width: 100%"
              placeholder="请选择发票日期"
              clearable
            />
          </NFormItem>

          <!-- 备注 -->
          <NFormItem label="备注">
            <NInput
              v-model:value="formData.remark"
              type="textarea"
              placeholder="请输入备注"
              :rows="3"
              maxlength="500"
              show-count
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="drawerVisible = false">取消</NButton>
            <NButton type="primary" @click="handleSubmit">保存</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Floating Add Button (Mobile) -->
    <div class="floating-add-btn">
      <NButton circle type="primary" size="large" @click="handleAdd">
        <template #icon>
          <NIcon :component="AddOutline" aria-hidden="true" />
        </template>
      </NButton>
    </div>
  </div>
</template>

<style scoped>
.invoice-tab {
  padding: 0;
}

.mb-4 {
  margin-bottom: 16px;
}

.mt-4 {
  margin-top: 16px;
}

.flex {
  display: flex;
}

.justify-between {
  justify-content: space-between;
}

.items-center {
  align-items: center;
}

/*
 20261105-chenweihua 需求6：四张统计卡等高。
 NStatistic 的 suffix 默认是与数值同排的内联 span——带不带 suffix、suffix 会不会被窄卡片挤到
 折行，都直接改变卡片高度，所以「两张带两张不带」才会一高一矮。这里统一把 suffix 变成独立一行
 并锁死行高，四张卡的内容结构一律是 标签 / 数值 / 张数，高度必然相等，不需要靠编数据去凑。
 末行的 overflow 三件套是兜底：万一极窄视口下数值加单位超宽，宁可省略号也不让文字溢出卡片。
 原先的 .text-warning / .text-error 一并删除：它们只服务那段从未渲染的 #icon 模板，
 且引用的 --n-warning-color / --n-error-color 在 NIcon、NCard 的主题变量里并不存在，本就是空规则。
*/
.invoice-stats :deep(.n-statistic-value__suffix) {
  display: block;
  margin: 2px 0 0;
  overflow: hidden;
  font-size: 12px;
  line-height: 16px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

:deep(.n-card-header) {
  padding-bottom: 8px;
}

:deep(.n-statistic .n-statistic-value) {
  font-size: 20px;
}

.floating-add-btn {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 100;
  display: none;
}

@media (max-width: 768px) {
  .floating-add-btn {
    display: block;
  }
}
</style>

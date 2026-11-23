<script setup lang="ts">
/**
 * 合同范本库Tab组件
 *
 * 功能说明：
 * 1. 范本管理 - 模板上传、分类、标签
 * 2. 范本分类 - 采购合同/销售合同/服务合同/租赁合同等
 * 3. 条款库 - 常用条款片段管理
 * 4. 变量替换 - 模板变量（{{partyA}}、{{amount}}等）
 * 5. 预览编辑 - 在线预览和编辑模板
 * 6. 版本管理 - 模板版本控制
 * 7. 范本使用统计 - 使用次数、修改频率
 * 8. 一键生成 - 基于范本快速创建合同
 */
import { computed, h, ref } from 'vue';
// 20261105-chenweihua 同 ContractLifecycleTab：h(NIcon, { component: DocumentTextOutline })
// 是脚本层引用，未导入即 ReferenceError。
import {
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputGroup,
  NModal,
  NPopconfirm,
  NScrollbar,
  NSelect,
  NSpace,
  NSplit,
  NStatistic,
  NSwitch,
  NTag,
  NText,
  NTooltip,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, SelectOption } from 'naive-ui';
import {
  AddOutline,
  ChevronForwardOutline,
  CopyOutline,
  CreateOutline,
  DocumentTextOutline,
  DownloadOutline,
  EyeOutline,
  FolderOutline,
  PricetagsOutline,
  RefreshOutline,
  RocketOutline,
  SearchOutline,
  StatsChartOutline
} from '@vicons/ionicons5';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
/** ========== 类型定义 ========== */

/**
 * 范本分类枚举
 */
type TemplateCategory = 'purchase' | 'sale' | 'service' | 'lease' | 'investment' | 'labor' | 'other';

/**
 * 范本状态枚举
 */
type TemplateStatus = 'draft' | 'published' | 'archived';

/**
 * 变量类型枚举
 */
type VariableType = 'text' | 'number' | 'date' | 'select';

/**
 * 范本变量
 */
interface TemplateVariable {
  /** 变量键名 */
  key: string;
  /** 显示标签 */
  label: string;
  /** 变量类型 */
  type: VariableType;
  /** 是否必填 */
  required: boolean;
  /** 默认值 */
  defaultValue?: string;
  /** 选项列表（select类型用） */
  options?: string[];
}

/**
 * 合同范本
 */
interface ContractTemplate {
  /** 范本ID */
  id: string;
  /** 范本名称 */
  name: string;
  /** 分类编码 */
  category: TemplateCategory;
  /** 分类名称 */
  categoryName: string;
  /** 范本内容 */
  content: string;
  /** 变量列表 */
  variables: TemplateVariable[];
  /** 标签列表 */
  tags: string[];
  /** 版本号 */
  version: number;
  /** 使用次数 */
  useCount: number;
  /** 最后使用时间 */
  lastUseTime?: string;
  /** 创建时间 */
  createTime: string;
  /** 更新时间 */
  updateTime: string;
  /** 状态 */
  status: TemplateStatus;
}

/**
 * 范本分类树节点
 */
interface CategoryTreeNode {
  /** 分类编码 */
  value: TemplateCategory | 'all';
  /** 分类名称 */
  label: string;
  /** 子分类 */
  children?: CategoryTreeNode[];
  /** 是否禁用 */
  disabled?: boolean;
}

/**
 * 范本统计
 */
interface TemplateStats {
  /** 范本总数 */
  totalCount: number;
  /** 使用总次数 */
  totalUseCount: number;
  /** 本月新增 */
  monthlyNew: number;
}

/**
 * 条款片段
 */
interface ClauseItem {
  /** 条款ID */
  id: string;
  /** 条款标题 */
  title: string;
  /** 条款内容 */
  content: string;
  /** 分类 */
  category: string;
  /** 使用次数 */
  useCount: number;
}

const props = withDefaults(defineProps<Props>(), {
  contractId: '',
  loading: false
});

const emit = defineEmits<{
  (e: 'use', template: ContractTemplate): void;
  (e: 'create', category?: TemplateCategory): void;
  (e: 'edit', template: ContractTemplate): void;
  (e: 'delete', template: ContractTemplate): void;
  (e: 'refresh'): void;
}>();

/** ========== 常量定义 ========== */

/**
 * 分类映射
 */
const CATEGORY_MAP: Record<TemplateCategory, { label: string; color: string }> = {
  purchase: { label: '采购合同', color: '#0088fe' },
  sale: { label: '销售合同', color: '#67c23a' },
  service: { label: '服务合同', color: '#9b59b6' },
  lease: { label: '租赁合同', color: '#e6a23c' },
  investment: { label: '投资合同', color: '#f56c6c' },
  labor: { label: '劳动合同', color: '#1abc9c' },
  other: { label: '其他合同', color: '#909399' }
};

/**
 * 状态映射
 */
const STATUS_MAP: Record<
  TemplateStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  draft: { label: '草稿', type: 'default' },
  published: { label: '已发布', type: 'success' },
  archived: { label: '已归档', type: 'warning' }
};

/**
 * 分类选项（用于下拉选择）
 */
const CATEGORY_OPTIONS: SelectOption[] = [
  { label: '采购合同', value: 'purchase' },
  { label: '销售合同', value: 'sale' },
  { label: '服务合同', value: 'service' },
  { label: '租赁合同', value: 'lease' },
  { label: '投资合同', value: 'investment' },
  { label: '劳动合同', value: 'labor' },
  { label: '其他合同', value: 'other' }
];

/**
 * 状态选项（用于下拉选择）
 */
const STATUS_OPTIONS: SelectOption[] = [
  { label: '草稿', value: 'draft' },
  { label: '已发布', value: 'published' },
  { label: '已归档', value: 'archived' }
];

/** ========== Props & Emits ========== */

interface Props {
  /** 合同ID */
  contractId?: string;
  /** 加载状态 */
  loading?: boolean;
}

const message = useMessage();

/** ========== 响应式数据 ========== */

/** 范本列表 */
const templateList = ref<ContractTemplate[]>([]);

/** 范本统计 */
const stats = ref<TemplateStats>({
  totalCount: 0,
  totalUseCount: 0,
  monthlyNew: 0
});

/** 分类树数据 */
const categoryTreeData = computed<CategoryTreeNode[]>(() => [
  { value: 'all', label: '全部范本' },
  ...Object.entries(CATEGORY_MAP).map(([value, { label }]) => ({
    value: value as TemplateCategory,
    label,
    children: []
  }))
]);

/** 当前选中分类 */
const selectedCategory = ref<TemplateCategory | 'all'>('all');

/** 搜索关键词 */
const searchKeyword = ref('');

/** 预览抽屉 */
const previewDrawerVisible = ref(false);
const previewTemplate = ref<ContractTemplate | null>(null);

/** 变量填写值 */
const variableValues = ref<Record<string, string>>({});

/** 编辑抽屉 */
const editDrawerVisible = ref(false);
const editTemplate = ref<ContractTemplate | null>(null);

/** 条款库抽屉 */
const clauseDrawerVisible = ref(false);
const clauseList = ref<ClauseItem[]>([]);

/** 新建弹窗 */
const createModalVisible = ref(false);
const createFormData = ref({
  name: '',
  category: 'purchase' as TemplateCategory,
  content: '',
  tags: [] as string[]
});

/** ========== 计算属性 ========== */

/** 过滤后的范本列表 */
const filteredTemplateList = computed(() => {
  let result = templateList.value;

  // 按分类过滤
  if (selectedCategory.value !== 'all') {
    result = result.filter(t => t.category === selectedCategory.value);
  }

  // 按关键词过滤
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    result = result.filter(
      t =>
        t.name.toLowerCase().includes(keyword) ||
        t.tags.some(tag => tag.toLowerCase().includes(keyword)) ||
        t.categoryName.toLowerCase().includes(keyword)
    );
  }

  return result;
});

/** 各分类数量统计 */
const categoryStats = computed(() => {
  const statsMap: Record<string, number> = { all: templateList.value.length };
  templateList.value.forEach(t => {
    statsMap[t.category] = (statsMap[t.category] || 0) + 1;
  });
  return statsMap;
});

/** 渲染后的预览内容 */
const renderedContent = computed(() => {
  if (!previewTemplate.value) return '';
  let content = previewTemplate.value.content;

  previewTemplate.value.variables.forEach(variable => {
    const value = variableValues.value[variable.key] || variable.defaultValue || `{{${variable.key}}}`;
    const regex = new RegExp(`\\{\\{${variable.key}\\}\\}`, 'g');
    content = content.replace(regex, value);
  });

  return content;
});

/** ========== 表格列定义 ========== */

const columns: DataTableColumns<ContractTemplate> = [
  {
    title: '范本名称',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true },
    render(row) {
      return h('div', { class: 'template-name-cell' }, [
        h(NIcon, { component: DocumentTextOutline, size: 16, depth: 3 }),
        h('span', { style: { marginLeft: '8px' } }, row.name)
      ]);
    }
  },
  {
    title: '分类',
    key: 'category',
    width: 100,
    align: 'center',
    render(row) {
      const info = CATEGORY_MAP[row.category] || CATEGORY_MAP.other;
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: `${info.color}20`, color: info.color }
        },
        { default: () => row.categoryName || info.label }
      );
    }
  },
  {
    title: '标签',
    key: 'tags',
    width: 180,
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () =>
            row.tags
              .slice(0, 3)
              .map(tag => h(NTag, { size: 'tiny', type: 'info', bordered: false }, { default: () => tag }))
              .concat(
                row.tags.length > 3
                  ? [h('span', { style: { fontSize: '12px', color: '#999' } }, `+${row.tags.length - 3}`)]
                  : []
              )
        }
      );
    }
  },
  {
    title: '变量数',
    key: 'variableCount',
    width: 80,
    align: 'center',
    render(row) {
      return h(NBadge, { value: row.variables.length, type: 'info', showZero: true });
    }
  },
  {
    title: '版本',
    key: 'version',
    width: 70,
    align: 'center',
    render(row) {
      return h('span', { style: { color: '#666' } }, `v${row.version}`);
    }
  },
  {
    title: '使用次数',
    key: 'useCount',
    width: 90,
    align: 'center',
    render(row) {
      // 20261105-chenweihua NTooltip 必须用 { trigger, default } 两个「函数插槽」：
      // 原先把触发元素作为 h() 的第 4 个参数传入，而 h 只有 (type, props, children) 三个业务参数，
      // 第 4 个参数会被当成 patchFlag，于是触发元素被整体丢弃、只剩 default。
      // 后果是控制台每行报一次 [Vue warn] Non-function value encountered for default slot
      // （联调实测：合同范本库表格 6 行共 6 条），且 tooltip 永远弹不出来。
      return h(NTooltip, null, {
        trigger: () =>
          h('span', { style: { cursor: 'pointer', color: row.useCount > 0 ? '#0088fe' : '#999' } }, row.useCount),
        default: () => (row.lastUseTime ? `最后使用: ${row.lastUseTime.substring(0, 10)}` : '从未使用')
      });
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    align: 'center',
    render(row) {
      const info = STATUS_MAP[row.status];
      return h(
        NTag,
        {
          size: 'small',
          type: info.type,
          round: true
        },
        { default: () => info.label }
      );
    }
  },
  {
    title: '更新时间',
    key: 'updateTime',
    width: 120,
    render(row) {
      return row.updateTime ? row.updateTime.substring(0, 10) : '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      const actions: Array<ReturnType<typeof h>> = [];

      // 预览
      actions.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            text: true,
            onClick: () => openPreview(row)
          },
          { default: () => '预览' }
        )
      );

      // 编辑
      actions.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'info',
            text: true,
            onClick: () => openEdit(row)
          },
          { default: () => '编辑' }
        )
      );

      // 一键使用
      actions.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'success',
            text: true,
            onClick: () => handleUse(row)
          },
          { default: () => '使用' }
        )
      );

      // 删除
      actions.push(
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDelete(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '删除' }),
            default: () => '确定删除该范本?'
          }
        )
      );

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
];

/** ========== 方法 ========== */

/** 加载数据 */
async function loadData() {
  // 模拟加载数据
  templateList.value = generateMockTemplates();
  stats.value = {
    totalCount: templateList.value.length,
    totalUseCount: templateList.value.reduce((sum, t) => sum + t.useCount, 0),
    monthlyNew: Math.floor(Math.random() * 10) + 3
  };
}

/** 生成模拟数据 */
function generateMockTemplates(): ContractTemplate[] {
  const templates: ContractTemplate[] = [
    {
      id: '1',
      name: '标准采购合同模板',
      category: 'purchase',
      categoryName: '采购合同',
      content: `采购合同

甲方（采购方）：{{partyA}}
乙方（供应方）：{{partyB}}

一、商品信息
1. 商品名称：{{productName}}
2. 商品规格：{{specification}}
3. 采购数量：{{quantity}} {{unit}}
4. 单价：{{unitPrice}}元
5. 总价：{{totalAmount}}元

二、交货信息
1. 交货地点：{{deliveryAddress}}
2. 交货日期：{{deliveryDate}}

三、付款方式
{{paymentMethod}}

四、质量标准
{{qualityStandard}}

五、违约责任
{{breachResponsibility}}

甲方（盖章）：__________  乙方（盖章）：__________
日期：{{signDate}}`,
      variables: [
        { key: 'partyA', label: '甲方名称', type: 'text', required: true },
        { key: 'partyB', label: '乙方名称', type: 'text', required: true },
        { key: 'productName', label: '商品名称', type: 'text', required: true },
        { key: 'specification', label: '规格型号', type: 'text', required: false },
        { key: 'quantity', label: '采购数量', type: 'number', required: true },
        { key: 'unit', label: '单位', type: 'select', required: true, options: ['个', '件', '套', '箱', '吨'] },
        { key: 'unitPrice', label: '单价', type: 'number', required: true },
        { key: 'totalAmount', label: '总价', type: 'number', required: true },
        { key: 'deliveryAddress', label: '交货地址', type: 'text', required: true },
        { key: 'deliveryDate', label: '交货日期', type: 'date', required: true },
        {
          key: 'paymentMethod',
          label: '付款方式',
          type: 'select',
          required: true,
          options: ['一次性付款', '分期付款', '预付30%']
        },
        { key: 'qualityStandard', label: '质量标准', type: 'text', required: false },
        { key: 'breachResponsibility', label: '违约责任', type: 'text', required: false },
        { key: 'signDate', label: '签订日期', type: 'date', required: true }
      ],
      tags: ['标准', '常用', '采购'],
      version: 3,
      useCount: 156,
      lastUseTime: '2026-04-20T10:30:00Z',
      createTime: '2025-06-15T08:00:00Z',
      updateTime: '2026-04-18T14:22:00Z',
      status: 'published'
    },
    {
      id: '2',
      name: '软件开发服务合同',
      category: 'service',
      categoryName: '服务合同',
      content: `软件开发服务合同

甲方（委托方）：{{partyA}}
乙方（服务方）：{{partyB}}

一、项目信息
1. 项目名称：{{projectName}}
2. 项目周期：{{projectCycle}}
3. 开发费用：{{developmentCost}}元

二、服务内容
{{serviceContent}}

三、交付成果
{{deliverables}}

四、知识产权
{{intellectualProperty}}

五、保密条款
{{confidentiality}}

甲方：__________  乙方：__________
日期：{{signDate}}`,
      variables: [
        { key: 'partyA', label: '甲方名称', type: 'text', required: true },
        { key: 'partyB', label: '乙方名称', type: 'text', required: true },
        { key: 'projectName', label: '项目名称', type: 'text', required: true },
        { key: 'projectCycle', label: '项目周期', type: 'text', required: true },
        { key: 'developmentCost', label: '开发费用', type: 'number', required: true },
        { key: 'serviceContent', label: '服务内容', type: 'text', required: true },
        { key: 'deliverables', label: '交付成果', type: 'text', required: true },
        { key: 'intellectualProperty', label: '知识产权约定', type: 'text', required: false },
        { key: 'confidentiality', label: '保密条款', type: 'text', required: false },
        { key: 'signDate', label: '签订日期', type: 'date', required: true }
      ],
      tags: ['软件', 'IT服务', '开发'],
      version: 2,
      useCount: 89,
      lastUseTime: '2026-04-22T16:45:00Z',
      createTime: '2025-08-20T10:00:00Z',
      updateTime: '2026-04-10T09:15:00Z',
      status: 'published'
    },
    {
      id: '3',
      name: '商铺租赁合同',
      category: 'lease',
      categoryName: '租赁合同',
      content: `商铺租赁合同

甲方（出租方）：{{partyA}}
乙方（承租方）：{{partyB}}

一、租赁物信息
1. 商铺地址：{{propertyAddress}}
2. 建筑面积：{{buildingArea}}平方米
3. 用途：{{usage}}

二、租赁期限
1. 起租日期：{{startDate}}
2. 租赁期限：{{leaseTerm}}年

三、租金及支付
1. 租金：{{monthlyRent}}元/月
2. 支付方式：{{paymentMethod}}
3. 押金：{{deposit}}元

四、双方权利义务
{{rightsObligations}}

甲方：__________  乙方：__________
日期：{{signDate}}`,
      variables: [
        { key: 'partyA', label: '出租方', type: 'text', required: true },
        { key: 'partyB', label: '承租方', type: 'text', required: true },
        { key: 'propertyAddress', label: '商铺地址', type: 'text', required: true },
        { key: 'buildingArea', label: '建筑面积', type: 'number', required: true },
        { key: 'usage', label: '用途', type: 'text', required: true },
        { key: 'startDate', label: '起租日期', type: 'date', required: true },
        { key: 'leaseTerm', label: '租赁期限(年)', type: 'number', required: true },
        { key: 'monthlyRent', label: '月租金', type: 'number', required: true },
        { key: 'paymentMethod', label: '支付方式', type: 'select', required: true, options: ['月付', '季付', '年付'] },
        { key: 'deposit', label: '押金', type: 'number', required: true },
        { key: 'rightsObligations', label: '权责约定', type: 'text', required: false },
        { key: 'signDate', label: '签订日期', type: 'date', required: true }
      ],
      tags: ['商铺', '租赁', '房地产'],
      version: 1,
      useCount: 45,
      lastUseTime: '2026-04-15T11:20:00Z',
      createTime: '2026-01-10T08:30:00Z',
      updateTime: '2026-01-10T08:30:00Z',
      status: 'published'
    },
    {
      id: '4',
      name: '产品销售合同（标准版）',
      category: 'sale',
      categoryName: '销售合同',
      content: `产品销售合同

甲方（卖方）：{{partyA}}
乙方（买方）：{{partyB}}

一、产品信息
1. 产品名称：{{productName}}
2. 型号规格：{{specification}}
3. 数量：{{quantity}}
4. 单价：{{unitPrice}}元
5. 合同金额：{{totalAmount}}元（含税）

二、质量标准
{{qualityStandard}}

三、交货条款
1. 交货地点：{{deliveryAddress}}
2. 交货日期：{{deliveryDate}}
3. 运输方式：{{shippingMethod}}

四、付款条款
{{paymentTerms}}

甲方：__________  乙方：__________
日期：{{signDate}}`,
      variables: [
        { key: 'partyA', label: '卖方', type: 'text', required: true },
        { key: 'partyB', label: '买方', type: 'text', required: true },
        { key: 'productName', label: '产品名称', type: 'text', required: true },
        { key: 'specification', label: '规格型号', type: 'text', required: false },
        { key: 'quantity', label: '数量', type: 'number', required: true },
        { key: 'unitPrice', label: '单价', type: 'number', required: true },
        { key: 'totalAmount', label: '合同金额', type: 'number', required: true },
        { key: 'qualityStandard', label: '质量标准', type: 'text', required: false },
        { key: 'deliveryAddress', label: '交货地点', type: 'text', required: true },
        { key: 'deliveryDate', label: '交货日期', type: 'date', required: true },
        {
          key: 'shippingMethod',
          label: '运输方式',
          type: 'select',
          required: true,
          options: ['快递', '物流', '自提', '送货上门']
        },
        { key: 'paymentTerms', label: '付款条款', type: 'text', required: true },
        { key: 'signDate', label: '签订日期', type: 'date', required: true }
      ],
      tags: ['标准版', '销售', '常用'],
      version: 4,
      useCount: 234,
      lastUseTime: '2026-04-24T09:00:00Z',
      createTime: '2025-03-05T12:00:00Z',
      updateTime: '2026-04-20T16:30:00Z',
      status: 'published'
    },
    {
      id: '5',
      name: '劳动合同（标准版）',
      category: 'labor',
      categoryName: '劳动合同',
      content: `劳动合同

甲方（用人单位）：{{partyA}}
乙方（劳动者）：{{partyB}}

一、基本信息
1. 姓名：{{employeeName}}
2. 身份证号：{{idNumber}}
3. 联系电话：{{phone}}
4. 职位：{{position}}
5. 部门：{{department}}

二、合同期限
1. 合同类型：{{contractType}}
2. 起始日期：{{startDate}}
3. 结束日期：{{endDate}}

三、工作内容与地点
{{workContent}}

四、薪酬福利
1. 月薪：{{monthlySalary}}元
2. 试用期月薪：{{probationSalary}}元
3. 试用期：{{probationPeriod}}个月

五、社会保险
{{socialInsurance}}

甲方：__________  乙方：__________
日期：{{signDate}}`,
      variables: [
        { key: 'partyA', label: '用人单位', type: 'text', required: true },
        { key: 'partyB', label: '劳动者', type: 'text', required: true },
        { key: 'employeeName', label: '员工姓名', type: 'text', required: true },
        { key: 'idNumber', label: '身份证号', type: 'text', required: true },
        { key: 'phone', label: '联系电话', type: 'text', required: true },
        { key: 'position', label: '职位', type: 'text', required: true },
        { key: 'department', label: '部门', type: 'text', required: true },
        {
          key: 'contractType',
          label: '合同类型',
          type: 'select',
          required: true,
          options: ['固定期限', '无固定期限', '以完成一定任务为期限']
        },
        { key: 'startDate', label: '起始日期', type: 'date', required: true },
        { key: 'endDate', label: '结束日期', type: 'date', required: false },
        { key: 'workContent', label: '工作内容与地点', type: 'text', required: false },
        { key: 'monthlySalary', label: '月薪', type: 'number', required: true },
        { key: 'probationSalary', label: '试用期月薪', type: 'number', required: true },
        { key: 'probationPeriod', label: '试用期(月)', type: 'number', required: true },
        { key: 'socialInsurance', label: '社保约定', type: 'text', required: false },
        { key: 'signDate', label: '签订日期', type: 'date', required: true }
      ],
      tags: ['HR', '人事', '标准版'],
      version: 2,
      useCount: 178,
      lastUseTime: '2026-04-23T14:30:00Z',
      createTime: '2025-05-18T09:00:00Z',
      updateTime: '2026-03-15T11:45:00Z',
      status: 'published'
    },
    {
      id: '6',
      name: '投资合作协议（草稿）',
      category: 'investment',
      categoryName: '投资合同',
      content: `投资合作协议

甲方（投资方）：{{partyA}}
乙方（被投资方）：{{partyB}}

一、投资信息
1. 投资金额：{{investmentAmount}}元
2. 持股比例：{{shareRatio}}%
3. 投资日期：{{investmentDate}}

二、估值条款
{{valuationClause}}

三、退出机制
{{exitMechanism}}

甲方：__________  乙方：__________
日期：{{signDate}}`,
      variables: [
        { key: 'partyA', label: '投资方', type: 'text', required: true },
        { key: 'partyB', label: '被投资方', type: 'text', required: true },
        { key: 'investmentAmount', label: '投资金额', type: 'number', required: true },
        { key: 'shareRatio', label: '持股比例', type: 'number', required: true },
        { key: 'investmentDate', label: '投资日期', type: 'date', required: true },
        { key: 'valuationClause', label: '估值条款', type: 'text', required: false },
        { key: 'exitMechanism', label: '退出机制', type: 'text', required: false },
        { key: 'signDate', label: '签订日期', type: 'date', required: true }
      ],
      tags: ['投资', '股权', '待完善'],
      version: 1,
      useCount: 12,
      createTime: '2026-04-01T10:00:00Z',
      updateTime: '2026-04-01T10:00:00Z',
      status: 'draft'
    }
  ];

  return templates;
}

/** 打开预览抽屉 */
function openPreview(template: ContractTemplate) {
  previewTemplate.value = template;
  // 初始化变量值
  variableValues.value = {};
  template.variables.forEach(v => {
    variableValues.value[v.key] = v.defaultValue || '';
  });
  previewDrawerVisible.value = true;
}

/** 关闭预览抽屉 */
function closePreviewDrawer() {
  previewDrawerVisible.value = false;
  previewTemplate.value = null;
  variableValues.value = {};
}

/** 打开编辑抽屉 */
function openEdit(template: ContractTemplate) {
  editTemplate.value = { ...template };
  editDrawerVisible.value = true;
}

/** 关闭编辑抽屉 */
function closeEditDrawer() {
  editDrawerVisible.value = false;
  editTemplate.value = null;
}

/** 打开条款库 */
function openClauseDrawer() {
  // 模拟条款数据
  clauseList.value = [
    {
      id: 'c1',
      title: '知识产权归属',
      content: '本合同项下乙方完成的所有成果，包括但不限于源代码、设计文档、技术方案等，其知识产权归甲方所有。',
      category: '知识产权',
      useCount: 89
    },
    {
      id: 'c2',
      title: '保密义务',
      content: '双方应对在合作过程中知悉的对方商业秘密负有保密义务，未经对方书面同意，不得向任何第三方披露。',
      category: '保密',
      useCount: 156
    },
    {
      id: 'c3',
      title: '违约金条款',
      content: '若一方违反本合同约定的任何条款，守约方有权要求违约方支付合同总金额20%的违约金。',
      category: '违约',
      useCount: 234
    },
    {
      id: 'c4',
      title: '不可抗力',
      content: '因地震、台风、战争、政府行为等不可抗力因素导致本合同无法履行的，受影响方应及时通知对方，双方协商解决。',
      category: '免责',
      useCount: 178
    },
    {
      id: 'c5',
      title: '争议解决',
      content: '本合同在履行过程中如发生争议，双方应友好协商解决；协商不成的，提交甲方所在地人民法院管辖。',
      category: '争议',
      useCount: 312
    }
  ];
  clauseDrawerVisible.value = true;
}

/** 关闭条款库 */
function closeClauseDrawer() {
  clauseDrawerVisible.value = false;
}

/** 使用范本 */
function handleUse(template: ContractTemplate) {
  emit('use', template);
  message.success(`已选择范本"${template.name}"，即将创建合同`);
}

/** 删除范本 */
function handleDelete(template: ContractTemplate) {
  const index = templateList.value.findIndex(t => t.id === template.id);
  if (index > -1) {
    templateList.value.splice(index, 1);
    message.success('范本已删除');
    emit('delete', template);
  }
}

/** 刷新数据 */
function handleRefresh() {
  loadData();
  emit('refresh');
  message.success('数据已刷新');
}

/** 处理分类切换 */
function handleCategoryChange(value: TemplateCategory | 'all') {
  selectedCategory.value = value;
}

/** 复制范本内容 */
function copyContent() {
  if (previewTemplate.value) {
    navigator.clipboard.writeText(renderedContent.value);
    message.success('内容已复制到剪贴板');
  }
}

/** 导出范本 */
function exportTemplate() {
  if (previewTemplate.value) {
    const blob = new Blob([previewTemplate.value.content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${previewTemplate.value.name}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    message.success('范本已导出');
  }
}

/** 初始化 */
loadData();
</script>

<template>
  <div class="contract-template-tab">
    <!-- 统计卡片 -->
    <NGrid :cols="3" :x-gap="16" :y-gap="16" class="stats-grid">
      <NGi>
        <NCard class="stat-card stat-templates">
          <div class="stat-content">
            <div class="stat-label">范本总数</div>
            <div class="stat-value">{{ stats.totalCount }}</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="DocumentTextOutline" :size="36" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-uses">
          <div class="stat-content">
            <div class="stat-label">使用次数</div>
            <div class="stat-value primary">{{ stats.totalUseCount }}</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="RocketOutline" :size="36" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-new">
          <div class="stat-content">
            <div class="stat-label">本月新增</div>
            <div class="stat-value success">+{{ stats.monthlyNew }}</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="AddOutline" :size="36" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 主内容区域 -->
    <NCard :bordered="false" class="main-card">
      <NSplit direction="horizontal" :default-size="220" :min="180" :max="280">
        <!-- 左侧分类列表 -->
        <template #1>
          <div class="category-panel">
            <div class="panel-header">
              <NIcon :component="FolderOutline" :size="16" aria-hidden="true" />
              <span>范本分类</span>
            </div>
            <NScrollbar>
              <div class="category-list">
                <div
                  v-for="item in categoryTreeData"
                  :key="item.value"
                  class="category-item"
                  :class="{ active: selectedCategory === item.value }"
                  role="button"
                  tabindex="0"
                  @click="handleCategoryChange(item.value as TemplateCategory | 'all')"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="category-name">{{ item.label }}</span>
                  <span class="category-count">{{ categoryStats[item.value] || 0 }}</span>
                </div>
              </div>
            </NScrollbar>

            <NDivider />

            <!-- 条款库入口 -->
            <div
              class="clause-entry"
              role="button"
              tabindex="0"
              @click="openClauseDrawer"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NIcon :component="PricetagsOutline" :size="16" aria-hidden="true" />
              <span>条款库</span>
              <NIcon :component="ChevronForwardOutline" :size="14" aria-hidden="true" />
            </div>
          </div>
        </template>

        <!-- 右侧范本列表 -->
        <template #2>
          <div class="template-panel">
            <!-- 工具栏 -->
            <div class="toolbar">
              <NInputGroup>
                <NInput v-model:value="searchKeyword" placeholder="搜索范本..." clearable style="width: 200px">
                  <template #prefix>
                    <NIcon :component="SearchOutline" aria-hidden="true" />
                  </template>
                </NInput>
              </NInputGroup>

              <NSpace>
                <NButton size="small" @click="handleRefresh">
                  <template #icon>
                    <NIcon :component="RefreshOutline" aria-hidden="true" />
                  </template>
                  刷新
                </NButton>
                <NButton size="small" type="primary" @click="createModalVisible = true">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  新建范本
                </NButton>
              </NSpace>
            </div>

            <!-- 范本列表 -->
            <NDataTable
              :columns="columns"
              :data="filteredTemplateList"
              :loading="loading"
              :pagination="false"
              :row-key="(row: ContractTemplate) => row.id"
              striped
              size="small"
            />

            <NEmpty v-if="filteredTemplateList.length === 0 && !loading" description="暂无范本" />
          </div>
        </template>
      </NSplit>
    </NCard>

    <!-- 预览抽屉 -->
    <NDrawer
      v-model:show="previewDrawerVisible"
      :width="900"
      placement="right"
      @update:show="(val: boolean) => !val && closePreviewDrawer()"
    >
      <NDrawerContent title="范本预览" closable>
        <template v-if="previewTemplate">
          <NSplit direction="horizontal" :default-size="350" :min="280" :max="450">
            <!-- 左侧变量填写 -->
            <template #1>
              <div class="variable-panel">
                <div class="panel-title">
                  <NIcon :component="CreateOutline" :size="16" aria-hidden="true" />
                  <span>填写变量</span>
                </div>

                <NScrollbar>
                  <div class="variable-form">
                    <div v-for="variable in previewTemplate.variables" :key="variable.key" class="variable-item">
                      <div class="variable-label">
                        {{ variable.label }}
                        <span v-if="variable.required" class="required">*</span>
                      </div>

                      <NInput
                        v-if="variable.type === 'text'"
                        v-model:value="variableValues[variable.key]"
                        :placeholder="`请输入${variable.label}`"
                        size="small"
                      />

                      <NInputNumber
                        v-else-if="variable.type === 'number'"
                        v-model:value="variableValues[variable.key] as unknown as number"
                        :placeholder="`请输入${variable.label}`"
                        size="small"
                        style="width: 100%"
                      />

                      <NInput
                        v-else-if="variable.type === 'date'"
                        v-model:value="variableValues[variable.key]"
                        type="date"
                        size="small"
                      />

                      <NSelect
                        v-else-if="variable.type === 'select'"
                        v-model:value="variableValues[variable.key]"
                        :options="(variable.options || []).map(opt => ({ label: opt, value: opt }))"
                        :placeholder="`请选择${variable.label}`"
                        size="small"
                        clearable
                      />
                    </div>
                  </div>
                </NScrollbar>
              </div>
            </template>

            <!-- 右侧预览 -->
            <template #2>
              <div class="preview-panel">
                <div class="panel-title">
                  <NIcon :component="EyeOutline" :size="16" aria-hidden="true" />
                  <span>预览效果</span>
                  <NSpace class="panel-actions">
                    <NTooltip>
                      <template #trigger>
                        <NButton size="tiny" quaternary circle @click="copyContent">
                          <template #icon>
                            <NIcon :component="CopyOutline" aria-hidden="true" />
                          </template>
                        </NButton>
                      </template>
                      <span>复制内容</span>
                    </NTooltip>
                    <NTooltip>
                      <template #trigger>
                        <NButton size="tiny" quaternary circle @click="exportTemplate">
                          <template #icon>
                            <NIcon :component="DownloadOutline" aria-hidden="true" />
                          </template>
                        </NButton>
                      </template>
                      <span>导出范本</span>
                    </NTooltip>
                  </NSpace>
                </div>

                <NScrollbar>
                  <div
                    class="preview-content"
                    v-html="sanitizeRichTextHtml(renderedContent.replace(/\n/g, '<br>'))"
                  ></div>
                </NScrollbar>
              </div>
            </template>
          </NSplit>
        </template>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="closePreviewDrawer">取消</NButton>
            <NButton type="primary" @click="handleUse(previewTemplate!)">
              <template #icon>
                <NIcon :component="RocketOutline" aria-hidden="true" />
              </template>
              使用此范本
            </NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 条款库抽屉 -->
    <NDrawer
      v-model:show="clauseDrawerVisible"
      :width="500"
      placement="right"
      @update:show="(val: boolean) => !val && closeClauseDrawer()"
    >
      <NDrawerContent title="条款库" closable>
        <div class="clause-list">
          <div v-for="clause in clauseList" :key="clause.id" class="clause-item">
            <div class="clause-header">
              <span class="clause-title">{{ clause.title }}</span>
              <NTag size="small" type="info">{{ clause.category }}</NTag>
            </div>
            <div class="clause-content">{{ clause.content }}</div>
            <div class="clause-footer">
              <span class="use-count">
                <NIcon :component="StatsChartOutline" :size="12" aria-hidden="true" />
                使用 {{ clause.useCount }} 次
              </span>
              <NButton
                size="tiny"
                quaternary
                @click="
                  () => {
                    navigator.clipboard.writeText(clause.content);
                    message.success('已复制');
                  }
                "
              >
                <template #icon>
                  <NIcon :component="CopyOutline" :size="14" aria-hidden="true" />
                </template>
                复制
              </NButton>
            </div>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.contract-template-tab {
  padding: 16px;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 统计卡片 */
.stats-grid {
  flex-shrink: 0;
}

.stat-card {
  position: relative;
  overflow: hidden;
}

.stat-card :deep(.n-card__content) {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
}

.stat-content {
  flex: 1;
}

.stat-label {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 8px;
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
  color: var(--text-1);
}

.stat-value.primary {
  color: rgb(var(--primary-color));
}

.stat-value.success {
  color: #67c23a;
}

.stat-icon {
  opacity: 0.5;
}

.stat-templates .stat-icon {
  color: rgb(var(--primary-color));
}

.stat-uses .stat-icon {
  color: #9b59b6;
}

.stat-new .stat-icon {
  color: #67c23a;
}

/* 主内容卡片 */
.main-card {
  flex: 1;
  min-height: 0;
}

/* 分类面板 */
.category-panel {
  height: 100%;
  padding: 12px;
  display: flex;
  flex-direction: column;
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
}

.category-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.category-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.category-item:hover {
  background: var(--surface-bg-color);
}

.category-item.active {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}

.category-name {
  font-size: 13px;
}

.category-count {
  font-size: 12px;
  color: var(--text-3);
  background: var(--surface-bg-color);
  padding: 2px 8px;
  border-radius: 10px;
}

.category-item.active .category-count {
  background: #0088fe20;
  color: rgb(var(--primary-color));
}

/* 条款库入口 */
.clause-entry {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--surface-bg-color);
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  color: var(--text-2);
  font-size: 13px;
}

.clause-entry:hover {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}

.clause-entry span {
  flex: 1;
}

/* 范本面板 */
.template-panel {
  height: 100%;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-shrink: 0;
}

.template-name-cell {
  display: flex;
  align-items: center;
}

/* 变量面板 */
.variable-panel {
  height: 100%;
  padding: 12px;
  display: flex;
  flex-direction: column;
}

.panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
  flex-shrink: 0;
}

.panel-actions {
  margin-left: auto;
}

.variable-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-right: 8px;
}

.variable-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.variable-label {
  font-size: 12px;
  color: var(--text-2);
}

.required {
  color: #f56c6c;
  margin-left: 2px;
}

/* 预览面板 */
.preview-panel {
  height: 100%;
  padding: 12px;
  display: flex;
  flex-direction: column;
}

.preview-content {
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-1);
  white-space: pre-wrap;
  word-break: break-word;
  padding-right: 8px;
}

/* 条款列表 */
.clause-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.clause-item {
  padding: 12px;
  background: var(--fill-2);
  border-radius: 8px;
  border: 1px solid var(--line-color);
}

.clause-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.clause-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.clause-content {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.6;
  margin-bottom: 8px;
}

.clause-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.use-count {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-3);
}
</style>

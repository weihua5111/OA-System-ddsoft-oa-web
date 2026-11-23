<script setup lang="ts">
/**
 * CRM客户产品管理页面
 * @author chenweihua
 * @date 2026-04-22
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { getLocale } from '@/utils/format';
import { demoMode } from '../demo/mode';

// ==================== 类型定义 ====================

type ProductCategory = 'software' | 'hardware' | 'service' | 'solution' | 'other';
type ProductUnit = '套' | '个' | '台' | '年' | '月';
type ProductStatus = 'active' | 'inactive';

interface Product {
  id: string;
  productName: string;
  productCode: string;
  category: ProductCategory;
  unit: ProductUnit;
  standardPrice: number;
  vipPrice: number;
  costPrice: number;
  stock: number;
  soldCount: number;
  description: string;
  features: string[];
  applicableIndustries: string[];
  status: ProductStatus;
  createTime: string;
  updateTime: string;
}

defineOptions({ name: 'CrmProduct' });

const message = useMessage();
const dialog = useDialog();

// ==================== 常量定义 ====================

const categoryOptions = [
  { label: '软件产品', value: 'software' },
  { label: '硬件产品', value: 'hardware' },
  { label: '服务产品', value: 'service' },
  { label: '解决方案', value: 'solution' },
  { label: '其他产品', value: 'other' }
];

const unitOptions = [
  { label: '套', value: '套' },
  { label: '个', value: '个' },
  { label: '台', value: '台' },
  { label: '年', value: '年' },
  { label: '月', value: '月' }
];

const statusOptions = [
  { label: '启用', value: 'active' },
  { label: '禁用', value: 'inactive' }
];

const industryOptions = [
  { label: '信息技术', value: '信息技术' },
  { label: '制造业', value: '制造业' },
  { label: '金融', value: '金融' },
  { label: '医疗', value: '医疗' },
  { label: '教育', value: '教育' },
  { label: '房地产', value: '房地产' },
  { label: '批发零售', value: '批发零售' },
  { label: '其他', value: '其他' }
];

const categoryLabels: Record<ProductCategory, string> = {
  software: '软件产品',
  hardware: '硬件产品',
  service: '服务产品',
  solution: '解决方案',
  other: '其他产品'
};

const categoryColors: Record<ProductCategory, string> = {
  software: '#3b82f6',
  hardware: '#f59e0b',
  service: '#22c55e',
  solution: '#8b5cf6',
  other: '#6b7280'
};

const statusColors: Record<ProductStatus, { bg: string; text: string; label: string }> = {
  active: { bg: '#22c55e20', text: '#22c55e', label: '启用' },
  inactive: { bg: '#ef444420', text: '#ef4444', label: '禁用' }
};

// ==================== Mock 数据 ====================

const mockProducts: Product[] = [
  {
    id: 'p001',
    productName: '企业CRM管理系统',
    productCode: 'CRM-ENT-001',
    category: 'software',
    unit: '套',
    standardPrice: 88000,
    vipPrice: 68000,
    costPrice: 35000,
    stock: 999,
    soldCount: 156,
    description: '面向中大型企业的客户关系管理解决方案，支持全流程销售管理、营销自动化、客户服务等功能。',
    features: ['全流程销售管理', '营销自动化', '多渠道客户跟进', '数据分析报表', '移动端支持', 'API接口集成'],
    applicableIndustries: ['信息技术', '金融', '制造业'],
    status: 'active',
    createTime: '2025-01-15 10:30:00',
    updateTime: '2026-04-20 14:22:00'
  },
  {
    id: 'p002',
    productName: '智能呼叫中心系统',
    productCode: 'CC-INT-002',
    category: 'hardware',
    unit: '台',
    standardPrice: 128000,
    vipPrice: 98000,
    costPrice: 65000,
    stock: 45,
    soldCount: 89,
    description: '基于云计算的智能呼叫中心系统，支持来电弹屏、自动分配、通话录音、工单管理等功能。',
    features: ['来电弹屏', '智能IVR导航', '自动外呼', '通话录音', '工单管理', '数据统计'],
    applicableIndustries: ['金融', '房地产', '批发零售'],
    status: 'active',
    createTime: '2025-02-20 09:15:00',
    updateTime: '2026-04-18 11:30:00'
  },
  {
    id: 'p003',
    productName: '企业OA办公系统',
    productCode: 'OA-ENT-003',
    category: 'software',
    unit: '套',
    standardPrice: 58000,
    vipPrice: 45000,
    costPrice: 22000,
    stock: 999,
    soldCount: 234,
    description: '一站式协同办公平台，涵盖审批流程、文档管理、日程安排、会议管理等工作常用功能。',
    features: ['审批流程自定义', '文档协同编辑', '日程共享', '会议预约', '任务管理', '公告通知'],
    applicableIndustries: ['信息技术', '教育', '其他'],
    status: 'active',
    createTime: '2024-11-08 14:20:00',
    updateTime: '2026-04-15 16:45:00'
  },
  {
    id: 'p004',
    productName: '企业资源规划ERP系统',
    productCode: 'ERP-ENT-004',
    category: 'solution',
    unit: '套',
    standardPrice: 258000,
    vipPrice: 198000,
    costPrice: 120000,
    stock: 999,
    soldCount: 67,
    description: '全面的企业资源规划解决方案，整合财务、采购、库存、生产、销售等核心业务流程。',
    features: ['财务管理', '采购管理', '库存控制', '生产计划', '销售分析', '供应链协同'],
    applicableIndustries: ['制造业', '房地产', '批发零售'],
    status: 'active',
    createTime: '2024-09-12 11:00:00',
    updateTime: '2026-04-10 09:30:00'
  },
  {
    id: 'p005',
    productName: '视频会议解决方案',
    productCode: 'VC-SOL-005',
    category: 'service',
    unit: '年',
    standardPrice: 36000,
    vipPrice: 28800,
    costPrice: 12000,
    stock: 999,
    soldCount: 312,
    description: '高清稳定的云视频会议服务，支持多方视频会议、屏幕共享、远程协作等功能。',
    features: ['高清视频会议', '屏幕共享', '远程协助', '会议录制', '云端存储', '多端接入'],
    applicableIndustries: ['信息技术', '金融', '教育'],
    status: 'active',
    createTime: '2025-03-05 08:45:00',
    updateTime: '2026-04-22 10:00:00'
  },
  {
    id: 'p006',
    productName: '智能考勤机F2',
    productCode: 'HW-ATT-006',
    category: 'hardware',
    unit: '台',
    standardPrice: 2800,
    vipPrice: 2200,
    costPrice: 1200,
    stock: 180,
    soldCount: 567,
    description: '支持人脸识别、指纹识别、刷卡等多种考勤方式的智能考勤终端设备。',
    features: ['人脸识别', '指纹识别', '刷卡验证', '活体检测', '数据导出', '远程管理'],
    applicableIndustries: ['信息技术', '教育', '其他'],
    status: 'active',
    createTime: '2024-06-18 15:30:00',
    updateTime: '2026-03-28 13:15:00'
  },
  {
    id: 'p007',
    productName: '数据中台解决方案',
    productCode: 'DT-SOL-007',
    category: 'solution',
    unit: '套',
    standardPrice: 388000,
    vipPrice: 318000,
    costPrice: 180000,
    stock: 999,
    soldCount: 23,
    description: '帮助企业构建统一的数据资产平台，实现数据采集、治理、分析、应用的全链路管理。',
    features: ['数据采集', '数据清洗', '数据建模', '可视化分析', '数据服务', '数据安全'],
    applicableIndustries: ['金融', '信息技术', '制造业'],
    status: 'active',
    createTime: '2025-05-10 10:00:00',
    updateTime: '2026-04-19 15:20:00'
  },
  {
    id: 'p008',
    productName: '企业邮箱服务',
    productCode: 'EM-SVC-008',
    category: 'service',
    unit: '年',
    standardPrice: 6000,
    vipPrice: 4800,
    costPrice: 2000,
    stock: 999,
    soldCount: 892,
    description: '安全稳定的企业邮箱服务，支持大附件、自定义域名、邮件归档、反垃圾等功能。',
    features: ['大附件支持', '自定义域名', '邮件归档', '反垃圾邮件', '邮件审批', '移动同步'],
    applicableIndustries: ['信息技术', '金融', '房地产', '其他'],
    status: 'active',
    createTime: '2024-04-22 09:00:00',
    updateTime: '2026-04-21 08:30:00'
  },
  {
    id: 'p009',
    productName: '移动办公APP',
    productCode: 'APP-MOB-009',
    category: 'software',
    unit: '套',
    standardPrice: 38000,
    vipPrice: 29800,
    costPrice: 15000,
    stock: 999,
    soldCount: 178,
    description: '跨平台移动办公应用，支持考勤打卡、审批流程、消息通知、文档查阅等功能。',
    features: ['移动打卡', '审批流', '即时通讯', '消息推送', '文档预览', '离线缓存'],
    applicableIndustries: ['信息技术', '教育', '金融'],
    status: 'active',
    createTime: '2025-01-28 14:15:00',
    updateTime: '2026-04-17 11:00:00'
  },
  {
    id: 'p010',
    productName: '智能客服机器人',
    productCode: 'AI-CSR-010',
    category: 'service',
    unit: '年',
    standardPrice: 48000,
    vipPrice: 38000,
    costPrice: 16000,
    stock: 999,
    soldCount: 145,
    description: '基于自然语言处理的智能客服系统，7x24小时在线解答客户问题，降低人工客服压力。',
    features: ['智能问答', '多轮对话', '意图识别', '知识库管理', '数据分析', '人工转接'],
    applicableIndustries: ['金融', '批发零售', '其他'],
    status: 'active',
    createTime: '2025-04-15 10:30:00',
    updateTime: '2026-04-16 14:45:00'
  },
  {
    id: 'p011',
    productName: '条码扫描枪T1',
    productCode: 'HW-SCN-011',
    category: 'hardware',
    unit: '个',
    standardPrice: 580,
    vipPrice: 450,
    costPrice: 180,
    stock: 320,
    soldCount: 1234,
    description: '高精度条码扫描设备，支持一维码、二维码扫描，兼容主流仓库管理系统。',
    features: ['高速扫描', '精准识别', '耐用设计', '即插即用', '多场景适用'],
    applicableIndustries: ['批发零售', '制造业', '其他'],
    status: 'active',
    createTime: '2024-08-10 16:00:00',
    updateTime: '2026-02-20 09:15:00'
  },
  {
    id: 'p012',
    productName: '供应链管理系统',
    productCode: 'SCM-ENT-012',
    category: 'software',
    unit: '套',
    standardPrice: 128000,
    vipPrice: 98000,
    costPrice: 55000,
    stock: 999,
    soldCount: 89,
    description: '端到端供应链协同平台，整合供应商、采购、仓储、物流等环节，提升供应链效率。',
    features: ['供应商管理', '采购询价', '库存预警', '物流跟踪', '成本分析', '报表中心'],
    applicableIndustries: ['制造业', '批发零售', '房地产'],
    status: 'active',
    createTime: '2025-02-14 11:30:00',
    updateTime: '2026-04-14 16:00:00'
  },
  {
    id: 'p013',
    productName: 'IT运维服务包',
    productCode: 'SVC-OPS-013',
    category: 'service',
    unit: '年',
    standardPrice: 60000,
    vipPrice: 48000,
    costPrice: 25000,
    stock: 999,
    soldCount: 56,
    description: '专业的IT运维服务，包含系统监控、故障响应、安全加固、技术支持等内容。',
    features: ['系统监控', '故障响应', '安全加固', '技术支持', '定期巡检', '应急演练'],
    applicableIndustries: ['信息技术', '金融', '其他'],
    status: 'active',
    createTime: '2025-06-20 09:00:00',
    updateTime: '2026-04-20 10:30:00'
  },
  {
    id: 'p014',
    productName: '财务共享中心系统',
    productCode: 'FSC-SOL-014',
    category: 'solution',
    unit: '套',
    standardPrice: 198000,
    vipPrice: 158000,
    costPrice: 90000,
    stock: 999,
    soldCount: 34,
    description: '帮助集团企业构建财务共享服务中心，实现财务核算、报销、预算的一体化管理。',
    features: ['费用报销', '预算控制', '银企直连', '影像管理', '报表合并', '税务管理'],
    applicableIndustries: ['金融', '房地产', '制造业'],
    status: 'active',
    createTime: '2025-03-25 14:00:00',
    updateTime: '2026-04-12 15:30:00'
  },
  {
    id: 'p015',
    productName: '工业平板电脑K8',
    productCode: 'HW-PAD-015',
    category: 'hardware',
    unit: '台',
    standardPrice: 6800,
    vipPrice: 5500,
    costPrice: 3200,
    stock: 65,
    soldCount: 234,
    description: '工业级加固平板电脑，支持条码扫描、RFID读取，适用于车间MES系统配套使用。',
    features: ['工业加固', '条码扫描', 'RFID读取', 'IP65防护', '超长续航', '宽温工作'],
    applicableIndustries: ['制造业', '其他'],
    status: 'active',
    createTime: '2025-01-08 10:00:00',
    updateTime: '2026-03-15 14:20:00'
  },
  {
    id: 'p016',
    productName: '人力资源管理系统',
    productCode: 'HRM-ENT-016',
    category: 'software',
    unit: '套',
    standardPrice: 78000,
    vipPrice: 62000,
    costPrice: 32000,
    stock: 999,
    soldCount: 112,
    description: '全面的人力资源管理平台，覆盖招聘、入职、考勤、薪酬、绩效、培训等模块。',
    features: ['招聘管理', '考勤排班', '薪酬核算', '绩效考核', '培训管理', '报表分析'],
    applicableIndustries: ['信息技术', '金融', '教育'],
    status: 'active',
    createTime: '2024-12-05 09:30:00',
    updateTime: '2026-04-18 11:45:00'
  },
  {
    id: 'p017',
    productName: '企业级VPN服务',
    productCode: 'NET-VPN-017',
    category: 'service',
    unit: '年',
    standardPrice: 12000,
    vipPrice: 9600,
    costPrice: 4000,
    stock: 999,
    soldCount: 456,
    description: '安全可靠的企业VPN组网服务，支持远程办公、分支机构互联等多种场景。',
    features: ['远程访问', '站点互联', '流量加密', '带宽保障', '集中管理', '多节点支持'],
    applicableIndustries: ['信息技术', '金融', '其他'],
    status: 'active',
    createTime: '2024-07-18 15:00:00',
    updateTime: '2026-04-10 08:00:00'
  },
  {
    id: 'p018',
    productName: '智能报表平台',
    productCode: 'BI-REP-018',
    category: 'software',
    unit: '套',
    standardPrice: 98000,
    vipPrice: 78000,
    costPrice: 42000,
    stock: 999,
    soldCount: 78,
    description: '自助式商业智能分析平台，支持多数据源连接、可视化报表、数据大屏等功能。',
    features: ['数据可视化', '自助报表', '数据大屏', '定时推送', '权限管控', '移动端展示'],
    applicableIndustries: ['信息技术', '金融', '制造业', '其他'],
    status: 'active',
    createTime: '2025-04-02 11:00:00',
    updateTime: '2026-04-19 16:30:00'
  },
  {
    id: 'p019',
    productName: '智慧党建平台',
    productCode: 'DJP-SOL-019',
    category: 'solution',
    unit: '套',
    standardPrice: 68000,
    vipPrice: 55000,
    costPrice: 28000,
    stock: 999,
    soldCount: 45,
    description: '面向政府和国有企业的党建工作管理平台，实现党组织管理、学习教育、活动组织等。',
    features: ['党组织管理', '在线学习', '活动管理', '思想汇报', '数据统计', '移动端支持'],
    applicableIndustries: ['其他'],
    status: 'active',
    createTime: '2025-05-15 09:00:00',
    updateTime: '2026-04-20 14:00:00'
  },
  {
    id: 'p020',
    productName: '云存储服务',
    productCode: 'CLOUD-STR-020',
    category: 'service',
    unit: '年',
    standardPrice: 8000,
    vipPrice: 6400,
    costPrice: 3000,
    stock: 999,
    soldCount: 678,
    description: '海量、安全、低成本的云端文件存储服务，支持文件同步、共享、备份等功能。',
    features: ['文件同步', '多端共享', '自动备份', '权限控制', '版本管理', '传输加密'],
    applicableIndustries: ['信息技术', '金融', '教育', '其他'],
    status: 'active',
    createTime: '2024-05-20 10:30:00',
    updateTime: '2026-04-21 09:00:00'
  },
  {
    id: 'p021',
    productName: '二维码打印机Z1',
    productCode: 'HW-PRT-021',
    category: 'hardware',
    unit: '台',
    standardPrice: 1580,
    vipPrice: 1280,
    costPrice: 680,
    stock: 95,
    soldCount: 423,
    description: '高速稳定的工业级二维码标签打印机，支持多种标签尺寸和材质。',
    features: ['高速打印', '二维码生成', '多尺寸支持', '连续打印', '自动切刀', 'USB/蓝牙连接'],
    applicableIndustries: ['制造业', '批发零售', '其他'],
    status: 'inactive',
    createTime: '2024-10-12 14:00:00',
    updateTime: '2026-01-15 10:00:00'
  },
  {
    id: 'p022',
    productName: '会员营销系统',
    productCode: 'MKT-MBR-022',
    category: 'software',
    unit: '套',
    standardPrice: 48000,
    vipPrice: 38000,
    costPrice: 20000,
    stock: 999,
    soldCount: 98,
    description: '全面的会员管理与精准营销平台，支持会员积分、等级权益、精准推送、活动管理。',
    features: ['会员档案', '积分体系', '等级权益', '精准营销', '活动管理', '数据分析'],
    applicableIndustries: ['批发零售', '房地产', '其他'],
    status: 'active',
    createTime: '2025-06-08 11:30:00',
    updateTime: '2026-04-15 15:00:00'
  }
];

// ==================== 响应式数据 ====================

const searchKeyword = ref('');
const filterCategory = ref<string | null>(null);
const filterStatus = ref<string | null>(null);

const loading = ref(false);
const dataList = ref<Product[]>([]);
const total = ref(0);

const pagination = ref({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true
});

const detailVisible = ref(false);
const currentProduct = ref<Product | null>(null);

const formVisible = ref(false);
const formData = ref<Partial<Product>>({});
const isEdit = ref(false);

// ==================== 计算属性 ====================

// 抽屉宽度 - 页面宽度的75%
const drawerWidth = computed(() => {
  return Math.round(window.innerWidth * 0.85);
});

const stats = computed(() => {
  const all = dataList.value;
  return {
    total: total.value,
    software: mockProducts.filter(p => p.category === 'software').length,
    hardware: mockProducts.filter(p => p.category === 'hardware').length,
    service: mockProducts.filter(p => p.category === 'service').length
  };
});

// features text conversion for form
const featuresText = computed({
  get: () => formData.value.features?.join('\n') || '',
  set: (val: string) => {
    formData.value.features = val.split('\n').filter(f => f.trim());
  }
});

// ==================== 表格列定义 ====================

const columns: DataTableColumns<Product> = [
  {
    title: '产品名称',
    key: 'productName',
    width: 220,
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'a',
        {
          class: 'text-blue-500 cursor-pointer hover:underline',
          onClick: () => openDetail(row)
        },
        row.productName
      );
    }
  },
  {
    title: '产品编码',
    key: 'productCode',
    width: 130,
    ellipsis: { tooltip: true }
  },
  {
    title: '产品分类',
    key: 'category',
    width: 100,
    render(row) {
      const color = categoryColors[row.category];
      return h(
        NTag,
        {
          type: 'info',
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${color}20`, color }
        },
        { default: () => categoryLabels[row.category] }
      );
    }
  },
  {
    title: '单位',
    key: 'unit',
    width: 60,
    align: 'center'
  },
  {
    title: '标准价(元)',
    key: 'standardPrice',
    width: 110,
    align: 'right',
    render(row) {
      return h('span', { class: 'text-orange-600 font-medium' }, formatMoney(row.standardPrice));
    }
  },
  {
    title: 'VIP价(元)',
    key: 'vipPrice',
    width: 110,
    align: 'right',
    render(row) {
      return h('span', { class: 'text-green-600 font-medium' }, formatMoney(row.vipPrice));
    }
  },
  {
    title: '库存',
    key: 'stock',
    width: 80,
    align: 'right',
    render(row) {
      const color = row.stock > 100 ? 'text-gray-600' : row.stock > 0 ? 'text-orange-500' : 'text-red-500';
      return h('span', { class: color }, row.stock > 999 ? '∞' : row.stock);
    }
  },
  {
    title: '已售数量',
    key: 'soldCount',
    width: 90,
    align: 'right'
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    align: 'center',
    render(row) {
      const { bg, text, label } = statusColors[row.status];
      return h(
        NTag,
        {
          type: row.status === 'active' ? 'success' : 'error',
          bordered: false,
          size: 'small'
        },
        { default: () => label }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          { size: 'small', type: 'primary', ghost: true, onClick: () => openDetail(row) },
          { default: () => '详情' }
        ),
        h(
          NButton,
          { size: 'small', type: 'warning', ghost: true, onClick: () => handleEdit(row) },
          { default: () => '编辑' }
        ),
        h(
          NButton,
          { size: 'small', type: 'error', ghost: true, onClick: () => handleDelete(row) },
          { default: () => '删除' }
        )
      ]);
    }
  }
];

// ==================== 方法 ====================

function formatMoney(amount: number): string {
  return amount.toLocaleString(getLocale());
}

function generateProductCode(): string {
  const prefix = ['PRD', 'SKU', 'ITEM'][Math.floor(Math.random() * 3)];
  const num = String(Math.floor(Math.random() * 999999)).padStart(6, '0');
  return `${prefix}-${num}`;
}

function loadData() {
  loading.value = true;
  try {
    // 20261123-chenweihua：关闭演示后本页不再展示内联静态数据（产品接口尚未接入后台）
    let filtered = demoMode.value ? [...mockProducts] : [];

    if (searchKeyword.value) {
      const keyword = searchKeyword.value.toLowerCase();
      filtered = filtered.filter(
        p => p.productName.toLowerCase().includes(keyword) || p.productCode.toLowerCase().includes(keyword)
      );
    }

    if (filterCategory.value) {
      filtered = filtered.filter(p => p.category === filterCategory.value);
    }

    if (filterStatus.value) {
      filtered = filtered.filter(p => p.status === filterStatus.value);
    }

    total.value = filtered.length;
    const startIndex = (pagination.value.page - 1) * pagination.value.pageSize;
    dataList.value = filtered.slice(startIndex, startIndex + pagination.value.pageSize);
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.value.page = 1;
  loadData();
}

function handleReset() {
  searchKeyword.value = '';
  filterCategory.value = null;
  filterStatus.value = null;
  pagination.value.page = 1;
  loadData();
}

function openDetail(product: Product) {
  currentProduct.value = product;
  detailVisible.value = true;
}

function closeDetail() {
  detailVisible.value = false;
  currentProduct.value = null;
}

function handleAdd() {
  formData.value = {
    id: '',
    productName: '',
    productCode: generateProductCode(),
    category: 'software',
    unit: '套',
    standardPrice: 0,
    vipPrice: 0,
    costPrice: 0,
    stock: 0,
    soldCount: 0,
    description: '',
    features: [],
    applicableIndustries: [],
    status: 'active',
    createTime: '',
    updateTime: ''
  };
  isEdit.value = false;
  formVisible.value = true;
}

function handleEdit(product: Product) {
  formData.value = {
    ...product,
    features: [...product.features],
    applicableIndustries: [...product.applicableIndustries]
  };
  isEdit.value = true;
  formVisible.value = true;
}

function handleSave() {
  if (!formData.value.productName) {
    message.warning('请输入产品名称');
    return;
  }
  if (!formData.value.productCode) {
    message.warning('请输入产品编码');
    return;
  }

  if (isEdit.value) {
    const index = mockProducts.findIndex(p => p.id === formData.value.id);
    if (index !== -1) {
      mockProducts[index] = {
        ...mockProducts[index],
        ...formData.value,
        updateTime: new Date().toLocaleString(getLocale())
      } as Product;
    }
    message.success('修改成功');
  } else {
    const newProduct: Product = {
      ...(formData.value as Product),
      id: `p${Date.now()}`,
      createTime: new Date().toLocaleString(getLocale()),
      updateTime: new Date().toLocaleString(getLocale())
    };
    mockProducts.unshift(newProduct);
    message.success('新建成功');
  }
  formVisible.value = false;
  loadData();
}

function handleDelete(product: Product) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除产品"${product.productName}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      const index = mockProducts.findIndex(p => p.id === product.id);
      if (index !== -1) {
        mockProducts.splice(index, 1);
      }
      message.success('删除成功');
      loadData();
    }
  });
}

function handlePageChange(page: number) {
  pagination.value.page = page;
  loadData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  pagination.value.page = 1;
  loadData();
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="product-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-4 flex items-center justify-between">
        <div>
          <h1 class="text-xl text-gray-800 font-bold">
            客户产品
            <span class="ml-2 text-sm text-gray-500 font-normal">管理企业产品目录与价格体系</span>
          </h1>
        </div>
        <NButton type="primary" @click="handleAdd">
          <template #icon>
            <i class="i-carbon-add"></i>
          </template>
          添加产品
        </NButton>
      </div>

      <!-- 统计卡片 -->
      <div class="grid grid-cols-2 mb-6 gap-4 md:grid-cols-4">
        <div class="rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md">
          <div class="flex items-center gap-3">
            <div class="h-10 w-10 flex items-center justify-center rounded-lg bg-blue-100">
              <i class="i-carbon-product text-xl text-blue-600"></i>
            </div>
            <div>
              <p class="text-xs text-gray-500">产品总数</p>
              <p class="text-xl text-gray-800 font-bold">{{ stats.total }}</p>
            </div>
          </div>
        </div>
        <div class="rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md">
          <div class="flex items-center gap-3">
            <div class="h-10 w-10 flex items-center justify-center rounded-lg bg-cyan-100">
              <i class="i-carbon-application text-xl text-cyan-600"></i>
            </div>
            <div>
              <p class="text-xs text-gray-500">软件产品</p>
              <p class="text-xl text-cyan-600 font-bold">{{ stats.software }}</p>
            </div>
          </div>
        </div>
        <div class="rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md">
          <div class="flex items-center gap-3">
            <div class="h-10 w-10 flex items-center justify-center rounded-lg bg-orange-100">
              <i class="i-carbon-chip text-xl text-orange-600"></i>
            </div>
            <div>
              <p class="text-xs text-gray-500">硬件产品</p>
              <p class="text-xl text-orange-600 font-bold">{{ stats.hardware }}</p>
            </div>
          </div>
        </div>
        <div class="rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md">
          <div class="flex items-center gap-3">
            <div class="h-10 w-10 flex items-center justify-center rounded-lg bg-green-100">
              <i class="i-carbon-service-desk text-xl text-green-600"></i>
            </div>
            <div>
              <p class="text-xs text-gray-500">服务产品</p>
              <p class="text-xl text-green-600 font-bold">{{ stats.service }}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- 主内容区 -->
      <div class="rounded-xl bg-white p-6 shadow-sm">
        <!-- 搜索筛选 -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索产品名称、编码..."
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
          <NSelect
            v-model:value="filterCategory"
            :options="categoryOptions"
            placeholder="产品分类"
            clearable
            style="width: 130px"
          />
          <NSelect
            v-model:value="filterStatus"
            :options="statusOptions"
            placeholder="产品状态"
            clearable
            style="width: 100px"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
        </div>

        <!-- 数据表格 -->
        <NDataTable
          :columns="columns"
          :data="dataList"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: Product) => row.id"
          striped
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </div>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detailVisible" :width="drawerWidth" placement="right">
      <NDrawerContent title="产品详情" closable @close="closeDetail">
        <div v-if="currentProduct" class="space-y-6">
          <!-- 基本信息 -->
          <NCard title="基本信息" size="small">
            <NDescriptions label-placement="left" :column="2" bordered size="small">
              <NDescriptionsItem label="产品名称">{{ currentProduct.productName }}</NDescriptionsItem>
              <NDescriptionsItem label="产品编码">{{ currentProduct.productCode }}</NDescriptionsItem>
              <NDescriptionsItem label="产品分类">
                <NTag
                  size="small"
                  :color="{
                    color: categoryColors[currentProduct.category] + '20',
                    textColor: categoryColors[currentProduct.category]
                  }"
                >
                  {{ categoryLabels[currentProduct.category] }}
                </NTag>
              </NDescriptionsItem>
              <NDescriptionsItem label="计量单位">{{ currentProduct.unit }}</NDescriptionsItem>
              <NDescriptionsItem label="标准价格">{{ formatMoney(currentProduct.standardPrice) }} 元</NDescriptionsItem>
              <NDescriptionsItem label="VIP价格">{{ formatMoney(currentProduct.vipPrice) }} 元</NDescriptionsItem>
              <NDescriptionsItem label="成本价格">{{ formatMoney(currentProduct.costPrice) }} 元</NDescriptionsItem>
              <NDescriptionsItem label="产品状态">
                <NTag size="small" :type="currentProduct.status === 'active' ? 'success' : 'error'">
                  {{ statusColors[currentProduct.status].label }}
                </NTag>
              </NDescriptionsItem>
            </NDescriptions>
          </NCard>

          <!-- 库存信息 -->
          <NCard title="库存信息" size="small">
            <NDescriptions label-placement="left" :column="2" bordered size="small">
              <NDescriptionsItem label="当前库存">
                <span
                  :class="
                    currentProduct.stock > 100
                      ? 'text-gray-600'
                      : currentProduct.stock > 0
                        ? 'text-orange-500'
                        : 'text-red-500'
                  "
                >
                  {{ currentProduct.stock > 999 ? '无限' : currentProduct.stock }}
                </span>
              </NDescriptionsItem>
              <NDescriptionsItem label="已售数量">{{ currentProduct.soldCount }}</NDescriptionsItem>
            </NDescriptions>
          </NCard>

          <!-- 产品描述 -->
          <NCard title="产品描述" size="small">
            <p class="text-sm text-gray-600 leading-relaxed">{{ currentProduct.description || '暂无描述' }}</p>
          </NCard>

          <!-- 产品特点 -->
          <NCard title="产品特点" size="small">
            <div class="flex flex-wrap gap-2">
              <NTag v-for="(feature, idx) in currentProduct.features" :key="idx" size="small" type="info">
                {{ feature }}
              </NTag>
              <span v-if="!currentProduct.features?.length" class="text-sm text-gray-400">暂无特点</span>
            </div>
          </NCard>

          <!-- 适用行业 -->
          <NCard title="适用行业" size="small">
            <div class="flex flex-wrap gap-2">
              <NTag
                v-for="(industry, idx) in currentProduct.applicableIndustries"
                :key="idx"
                size="small"
                type="warning"
              >
                {{ industry }}
              </NTag>
              <span v-if="!currentProduct.applicableIndustries?.length" class="text-sm text-gray-400">
                暂无适用行业
              </span>
            </div>
          </NCard>

          <!-- 时间信息 -->
          <NCard title="时间信息" size="small">
            <NDescriptions label-placement="left" :column="1" bordered size="small">
              <NDescriptionsItem label="创建时间">{{ currentProduct.createTime }}</NDescriptionsItem>
              <NDescriptionsItem label="更新时间">{{ currentProduct.updateTime }}</NDescriptionsItem>
            </NDescriptions>
          </NCard>
        </div>

        <template #footer>
          <div class="flex justify-end gap-3">
            <NButton @click="closeDetail">关闭</NButton>
            <NButton
              type="warning"
              @click="
                handleEdit(currentProduct);
                closeDetail();
              "
            >
              编辑
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 表单弹窗 -->
    <NModal
      v-model:show="formVisible"
      preset="card"
      :title="isEdit ? '编辑产品' : '新建产品'"
      style="width: 90%; max-width: 700px"
    >
      <NForm label-placement="left" label-width="100">
        <NFormItem label="产品名称" required>
          <NInput v-model:value="formData.productName" placeholder="请输入产品名称" />
        </NFormItem>
        <NFormItem label="产品编码" required>
          <NInput v-model:value="formData.productCode" placeholder="请输入产品编码" />
        </NFormItem>
        <NFormItem label="产品分类">
          <NSelect v-model:value="formData.category" :options="categoryOptions" placeholder="请选择产品分类" />
        </NFormItem>
        <NFormItem label="计量单位">
          <NSelect v-model:value="formData.unit" :options="unitOptions" placeholder="请选择计量单位" />
        </NFormItem>
        <div class="grid grid-cols-3 gap-4">
          <NFormItem label="标准价格">
            <NInputNumber v-model:value="formData.standardPrice" :min="0" placeholder="标准价" style="width: 100%" />
          </NFormItem>
          <NFormItem label="VIP价格">
            <NInputNumber v-model:value="formData.vipPrice" :min="0" placeholder="VIP价" style="width: 100%" />
          </NFormItem>
          <NFormItem label="成本价格">
            <NInputNumber v-model:value="formData.costPrice" :min="0" placeholder="成本价" style="width: 100%" />
          </NFormItem>
        </div>
        <NFormItem label="库存数量">
          <NInputNumber v-model:value="formData.stock" :min="0" placeholder="库存数量" style="width: 100%" />
        </NFormItem>
        <NFormItem label="产品描述">
          <NInput v-model:value="formData.description" type="textarea" :rows="3" placeholder="请输入产品描述" />
        </NFormItem>
        <NFormItem label="产品特点">
          <NInput v-model:value="featuresText" type="textarea" :rows="2" placeholder="请输入产品特点，多个用换行分隔" />
        </NFormItem>
        <NFormItem label="适用行业">
          <NSelect
            v-model:value="formData.applicableIndustries"
            :options="industryOptions"
            multiple
            placeholder="请选择适用行业"
          />
        </NFormItem>
        <NFormItem label="产品状态">
          <NSwitch v-model:value="formData.status" checked-value="active" unchecked-value="inactive" />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="formVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSave">保存</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.product-container {
  height: 100%;
  overflow: auto;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-data-table) {
  border-radius: 8px;
}
</style>

<script setup lang="ts">
/**
 * CRM客户服务页面
 * @author chenweihua
 * @date 2026-04-22
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NDataTable,
  NDatePicker,
  NDivider,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NModal,
  NP,
  NRadio,
  NRadioGroup,
  NRate,
  NScrollbar,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  NText,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps, UploadFileInfo } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { useAuthStore } from '@/store/modules/auth';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import { demoMode } from '../demo/mode';

defineOptions({ name: 'CrmService' });

const message = useMessage();
const dialog = useDialog();

// 类型定义
type ServiceType = 'consultation' | 'technical' | 'complaint' | 'return' | 'renewal' | 'other';
type ServiceStatus = 'pending' | 'processing' | 'resolved' | 'closed';
type ServiceLevel = 'diamond' | 'gold' | 'silver' | 'normal';

interface Service {
  id: string;
  serviceNo: string;
  customerName: string;
  customerId: string;
  serviceType: ServiceType;
  title: string;
  description: string;
  status: ServiceStatus;
  serviceLevel: ServiceLevel;
  assigneeName: string;
  assigneeId: string;
  createTime: string;
  resolveTime: string | null;
  satisfaction: number;
  relatedContractId: string;
  processingRecords?: ProcessingRecord[];
}

interface ProcessingRecord {
  id: string;
  content: string;
  processingTime: string;
  completionStatus: 'completed' | 'in_progress' | 'pending';
  customerFeedback: string;
  createdBy: string;
  createdByName: string;
  createTime: string;
}

// 常量定义
const ServiceTypeLabels: Record<ServiceType, string> = {
  consultation: '咨询',
  technical: '技术支持',
  complaint: '投诉',
  return: '退货退款',
  renewal: '续费',
  other: '其他'
};

const ServiceTypeColors: Record<ServiceType, string> = {
  consultation: '#3b82f6',
  technical: '#10b981',
  complaint: '#ef4444',
  return: '#f59e0b',
  renewal: '#8b5cf6',
  other: '#6b7280'
};

const ServiceStatusLabels: Record<ServiceStatus, string> = {
  pending: '待处理',
  processing: '处理中',
  resolved: '已解决',
  closed: '已关闭'
};

const ServiceStatusColors: Record<ServiceStatus, string> = {
  pending: '#f59e0b',
  processing: '#3b82f6',
  resolved: '#10b981',
  closed: '#6b7280'
};

const ServiceLevelLabels: Record<ServiceLevel, string> = {
  diamond: '钻石',
  gold: '金牌',
  silver: '银牌',
  normal: '普通'
};

const ServiceLevelColors: Record<ServiceLevel, string> = {
  diamond: '#e0e7ff',
  gold: '#fef3c7',
  silver: '#f3f4f6',
  normal: '#f9fafb'
};

const ServiceLevelTextColors: Record<ServiceLevel, string> = {
  diamond: '#6366f1',
  gold: '#d97706',
  silver: '#6b7280',
  normal: '#9ca3af'
};

const ServiceTypeOptions = Object.entries(ServiceTypeLabels).map(([value, label]) => ({ value, label }));
const ServiceStatusOptions = Object.entries(ServiceStatusLabels).map(([value, label]) => ({ value, label }));
const ServiceLevelOptions = Object.entries(ServiceLevelLabels).map(([value, label]) => ({ value, label }));

// 模拟数据
const mockAssignees = [
  { label: '张三', value: 'user_1' },
  { label: '李四', value: 'user_2' },
  { label: '王五', value: 'user_3' },
  { label: '赵六', value: 'user_4' },
  { label: '孙七', value: 'user_5' }
];

const mockCustomers = [
  { label: '北京科技有限公司', value: 'cust_1' },
  { label: '上海信息技术有限公司', value: 'cust_2' },
  { label: '广州贸易集团', value: 'cust_3' },
  { label: '深圳创新科技', value: 'cust_4' },
  { label: '成都软件开发公司', value: 'cust_5' },
  { label: '杭州网络科技', value: 'cust_6' },
  { label: '武汉智能科技', value: 'cust_7' },
  { label: '南京大数据公司', value: 'cust_8' },
  { label: '西安电子科技', value: 'cust_9' },
  { label: '天津自动化公司', value: 'cust_10' }
];

const mockServices: Service[] = [
  {
    id: '1',
    serviceNo: 'SR2026040001',
    customerName: '北京科技有限公司',
    customerId: 'cust_1',
    serviceType: 'consultation',
    title: '产品功能咨询',
    description: '咨询CRM系统客户管理模块的使用方法和最佳实践',
    status: 'resolved',
    serviceLevel: 'gold',
    assigneeName: '张三',
    assigneeId: 'user_1',
    createTime: '2026-04-20 09:30:00',
    resolveTime: '2026-04-20 14:30:00',
    satisfaction: 5,
    relatedContractId: 'CT20260001'
  },
  {
    id: '2',
    serviceNo: 'SR2026040002',
    customerName: '上海信息技术有限公司',
    customerId: 'cust_2',
    serviceType: 'technical',
    title: '系统登录异常',
    description: '部分员工反馈无法正常登录系统，提示密码错误',
    status: 'resolved',
    serviceLevel: 'diamond',
    assigneeName: '李四',
    assigneeId: 'user_2',
    createTime: '2026-04-21 10:15:00',
    resolveTime: '2026-04-21 11:45:00',
    satisfaction: 4,
    relatedContractId: 'CT20260002'
  },
  {
    id: '3',
    serviceNo: 'SR2026040003',
    customerName: '广州贸易集团',
    customerId: 'cust_3',
    serviceType: 'complaint',
    title: '服务响应慢投诉',
    description: '上次提交的问题工单48小时未得到响应，客户表示不满',
    status: 'processing',
    serviceLevel: 'diamond',
    assigneeName: '王五',
    assigneeId: 'user_3',
    createTime: '2026-04-22 08:00:00',
    resolveTime: null,
    satisfaction: 0,
    relatedContractId: 'CT20260003'
  },
  {
    id: '4',
    serviceNo: 'SR2026040004',
    customerName: '深圳创新科技',
    customerId: 'cust_4',
    serviceType: 'return',
    title: '退款申请',
    description: '因产品功能与宣传不符，申请全额退款',
    status: 'pending',
    serviceLevel: 'gold',
    assigneeName: '赵六',
    assigneeId: 'user_4',
    createTime: '2026-04-22 14:20:00',
    resolveTime: null,
    satisfaction: 0,
    relatedContractId: 'CT20260004'
  },
  {
    id: '5',
    serviceNo: 'SR2026040005',
    customerName: '成都软件开发公司',
    customerId: 'cust_5',
    serviceType: 'renewal',
    title: '续费咨询',
    description: '合同即将到期，咨询续费价格和优惠活动',
    status: 'resolved',
    serviceLevel: 'silver',
    assigneeName: '张三',
    assigneeId: 'user_1',
    createTime: '2026-04-19 16:00:00',
    resolveTime: '2026-04-19 17:30:00',
    satisfaction: 5,
    relatedContractId: 'CT20260005'
  },
  {
    id: '6',
    serviceNo: 'SR2026040006',
    customerName: '杭州网络科技',
    customerId: 'cust_6',
    serviceType: 'technical',
    title: 'API接口调用问题',
    description: '集成第三方系统时API接口返回500错误',
    status: 'processing',
    serviceLevel: 'gold',
    assigneeName: '李四',
    assigneeId: 'user_2',
    createTime: '2026-04-21 15:30:00',
    resolveTime: null,
    satisfaction: 0,
    relatedContractId: 'CT20260006'
  },
  {
    id: '7',
    serviceNo: 'SR2026040007',
    customerName: '武汉智能科技',
    customerId: 'cust_7',
    serviceType: 'consultation',
    title: '新功能培训需求',
    description: '希望安排一场关于数据分析模块的在线培训',
    status: 'pending',
    serviceLevel: 'normal',
    assigneeName: '孙七',
    assigneeId: 'user_5',
    createTime: '2026-04-22 09:00:00',
    resolveTime: null,
    satisfaction: 0,
    relatedContractId: 'CT20260007'
  },
  {
    id: '8',
    serviceNo: 'SR2026040008',
    customerName: '南京大数据公司',
    customerId: 'cust_8',
    serviceType: 'complaint',
    title: '数据导出功能异常',
    description: '导出Excel表格时出现乱码问题，影响正常使用',
    status: 'resolved',
    serviceLevel: 'gold',
    assigneeName: '王五',
    assigneeId: 'user_3',
    createTime: '2026-04-18 11:00:00',
    resolveTime: '2026-04-18 15:00:00',
    satisfaction: 3,
    relatedContractId: 'CT20260008'
  },
  {
    id: '9',
    serviceNo: 'SR2026040009',
    customerName: '西安电子科技',
    customerId: 'cust_9',
    serviceType: 'technical',
    title: '移动端兼容性',
    description: '在iOS系统上部分页面显示异常',
    status: 'processing',
    serviceLevel: 'silver',
    assigneeName: '赵六',
    assigneeId: 'user_4',
    createTime: '2026-04-20 14:00:00',
    resolveTime: null,
    satisfaction: 0,
    relatedContractId: 'CT20260009'
  },
  {
    id: '10',
    serviceNo: 'SR2026040010',
    customerName: '天津自动化公司',
    customerId: 'cust_10',
    serviceType: 'renewal',
    title: '续费及升级咨询',
    description: '计划从标准版升级到企业版，了解具体流程',
    status: 'closed',
    serviceLevel: 'diamond',
    assigneeName: '张三',
    assigneeId: 'user_1',
    createTime: '2026-04-15 10:00:00',
    resolveTime: '2026-04-16 12:00:00',
    satisfaction: 5,
    relatedContractId: 'CT20260010'
  },
  {
    id: '11',
    serviceNo: 'SR2026040011',
    customerName: '北京科技有限公司',
    customerId: 'cust_1',
    serviceType: 'consultation',
    title: '权限配置指导',
    description: '如何设置部门级别的数据权限',
    status: 'resolved',
    serviceLevel: 'gold',
    assigneeName: '李四',
    assigneeId: 'user_2',
    createTime: '2026-04-17 09:00:00',
    resolveTime: '2026-04-17 10:30:00',
    satisfaction: 5,
    relatedContractId: 'CT20260001'
  },
  {
    id: '12',
    serviceNo: 'SR2026040012',
    customerName: '上海信息技术有限公司',
    customerId: 'cust_2',
    serviceType: 'other',
    title: '发票开具请求',
    description: '需要开具2026年第一季度服务费发票',
    status: 'resolved',
    serviceLevel: 'silver',
    assigneeName: '孙七',
    assigneeId: 'user_5',
    createTime: '2026-04-16 11:30:00',
    resolveTime: '2026-04-16 14:00:00',
    satisfaction: 4,
    relatedContractId: 'CT20260002'
  },
  {
    id: '13',
    serviceNo: 'SR2026040013',
    customerName: '广州贸易集团',
    customerId: 'cust_3',
    serviceType: 'technical',
    title: '批量导入失败',
    description: '使用模板批量导入客户数据时报错',
    status: 'pending',
    serviceLevel: 'normal',
    assigneeName: '王五',
    assigneeId: 'user_3',
    createTime: '2026-04-22 16:00:00',
    resolveTime: null,
    satisfaction: 0,
    relatedContractId: 'CT20260003'
  },
  {
    id: '14',
    serviceNo: 'SR2026040014',
    customerName: '深圳创新科技',
    customerId: 'cust_4',
    serviceType: 'complaint',
    title: '服务态度投诉',
    description: '对接技术支持人员服务态度欠佳',
    status: 'processing',
    serviceLevel: 'gold',
    assigneeName: '赵六',
    assigneeId: 'user_4',
    createTime: '2026-04-21 13:00:00',
    resolveTime: null,
    satisfaction: 0,
    relatedContractId: 'CT20260004'
  },
  {
    id: '15',
    serviceNo: 'SR2026040015',
    customerName: '成都软件开发公司',
    customerId: 'cust_5',
    serviceType: 'renewal',
    title: '提前续费优惠',
    description: '咨询提前续费是否有额外优惠',
    status: 'resolved',
    serviceLevel: 'silver',
    assigneeName: '张三',
    assigneeId: 'user_1',
    createTime: '2026-04-14 15:00:00',
    resolveTime: '2026-04-14 16:00:00',
    satisfaction: 5,
    relatedContractId: 'CT20260005'
  },
  {
    id: '16',
    serviceNo: 'SR2026040016',
    customerName: '杭州网络科技',
    customerId: 'cust_6',
    serviceType: 'consultation',
    title: '报表定制需求',
    description: '需要定制销售报表模板',
    status: 'pending',
    serviceLevel: 'normal',
    assigneeName: '李四',
    assigneeId: 'user_2',
    createTime: '2026-04-22 10:30:00',
    resolveTime: null,
    satisfaction: 0,
    relatedContractId: 'CT20260006'
  },
  {
    id: '17',
    serviceNo: 'SR2026040017',
    customerName: '武汉智能科技',
    customerId: 'cust_7',
    serviceType: 'return',
    title: '部分退款申请',
    description: '对某功能不满意，申请部分退款',
    status: 'pending',
    serviceLevel: 'silver',
    assigneeName: '孙七',
    assigneeId: 'user_5',
    createTime: '2026-04-22 11:00:00',
    resolveTime: null,
    satisfaction: 0,
    relatedContractId: 'CT20260007'
  },
  {
    id: '18',
    serviceNo: 'SR2026040018',
    customerName: '南京大数据公司',
    customerId: 'cust_8',
    serviceType: 'technical',
    title: '数据库连接超时',
    description: '系统偶尔出现数据库连接超时问题',
    status: 'processing',
    serviceLevel: 'diamond',
    assigneeName: '王五',
    assigneeId: 'user_3',
    createTime: '2026-04-20 08:30:00',
    resolveTime: null,
    satisfaction: 0,
    relatedContractId: 'CT20260008'
  },
  {
    id: '19',
    serviceNo: 'SR2026040019',
    customerName: '西安电子科技',
    customerId: 'cust_9',
    serviceType: 'consultation',
    title: '多语言支持',
    description: '咨询系统是否支持多语言切换',
    status: 'resolved',
    serviceLevel: 'normal',
    assigneeName: '赵六',
    assigneeId: 'user_4',
    createTime: '2026-04-13 14:00:00',
    resolveTime: '2026-04-13 15:00:00',
    satisfaction: 4,
    relatedContractId: 'CT20260009'
  },
  {
    id: '20',
    serviceNo: 'SR2026040020',
    customerName: '天津自动化公司',
    customerId: 'cust_10',
    serviceType: 'other',
    title: '账号注销请求',
    description: '公司账户需要注销，请协助处理',
    status: 'closed',
    serviceLevel: 'normal',
    assigneeName: '张三',
    assigneeId: 'user_1',
    createTime: '2026-04-10 09:00:00',
    resolveTime: '2026-04-12 10:00:00',
    satisfaction: 5,
    relatedContractId: 'CT20260010'
  },
  {
    id: '21',
    serviceNo: 'SR2026040021',
    customerName: '北京科技有限公司',
    customerId: 'cust_1',
    serviceType: 'technical',
    title: '消息推送异常',
    description: '站内消息推送功能无法正常使用',
    status: 'resolved',
    serviceLevel: 'gold',
    assigneeName: '李四',
    assigneeId: 'user_2',
    createTime: '2026-04-12 10:00:00',
    resolveTime: '2026-04-12 11:30:00',
    satisfaction: 4,
    relatedContractId: 'CT20260001'
  },
  {
    id: '22',
    serviceNo: 'SR2026040022',
    customerName: '上海信息技术有限公司',
    customerId: 'cust_2',
    serviceType: 'complaint',
    title: '账单错误投诉',
    description: '3月份账单金额与实际使用不符',
    status: 'processing',
    serviceLevel: 'diamond',
    assigneeName: '孙七',
    assigneeId: 'user_5',
    createTime: '2026-04-21 16:00:00',
    resolveTime: null,
    satisfaction: 0,
    relatedContractId: 'CT20260002'
  }
];

// 响应式状态
const searchKeyword = ref('');
const filterServiceType = ref<string | null>(null);
const filterStatus = ref<string | null>(null);
const filterAssignee = ref<string | null>(null);
const filterLevel = ref<string | null>(null);

const loading = ref(false);
const dataList = ref<Service[]>([]);
const total = ref(0);

const pagination = ref<PaginationProps>({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true
});

const detailVisible = ref(false);
const currentService = ref<Service | null>(null);

const formVisible = ref(false);
const formData = ref<Partial<Service>>({});
const isEdit = ref(false);
const uploadFileList = ref<UploadFileInfo[]>([]);

const assignFormVisible = ref(false);
const assignTargetId = ref<string | null>(null);
const assignAssigneeId = ref<string | null>(null);

const processingFormVisible = ref(false);
const processingFormData = ref({
  content: '',
  processingTime: '' as number | null | '',
  completionStatus: 'pending' as 'completed' | 'in_progress' | 'pending',
  customerFeedback: ''
});
const completionStatusOptions = [
  { label: '已完成', value: 'completed' },
  { label: '进行中', value: 'in_progress' },
  { label: '待处理', value: 'pending' }
];
const resolveTargetId = ref<string | null>(null);

watch(processingFormVisible, val => {
  if (!val) resolveTargetId.value = null;
});

// 抽屉宽度 - 页面宽度的80%
const drawerWidth = computed(() => {
  return Math.round(window.innerWidth * 0.85);
});

// 统计数据
const stats = computed(() => {
  const list = demoMode.value ? mockServices : [];
  const resolved = list.filter(s => s.satisfaction > 0);
  const avgSatisfaction =
    resolved.length > 0 ? (resolved.reduce((sum, s) => sum + s.satisfaction, 0) / resolved.length).toFixed(1) : '0.0';
  return {
    total: list.length,
    pending: list.filter(s => s.status === 'pending').length,
    processing: list.filter(s => s.status === 'processing').length,
    resolved: list.filter(s => s.status === 'resolved' || s.status === 'closed').length,
    satisfaction: Number.parseFloat(avgSatisfaction)
  };
});

// 表格列定义
const columns: DataTableColumns<Service> = [
  {
    title: '服务编号',
    key: 'serviceNo',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '客户名称',
    key: 'customerName',
    width: 180,
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'a',
        {
          class: 'text-blue-500 cursor-pointer hover:underline',
          onClick: () => openDetail(row)
        },
        row.customerName
      );
    }
  },
  {
    title: '服务类型',
    key: 'serviceType',
    width: 100,
    render(row) {
      const color = ServiceTypeColors[row.serviceType];
      return h(
        NTag,
        {
          type: 'info',
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${color}20`, color }
        },
        { default: () => ServiceTypeLabels[row.serviceType] }
      );
    }
  },
  {
    title: '服务标题',
    key: 'title',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '服务等级',
    key: 'serviceLevel',
    width: 90,
    render(row) {
      const bgColor = ServiceLevelColors[row.serviceLevel];
      const textColor = ServiceLevelTextColors[row.serviceLevel];
      return h(
        NTag,
        {
          bordered: false,
          size: 'small',
          style: { backgroundColor: bgColor, color: textColor }
        },
        { default: () => ServiceLevelLabels[row.serviceLevel] }
      );
    }
  },
  {
    title: '负责人',
    key: 'assigneeName',
    width: 80,
    render(row) {
      return row.assigneeName || '-';
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render(row) {
      const color = ServiceStatusColors[row.status];
      return h(
        NTag,
        {
          type: 'info',
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${color}20`, color }
        },
        { default: () => ServiceStatusLabels[row.status] }
      );
    }
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 160,
    render(row) {
      return row.createTime.substring(0, 16);
    }
  },
  {
    title: '满意度',
    key: 'satisfaction',
    width: 120,
    render(row) {
      if (row.satisfaction === 0) {
        return h(NText, { depth: 3 }, { default: () => '未评价' });
      }
      return h(NRate, { value: row.satisfaction, readonly: true, size: 'small' });
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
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
          { size: 'small', type: 'info', ghost: true, onClick: () => openAssign(row) },
          { default: () => '分配' }
        ),
        h(
          NButton,
          {
            size: 'small',
            type: 'success',
            ghost: true,
            disabled: row.status === 'resolved' || row.status === 'closed',
            onClick: () => {
              resolveTargetId.value = row.id;
              handleAddProcessing();
            }
          },
          { default: () => '解决' }
        )
      ]);
    }
  }
];

// 方法
function loadData() {
  loading.value = true;
  try {
    // 20261123-chenweihua：关闭演示后本页不再展示内联静态数据（服务接口尚未接入后台）
    let filtered = demoMode.value ? [...mockServices] : [];

    if (searchKeyword.value) {
      const kw = searchKeyword.value.toLowerCase();
      filtered = filtered.filter(
        s =>
          s.serviceNo.toLowerCase().includes(kw) ||
          s.customerName.toLowerCase().includes(kw) ||
          s.title.toLowerCase().includes(kw)
      );
    }

    if (filterServiceType.value) {
      filtered = filtered.filter(s => s.serviceType === filterServiceType.value);
    }

    if (filterStatus.value) {
      filtered = filtered.filter(s => s.status === filterStatus.value);
    }

    if (filterAssignee.value) {
      filtered = filtered.filter(s => s.assigneeId === filterAssignee.value);
    }

    if (filterLevel.value) {
      filtered = filtered.filter(s => s.serviceLevel === filterLevel.value);
    }

    dataList.value = filtered;
    total.value = filtered.length;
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
  filterServiceType.value = null;
  filterStatus.value = null;
  filterAssignee.value = null;
  filterLevel.value = null;
  pagination.value.page = 1;
  loadData();
}

function openDetail(service: Service) {
  currentService.value = service;
  detailVisible.value = true;
}

function closeDetail() {
  detailVisible.value = false;
  currentService.value = null;
}

function handleAdd() {
  formData.value = {
    serviceType: 'consultation',
    serviceLevel: 'normal',
    status: 'pending'
  };
  isEdit.value = false;
  uploadFileList.value = [];
  formVisible.value = true;
}

async function handleSave(data: Partial<Service>) {
  try {
    if (isEdit.value) {
      const idx = mockServices.findIndex(s => s.id === data.id);
      if (idx !== -1) {
        mockServices[idx] = { ...mockServices[idx], ...data };
      }
      message.success('修改成功');
    } else {
      const newService = {
        id: String(mockServices.length + 1),
        serviceNo: `SR202604${String(mockServices.length + 1).padStart(4, '0')}`,
        customerName: '',
        customerId: '',
        title: '',
        description: '',
        status: 'pending',
        serviceType: 'consultation' as ServiceType,
        serviceLevel: 'normal' as ServiceLevel,
        assigneeName: '',
        assigneeId: '',
        createTime: new Date().toISOString().replace('T', ' ').substring(0, 19),
        resolveTime: null,
        satisfaction: 0,
        relatedContractId: '',
        processingRecords: [],
        ...data
      } as Service;
      mockServices.unshift(newService);
      message.success('新建成功');
    }
    formVisible.value = false;
    loadData();
  } catch {
    message.error('保存失败');
  }
}

function openAssign(service: Service) {
  assignTargetId.value = service.id;
  assignAssigneeId.value = service.assigneeId || null;
  assignFormVisible.value = true;
}

async function handleAssign() {
  if (!assignAssigneeId.value) {
    message.warning('请选择负责人');
    return;
  }
  const assignee = mockAssignees.find(a => a.value === assignAssigneeId.value);
  const idx = mockServices.findIndex(s => s.id === assignTargetId.value);
  if (idx !== -1) {
    mockServices[idx].assigneeId = assignAssigneeId.value;
    mockServices[idx].assigneeName = assignee?.label || '';
    if (mockServices[idx].status === 'pending') {
      mockServices[idx].status = 'processing';
    }
  }
  message.success('分配成功');
  assignFormVisible.value = false;
  loadData();
}

function handleAddProcessing() {
  processingFormData.value = {
    content: '',
    processingTime: '',
    completionStatus: 'pending',
    customerFeedback: ''
  };
  processingFileList.value = [];
  processingFormVisible.value = true;
}

function handleSaveProcessing() {
  if (!processingFormData.value.content) {
    message.warning('请填写处理内容');
    return;
  }
  const targetId = currentService.value?.id || resolveTargetId.value;
  if (!targetId) return;
  const record: ProcessingRecord = {
    id: String(Date.now()),
    content: processingFormData.value.content,
    processingTime: processingFormData.value.processingTime
      ? new Date(processingFormData.value.processingTime).toISOString().replace('T', ' ').substring(0, 19)
      : new Date().toISOString().replace('T', ' ').substring(0, 19),
    completionStatus: processingFormData.value.completionStatus,
    customerFeedback: processingFormData.value.customerFeedback,
    createdBy: (useAuthStore().userInfo as any)?.userId || 'system',
    createdByName: (useAuthStore().userInfo as any)?.username || '系统',
    createTime: new Date().toISOString().replace('T', ' ').substring(0, 19)
  };
  const idx = mockServices.findIndex(s => s.id === targetId);
  if (idx !== -1) {
    if (!mockServices[idx].processingRecords) {
      mockServices[idx].processingRecords = [];
    }
    mockServices[idx].processingRecords!.push(record);
    if (processingFormData.value.completionStatus === 'completed') {
      mockServices[idx].status = 'resolved';
      mockServices[idx].resolveTime = record.createTime;
    }
    if (currentService.value?.id === targetId) {
      currentService.value = { ...mockServices[idx] };
    }
  }
  message.success('处理记录已保存');
  processingFormVisible.value = false;
  resolveTargetId.value = null;
  loadData();
}

function handleResolve(service: Service) {
  dialog.warning({
    title: '确认标记解决',
    content: `确定要将服务工单"${service.title}"标记为已解决吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      const idx = mockServices.findIndex(s => s.id === service.id);
      if (idx !== -1) {
        mockServices[idx].status = 'resolved';
        mockServices[idx].resolveTime = new Date().toISOString().replace('T', ' ').substring(0, 19);
      }
      message.success('已标记为解决');
      loadData();
    }
  });
}

// 处理时间线
const processingTimeline = computed(() => {
  if (!currentService.value) return [];
  const timeline: { time: string; content: string; type: string }[] = [
    { time: currentService.value.createTime, content: '创建服务工单', type: 'create' },
    { time: currentService.value.createTime, content: '工单已提交，等待分配', type: 'submit' }
  ];

  if (currentService.value.assigneeId) {
    timeline.push({
      time: currentService.value.createTime,
      content: `分配给 ${currentService.value.assigneeName} 处理`,
      type: 'assign'
    });
  }

  const records = currentService.value.processingRecords || [];
  for (const rec of records) {
    const statusLabel: Record<string, string> = { completed: '已完成', in_progress: '进行中', pending: '待处理' };
    const statusColor: Record<string, string> = { completed: '#10b981', in_progress: '#f59e0b', pending: '#6b7280' };
    let content = rec.content;
    if (rec.completionStatus) {
      content += ` [${statusLabel[rec.completionStatus] || rec.completionStatus}]`;
    }
    if (rec.customerFeedback) {
      content += ` | 客户评价：${rec.customerFeedback}`;
    }
    content += ` - ${rec.createdByName}`;
    timeline.push({
      time: rec.processingTime || rec.createTime,
      content,
      type: 'processing_record'
    });
  }

  if (currentService.value.status === 'processing' && records.length === 0) {
    timeline.push({
      time: new Date().toISOString().replace('T', ' ').substring(0, 19),
      content: '服务处理中...',
      type: 'processing'
    });
  }

  if (currentService.value.resolveTime) {
    timeline.push({
      time: currentService.value.resolveTime,
      content: '服务已解决',
      type: 'resolved'
    });
  }

  if (currentService.value.satisfaction > 0) {
    timeline.push({
      time: currentService.value.resolveTime || '',
      content: `客户评价：${currentService.value.satisfaction}星`,
      type: 'satisfaction'
    });
  }

  return timeline;
});

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="service-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-6">
        <h1 class="text-2xl text-gray-800 font-bold">
          客户服务
          <span class="ml-2 text-sm text-gray-500 font-normal">管理客户服务工单，提升客户满意度</span>
        </h1>
      </div>

      <!-- 统计卡片 -->
      <div class="grid grid-cols-2 mb-6 gap-4 lg:grid-cols-5 sm:grid-cols-3">
        <div
          class="page-card cursor-pointer p-4"
          role="button"
          tabindex="0"
          @click="
            filterStatus = null;
            handleSearch();
          "
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <p class="text-xs text-gray-500 font-medium">服务总数</p>
          <p class="mt-1 text-2xl text-gray-800 font-bold">{{ stats.total }}</p>
          <p class="mt-1 text-xs text-gray-400">个工单</p>
        </div>
        <div
          class="page-card cursor-pointer p-4"
          role="button"
          tabindex="0"
          @click="
            filterStatus = 'pending';
            handleSearch();
          "
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <p class="text-xs text-orange-500 font-medium">待处理</p>
          <p class="mt-1 text-2xl text-orange-600 font-bold">{{ stats.pending }}</p>
          <p class="mt-1 text-xs text-gray-400">个工单</p>
        </div>
        <div
          class="page-card cursor-pointer p-4"
          role="button"
          tabindex="0"
          @click="
            filterStatus = 'processing';
            handleSearch();
          "
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <p class="text-xs text-blue-500 font-medium">处理中</p>
          <p class="mt-1 text-2xl text-blue-600 font-bold">{{ stats.processing }}</p>
          <p class="mt-1 text-xs text-gray-400">个工单</p>
        </div>
        <div
          class="page-card cursor-pointer p-4"
          role="button"
          tabindex="0"
          @click="
            filterStatus = 'resolved';
            handleSearch();
          "
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <p class="text-xs text-green-500 font-medium">已解决</p>
          <p class="mt-1 text-2xl text-green-600 font-bold">{{ stats.resolved }}</p>
          <p class="mt-1 text-xs text-gray-400">个工单</p>
        </div>
        <div class="page-card p-4">
          <p class="text-xs text-purple-500 font-medium">客户满意度</p>
          <p class="mt-1 text-2xl text-purple-600 font-bold">{{ stats.satisfaction }}</p>
          <p class="mt-1 text-xs text-gray-400">平均评分</p>
        </div>
      </div>

      <!-- 主内容卡片 -->
      <div class="page-card p-6">
        <!-- 搜索和筛选 -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索服务编号、客户名、标题..."
            clearable
            style="width: 240px"
            @keyup.enter="handleSearch"
          />
          <NSelect
            v-model:value="filterServiceType"
            :options="ServiceTypeOptions"
            placeholder="服务类型"
            clearable
            style="width: 120px"
          />
          <NSelect
            v-model:value="filterStatus"
            :options="ServiceStatusOptions"
            placeholder="服务状态"
            clearable
            style="width: 120px"
          />
          <NSelect
            v-model:value="filterAssignee"
            :options="mockAssignees"
            placeholder="负责人"
            clearable
            style="width: 120px"
          />
          <NSelect
            v-model:value="filterLevel"
            :options="ServiceLevelOptions"
            placeholder="服务等级"
            clearable
            style="width: 120px"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <NButton type="primary" @click="handleAdd">新建服务</NButton>
        </div>

        <!-- 数据表格 -->
        <NDataTable
          :columns="columns"
          :data="dataList"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: Service) => row.id"
          :row-class-name="() => 'cursor-pointer'"
          striped
          @update:page="
            (page: number) => {
              pagination.page = page;
            }
          "
          @update:page-size="
            (size: number) => {
              pagination.pageSize = size;
            }
          "
        />
      </div>
    </div>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detailVisible" :width="drawerWidth" placement="right">
      <NDrawerContent title="服务详情" closable @close="closeDetail">
        <template v-if="currentService">
          <div class="space-y-4">
            <!-- 第一行：基本信息 | 客户信息 | 服务内容 -->
            <NGrid :cols="3" :x-gap="16" :y-gap="16">
              <NGridItem>
                <div class="rounded-lg bg-gray-50 p-4">
                  <h3 class="mb-3 flex items-center text-base text-gray-800 font-semibold">
                    <span class="mr-2 h-5 w-1 rounded bg-blue-500"></span>
                    基本信息
                  </h3>
                  <div class="space-y-3">
                    <div class="flex justify-between">
                      <span class="text-gray-500">服务编号</span>
                      <span class="font-medium">{{ currentService.serviceNo }}</span>
                    </div>
                    <div class="flex justify-between">
                      <span class="text-gray-500">服务类型</span>
                      <NTag
                        size="small"
                        :style="{
                          backgroundColor: ServiceTypeColors[currentService.serviceType] + '20',
                          color: ServiceTypeColors[currentService.serviceType]
                        }"
                      >
                        {{ ServiceTypeLabels[currentService.serviceType] }}
                      </NTag>
                    </div>
                    <div class="flex justify-between">
                      <span class="text-gray-500">服务等级</span>
                      <NTag
                        size="small"
                        :style="{
                          backgroundColor: ServiceLevelColors[currentService.serviceLevel],
                          color: ServiceLevelTextColors[currentService.serviceLevel]
                        }"
                      >
                        {{ ServiceLevelLabels[currentService.serviceLevel] }}
                      </NTag>
                    </div>
                    <div class="flex justify-between">
                      <span class="text-gray-500">服务状态</span>
                      <NTag
                        size="small"
                        :style="{
                          backgroundColor: ServiceStatusColors[currentService.status] + '20',
                          color: ServiceStatusColors[currentService.status]
                        }"
                      >
                        {{ ServiceStatusLabels[currentService.status] }}
                      </NTag>
                    </div>
                  </div>
                </div>
              </NGridItem>

              <NGridItem>
                <div class="rounded-lg bg-gray-50 p-4">
                  <h3 class="mb-3 flex items-center text-base text-gray-800 font-semibold">
                    <span class="mr-2 h-5 w-1 rounded bg-green-500"></span>
                    客户信息
                  </h3>
                  <div class="space-y-3">
                    <div class="flex justify-between">
                      <span class="text-gray-500">客户名称</span>
                      <span class="font-medium">{{ currentService.customerName }}</span>
                    </div>
                    <div class="flex justify-between">
                      <span class="text-gray-500">关联合同</span>
                      <span class="text-blue-500">{{ currentService.relatedContractId || '-' }}</span>
                    </div>
                  </div>
                </div>
              </NGridItem>

              <NGridItem>
                <div class="rounded-lg bg-gray-50 p-4">
                  <h3 class="mb-3 flex items-center text-base text-gray-800 font-semibold">
                    <span class="mr-2 h-5 w-1 rounded bg-purple-500"></span>
                    服务内容
                  </h3>
                  <div class="space-y-3">
                    <div>
                      <span class="mb-1 block text-gray-500">服务标题</span>
                      <span class="font-medium">{{ currentService.title }}</span>
                    </div>
                    <div>
                      <span class="mb-1 block text-gray-500">服务描述</span>
                      <p class="whitespace-pre-wrap text-gray-700">{{ currentService.description }}</p>
                    </div>
                  </div>
                </div>
              </NGridItem>
            </NGrid>

            <!-- 第二行：处理信息（占两列）| 处理时间线（占一列） -->
            <NGrid :cols="3" :x-gap="16" :y-gap="16">
              <NGridItem class="col-span-2">
                <div class="rounded-lg bg-gray-50 p-4">
                  <div class="mb-3 flex items-center justify-between">
                    <h3 class="flex items-center text-base text-gray-800 font-semibold">
                      <span class="mr-2 h-5 w-1 rounded bg-orange-500"></span>
                      处理信息
                    </h3>
                    <NSpace :size="8">
                      <NButton
                        size="small"
                        type="info"
                        @click="
                          () => {
                            assignTargetId = currentService!.id;
                            assignAssigneeId = currentService!.assigneeId || null;
                            assignFormVisible = true;
                          }
                        "
                      >
                        分配
                      </NButton>
                      <NButton size="small" type="primary" @click="handleAddProcessing">新增处理记录</NButton>
                    </NSpace>
                  </div>
                  <div class="space-y-3">
                    <div class="flex justify-between">
                      <span class="text-gray-500">负责人</span>
                      <span class="font-medium">{{ currentService.assigneeName || '-' }}</span>
                    </div>
                    <div class="flex justify-between">
                      <span class="text-gray-500">创建时间</span>
                      <span>{{ currentService.createTime }}</span>
                    </div>
                    <div class="flex justify-between">
                      <span class="text-gray-500">解决时间</span>
                      <span>{{ currentService.resolveTime || '-' }}</span>
                    </div>
                    <div class="flex justify-between">
                      <span class="text-gray-500">客户满意度</span>
                      <NRate
                        v-if="currentService.satisfaction > 0"
                        :value="currentService.satisfaction"
                        readonly
                        size="small"
                      />
                      <span v-else class="text-gray-400">未评价</span>
                    </div>
                  </div>
                  <!-- 处理记录历史 -->
                  <div
                    v-if="currentService.processingRecords && currentService.processingRecords.length > 0"
                    class="mt-3 space-y-2"
                  >
                    <p class="text-xs text-gray-500 font-medium">处理记录</p>
                    <div
                      v-for="rec in currentService.processingRecords"
                      :key="rec.id"
                      class="border border-gray-200 rounded-lg bg-white p-3 text-sm"
                    >
                      <div class="mb-1 flex items-start justify-between">
                        <span class="text-gray-800">{{ rec.content }}</span>
                        <NTag
                          v-if="rec.completionStatus"
                          size="tiny"
                          :type="
                            rec.completionStatus === 'completed'
                              ? 'success'
                              : rec.completionStatus === 'in_progress'
                                ? 'warning'
                                : 'default'
                          "
                        >
                          {{ { completed: '已完成', in_progress: '进行中', pending: '待处理' }[rec.completionStatus] }}
                        </NTag>
                      </div>
                      <div class="text-xs text-gray-400">
                        <span>{{ rec.createdByName }}</span>
                        <span class="mx-1">|</span>
                        <span>{{ rec.processingTime || rec.createTime }}</span>
                        <span v-if="rec.customerFeedback" class="mx-1">|</span>
                        <span v-if="rec.customerFeedback" class="text-purple-500">
                          客户评价：{{ rec.customerFeedback }}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </NGridItem>

              <NGridItem>
                <div class="rounded-lg bg-gray-50 p-4">
                  <h3 class="mb-3 flex items-center text-base text-gray-800 font-semibold">
                    <span class="mr-2 h-5 w-1 rounded bg-teal-500"></span>
                    处理时间线
                  </h3>
                  <NScrollbar style="max-height: 300px">
                    <div class="space-y-4">
                      <div
                        v-for="(item, index) in processingTimeline"
                        :key="index"
                        class="relative border-l-2 border-gray-200 pb-4 pl-6 last:pb-0"
                      >
                        <div
                          class="absolute left-0 top-0 h-3 w-3 rounded-full -translate-x-1.5"
                          :class="{
                            'bg-blue-500': item.type === 'create',
                            'bg-gray-400': item.type === 'submit',
                            'bg-orange-500': item.type === 'assign',
                            'bg-yellow-500': item.type === 'processing',
                            'bg-green-500': item.type === 'resolved',
                            'bg-purple-500': item.type === 'satisfaction',
                            'bg-cyan-500': item.type === 'processing_record'
                          }"
                        ></div>
                        <div class="rounded-lg bg-white p-3">
                          <p class="text-sm text-gray-800 font-medium">{{ item.content }}</p>
                          <p class="mt-1 text-xs text-gray-400">{{ item.time }}</p>
                        </div>
                      </div>
                    </div>
                  </NScrollbar>
                </div>
              </NGridItem>
            </NGrid>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建/编辑表单弹窗 -->
    <NModal
      v-model:show="formVisible"
      preset="card"
      :title="isEdit ? '编辑服务' : '新建服务'"
      style="width: 90%; max-width: 900px"
    >
      <NForm label-placement="left" label-width="100">
        <NGrid :cols="2" :x-gap="16">
          <NGridItem class="col-span-2">
            <NFormItem label="服务标题" required>
              <NInput v-model:value="formData.title" placeholder="请输入服务标题" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="客户名称" required>
              <NSelect
                v-model:value="formData.customerId"
                :options="mockCustomers"
                placeholder="请选择客户"
                filterable
                @update:value="
                  val => {
                    const cust = mockCustomers.find(c => c.value === val);
                    if (cust) formData.customerName = cust.label;
                  }
                "
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="关联合同">
              <NInput v-model:value="formData.relatedContractId" placeholder="请输入合同编号" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="服务类型" required>
              <NSelect v-model:value="formData.serviceType" :options="ServiceTypeOptions" placeholder="请选择" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="服务等级">
              <NSelect v-model:value="formData.serviceLevel" :options="ServiceLevelOptions" placeholder="请选择" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="负责人">
              <NSelect
                v-model:value="formData.assigneeId"
                :options="mockAssignees"
                placeholder="请选择负责人"
                clearable
                @update:value="
                  val => {
                    const user = mockAssignees.find(u => u.value === val);
                    if (user) formData.assigneeName = user.label;
                  }
                "
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="服务状态">
              <NSelect v-model:value="formData.status" :options="ServiceStatusOptions" placeholder="请选择" />
            </NFormItem>
          </NGridItem>
        </NGrid>
        <NFormItem label="服务描述">
          <RichTextEditor v-model="formData.description" placeholder="请详细描述服务内容..." :height="160" />
        </NFormItem>
        <NFormItem label="附件上传">
          <NUpload
            v-model:file-list="uploadFileList"
            multiple
            :max="5"
            :headers="{ Authorization: 'Bearer ' + (useAuthStore().token || '') }"
            action="/api/crm/service/upload"
            :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
            accept="*"
          >
            <NButton size="small">
              <template #icon>
                <Icon icon="carbon:upload" aria-hidden="true" />
              </template>
              上传附件
            </NButton>
          </NUpload>
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="formVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSave(formData)">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 分配负责人弹窗 -->
    <NModal v-model:show="assignFormVisible" preset="card" title="分配负责人" style="width: 400px">
      <NForm label-placement="left" label-width="80">
        <NFormItem label="选择负责人" required>
          <NSelect v-model:value="assignAssigneeId" :options="mockAssignees" placeholder="请选择负责人" filterable />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="assignFormVisible = false">取消</NButton>
          <NButton type="primary" @click="handleAssign">确认分配</NButton>
        </div>
      </template>
    </NModal>

    <!-- 处理记录表单弹窗 -->
    <NModal
      v-model:show="processingFormVisible"
      preset="card"
      :title="currentService ? '新增处理记录' : '服务处理'"
      style="width: 90%; max-width: 700px"
      :mask-closable="false"
    >
      <NForm :model="processingFormData" label-placement="top">
        <NFormItem label="处理内容" required>
          <NInput
            v-model:value="processingFormData.content"
            type="textarea"
            :rows="3"
            placeholder="请填写本次处理内容"
          />
        </NFormItem>
        <NFormItem label="附件上传">
          <NUpload
            v-model:file-list="processingFileList"
            multiple
            :max="5"
            :headers="{ Authorization: 'Bearer ' + (useAuthStore().token || '') }"
            action="/api/crm/service/processing/upload"
            :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
            accept="*"
          >
            <NButton size="small">
              <template #icon>
                <Icon icon="carbon:upload" aria-hidden="true" />
              </template>
              上传附件
            </NButton>
          </NUpload>
        </NFormItem>
        <NGrid :cols="2" :x-gap="16">
          <NGridItem>
            <NFormItem label="处理时间">
              <NDatePicker
                v-model:value="processingFormData.processingTime"
                type="datetime"
                clearable
                style="width: 100%"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="完成情况">
              <NRadioGroup v-model:value="processingFormData.completionStatus">
                <NRadio value="completed">已完成</NRadio>
                <NRadio value="in_progress">进行中</NRadio>
                <NRadio value="pending">待处理</NRadio>
              </NRadioGroup>
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="客户评价">
              <NInput v-model:value="processingFormData.customerFeedback" placeholder="请填写客户评价" />
            </NFormItem>
          </NGridItem>
        </NGrid>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="processingFormVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSaveProcessing">保存</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
/* 20261221-chenweihua：页面底色与卡片样式对齐 /crm/dashboard（卡片布局） */
.service-container {
  height: 100%;
  overflow: auto;
  background: var(--fill-2, rgb(247, 248, 250));
}

/* 深色下沿用外壳布局底色，避免页面底色与卡片明暗倒挂 */
:global(html.dark) .service-container {
  background: transparent;
}

/* 卡片容器：亮色白底、暗色用 surface 令牌，圆角与阴影同工作台 NCard */
.page-card {
  border-radius: 12px;
  background: var(--surface-bg-color);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  transition: box-shadow 0.2s;
}

.page-card:hover {
  box-shadow: var(--shadow-2);
}

.col-span-2 {
  grid-column: span 2;
}

:deep(.n-editor) {
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  overflow: hidden;
}
</style>

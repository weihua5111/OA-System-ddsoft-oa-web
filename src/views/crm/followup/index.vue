<script setup lang="ts">
/**
 * CRM跟进记录页面
 * @author chenweihua
 * @date 2026-04-23
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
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
  NIcon,
  NIconWrapper,
  NInput,
  NPopover,
  NScrollbar,
  NSelect,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NUpload,
  NUploadDragger,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import { AddOutline, SearchOutline, TrashOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import FollowupRecordForm from '../components/FollowupRecordForm.vue';
import FollowupDetailDrawer from '../components/FollowupDetailDrawer.vue';
import { demoMode } from '../demo/mode';

defineOptions({ name: 'CrmFollowup' });

const message = useMessage();
const dialog = useDialog();
const route = useRoute();
const router = useRouter();

// ==================== 类型定义 ====================

/** 跟进方式 */
export type FollowupMethod = 'phone' | 'wechat' | 'qq' | 'visit' | 'meeting' | 'email' | 'sms' | 'other';

/** 沟通结果 */
export type CommunicationResult =
  'initial_intent' | 'clear_demand' | 'rejected' | 'not_consider' | 'deal_closed' | 'need_contact';

/** 重要程度 */
export type ImportanceLevel = 'normal' | 'important' | 'very_important';

/** 计划状态 */
export type PlanStatus = 'pending' | 'completed' | 'cancelled' | 'overdue';

/** 优先级 */
export type PriorityLevel = 'low' | 'medium' | 'high' | 'urgent';

/** 跟进记录（已完成的） */
export interface FollowupRecord {
  id: string;
  customerId: string;
  customerName: string;
  contactId?: string;
  contactName?: string;
  followBy: string;
  followByName: string;
  followTime: string;
  followMethod: FollowupMethod;
  followSubject: string;
  followContent: string;
  customerFeedback: string;
  communicationResult: CommunicationResult;
  unresolvedIssue: string;
  nextFollowPlanTime: number | null;
  nextFollowGoal: string;
  nextFollowSuggestion: string;
  importance: ImportanceLevel;
  hasOpportunity: boolean;
  opportunityId?: string;
  orderId?: string;
  attachments?: string[];
  remarks?: string;
  // 计划相关字段
  planOwner?: string;
  planOwnerName?: string;
  planFollowTime?: string;
  planFollowMethod?: FollowupMethod;
  planSubject?: string;
  planPurpose?: string;
  planContent?: string;
  priority?: PriorityLevel;
  reminderTime?: string;
  createTime: string;
  updateTime: string;
  // 客户详细信息
  creditCode?: string; // 统一社会信用代码
  legalPerson?: string; // 法人
  cooperationProducts?: string[]; // 合作意向产品/服务
  registeredAddress?: string; // 注册地址
  businessAddress?: string; // 经营地址
  ownerName?: string; // 负责人
  teamName?: string; // 所属团队
  contactPhone?: string; // 联系电话
  // 新增字段
  publicPoolStatus?: string; // 公海状态
  customerLevel?: string; // 级别 1-5级
  scale?: string; // 规模
  website?: string; // 网站
  customerTags?: string[]; // 客户标签
}

/** 规模类型 */
export type CustomerScale = 'micro' | 'small' | 'medium' | 'medium_large' | 'large' | 'super_large';

/** 跟进计划（待执行的） */
export interface FollowupPlan {
  id: string;
  customerId: string;
  customerName: string;
  contactId?: string;
  contactName?: string;
  planCreator: string;
  planCreatorName: string;
  planOwner: string;
  planOwnerName: string;
  planFollowTime: string;
  planFollowMethod: FollowupMethod;
  planSubject: string;
  planPurpose: string;
  planContent: string;
  priority: PriorityLevel;
  planStatus: PlanStatus;
  reminderTime?: string;
  opportunityId?: string;
  completionNote?: string;
  actualCompleteTime?: string;
  remarks?: string;
  createTime: string;
}

/** 跟进记录表单数据（包含跟进计划） */
export interface FollowupRecordFormData {
  id?: string;
  customerId: string;
  customerName?: string;
  contactId?: string;
  followBy?: string;
  followByName?: string;
  followMethod: FollowupMethod;
  followSubject: string;
  followContent: string;
  followTime: number | null;
  customerFeedback: string;
  communicationResult: CommunicationResult;
  unresolvedIssue: string;
  nextFollowPlanTime: number | null;
  nextFollowGoal: string;
  nextFollowSuggestion: string;
  importance: ImportanceLevel;
  hasOpportunity: boolean;
  opportunityId?: string;
  orderId?: string;
  remarks?: string;
  // 关联计划字段
  relatedPlanId?: string;
  planStatus?: string;
  planRemarks?: string;
  // 跟进计划字段
  planOwner?: string;
  planFollowTime?: number | null;
  planFollowMethod?: FollowupMethod;
  planSubject?: string;
  planPurpose?: string;
  planContent?: string;
  priority?: PriorityLevel;
  reminderTime?: number | null;
}

/** 跟进计划表单数据 */
export interface FollowupPlanFormData {
  id?: string;
  customerId: string;
  customerName?: string;
  contactId?: string;
  planOwner: string;
  planOwnerName?: string;
  planFollowTime: number | null;
  planFollowMethod: FollowupMethod;
  planSubject: string;
  planPurpose: string;
  planContent: string;
  priority: PriorityLevel;
  reminderTime?: number | null;
  opportunityId?: string;
  remarks?: string;
}

/** 跟进方式选项 */
const followupMethodOptions = [
  { label: '电话', value: 'phone' },
  { label: '微信', value: 'wechat' },
  { label: '企微', value: 'qq' },
  { label: '面谈', value: 'visit' },
  { label: '会议', value: 'meeting' },
  { label: '邮件', value: 'email' },
  { label: '短信', value: 'sms' },
  { label: '其他', value: 'other' }
];

/** 沟通结果选项 */
const communicationResultOptions = [
  { label: '初步意向', value: 'initial_intent' },
  { label: '需求明确', value: 'clear_demand' },
  { label: '拒绝', value: 'rejected' },
  { label: '暂不考虑', value: 'not_consider' },
  { label: '已成交', value: 'deal_closed' },
  { label: '需再联系', value: 'need_contact' }
];

/** 重要程度选项 */
const importanceOptions = [
  { label: '一般', value: 'normal' },
  { label: '重要', value: 'important' },
  { label: '非常重要', value: 'very_important' }
];

/** 计划状态选项 */
const planStatusOptions = [
  { label: '待跟进', value: 'pending' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'cancelled' },
  { label: '已逾期', value: 'overdue' }
];

/** 优先级选项 */
const priorityOptions = [
  { label: '低', value: 'low' },
  { label: '中', value: 'medium' },
  { label: '高', value: 'high' },
  { label: '紧急', value: 'urgent' }
];

/** 跟进人选项 */
const followupOwnerOptions = [
  { label: '张三', value: 'owner_001' },
  { label: '李四', value: 'owner_002' },
  { label: '王五', value: 'owner_003' },
  { label: '赵六', value: 'owner_004' },
  { label: '孙七', value: 'owner_005' },
  { label: '周八', value: 'owner_006' }
];

/** 计划目的选项 */
const planPurposeOptions = [
  { label: '需求确认', value: '需求确认' },
  { label: '报价沟通', value: '报价沟通' },
  { label: '合同洽谈', value: '合同洽谈' },
  { label: '售后回访', value: '售后回访' },
  { label: '催款', value: '催款' },
  { label: '节日关怀', value: '节日关怀' },
  { label: '其他', value: '其他' }
];

// ==================== Mock 数据 ====================

const mockCustomers = [
  '北京华盛科技有限公司',
  '上海鼎新信息技术有限公司',
  '深圳前海创新科技集团',
  '广州云智数据服务有限公司',
  '杭州数字未来网络科技',
  '成都天府智能科技有限公司',
  '武汉光谷创新软件股份',
  '南京紫金山软件集团'
];

const mockContacts = [
  { name: '张经理', phone: '138****1234' },
  { name: '李总监', phone: '139****5678' },
  { name: '王总', phone: '137****9012' },
  { name: '赵经理', phone: '136****3456' },
  { name: '刘总', phone: '135****7890' }
];

function generateMockFollowupRecords(): FollowupRecord[] {
  const records: FollowupRecord[] = [];
  const methods: FollowupMethod[] = ['phone', 'wechat', 'visit', 'meeting', 'email'];
  const results: CommunicationResult[] = ['initial_intent', 'clear_demand', 'need_contact', 'rejected'];
  const importances: ImportanceLevel[] = ['normal', 'important', 'very_important'];
  const owners = [
    { id: 'owner_001', name: '张三' },
    { id: 'owner_002', name: '李四' },
    { id: 'owner_003', name: '王五' },
    { id: 'owner_004', name: '赵六' }
  ];
  const subjects = ['初次电话沟通', '产品方案介绍', '需求深度调研', '商务报价洽谈', '技术方案评审', '合同细节确认'];
  const contents = [
    '与客户进行了深入的需求沟通，了解了其当前面临的业务痛点，并提供了初步的解决方案建议。客户对我们的产品表现出浓厚兴趣。',
    '向客户展示了产品Demo，重点介绍了核心功能和行业解决方案，获得了客户的高度认可，表示会安排内部评审。',
    '提供了详细的解决方案和报价，等待客户内部评审。客户表示会在一周内给出反馈，并计划安排技术对接。',
    '与客户技术负责人进行了技术对接，确认了系统对接方案和技术实现细节，技术方案基本达成一致。'
  ];

  for (let i = 0; i < 50; i++) {
    const customerIdx = i % mockCustomers.length;
    const owner = owners[i % owners.length];
    const contact = mockContacts[i % mockContacts.length];
    const followTime = new Date(Date.now() - i * 2 * 24 * 60 * 60 * 1000);
    const createTime = new Date(followTime.getTime() - 60 * 60 * 1000);

    records.push({
      id: `fr_${String(i + 1).padStart(4, '0')}`,
      customerId: `cust_${customerIdx + 1}`,
      customerName: mockCustomers[customerIdx],
      contactId: `contact_${customerIdx + 1}`,
      contactName: contact.name,
      followBy: owner.id,
      followByName: owner.name,
      followTime: followTime.toISOString().replace('T', ' ').substring(0, 16),
      followMethod: methods[i % methods.length],
      followSubject: subjects[i % subjects.length],
      followContent: contents[i % contents.length],
      customerFeedback: ['表示有兴趣', '需要内部讨论', '价格太高', '技术方案满意', '考虑竞品对比'][i % 5],
      communicationResult: results[i % results.length],
      unresolvedIssue: i % 3 === 0 ? '价格方案需要进一步优化' : '',
      nextFollowPlanTime: new Date(followTime.getTime() + 7 * 24 * 60 * 60 * 1000).getTime(),
      nextFollowGoal: ['确认采购意向', '完成技术对接', '签署合同', '等待内部评审'][i % 4],
      nextFollowSuggestion: ['一周后电话回访', '下周安排演示', '等待客户反馈', '准备详细方案'][i % 4],
      importance: importances[i % importances.length],
      hasOpportunity: i % 3 === 0,
      opportunityId: i % 3 === 0 ? `opp_${String(i + 1).padStart(4, '0')}` : undefined,
      orderId: i % 10 === 0 ? `order_${String(i + 1).padStart(4, '0')}` : undefined,
      remarks: i % 4 === 0 ? '客户决策周期较长，需耐心跟进' : undefined,
      createTime: createTime.toISOString().replace('T', ' ').substring(0, 19),
      updateTime: followTime.toISOString().replace('T', ' ').substring(0, 19),
      // 客户详细信息
      creditCode: `9375100${String(6856948 + i).padStart(3, '0')}`,
      legalPerson: `法人${String(98 + i)}`,
      cooperationProducts: ['人力资源系统', 'OA办公系统', 'CRM系统'],
      registeredAddress: '北京朝阳区科技园850号',
      businessAddress: '北京朝阳区科技园850号',
      ownerName: ['张三', '李四', '王五'][i % 3],
      teamName: ['销售一部', '销售二部', '销售三部'][i % 3],
      contactPhone: `1414112${String(4468 + i).padStart(4, '0')}`,
      // 新增字段
      publicPoolStatus: i % 5 === 0 ? '公海池' : '私海客户',
      customerLevel: `${String((i % 5) + 1)}级`,
      scale: ['微型', '小型', '中型', '中大型', '大型', '超大型'][i % 6],
      website: `www.company${i + 1}.com`,
      customerTags: i % 2 === 0 ? ['重点客户', '高潜力'] : ['老客户']
    });
  }
  return records;
}

function generateMockFollowupPlans(): FollowupPlan[] {
  const plans: FollowupPlan[] = [];
  const methods: FollowupMethod[] = ['phone', 'wechat', 'visit', 'meeting'];
  const priorities: PriorityLevel[] = ['low', 'medium', 'high', 'urgent'];
  const statuses: PlanStatus[] = ['pending', 'pending', 'pending', 'completed'];
  const owners = [
    { id: 'owner_001', name: '张三' },
    { id: 'owner_002', name: '李四' },
    { id: 'owner_003', name: '王五' },
    { id: 'owner_004', name: '赵六' }
  ];
  const subjects = ['电话回访确认需求', '发送产品资料', '安排线下演示', '商务报价沟通', '合同签署跟进'];
  const purposes = ['需求确认', '报价沟通', '合同洽谈', '售后回访', '催款', '节日关怀'];

  for (let i = 0; i < 30; i++) {
    const customerIdx = i % mockCustomers.length;
    const owner = owners[i % owners.length];
    const planTime = new Date(Date.now() + (i - 5) * 24 * 60 * 60 * 1000);
    const createTime = new Date(planTime.getTime() - 3 * 24 * 60 * 60 * 1000);

    let status: PlanStatus = statuses[i % statuses.length];
    if (status === 'pending' && planTime < new Date()) {
      status = 'overdue';
    }

    plans.push({
      id: `fp_${String(i + 1).padStart(4, '0')}`,
      customerId: `cust_${customerIdx + 1}`,
      customerName: mockCustomers[customerIdx],
      contactId: `contact_${customerIdx + 1}`,
      contactName: mockContacts[i % mockContacts.length].name,
      planCreator: owner.id,
      planCreatorName: owner.name,
      planOwner: owner.id,
      planOwnerName: owner.name,
      planFollowTime: planTime.toISOString().split('T')[0],
      planFollowMethod: methods[i % methods.length],
      planSubject: subjects[i % subjects.length],
      planPurpose: purposes[i % purposes.length],
      planContent: `准备与客户沟通${purposes[i % purposes.length]}相关事项，确认客户当前需求和反馈。`,
      priority: priorities[i % priorities.length],
      planStatus: status,
      reminderTime:
        i % 2 === 0
          ? new Date(planTime.getTime() - 30 * 60 * 1000).toISOString().replace('T', ' ').substring(0, 16)
          : undefined,
      opportunityId: i % 4 === 0 ? `opp_${String(i + 1).padStart(4, '0')}` : undefined,
      completionNote: status === 'completed' ? '已完成当面沟通，客户表示需要内部讨论后回复' : undefined,
      actualCompleteTime:
        status === 'completed'
          ? new Date(planTime.getTime() + 2 * 60 * 60 * 1000).toISOString().replace('T', ' ').substring(0, 16)
          : undefined,
      remarks: i % 5 === 0 ? '客户近期较忙，注意选择合适时间联系' : undefined,
      createTime: createTime.toISOString().replace('T', ' ').substring(0, 19)
    });
  }
  return plans;
}

// 20261123-chenweihua：关闭演示后本页不再展示内联静态数据（跟进接口尚未接入后台）
const allFollowupRecords = ref<FollowupRecord[]>(demoMode.value ? generateMockFollowupRecords() : []);
const allFollowupPlans = ref<FollowupPlan[]>(demoMode.value ? generateMockFollowupPlans() : []);

// ==================== 状态 ====================

const activeTab = ref('record');
const loading = ref(false);
const recordList = ref<FollowupRecord[]>([]);
const planList = ref<FollowupPlan[]>([]);
const totalRecords = ref(0);
const totalPlans = ref(0);

const pagination = ref({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true
});

// 搜索筛选
const searchKeyword = ref('');
const filterMethod = ref<string | null>(null);
const filterResult = ref<string | null>(null);
const filterImportance = ref<string | null>(null);
const filterOwner = ref<string | null>(null);
const filterDateRange = ref<[number, number] | null>(null);

// 计划筛选
const filterPlanStatus = ref<string | null>(null);
const filterPriority = ref<string | null>(null);

// 客户选择列表
const customerOptions = demoMode.value
  ? mockCustomers.map((name, idx) => ({
      label: name,
      value: `cust_${idx + 1}`
    }))
  : [];

const contactOptions = demoMode.value
  ? mockContacts.map((c, idx) => ({
      label: `${c.name} (${c.phone})`,
      value: `contact_${idx + 1}`
    }))
  : [];

// 抽屉状态
const recordFormVisible = ref(false);
const recordFormKey = ref(0);
const planFormVisible = ref(false);
const recordFormData = ref<FollowupRecordFormData>({
  customerId: '',
  followMethod: 'phone',
  followSubject: '',
  followContent: '',
  followTime: Date.now(),
  customerFeedback: '',
  communicationResult: 'initial_intent',
  unresolvedIssue: '',
  nextFollowPlanTime: Date.now() + 7 * 24 * 60 * 60 * 1000,
  nextFollowGoal: '',
  nextFollowSuggestion: '',
  importance: 'normal',
  hasOpportunity: false,
  planOwner: '',
  planFollowTime: null,
  planFollowMethod: 'phone',
  planSubject: '',
  planPurpose: '',
  planContent: '',
  priority: 'medium',
  reminderTime: null,
  planStatus: 'pending',
  planRemarks: ''
});

const planOptions = ref<Array<{ label: string; value: string }>>([]);

const planFormData = ref<FollowupPlanFormData>({
  customerId: '',
  planOwner: '',
  planFollowTime: null,
  planFollowMethod: 'phone',
  planSubject: '',
  planPurpose: '',
  planContent: '',
  priority: 'medium'
});

const isRecordEdit = ref(false);
const isRecordView = ref(false);
const isPlanEdit = ref(false);

// 详情抽屉
const detailDrawerVisible = ref(false);
const currentDetailRecord = ref<any>(null);

// 抽屉宽度
const drawerWidth = computed(() => {
  return Math.round(window.innerWidth * 0.85);
});

// 计算属性 - 替换模板中的filter方法调用
const dealClosedCount = computed(
  () => allFollowupRecords.value.filter(r => r.communicationResult === 'deal_closed').length
);
const hasOpportunityCount = computed(() => allFollowupRecords.value.filter(r => r.hasOpportunity).length);
const veryImportantCount = computed(
  () => allFollowupRecords.value.filter(r => r.importance === 'very_important').length
);
const pendingPlanCount = computed(() => allFollowupPlans.value.filter(p => p.planStatus === 'pending').length);
const overduePlanCount = computed(() => allFollowupPlans.value.filter(p => p.planStatus === 'overdue').length);
const completedPlanCount = computed(() => allFollowupPlans.value.filter(p => p.planStatus === 'completed').length);

// ==================== 方法映射 ====================

const methodLabels: Record<FollowupMethod, string> = {
  phone: '电话',
  wechat: '微信',
  qq: '企微',
  visit: '面谈',
  meeting: '会议',
  email: '邮件',
  sms: '短信',
  other: '其他'
};

const methodColors: Record<FollowupMethod, string> = {
  phone: '#3b82f6',
  wechat: '#22c55e',
  qq: '#10b981',
  visit: '#f59e0b',
  meeting: '#8b5cf6',
  email: '#6366f1',
  sms: '#ec4899',
  other: '#6b7280'
};

const resultLabels: Record<CommunicationResult, string> = {
  initial_intent: '初步意向',
  clear_demand: '需求明确',
  rejected: '拒绝',
  not_consider: '暂不考虑',
  deal_closed: '已成交',
  need_contact: '需再联系'
};

const resultColors: Record<CommunicationResult, string> = {
  initial_intent: '#3b82f6',
  clear_demand: '#22c55e',
  rejected: '#ef4444',
  not_consider: '#6b7280',
  deal_closed: '#10b981',
  need_contact: '#f59e0b'
};

const importanceLabels: Record<ImportanceLevel, string> = {
  normal: '一般',
  important: '重要',
  very_important: '非常重要'
};

const importanceColors: Record<ImportanceLevel, string> = {
  normal: '#6b7280',
  important: '#f59e0b',
  very_important: '#ef4444'
};

const planStatusLabels: Record<PlanStatus, string> = {
  pending: '待跟进',
  completed: '已完成',
  cancelled: '已取消',
  overdue: '已逾期'
};

const planStatusColors: Record<PlanStatus, string> = {
  pending: '#3b82f6',
  completed: '#22c55e',
  cancelled: '#6b7280',
  overdue: '#ef4444'
};

const priorityLabels: Record<PriorityLevel, string> = {
  low: '低',
  medium: '中',
  high: '高',
  urgent: '紧急'
};

const priorityColors: Record<PriorityLevel, string> = {
  low: '#6b7280',
  medium: '#3b82f6',
  high: '#f59e0b',
  urgent: '#ef4444'
};

// ==================== 详情页辅助函数 ====================

function getImportanceTagType(importance: ImportanceLevel): 'default' | 'info' | 'warning' | 'error' {
  const types: Record<ImportanceLevel, 'default' | 'info' | 'warning' | 'error'> = {
    normal: 'default',
    important: 'warning',
    very_important: 'error'
  };
  return types[importance] || 'default';
}

function formatDate(timestamp: number | null): string {
  if (!timestamp) return '-';
  const date = new Date(timestamp);
  return date.toLocaleDateString(getLocale(), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
}

function formatDateTime(timestamp: number | null | string): string {
  if (!timestamp) return '-';
  const date = new Date(timestamp);
  return date.toLocaleString(getLocale(), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// ==================== 表格列定义 ====================

const recordColumns: DataTableColumns<FollowupRecord> = [
  {
    title: '跟进时间',
    key: 'followTime',
    width: 150,
    sorter: (a, b) => new Date(a.followTime).getTime() - new Date(b.followTime).getTime(),
    render(row) {
      return h('span', { class: 'text-gray-700' }, row.followTime.substring(0, 16));
    }
  },
  {
    title: '客户名称',
    key: 'customerName',
    width: 180,
    ellipsis: { tooltip: true },
    render(row) {
      return h('span', { class: 'text-blue-600 font-medium' }, row.customerName);
    }
  },
  {
    title: '跟进方式',
    key: 'followMethod',
    width: 80,
    render(row) {
      const color = methodColors[row.followMethod];
      return h(
        NTag,
        {
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${color}15`, color }
        },
        { default: () => methodLabels[row.followMethod] }
      );
    }
  },
  {
    title: '跟进主题',
    key: 'followSubject',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '沟通结果',
    key: 'communicationResult',
    width: 90,
    render(row) {
      const color = resultColors[row.communicationResult];
      return h(
        NTag,
        {
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${color}15`, color }
        },
        { default: () => resultLabels[row.communicationResult] }
      );
    }
  },
  {
    title: '重要程度',
    key: 'importance',
    width: 90,
    render(row) {
      const color = importanceColors[row.importance];
      return h(
        NTag,
        {
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${color}15`, color }
        },
        { default: () => importanceLabels[row.importance] }
      );
    }
  },
  {
    title: '跟进人',
    key: 'followByName',
    width: 80,
    render(row) {
      return h('span', { class: 'text-gray-700' }, row.followByName);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      const children: ReturnType<typeof h>[] = [
        h(
          NButton,
          {
            size: 'small',
            type: 'info',
            ghost: true,
            onClick: () => handleViewRecord(row)
          },
          { default: () => '查看' }
        ),
        h(
          NButton,
          {
            size: 'small',
            type: 'warning',
            ghost: true,
            onClick: () => handleEditRecord(row)
          },
          { default: () => '编辑' }
        ),
        h(
          NPopover,
          { trigger: 'hover' },
          {
            trigger: () =>
              h(
                NButton,
                {
                  size: 'small',
                  type: 'warning',
                  ghost: true,
                  onClick: () => handleDeleteRecord(row)
                },
                {
                  default: () => h(NIcon, null, { default: () => h(TrashOutline) })
                }
              ),
            default: () => h('span', null, '删除')
          }
        )
      ];
      return h(NSpace, { size: 'small' }, { default: () => children });
    }
  }
];

const planColumns: DataTableColumns<FollowupPlan> = [
  {
    title: '计划时间',
    key: 'planFollowTime',
    width: 120,
    sorter: (a, b) => new Date(a.planFollowTime).getTime() - new Date(b.planFollowTime).getTime(),
    render(row) {
      const date = new Date(row.planFollowTime);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const isOverdue = date < today && row.planStatus === 'pending';
      return h(
        'span',
        {
          class: isOverdue ? 'text-red-500' : row.planStatus === 'completed' ? 'text-green-500' : 'text-gray-700'
        },
        row.planFollowTime
      );
    }
  },
  {
    title: '客户名称',
    key: 'customerName',
    width: 160,
    ellipsis: { tooltip: true },
    render(row) {
      return h('span', { class: 'text-blue-600 font-medium' }, row.customerName);
    }
  },
  {
    title: '计划方式',
    key: 'planFollowMethod',
    width: 80,
    render(row) {
      const color = methodColors[row.planFollowMethod];
      return h(
        NTag,
        {
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${color}15`, color }
        },
        { default: () => methodLabels[row.planFollowMethod] }
      );
    }
  },
  {
    title: '计划目的',
    key: 'planPurpose',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '优先级',
    key: 'priority',
    width: 70,
    render(row) {
      const color = priorityColors[row.priority];
      return h(
        NTag,
        {
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${color}15`, color }
        },
        { default: () => priorityLabels[row.priority] }
      );
    }
  },
  {
    title: '计划状态',
    key: 'planStatus',
    width: 80,
    render(row) {
      const color = planStatusColors[row.planStatus];
      return h(
        NTag,
        {
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${color}15`, color }
        },
        { default: () => planStatusLabels[row.planStatus] }
      );
    }
  },
  {
    title: '负责人',
    key: 'planOwnerName',
    width: 80,
    render(row) {
      return h('span', { class: 'text-gray-700' }, row.planOwnerName);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      const children: ReturnType<typeof h>[] = [];
      if (row.planStatus === 'pending') {
        children.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              ghost: true,
              onClick: () => handleCompletePlan(row)
            },
            { default: () => '完成' }
          )
        );
      }
      children.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'warning',
            ghost: true,
            onClick: () => handleEditPlan(row)
          },
          { default: () => '编辑' }
        ),
        h(
          NPopover,
          { trigger: 'hover' },
          {
            trigger: () =>
              h(
                NButton,
                {
                  size: 'small',
                  type: 'warning',
                  ghost: true,
                  onClick: () => handleDeletePlan(row)
                },
                {
                  default: () => h(NIcon, null, { default: () => h(TrashOutline) })
                }
              ),
            default: () => h('span', null, '删除')
          }
        )
      );
      return h(NSpace, { size: 'small' }, { default: () => children });
    }
  }
];

// ==================== 数据加载 ====================

async function loadRecordData() {
  loading.value = true;
  try {
    let filtered = [...allFollowupRecords.value];

    if (searchKeyword.value) {
      const keyword = searchKeyword.value.toLowerCase();
      filtered = filtered.filter(
        r =>
          r.customerName.toLowerCase().includes(keyword) ||
          r.followByName.includes(keyword) ||
          r.followSubject.toLowerCase().includes(keyword)
      );
    }

    if (filterMethod.value) {
      filtered = filtered.filter(r => r.followMethod === filterMethod.value);
    }

    if (filterResult.value) {
      filtered = filtered.filter(r => r.communicationResult === filterResult.value);
    }

    if (filterImportance.value) {
      filtered = filtered.filter(r => r.importance === filterImportance.value);
    }

    if (filterOwner.value) {
      filtered = filtered.filter(r => r.followBy === filterOwner.value);
    }

    if (filterDateRange.value && filterDateRange.value[0] && filterDateRange.value[1]) {
      const [startTime, endTime] = filterDateRange.value;
      filtered = filtered.filter(r => {
        const followDate = new Date(r.followTime).getTime();
        return followDate >= startTime && followDate <= endTime;
      });
    }

    totalRecords.value = filtered.length;
    const startIndex = (pagination.value.page - 1) * pagination.value.pageSize;
    recordList.value = filtered.slice(startIndex, startIndex + pagination.value.pageSize);
  } catch {
    message.error('加载跟进记录失败');
  } finally {
    loading.value = false;
  }
}

async function loadRecordById(recordId: string) {
  try {
    // 模拟从 API 获取记录详情
    const record = allFollowupRecords.value.find(r => r.id === recordId);
    if (record) {
      handleViewRecord(record);
    } else {
      message.warning('未找到该跟进记录');
    }
  } catch {
    message.error('加载跟进记录失败');
  }
}

async function loadPlanData() {
  loading.value = true;
  try {
    let filtered = [...allFollowupPlans.value];

    if (searchKeyword.value) {
      const keyword = searchKeyword.value.toLowerCase();
      filtered = filtered.filter(
        r =>
          r.customerName.toLowerCase().includes(keyword) ||
          r.planOwnerName.includes(keyword) ||
          r.planSubject.toLowerCase().includes(keyword)
      );
    }

    if (filterMethod.value) {
      filtered = filtered.filter(r => r.planFollowMethod === filterMethod.value);
    }

    if (filterPlanStatus.value) {
      filtered = filtered.filter(r => r.planStatus === filterPlanStatus.value);
    }

    if (filterPriority.value) {
      filtered = filtered.filter(r => r.priority === filterPriority.value);
    }

    if (filterOwner.value) {
      filtered = filtered.filter(r => r.planOwner === filterOwner.value);
    }

    if (filterDateRange.value && filterDateRange.value[0] && filterDateRange.value[1]) {
      const [startTime, endTime] = filterDateRange.value;
      filtered = filtered.filter(r => {
        const planDate = new Date(r.planFollowTime).getTime();
        return planDate >= startTime && planDate <= endTime;
      });
    }

    totalPlans.value = filtered.length;
    const startIndex = (pagination.value.page - 1) * pagination.value.pageSize;
    planList.value = filtered.slice(startIndex, startIndex + pagination.value.pageSize);
  } catch {
    message.error('加载跟进计划失败');
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.value.page = 1;
  if (activeTab.value === 'record') {
    loadRecordData();
  } else {
    loadPlanData();
  }
}

function handleViewRecord(row: FollowupRecord) {
  // 使用统一详情抽屉组件
  currentDetailRecord.value = {
    ...row,
    followTime: typeof row.followTime === 'string' ? new Date(row.followTime).getTime() : row.followTime
  };
  detailDrawerVisible.value = true;
}

function handleReset() {
  searchKeyword.value = '';
  filterMethod.value = null;
  filterResult.value = null;
  filterImportance.value = null;
  filterPlanStatus.value = null;
  filterPriority.value = null;
  filterOwner.value = null;
  filterDateRange.value = null;
  pagination.value.page = 1;
  if (activeTab.value === 'record') {
    loadRecordData();
  } else {
    loadPlanData();
  }
}

function handleTabChange(tab: string) {
  activeTab.value = tab;
  pagination.value.page = 1;
  handleReset();
}

// ==================== 记录表单操作 ====================

function handleRecordDrawerClose() {
  recordFormVisible.value = false;
}

function handleAddRecord() {
  recordFormData.value = {
    customerId: '',
    followMethod: 'phone',
    followSubject: '',
    followContent: '',
    followTime: Date.now(),
    customerFeedback: '',
    communicationResult: 'initial_intent',
    unresolvedIssue: '',
    nextFollowPlanTime: Date.now() + 7 * 24 * 60 * 60 * 1000,
    nextFollowGoal: '',
    nextFollowSuggestion: '',
    importance: 'normal',
    hasOpportunity: false,
    planOwner: '',
    planFollowTime: null,
    planFollowMethod: 'phone',
    planSubject: '',
    planPurpose: '',
    planContent: '',
    priority: 'medium',
    reminderTime: null,
    planStatus: 'pending',
    planRemarks: ''
  };
  isRecordEdit.value = false;
  isRecordView.value = false;
  loadPlanOptions();
  recordFormKey.value++;
  recordFormVisible.value = true;
}

function handleEditRecord(row: FollowupRecord) {
  recordFormData.value = {
    id: row.id,
    customerId: row.customerId,
    customerName: row.customerName,
    contactId: row.contactId,
    followBy: row.followBy,
    followByName: row.followByName,
    followMethod: row.followMethod,
    followSubject: row.followSubject,
    followContent: row.followContent,
    followTime: new Date(row.followTime).getTime(),
    customerFeedback: row.customerFeedback,
    communicationResult: row.communicationResult,
    unresolvedIssue: row.unresolvedIssue,
    nextFollowPlanTime: row.nextFollowPlanTime ? new Date(row.nextFollowPlanTime).getTime() : null,
    nextFollowGoal: row.nextFollowGoal,
    nextFollowSuggestion: row.nextFollowSuggestion,
    importance: row.importance,
    hasOpportunity: row.hasOpportunity,
    opportunityId: row.opportunityId,
    orderId: row.orderId,
    remarks: row.remarks,
    planOwner: '',
    planFollowTime: null,
    planFollowMethod: 'phone',
    planSubject: '',
    planPurpose: '',
    planContent: '',
    priority: 'medium',
    reminderTime: null,
    planStatus: 'pending',
    planRemarks: ''
  };
  isRecordEdit.value = false;
  isRecordView.value = false;
  loadPlanOptions();
  recordFormKey.value++;
  recordFormVisible.value = true;
}

function handleSelectRelatedPlan(planId: string | null) {
  if (!planId) {
    return;
  }
  const plan = planList.value.find(p => p.id === planId);
  if (plan) {
    recordFormData.value.relatedPlanId = planId;
    recordFormData.value.customerId = plan.customerId;
    recordFormData.value.planSubject = plan.planSubject;
    recordFormData.value.planPurpose = plan.planPurpose;
    recordFormData.value.planOwner = plan.planOwner;
    recordFormData.value.planFollowTime = plan.planFollowTime ? new Date(plan.planFollowTime).getTime() : null;
    recordFormData.value.planFollowMethod = plan.planFollowMethod;
    recordFormData.value.planContent = plan.planContent;
    recordFormData.value.priority = plan.priority;
    recordFormData.value.planStatus = plan.planStatus;
  }
}

function loadPlanOptions() {
  planOptions.value = planList.value.map(plan => ({
    label: `${plan.planSubject} - ${plan.customerName} (${plan.planFollowTime?.substring(0, 10) || '未设置'})`,
    value: plan.id
  }));
}

// 处理来自 FollowupRecordForm 组件的提交
function handleRecordFormSubmit(formData: any) {
  const customerName = mockCustomers.find((_, idx) => `cust_${idx + 1}` === formData.customerId) || '';
  const owner = followupOwnerOptions[0];

  const record: FollowupRecord = {
    id: formData.id || `fr_${Date.now()}`,
    customerId: formData.customerId,
    customerName,
    contactId: formData.contactId,
    followBy: formData.followBy || owner.value,
    followByName: formData.followByName || owner.label,
    followMethod: formData.followMethod,
    followSubject: formData.followSubject,
    followContent: formData.followContent,
    followTime: new Date(formData.followTime).toISOString(),
    customerFeedback: formData.customerFeedback,
    communicationResult: formData.communicationResult,
    unresolvedIssue: formData.unresolvedIssue,
    nextFollowPlanTime: formData.nextFollowPlanTime ? new Date(formData.nextFollowPlanTime).getTime() : null,
    nextFollowGoal: formData.nextFollowGoal,
    nextFollowSuggestion: formData.nextFollowSuggestion,
    importance: formData.importance,
    hasOpportunity: formData.hasOpportunity,
    opportunityId: formData.opportunityId,
    orderId: formData.orderId,
    remarks: formData.remarks,
    relatedPlanId: formData.relatedPlanId,
    planOwner: formData.planOwner,
    planFollowTime: formData.planFollowTime ? new Date(formData.planFollowTime).toISOString() : null,
    planFollowMethod: formData.planFollowMethod,
    planSubject: formData.planSubject,
    planPurpose: formData.planPurpose,
    planContent: formData.planContent,
    priority: formData.priority,
    reminderTime: formData.reminderTime ? new Date(formData.reminderTime).toISOString() : null,
    planStatus: formData.planStatus,
    planRemarks: formData.planRemarks
  };

  // 更新或新增记录
  const existingIndex = allFollowupRecords.value.findIndex(r => r.id === record.id);
  if (existingIndex >= 0) {
    allFollowupRecords.value[existingIndex] = record;
    message.success('更新成功');
  } else {
    allFollowupRecords.value.unshift(record);
    message.success('新增成功');
  }

  recordFormVisible.value = false;
  loadRecordData();
}

async function handleSaveRecord() {
  if (!recordFormData.value.customerId) {
    message.warning('请选择客户');
    return;
  }
  if (!recordFormData.value.followSubject) {
    message.warning('请填写跟进主题');
    return;
  }
  if (!recordFormData.value.followContent) {
    message.warning('请填写跟进内容');
    return;
  }

  try {
    const customerName = mockCustomers.find((_, idx) => `cust_${idx + 1}` === recordFormData.value.customerId) || '';
    const owner = followupOwnerOptions[0];

    const record: FollowupRecord = {
      id: recordFormData.value.id || `fr_${Date.now()}`,
      customerId: recordFormData.value.customerId,
      customerName,
      contactId: recordFormData.value.contactId,
      contactName: recordFormData.value.contactId
        ? mockContacts.find((_, idx) => `contact_${idx + 1}` === recordFormData.value.contactId)?.name
        : undefined,
      followBy: recordFormData.value.followBy || owner.value,
      followByName: recordFormData.value.followByName || owner.label,
      followTime: recordFormData.value.followTime
        ? new Date(recordFormData.value.followTime).toISOString().replace('T', ' ').substring(0, 16)
        : new Date().toISOString().replace('T', ' ').substring(0, 16),
      followMethod: recordFormData.value.followMethod,
      followSubject: recordFormData.value.followSubject,
      followContent: recordFormData.value.followContent,
      customerFeedback: recordFormData.value.customerFeedback,
      communicationResult: recordFormData.value.communicationResult,
      unresolvedIssue: recordFormData.value.unresolvedIssue,
      nextFollowPlanTime: recordFormData.value.nextFollowPlanTime,
      nextFollowGoal: recordFormData.value.nextFollowGoal,
      nextFollowSuggestion: recordFormData.value.nextFollowSuggestion,
      importance: recordFormData.value.importance,
      hasOpportunity: recordFormData.value.hasOpportunity,
      opportunityId: recordFormData.value.hasOpportunity ? recordFormData.value.opportunityId : undefined,
      orderId: recordFormData.value.orderId,
      remarks: recordFormData.value.remarks,
      createTime: new Date().toISOString().replace('T', ' ').substring(0, 19),
      updateTime: new Date().toISOString().replace('T', ' ').substring(0, 19)
    };

    if (isRecordEdit.value) {
      const idx = allFollowupRecords.value.findIndex(r => r.id === record.id);
      if (idx !== -1) {
        allFollowupRecords.value[idx] = record;
      }
      message.success('修改成功');
    } else {
      allFollowupRecords.value.unshift(record);
      message.success('添加成功');
    }

    recordFormVisible.value = false;
    loadRecordData();
  } catch {
    message.error('保存失败');
  }
}

function handleDeleteRecord(row: FollowupRecord) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除该跟进记录吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      allFollowupRecords.value = allFollowupRecords.value.filter(r => r.id !== row.id);
      message.success('删除成功');
      loadRecordData();
    }
  });
}

// ==================== 计划表单操作 ====================

function handleAddPlan() {
  planFormData.value = {
    customerId: '',
    planOwner: '',
    planFollowTime: Date.now() + 24 * 60 * 60 * 1000,
    planFollowMethod: 'phone',
    planSubject: '',
    planPurpose: '',
    planContent: '',
    priority: 'medium'
  };
  isPlanEdit.value = false;
  planFormVisible.value = true;
}

function handleEditPlan(row: FollowupPlan) {
  planFormData.value = {
    id: row.id,
    customerId: row.customerId,
    customerName: row.customerName,
    contactId: row.contactId,
    planOwner: row.planOwner,
    planOwnerName: row.planOwnerName,
    planFollowTime: new Date(row.planFollowTime).getTime(),
    planFollowMethod: row.planFollowMethod,
    planSubject: row.planSubject,
    planPurpose: row.planPurpose,
    planContent: row.planContent,
    priority: row.priority,
    reminderTime: row.reminderTime ? new Date(row.reminderTime).getTime() : null,
    opportunityId: row.opportunityId,
    remarks: row.remarks
  };
  isPlanEdit.value = true;
  planFormVisible.value = true;
}

function handleCompletePlan(row: FollowupPlan) {
  dialog.warning({
    title: '完成计划',
    content: '确定要标记该计划为已完成吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      const idx = allFollowupPlans.value.findIndex(p => p.id === row.id);
      if (idx !== -1) {
        allFollowupPlans.value[idx].planStatus = 'completed';
        allFollowupPlans.value[idx].actualCompleteTime = new Date().toISOString().replace('T', ' ').substring(0, 16);
        message.success('计划已完成');
        loadPlanData();
      }
    }
  });
}

async function handleSavePlan() {
  if (!planFormData.value.customerId) {
    message.warning('请选择客户');
    return;
  }
  if (!planFormData.value.planOwner) {
    message.warning('请选择负责人');
    return;
  }
  if (!planFormData.value.planFollowTime) {
    message.warning('请选择计划跟进时间');
    return;
  }
  if (!planFormData.value.planSubject) {
    message.warning('请填写计划主题');
    return;
  }

  try {
    const customerName = mockCustomers.find((_, idx) => `cust_${idx + 1}` === planFormData.value.customerId) || '';
    const owner = followupOwnerOptions.find(o => o.value === planFormData.value.planOwner) || followupOwnerOptions[0];

    const plan: FollowupPlan = {
      id: planFormData.value.id || `fp_${Date.now()}`,
      customerId: planFormData.value.customerId,
      customerName,
      contactId: planFormData.value.contactId,
      contactName: planFormData.value.contactId
        ? mockContacts.find((_, idx) => `contact_${idx + 1}` === planFormData.value.contactId)?.name
        : undefined,
      planCreator: owner.value,
      planCreatorName: owner.label,
      planOwner: planFormData.value.planOwner,
      planOwnerName: owner.label,
      planFollowTime: new Date(planFormData.value.planFollowTime!).toISOString().split('T')[0],
      planFollowMethod: planFormData.value.planFollowMethod,
      planSubject: planFormData.value.planSubject,
      planPurpose: planFormData.value.planPurpose,
      planContent: planFormData.value.planContent,
      priority: planFormData.value.priority,
      planStatus: 'pending',
      reminderTime: planFormData.value.reminderTime
        ? new Date(planFormData.value.reminderTime).toISOString().replace('T', ' ').substring(0, 16)
        : undefined,
      opportunityId: planFormData.value.opportunityId,
      remarks: planFormData.value.remarks,
      createTime: new Date().toISOString().replace('T', ' ').substring(0, 19)
    };

    if (isPlanEdit.value) {
      const idx = allFollowupPlans.value.findIndex(p => p.id === plan.id);
      if (idx !== -1) {
        allFollowupPlans.value[idx] = { ...allFollowupPlans.value[idx], ...plan };
      }
      message.success('修改成功');
    } else {
      allFollowupPlans.value.unshift(plan);
      message.success('添加成功');
    }

    planFormVisible.value = false;
    loadPlanData();
  } catch {
    message.error('保存失败');
  }
}

function handleDeletePlan(row: FollowupPlan) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除该跟进计划吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      allFollowupPlans.value = allFollowupPlans.value.filter(p => p.id !== row.id);
      message.success('删除成功');
      loadPlanData();
    }
  });
}

// ==================== 生命周期 ====================

onMounted(() => {
  loadRecordData();

  // 处理 URL query 参数（从客户详情页跳转过来）
  const action = route.query.action as string;
  if (action === 'create') {
    handleAddRecord();
    if (route.query.customerId) {
      recordFormData.value.customerId = route.query.customerId as string;
    }
  } else if (action === 'view' && route.query.recordId) {
    // 从 URL 参数加载记录详情
    const recordId = route.query.recordId as string;
    const record = recordList.value.find(r => r.id === recordId);
    if (record) {
      handleViewRecord(record);
    } else {
      // 如果列表中没有，从 API 加载
      loadRecordById(recordId);
    }
  }
});

onUnmounted(() => {
  // 清理 URL query 参数
  if (route.query.action) {
    router.replace({ path: '/crm/followup', query: {} });
  }
});
</script>

<template>
  <div class="followup-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          客户跟进
          <span class="ml-2 text-sm text-gray-500 font-normal">管理跟进记录和跟进计划</span>
        </h1>
      </div>

      <!-- Tab切换 -->
      <NTabs v-model:value="activeTab" type="line" animated @update:value="handleTabChange">
        <NTabPane name="record" tab="跟进记录">
          <!-- 跟进记录内容 -->
          <div class="mb-4 rounded-xl bg-white p-6 shadow-sm">
            <!-- 搜索筛选区 -->
            <div class="mb-4 flex flex-wrap items-center gap-3">
              <NInput
                v-model:value="searchKeyword"
                placeholder="搜索客户名称、跟进人..."
                clearable
                style="width: 200px"
                @keyup.enter="handleSearch"
              >
                <template #prefix>
                  <NIcon aria-hidden="true"><SearchOutline /></NIcon>
                </template>
              </NInput>

              <NSelect
                v-model:value="filterMethod"
                :options="followupMethodOptions"
                placeholder="跟进方式"
                clearable
                style="width: 120px"
              />

              <NSelect
                v-model:value="filterResult"
                :options="communicationResultOptions"
                placeholder="沟通结果"
                clearable
                style="width: 120px"
              />

              <NSelect
                v-model:value="filterImportance"
                :options="importanceOptions"
                placeholder="重要程度"
                clearable
                style="width: 110px"
              />

              <NSelect
                v-model:value="filterOwner"
                :options="followupOwnerOptions"
                placeholder="跟进人"
                clearable
                style="width: 110px"
              />

              <NDatePicker
                v-model:value="filterDateRange"
                type="daterange"
                clearable
                style="width: 240px"
                @update:value="handleSearch"
              />

              <NButton type="primary" @click="handleSearch">搜索</NButton>
              <NButton @click="handleReset">重置</NButton>

              <div class="flex-1"></div>

              <NButton type="primary" @click="handleAddRecord">
                <template #icon>
                  <NIcon aria-hidden="true"><AddOutline /></NIcon>
                </template>
                记录跟进
              </NButton>
            </div>

            <!-- 统计卡片 -->
            <div class="grid grid-cols-2 mb-4 gap-4 md:grid-cols-4">
              <div class="rounded-lg from-blue-50 to-blue-100 bg-gradient-to-br p-4">
                <div class="text-2xl text-blue-600 font-bold">{{ allFollowupRecords.length }}</div>
                <div class="mt-1 text-sm text-blue-500">总记录数</div>
              </div>
              <div class="rounded-lg from-green-50 to-green-100 bg-gradient-to-br p-4">
                <div class="text-2xl text-green-600 font-bold">{{ dealClosedCount }}</div>
                <div class="mt-1 text-sm text-green-500">已成交</div>
              </div>
              <div class="rounded-lg from-purple-50 to-purple-100 bg-gradient-to-br p-4">
                <div class="text-2xl text-purple-600 font-bold">{{ hasOpportunityCount }}</div>
                <div class="mt-1 text-sm text-purple-500">产生商机</div>
              </div>
              <div class="rounded-lg from-orange-50 to-orange-100 bg-gradient-to-br p-4">
                <div class="text-2xl text-orange-600 font-bold">{{ veryImportantCount }}</div>
                <div class="mt-1 text-sm text-orange-500">非常重要</div>
              </div>
            </div>

            <!-- 数据表格 -->
            <NDataTable
              :columns="recordColumns"
              :data="recordList"
              :loading="loading"
              :pagination="pagination"
              :row-key="(row: FollowupRecord) => row.id"
              striped
              @update:page="
                (page: number) => {
                  pagination.page = page;
                  loadRecordData();
                }
              "
              @update:page-size="
                (size: number) => {
                  pagination.pageSize = size;
                  loadRecordData();
                }
              "
            />
          </div>
        </NTabPane>

        <NTabPane name="plan" tab="跟进计划">
          <!-- 跟进计划内容 -->
          <div class="mb-4 rounded-xl bg-white p-6 shadow-sm">
            <!-- 搜索筛选区 -->
            <div class="mb-4 flex flex-wrap items-center gap-3">
              <NInput
                v-model:value="searchKeyword"
                placeholder="搜索客户名称、负责人..."
                clearable
                style="width: 200px"
                @keyup.enter="handleSearch"
              >
                <template #prefix>
                  <NIcon aria-hidden="true"><SearchOutline /></NIcon>
                </template>
              </NInput>

              <NSelect
                v-model:value="filterMethod"
                :options="followupMethodOptions"
                placeholder="计划方式"
                clearable
                style="width: 120px"
              />

              <NSelect
                v-model:value="filterPlanStatus"
                :options="planStatusOptions"
                placeholder="计划状态"
                clearable
                style="width: 110px"
              />

              <NSelect
                v-model:value="filterPriority"
                :options="priorityOptions"
                placeholder="优先级"
                clearable
                style="width: 100px"
              />

              <NSelect
                v-model:value="filterOwner"
                :options="followupOwnerOptions"
                placeholder="负责人"
                clearable
                style="width: 110px"
              />

              <NDatePicker
                v-model:value="filterDateRange"
                type="daterange"
                clearable
                style="width: 240px"
                @update:value="handleSearch"
              />

              <NButton type="primary" @click="handleSearch">搜索</NButton>
              <NButton @click="handleReset">重置</NButton>

              <div class="flex-1"></div>

              <NButton type="primary" @click="handleAddPlan">
                <template #icon>
                  <NIcon aria-hidden="true"><AddOutline /></NIcon>
                </template>
                新建计划
              </NButton>
            </div>

            <!-- 统计卡片 -->
            <div class="grid grid-cols-2 mb-4 gap-4 md:grid-cols-4">
              <div class="rounded-lg from-blue-50 to-blue-100 bg-gradient-to-br p-4">
                <div class="text-2xl text-blue-600 font-bold">{{ allFollowupPlans.length }}</div>
                <div class="mt-1 text-sm text-blue-500">总计划数</div>
              </div>
              <div class="rounded-lg from-orange-50 to-orange-100 bg-gradient-to-br p-4">
                <div class="text-2xl text-orange-600 font-bold">{{ pendingPlanCount }}</div>
                <div class="mt-1 text-sm text-orange-500">待跟进</div>
              </div>
              <div class="rounded-lg from-red-50 to-red-100 bg-gradient-to-br p-4">
                <div class="text-2xl text-red-600 font-bold">{{ overduePlanCount }}</div>
                <div class="mt-1 text-sm text-red-500">已逾期</div>
              </div>
              <div class="rounded-lg from-green-50 to-green-100 bg-gradient-to-br p-4">
                <div class="text-2xl text-green-600 font-bold">{{ completedPlanCount }}</div>
                <div class="mt-1 text-sm text-green-500">已完成</div>
              </div>
            </div>

            <!-- 数据表格 -->
            <NDataTable
              :columns="planColumns"
              :data="planList"
              :loading="loading"
              :pagination="pagination"
              :row-key="(row: FollowupPlan) => row.id"
              striped
              @update:page="
                (page: number) => {
                  pagination.page = page;
                  loadPlanData();
                }
              "
              @update:page-size="
                (size: number) => {
                  pagination.pageSize = size;
                  loadPlanData();
                }
              "
            />
          </div>
        </NTabPane>
      </NTabs>
    </div>

    <!-- 跟进记录编辑/新增表单抽屉 -->
    <Teleport to="body">
      <NDrawer v-model:show="recordFormVisible" :width="drawerWidth" placement="right">
        <NDrawerContent :title="isRecordEdit ? '编辑跟进记录' : '记录跟进'" closable @close="handleRecordDrawerClose">
          <div class="p-4">
            <FollowupRecordForm
              :key="recordFormKey"
              :initial-data="recordFormData"
              @submit="handleRecordFormSubmit"
              @cancel="recordFormVisible = false"
            />
          </div>
        </NDrawerContent>
      </NDrawer>
    </Teleport>

    <!-- 跟进计划表单抽屉 -->
    <NDrawer v-model:show="planFormVisible" :width="drawerWidth" placement="right">
      <NDrawerContent :title="isPlanEdit ? '编辑跟进计划' : '新建跟进计划'" closable @close="planFormVisible = false">
        <div class="p-4">
          <NForm :model="planFormData" label-placement="top">
            <NFormItem label="客户" required>
              <NSelect
                v-model:value="planFormData.customerId"
                :options="customerOptions"
                placeholder="请选择客户"
                filterable
              />
            </NFormItem>

            <div class="grid grid-cols-2 gap-4">
              <NFormItem label="负责人" required>
                <NSelect v-model:value="planFormData.planOwner" :options="followupOwnerOptions" placeholder="请选择" />
              </NFormItem>

              <NFormItem label="计划跟进时间" required>
                <NDatePicker
                  v-model:value="planFormData.planFollowTime"
                  type="date"
                  style="width: 100%"
                  placeholder="选择日期"
                />
              </NFormItem>
            </div>

            <div class="grid grid-cols-2 gap-4">
              <NFormItem label="计划方式" required>
                <NSelect
                  v-model:value="planFormData.planFollowMethod"
                  :options="followupMethodOptions"
                  placeholder="请选择"
                />
              </NFormItem>

              <NFormItem label="优先级" required>
                <NSelect v-model:value="planFormData.priority" :options="priorityOptions" placeholder="请选择" />
              </NFormItem>
            </div>

            <NFormItem label="计划目的" required>
              <NSelect
                v-model:value="planFormData.planPurpose"
                :options="planPurposeOptions"
                placeholder="如：需求确认、报价沟通"
              />
            </NFormItem>

            <NFormItem label="计划主题 / 标题" required>
              <NInput v-model:value="planFormData.planSubject" placeholder="如：电话回访确认需求、安排线下演示" />
            </NFormItem>

            <NFormItem label="计划内容（准备做什么）">
              <NInput
                v-model:value="planFormData.planContent"
                type="textarea"
                placeholder="详细描述本次跟进计划的内容和目标..."
                :rows="3"
                maxlength="500"
              />
            </NFormItem>

            <NFormItem label="提醒时间">
              <NDatePicker
                v-model:value="planFormData.reminderTime"
                type="datetime"
                style="width: 100%"
                placeholder="提前设置提醒"
                clearable
              />
            </NFormItem>

            <NFormItem label="关联商机ID">
              <NInput v-model:value="planFormData.opportunityId" placeholder="请输入商机ID" />
            </NFormItem>

            <NFormItem label="备注">
              <NInput
                v-model:value="planFormData.remarks"
                type="textarea"
                placeholder="其他备注信息..."
                :rows="2"
                maxlength="500"
              />
            </NFormItem>
          </NForm>
        </div>

        <template #footer>
          <div class="flex justify-end gap-3">
            <NButton @click="planFormVisible = false">取消</NButton>
            <NButton type="primary" @click="handleSavePlan">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.followup-container {
  height: 100%;
  overflow: auto;
  background-color: var(--surface-bg-color);
}

.bg-white {
  background-color: rgb(var(--container-bg-color));
}

.rounded-xl {
  border-radius: 0.75rem;
}

.shadow-sm {
  box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
}

/* 详情页样式 */
.record-detail {
  padding: 0;
}

.record-detail :deep(.n-card) {
  border-radius: 8px;
}

.record-detail :deep(.n-card-header) {
  padding: 12px 16px;
  background: linear-gradient(to right, #f8fafc, #f1f5f9);
  border-bottom: 1px solid #e2e8f0;
}

.record-detail :deep(.n-card__content) {
  padding: 16px;
}

.detail-label {
  color: var(--text-3);
  font-size: 13px;
  min-width: 90px;
  flex-shrink: 0;
}

.detail-value {
  color: #334155;
  font-size: 14px;
  word-break: break-word;
}

.detail-content {
  color: #334155;
  font-size: 14px;
  line-height: 1.6;
  background: var(--fill-2);
  padding: 12px;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
  min-height: 42px;
}

.space-y-4 > * + * {
  margin-top: 16px;
}

.mb-2 {
  margin-bottom: 8px;
}

.mb-4 {
  margin-bottom: 16px;
}

.col-span-2 {
  grid-column: span 2;
}

.col-span-1 {
  grid-column: span 1;
}

.col-span-5 {
  grid-column: span 5;
}

.gap-x-8 {
  gap-left: 32px;
  gap-right: 0;
}

.gap-y-4 {
  gap-top: 16px;
}

/* 表单区域分隔符美化 */
.form-section-divider {
  margin: 20px 0;
  background: linear-gradient(90deg, #e0e7ff 0%, #c7d2fe 50%, #e0e7ff 100%);
  border-radius: 6px;
  padding: 10px 16px;
  position: relative;
}

.form-section-divider::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 4px;
  height: 24px;
  background: linear-gradient(180deg, #6366f1, #818cf8);
  border-radius: 2px;
}

.form-section-divider :deep(.n-divider) {
  border-color: transparent;
  margin: 0;
}

.form-section-divider :deep(.n-divider__title) {
  font-weight: 600;
  font-size: 14px;
  color: #4338ca;
}

/* 分隔符标题样式 */
.n-divider:not(.n-divider--no-title) {
  background: #0073ff14;
  border-radius: 6px;
  margin: 16px 0;
  padding: 8px 16px;
  border: none;
}

.n-divider:not(.n-divider--no-title)::before {
  border-color: transparent !important;
}

.n-divider:not(.n-divider--no-title)::after {
  border-color: transparent !important;
}

.n-divider:not(.n-divider--no-title) .n-divider__title {
  font-weight: 600;
  font-size: 14px;
  color: #4338ca;
}

/* 统一详情抽屉样式 */
.detail-label {
  width: 100px;
  color: var(--text-3);
  font-size: 13px;
  flex-shrink: 0;
}

.detail-value {
  color: var(--text-2);
  font-size: 14px;
  flex: 1;
}

.detail-content {
  color: var(--text-2);
  font-size: 14px;
  line-height: 1.6;
  background: var(--fill-2);
  padding: 8px 12px;
  border-radius: 6px;
}
</style>

<!-- 统一跟进详情抽屉组件 -->
<FollowupDetailDrawer v-model:visible="detailDrawerVisible" :record="currentDetailRecord" />

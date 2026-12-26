<script setup lang="ts">
/**
 * CRM客户列表页面
 * @author chenweihua
 * @date 2026-04-22
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, ref } from 'vue';
import {
  NAlert,
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDivider,

  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NModal,
  NPopover,
  NProgress,
  NScrollbar,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps, UploadFileInfo } from 'naive-ui';
import {
  AddOutline,
  BusinessOutline,
  CallOutline,
  CloseOutline,
  CreateOutline,
  SearchOutline
} from '@vicons/ionicons5';
import { useAuthStore } from '@/store/modules/auth';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import { getLocale } from '@/utils/format';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import {
  deleteCustomer,
  fetchCustomerDetail,
  fetchCustomerList,
  moveToPublicPool,
  saveCustomer,
  transferCustomerOwner
} from '@/views/crm/api';
import {
  type CrmCustomer,
  type CrmCustomerFull,
  type CrmCustomerLevel,
  CrmCustomerLevelColors,
  CrmCustomerLevelLabels,
  CrmCustomerLevelOptions,
  type CrmCustomerQuery,
  type CrmCustomerStatus,
  CrmCustomerStatusColors,
  CrmCustomerStatusLabels,
  CrmCustomerStatusOptions,
  CrmIndustryOptions,
  CrmPublicPoolStatusColors,
  CrmPublicPoolStatusLabels,
  CrmPublicPoolStatusOptions,
  CrmSalesOwnerOptions,
  CrmScaleLabels,
  CrmScaleOptions
} from '@/views/crm/types';
import { allCustomers } from '@/views/crm/mockData';
import FollowupRecordForm, { type FollowupRecordFormData } from '@/views/crm/components/FollowupRecordForm.vue';
import FollowupDetailDrawer from '@/views/crm/components/FollowupDetailDrawer.vue';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

defineOptions({ name: 'CrmCustomerList' });

const message = useMessage();
const dialog = useDialog();

// 状态定义

const loading = ref(false);
const dataList = ref<CrmCustomer[]>([]);
const total = ref(0);

const pagination = ref({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true
});

// 搜索筛选
const searchKeyword = ref('');
const filterStatus = ref<string | null>(null);
const filterLevel = ref<string | null>(null);
const filterIndustry = ref<string | null>(null);
const filterOwner = ref<string | null>(null);
const filterPublicPoolStatus = ref<string | null>(null);
const filterScale = ref<string | null>(null);

// 详情抽屉
const detailVisible = ref(false);
const currentCustomer = ref<CrmCustomerFull | null>(null);
const detailLoading = ref(false);

// 详情抽屉Tab状态
const detailTab = ref('followup');

// 销售信息展开收起
const salesInfoExpanded = ref(false);

// 表单弹窗
const formVisible = ref(false);
// 本页来源下拉使用中文历史演示值，source 在表单态放宽为 string，提交时再收敛为 CrmCustomer
type CustomerFormData = Omit<Partial<CrmCustomer>, 'source'> & { source?: string };
const formData = ref<CustomerFormData>({});
const isEdit = ref(false);
const formLoading = ref(false);

// 抽屉宽度 - 页面宽度的85%
const drawerWidth = computed(() => {
  return Math.round(window.innerWidth * 0.85);
});

// 计算属性 - 替换模板中的toFixed方法调用
const formatAmountWan = (amount: number) => `${(amount / 10000).toFixed(1)}万`;

// 详情抽屉各Tab状态

// 联系人Tab
const contactList = ref<any[]>([]);
const contactLoading = ref(false);

// 跟进记录Tab
const followupList = ref<any[]>([]);
const followupLoading = ref(false);
const followupMethods = ['phone', 'visit', 'email', 'wechat', 'meeting'];
const followupMethodLabels: Record<string, string> = {
  phone: '电话',
  visit: '拜访',
  email: '邮件',
  wechat: '微信',
  meeting: '视频会议'
};
const followupMethodColors: Record<string, string> = {
  phone: '#3b82f6',
  visit: '#22c55e',
  email: '#8b5cf6',
  wechat: '#10b981',
  meeting: '#f59e0b'
};
const communicationResultLabels: Record<string, string> = {
  initial_intent: '初步意向',
  clear_intent: '明确意向',
  confirmed: '需求确认',
  proposal_submitted: '方案已提交',
  negotiation: '商务谈判',
  contract_signed: '合同签署',
  closed: '已成交',
  no_intent: '无意向',
  clear_demand: '需求明确',
  rejected: '已拒绝',
  not_consider: '暂不考虑',
  deal_closed: '成交',
  need_contact: '需再次联系'
};
function getCommunicationResultLabel(key: string): string {
  return communicationResultLabels[key] || key || '-';
}

// 商机Tab
const opportunityList = ref<any[]>([]);
const opportunityLoading = ref(false);

// 合同Tab
const contractList = ref<any[]>([]);
const contractLoading = ref(false);

// 订单Tab
const orderList = ref<any[]>([]);
const orderLoading = ref(false);

// 项目Tab
const projectList = ref<any[]>([]);
const projectLoading = ref(false);

// 任务Tab
const taskList = ref<any[]>([]);
const taskLoading = ref(false);

// 服务Tab
const serviceList = ref<any[]>([]);
const serviceLoading = ref(false);

// 线索Tab
const leadList = ref<any[]>([]);
const leadLoading = ref(false);

// 产品Tab
const productList = ref<any[]>([]);
const productLoading = ref(false);

// 工单Tab
const workorderList = ref<any[]>([]);
const workorderLoading = ref(false);

// 营销Tab
const marketingList = ref<any[]>([]);
const marketingLoading = ref(false);

// 采购Tab
const purchaseList = ref<any[]>([]);
const purchaseLoading = ref(false);

// 各Tab新建表单状态

// 联系人表单
const contactFormVisible = ref(false);
const contactFormData = ref({
  name: '',
  position: '',
  mobile: '',
  companyEmail: '',
  isDefault: false
});

// 商机表单
const opportunityFormVisible = ref(false);
const opportunityFormData = ref({
  name: '',
  amount: 0,
  probability: 50,
  closeDate: '',
  stage: 'potential'
});

// 跟进记录表单
const followupFormVisible = ref(false);
const followupDetailVisible = ref(false);
const currentFollowupRecord = ref<any>(null);
const followupFormData = ref({
  followSubject: '',
  followMethod: 'phone',
  followTime: Date.now(),
  followContent: '',
  customerFeedback: '',
  communicationResult: '',
  unresolvedIssue: '',
  nextFollowGoal: '',
  nextFollowSuggestion: '',
  planSubject: '',
  planPurpose: '',
  nextFollowPlanTime: null,
  planOwner: '',
  planFollowMethod: '',
  priority: ''
});

// 跟进方式选项
const followupMethodOptions = [
  { label: '电话', value: 'phone' },
  { label: '微信', value: 'wechat' },
  { label: 'QQ', value: 'qq' },
  { label: '拜访', value: 'visit' },
  { label: '会议', value: 'meeting' },
  { label: '邮件', value: 'email' },
  { label: '短信', value: 'sms' },
  { label: '其他', value: 'other' }
];

// 沟通结果选项
const communicationResultOptions = [
  { label: '初步意向', value: 'initial_intent' },
  { label: '需求明确', value: 'clear_demand' },
  { label: '已拒绝', value: 'rejected' },
  { label: '暂不考虑', value: 'not_consider' },
  { label: '成交', value: 'deal_closed' },
  { label: '需再次联系', value: 'need_contact' }
];

// 优先级选项
const priorityOptions = [
  { label: '低', value: 'low' },
  { label: '中', value: 'medium' },
  { label: '高', value: 'high' },
  { label: '紧急', value: 'urgent' }
];

// 计划目的选项
const planPurposeOptions = [
  { label: '需求确认', value: 'requirement_confirm' },
  { label: '报价沟通', value: 'quote_discuss' },
  { label: '产品演示', value: 'product_demo' },
  { label: '合同洽谈', value: 'contract_negotiate' },
  { label: '售后服务', value: 'after_sale' },
  { label: '关系维护', value: 'relationship' }
];

// 跟进负责人选项
const followupOwnerOptions = [
  { label: '张三', value: 'zhangsan' },
  { label: '李四', value: 'lisi' },
  { label: '王五', value: 'wangwu' }
];
const opportunityStageOptions = [
  { label: '潜在需求', value: 'potential' },
  { label: '需求确认', value: 'qualified' },
  { label: '方案制定', value: 'solution' },
  { label: '方案提交', value: 'proposal' },
  { label: '商务谈判', value: 'negotiation' },
  { label: '合同签订', value: 'contracting' }
];

// 合同表单
const contractFormVisible = ref(false);
const contractFormData = ref({
  name: '',
  no: '',
  amount: 0,
  signedDate: '',
  expireDate: '',
  status: 'draft'
});

// 订单表单
const orderFormVisible = ref(false);
const orderFormData = ref({
  no: '',
  amount: 0,
  deliveryDate: '',
  remark: ''
});

// 任务表单
const taskFormVisible = ref(false);
const taskFormData = ref({
  title: '',
  assignee: '',
  deadline: '',
  priority: 'medium',
  // 与任务模块表单去重合并后补齐的字段
  taskType: 'normal',
  relatedType: 'customer',
  startTime: null as number | null,
  participants: '',
  remindType: '准时',
  remindWay: '系统消息',
  content: '',
  remark: ''
});
const taskPriorityOptions = [
  { label: '高', value: 'high' },
  { label: '中', value: 'medium' },
  { label: '低', value: 'low' }
];

const taskTypeOptions = [
  { label: '普通任务', value: 'normal' },
  { label: '跟进任务', value: 'followup' }
];

const taskRelatedTypeOptions = [
  { label: '客户', value: 'customer' },
  { label: '线索', value: 'lead' },
  { label: '商机', value: 'opportunity' },
  { label: '合同', value: 'contract' }
];

const taskRemindTypeOptions = [
  { label: '准时', value: '准时' },
  { label: '提前5分钟', value: '提前5分钟' },
  { label: '提前15分钟', value: '提前15分钟' },
  { label: '提前1小时', value: '提前1小时' },
  { label: '提前1天', value: '提前1天' }
];

const taskRemindWayOptions = [
  { label: '系统消息', value: '系统消息' },
  { label: '短信', value: '短信' },
  { label: '邮件', value: '邮件' }
];

// 服务表单
const serviceFormVisible = ref(false);
const serviceFormData = ref({
  type: 'technical',
  title: '',
  level: 'silver',
  description: ''
});
const serviceUploadFileList = ref<UploadFileInfo[]>([]);
const serviceTypeOptions = [
  { label: '技术支持', value: 'technical' },
  { label: '咨询', value: 'consultation' },
  { label: '培训', value: 'training' }
];
const serviceLevelOptions = [
  { label: '金牌', value: 'gold' },
  { label: '银牌', value: 'silver' },
  { label: '铜牌', value: 'bronze' }
];

// 线索表单
const leadFormVisible = ref(false);
const leadFormData = ref({
  name: '',
  contactName: '',
  contactPhone: '',
  intentionLevel: 'C',
  estimatedAmount: 0,
  source: '线上推广'
});
const leadIntentionOptions = [
  { label: 'A级(高意向)', value: 'A' },
  { label: 'B级(中意向)', value: 'B' },
  { label: 'C级(低意向)', value: 'C' },
  { label: 'D级(无意向)', value: 'D' }
];

// 产品表单
const productFormVisible = ref(false);
const productFormData = ref({
  name: '',
  category: '',
  unit: '台',
  price: 0
});

// 工单表单
const workorderFormVisible = ref(false);
const workorderFormData = ref({
  title: '',
  type: 'problem',
  priority: 'medium',
  description: ''
});
const workorderTypeOptions = [
  { label: '问题反馈', value: 'problem' },
  { label: '功能建议', value: 'suggestion' },
  { label: '投诉', value: 'complaint' }
];
const workorderPriorityOptions = [
  { label: '紧急', value: 'high' },
  { label: '普通', value: 'medium' },
  { label: '低', value: 'low' }
];

// 营销表单
const marketingFormVisible = ref(false);
const marketingFormData = ref({
  name: '',
  type: 'sms',
  sendTime: Date.now(),
  targetCount: 0
});
const marketingTypeOptions = [
  { label: '短信营销', value: 'sms' },
  { label: '邮件营销', value: 'email' },
  { label: '微信推送', value: 'wechat' }
];

// 采购表单
const purchaseFormVisible = ref(false);
const purchaseFormData = ref({
  name: '',
  supplier: '',
  quantity: 1,
  unitPrice: 0,
  expectedDate: ''
});

// 各Tab新建表单提交

function handleAddContact() {
  contactFormData.value = {
    name: '',
    position: '',
    mobile: '',
    companyEmail: '',
    isDefault: false
  };
  contactFormVisible.value = true;
}

function handleSaveContact() {
  if (!contactFormData.value.name) {
    message.warning('请输入联系人姓名');
    return;
  }
  const newContact = {
    id: `c_${Date.now()}`,
    name: contactFormData.value.name,
    position: contactFormData.value.position,
    mobile: contactFormData.value.mobile,
    companyEmail: contactFormData.value.companyEmail,
    isDefault: contactFormData.value.isDefault
  };
  contactList.value.unshift(newContact);
  message.success('添加联系人成功');
  contactFormVisible.value = false;
}

function handleAddFollowup() {
  followupFormData.value = {
    followSubject: '',
    followMethod: 'phone',
    followTime: Date.now(),
    followContent: '',
    customerFeedback: '',
    communicationResult: '',
    unresolvedIssue: '',
    nextFollowGoal: '',
    nextFollowSuggestion: '',
    planSubject: '',
    planPurpose: '',
    nextFollowPlanTime: null,
    planOwner: '',
    planFollowMethod: '',
    priority: ''
  };
  followupFormVisible.value = true;
}

function handleFollowupSubmit(formData: FollowupRecordFormData) {
  const newFollowup = {
    id: `f_${Date.now()}`,
    customerId: currentCustomer.value?.id || '',
    customerName: currentCustomer.value?.customerName || '',
    followTime: formData.followTime
      ? new Date(formData.followTime).toLocaleString(getLocale(), {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit'
        })
      : '',
    method: formData.followMethod,
    content: formData.followContent,
    subject: formData.followSubject,
    owner: currentCustomer.value?.ownerName || '未知',
    followByName: currentCustomer.value?.ownerName || '未知',
    status: 'completed',
    followSubject: formData.followSubject,
    followMethod: formData.followMethod,
    followContent: formData.followContent,
    followTimeRaw: formData.followTime,
    customerFeedback: formData.customerFeedback,
    communicationResult: formData.communicationResult,
    unresolvedIssue: formData.unresolvedIssue,
    nextFollowGoal: formData.nextFollowGoal,
    nextFollowSuggestion: formData.nextFollowSuggestion,
    planSubject: formData.planSubject,
    planPurpose: formData.planPurpose,
    nextFollowPlanTime: formData.nextFollowPlanTime,
    planOwner: formData.planOwner,
    planFollowMethod: formData.planFollowMethod,
    priority: formData.priority,
    importance: formData.importance,
    reminderTime: formData.reminderTime,
    planContent: formData.planContent,
    remarks: formData.remarks,
    planStatus: formData.planStatus,
    planRemarks: formData.planRemarks,
    hasOpportunity: formData.hasOpportunity,
    planFollowTime: formData.planFollowTime
  };
  followupList.value.unshift(newFollowup);
  followupFormVisible.value = false;
  message.success('添加跟进记录成功');
}

function handleViewFollowupDetail(record: any) {
  // 字段映射：客户列表的 mock 数据字段名 -> 跟进详情组件期望的字段名
  currentFollowupRecord.value = {
    ...record,
    // 统一字段名
    followMethod: record.method || record.followMethod,
    followSubject: record.subject || record.followSubject,
    followContent: record.content || record.followContent,
    followByName: record.owner || record.followByName,
    followTime: record.followTimeRaw || record.followTime,
    // 客户名称（从当前客户获取）
    customerName: currentCustomer.value?.customerName || record.customerName || '-',
    // 重要程度
    importance: record.importance || 'normal',
    // 沟通结果映射
    communicationResult: mapCommunicationResult(record.communicationResult),
    // 备注
    remarks: record.remarks || '',
    // 关联计划（mock 没有，设为空）
    relatedPlanId: record.relatedPlanId || '',
    planStatus: record.planStatus || '',
    planRemarks: record.planRemarks || '',
    planFollowMethod: record.planFollowMethod || 'phone',
    reminderTime: record.reminderTime || null,
    // 从 currentCustomer 获取客户详细信息
    creditCode: currentCustomer.value?.creditCode || '',
    legalPerson: currentCustomer.value?.legalPerson || '',
    cooperationProducts: currentCustomer.value?.products || [],
    registeredAddress: currentCustomer.value?.registeredAddress || '',
    businessAddress: currentCustomer.value?.businessAddress || '',
    ownerName: currentCustomer.value?.ownerName || '',
    teamName: currentCustomer.value?.teamName || '',
    contactPhone: currentCustomer.value?.contactPhone || '',
    // 新增字段
    publicPoolStatus: currentCustomer.value?.publicPoolStatus || undefined,
    customerLevel: currentCustomer.value?.customerLevel || '',
    scale: currentCustomer.value?.scale || undefined,
    website: currentCustomer.value?.website || '',
    customerTags: currentCustomer.value?.tags || []
  };
  followupDetailVisible.value = true;
}

// 沟通结果值映射
function mapCommunicationResult(result: string | undefined): string {
  const map: Record<string, string> = {
    clear_intent: 'clear_demand',
    confirmed: 'clear_demand',
    negotiation: 'need_contact',
    initial_intent: 'initial_intent',
    rejected: 'rejected',
    not_consider: 'not_consider',
    deal_closed: 'deal_closed',
    need_contact: 'need_contact'
  };
  return map[result || ''] || 'initial_intent';
}

function handleSaveFollowup() {
  if (!followupFormData.value.followContent) {
    message.warning('请填写跟进内容');
    return;
  }
  if (!followupFormData.value.followSubject) {
    message.warning('请填写跟进主题');
    return;
  }
  if (!followupFormData.value.followMethod) {
    message.warning('请选择跟进方式');
    return;
  }

  const newFollowup = {
    id: `f_${Date.now()}`,
    followTime: followupFormData.value.followTime
      ? new Date(followupFormData.value.followTime).toLocaleString(getLocale(), {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit'
        })
      : '',
    method: followupFormData.value.followMethod,
    content: followupFormData.value.followContent,
    subject: followupFormData.value.followSubject,
    owner: currentCustomer.value?.ownerName || '未知',
    status: 'completed'
  };
  followupList.value.unshift(newFollowup);
  followupFormVisible.value = false;
  message.success('添加跟进记录成功');
}

function handleAddOpportunity() {
  opportunityFormData.value = {
    name: '',
    amount: 0,
    probability: 50,
    closeDate: '',
    stage: 'potential'
  };
  opportunityFormVisible.value = true;
}

function handleSaveOpportunity() {
  if (!opportunityFormData.value.name) {
    message.warning('请输入商机名称');
    return;
  }
  const newOpp = {
    id: `o_${Date.now()}`,
    name: opportunityFormData.value.name,
    amount: opportunityFormData.value.amount,
    probability: opportunityFormData.value.probability,
    closeDate: opportunityFormData.value.closeDate
      ? new Date(opportunityFormData.value.closeDate).toISOString().split('T')[0]
      : '',
    stage: opportunityFormData.value.stage
  };
  opportunityList.value.unshift(newOpp);
  message.success('添加商机成功');
  opportunityFormVisible.value = false;
}

function handleAddContract() {
  contractFormData.value = {
    name: '',
    no: `HT-${new Date().getFullYear()}${String(Date.now()).slice(-6)}`,
    amount: 0,
    signedDate: new Date().toISOString().split('T')[0],
    expireDate: '',
    status: 'draft'
  };
  contractFormVisible.value = true;
}

function handleSaveContract() {
  if (!contractFormData.value.name) {
    message.warning('请输入合同名称');
    return;
  }
  const newContract = {
    id: `c_${Date.now()}`,
    no: contractFormData.value.no,
    name: contractFormData.value.name,
    amount: contractFormData.value.amount,
    signedDate: contractFormData.value.signedDate
      ? new Date(contractFormData.value.signedDate).toISOString().split('T')[0]
      : '',
    status: 'effective'
  };
  contractList.value.unshift(newContract);
  message.success('添加合同成功');
  contractFormVisible.value = false;
}

function handleAddOrder() {
  orderFormData.value = {
    no: `ORD-${new Date().getFullYear()}${String(Date.now()).slice(-6)}`,
    amount: 0,
    deliveryDate: '',
    remark: ''
  };
  orderFormVisible.value = true;
}

function handleSaveOrder() {
  const newOrder = {
    id: `o_${Date.now()}`,
    no: orderFormData.value.no,
    amount: orderFormData.value.amount,
    date: orderFormData.value.deliveryDate
      ? new Date(orderFormData.value.deliveryDate).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0],
    status: 'pending',
    itemCount: 1
  };
  orderList.value.unshift(newOrder);
  message.success('添加订单成功');
  orderFormVisible.value = false;
}

function handleAddTask() {
  taskFormData.value = {
    title: '',
    assignee: currentCustomer.value?.ownerName || '',
    deadline: '',
    priority: 'medium',
    taskType: 'normal',
    relatedType: 'customer',
    startTime: null,
    participants: '',
    remindType: '准时',
    remindWay: '系统消息',
    content: '',
    remark: ''
  };
  taskFormVisible.value = true;
}

function handleSaveTask() {
  if (!taskFormData.value.title) {
    message.warning('请输入任务标题');
    return;
  }
  const newTask = {
    id: `t_${Date.now()}`,
    title: taskFormData.value.title,
    assignee: taskFormData.value.assignee || currentCustomer.value?.ownerName || '未知',
    deadline: taskFormData.value.deadline ? new Date(taskFormData.value.deadline).toISOString().split('T')[0] : '',
    priority: taskFormData.value.priority,
    status: '待开始',
    taskType: taskFormData.value.taskType,
    relatedType: taskFormData.value.relatedType,
    startTime: taskFormData.value.startTime ? new Date(taskFormData.value.startTime).toISOString().split('T')[0] : '',
    participants: taskFormData.value.participants
      .split(',')
      .map(item => item.trim())
      .filter(Boolean),
    remindType: taskFormData.value.remindType,
    remindWay: taskFormData.value.remindWay,
    content: taskFormData.value.content,
    remark: taskFormData.value.remark
  };
  taskList.value.unshift(newTask);
  message.success('添加任务成功');
  taskFormVisible.value = false;
}

function handleAddService() {
  serviceFormData.value = {
    type: 'technical',
    title: '',
    level: 'silver',
    description: ''
  };
  serviceFormVisible.value = true;
}

function handleSaveService() {
  if (!serviceFormData.value.title) {
    message.warning('请输入服务标题');
    return;
  }
  const newService = {
    id: `s_${Date.now()}`,
    no: `FW-${new Date().getFullYear()}${String(Date.now()).slice(-6)}`,
    type: serviceFormData.value.type,
    title: serviceFormData.value.title,
    level: serviceFormData.value.level,
    createTime: new Date().toISOString().split('T')[0],
    status: '待分配'
  };
  serviceList.value.unshift(newService);
  message.success('添加服务记录成功');
  serviceFormVisible.value = false;
}

function handleAddLead() {
  leadFormData.value = {
    name: '',
    contactName: '',
    contactPhone: '',
    intentionLevel: 'C',
    estimatedAmount: 0,
    source: '线上推广'
  };
  leadFormVisible.value = true;
}

function handleSaveLead() {
  if (!leadFormData.value.name) {
    message.warning('请输入线索名称');
    return;
  }
  const newLead = {
    id: `l_${Date.now()}`,
    name: leadFormData.value.name,
    contactName: leadFormData.value.contactName,
    contactPhone: leadFormData.value.contactPhone,
    intentionLevel: leadFormData.value.intentionLevel,
    amount: leadFormData.value.estimatedAmount,
    status: '跟进中',
    createTime: new Date().toISOString().split('T')[0]
  };
  leadList.value.unshift(newLead);
  message.success('添加线索成功');
  leadFormVisible.value = false;
}

function handleAddProduct() {
  productFormData.value = {
    name: '',
    category: '',
    unit: '台',
    price: 0
  };
  productFormVisible.value = true;
}

function handleSaveProduct() {
  if (!productFormData.value.name) {
    message.warning('请输入产品名称');
    return;
  }
  const newProduct = {
    id: `p_${Date.now()}`,
    name: productFormData.value.name,
    category: productFormData.value.category,
    unit: productFormData.value.unit,
    price: productFormData.value.price,
    quantity: 1,
    totalAmount: productFormData.value.price
  };
  productList.value.unshift(newProduct);
  message.success('添加产品成功');
  productFormVisible.value = false;
}

function handleAddWorkorder() {
  workorderFormData.value = {
    title: '',
    type: 'problem',
    priority: 'medium',
    description: ''
  };
  workorderFormVisible.value = true;
}

function handleSaveWorkorder() {
  if (!workorderFormData.value.title) {
    message.warning('请输入工单标题');
    return;
  }
  const newWorkorder = {
    id: `w_${Date.now()}`,
    no: `WO-${new Date().getFullYear()}${String(Date.now()).slice(-6)}`,
    title: workorderFormData.value.title,
    type: workorderFormData.value.type,
    priority: workorderFormData.value.priority,
    description: workorderFormData.value.description,
    createTime: new Date().toISOString().split('T')[0],
    status: '待处理',
    handler: '待分配'
  };
  workorderList.value.unshift(newWorkorder);
  message.success('添加工单成功');
  workorderFormVisible.value = false;
}

function handleAddMarketing() {
  marketingFormData.value = {
    name: '',
    type: 'sms',
    sendTime: Date.now(),
    targetCount: 1
  };
  marketingFormVisible.value = true;
}

function handleSaveMarketing() {
  if (!marketingFormData.value.name) {
    message.warning('请输入营销活动名称');
    return;
  }
  const newMarketing = {
    id: `m_${Date.now()}`,
    name: marketingFormData.value.name,
    type: marketingFormData.value.type,
    sendTime: new Date(marketingFormData.value.sendTime).toLocaleString(getLocale()),
    targetCount: marketingFormData.value.targetCount,
    status: '待发送',
    openRate: '-'
  };
  marketingList.value.unshift(newMarketing);
  message.success('创建营销活动成功');
  marketingFormVisible.value = false;
}

function handleAddPurchase() {
  purchaseFormData.value = {
    name: '',
    supplier: '',
    quantity: 1,
    unitPrice: 0,
    expectedDate: ''
  };
  purchaseFormVisible.value = true;
}

function handleSavePurchase() {
  if (!purchaseFormData.value.name) {
    message.warning('请输入采购名称');
    return;
  }
  const newPurchase = {
    id: `pu_${Date.now()}`,
    no: `PO-${new Date().getFullYear()}${String(Date.now()).slice(-6)}`,
    name: purchaseFormData.value.name,
    supplier: purchaseFormData.value.supplier,
    quantity: purchaseFormData.value.quantity,
    unitPrice: purchaseFormData.value.unitPrice,
    amount: purchaseFormData.value.quantity * purchaseFormData.value.unitPrice,
    purchaseDate: new Date().toISOString().split('T')[0],
    status: '处理中'
  };
  purchaseList.value.unshift(newPurchase);
  message.success('创建采购成功');
  purchaseFormVisible.value = false;
}

// 详情抽屉各Tab数据加载

async function loadContactList() {
  if (!currentCustomer.value) return;
  contactLoading.value = true;
  try {
    // 模拟从客户数据中获取联系人
    contactList.value = currentCustomer.value.contactList || [];
  } finally {
    contactLoading.value = false;
  }
}

async function loadFollowupList() {
  if (!currentCustomer.value) return;
  followupLoading.value = true;
  try {
    // 模拟跟进记录数据
    followupList.value = [
      {
        id: 'f1',
        followTime: '2026-04-20 10:30',
        followTimeRaw: new Date('2026-04-20 10:30').getTime(),
        method: 'phone',
        content: '电话沟通需求，确认合作意向',
        subject: '初次电话沟通',
        owner: '张三',
        followByName: '张三',
        status: 'completed',
        customerFeedback: '对产品功能比较满意，希望进一步了解价格',
        communicationResult: 'clear_intent',
        unresolvedIssue: '',
        nextFollowGoal: '确认采购意向',
        nextFollowSuggestion: '一周后再次电话回访',
        nextFollowPlanTime: new Date('2026-04-27').getTime(),
        planSubject: '电话回访确认采购',
        planPurpose: 'demand_confirm',
        planOwner: '张三',
        priority: 'high'
      },
      {
        id: 'f2',
        followTime: '2026-04-18 14:00',
        followTimeRaw: new Date('2026-04-18 14:00').getTime(),
        method: 'visit',
        content: '上门拜访，展示产品功能',
        subject: '产品功能演示',
        owner: '李四',
        followByName: '李四',
        status: 'completed',
        customerFeedback: '对演示效果满意，需要内部讨论',
        communicationResult: 'confirmed',
        unresolvedIssue: '等待客户内部决策',
        nextFollowGoal: '跟进决策结果',
        nextFollowSuggestion: '下周安排线下拜访',
        nextFollowPlanTime: new Date('2026-04-25').getTime(),
        planSubject: '线下商务洽谈',
        planPurpose: 'business_discuss',
        planOwner: '李四',
        priority: 'medium'
      },
      {
        id: 'f3',
        followTime: '2026-04-22 09:00',
        followTimeRaw: new Date('2026-04-22 09:00').getTime(),
        method: 'wechat',
        content: '微信沟通合同细节',
        subject: '合同细节确认',
        owner: '张三',
        followByName: '张三',
        status: 'pending',
        customerFeedback: '对合同条款有一些修改意见',
        communicationResult: 'negotiation',
        unresolvedIssue: '合同条款待确认',
        nextFollowGoal: '敲定合同最终版本',
        nextFollowSuggestion: '尽快安排面谈',
        nextFollowPlanTime: new Date('2026-04-24').getTime(),
        planSubject: '合同谈判',
        planPurpose: 'contract_negotiate',
        planOwner: '张三',
        priority: 'urgent'
      }
    ];
  } finally {
    followupLoading.value = false;
  }
}

async function loadOpportunityList() {
  if (!currentCustomer.value) return;
  opportunityLoading.value = true;
  try {
    // 模拟商机数据
    opportunityList.value = [
      { id: 'o1', name: 'ERP系统采购', stage: 'negotiation', amount: 280000, probability: 80, closeDate: '2026-05-15' },
      { id: 'o2', name: 'OA办公自动化', stage: 'proposal', amount: 150000, probability: 50, closeDate: '2026-06-01' }
    ];
  } finally {
    opportunityLoading.value = false;
  }
}

async function loadContractList() {
  if (!currentCustomer.value) return;
  contractLoading.value = true;
  try {
    // 模拟合同数据
    contractList.value = [
      {
        id: 'c1',
        no: 'HT-202604001',
        name: '企业管理系统采购合同',
        amount: 280000,
        signedDate: '2026-04-10',
        status: 'effective'
      },
      {
        id: 'c2',
        no: 'HT-202512008',
        name: '技术服务合同',
        amount: 120000,
        signedDate: '2025-12-08',
        status: 'expired'
      }
    ];
  } finally {
    contractLoading.value = false;
  }
}

async function loadOrderList() {
  if (!currentCustomer.value) return;
  orderLoading.value = true;
  try {
    // 模拟订单数据
    orderList.value = [
      { id: 'o1', no: 'ORD-202604001', amount: 158000, date: '2026-04-15', status: 'completed', itemCount: 3 },
      { id: 'o2', no: 'ORD-202603015', amount: 85000, date: '2026-03-20', status: 'completed', itemCount: 2 }
    ];
  } finally {
    orderLoading.value = false;
  }
}

async function loadProjectList() {
  if (!currentCustomer.value) return;
  projectLoading.value = true;
  try {
    // 模拟项目数据
    projectList.value = [
      {
        id: 'p1',
        name: '企业管理系统V3.0升级',
        progress: 68,
        startDate: '2026-04-01',
        endDate: '2026-05-15',
        status: '进行中'
      },
      {
        id: 'p2',
        name: '数据分析平台搭建',
        progress: 100,
        startDate: '2026-01-01',
        endDate: '2026-03-31',
        status: '已完成'
      }
    ];
  } finally {
    projectLoading.value = false;
  }
}

async function loadTaskList() {
  if (!currentCustomer.value) return;
  taskLoading.value = true;
  try {
    // 模拟任务数据
    taskList.value = [
      { id: 't1', title: '需求调研报告', assignee: '张三', deadline: '2026-04-25', priority: 'high', status: '进行中' },
      {
        id: 't2',
        title: '技术方案设计',
        assignee: '李四',
        deadline: '2026-04-28',
        priority: 'medium',
        status: '待开始'
      }
    ];
  } finally {
    taskLoading.value = false;
  }
}

async function loadServiceList() {
  if (!currentCustomer.value) return;
  serviceLoading.value = true;
  try {
    // 模拟服务数据
    serviceList.value = [
      {
        id: 's1',
        no: 'FW-202604015',
        type: 'technical',
        title: '系统部署支持',
        createTime: '2026-04-15',
        status: '处理中',
        level: 'gold'
      },
      {
        id: 's2',
        no: 'FW-202603022',
        type: 'consultation',
        title: '产品使用咨询',
        createTime: '2026-03-22',
        status: '已解决',
        level: 'silver'
      }
    ];
  } finally {
    serviceLoading.value = false;
  }
}

async function loadLeadList() {
  if (!currentCustomer.value) return;
  leadLoading.value = true;
  try {
    // 模拟线索数据
    leadList.value = [
      {
        id: 'l1',
        name: 'XX集团采购需求',
        contactName: '张经理',
        contactPhone: '13800138001',
        intentionLevel: 'A',
        amount: 500000,
        status: '跟进中',
        createTime: '2026-04-10'
      },
      {
        id: 'l2',
        name: 'YY公司信息化咨询',
        contactName: '李总',
        contactPhone: '13900139002',
        intentionLevel: 'B',
        amount: 300000,
        status: '已转化',
        createTime: '2026-04-05'
      }
    ];
  } finally {
    leadLoading.value = false;
  }
}

async function loadProductList() {
  if (!currentCustomer.value) return;
  productLoading.value = true;
  try {
    // 模拟客户采购的产品数据
    productList.value = [
      { id: 'p1', name: '企业级服务器', category: '服务器', unit: '台', price: 45000, quantity: 2, totalAmount: 90000 },
      { id: 'p2', name: '网络交换机', category: '网络设备', unit: '台', price: 12000, quantity: 3, totalAmount: 36000 },
      {
        id: 'p3',
        name: 'UPS不间断电源',
        category: '电源设备',
        unit: '台',
        price: 16000,
        quantity: 2,
        totalAmount: 32000
      }
    ];
  } finally {
    productLoading.value = false;
  }
}

async function loadWorkorderList() {
  if (!currentCustomer.value) return;
  workorderLoading.value = true;
  try {
    // 模拟工单数据
    workorderList.value = [
      {
        id: 'w1',
        no: 'WO-202604020',
        title: '系统登录异常',
        type: 'problem',
        priority: 'high',
        createTime: '2026-04-20',
        status: '处理中',
        handler: '技术支持部'
      },
      {
        id: 'w2',
        no: 'WO-202604015',
        title: '功能优化建议',
        type: 'suggestion',
        priority: 'low',
        createTime: '2026-04-15',
        status: '已处理',
        handler: '产品部'
      },
      {
        id: 'w3',
        no: 'WO-202604010',
        title: '系统性能问题',
        type: 'problem',
        priority: 'medium',
        createTime: '2026-04-10',
        status: '已关闭',
        handler: '运维部'
      }
    ];
  } finally {
    workorderLoading.value = false;
  }
}

async function loadMarketingList() {
  if (!currentCustomer.value) return;
  marketingLoading.value = true;
  try {
    // 模拟营销数据
    marketingList.value = [
      {
        id: 'm1',
        name: '新产品发布会邀请',
        type: 'sms',
        sendTime: '2026-04-18 10:00',
        targetCount: 1,
        status: '已发送',
        openRate: '85%'
      },
      {
        id: 'm2',
        name: '端午优惠活动',
        type: 'email',
        sendTime: '2026-04-15 09:00',
        targetCount: 1,
        status: '已发送',
        openRate: '62%'
      },
      {
        id: 'm3',
        name: '新品上市通知',
        type: 'wechat',
        sendTime: '2026-04-20 14:00',
        targetCount: 1,
        status: '待发送',
        openRate: '-'
      }
    ];
  } finally {
    marketingLoading.value = false;
  }
}

async function loadPurchaseList() {
  if (!currentCustomer.value) return;
  purchaseLoading.value = true;
  try {
    // 模拟采购数据
    purchaseList.value = [
      {
        id: 'pu1',
        no: 'PO-202604010',
        name: '办公设备采购',
        supplier: 'XX办公用品商城',
        amount: 25000,
        quantity: 10,
        unitPrice: 2500,
        purchaseDate: '2026-04-10',
        status: '已完成'
      },
      {
        id: 'pu2',
        no: 'PO-202604015',
        name: 'IT设备采购',
        supplier: 'YY科技有限公司',
        amount: 120000,
        quantity: 5,
        unitPrice: 24000,
        purchaseDate: '2026-04-15',
        status: '待收货'
      },
      {
        id: 'pu3',
        no: 'PO-202604018',
        name: '软件许可证采购',
        supplier: 'ZZ软件公司',
        amount: 36000,
        quantity: 12,
        unitPrice: 3000,
        purchaseDate: '2026-04-18',
        status: '处理中'
      }
    ];
  } finally {
    purchaseLoading.value = false;
  }
}

// Tab切换时加载对应数据
function handleTabChange(tab: string) {
  detailTab.value = tab;
  switch (tab) {
    case 'contacts':
      loadContactList();
      break;
    case 'lead':
      loadLeadList();
      break;
    case 'followup':
      loadFollowupList();
      break;
    case 'business':
      loadOpportunityList();
      break;
    case 'contract':
      loadContractList();
      break;
    case 'order':
      loadOrderList();
      break;
    case 'project':
      loadProjectList();
      break;
    case 'task':
      loadTaskList();
      break;
    case 'product':
      loadProductList();
      break;
    case 'service':
      loadServiceList();
      break;
    case 'workorder':
      loadWorkorderList();
      break;
    case 'marketing':
      loadMarketingList();
      break;
    case 'purchase':
      loadPurchaseList();
      break;
  }
}

// 表格列定义

const columns: DataTableColumns<CrmCustomer> = [
  {
    type: 'selection',
    width: 50,
    fixed: 'left'
  },
  {
    title: '客户名称',
    key: 'customerName',
    width: 220,
    fixed: 'left',
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'div',
        {
          style: { display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }
        },
        [
          h(
            NAvatar,
            {
              size: 'small',
              round: true,
              style: { backgroundColor: '#667eea', flexShrink: 0 }
            },
            { default: () => row.customerName.charAt(0) }
          ),
          h(
            'span',
            {
              class: 'font-medium text-blue-600 cursor-pointer hover:underline',
              style: {
                flex: 1,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }
            },
            row.customerName
          )
        ]
      );
    }
  },
  {
    title: '客户等级',
    key: 'customerLevel',
    width: 100,
    render(row) {
      const color = CrmCustomerLevelColors[row.customerLevel];
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: `${color || '#94a3b8'}15`, color: color || '#94a3b8', fontWeight: '600' }
        },
        {
          default: () =>
            CrmCustomerLevelLabels[row.customerLevel as keyof typeof CrmCustomerLevelLabels] || `${row.customerLevel}级`
        }
      );
    }
  },
  {
    title: '客户状态',
    key: 'customerStatus',
    width: 100,
    render(row) {
      return h(
        'span',
        {
          style: {
            color: CrmCustomerStatusColors[row.customerStatus as keyof typeof CrmCustomerStatusColors] || '#666'
          }
        },
        CrmCustomerStatusLabels[row.customerStatus as keyof typeof CrmCustomerStatusLabels] || row.customerStatus
      );
    }
  },
  {
    title: '公海状态',
    key: 'publicPoolStatus',
    width: 80,
    render(row) {
      if (!row.publicPoolStatus) return h('span', { class: 'text-gray-400' }, '-');
      const color = CrmPublicPoolStatusColors[row.publicPoolStatus as keyof typeof CrmPublicPoolStatusColors];
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          type: color === '#ef4444' ? 'error' : color === '#22c55e' ? 'success' : 'default'
        },
        { default: () => CrmPublicPoolStatusLabels[row.publicPoolStatus as keyof typeof CrmPublicPoolStatusLabels] }
      );
    }
  },
  {
    title: '企业规模',
    key: 'scale',
    width: 80,
    render(row) {
      if (!row.scale) return h('span', { class: 'text-gray-400' }, '-');
      return h('span', {}, CrmScaleLabels[row.scale as keyof typeof CrmScaleLabels] || row.scale);
    }
  },
  {
    title: '跟进次数',
    key: 'followCount',
    width: 90,
    sorter: (a, b) => a.followCount - b.followCount
  },
  {
    title: '最近跟进',
    key: 'lastFollowTime',
    width: 100,
    render(row) {
      return h(
        'span',
        { class: 'text-gray-500 text-xs' },
        row.lastFollowTime ? row.lastFollowTime.substring(0, 10) : '-'
      );
    }
  },
  {
    title: '行业',
    key: 'industry',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '城市',
    key: 'city',
    width: 80
  },
  {
    title: '负责人',
    key: 'ownerName',
    width: 100,
    render(row) {
      return h('span', { class: 'text-gray-700' }, row.ownerName);
    }
  },
  {
    title: '累计成交',
    key: 'totalDealAmount',
    width: 120,
    sorter: (a, b) => a.totalDealAmount - b.totalDealAmount,
    render(row) {
      return h('span', { class: 'font-medium text-orange-600' }, formatCurrency(row.totalDealAmount));
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 160,
    fixed: 'right',
    render(row) {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            ghost: true,
            onClick: () => openDetail(row.id)
          },
          { default: () => '查看' }
        ),
        h(
          NButton,
          {
            size: 'small',
            type: 'warning',
            ghost: true,
            onClick: () => handleEdit(row)
          },
          { default: () => '编辑' }
        ),
        h(
          NPopover,
          { trigger: 'hover', placement: 'left', raw: true, showArrow: false, styles: { body: 'padding: 0' } },
          {
            trigger: () =>
              h(
                NButton,
                { size: 'small', type: 'warning', ghost: true },
                {
                  default: () => '更多'
                }
              ),
            default: () =>
              h(
                'div',
                {
                  class: 'bg-white text-sm'
                },
                [
                  h(
                    'div',
                    {
                      class: 'px-3 py-2 text-gray-700 hover:bg-gray-100 cursor-pointer -mx-1',
                      onClick: () => handleTransfer(row)
                    },
                    '转移负责人'
                  ),
                  h(
                    'div',
                    {
                      class: 'px-3 py-2 text-gray-700 hover:bg-gray-100 cursor-pointer -mx-1',
                      onClick: () => handleToPublicPool(row)
                    },
                    '放入公海'
                  ),
                  h(
                    'div',
                    {
                      class: 'px-3 py-2 text-red-500 hover:bg-red-50 cursor-pointer -mx-1',
                      onClick: () => handleDelete(row)
                    },
                    '删除客户'
                  )
                ]
              )
          }
        )
      ]);
    }
  }
];

// 工具函数

function formatCurrency(value: number): string {
  if (value >= 10000) {
    return `${(value / 10000).toFixed(2)}万`;
  }
  return value.toLocaleString(getLocale());
}

// 数据加载

async function loadData() {
  loading.value = true;
  try {
    const params: CrmCustomerQuery = {
      pageNo: pagination.value.page as number,
      pageSize: pagination.value.pageSize as number,
      keyword: searchKeyword.value || undefined,
      customerStatus: (filterStatus.value as CrmCustomerStatus) || undefined,
      customerLevel: (filterLevel.value as CrmCustomerLevel) || undefined,
      industry: filterIndustry.value || undefined,
      ownerId: filterOwner.value || undefined,
      publicPoolStatus: (filterPublicPoolStatus.value as any) || undefined,
      scale: (filterScale.value as any) || undefined
    };
    const res = await fetchCustomerList(params);
    dataList.value = res.data.rows || [];
    total.value = res.data.total || 0;
  } catch {
    message.error('加载客户列表失败');
  } finally {
    loading.value = false;
  }
}

// 搜索和重置

function handleSearch() {
  pagination.value.page = 1;
  loadData();
}

function handleReset() {
  searchKeyword.value = '';
  filterStatus.value = null;
  filterLevel.value = null;
  filterIndustry.value = null;
  filterOwner.value = null;
  filterPublicPoolStatus.value = null;
  filterScale.value = null;
  pagination.value.page = 1;
  loadData();
}

// CRUD操作

async function openDetail(id: string) {
  detailVisible.value = true;
  detailTab.value = 'followup';
  detailLoading.value = true;
  try {
    const res = await fetchCustomerDetail(id);
    currentCustomer.value = res.data;
    // 加载默认Tab的数据
    loadFollowupList();
  } catch {
    message.error('加载客户详情失败');
  } finally {
    detailLoading.value = false;
  }
}

function closeDetail() {
  detailVisible.value = false;
  currentCustomer.value = null;
}

function handleAdd() {
  formData.value = {
    customerName: '',
    customerType: 'enterprise',
    customerLevel: '3',
    customerStatus: 'potential',
    industry: '',
    city: '',
    address: '',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    ownerId: 'owner_001',
    ownerName: '张三',
    source: '线上推广',
    tags: [],
    publicPoolStatus: undefined,
    scale: undefined,
    remark: ''
  };
  isEdit.value = false;
  formVisible.value = true;
}

function handleEdit(row: CrmCustomer) {
  formData.value = { ...row };
  isEdit.value = true;
  formVisible.value = true;
}

async function handleSave() {
  formLoading.value = true;
  try {
    await saveCustomer(formData.value as Partial<CrmCustomer>);
    message.success(isEdit.value ? '修改成功' : '新建成功');
    formVisible.value = false;
    loadData();
  } catch {
    message.error('保存失败');
  } finally {
    formLoading.value = false;
  }
}

function handleDelete(row: CrmCustomer) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除客户"${row.customerName}"吗？此操作不可恢复。`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteCustomer(row.id);
        message.success('删除成功');
        loadData();
      } catch {
        message.error('删除失败');
      }
    }
  });
}

function handleTransfer(row: CrmCustomer) {
  dialog.warning({
    title: '转移负责人',
    content: `确定要转移客户"${row.customerName}"的负责人吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await transferCustomerOwner(row.id, 'owner_002');
        message.success('转移成功');
        loadData();
      } catch {
        message.error('转移失败');
      }
    }
  });
}

function handleToPublicPool(row: CrmCustomer) {
  dialog.warning({
    title: '放入公海池',
    content: `确定要将客户"${row.customerName}"放入公海池吗？放入后其他人可以抢取。`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await moveToPublicPool(row.id);
        message.success('已放入公海池');
        loadData();
      } catch {
        message.error('操作失败');
      }
    }
  });
}

// 生命周期

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="customer-list-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          客户管理
          <span class="ml-2 text-sm text-gray-500 font-normal">管理所有客户信息，维护客户关系</span>
        </h1>
      </div>

      <!-- 主内容卡片 -->
      <NCard>
        <!-- 搜索筛选区域 -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索客户名称、联系人..."
            clearable
            style="width: 220px"
            @keyup.enter="handleSearch"
          />
          <NSelect
            v-model:value="filterStatus"
            :options="CrmCustomerStatusOptions"
            placeholder="客户状态"
            clearable
            style="width: 130px"
          />
          <NSelect
            v-model:value="filterLevel"
            :options="CrmCustomerLevelOptions"
            placeholder="客户等级"
            clearable
            style="width: 150px"
          />
          <NSelect
            v-model:value="filterIndustry"
            :options="CrmIndustryOptions"
            placeholder="所属行业"
            filterable
            clearable
            style="width: 130px"
          />
          <NSelect
            v-model:value="filterPublicPoolStatus"
            :options="CrmPublicPoolStatusOptions"
            placeholder="公海状态"
            clearable
            style="width: 130px"
          />
          <NSelect
            v-model:value="filterScale"
            :options="CrmScaleOptions"
            placeholder="企业规模"
            clearable
            style="width: 130px"
          />
          <NSelect
            v-model:value="filterOwner"
            :options="CrmSalesOwnerOptions"
            placeholder="负责人"
            clearable
            style="width: 120px"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <NButton type="primary" @click="handleAdd">新建客户</NButton>
        </div>

        <!-- 数据表格 -->
        <NDataTable
          :columns="columns"
          :data="dataList"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: CrmCustomer) => row.id"
          :row-class-name="() => 'cursor-pointer'"
          striped
          scroll-x="1600"
          @update:checked-row-keys="(keys: any) => {}"
          @update:page="
            (page: number) => {
              pagination.page = page;
              loadData();
            }
          "
          @update:page-size="
            (size: number) => {
              pagination.pageSize = size;
              loadData();
            }
          "
        />

        <!-- 空状态 -->
        <NEmpty v-if="!loading && dataList.length === 0" description="暂无客户数据" class="py-8" />
      </NCard>
    </div>

    <!-- 详情抽屉 -->
    <NModal v-model:show="detailVisible" :width="drawerWidth" :closable="false" preset="card" :mask-closable="false">
        <template #header>
          <div class="w-full flex items-center justify-between pr-8">
            <span>客户详情</span>
            <div class="flex items-center gap-2">
              <NButton quaternary circle @click="currentCustomer && handleEdit(currentCustomer)">
                <template #icon>
                  <NIcon aria-hidden="true"><CreateOutline /></NIcon>
                </template>
              </NButton>
              <NButton quaternary circle style="background-color: rgba(0, 0, 0, 0.05)" @click="closeDetail">
                <template #icon>
                  <NIcon aria-hidden="true"><CloseOutline /></NIcon>
                </template>
              </NButton>
            </div>
          </div>
        </template>
        <NEmpty v-if="detailLoading" description="加载中..." class="py-8" />

        <div v-else-if="currentCustomer" class="bg-gray-50">
          <!-- 头部信息 + 跟进次数 -->
          <div class="flex items-start justify-between border-b border-gray-200 p-4">
            <div>
              <div class="mb-2 flex items-center gap-2">
                <NTag type="info" size="small">{{ CrmCustomerStatusLabels[currentCustomer.customerStatus] }}</NTag>
                <NTag type="warning" size="small">{{ currentCustomer.customerLevel }}级</NTag>
              </div>
              <h2 class="text-xl text-gray-800 font-bold">{{ currentCustomer.customerName }}</h2>
              <p class="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500">
                <span>客户编号：{{ currentCustomer.id }}</span>
                <span>所属行业：{{ currentCustomer.industry }}</span>
                <span>所在城市：{{ currentCustomer.city }}</span>
                <span>
                  客户来源：
                  <NTag size="small" type="default">{{ currentCustomer.source }}</NTag>
                </span>
                <span v-if="currentCustomer.publicPoolStatus">
                  公海状态：
                  <NTag size="small" type="warning">
                    {{
                      CrmPublicPoolStatusLabels[
                        currentCustomer.publicPoolStatus as keyof typeof CrmPublicPoolStatusLabels
                      ] || currentCustomer.publicPoolStatus
                    }}
                  </NTag>
                </span>
                <span v-if="currentCustomer.scale">
                  企业规模：
                  <NTag size="small" type="info">
                    {{ CrmScaleLabels[currentCustomer.scale as keyof typeof CrmScaleLabels] || currentCustomer.scale }}
                  </NTag>
                </span>
                <template v-if="currentCustomer.tags?.length">
                  <span>客户标签：</span>
                  <NTag v-for="(tag, idx) in currentCustomer.tags" :key="idx" size="small" type="success">
                    {{ tag }}
                  </NTag>
                </template>
                <span v-if="currentCustomer.website">
                  官网：
                  <a
                    :href="currentCustomer.website"
                    target="_blank"
                    class="text-blue-500 underline hover:text-blue-600"
                  >
                    {{ currentCustomer.website }}
                  </a>
                </span>
              </p>
            </div>
            <!-- 跟进次数卡片 -->
            <div class="min-w-[120px] rounded-xl bg-purple-50 p-3 text-center">
              <p class="text-xs text-purple-600">跟进次数</p>
              <p class="mt-1 text-lg text-purple-700 font-bold">{{ currentCustomer.followCount }}次</p>
            </div>
          </div>

          <!-- 基本信息（固定显示，不在Tab中） -->
          <div class="border-b border-gray-200 p-4">
            <h3 class="mb-3 text-sm text-gray-700 font-semibold">基本信息</h3>
            <!-- 一行三列：企业信息 -->
            <div class="grid grid-cols-3 gap-3">
              <div class="rounded-lg bg-white p-3">
                <p class="text-xs text-gray-500">统一社会信用代码</p>
                <p class="mt-1 font-medium">{{ currentCustomer.creditCode || '-' }}</p>
              </div>
              <div class="rounded-lg bg-white p-3">
                <p class="text-xs text-gray-500">法人</p>
                <p class="mt-1 font-medium">{{ currentCustomer.legalPerson || '-' }}</p>
              </div>
              <div class="rounded-lg bg-white p-3">
                <p class="text-xs text-gray-500">合作意向产品/服务</p>
                <div v-if="currentCustomer.products?.length" class="mt-1 flex flex-wrap gap-1">
                  <NTag v-for="(product, idx) in currentCustomer.products" :key="idx" size="small" type="info">
                    {{ product }}
                  </NTag>
                </div>
                <p v-else class="text-sm text-gray-400">-</p>
              </div>
            </div>
            <!-- 最下方一行二列：详细地址和注册地址 -->
            <div class="grid grid-cols-2 mt-3 gap-3">
              <div class="rounded-lg bg-white p-3">
                <p class="text-xs text-gray-500">详细地址</p>
                <p class="mt-1 font-medium">{{ currentCustomer.address || '-' }}</p>
              </div>
              <div class="rounded-lg bg-white p-3">
                <p class="text-xs text-gray-500">注册地址</p>
                <p class="mt-1 font-medium">{{ currentCustomer.registeredAddress || '-' }}</p>
              </div>
            </div>
            <!-- 销售信息（可展开收起） -->
            <template v-if="salesInfoExpanded">
              <div class="grid grid-cols-2 mt-3 gap-3">
                <div class="rounded-lg bg-white p-3">
                  <p class="text-xs text-gray-500">负责人</p>
                  <p class="mt-1 font-medium">{{ currentCustomer.ownerName }}</p>
                </div>
                <div class="rounded-lg bg-white p-3">
                  <p class="text-xs text-gray-500">所属团队</p>
                  <p class="mt-1 font-medium">{{ currentCustomer.teamName }}</p>
                </div>
                <div class="rounded-lg bg-white p-3">
                  <p class="text-xs text-gray-500">联系人</p>
                  <p class="mt-1 font-medium">{{ currentCustomer.contactName }}</p>
                </div>
                <div class="rounded-lg bg-white p-3">
                  <p class="text-xs text-gray-500">联系电话</p>
                  <p class="mt-1 text-blue-600 font-medium">{{ currentCustomer.contactPhone }}</p>
                </div>
              </div>
            </template>
            <!-- 展开/收起按钮 - 最下方居中 -->
            <div class="mt-3 flex justify-center">
              <button
                class="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700"
                @click="salesInfoExpanded = !salesInfoExpanded"
              >
                <span>{{ salesInfoExpanded ? '收起' : '展开' }}</span>
                <NIcon aria-hidden="true">
                  <ChevronDown v-if="!salesInfoExpanded" />
                  <ChevronUp v-else />
                </NIcon>
              </button>
            </div>
          </div>

          <!-- Tab 栏 -->
          <div class="overflow-x-auto border-b border-gray-200 px-4">
            <div class="min-w-max flex gap-4">
              <button
                class="bg-transparent py-3 text-sm"
                :class="
                  detailTab === 'followup' ? 'text-blue-600 border-b-2 border-blue-600 font-medium' : 'text-gray-500'
                "
                @click="handleTabChange('followup')"
              >
                跟进记录
              </button>
              <button
                class="bg-transparent py-3 text-sm"
                :class="
                  detailTab === 'contacts' ? 'text-blue-600 border-b-2 border-blue-600 font-medium' : 'text-gray-500'
                "
                @click="handleTabChange('contacts')"
              >
                联系人
              </button>
              <button
                class="bg-transparent py-3 text-sm"
                :class="
                  detailTab === 'business' ? 'text-blue-600 border-b-2 border-blue-600 font-medium' : 'text-gray-500'
                "
                @click="handleTabChange('business')"
              >
                商机
              </button>
              <button
                class="bg-transparent py-3 text-sm"
                :class="
                  detailTab === 'contract' ? 'text-blue-600 border-b-2 border-blue-600 font-medium' : 'text-gray-500'
                "
                @click="handleTabChange('contract')"
              >
                合同
              </button>
              <button
                class="bg-transparent py-3 text-sm"
                :class="
                  detailTab === 'order' ? 'text-blue-600 border-b-2 border-blue-600 font-medium' : 'text-gray-500'
                "
                @click="handleTabChange('order')"
              >
                订单
              </button>
              <button
                class="bg-transparent py-3 text-sm"
                :class="
                  detailTab === 'project' ? 'text-blue-600 border-b-2 border-blue-600 font-medium' : 'text-gray-500'
                "
                @click="handleTabChange('project')"
              >
                项目
              </button>
              <button
                class="bg-transparent py-3 text-sm"
                :class="detailTab === 'task' ? 'text-blue-600 border-b-2 border-blue-600 font-medium' : 'text-gray-500'"
                @click="handleTabChange('task')"
              >
                任务
              </button>
              <button
                class="bg-transparent py-3 text-sm"
                :class="
                  detailTab === 'product' ? 'text-blue-600 border-b-2 border-blue-600 font-medium' : 'text-gray-500'
                "
                @click="handleTabChange('product')"
              >
                产品
              </button>
              <button
                class="bg-transparent py-3 text-sm"
                :class="
                  detailTab === 'service' ? 'text-blue-600 border-b-2 border-blue-600 font-medium' : 'text-gray-500'
                "
                @click="handleTabChange('service')"
              >
                服务
              </button>
              <button
                class="bg-transparent py-3 text-sm"
                :class="
                  detailTab === 'workorder' ? 'text-blue-600 border-b-2 border-blue-600 font-medium' : 'text-gray-500'
                "
                @click="handleTabChange('workorder')"
              >
                工单
              </button>
              <button
                class="bg-transparent py-3 text-sm"
                :class="
                  detailTab === 'marketing' ? 'text-blue-600 border-b-2 border-blue-600 font-medium' : 'text-gray-500'
                "
                @click="handleTabChange('marketing')"
              >
                营销
              </button>
              <button
                class="bg-transparent py-3 text-sm"
                :class="
                  detailTab === 'purchase' ? 'text-blue-600 border-b-2 border-blue-600 font-medium' : 'text-gray-500'
                "
                @click="handleTabChange('purchase')"
              >
                采购
              </button>
            </div>
          </div>

          <!-- 内容区域 -->
          <div class="p-4 space-y-3">
            <!-- 联系人 -->
            <div v-if="detailTab === 'contacts'">
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm text-gray-600">共 {{ contactList.length }} 个联系人</span>
                <NButton size="small" type="primary" @click="handleAddContact()">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  新建
                </NButton>
              </div>
              <NEmpty v-if="!contactList.length" description="暂无联系人" />
              <div v-else class="space-y-2">
                <div
                  v-for="contact in contactList"
                  :key="contact.id"
                  class="flex cursor-pointer items-center gap-3 rounded-lg bg-white p-3 transition-shadow hover:shadow-sm"
                >
                  <div
                    class="h-10 w-10 flex items-center justify-center rounded-full bg-blue-100 text-lg text-blue-600 font-bold"
                  >
                    {{ contact.name?.charAt(0) || '未' }}
                  </div>
                  <div class="flex-1">
                    <div class="flex items-center gap-2">
                      <span class="font-medium">{{ contact.name }}</span>
                      <NTag v-if="contact.isDefault" size="small" type="success">默认</NTag>
                    </div>
                    <div class="text-xs text-gray-500">
                      {{ contact.position || '未知职位' }} | {{ contact.mobile || '-' }}
                    </div>
                  </div>
                  <div class="flex gap-1">
                    <NButton size="small" quaternary @click="message.info('编辑联系人')">编辑</NButton>
                    <NButton size="small" quaternary type="error" @click="message.info('删除联系人')">删除</NButton>
                  </div>
                </div>
              </div>
            </div>

            <!-- 跟进记录 -->
            <div v-if="detailTab === 'followup'">
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm text-gray-600">共 {{ followupList.length }} 条跟进记录</span>
                <NButton size="small" type="primary" @click="handleAddFollowup()">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  记录跟进
                </NButton>
              </div>
              <NEmpty v-if="!followupList.length" description="暂无跟进记录" />
              <NScrollbar v-else style="max-height: 500px">
                <div class="pr-2 space-y-2">
                  <div
                    v-for="record in followupList"
                    :key="record.id"
                    class="cursor-pointer rounded-lg bg-white p-3 transition-shadow hover:shadow-sm"
                    role="button"
                    tabindex="0"
                    @click="handleViewFollowupDetail(record)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <!-- 顶部：跟进方式图标 + 主题 + 操作 -->
                    <div class="mb-2 flex items-center gap-2">
                      <!-- 跟进方式图标 -->
                      <div
                        class="h-8 w-8 flex flex-shrink-0 items-center justify-center rounded-full"
                        :style="{ backgroundColor: followupMethodColors[record.method] + '20' }"
                      >
                        <NIcon :size="16" :style="{ color: followupMethodColors[record.method] }" aria-hidden="true">
                          <component
                            :is="
                              record.method === 'phone'
                                ? CallOutline
                                : record.method === 'visit'
                                  ? BusinessOutline
                                  : SearchOutline
                            "
                          />
                        </NIcon>
                      </div>
                      <!-- 跟进主题 -->
                      <div class="min-w-0 flex-1">
                        <div class="truncate text-sm font-medium">
                          {{ record.subject || record.followSubject || '跟进记录' }}
                        </div>
                      </div>
                      <!-- 状态标签 -->
                      <NTag size="tiny" :type="record.status === 'completed' ? 'success' : 'warning'">
                        {{ record.status === 'completed' ? '已完成' : '待跟进' }}
                      </NTag>
                      <!-- 详情按钮 -->
                      <NButton size="tiny" type="info" ghost @click.stop="handleViewFollowupDetail(record)">
                        详情
                      </NButton>
                    </div>

                    <!-- 中部：跟进时间和方式 -->
                    <div class="mb-2 flex items-center gap-3 text-xs text-gray-500">
                      <span>{{ record.followTime }}</span>
                      <NTag size="tiny" type="default">
                        {{ followupMethodLabels[record.method] }}
                      </NTag>
                      <span>跟进人：{{ record.owner || record.followByName }}</span>
                    </div>

                    <!-- 跟进内容摘要 -->
                    <div class="line-clamp-2 mb-2 text-sm text-gray-600">
                      {{ record.content || record.followContent }}
                    </div>

                    <!-- 底部：客户反馈 + 沟通结果 -->
                    <div
                      v-if="record.customerFeedback || record.communicationResult"
                      class="flex items-center gap-2 text-xs"
                    >
                      <NTag v-if="record.communicationResult" size="tiny" type="info">
                        {{ getCommunicationResultLabel(record.communicationResult) }}
                      </NTag>
                      <span v-if="record.customerFeedback" class="truncate text-gray-400">
                        反馈：{{ record.customerFeedback }}
                      </span>
                    </div>
                  </div>
                </div>
              </NScrollbar>
            </div>

            <!-- 商机 -->
            <div v-if="detailTab === 'business'">
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm text-gray-600">共 {{ opportunityList.length }} 个商机</span>
                <NButton size="small" type="primary" @click="handleAddOpportunity()">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  新建
                </NButton>
              </div>
              <NEmpty v-if="!opportunityList.length" description="暂无商机数据" />
              <div v-else class="space-y-2">
                <div
                  v-for="opp in opportunityList"
                  :key="opp.id"
                  class="rounded-lg bg-white p-3 transition-shadow hover:shadow-sm"
                >
                  <div class="mb-2 flex items-center justify-between">
                    <span class="font-medium">{{ opp.name }}</span>
                    <NTag size="small" type="warning">{{ opp.stage === 'negotiation' ? '商务谈判' : '方案提交' }}</NTag>
                  </div>
                  <div class="grid grid-cols-3 gap-2 text-xs">
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">预计金额</div>
                      <div class="text-orange-600 font-medium">{{ formatAmountWan(opp.amount) }}</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">赢单概率</div>
                      <div class="font-medium">{{ opp.probability }}%</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">预计关闭</div>
                      <div class="font-medium">{{ opp.closeDate }}</div>
                    </div>
                  </div>
                  <div class="mt-2">
                    <div class="mb-1 flex justify-between text-xs">
                      <span>跟进进度</span>
                      <span>{{ opp.probability }}%</span>
                    </div>
                    <NProgress
                      type="line"
                      :percentage="opp.probability"
                      :height="8"
                      :border-radius="4"
                      :fill-border-radius="4"
                    />
                  </div>
                </div>
              </div>
            </div>

            <!-- 合同 -->
            <div v-if="detailTab === 'contract'">
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm text-gray-600">共 {{ contractList.length }} 份合同</span>
                <NButton size="small" type="primary" @click="handleAddContract()">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  新建
                </NButton>
              </div>
              <NEmpty v-if="!contractList.length" description="暂无合同数据" />
              <div v-else class="space-y-2">
                <div
                  v-for="contract in contractList"
                  :key="contract.id"
                  class="rounded-lg bg-white p-3 transition-shadow hover:shadow-sm"
                >
                  <div class="mb-2 flex items-center justify-between">
                    <div>
                      <div class="font-medium">{{ contract.name }}</div>
                      <div class="text-xs text-gray-500">合同编号：{{ contract.no }}</div>
                    </div>
                    <NTag size="small" :type="contract.status === 'effective' ? 'success' : 'default'">
                      {{ contract.status === 'effective' ? '生效中' : '已过期' }}
                    </NTag>
                  </div>
                  <div class="grid grid-cols-2 gap-2 text-xs">
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">合同金额</div>
                      <div class="text-green-600 font-medium">{{ formatAmountWan(contract.amount) }}</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">签订日期</div>
                      <div class="font-medium">{{ contract.signedDate }}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 订单 -->
            <div v-if="detailTab === 'order'">
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm text-gray-600">共 {{ orderList.length }} 个订单</span>
                <NButton size="small" type="primary" @click="handleAddOrder()">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  新建
                </NButton>
              </div>
              <NEmpty v-if="!orderList.length" description="暂无订单数据" />
              <div v-else class="space-y-2">
                <div
                  v-for="order in orderList"
                  :key="order.id"
                  class="cursor-pointer rounded-lg bg-white p-3 transition-shadow hover:shadow-sm"
                >
                  <div class="mb-2 flex items-center justify-between">
                    <div>
                      <div class="font-medium">{{ order.no }}</div>
                      <div class="text-xs text-gray-500">下单日期：{{ order.date }}</div>
                    </div>
                    <NTag size="small" :type="order.status === 'completed' ? 'success' : 'info'">
                      {{ order.status === 'completed' ? '已完成' : '进行中' }}
                    </NTag>
                  </div>
                  <div class="grid grid-cols-2 gap-2 text-xs">
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">订单金额</div>
                      <div class="text-orange-600 font-medium">{{ formatAmountWan(order.amount) }}</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">商品数量</div>
                      <div class="font-medium">{{ order.itemCount }}件</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 项目 -->
            <div v-if="detailTab === 'project'">
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm text-gray-600">共 {{ projectList.length }} 个项目</span>
                <NButton size="small" type="primary" @click="message.info('关联项目')">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  关联
                </NButton>
              </div>
              <NEmpty v-if="!projectList.length" description="暂无项目数据" />
              <div v-else class="space-y-2">
                <div
                  v-for="project in projectList"
                  :key="project.id"
                  class="cursor-pointer rounded-lg bg-white p-3 transition-shadow hover:shadow-sm"
                >
                  <div class="mb-2 flex items-center justify-between">
                    <span class="font-medium">{{ project.name }}</span>
                    <NTag size="tiny" :type="project.status === '进行中' ? 'warning' : 'success'">
                      {{ project.status }}
                    </NTag>
                  </div>
                  <div class="grid grid-cols-2 mb-2 gap-2 text-xs">
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">开始日期</div>
                      <div class="font-medium">{{ project.startDate }}</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">结束日期</div>
                      <div class="font-medium">{{ project.endDate }}</div>
                    </div>
                  </div>
                  <div>
                    <div class="mb-1 flex justify-between text-xs">
                      <span>项目进度</span>
                      <span>{{ project.progress }}%</span>
                    </div>
                    <NProgress
                      type="line"
                      :percentage="project.progress"
                      :height="8"
                      :border-radius="4"
                      :fill-border-radius="4"
                    />
                  </div>
                </div>
              </div>
            </div>

            <!-- 任务 -->
            <div v-if="detailTab === 'task'">
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm text-gray-600">共 {{ taskList.length }} 个任务</span>
                <NButton size="small" type="primary" @click="handleAddTask()">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  新建
                </NButton>
              </div>
              <NEmpty v-if="!taskList.length" description="暂无任务数据" />
              <div v-else class="space-y-2">
                <div
                  v-for="task in taskList"
                  :key="task.id"
                  class="rounded-lg bg-white p-3 transition-shadow hover:shadow-sm"
                >
                  <div class="mb-2 flex items-center justify-between">
                    <span class="font-medium">{{ task.title }}</span>
                    <NTag size="small" :type="task.priority === 'high' ? 'error' : 'info'">
                      {{ task.priority === 'high' ? '高优' : task.priority === 'medium' ? '中优' : '低优' }}
                    </NTag>
                  </div>
                  <div class="grid grid-cols-2 gap-2 text-xs">
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">负责人</div>
                      <div class="font-medium">{{ task.assignee }}</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">截止日期</div>
                      <div class="font-medium" :class="task.status === '进行中' ? 'text-orange-600' : ''">
                        {{ task.deadline }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 服务 -->
            <div v-if="detailTab === 'service'">
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm text-gray-600">共 {{ serviceList.length }} 条服务记录</span>
                <NButton size="small" type="primary" @click="handleAddService()">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  新建
                </NButton>
              </div>
              <NEmpty v-if="!serviceList.length" description="暂无服务数据" />
              <div v-else class="space-y-2">
                <div
                  v-for="service in serviceList"
                  :key="service.id"
                  class="rounded-lg bg-white p-3 transition-shadow hover:shadow-sm"
                >
                  <div class="mb-2 flex items-center justify-between">
                    <div>
                      <div class="font-medium">{{ service.title }}</div>
                      <div class="text-xs text-gray-500">服务单号：{{ service.no }}</div>
                    </div>
                    <NTag size="small" :type="service.status === '处理中' ? 'warning' : 'success'">
                      {{ service.status }}
                    </NTag>
                  </div>
                  <div class="grid grid-cols-3 gap-2 text-xs">
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">服务类型</div>
                      <div class="font-medium">{{ service.type === 'technical' ? '技术支持' : '咨询' }}</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">服务等级</div>
                      <div class="font-medium">{{ service.level === 'gold' ? '金牌' : '银牌' }}</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">创建时间</div>
                      <div class="font-medium">{{ service.createTime }}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 线索 -->
            <div v-if="detailTab === 'lead'">
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm text-gray-600">共 {{ leadList.length }} 条线索</span>
                <NButton size="small" type="primary" @click="handleAddLead()">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  新建
                </NButton>
              </div>
              <NEmpty v-if="!leadList.length" description="暂无线索数据" />
              <div v-else class="space-y-2">
                <div
                  v-for="lead in leadList"
                  :key="lead.id"
                  class="rounded-lg bg-white p-3 transition-shadow hover:shadow-sm"
                >
                  <div class="mb-2 flex items-center justify-between">
                    <div>
                      <div class="font-medium">{{ lead.name }}</div>
                      <div class="text-xs text-gray-500">{{ lead.contactName }} | {{ lead.contactPhone }}</div>
                    </div>
                    <NTag
                      size="small"
                      :type="lead.intentionLevel === 'A' ? 'error' : lead.intentionLevel === 'B' ? 'warning' : 'info'"
                    >
                      {{ lead.intentionLevel }}级意向
                    </NTag>
                  </div>
                  <div class="grid grid-cols-3 gap-2 text-xs">
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">预计金额</div>
                      <div class="text-orange-600 font-medium">{{ formatAmountWan(lead.amount) }}</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">线索状态</div>
                      <div class="font-medium">{{ lead.status }}</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">创建时间</div>
                      <div class="font-medium">{{ lead.createTime }}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 产品 -->
            <div v-if="detailTab === 'product'">
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm text-gray-600">共 {{ productList.length }} 个产品</span>
                <NButton size="small" type="primary" @click="handleAddProduct()">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  添加
                </NButton>
              </div>
              <NEmpty v-if="!productList.length" description="暂无产品数据" />
              <div v-else class="space-y-2">
                <div
                  v-for="product in productList"
                  :key="product.id"
                  class="rounded-lg bg-white p-3 transition-shadow hover:shadow-sm"
                >
                  <div class="mb-2 flex items-center justify-between">
                    <div>
                      <div class="font-medium">{{ product.name }}</div>
                      <div class="text-xs text-gray-500">分类：{{ product.category }}</div>
                    </div>
                    <NTag size="small" type="info">{{ product.unit }}</NTag>
                  </div>
                  <div class="grid grid-cols-3 gap-2 text-xs">
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">单价</div>
                      <div class="text-green-600 font-medium">¥{{ formatNumber(product.price) }}</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">数量</div>
                      <div class="font-medium">{{ product.quantity }}</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">合计</div>
                      <div class="text-orange-600 font-medium">¥{{ formatNumber(product.totalAmount) }}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 工单 -->
            <div v-if="detailTab === 'workorder'">
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm text-gray-600">共 {{ workorderList.length }} 个工单</span>
                <NButton size="small" type="primary" @click="handleAddWorkorder()">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  新建
                </NButton>
              </div>
              <NEmpty v-if="!workorderList.length" description="暂无工单数据" />
              <div v-else class="space-y-2">
                <div
                  v-for="workorder in workorderList"
                  :key="workorder.id"
                  class="rounded-lg bg-white p-3 transition-shadow hover:shadow-sm"
                >
                  <div class="mb-2 flex items-center justify-between">
                    <div>
                      <div class="font-medium">{{ workorder.title }}</div>
                      <div class="text-xs text-gray-500">工单编号：{{ workorder.no }}</div>
                    </div>
                    <NTag
                      size="small"
                      :type="
                        workorder.status === '处理中'
                          ? 'warning'
                          : workorder.status === '已关闭'
                            ? 'default'
                            : 'success'
                      "
                    >
                      {{ workorder.status }}
                    </NTag>
                  </div>
                  <div class="grid grid-cols-4 gap-2 text-xs">
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">工单类型</div>
                      <div class="font-medium">
                        {{
                          workorder.type === 'problem'
                            ? '问题反馈'
                            : workorder.type === 'suggestion'
                              ? '功能建议'
                              : '投诉'
                        }}
                      </div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">优先级</div>
                      <div class="font-medium">
                        {{ workorder.priority === 'high' ? '紧急' : workorder.priority === 'medium' ? '普通' : '低' }}
                      </div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">处理人</div>
                      <div class="font-medium">{{ workorder.handler }}</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">创建时间</div>
                      <div class="font-medium">{{ workorder.createTime }}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 营销 -->
            <div v-if="detailTab === 'marketing'">
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm text-gray-600">共 {{ marketingList.length }} 个营销活动</span>
                <NButton size="small" type="primary" @click="handleAddMarketing()">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  新建
                </NButton>
              </div>
              <NEmpty v-if="!marketingList.length" description="暂无营销数据" />
              <div v-else class="space-y-2">
                <div
                  v-for="marketing in marketingList"
                  :key="marketing.id"
                  class="rounded-lg bg-white p-3 transition-shadow hover:shadow-sm"
                >
                  <div class="mb-2 flex items-center justify-between">
                    <div>
                      <div class="font-medium">{{ marketing.name }}</div>
                      <div class="text-xs text-gray-500">发送时间：{{ marketing.sendTime }}</div>
                    </div>
                    <NTag size="small" :type="marketing.status === '已发送' ? 'success' : 'warning'">
                      {{ marketing.status }}
                    </NTag>
                  </div>
                  <div class="grid grid-cols-3 gap-2 text-xs">
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">营销类型</div>
                      <div class="font-medium">
                        {{ marketing.type === 'sms' ? '短信' : marketing.type === 'email' ? '邮件' : '微信' }}
                      </div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">目标客户</div>
                      <div class="font-medium">{{ marketing.targetCount }}个</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">打开率</div>
                      <div class="font-medium">{{ marketing.openRate }}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 采购 -->
            <div v-if="detailTab === 'purchase'">
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm text-gray-600">共 {{ purchaseList.length }} 条采购记录</span>
                <NButton size="small" type="primary" @click="handleAddPurchase()">
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  新建
                </NButton>
              </div>
              <NEmpty v-if="!purchaseList.length" description="暂无采购数据" />
              <div v-else class="space-y-2">
                <div
                  v-for="purchase in purchaseList"
                  :key="purchase.id"
                  class="rounded-lg bg-white p-3 transition-shadow hover:shadow-sm"
                >
                  <div class="mb-2 flex items-center justify-between">
                    <div>
                      <div class="font-medium">{{ purchase.name }}</div>
                      <div class="text-xs text-gray-500">采购单号：{{ purchase.no }}</div>
                    </div>
                    <NTag
                      size="small"
                      :type="
                        purchase.status === '已完成' ? 'success' : purchase.status === '待收货' ? 'warning' : 'info'
                      "
                    >
                      {{ purchase.status }}
                    </NTag>
                  </div>
                  <div class="grid grid-cols-4 gap-2 text-xs">
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">供应商</div>
                      <div class="font-medium">{{ purchase.supplier || '-' }}</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">采购金额</div>
                      <div class="text-orange-600 font-medium">¥{{ formatNumber(purchase.amount) }}</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">数量/单价</div>
                      <div class="font-medium">{{ purchase.quantity }}/¥{{ purchase.unitPrice }}</div>
                    </div>
                    <div class="rounded bg-gray-50 p-2">
                      <div class="text-gray-500">采购日期</div>
                      <div class="font-medium">{{ purchase.purchaseDate }}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <template #footer>
          <div class="flex justify-end gap-3">
            <NButton @click="closeDetail">关闭</NButton>
            <NButton type="primary" @click="handleEdit(currentCustomer!)">编辑</NButton>
          </div>
        </template>
    </NModal>

    <!-- 新建/编辑弹窗 -->
    <NModal
      v-model:show="formVisible"
      preset="card"
      :title="isEdit ? '编辑客户' : '新建客户'"
      style="width: 90%; max-width: 700px"
      :mask-closable="false"
    >
      <NForm :model="formData" label-placement="left" label-width="100">
        <NGrid :cols="2" :x-gap="16" :y-gap="12">
          <NGridItem class="col-span-2">
            <NFormItem label="客户名称" path="customerName" required>
              <NInput v-model:value="formData.customerName" placeholder="请输入客户名称" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="客户等级" path="customerLevel" required>
              <NSelect v-model:value="formData.customerLevel" :options="CrmCustomerLevelOptions" placeholder="请选择" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="客户状态" path="customerStatus" required>
              <NSelect
                v-model:value="formData.customerStatus"
                :options="CrmCustomerStatusOptions"
                placeholder="请选择"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="所属行业" path="industry">
              <NSelect
                v-model:value="formData.industry"
                :options="CrmIndustryOptions"
                placeholder="请选择"
                filterable
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="所在城市" path="city">
              <NInput v-model:value="formData.city" placeholder="请输入城市" />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="详细地址" path="address">
              <NInput v-model:value="formData.address" placeholder="请输入详细地址" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="联系人" path="contactName" required>
              <NInput v-model:value="formData.contactName" placeholder="请输入联系人姓名" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="联系电话" path="contactPhone" required>
              <NInput v-model:value="formData.contactPhone" placeholder="请输入手机号" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="电子邮箱" path="contactEmail">
              <NInput v-model:value="formData.contactEmail" placeholder="请输入邮箱" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="负责人" path="ownerId" required>
              <NSelect v-model:value="formData.ownerId" :options="CrmSalesOwnerOptions" placeholder="请选择负责人" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="客户来源" path="source">
              <NSelect
                v-model:value="formData.source"
                :options="[
                  { label: '线上推广', value: '线上推广' },
                  { label: '展会获客', value: '展会获客' },
                  { label: '客户推荐', value: '客户推荐' },
                  { label: '电话营销', value: '电话营销' },
                  { label: '合作伙伴', value: '合作伙伴' }
                ]"
                placeholder="请选择来源"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="公海状态" path="publicPoolStatus">
              <NSelect
                v-model:value="formData.publicPoolStatus"
                :options="CrmPublicPoolStatusOptions"
                placeholder="请选择"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="企业规模" path="scale">
              <NSelect v-model:value="formData.scale" :options="CrmScaleOptions" placeholder="请选择" />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="客户标签" path="tags">
              <NSelect
                v-model:value="formData.tags"
                multiple
                filterable
                tag
                :options="[
                  { label: '高价值客户', value: '高价值' },
                  { label: '敏感客户', value: '敏感' },
                  { label: '重点维护', value: '重点维护' },
                  { label: '战略客户', value: '战略' },
                  { label: '新客户', value: '新客户' },
                  { label: '长期客户', value: '长期' },
                  { label: 'VIP客户', value: 'VIP' }
                ]"
                placeholder="请选择客户标签"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="备注" path="remark">
              <NInput v-model:value="formData.remark" type="textarea" :rows="3" placeholder="请输入备注信息" />
            </NFormItem>
          </NGridItem>
        </NGrid>
      </NForm>

      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="formVisible = false">取消</NButton>
          <NButton type="primary" :loading="formLoading" @click="handleSave">
            {{ isEdit ? '保存修改' : '创建客户' }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- 联系人新建表单 -->
    <NModal
      v-model:show="contactFormVisible"
      preset="card"
      title="新建联系人"
      style="width: 500px"
      :mask-closable="false"
    >
      <NForm :model="contactFormData" label-placement="left">
        <NFormItem label="姓名" required>
          <NInput v-model:value="contactFormData.name" placeholder="请输入联系人姓名" />
        </NFormItem>
        <NFormItem label="职位">
          <NInput v-model:value="contactFormData.position" placeholder="请输入职位" />
        </NFormItem>
        <NFormItem label="手机号">
          <NInput v-model:value="contactFormData.mobile" placeholder="请输入手机号" />
        </NFormItem>
        <NFormItem label="公司邮箱">
          <NInput v-model:value="contactFormData.companyEmail" placeholder="请输入邮箱" />
        </NFormItem>
        <NFormItem label="设为默认联系人">
          <NSwitch v-model:value="contactFormData.isDefault" />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="contactFormVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSaveContact">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 商机新建表单 -->
    <NModal
      v-model:show="opportunityFormVisible"
      preset="card"
      title="新建商机"
      style="width: 550px"
      :mask-closable="false"
    >
      <NForm :model="opportunityFormData" label-placement="left">
        <NFormItem label="商机名称" required>
          <NInput v-model:value="opportunityFormData.name" placeholder="请输入商机名称" />
        </NFormItem>
        <NGrid :cols="2" :x-gap="16">
          <NGridItem>
            <NFormItem label="预计金额">
              <NInput
                :value="opportunityFormData.amount as any"
                @update:value="(v: string) => (opportunityFormData.amount = v as any)"
                placeholder="单位：元"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="赢单概率">
              <NSelect
                v-model:value="opportunityFormData.probability"
                :options="[
                  { label: '10%', value: 10 },
                  { label: '30%', value: 30 },
                  { label: '50%', value: 50 },
                  { label: '70%', value: 70 },
                  { label: '90%', value: 90 }
                ]"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="商机阶段">
              <NSelect v-model:value="opportunityFormData.stage" :options="opportunityStageOptions" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="预计关闭日期">
              <NDatePicker
                v-model:formatted-value="opportunityFormData.closeDate"
                value-format="yyyy-MM-dd"
                type="date"
                style="width: 100%"
              />
            </NFormItem>
          </NGridItem>
        </NGrid>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="opportunityFormVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSaveOpportunity">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 合同新建表单 -->
    <NModal
      v-model:show="contractFormVisible"
      preset="card"
      title="新建合同"
      style="width: 600px"
      :mask-closable="false"
    >
      <NForm :model="contractFormData" label-placement="left">
        <NGrid :cols="2" :x-gap="16">
          <NGridItem>
            <NFormItem label="合同编号">
              <NInput v-model:value="contractFormData.no" placeholder="自动生成" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="合同金额">
              <NInput
                :value="contractFormData.amount as any"
                @update:value="(v: string) => (contractFormData.amount = v as any)"
                placeholder="单位：元"
              />
            </NFormItem>
          </NGridItem>
        </NGrid>
        <NFormItem label="合同名称" required>
          <NInput v-model:value="contractFormData.name" placeholder="请输入合同名称" />
        </NFormItem>
        <NGrid :cols="2" :x-gap="16">
          <NGridItem>
            <NFormItem label="签订日期">
              <NDatePicker
                v-model:formatted-value="contractFormData.signedDate"
                value-format="yyyy-MM-dd"
                type="date"
                style="width: 100%"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="到期日期">
              <NDatePicker
                v-model:formatted-value="contractFormData.expireDate"
                value-format="yyyy-MM-dd"
                type="date"
                style="width: 100%"
              />
            </NFormItem>
          </NGridItem>
        </NGrid>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="contractFormVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSaveContract">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 订单新建表单 -->
    <NModal v-model:show="orderFormVisible" preset="card" title="新建订单" style="width: 550px" :mask-closable="false">
      <NForm :model="orderFormData" label-placement="left">
        <NFormItem label="订单编号">
          <NInput v-model:value="orderFormData.no" placeholder="自动生成" />
        </NFormItem>
        <NGrid :cols="2" :x-gap="16">
          <NGridItem>
            <NFormItem label="订单金额">
              <NInput
                :value="orderFormData.amount as any"
                @update:value="(v: string) => (orderFormData.amount = v as any)"
                placeholder="单位：元"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="预计交付日期">
              <NDatePicker
                v-model:formatted-value="orderFormData.deliveryDate"
                value-format="yyyy-MM-dd"
                type="date"
                style="width: 100%"
              />
            </NFormItem>
          </NGridItem>
        </NGrid>
        <NFormItem label="备注">
          <NInput v-model:value="orderFormData.remark" type="textarea" :rows="3" placeholder="请输入备注" />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="orderFormVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSaveOrder">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 任务新建表单 -->
    <NModal v-model:show="taskFormVisible" preset="card" title="新建任务" style="width: 720px" :mask-closable="false">
      <!-- 与任务模块表单字段去重合并：同名字段只留一份，各自独有字段全部保留 -->
      <NForm :model="taskFormData" label-placement="left" size="small">
        <NGrid :cols="2" :x-gap="16" :y-gap="4" responsive="screen" :item-responsive="true">
          <NGridItem>
            <NFormItem label="任务标题" required>
              <NInput v-model:value="taskFormData.title" placeholder="一句话说清要做什么" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="任务类型">
              <NSelect v-model:value="taskFormData.taskType" :options="taskTypeOptions" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="关联客户">
              <NInput :value="currentCustomer?.customerName || '无（独立任务）'" disabled />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="关联类型">
              <NSelect v-model:value="taskFormData.relatedType" :options="taskRelatedTypeOptions" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="开始时间">
              <NDatePicker
                v-model:value="taskFormData.startTime"
                type="datetime"
                value-format="yyyy-MM-dd HH:mm:ss"
                style="width: 100%"
                clearable
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="截止时间">
              <NDatePicker
                v-model:formatted-value="taskFormData.deadline"
                type="datetime"
                value-format="yyyy-MM-dd HH:mm:ss"
                style="width: 100%"
                clearable
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="负责人">
              <NInput v-model:value="taskFormData.assignee" placeholder="请输入负责人" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="紧急程度">
              <NSelect v-model:value="taskFormData.priority" :options="taskPriorityOptions" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="参与人员">
              <NInput v-model:value="taskFormData.participants" placeholder="多人用逗号分隔" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="任务提醒">
              <NSelect v-model:value="taskFormData.remindType" :options="taskRemindTypeOptions" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="提醒方式">
              <NSelect v-model:value="taskFormData.remindWay" :options="taskRemindWayOptions" />
            </NFormItem>
          </NGridItem>
          <NGridItem :span="2">
            <NFormItem label="任务内容">
              <NInput v-model:value="taskFormData.content" type="textarea" placeholder="任务要求与验收标准" :rows="3" />
            </NFormItem>
          </NGridItem>
          <NGridItem :span="2">
            <NFormItem label="备注">
              <NInput v-model:value="taskFormData.remark" type="textarea" placeholder="选填" :rows="2" />
            </NFormItem>
          </NGridItem>
        </NGrid>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="taskFormVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSaveTask">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 服务新建表单 -->
    <NModal
      v-model:show="serviceFormVisible"
      preset="card"
      title="新建服务"
      style="width: 550px"
      :mask-closable="false"
    >
      <NForm :model="serviceFormData" label-placement="left">
        <NFormItem label="服务标题" required>
          <NInput v-model:value="serviceFormData.title" placeholder="请输入服务标题" />
        </NFormItem>
        <NGrid :cols="2" :x-gap="16">
          <NGridItem>
            <NFormItem label="服务类型">
              <NSelect v-model:value="serviceFormData.type" :options="serviceTypeOptions" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="服务等级">
              <NSelect v-model:value="serviceFormData.level" :options="serviceLevelOptions" />
            </NFormItem>
          </NGridItem>
        </NGrid>
        <NFormItem label="服务描述">
          <RichTextEditor v-model="serviceFormData.description" placeholder="请详细描述服务内容..." :height="160" />
        </NFormItem>
        <NFormItem label="附件上传">
          <NUpload
            v-model:file-list="serviceUploadFileList"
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
          <NButton @click="serviceFormVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSaveService">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 线索新建表单 -->
    <NModal v-model:show="leadFormVisible" preset="card" title="新建线索" style="width: 550px" :mask-closable="false">
      <NForm :model="leadFormData" label-placement="left">
        <NFormItem label="线索名称" required>
          <NInput v-model:value="leadFormData.name" placeholder="请输入线索名称" />
        </NFormItem>
        <NGrid :cols="2" :x-gap="16">
          <NGridItem>
            <NFormItem label="联系人">
              <NInput v-model:value="leadFormData.contactName" placeholder="请输入联系人" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="联系电话">
              <NInput v-model:value="leadFormData.contactPhone" placeholder="请输入电话" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="意向等级">
              <NSelect v-model:value="leadFormData.intentionLevel" :options="leadIntentionOptions" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="预计金额">
              <NInput
                :value="leadFormData.estimatedAmount as any"
                @update:value="(v: string) => (leadFormData.estimatedAmount = v as any)"
                placeholder="单位：元"
              />
            </NFormItem>
          </NGridItem>
        </NGrid>
        <NFormItem label="线索来源">
          <NSelect
            v-model:value="leadFormData.source"
            :options="[
              { label: '线上推广', value: '线上推广' },
              { label: '展会获客', value: '展会获客' },
              { label: '客户推荐', value: '客户推荐' },
              { label: '电话营销', value: '电话营销' }
            ]"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="leadFormVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSaveLead">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 产品添加表单 -->
    <NModal
      v-model:show="productFormVisible"
      preset="card"
      title="添加产品"
      style="width: 500px"
      :mask-closable="false"
    >
      <NForm :model="productFormData" label-placement="left">
        <NFormItem label="产品名称" required>
          <NInput v-model:value="productFormData.name" placeholder="请输入产品名称" />
        </NFormItem>
        <NGrid :cols="2" :x-gap="16">
          <NGridItem>
            <NFormItem label="产品分类">
              <NInput v-model:value="productFormData.category" placeholder="请输入分类" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="单位">
              <NSelect
                v-model:value="productFormData.unit"
                :options="[
                  { label: '台', value: '台' },
                  { label: '套', value: '套' },
                  { label: '个', value: '个' },
                  { label: '件', value: '件' }
                ]"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="单价">
              <NInput
                :value="productFormData.price as any"
                @update:value="(v: string) => (productFormData.price = v as any)"
                placeholder="单位：元"
              />
            </NFormItem>
          </NGridItem>
        </NGrid>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="productFormVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSaveProduct">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 工单新建表单 -->
    <NModal
      v-model:show="workorderFormVisible"
      preset="card"
      title="新建工单"
      style="width: 550px"
      :mask-closable="false"
    >
      <NForm :model="workorderFormData" label-placement="left">
        <NFormItem label="工单标题" required>
          <NInput v-model:value="workorderFormData.title" placeholder="请输入工单标题" />
        </NFormItem>
        <NGrid :cols="2" :x-gap="16">
          <NGridItem>
            <NFormItem label="工单类型">
              <NSelect v-model:value="workorderFormData.type" :options="workorderTypeOptions" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="优先级">
              <NSelect v-model:value="workorderFormData.priority" :options="workorderPriorityOptions" />
            </NFormItem>
          </NGridItem>
        </NGrid>
        <NFormItem label="工单描述">
          <NInput
            v-model:value="workorderFormData.description"
            type="textarea"
            :rows="3"
            placeholder="请输入工单描述"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="workorderFormVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSaveWorkorder">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 营销新建表单 -->
    <NModal
      v-model:show="marketingFormVisible"
      preset="card"
      title="创建营销活动"
      style="width: 550px"
      :mask-closable="false"
    >
      <NForm :model="marketingFormData" label-placement="left">
        <NFormItem label="活动名称" required>
          <NInput v-model:value="marketingFormData.name" placeholder="请输入活动名称" />
        </NFormItem>
        <NGrid :cols="2" :x-gap="16">
          <NGridItem>
            <NFormItem label="营销类型">
              <NSelect v-model:value="marketingFormData.type" :options="marketingTypeOptions" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="发送时间">
              <NDatePicker v-model:value="marketingFormData.sendTime" type="datetime" style="width: 100%" />
            </NFormItem>
          </NGridItem>
        </NGrid>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="marketingFormVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSaveMarketing">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 采购新建表单 -->
    <NModal
      v-model:show="purchaseFormVisible"
      preset="card"
      title="创建采购"
      style="width: 550px"
      :mask-closable="false"
    >
      <NForm :model="purchaseFormData" label-placement="left">
        <NFormItem label="采购名称" required>
          <NInput v-model:value="purchaseFormData.name" placeholder="请输入采购名称" />
        </NFormItem>
        <NGrid :cols="2" :x-gap="16">
          <NGridItem>
            <NFormItem label="供应商">
              <NInput v-model:value="purchaseFormData.supplier" placeholder="请输入供应商" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="预计到货">
              <NDatePicker
                v-model:formatted-value="purchaseFormData.expectedDate"
                value-format="yyyy-MM-dd"
                type="date"
                style="width: 100%"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="数量">
              <NInput
                :value="purchaseFormData.quantity as any"
                @update:value="(v: string) => (purchaseFormData.quantity = v as any)"
                placeholder="数量"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="单价">
              <NInput
                :value="purchaseFormData.unitPrice as any"
                @update:value="(v: string) => (purchaseFormData.unitPrice = v as any)"
                placeholder="单价"
              />
            </NFormItem>
          </NGridItem>
        </NGrid>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="purchaseFormVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSavePurchase">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 跟进记录表单抽屉 -->
    <NModal v-model:show="followupFormVisible" :width="drawerWidth" closable preset="card" :mask-closable="false">
        <FollowupRecordForm
          :customer-id="currentCustomer?.id"
          :customer-name="currentCustomer?.customerName"
          @submit="handleFollowupSubmit"
          @cancel="followupFormVisible = false"
        />
    </NModal>

    <!-- 跟进详情抽屉 - 使用统一组件 -->
    <FollowupDetailDrawer v-model:visible="followupDetailVisible" :record="currentFollowupRecord" />
  </div>
</template>

<style scoped>
.customer-list-container {
  height: 100%;
  overflow: auto;
  background: #f5f6f8;
}

:deep(.n-card) {
  border-radius: 12px;
}

:deep(.n-data-table-th) {
  background-color: var(--fill-2);
  font-weight: 600;
  color: var(--text-2);
}

:deep(.n-data-table-td) {
  font-size: 14px;
}

:deep(.n-drawer-footer) {
  display: none;
}
</style>

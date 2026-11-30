<script setup lang="ts">
/**
 * CRM客户任务页面
 * @author chenweihua
 * @date 2026-04-22
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, ref } from 'vue';
import {
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,

  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NInputGroup,
  NPopover,
  NScrollbar,
  NSelect,
  NSpace,
  NTag,
  useDialog,
  useMessage,
  NModal,
} from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
// 20261130：CRM 任务页接入真实接口，新建/修改/删除都会同步到任务管理中心总表
import { crmTaskApi, finishCrmTask } from '@/service/api/crms';
import type { CrmTask, CrmTaskCmd, CrmTaskStatus } from '@/types/api/crms';
import { fetchCrmCustomerOptions, fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

defineOptions({ name: 'CrmTask' });

const message = useMessage();
const dialog = useDialog();

// 抽屉宽度
const drawerWidth = computed(() => {
  return Math.round(window.innerWidth * 0.85);
});

// 类型定义

type TaskStatus = 'todo' | 'in_progress' | 'completed' | 'cancelled';
type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
type RelatedType = 'customer' | 'lead' | 'opportunity' | 'contract';

interface Task {
  id: string;
  taskName: string;
  customerName: string;
  customerId: string;
  assigneeName: string;
  assigneeId: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  description: string;
  createTime: string;
  relatedType: RelatedType;
  relatedId: string;
  /** 以下为两套表单去重合并后保留的字段 */
  taskType?: string;
  startTime?: string;
  participants?: string[];
  remindType?: string;
  remindWay?: string;
  remark?: string;
}

interface TaskFormData {
  id?: string;
  taskName: string;
  customerId: string;
  customerName: string;
  relatedType: RelatedType;
  /** 关联对象 ID（客户 / 合同 / 商机等），决定任务出现在本模块的任务面板 */
  relatedId: string;
  priority: TaskPriority;
  assigneeId: string;
  assigneeName: string;
  dueDate: number | null;
  description: string;
  /** 以下为两套表单去重合并后保留的字段 */
  taskType: string;
  startTime: number | null;
  participants: string[];
  remindType: string;
  remindWay: string;
  remark: string;
}

// 常量映射

const priorityColors: Record<TaskPriority, string> = {
  urgent: '#ef4444',
  high: '#f59e0b',
  medium: '#3b82f6',
  low: '#9ca3af'
};

const priorityLabels: Record<TaskPriority, string> = {
  urgent: '紧急',
  high: '高',
  medium: '中',
  low: '低'
};

const statusColors: Record<TaskStatus, string> = {
  todo: '#94a3b8',
  in_progress: '#3b82f6',
  completed: '#22c55e',
  cancelled: '#6b7280'
};

const statusLabels: Record<TaskStatus, string> = {
  todo: '待处理',
  in_progress: '进行中',
  completed: '已完成',
  cancelled: '已取消'
};

const relatedTypeLabels: Record<RelatedType, string> = {
  customer: '客户',
  lead: '线索',
  opportunity: '商机',
  contract: '合同'
};

// 选项数据

const priorityOptions = [
  { label: '紧急', value: 'urgent' },
  { label: '高', value: 'high' },
  { label: '中', value: 'medium' },
  { label: '低', value: 'low' }
];

const statusOptions = [
  { label: '待处理', value: 'todo' },
  { label: '进行中', value: 'in_progress' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'cancelled' }
];

const relatedTypeOptions = [
  { label: '客户', value: 'customer' },
  { label: '线索', value: 'lead' },
  { label: '商机', value: 'opportunity' },
  { label: '合同', value: 'contract' }
];

// 两套任务表单合并后补进来的字段选项（普通任务/跟进任务、提醒口径）
const taskTypeOptions = [
  { label: '普通任务', value: 'normal' },
  { label: '跟进任务', value: 'followup' }
];

const remindTypeOptions = [
  { label: '准时', value: '准时' },
  { label: '提前5分钟', value: '提前5分钟' },
  { label: '提前15分钟', value: '提前15分钟' },
  { label: '提前1小时', value: '提前1小时' },
  { label: '提前1天', value: '提前1天' }
];

const remindWayOptions = [
  { label: '系统消息', value: '系统消息' },
  { label: '短信', value: '短信' },
  { label: '邮件', value: '邮件' }
];

/** 20261130：负责人 / 客户改为真实数据（原来写死的 mock 选项无法关联真实客户） */
const assigneeOptions = ref<CrmPickerOption[]>([]);
const customerOptions = ref<CrmPickerOption[]>([]);

// 模拟数据

const mockTasks: Task[] = [
  {
    id: '1',
    taskName: '完成产品方案PPT',
    customerName: '北京科技有限公司',
    customerId: 'cust_001',
    assigneeName: '张三',
    assigneeId: 'user_001',
    dueDate: '2026-04-25',
    priority: 'urgent',
    status: 'in_progress',
    description: '需要包含产品功能演示和报价方案',
    createTime: '2026-04-20 10:00',
    relatedType: 'opportunity',
    relatedId: 'opp_001'
  },
  {
    id: '2',
    taskName: '电话沟通需求确认',
    customerName: '上海信息技术有限公司',
    customerId: 'cust_002',
    assigneeName: '李四',
    assigneeId: 'user_002',
    dueDate: '2026-04-23',
    priority: 'high',
    status: 'todo',
    description: '确认客户采购预算和时间节点',
    createTime: '2026-04-21 09:30',
    relatedType: 'customer',
    relatedId: 'cust_002'
  },
  {
    id: '3',
    taskName: '发送合同初稿',
    customerName: '广州贸易集团',
    customerId: 'cust_003',
    assigneeName: '王五',
    assigneeId: 'user_003',
    dueDate: '2026-04-26',
    priority: 'high',
    status: 'in_progress',
    description: '根据谈判结果修改合同条款',
    createTime: '2026-04-19 14:00',
    relatedType: 'contract',
    relatedId: 'cont_001'
  },
  {
    id: '4',
    taskName: '安排产品演示会议',
    customerName: '深圳创新科技有限公司',
    customerId: 'cust_004',
    assigneeName: '张三',
    assigneeId: 'user_001',
    dueDate: '2026-04-28',
    priority: 'medium',
    status: 'todo',
    description: '演示demo并收集反馈',
    createTime: '2026-04-22 08:00',
    relatedType: 'opportunity',
    relatedId: 'opp_002'
  },
  {
    id: '5',
    taskName: '跟进付款事宜',
    customerName: '成都软件开发公司',
    customerId: 'cust_005',
    assigneeName: '赵六',
    assigneeId: 'user_004',
    dueDate: '2026-04-20',
    priority: 'urgent',
    status: 'completed',
    description: '催促首付款项到账',
    createTime: '2026-04-15 11:00',
    relatedType: 'contract',
    relatedId: 'cont_002'
  },
  {
    id: '6',
    taskName: '技术方案评审',
    customerName: '杭州智能科技集团',
    customerId: 'cust_006',
    assigneeName: '李四',
    assigneeId: 'user_002',
    dueDate: '2026-04-30',
    priority: 'medium',
    status: 'todo',
    description: '内部技术方案评审会议',
    createTime: '2026-04-21 16:00',
    relatedType: 'customer',
    relatedId: 'cust_006'
  },
  {
    id: '7',
    taskName: '客户需求调研',
    customerName: '武汉通信设备有限公司',
    customerId: 'cust_007',
    assigneeName: '孙七',
    assigneeId: 'user_005',
    dueDate: '2026-04-22',
    priority: 'high',
    status: 'in_progress',
    description: '了解客户当前痛点和需求',
    createTime: '2026-04-18 10:30',
    relatedType: 'lead',
    relatedId: 'lead_001'
  },
  {
    id: '8',
    taskName: '商务谈判准备',
    customerName: '南京工业自动化公司',
    customerId: 'cust_008',
    assigneeName: '王五',
    assigneeId: 'user_003',
    dueDate: '2026-04-24',
    priority: 'medium',
    status: 'todo',
    description: '准备谈判策略和让步空间',
    createTime: '2026-04-20 15:00',
    relatedType: 'opportunity',
    relatedId: 'opp_003'
  },
  {
    id: '9',
    taskName: '售后服务回访',
    customerName: '北京科技有限公司',
    customerId: 'cust_001',
    assigneeName: '张三',
    assigneeId: 'user_001',
    dueDate: '2026-04-27',
    priority: 'low',
    status: 'todo',
    description: '了解产品使用情况和满意度',
    createTime: '2026-04-22 09:00',
    relatedType: 'customer',
    relatedId: 'cust_001'
  },
  {
    id: '10',
    taskName: '项目启动会',
    customerName: '上海信息技术有限公司',
    customerId: 'cust_002',
    assigneeName: '李四',
    assigneeId: 'user_002',
    dueDate: '2026-05-01',
    priority: 'high',
    status: 'todo',
    description: '组织项目启动会议，确认项目计划',
    createTime: '2026-04-21 11:00',
    relatedType: 'contract',
    relatedId: 'cont_003'
  },
  {
    id: '11',
    taskName: '竞品分析报告',
    customerName: '广州贸易集团',
    customerId: 'cust_003',
    assigneeName: '赵六',
    assigneeId: 'user_004',
    dueDate: '2026-04-18',
    priority: 'medium',
    status: 'completed',
    description: '分析竞争对手产品和报价',
    createTime: '2026-04-12 14:00',
    relatedType: 'opportunity',
    relatedId: 'opp_001'
  },
  {
    id: '12',
    taskName: '合同条款修订',
    customerName: '深圳创新科技有限公司',
    customerId: 'cust_004',
    assigneeName: '王五',
    assigneeId: 'user_003',
    dueDate: '2026-04-19',
    priority: 'urgent',
    status: 'cancelled',
    description: '法务审核后需要修改部分条款',
    createTime: '2026-04-16 10:00',
    relatedType: 'contract',
    relatedId: 'cont_004'
  },
  {
    id: '13',
    taskName: '样品寄送',
    customerName: '成都软件开发公司',
    customerId: 'cust_005',
    assigneeName: '孙七',
    assigneeId: 'user_005',
    dueDate: '2026-04-29',
    priority: 'medium',
    status: 'in_progress',
    description: '按客户要求寄送产品样品',
    createTime: '2026-04-20 16:00',
    relatedType: 'lead',
    relatedId: 'lead_002'
  },
  {
    id: '14',
    taskName: '客户培训计划',
    customerName: '杭州智能科技集团',
    customerId: 'cust_006',
    assigneeName: '张三',
    assigneeId: 'user_001',
    dueDate: '2026-05-05',
    priority: 'low',
    status: 'todo',
    description: '制定产品使用培训计划',
    createTime: '2026-04-22 14:00',
    relatedType: 'customer',
    relatedId: 'cust_006'
  },
  {
    id: '15',
    taskName: '报价单发送',
    customerName: '武汉通信设备有限公司',
    customerId: 'cust_007',
    assigneeName: '李四',
    assigneeId: 'user_002',
    dueDate: '2026-04-26',
    priority: 'high',
    status: 'in_progress',
    description: '根据需求清单发送正式报价',
    createTime: '2026-04-19 09:00',
    relatedType: 'opportunity',
    relatedId: 'opp_004'
  },
  {
    id: '16',
    taskName: '项目进度汇报',
    customerName: '南京工业自动化公司',
    customerId: 'cust_008',
    assigneeName: '赵六',
    assigneeId: 'user_004',
    dueDate: '2026-04-30',
    priority: 'medium',
    status: 'todo',
    description: '向客户管理层汇报项目进度',
    createTime: '2026-04-21 13:00',
    relatedType: 'contract',
    relatedId: 'cont_005'
  },
  {
    id: '17',
    taskName: '客户高层拜访',
    customerName: '北京科技有限公司',
    customerId: 'cust_001',
    assigneeName: '王五',
    assigneeId: 'user_003',
    dueDate: '2026-04-25',
    priority: 'urgent',
    status: 'in_progress',
    description: '与客户CEO会面，推进战略合作',
    createTime: '2026-04-20 08:00',
    relatedType: 'customer',
    relatedId: 'cust_001'
  },
  {
    id: '18',
    taskName: '需求变更确认',
    customerName: '上海信息技术有限公司',
    customerId: 'cust_002',
    assigneeName: '孙七',
    assigneeId: 'user_005',
    dueDate: '2026-04-24',
    priority: 'high',
    status: 'completed',
    description: '确认新增功能需求范围',
    createTime: '2026-04-17 11:00',
    relatedType: 'contract',
    relatedId: 'cont_003'
  },
  {
    id: '19',
    taskName: '系统集成测试',
    customerName: '广州贸易集团',
    customerId: 'cust_003',
    assigneeName: '张三',
    assigneeId: 'user_001',
    dueDate: '2026-05-03',
    priority: 'medium',
    status: 'todo',
    description: '与客户现有系统对接测试',
    createTime: '2026-04-22 10:00',
    relatedType: 'customer',
    relatedId: 'cust_003'
  },
  {
    id: '20',
    taskName: '年度合同续签',
    customerName: '深圳创新科技有限公司',
    customerId: 'cust_004',
    assigneeName: '李四',
    assigneeId: 'user_002',
    dueDate: '2026-05-10',
    priority: 'high',
    status: 'todo',
    description: '沟通年度服务合同续签事宜',
    createTime: '2026-04-21 15:00',
    relatedType: 'contract',
    relatedId: 'cont_006'
  },
  {
    id: '21',
    taskName: '市场活动支持',
    customerName: '成都软件开发公司',
    customerId: 'cust_005',
    assigneeName: '赵六',
    assigneeId: 'user_004',
    dueDate: '2026-05-08',
    priority: 'low',
    status: 'todo',
    description: '支持客户举办产品发布会',
    createTime: '2026-04-22 12:00',
    relatedType: 'lead',
    relatedId: 'lead_003'
  },
  {
    id: '22',
    taskName: '数据迁移方案',
    customerName: '杭州智能科技集团',
    customerId: 'cust_006',
    assigneeName: '王五',
    assigneeId: 'user_003',
    dueDate: '2026-04-28',
    priority: 'urgent',
    status: 'in_progress',
    description: '制定详细的数据迁移方案',
    createTime: '2026-04-19 14:00',
    relatedType: 'opportunity',
    relatedId: 'opp_005'
  }
];

// 响应式数据

const loading = ref(false);
const taskList = ref<Task[]>([]);
const total = ref(0);

const searchKeyword = ref('');
const filterPriority = ref<TaskPriority | null>(null);
const filterStatus = ref<TaskStatus | null>(null);
const filterAssignee = ref<string | null>(null);
const filterDateRange = ref<[number, number] | null>(null);

const pagination = ref<PaginationProps>({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true
});

const drawerVisible = ref(false);
const drawerTitle = ref('新建任务');
const formData = ref<TaskFormData>({
  taskName: '',
  customerId: '',
  customerName: '',
  relatedType: 'customer',
  relatedId: '',
  priority: 'medium',
  assigneeId: '',
  assigneeName: '',
  dueDate: null,
  description: '',
  taskType: 'normal',
  startTime: null,
  participants: [],
  remindType: '准时',
  remindWay: '系统消息',
  remark: ''
});

// 计算属性

const stats = computed(() => {
  const all = taskList.value;
  return {
    total: all.length,
    todo: all.filter(t => t.status === 'todo').length,
    inProgress: all.filter(t => t.status === 'in_progress').length,
    completed: all.filter(t => t.status === 'completed').length
  };
});

function isOverdue(task: Task): boolean {
  if (task.status === 'completed' || task.status === 'cancelled') return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dueDate = new Date(task.dueDate);
  return dueDate < today;
}

function getRelatedCustomerName(task: Task): string {
  const customer = customerOptions.value.find(c => c.value === task.customerId);
  return customer?.label || task.customerName;
}

// 表格列定义

const columns: DataTableColumns<Task> = [
  {
    title: '任务名称',
    key: 'taskName',
    width: 240,
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'span',
        {
          class: 'text-gray-800 font-medium'
        },
        row.taskName
      );
    }
  },
  {
    title: '关联客户',
    key: 'customerName',
    width: 160,
    ellipsis: { tooltip: true },
    render(row) {
      const customer = customerOptions.value.find(c => c.value === row.customerId);
      return h('span', { class: 'text-gray-600' }, customer?.label || row.customerName);
    }
  },
  {
    title: '关联类型',
    key: 'relatedType',
    width: 90,
    render(row) {
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          type: 'info'
        },
        { default: () => relatedTypeLabels[row.relatedType] }
      );
    }
  },
  {
    title: '优先级',
    key: 'priority',
    width: 80,
    render(row) {
      const color = priorityColors[row.priority];
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: `${color}20`, color }
        },
        { default: () => priorityLabels[row.priority] }
      );
    }
  },
  {
    title: '负责人',
    key: 'assigneeName',
    width: 90,
    render(row) {
      return h('span', { class: 'text-gray-600' }, row.assigneeName);
    }
  },
  {
    title: '截止日期',
    key: 'dueDate',
    width: 110,
    render(row) {
      const overdue = isOverdue(row);
      return h(
        'span',
        {
          class: overdue ? 'text-red-500 font-medium' : 'text-gray-600'
        },
        row.dueDate
      );
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render(row) {
      const color = statusColors[row.status];
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: `${color}20`, color }
        },
        { default: () => statusLabels[row.status] }
      );
    }
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 150,
    render(row) {
      return h('span', { class: 'text-gray-500 text-xs' }, row.createTime);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      const isOver = isOverdue(row);
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            ghost: true,
            onClick: () => handleEdit(row)
          },
          { default: () => '编辑' }
        ),
        row.status !== 'completed' && row.status !== 'cancelled'
          ? h(
              NButton,
              {
                size: 'small',
                type: 'success',
                ghost: true,
                onClick: () => handleComplete(row)
              },
              { default: () => '完成' }
            )
          : null,
        h(
          NButton,
          {
            size: 'small',
            type: 'error',
            ghost: true,
            onClick: () => handleDelete(row)
          },
          { default: () => '删除' }
        )
      ]);
    }
  }
];

// 20261130：本地页面状态 ↔ CRM 任务接口字段映射
const STATUS_TO_CRM: Record<TaskStatus, CrmTaskStatus> = {
  todo: 'not_started',
  in_progress: 'doing',
  completed: 'finished',
  cancelled: 'cancelled'
};
const CRM_TO_STATUS: Record<string, TaskStatus> = {
  not_started: 'todo',
  doing: 'in_progress',
  finished: 'completed',
  cancelled: 'cancelled',
  unfinished: 'todo',
  timeout: 'todo'
};

function toLocalTask(task: CrmTask): Task {
  return {
    id: task.id,
    taskName: task.title,
    customerName: task.bizName || '',
    customerId: task.bizType === 'customer' ? task.bizId || '' : '',
    assigneeName: task.ownerName || '',
    assigneeId: task.ownerId || '',
    dueDate: task.deadline || '',
    priority: (task.priority as TaskPriority) || 'medium',
    status: CRM_TO_STATUS[task.status] || 'todo',
    description: task.content || '',
    createTime: task.createTime || '',
    relatedType: (task.bizType as RelatedType) || 'customer',
    relatedId: task.bizId || '',
    taskType: task.taskType,
    startTime: task.startTime || undefined,
    participants: (task.participants || []).map(p => p.userId || p.name),
    remindType: task.remindType || undefined,
    remindWay: task.remindWay || undefined,
    remark: task.remark || undefined
  };
}

// 方法

async function loadData() {
  loading.value = true;
  try {
    // 20261130：真实取数。CRM 任务的创建/修改/删除都落在后端，后端负责同步到任务中心总表。
    const res = await crmTaskApi.page({
      keyword: searchKeyword.value || null,
      status: filterStatus.value ? STATUS_TO_CRM[filterStatus.value] : null,
      dateStart: filterDateRange.value ? formatDay(filterDateRange.value[0]) : null,
      dateEnd: filterDateRange.value ? formatDay(filterDateRange.value[1]) : null,
      scope: 'all',
      pageNum: pagination.value.page,
      pageSize: pagination.value.pageSize
    });
    let filtered = (res.rows || []).map(toLocalTask);
    // 优先级 / 负责人后端暂不提供筛选，沿用本地过滤（仅对当前页生效）
    if (filterPriority.value) filtered = filtered.filter(t => t.priority === filterPriority.value);
    if (filterAssignee.value) filtered = filtered.filter(t => t.assigneeId === filterAssignee.value);
    taskList.value = filtered;
    total.value = res.total ?? filtered.length;
  } catch (e: any) {
    message.error(e?.message || '任务加载失败');
  } finally {
    loading.value = false;
  }
}

function formatDay(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (v: number) => String(v).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function handleSearch() {
  pagination.value.page = 1;
  loadData();
}

function handleReset() {
  searchKeyword.value = '';
  filterPriority.value = null;
  filterStatus.value = null;
  filterAssignee.value = null;
  filterDateRange.value = null;
  pagination.value.page = 1;
  loadData();
}

function handleAdd() {
  formData.value = {
    taskName: '',
    customerId: '',
    customerName: '',
    relatedType: 'customer',
    relatedId: '',
    priority: 'medium',
    assigneeId: '',
    assigneeName: '',
    dueDate: null,
    description: '',
    taskType: 'normal',
    startTime: null,
    participants: [],
    remindType: '准时',
    remindWay: '系统消息',
    remark: ''
  };
  drawerTitle.value = '新建任务';
  drawerVisible.value = true;
}

/** 20261130：跳转任务管理中心（总入口），按 CRM 来源预筛选 */
function openTaskCenter(): void {
  window.open(`${window.location.origin}/collab-task/workbench?source=CRM`, '_blank');
}

function handleEdit(row: Task) {
  formData.value = {
    id: row.id,
    taskName: row.taskName,
    customerId: row.customerId,
    customerName: row.customerName,
    relatedType: row.relatedType,
    relatedId: row.relatedId || row.customerId,
    priority: row.priority,
    assigneeId: row.assigneeId,
    assigneeName: row.assigneeName,
    dueDate: new Date(row.dueDate).getTime(),
    description: row.description,
    taskType: row.taskType || 'normal',
    startTime: row.startTime ? new Date(row.startTime).getTime() : null,
    participants: row.participants ?? [],
    remindType: row.remindType || '准时',
    remindWay: row.remindWay || '系统消息',
    remark: row.remark || ''
  };
  drawerTitle.value = '编辑任务';
  drawerVisible.value = true;
}

function handleComplete(row: Task) {
  dialog.warning({
    title: '确认完成',
    content: `确定要将任务"${row.taskName}"标记为完成吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await finishCrmTask(row.id);
        message.success('任务已标记为完成');
        loadData();
      } catch (e: any) {
        message.error(e?.message || '操作失败');
      }
    }
  });
}

function handleDelete(row: Task) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除任务"${row.taskName}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmTaskApi.remove(row.id);
        message.success('删除成功');
        loadData();
      } catch (e: any) {
        message.error(e?.message || '删除失败');
      }
    }
  });
}

async function handleSave() {
  if (!formData.value.taskName) {
    message.warning('请输入任务名称');
    return;
  }
  if (!formData.value.customerId) {
    message.warning('请选择关联客户');
    return;
  }
  if (!formData.value.assigneeId) {
    message.warning('请选择负责人');
    return;
  }

  const f = formData.value;
  // 业务关联：关联客户时 bizId=客户 ID；其它类型用「关联对象ID」输入值，
  // 这样任务会出现在对应模块（客户 / 合同 / 商机 / 项目）的任务面板里。
  const bizId = f.relatedType === 'customer' ? f.customerId : f.relatedId || f.customerId;
  const cmd: CrmTaskCmd = {
    id: f.id || undefined,
    taskNo: f.id ? (taskList.value.find(t => t.id === f.id) as any)?.taskNo || `TASK${f.id}` : `TASK${Date.now()}`,
    title: f.taskName,
    taskType: (f.taskType || 'normal') as any,
    bizType: f.relatedType as any,
    bizId,
    bizName: f.relatedType === 'customer' ? customerOptions.value.find(c => c.value === f.customerId)?.label : f.customerName,
    status: f.id ? STATUS_TO_CRM[(taskList.value.find(t => t.id === f.id)?.status || 'todo')] : 'not_started',
    startTime: f.startTime ? formatDateTime(f.startTime) : undefined,
    deadline: f.dueDate ? formatDateTime(f.dueDate) : undefined,
    content: f.description,
    ownerId: f.assigneeId,
    ownerName: assigneeOptions.value.find(a => a.value === f.assigneeId)?.label,
    priority: f.priority,
    participants: (f.participants || []).map(id => ({
      userId: id,
      name: assigneeOptions.value.find(a => a.value === id)?.label || id
    })),
    remindType: f.remindType,
    remindWay: f.remindWay,
    remark: f.remark
  };

  try {
    if (f.id) {
      await crmTaskApi.update(cmd);
      message.success('修改成功');
    } else {
      await crmTaskApi.create(cmd);
      message.success('新建成功');
    }
    drawerVisible.value = false;
    loadData();
  } catch (e: any) {
    message.error(e?.message || '保存失败');
  }
}

function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (v: number) => String(v).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}:${pad(date.getSeconds())}`;
}

function handleCloseDrawer() {
  drawerVisible.value = false;
}

onMounted(async () => {
  // 选项与任务并行加载；选项失败不阻断任务列表
  const [customers, users] = await Promise.all([
    fetchCrmCustomerOptions().catch(() => []),
    fetchCrmUserOptions().catch(() => [])
  ]);
  customerOptions.value = customers;
  assigneeOptions.value = users;
  loadData();
});
</script>

<template>
  <div class="task-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-6">
        <h1 class="text-2xl text-gray-800 font-bold">
          客户任务
          <span class="ml-2 text-sm text-gray-500 font-normal">管理客户相关的任务和待办事项</span>
        </h1>
      </div>

      <!-- 统计卡片 -->
      <div class="grid grid-cols-2 mb-6 gap-4 sm:grid-cols-4">
        <div
          class="cursor-pointer rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md"
          role="button"
          tabindex="0"
          @click="
            filterStatus = null;
            handleSearch();
          "
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs text-gray-500 font-medium">任务总数</p>
              <p class="mt-1 text-2xl text-gray-800 font-bold">{{ stats.total }}</p>
            </div>
            <div class="h-10 w-10 flex items-center justify-center rounded-lg bg-blue-50">
              <span class="text-xl text-blue-500">📋</span>
            </div>
          </div>
        </div>
        <div
          class="cursor-pointer rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md"
          role="button"
          tabindex="0"
          @click="
            filterStatus = 'todo';
            handleSearch();
          "
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs text-gray-500 font-medium">待处理</p>
              <p class="mt-1 text-2xl text-gray-800 font-bold">{{ stats.todo }}</p>
            </div>
            <div class="h-10 w-10 flex items-center justify-center rounded-lg bg-amber-50">
              <span class="text-xl text-amber-500">⏳</span>
            </div>
          </div>
        </div>
        <div
          class="cursor-pointer rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md"
          role="button"
          tabindex="0"
          @click="
            filterStatus = 'in_progress';
            handleSearch();
          "
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs text-gray-500 font-medium">进行中</p>
              <p class="mt-1 text-2xl text-gray-800 font-bold">{{ stats.inProgress }}</p>
            </div>
            <div class="h-10 w-10 flex items-center justify-center rounded-lg bg-cyan-50">
              <span class="text-xl text-cyan-500">🔄</span>
            </div>
          </div>
        </div>
        <div
          class="cursor-pointer rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md"
          role="button"
          tabindex="0"
          @click="
            filterStatus = 'completed';
            handleSearch();
          "
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs text-gray-500 font-medium">已完成</p>
              <p class="mt-1 text-2xl text-gray-800 font-bold">{{ stats.completed }}</p>
            </div>
            <div class="h-10 w-10 flex items-center justify-center rounded-lg bg-emerald-50">
              <span class="text-xl text-emerald-500">✅</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 主内容卡片 -->
      <div class="rounded-xl bg-white p-6 shadow-sm">
        <!-- 搜索筛选区域 -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <NInputGroup>
            <NInput
              v-model:value="searchKeyword"
              placeholder="搜索任务名称..."
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
            />
          </NInputGroup>
          <NSelect
            v-model:value="filterPriority"
            :options="priorityOptions"
            placeholder="优先级"
            clearable
            style="width: 120px"
          />
          <NSelect
            v-model:value="filterStatus"
            :options="statusOptions"
            placeholder="状态"
            clearable
            style="width: 120px"
          />
          <NSelect
            v-model:value="filterAssignee"
            :options="assigneeOptions"
            placeholder="负责人"
            clearable
            style="width: 130px"
          />
          <NDatePicker
            v-model:value="filterDateRange"
            type="daterange"
            clearable
            style="width: 260px"
            @update:value="handleSearch"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <!-- 20261130：跳转任务管理中心查看全部任务（含 CRM/项目同步过来的任务） -->
          <NButton @click="openTaskCenter">在任务中心查看</NButton>
          <NButton type="primary" @click="handleAdd">新建任务</NButton>
        </div>

        <!-- 数据表格 -->
        <NDataTable
          :columns="columns"
          :data="taskList"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: Task) => row.id"
          :row-class-name="
            (row: { priority: TaskPriority }) => {
              if (row.priority === 'urgent') return 'row-urgent';
              return '';
            }
          "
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

        <!-- 空状态提示 -->
        <NEmpty v-if="!loading && taskList.length === 0" description="暂无任务数据" class="py-8" />
      </div>
    </div>

    <!-- 任务编辑抽屉 -->
    <NModal v-model:show="drawerVisible" :width="drawerWidth" :title="drawerTitle" closable preset="card" :mask-closable="false">
        <div class="p-4">
          <!-- 两套任务表单去重合并：标题/关联客户/截止日期/优先级/任务描述一一对应，其余为各自独有字段 -->
          <NForm :model="formData" label-placement="left" size="small">
            <NGrid :cols="2" :x-gap="16" :y-gap="4" responsive="screen" :item-responsive="true">
              <NGridItem>
                <NFormItem label="任务标题" required>
                  <NInput v-model:value="formData.taskName" placeholder="一句话说清要做什么" />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="任务类型">
                  <NSelect v-model:value="formData.taskType" :options="taskTypeOptions" placeholder="请选择任务类型" />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="关联客户" required>
                  <NSelect
                    v-model:value="formData.customerId"
                    :options="customerOptions"
                    placeholder="请选择关联客户"
                    filterable
                    @update:value="
                      val => {
                        const customer = customerOptions.find(c => c.value === val);
                        if (customer) formData.customerName = customer.label;
                      }
                    "
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="关联类型">
                  <NSelect
                    v-model:value="formData.relatedType"
                    :options="relatedTypeOptions"
                    placeholder="请选择关联类型"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="关联对象ID">
                  <NInput
                    v-model:value="formData.relatedId"
                    placeholder="非客户类型填写，如合同/商机 ID；客户默认取上方客户"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="开始时间">
                  <NDatePicker
                    v-model:value="formData.startTime"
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
                    v-model:value="formData.dueDate"
                    type="datetime"
                    value-format="yyyy-MM-dd HH:mm:ss"
                    style="width: 100%"
                    clearable
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="负责人" required>
                  <NSelect
                    v-model:value="formData.assigneeId"
                    :options="assigneeOptions"
                    placeholder="请选择负责人"
                    @update:value="
                      val => {
                        const assignee = assigneeOptions.find(a => a.value === val);
                        if (assignee) formData.assigneeName = assignee.label;
                      }
                    "
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="紧急程度">
                  <NSelect v-model:value="formData.priority" :options="priorityOptions" placeholder="请选择紧急程度" />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="参与人员">
                  <NSelect
                    v-model:value="formData.participants"
                    :options="assigneeOptions"
                    multiple
                    filterable
                    clearable
                    placeholder="选择参与人员（可多选）"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="任务提醒">
                  <NSelect
                    v-model:value="formData.remindType"
                    :options="remindTypeOptions"
                    placeholder="请选择任务提醒"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem>
                <NFormItem label="提醒方式">
                  <NSelect
                    v-model:value="formData.remindWay"
                    :options="remindWayOptions"
                    placeholder="请选择提醒方式"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="2">
                <NFormItem label="任务内容">
                  <NInput
                    v-model:value="formData.description"
                    type="textarea"
                    placeholder="任务要求与验收标准"
                    :rows="3"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem :span="2">
                <NFormItem label="备注">
                  <NInput v-model:value="formData.remark" type="textarea" placeholder="选填" :rows="2" />
                </NFormItem>
              </NGridItem>
            </NGrid>
          </NForm>

          <div class="mt-6 flex justify-end gap-3">
            <NButton @click="handleCloseDrawer">取消</NButton>
            <NButton type="primary" @click="handleSave">保存</NButton>
          </div>
        </div>
    </NModal>
  </div>
</template>

<style scoped>
.task-container {
  height: 100%;
  overflow: auto;
  background: var(--hover-bg-color);
}

:deep(.row-urgent) {
  background-color: var(--danger-soft) !important;
}

:deep(.row-urgent:hover) {
  background-color: #fee2e2 !important;
}
</style>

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
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NInputGroup,
  NPopover,
  NScrollbar,
  NSelect,
  NSpace,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import { getLocale } from '@/utils/format';
import { demoMode } from '../demo/mode';

defineOptions({ name: 'CrmTask' });

const message = useMessage();
const dialog = useDialog();

// 抽屉宽度
const drawerWidth = computed(() => {
  return Math.round(window.innerWidth * 0.85);
});

// ==================== 类型定义 ====================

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
}

interface TaskFormData {
  id?: string;
  taskName: string;
  customerId: string;
  customerName: string;
  relatedType: RelatedType;
  priority: TaskPriority;
  assigneeId: string;
  assigneeName: string;
  dueDate: number | null;
  description: string;
}

// ==================== 常量映射 ====================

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

// ==================== 选项数据 ====================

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

const assigneeOptions = [
  { label: '张三', value: 'user_001', key: 'user_001' },
  { label: '李四', value: 'user_002', key: 'user_002' },
  { label: '王五', value: 'user_003', key: 'user_003' },
  { label: '赵六', value: 'user_004', key: 'user_004' },
  { label: '孙七', value: 'user_005', key: 'user_005' }
];

const customerOptions = [
  { label: '北京科技有限公司', value: 'cust_001', key: 'cust_001' },
  { label: '上海信息技术有限公司', value: 'cust_002', key: 'cust_002' },
  { label: '广州贸易集团', value: 'cust_003', key: 'cust_003' },
  { label: '深圳创新科技有限公司', value: 'cust_004', key: 'cust_004' },
  { label: '成都软件开发公司', value: 'cust_005', key: 'cust_005' },
  { label: '杭州智能科技集团', value: 'cust_006', key: 'cust_006' },
  { label: '武汉通信设备有限公司', value: 'cust_007', key: 'cust_007' },
  { label: '南京工业自动化公司', value: 'cust_008', key: 'cust_008' }
];

// ==================== 模拟数据 ====================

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

// ==================== 响应式数据 ====================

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
  priority: 'medium',
  assigneeId: '',
  assigneeName: '',
  dueDate: null,
  description: ''
});

// ==================== 计算属性 ====================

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
  const customer = customerOptions.find(c => c.value === task.customerId);
  return customer?.label || task.customerName;
}

// ==================== 表格列定义 ====================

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
      const customer = customerOptions.find(c => c.value === row.customerId);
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

// ==================== 方法 ====================

function loadData() {
  loading.value = true;
  try {
    // 20261123-chenweihua：关闭演示后本页不再展示内联静态数据（任务接口尚未接入后台）
    let filtered = demoMode.value ? [...mockTasks] : [];

    if (searchKeyword.value) {
      filtered = filtered.filter(
        t =>
          t.taskName.toLowerCase().includes(searchKeyword.value.toLowerCase()) ||
          t.customerName.toLowerCase().includes(searchKeyword.value.toLowerCase())
      );
    }

    if (filterPriority.value) {
      filtered = filtered.filter(t => t.priority === filterPriority.value);
    }

    if (filterStatus.value) {
      filtered = filtered.filter(t => t.status === filterStatus.value);
    }

    if (filterAssignee.value) {
      filtered = filtered.filter(t => t.assigneeId === filterAssignee.value);
    }

    if (filterDateRange.value) {
      const [start, end] = filterDateRange.value;
      filtered = filtered.filter(t => {
        const date = new Date(t.dueDate).getTime();
        return date >= start && date <= end;
      });
    }

    taskList.value = filtered;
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
    priority: 'medium',
    assigneeId: '',
    assigneeName: '',
    dueDate: null,
    description: ''
  };
  drawerTitle.value = '新建任务';
  drawerVisible.value = true;
}

function handleEdit(row: Task) {
  formData.value = {
    id: row.id,
    taskName: row.taskName,
    customerId: row.customerId,
    customerName: row.customerName,
    relatedType: row.relatedType,
    priority: row.priority,
    assigneeId: row.assigneeId,
    assigneeName: row.assigneeName,
    dueDate: new Date(row.dueDate).getTime(),
    description: row.description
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
    onPositiveClick: () => {
      const task = taskList.value.find(t => t.id === row.id);
      if (task) {
        task.status = 'completed';
      }
      message.success('任务已标记为完成');
    }
  });
}

function handleDelete(row: Task) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除任务"${row.taskName}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      const index = taskList.value.findIndex(t => t.id === row.id);
      if (index > -1) {
        taskList.value.splice(index, 1);
      }
      message.success('删除成功');
    }
  });
}

function handleSave() {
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

  const customer = customerOptions.find(c => c.value === formData.value.customerId);
  const assignee = assigneeOptions.find(a => a.value === formData.value.assigneeId);

  if (formData.value.id) {
    const task = taskList.value.find(t => t.id === formData.value.id);
    if (task) {
      task.taskName = formData.value.taskName;
      task.customerId = formData.value.customerId;
      task.customerName = customer?.label || '';
      task.relatedType = formData.value.relatedType;
      task.priority = formData.value.priority;
      task.assigneeId = formData.value.assigneeId;
      task.assigneeName = assignee?.label || '';
      task.dueDate = formData.value.dueDate ? new Date(formData.value.dueDate).toISOString().split('T')[0] : '';
      task.description = formData.value.description;
    }
    message.success('修改成功');
  } else {
    const newTask: Task = {
      id: `task_${Date.now()}`,
      taskName: formData.value.taskName,
      customerId: formData.value.customerId,
      customerName: customer?.label || '',
      assigneeId: formData.value.assigneeId,
      assigneeName: assignee?.label || '',
      dueDate: formData.value.dueDate ? new Date(formData.value.dueDate).toISOString().split('T')[0] : '',
      priority: formData.value.priority,
      status: 'todo',
      description: formData.value.description,
      createTime: new Date().toLocaleString(getLocale()).replace(/\//g, '-'),
      relatedType: formData.value.relatedType,
      relatedId: `rel_${Date.now()}`
    };
    taskList.value.unshift(newTask);
    message.success('新建成功');
  }

  drawerVisible.value = false;
  loadData();
}

function handleCloseDrawer() {
  drawerVisible.value = false;
}

onMounted(() => {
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
    <NDrawer v-model:show="drawerVisible" :width="drawerWidth" placement="right">
      <NDrawerContent :title="drawerTitle" closable @close="handleCloseDrawer">
        <div class="p-4">
          <NForm :model="formData" label-placement="top">
            <NFormItem label="任务名称" required>
              <NInput v-model:value="formData.taskName" placeholder="请输入任务名称" />
            </NFormItem>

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

            <NFormItem label="关联类型">
              <NSelect
                v-model:value="formData.relatedType"
                :options="relatedTypeOptions"
                placeholder="请选择关联类型"
              />
            </NFormItem>

            <NFormItem label="优先级">
              <NSelect v-model:value="formData.priority" :options="priorityOptions" placeholder="请选择优先级" />
            </NFormItem>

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

            <NFormItem label="截止日期">
              <NDatePicker v-model:value="formData.dueDate" type="date" style="width: 100%" clearable />
            </NFormItem>

            <NFormItem label="任务描述">
              <NInput v-model:value="formData.description" type="textarea" placeholder="请输入任务描述..." :rows="4" />
            </NFormItem>
          </NForm>

          <div class="mt-6 flex justify-end gap-3">
            <NButton @click="handleCloseDrawer">取消</NButton>
            <NButton type="primary" @click="handleSave">保存</NButton>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>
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

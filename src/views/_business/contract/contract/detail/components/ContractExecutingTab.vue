<script setup lang="ts">
/**
 * 合同签订执行中管理Tab组件
 *
 * 功能说明：
 * 1. 执行进度 - 甘特图、时间轴展示
 * 2. 里程碑管理 - 关键节点设置和跟踪
 * 3. 变更管理 - 执行中变更申请和审批
 * 4. 暂停/恢复 - 合同执行暂停和恢复
 * 5. 执行问题 - 问题登记、跟踪处理
 * 6. 成果物提交 - 阶段性成果物管理
 * 7. 验收节点 - 关键验收点设置和跟踪
 */
import { computed, h, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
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
  NModal,
  NPopconfirm,
  NProgress,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  NText,
  NTimeline,
  NTimelineItem,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormItemRule, SelectOption } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import {
  AddOutline,
  AlertCircleOutline,
  CheckmarkCircleOutline,
  CloudUploadOutline,
  PauseOutline,
  PlayOutline,
  TimeOutline
} from '@vicons/ionicons5';
import { getAuthorization } from '@/service/request/shared';
import { getLocale } from '@/utils/format';

// ==================== 类型定义 ====================

/** 执行状态 */
type ExecutionStatus = 'not_started' | 'executing' | 'paused' | 'completed';

/** 里程碑状态 */
type MilestoneStatus = 'pending' | 'in_progress' | 'completed' | 'overdue';

/** 问题优先级 */
type IssuePriority = 'low' | 'medium' | 'high';

/** 问题状态 */
type IssueStatus = 'open' | 'handling' | 'resolved';

/** 成果物状态 */
type DeliverableStatus = 'pending' | 'submitted' | 'approved' | 'rejected';

/** 执行进度 */
interface ExecutionProgress {
  totalMilestones: number;
  completedMilestones: number;
  overallProgress: number;
  status: ExecutionStatus;
  startDate?: string;
  endDate?: string;
  actualStartDate?: string;
  actualEndDate?: string;
}

/** 里程碑 */
interface Milestone {
  id: string;
  name: string;
  planStartDate: string;
  planEndDate: string;
  actualStartDate?: string;
  actualEndDate?: string;
  status: MilestoneStatus;
  progress: number;
  description?: string;
  deliverables?: string[];
}

/** 执行问题 */
interface ExecutionIssue {
  id: string;
  title: string;
  description: string;
  priority: IssuePriority;
  status: IssueStatus;
  assignee?: string;
  assigneeName?: string;
  createTime: string;
  resolveTime?: string;
  relatedMilestoneId?: string;
}

/** 成果物 */
interface Deliverable {
  id: string;
  name: string;
  description?: string;
  milestoneId?: string;
  milestoneName?: string;
  status: DeliverableStatus;
  submitTime?: string;
  approveTime?: string;
  submitter?: string;
  submitterName?: string;
  approver?: string;
  approverName?: string;
  attachments?: Array<{ name: string; url: string; size: number }>;
}

/** 验收节点 */
interface AcceptanceNode {
  id: string;
  name: string;
  type: 'interim' | 'final';
  planDate: string;
  actualDate?: string;
  status: MilestoneStatus;
  remark?: string;
}

/** 变更记录 */
interface ExecutionChange {
  id: string;
  changeNo: string;
  title: string;
  changeType: string;
  status: 'pending' | 'approved' | 'rejected';
  applyTime: string;
  amountChange?: number;
}

/** 里程碑表单 */
interface MilestoneFormData {
  name: string;
  planStartDate: number | null;
  planEndDate: number | null;
  description: string;
}

/** 问题表单 */
interface IssueFormData {
  title: string;
  description: string;
  priority: IssuePriority | null;
  assigneeId?: number;
}

/** 成果物表单 */
interface DeliverableFormData {
  name: string;
  description: string;
  milestoneId: string | null;
  attachmentIds: string[];
}

const props = withDefaults(defineProps<Props>(), {
  // 20261105-chenweihua 补 executionProgress 默认值：父层从未传这个对象，而 computed 里
  // EXECUTION_STATUS_MAP[props.executionProgress.status]、模板里 executionProgress.completedMilestones
  // 都是直接取属性， undefined 会在 render 阶段抛 TypeError。显式标注返回类型是为了让
  // status 的字面量不被 TS 拓宽成 string（否则与 ExecutionStatus 联合类型不兼容）。
  executionProgress: (): ExecutionProgress => ({
    totalMilestones: 0,
    completedMilestones: 0,
    overallProgress: 0,
    status: 'not_started'
  }),
  milestones: () => [],
  issues: () => [],
  deliverables: () => [],
  acceptanceNodes: () => [],
  changes: () => [],
  editable: false,
  loading: false
});

const emit = defineEmits<{
  (e: 'pause'): void;
  (e: 'resume'): void;
  (e: 'addMilestone', data: MilestoneFormData): void;
  (e: 'editMilestone', data: MilestoneFormData & { id: string }): void;
  (e: 'deleteMilestone', id: string): void;
  (e: 'updateMilestoneProgress', id: string, progress: number): void;
  (e: 'addIssue', data: IssueFormData): void;
  (e: 'resolveIssue', id: string): void;
  (e: 'submitDeliverable', data: DeliverableFormData): void;
  (e: 'approveDeliverable', id: string): void;
  (e: 'rejectDeliverable', id: string): void;
  (e: 'viewMilestone', item: Milestone): void;
  (e: 'viewIssue', item: ExecutionIssue): void;
  (e: 'viewDeliverable', item: Deliverable): void;
}>();

// ==================== 常量定义 ====================

/** 执行状态映射 */
const EXECUTION_STATUS_MAP: Record<
  ExecutionStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error'; color: string }
> = {
  not_started: { label: 'Not Started', type: 'default', color: '#909399' },
  executing: { label: 'Executing', type: 'info', color: '#0088fe' },
  paused: { label: 'Paused', type: 'warning', color: '#e6a23c' },
  completed: { label: 'Completed', type: 'success', color: '#67c23a' }
};

/** 里程碑状态映射 */
const MILESTONE_STATUS_MAP: Record<
  MilestoneStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  pending: { label: 'Pending', type: 'default' },
  in_progress: { label: 'In Progress', type: 'info' },
  completed: { label: 'Completed', type: 'success' },
  overdue: { label: 'Overdue', type: 'error' }
};

/** 问题优先级映射 */
const ISSUE_PRIORITY_MAP: Record<IssuePriority, { label: string; type: 'info' | 'warning' | 'error' }> = {
  low: { label: 'Low', type: 'info' },
  medium: { label: 'Medium', type: 'warning' },
  high: { label: 'High', type: 'error' }
};

/** 问题状态映射 */
const ISSUE_STATUS_MAP: Record<IssueStatus, { label: string; type: 'default' | 'info' | 'success' | 'warning' }> = {
  open: { label: 'Open', type: 'default' },
  handling: { label: 'Handling', type: 'warning' },
  resolved: { label: 'Resolved', type: 'success' }
};

/** 成果物状态映射 */
const DELIVERABLE_STATUS_MAP: Record<
  DeliverableStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  pending: { label: 'Pending', type: 'default' },
  submitted: { label: 'Submitted', type: 'info' },
  approved: { label: 'Approved', type: 'success' },
  rejected: { label: 'Rejected', type: 'error' }
};

// ==================== Props & Emits ====================

// 20261105-chenweihua 以下六个 prop 由「必填」改为「可选」，消除控制台
// [Vue warn]: Missing required prop 存量告警（联调实测：合同详情 26 个 Tab 遍历共 28 条）。
// 根因：detail/index.vue 用通用 <component :is> 渲染所有 Tab，只透传 contractId，这些字段父层永远不传。
// Vue 报警的判据是 required && isAbsent —— 只看「属性有没有被传入」，不看值
// （取证 node_modules/@vue/runtime-core/dist/runtime-core.cjs.js:5247），
// 所以 withDefaults 里的默认值压不掉这条告警，只能把声明改成可选。
// 列表类默认值原本就有 => 取值与改前一致；executionProgress 是本次新增默认对象（详见上方注释）。
interface Props {
  /** 合同ID */
  contractId: string;
  /** 执行进度数据（父层未传，默认「未开始、进度 0」） */
  executionProgress?: ExecutionProgress;
  /** 里程碑列表（父层未传，默认空列表） */
  milestones?: Milestone[];
  /** 执行问题列表（父层未传，默认空列表） */
  issues?: ExecutionIssue[];
  /** 成果物列表（父层未传，默认空列表） */
  deliverables?: Deliverable[];
  /** 验收节点列表（父层未传，默认空列表） */
  acceptanceNodes?: AcceptanceNode[];
  /** 变更记录列表（父层未传，默认空列表） */
  changes?: ExecutionChange[];
  /** 是否可编辑 */
  editable?: boolean;
  /** 加载状态 */
  loading?: boolean;
}

// ==================== 响应式数据 ====================

const message = useMessage();
const dialog = useDialog();

/** 当前激活的Tab */
const activeTab = ref('progress');

/** 里程碑抽屉 */
const milestoneDrawerVisible = ref(false);
const milestoneFormRef = ref();
const milestoneFormData = ref<MilestoneFormData>({
  name: '',
  planStartDate: null,
  planEndDate: null,
  description: ''
});
const editingMilestone = ref<Milestone | null>(null);

/** 问题抽屉 */
const issueDrawerVisible = ref(false);
const issueFormRef = ref();
const issueFormData = ref<IssueFormData>({
  title: '',
  description: '',
  priority: null
});

/** 成果物抽屉 */
const deliverableDrawerVisible = ref(false);
const deliverableFormRef = ref();
const deliverableFormData = ref<DeliverableFormData>({
  name: '',
  description: '',
  milestoneId: null,
  attachmentIds: []
});

/** 问题详情Modal */
const issueDetailVisible = ref(false);
const currentIssue = ref<ExecutionIssue | null>(null);

/** 成果物详情Modal */
const deliverableDetailVisible = ref(false);
const currentDeliverable = ref<Deliverable | null>(null);

/** 里程碑表单验证规则 */
const milestoneFormRules: Record<string, FormItemRule[]> = {
  name: [{ required: true, message: 'Please enter milestone name', trigger: 'blur' }],
  planStartDate: [{ required: true, type: 'number', message: 'Please select plan start date', trigger: 'change' }],
  planEndDate: [{ required: true, type: 'number', message: 'Please select plan end date', trigger: 'change' }]
};

/** 问题表单验证规则 */
const issueFormRules: Record<string, FormItemRule[]> = {
  title: [{ required: true, message: 'Please enter issue title', trigger: 'blur' }],
  description: [{ required: true, message: 'Please enter issue description', trigger: 'blur' }],
  priority: [{ required: true, type: 'number', message: 'Please select priority', trigger: 'change' }]
};

/** 成果物表单验证规则 */
const deliverableFormRules: Record<string, FormItemRule[]> = {
  name: [{ required: true, message: 'Please enter deliverable name', trigger: 'blur' }],
  milestoneId: [{ required: true, type: 'number', message: 'Please select related milestone', trigger: 'change' }]
};

/** 优先级选项 */
const priorityOptions: SelectOption[] = [
  { label: 'Low', value: 'low' },
  { label: 'Medium', value: 'medium' },
  { label: 'High', value: 'high' }
];

// ==================== 计算属性 ====================

/** 执行状态信息 */
const statusInfo = computed(() => {
  return EXECUTION_STATUS_MAP[props.executionProgress.status] || EXECUTION_STATUS_MAP.not_started;
});

/** 进度百分比 */
const progressPercent = computed(() => {
  return props.executionProgress.overallProgress || 0;
});

// 计算属性 - 替换模板中的filter方法调用
const openIssueCount = computed(() => props.issues.filter(i => i.status === 'open').length);

/** 里程碑表格列 */
const milestoneColumns: DataTableColumns<Milestone> = [
  {
    title: 'Milestone Name',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Plan Period',
    key: 'planPeriod',
    width: 200,
    render(row) {
      return `${row.planStartDate.substring(0, 10)} ~ ${row.planEndDate.substring(0, 10)}`;
    }
  },
  {
    title: 'Actual Period',
    key: 'actualPeriod',
    width: 200,
    render(row) {
      if (row.actualStartDate && row.actualEndDate) {
        return `${row.actualStartDate.substring(0, 10)} ~ ${row.actualEndDate.substring(0, 10)}`;
      }
      return '-';
    }
  },
  {
    title: 'Status',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const info = MILESTONE_STATUS_MAP[row.status];
      return h(NTag, { type: info.type, size: 'small', round: true }, { default: () => info.label });
    }
  },
  {
    title: 'Progress',
    key: 'progress',
    width: 150,
    render(row) {
      return h(NProgress, {
        type: 'line',
        percentage: row.progress,
        height: 16,
        showIndicator: true,
        status: row.status === 'completed' ? 'success' : undefined
      });
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      const actions: Array<ReturnType<typeof h>> = [];

      if (props.editable) {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'primary',
              text: true,
              onClick: () => openMilestoneDrawer(row)
            },
            { default: () => 'Edit' }
          )
        );

        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'info',
              text: true,
              onClick: () => handleUpdateProgress(row)
            },
            { default: () => 'Progress' }
          )
        );

        if (row.status !== 'completed') {
          actions.push(
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDeleteMilestone(row.id)
              },
              {
                trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => 'Delete' }),
                default: () => 'Confirm delete this milestone?'
              }
            )
          );
        }
      }

      actions.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'default',
            text: true,
            onClick: () => emit('viewMilestone', row)
          },
          { default: () => 'View' }
        )
      );

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
];

/** 问题表格列 */
const issueColumns: DataTableColumns<ExecutionIssue> = [
  {
    title: 'Title',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Priority',
    key: 'priority',
    width: 100,
    align: 'center',
    render(row) {
      const info = ISSUE_PRIORITY_MAP[row.priority];
      return h(NTag, { type: info.type, size: 'small' }, { default: () => info.label });
    }
  },
  {
    title: 'Status',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const info = ISSUE_STATUS_MAP[row.status];
      return h(NTag, { type: info.type, size: 'small', round: true }, { default: () => info.label });
    }
  },
  {
    title: 'Assignee',
    key: 'assigneeName',
    width: 120,
    ellipsis: { tooltip: true },
    render(row) {
      return row.assigneeName || '-';
    }
  },
  {
    title: 'Create Time',
    key: 'createTime',
    width: 160,
    render(row) {
      return row.createTime ? row.createTime.substring(0, 19).replace('T', ' ') : '-';
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render(row) {
      const actions: Array<ReturnType<typeof h>> = [];

      actions.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            text: true,
            onClick: () => openIssueDetail(row)
          },
          { default: () => 'View' }
        )
      );

      if (props.editable && row.status !== 'resolved') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              text: true,
              onClick: () => handleResolveIssue(row.id)
            },
            { default: () => 'Resolve' }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
];

/** 成果物表格列 */
const deliverableColumns: DataTableColumns<Deliverable> = [
  {
    title: 'Name',
    key: 'name',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Milestone',
    key: 'milestoneName',
    width: 150,
    ellipsis: { tooltip: true },
    render(row) {
      return row.milestoneName || '-';
    }
  },
  {
    title: 'Status',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const info = DELIVERABLE_STATUS_MAP[row.status];
      return h(NTag, { type: info.type, size: 'small', round: true }, { default: () => info.label });
    }
  },
  {
    title: 'Submitter',
    key: 'submitterName',
    width: 120,
    ellipsis: { tooltip: true },
    render(row) {
      return row.submitterName || '-';
    }
  },
  {
    title: 'Submit Time',
    key: 'submitTime',
    width: 160,
    render(row) {
      return row.submitTime ? row.submitTime.substring(0, 19).replace('T', ' ') : '-';
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render(row) {
      const actions: Array<ReturnType<typeof h>> = [];

      actions.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            text: true,
            onClick: () => openDeliverableDetail(row)
          },
          { default: () => 'View' }
        )
      );

      if (props.editable && row.status === 'submitted') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              text: true,
              onClick: () => handleApproveDeliverable(row.id)
            },
            { default: () => 'Approve' }
          )
        );

        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'error',
              text: true,
              onClick: () => handleRejectDeliverable(row.id)
            },
            { default: () => 'Reject' }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
];

/** 变更记录表格列 */
const changeColumns: DataTableColumns<ExecutionChange> = [
  {
    title: 'Change No.',
    key: 'changeNo',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Title',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Change Type',
    key: 'changeType',
    width: 120,
    render(row) {
      return row.changeType || '-';
    }
  },
  {
    title: 'Status',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const type = row.status === 'approved' ? 'success' : row.status === 'rejected' ? 'error' : 'warning';
      return h(NTag, { type, size: 'small', round: true }, { default: () => row.status });
    }
  },
  {
    title: 'Apply Time',
    key: 'applyTime',
    width: 160,
    render(row) {
      return row.applyTime ? row.applyTime.substring(0, 19).replace('T', ' ') : '-';
    }
  },
  {
    title: 'Amount Change',
    key: 'amountChange',
    width: 130,
    align: 'right',
    render(row) {
      if (row.amountChange !== undefined && row.amountChange !== null) {
        const prefix = row.amountChange >= 0 ? '+' : '';
        return h(
          'span',
          { style: { color: row.amountChange >= 0 ? '#67c23a' : '#f56c6c' } },
          `${prefix}¥${row.amountChange.toLocaleString(getLocale())}`
        );
      }
      return '-';
    }
  }
];

/** 验收节点表格列 */
const acceptanceColumns: DataTableColumns<AcceptanceNode> = [
  {
    title: 'Name',
    key: 'name',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Type',
    key: 'type',
    width: 100,
    align: 'center',
    render(row) {
      return h(
        NTag,
        { type: row.type === 'final' ? 'warning' : 'info', size: 'small' },
        { default: () => (row.type === 'final' ? 'Final' : 'Interim') }
      );
    }
  },
  {
    title: 'Plan Date',
    key: 'planDate',
    width: 120,
    render(row) {
      return row.planDate ? row.planDate.substring(0, 10) : '-';
    }
  },
  {
    title: 'Actual Date',
    key: 'actualDate',
    width: 120,
    render(row) {
      return row.actualDate ? row.actualDate.substring(0, 10) : '-';
    }
  },
  {
    title: 'Status',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const info = MILESTONE_STATUS_MAP[row.status];
      return h(NTag, { type: info.type, size: 'small', round: true }, { default: () => info.label });
    }
  }
];

// ==================== 方法 ====================

/** 暂停执行 */
function handlePause() {
  dialog.warning({
    title: 'Pause Execution',
    content: 'Are you sure to pause the contract execution?',
    positiveText: 'Confirm',
    negativeText: 'Cancel',
    onPositiveClick: () => {
      emit('pause');
      message.success('Execution paused');
    }
  });
}

/** 恢复执行 */
function handleResume() {
  dialog.info({
    title: 'Resume Execution',
    content: 'Are you sure to resume the contract execution?',
    positiveText: 'Confirm',
    negativeText: 'Cancel',
    onPositiveClick: () => {
      emit('resume');
      message.success('Execution resumed');
    }
  });
}

/** 打开里程碑抽屉 */
function openMilestoneDrawer(item?: Milestone) {
  if (item) {
    editingMilestone.value = item;
    milestoneFormData.value = {
      name: item.name,
      planStartDate: item.planStartDate ? new Date(item.planStartDate).getTime() : null,
      planEndDate: item.planEndDate ? new Date(item.planEndDate).getTime() : null,
      description: item.description || ''
    };
  } else {
    editingMilestone.value = null;
    milestoneFormData.value = {
      name: '',
      planStartDate: null,
      planEndDate: null,
      description: ''
    };
  }
  milestoneDrawerVisible.value = true;
}

/** 提交里程碑 */
function handleSubmitMilestone() {
  milestoneFormRef.value?.validate((errors: unknown) => {
    if (errors) return;

    if (editingMilestone.value) {
      emit('editMilestone', { id: editingMilestone.value.id, ...milestoneFormData.value });
      message.success('Milestone updated');
    } else {
      emit('addMilestone', milestoneFormData.value);
      message.success('Milestone added');
    }
    milestoneDrawerVisible.value = false;
  });
}

/** 删除里程碑 */
function handleDeleteMilestone(id: string) {
  emit('deleteMilestone', id);
  message.success('Milestone deleted');
}

/** 更新里程碑进度 */
function handleUpdateProgress(item: Milestone) {
  dialog.create({
    title: 'Update Progress',
    content: () =>
      h('div', [
        h('p', `Milestone: ${item.name}`),
        h('p', { style: { marginTop: '12px' } }, 'Current Progress: '),
        h(NProgress, {
          type: 'line',
          percentage: item.progress,
          height: 20,
          style: { marginTop: '8px' }
        })
      ]),
    positiveText: 'Mark Complete',
    negativeText: 'Cancel',
    onPositiveClick: () => {
      emit('updateMilestoneProgress', item.id, 100);
      message.success('Milestone marked as completed');
    }
  });
}

/** 打开问题抽屉 */
function openIssueDrawer() {
  issueFormData.value = {
    title: '',
    description: '',
    priority: null
  };
  issueDrawerVisible.value = true;
}

/** 提交问题 */
function handleSubmitIssue() {
  issueFormRef.value?.validate((errors: unknown) => {
    if (errors) return;

    emit('addIssue', issueFormData.value);
    message.success('Issue added');
    issueDrawerVisible.value = false;
  });
}

/** 打开问题详情 */
function openIssueDetail(item: ExecutionIssue) {
  currentIssue.value = item;
  issueDetailVisible.value = true;
}

/** 解决问题 */
function handleResolveIssue(id: string) {
  dialog.success({
    title: 'Resolve Issue',
    content: 'Mark this issue as resolved?',
    positiveText: 'Confirm',
    negativeText: 'Cancel',
    onPositiveClick: () => {
      emit('resolveIssue', id);
      message.success('Issue resolved');
    }
  });
}

/** 打开成果物抽屉 */
function openDeliverableDrawer() {
  deliverableFormData.value = {
    name: '',
    description: '',
    milestoneId: null,
    attachmentIds: []
  };
  deliverableDrawerVisible.value = true;
}

/** 提交成果物 */
function handleSubmitDeliverable() {
  deliverableFormRef.value?.validate((errors: unknown) => {
    if (errors) return;

    emit('submitDeliverable', deliverableFormData.value);
    message.success('Deliverable submitted');
    deliverableDrawerVisible.value = false;
  });
}

/** 打开成果物详情 */
function openDeliverableDetail(item: Deliverable) {
  currentDeliverable.value = item;
  deliverableDetailVisible.value = true;
}

/** 审批成果物 */
function handleApproveDeliverable(id: string) {
  dialog.success({
    title: 'Approve Deliverable',
    content: 'Approve this deliverable?',
    positiveText: 'Confirm',
    negativeText: 'Cancel',
    onPositiveClick: () => {
      emit('approveDeliverable', id);
      message.success('Deliverable approved');
    }
  });
}

/** 驳回成果物 */
function handleRejectDeliverable(id: string) {
  dialog.warning({
    title: 'Reject Deliverable',
    content: 'Reject this deliverable?',
    positiveText: 'Confirm',
    negativeText: 'Cancel',
    onPositiveClick: () => {
      emit('rejectDeliverable', id);
      message.warning('Deliverable rejected');
    }
  });
}

/** 上传文件变化 */
function handleUploadChange(options: { file: unknown; fileList: unknown[] }) {
  deliverableFormData.value.attachmentIds = options.fileList.map((f: unknown) => (f as { id: string }).id);
}

/** 格式化日期 */
function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return '-';
  return dateStr.substring(0, 10);
}
</script>

<template>
  <div class="contract-executing-tab">
    <!-- Execution Status Header -->
    <NCard :bordered="false" class="status-card">
      <div class="status-header">
        <div class="status-info">
          <div class="status-label">Execution Status</div>
          <NTag :type="statusInfo.type" size="large" round>
            <template #icon>
              <NIcon
                :component="
                  executionProgress.status === 'executing'
                    ? PlayOutline
                    : executionProgress.status === 'paused'
                      ? PauseOutline
                      : executionProgress.status === 'completed'
                        ? CheckmarkCircleOutline
                        : TimeOutline
                "
                aria-hidden="true"
              />
            </template>
            {{ statusInfo.label }}
          </NTag>
        </div>

        <div class="status-stats">
          <div class="stat-item">
            <span class="stat-label">Milestones</span>
            <span class="stat-value">
              {{ executionProgress.completedMilestones }}/{{ executionProgress.totalMilestones }}
            </span>
          </div>
          <div class="stat-item">
            <span class="stat-label">Period</span>
            <span class="stat-value">
              {{ executionProgress.startDate ? formatDate(executionProgress.startDate) : '-' }}
              ~
              {{ executionProgress.endDate ? formatDate(executionProgress.endDate) : '-' }}
            </span>
          </div>
        </div>

        <div class="status-progress">
          <div class="progress-label">
            <span>Overall Progress</span>
            <span class="progress-value">{{ progressPercent }}%</span>
          </div>
          <NProgress
            type="line"
            :percentage="progressPercent"
            :height="20"
            :border-radius="10"
            :fill-border-radius="10"
            :color="statusInfo.color"
            rail-color="#f0f0f0"
            :show-indicator="false"
          />
        </div>

        <div class="status-actions">
          <NButton v-if="executionProgress.status === 'executing'" type="warning" @click="handlePause">
            <template #icon>
              <NIcon :component="PauseOutline" aria-hidden="true" />
            </template>
            Pause
          </NButton>
          <NButton v-if="executionProgress.status === 'paused'" type="info" @click="handleResume">
            <template #icon>
              <NIcon :component="PlayOutline" aria-hidden="true" />
            </template>
            Resume
          </NButton>
        </div>
      </div>
    </NCard>

    <!-- Tabs -->
    <NCard :bordered="false" class="tabs-card">
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- Progress Tab -->
        <NTabPane name="progress" tab="Progress">
          <div class="tab-content">
            <!-- Timeline -->
            <NCard title="Execution Timeline" :bordered="false" size="small">
              <NTimeline v-if="milestones.length > 0">
                <NTimelineItem
                  v-for="item in milestones"
                  :key="item.id"
                  :type="item.status === 'completed' ? 'success' : item.status === 'overdue' ? 'error' : 'info'"
                  :title="item.name"
                  :content="`${item.planStartDate.substring(0, 10)} ~ ${item.planEndDate.substring(0, 10)}`"
                  :time="item.actualEndDate || item.planEndDate"
                >
                  <template #icon>
                    <NIcon
                      :component="
                        item.status === 'completed'
                          ? CheckmarkCircleOutline
                          : item.status === 'overdue'
                            ? AlertCircleOutline
                            : TimeOutline
                      "
                      aria-hidden="true"
                    />
                  </template>
                  <div class="timeline-progress">
                    <NProgress type="line" :percentage="item.progress" :height="8" :show-indicator="false" />
                    <span class="progress-text">{{ item.progress }}%</span>
                  </div>
                </NTimelineItem>
              </NTimeline>
              <NEmpty v-else description="No milestones" />
            </NCard>

            <!-- Gantt Chart Placeholder -->
            <NCard title="Gantt Chart" :bordered="false" size="small" class="gantt-card">
              <div class="gantt-placeholder">
                <NIcon :component="TimeOutline" :size="48" aria-hidden="true" />
                <NText depth="3">Gantt chart visualization</NText>
                <NText depth="3" style="font-size: 12px">{{ milestones.length }} milestones</NText>
              </div>
            </NCard>
          </div>
        </NTabPane>

        <!-- Milestones Tab -->
        <NTabPane name="milestones" tab="Milestones">
          <div class="tab-content">
            <div class="action-bar">
              <NText depth="3">Total {{ milestones.length }} milestones</NText>
              <NButton v-if="editable" type="primary" size="small" @click="openMilestoneDrawer()">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                Add Milestone
              </NButton>
            </div>

            <NDataTable
              :columns="milestoneColumns"
              :data="milestones"
              :pagination="false"
              :row-key="(row: Milestone) => row.id"
              size="small"
              striped
            />
          </div>
        </NTabPane>

        <!-- Changes Tab -->
        <NTabPane name="changes" tab="Changes">
          <div class="tab-content">
            <NAlert v-if="changes.length > 0" type="info" :bordered="false" style="margin-bottom: 16px">
              {{ changes.length }} change records during execution
            </NAlert>

            <NDataTable
              :columns="changeColumns"
              :data="changes"
              :pagination="false"
              :row-key="(row: ExecutionChange) => row.id"
              size="small"
              striped
            />

            <NEmpty v-if="changes.length === 0" description="No change records during execution" />
          </div>
        </NTabPane>

        <!-- Issues Tab -->
        <NTabPane name="issues" tab="Issues">
          <div class="tab-content">
            <div class="action-bar">
              <NText depth="3">
                Total {{ issues.length }} issues
                <NTag v-if="openIssueCount > 0" type="error" size="small" round style="margin-left: 8px">
                  {{ openIssueCount }} Open
                </NTag>
              </NText>
              <NButton v-if="editable" type="primary" size="small" @click="openIssueDrawer()">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                Report Issue
              </NButton>
            </div>

            <NDataTable
              :columns="issueColumns"
              :data="issues"
              :pagination="false"
              :row-key="(row: ExecutionIssue) => row.id"
              size="small"
              striped
            />
          </div>
        </NTabPane>

        <!-- Deliverables Tab -->
        <NTabPane name="deliverables" tab="Deliverables">
          <div class="tab-content">
            <div class="action-bar">
              <NText depth="3">Total {{ deliverables.length }} deliverables</NText>
              <NButton v-if="editable" type="primary" size="small" @click="openDeliverableDrawer()">
                <template #icon>
                  <NIcon :component="CloudUploadOutline" aria-hidden="true" />
                </template>
                Submit Deliverable
              </NButton>
            </div>

            <NDataTable
              :columns="deliverableColumns"
              :data="deliverables"
              :pagination="false"
              :row-key="(row: Deliverable) => row.id"
              size="small"
              striped
            />
          </div>
        </NTabPane>

        <!-- Acceptance Tab -->
        <NTabPane name="acceptance" tab="Acceptance">
          <div class="tab-content">
            <NDataTable
              :columns="acceptanceColumns"
              :data="acceptanceNodes"
              :pagination="false"
              :row-key="(row: AcceptanceNode) => row.id"
              size="small"
              striped
            />

            <NEmpty v-if="acceptanceNodes.length === 0" description="No acceptance nodes" />
          </div>
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- Milestone Drawer -->
    <NDrawer v-model:show="milestoneDrawerVisible" :width="480" placement="right">
      <NDrawerContent :title="editingMilestone ? 'Edit Milestone' : 'Add Milestone'" closable>
        <NForm
          ref="milestoneFormRef"
          :model="milestoneFormData"
          :rules="milestoneFormRules"
          label-placement="left"
          label-width="120"
        >
          <NFormItem label="Milestone Name" path="name">
            <NInput v-model:value="milestoneFormData.name" placeholder="Enter milestone name" />
          </NFormItem>

          <NFormItem label="Plan Start Date" path="planStartDate">
            <NDatePicker
              v-model:value="milestoneFormData.planStartDate"
              type="date"
              placeholder="Select start date"
              style="width: 100%"
              clearable
            />
          </NFormItem>

          <NFormItem label="Plan End Date" path="planEndDate">
            <NDatePicker
              v-model:value="milestoneFormData.planEndDate"
              type="date"
              placeholder="Select end date"
              style="width: 100%"
              clearable
            />
          </NFormItem>

          <NFormItem label="Description">
            <NInput
              v-model:value="milestoneFormData.description"
              type="textarea"
              placeholder="Enter description"
              :rows="4"
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="milestoneDrawerVisible = false">Cancel</NButton>
            <NButton type="primary" @click="handleSubmitMilestone">Submit</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Issue Drawer -->
    <NDrawer v-model:show="issueDrawerVisible" :width="480" placement="right">
      <NDrawerContent title="Report Issue" closable>
        <NForm
          ref="issueFormRef"
          :model="issueFormData"
          :rules="issueFormRules"
          label-placement="left"
          label-width="100"
        >
          <NFormItem label="Title" path="title">
            <NInput v-model:value="issueFormData.title" placeholder="Enter issue title" />
          </NFormItem>

          <NFormItem label="Priority" path="priority">
            <NSelect
              v-model:value="issueFormData.priority"
              :options="priorityOptions"
              placeholder="Select priority"
              style="width: 100%"
            />
          </NFormItem>

          <NFormItem label="Description" path="description">
            <NInput
              v-model:value="issueFormData.description"
              type="textarea"
              placeholder="Describe the issue in detail"
              :rows="5"
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="issueDrawerVisible = false">Cancel</NButton>
            <NButton type="primary" @click="handleSubmitIssue">Submit</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Issue Detail Modal -->
    <NModal v-model:show="issueDetailVisible" preset="card" title="Issue Details" :style="{ width: '560px' }">
      <NDescriptions v-if="currentIssue" label-placement="left" bordered size="small">
        <NDescriptionsItem label="Title">{{ currentIssue.title }}</NDescriptionsItem>
        <NDescriptionsItem label="Priority">
          <NTag :type="ISSUE_PRIORITY_MAP[currentIssue.priority].type" size="small">
            {{ ISSUE_PRIORITY_MAP[currentIssue.priority].label }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="Status">
          <NTag :type="ISSUE_STATUS_MAP[currentIssue.status].type" size="small" round>
            {{ ISSUE_STATUS_MAP[currentIssue.status].label }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="Assignee">{{ currentIssue.assigneeName || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="Create Time">
          {{ currentIssue.createTime?.substring(0, 19).replace('T', ' ') || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="Resolve Time">
          {{ currentIssue.resolveTime?.substring(0, 19).replace('T', ' ') || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="Description" :span="2">{{ currentIssue.description }}</NDescriptionsItem>
      </NDescriptions>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="issueDetailVisible = false">Close</NButton>
          <NButton
            v-if="editable && currentIssue?.status !== 'resolved'"
            type="success"
            @click="
              handleResolveIssue(currentIssue!.id);
              issueDetailVisible = false;
            "
          >
            Mark Resolved
          </NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- Deliverable Drawer -->
    <NDrawer v-model:show="deliverableDrawerVisible" :width="480" placement="right">
      <NDrawerContent title="Submit Deliverable" closable>
        <NForm
          ref="deliverableFormRef"
          :model="deliverableFormData"
          :rules="deliverableFormRules"
          label-placement="left"
          label-width="120"
        >
          <NFormItem label="Name" path="name">
            <NInput v-model:value="deliverableFormData.name" placeholder="Enter deliverable name" />
          </NFormItem>

          <NFormItem label="Related Milestone" path="milestoneId">
            <NSelect
              v-model:value="deliverableFormData.milestoneId"
              :options="milestones.map(m => ({ label: m.name, value: m.id }))"
              placeholder="Select milestone"
              style="width: 100%"
              clearable
            />
          </NFormItem>

          <NFormItem label="Description">
            <NInput
              v-model:value="deliverableFormData.description"
              type="textarea"
              placeholder="Describe the deliverable"
              :rows="4"
            />
          </NFormItem>

          <NFormItem label="Attachments">
            <NUpload
              action="/api/upload"
              :headers="{ Authorization: getAuthorization() || '' }"
              @change="handleUploadChange"
            >
              <NButton>
                <template #icon>
                  <NIcon :component="CloudUploadOutline" aria-hidden="true" />
                </template>
                Upload Files
              </NButton>
            </NUpload>
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="deliverableDrawerVisible = false">Cancel</NButton>
            <NButton type="primary" @click="handleSubmitDeliverable">Submit</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Deliverable Detail Modal -->
    <NModal
      v-model:show="deliverableDetailVisible"
      preset="card"
      title="Deliverable Details"
      :style="{ width: '560px' }"
    >
      <NDescriptions v-if="currentDeliverable" label-placement="left" bordered size="small">
        <NDescriptionsItem label="Name">{{ currentDeliverable.name }}</NDescriptionsItem>
        <NDescriptionsItem label="Milestone">{{ currentDeliverable.milestoneName || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="Status">
          <NTag :type="DELIVERABLE_STATUS_MAP[currentDeliverable.status].type" size="small" round>
            {{ DELIVERABLE_STATUS_MAP[currentDeliverable.status].label }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="Submitter">{{ currentDeliverable.submitterName || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="Submit Time">
          {{ currentDeliverable.submitTime?.substring(0, 19).replace('T', ' ') || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="Approver">{{ currentDeliverable.approverName || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="Approve Time">
          {{ currentDeliverable.approveTime?.substring(0, 19).replace('T', ' ') || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="Description" :span="2">{{ currentDeliverable.description || '-' }}</NDescriptionsItem>
      </NDescriptions>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="deliverableDetailVisible = false">Close</NButton>
          <template v-if="editable && currentDeliverable?.status === 'submitted'">
            <NButton
              type="error"
              @click="
                handleRejectDeliverable(currentDeliverable!.id);
                deliverableDetailVisible = false;
              "
            >
              Reject
            </NButton>
            <NButton
              type="success"
              @click="
                handleApproveDeliverable(currentDeliverable!.id);
                deliverableDetailVisible = false;
              "
            >
              Approve
            </NButton>
          </template>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.contract-executing-tab {
  padding: 16px;
}

/* Status Card */
.status-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.status-header {
  display: flex;
  align-items: center;
  gap: 32px;
  flex-wrap: wrap;
}

.status-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.status-label {
  font-size: 13px;
  color: #666;
}

.status-stats {
  display: flex;
  gap: 24px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.stat-item .stat-label {
  font-size: 12px;
  color: #999;
}

.stat-item .stat-value {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.status-progress {
  flex: 1;
  min-width: 200px;
}

.progress-label {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 13px;
  color: #666;
}

.progress-value {
  font-weight: 600;
  color: #333;
}

.status-actions {
  display: flex;
  gap: 8px;
}

/* Tabs Card */
.tabs-card {
  border-radius: 8px;
}

.tab-content {
  min-height: 200px;
}

/* Action Bar */
.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 0 4px;
}

/* Timeline */
.timeline-progress {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.timeline-progress :deep(.n-progress) {
  flex: 1;
}

.progress-text {
  font-size: 12px;
  color: #999;
  width: 40px;
}

/* Gantt Card */
.gantt-card {
  margin-top: 16px;
}

.gantt-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 48px;
  color: #999;
  background: var(--hover-bg-color);
  border-radius: 8px;
  border: 2px dashed #e0e0e0;
}

/* Deep styles */
:deep(.n-card-header) {
  padding-bottom: 12px;
}

:deep(.n-tabs-tab) {
  padding: 12px 16px;
}

:deep(.n-tab-pane) {
  padding: 16px 0;
}
</style>

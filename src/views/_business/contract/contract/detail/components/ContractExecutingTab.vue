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
import type { DataTableColumns, FormItemRule, SelectOption, UploadCustomRequestOptions } from 'naive-ui';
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
import { uploadToHref } from '@/service/api/unified-upload';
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
  not_started: { label: '未开始', type: 'default', color: '#909399' },
  executing: { label: '执行中', type: 'info', color: '#0088fe' },
  paused: { label: '已暂停', type: 'warning', color: '#e6a23c' },
  completed: { label: '已完成', type: 'success', color: '#67c23a' }
};

/** 里程碑状态映射 */
const MILESTONE_STATUS_MAP: Record<
  MilestoneStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  pending: { label: '待开始', type: 'default' },
  in_progress: { label: '进行中', type: 'info' },
  completed: { label: '已完成', type: 'success' },
  overdue: { label: '已逾期', type: 'error' }
};

/** 问题优先级映射 */
const ISSUE_PRIORITY_MAP: Record<IssuePriority, { label: string; type: 'info' | 'warning' | 'error' }> = {
  low: { label: '低', type: 'info' },
  medium: { label: '中', type: 'warning' },
  high: { label: '高', type: 'error' }
};

/** 问题状态映射 */
const ISSUE_STATUS_MAP: Record<IssueStatus, { label: string; type: 'default' | 'info' | 'success' | 'warning' }> = {
  open: { label: '待处理', type: 'default' },
  handling: { label: '处理中', type: 'warning' },
  resolved: { label: '已解决', type: 'success' }
};

/** 成果物状态映射 */
const DELIVERABLE_STATUS_MAP: Record<
  DeliverableStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  pending: { label: '待提交', type: 'default' },
  submitted: { label: '已提交', type: 'info' },
  approved: { label: '已审批', type: 'success' },
  rejected: { label: '已驳回', type: 'error' }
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
  name: [{ required: true, message: '请输入里程碑名称', trigger: 'blur' }],
  planStartDate: [{ required: true, type: 'number', message: '请选择计划开始日期', trigger: 'change' }],
  planEndDate: [{ required: true, type: 'number', message: '请选择计划结束日期', trigger: 'change' }]
};

/** 问题表单验证规则 */
const issueFormRules: Record<string, FormItemRule[]> = {
  title: [{ required: true, message: '请输入问题标题', trigger: 'blur' }],
  description: [{ required: true, message: '请输入问题描述', trigger: 'blur' }],
  priority: [{ required: true, type: 'number', message: '请选择优先级', trigger: 'change' }]
};

/** 成果物表单验证规则 */
const deliverableFormRules: Record<string, FormItemRule[]> = {
  name: [{ required: true, message: '请输入成果物名称', trigger: 'blur' }],
  milestoneId: [{ required: true, type: 'number', message: '请选择关联里程碑', trigger: 'change' }]
};

/** 优先级选项 */
const priorityOptions: SelectOption[] = [
  { label: '低', value: 'low' },
  { label: '中', value: 'medium' },
  { label: '高', value: 'high' }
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
    title: '里程碑名称',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '计划周期',
    key: 'planPeriod',
    width: 200,
    render(row) {
      return `${row.planStartDate.substring(0, 10)} ~ ${row.planEndDate.substring(0, 10)}`;
    }
  },
  {
    title: '实际周期',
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
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const info = MILESTONE_STATUS_MAP[row.status];
      return h(NTag, { type: info.type, size: 'small', round: true }, { default: () => info.label });
    }
  },
  {
    title: '进度',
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
    title: '操作',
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
            { default: () => '编辑' }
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
            { default: () => '进度' }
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
                trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '删除' }),
                default: () => '确认删除该里程碑？'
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
          { default: () => '查看' }
        )
      );

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
];

/** 问题表格列 */
const issueColumns: DataTableColumns<ExecutionIssue> = [
  {
    title: '标题',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '优先级',
    key: 'priority',
    width: 100,
    align: 'center',
    render(row) {
      const info = ISSUE_PRIORITY_MAP[row.priority];
      return h(NTag, { type: info.type, size: 'small' }, { default: () => info.label });
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const info = ISSUE_STATUS_MAP[row.status];
      return h(NTag, { type: info.type, size: 'small', round: true }, { default: () => info.label });
    }
  },
  {
    title: '处理人',
    key: 'assigneeName',
    width: 120,
    ellipsis: { tooltip: true },
    render(row) {
      return row.assigneeName || '-';
    }
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 160,
    render(row) {
      return row.createTime ? row.createTime.substring(0, 19).replace('T', ' ') : '-';
    }
  },
  {
    title: '操作',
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
          { default: () => '查看' }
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
            { default: () => '解决' }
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
    title: '名称',
    key: 'name',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '里程碑',
    key: 'milestoneName',
    width: 150,
    ellipsis: { tooltip: true },
    render(row) {
      return row.milestoneName || '-';
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const info = DELIVERABLE_STATUS_MAP[row.status];
      return h(NTag, { type: info.type, size: 'small', round: true }, { default: () => info.label });
    }
  },
  {
    title: '提交人',
    key: 'submitterName',
    width: 120,
    ellipsis: { tooltip: true },
    render(row) {
      return row.submitterName || '-';
    }
  },
  {
    title: '提交时间',
    key: 'submitTime',
    width: 160,
    render(row) {
      return row.submitTime ? row.submitTime.substring(0, 19).replace('T', ' ') : '-';
    }
  },
  {
    title: '操作',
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
          { default: () => '查看' }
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
            { default: () => '通过' }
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
            { default: () => '驳回' }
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
    title: '变更编号',
    key: 'changeNo',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '标题',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '变更类型',
    key: 'changeType',
    width: 120,
    render(row) {
      return row.changeType || '-';
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const type = row.status === 'approved' ? 'success' : row.status === 'rejected' ? 'error' : 'warning';
      return h(
        NTag,
        { type, size: 'small', round: true },
        {
          default: () => (row.status === 'approved' ? '已通过' : row.status === 'rejected' ? '已驳回' : '待审批')
        }
      );
    }
  },
  {
    title: '申请时间',
    key: 'applyTime',
    width: 160,
    render(row) {
      return row.applyTime ? row.applyTime.substring(0, 19).replace('T', ' ') : '-';
    }
  },
  {
    title: '金额变动',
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
    title: '名称',
    key: 'name',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '类型',
    key: 'type',
    width: 100,
    align: 'center',
    render(row) {
      return h(
        NTag,
        { type: row.type === 'final' ? 'warning' : 'info', size: 'small' },
        { default: () => (row.type === 'final' ? '最终验收' : '阶段验收') }
      );
    }
  },
  {
    title: '计划日期',
    key: 'planDate',
    width: 120,
    render(row) {
      return row.planDate ? row.planDate.substring(0, 10) : '-';
    }
  },
  {
    title: '实际日期',
    key: 'actualDate',
    width: 120,
    render(row) {
      return row.actualDate ? row.actualDate.substring(0, 10) : '-';
    }
  },
  {
    title: '状态',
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
    title: '暂停执行',
    content: '确认暂停合同执行？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      emit('pause');
      message.success('已暂停执行');
    }
  });
}

/** 恢复执行 */
function handleResume() {
  dialog.info({
    title: '恢复执行',
    content: '确认恢复合同执行？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      emit('resume');
      message.success('已恢复执行');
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
      message.success('里程碑已更新');
    } else {
      emit('addMilestone', milestoneFormData.value);
      message.success('里程碑已新增');
    }
    milestoneDrawerVisible.value = false;
  });
}

/** 删除里程碑 */
function handleDeleteMilestone(id: string) {
  emit('deleteMilestone', id);
  message.success('里程碑已删除');
}

/** 更新里程碑进度 */
function handleUpdateProgress(item: Milestone) {
  dialog.create({
    title: '更新进度',
    content: () =>
      h('div', [
        h('p', `里程碑：${item.name}`),
        h('p', { style: { marginTop: '12px' } }, '当前进度：'),
        h(NProgress, {
          type: 'line',
          percentage: item.progress,
          height: 20,
          style: { marginTop: '8px' }
        })
      ]),
    positiveText: '标记完成',
    negativeText: '取消',
    onPositiveClick: () => {
      emit('updateMilestoneProgress', item.id, 100);
      message.success('里程碑已标记为完成');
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
    message.success('问题已登记');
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
    title: '解决问题',
    content: '确认将该问题标记为已解决？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      emit('resolveIssue', id);
      message.success('问题已解决');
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
    message.success('交付物已提交');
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
    title: '通过交付物',
    content: '确认通过该交付物？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      emit('approveDeliverable', id);
      message.success('交付物已通过');
    }
  });
}

/** 驳回成果物 */
function handleRejectDeliverable(id: string) {
  dialog.warning({
    title: '驳回交付物',
    content: '确认驳回该交付物？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      emit('rejectDeliverable', id);
      message.warning('交付物已驳回');
    }
  });
}

/** 上传文件变化 */
function handleUploadChange(options: { file: unknown; fileList: unknown[] }) {
  deliverableFormData.value.attachmentIds = options.fileList.map((f: unknown) => (f as { id: string }).id);
}

/**
 * 交付物附件上传（20261123-chenweihua）
 * 原 action="/api/upload" 后端无此路由，恒 404；改走统一入口，并把返回主键回写文件对象。
 */
async function handleDeliverableCustomRequest(options: UploadCustomRequestOptions) {
  const raw = (options.file as any)?.file as File | undefined;
  if (!raw) {
    options.onError();
    return;
  }
  try {
    const uploaded = await uploadToHref(raw, 'contract');
    (options.file as any).id = String(uploaded.id ?? uploaded.fileHref);
    (options.file as any).url = uploaded.fileHref;
    options.onFinish();
  } catch (error) {
    console.error('[ContractExecutingTab] 交付物附件上传失败:', error);
    message.error((error as Error)?.message || '上传失败');
    options.onError();
  }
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
          <div class="status-label">执行状态</div>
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
            <span class="stat-label">里程碑</span>
            <span class="stat-value">
              {{ executionProgress.completedMilestones }}/{{ executionProgress.totalMilestones }}
            </span>
          </div>
          <div class="stat-item">
            <span class="stat-label">执行周期</span>
            <span class="stat-value">
              {{ executionProgress.startDate ? formatDate(executionProgress.startDate) : '-' }}
              ~
              {{ executionProgress.endDate ? formatDate(executionProgress.endDate) : '-' }}
            </span>
          </div>
        </div>

        <div class="status-progress">
          <div class="progress-label">
            <span>总体进度</span>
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
            暂停
          </NButton>
          <NButton v-if="executionProgress.status === 'paused'" type="info" @click="handleResume">
            <template #icon>
              <NIcon :component="PlayOutline" aria-hidden="true" />
            </template>
            恢复
          </NButton>
        </div>
      </div>
    </NCard>

    <!-- Tabs -->
    <NCard :bordered="false" class="tabs-card">
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- Progress Tab -->
        <NTabPane name="progress" tab="进度">
          <div class="tab-content">
            <!-- Timeline -->
            <NCard title="执行时间线" :bordered="false" size="small">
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
              <NEmpty v-else description="暂无里程碑" />
            </NCard>

            <!-- Gantt Chart Placeholder -->
            <NCard title="甘特图" :bordered="false" size="small" class="gantt-card">
              <div class="gantt-placeholder">
                <NIcon :component="TimeOutline" :size="48" aria-hidden="true" />
                <NText depth="3">甘特图可视化</NText>
                <NText depth="3" style="font-size: 12px">共 {{ milestones.length }} 个里程碑</NText>
              </div>
            </NCard>
          </div>
        </NTabPane>

        <!-- Milestones Tab -->
        <NTabPane name="milestones" tab="里程碑">
          <div class="tab-content">
            <div class="action-bar">
              <NText depth="3">共 {{ milestones.length }} 个里程碑</NText>
              <NButton v-if="editable" type="primary" size="small" @click="openMilestoneDrawer()">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                新增里程碑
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
        <NTabPane name="changes" tab="变更记录">
          <div class="tab-content">
            <NAlert v-if="changes.length > 0" type="info" :bordered="false" style="margin-bottom: 16px">
              执行期间共 {{ changes.length }} 条变更记录
            </NAlert>

            <NDataTable
              :columns="changeColumns"
              :data="changes"
              :pagination="false"
              :row-key="(row: ExecutionChange) => row.id"
              size="small"
              striped
            />

            <NEmpty v-if="changes.length === 0" description="执行期间暂无变更记录" />
          </div>
        </NTabPane>

        <!-- Issues Tab -->
        <NTabPane name="issues" tab="问题">
          <div class="tab-content">
            <div class="action-bar">
              <NText depth="3">
                共 {{ issues.length }} 个问题
                <NTag v-if="openIssueCount > 0" type="error" size="small" round style="margin-left: 8px">
                  {{ openIssueCount }} 个待处理
                </NTag>
              </NText>
              <NButton v-if="editable" type="primary" size="small" @click="openIssueDrawer()">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                登记问题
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
        <NTabPane name="deliverables" tab="交付物">
          <div class="tab-content">
            <div class="action-bar">
              <NText depth="3">共 {{ deliverables.length }} 个交付物</NText>
              <NButton v-if="editable" type="primary" size="small" @click="openDeliverableDrawer()">
                <template #icon>
                  <NIcon :component="CloudUploadOutline" aria-hidden="true" />
                </template>
                提交交付物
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
        <NTabPane name="acceptance" tab="验收">
          <div class="tab-content">
            <NDataTable
              :columns="acceptanceColumns"
              :data="acceptanceNodes"
              :pagination="false"
              :row-key="(row: AcceptanceNode) => row.id"
              size="small"
              striped
            />

            <NEmpty v-if="acceptanceNodes.length === 0" description="暂无验收节点" />
          </div>
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- Milestone Drawer -->
    <NDrawer v-model:show="milestoneDrawerVisible" :width="480" placement="right">
      <NDrawerContent :title="editingMilestone ? '编辑里程碑' : '新增里程碑'" closable>
        <NForm
          ref="milestoneFormRef"
          :model="milestoneFormData"
          :rules="milestoneFormRules"
          label-placement="left"
          label-width="120"
        >
          <NFormItem label="里程碑名称" path="name">
            <NInput v-model:value="milestoneFormData.name" placeholder="请输入里程碑名称" />
          </NFormItem>

          <NFormItem label="计划开始日期" path="planStartDate">
            <NDatePicker
              v-model:value="milestoneFormData.planStartDate"
              type="date"
              placeholder="请选择开始日期"
              style="width: 100%"
              clearable
            />
          </NFormItem>

          <NFormItem label="计划结束日期" path="planEndDate">
            <NDatePicker
              v-model:value="milestoneFormData.planEndDate"
              type="date"
              placeholder="请选择结束日期"
              style="width: 100%"
              clearable
            />
          </NFormItem>

          <NFormItem label="描述">
            <NInput v-model:value="milestoneFormData.description" type="textarea" placeholder="请输入描述" :rows="4" />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="milestoneDrawerVisible = false">取消</NButton>
            <NButton type="primary" @click="handleSubmitMilestone">提交</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Issue Drawer -->
    <NDrawer v-model:show="issueDrawerVisible" :width="480" placement="right">
      <NDrawerContent title="登记问题" closable>
        <NForm
          ref="issueFormRef"
          :model="issueFormData"
          :rules="issueFormRules"
          label-placement="left"
          label-width="100"
        >
          <NFormItem label="标题" path="title">
            <NInput v-model:value="issueFormData.title" placeholder="请输入问题标题" />
          </NFormItem>

          <NFormItem label="优先级" path="priority">
            <NSelect
              v-model:value="issueFormData.priority"
              :options="priorityOptions"
              placeholder="请选择优先级"
              style="width: 100%"
            />
          </NFormItem>

          <NFormItem label="描述" path="description">
            <NInput v-model:value="issueFormData.description" type="textarea" placeholder="请详细描述问题" :rows="5" />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="issueDrawerVisible = false">取消</NButton>
            <NButton type="primary" @click="handleSubmitIssue">提交</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Issue Detail Modal -->
    <NModal v-model:show="issueDetailVisible" preset="card" title="问题详情" :style="{ width: '560px' }">
      <NDescriptions v-if="currentIssue" label-placement="left" bordered size="small">
        <NDescriptionsItem label="标题">{{ currentIssue.title }}</NDescriptionsItem>
        <NDescriptionsItem label="优先级">
          <NTag :type="ISSUE_PRIORITY_MAP[currentIssue.priority].type" size="small">
            {{ ISSUE_PRIORITY_MAP[currentIssue.priority].label }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="状态">
          <NTag :type="ISSUE_STATUS_MAP[currentIssue.status].type" size="small" round>
            {{ ISSUE_STATUS_MAP[currentIssue.status].label }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="处理人">{{ currentIssue.assigneeName || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="创建时间">
          {{ currentIssue.createTime?.substring(0, 19).replace('T', ' ') || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="解决时间">
          {{ currentIssue.resolveTime?.substring(0, 19).replace('T', ' ') || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="描述" :span="2">{{ currentIssue.description }}</NDescriptionsItem>
      </NDescriptions>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="issueDetailVisible = false">关闭</NButton>
          <NButton
            v-if="editable && currentIssue?.status !== 'resolved'"
            type="success"
            @click="
              handleResolveIssue(currentIssue!.id);
              issueDetailVisible = false;
            "
          >
            标记已解决
          </NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- Deliverable Drawer -->
    <NDrawer v-model:show="deliverableDrawerVisible" :width="480" placement="right">
      <NDrawerContent title="提交交付物" closable>
        <NForm
          ref="deliverableFormRef"
          :model="deliverableFormData"
          :rules="deliverableFormRules"
          label-placement="left"
          label-width="120"
        >
          <NFormItem label="名称" path="name">
            <NInput v-model:value="deliverableFormData.name" placeholder="请输入交付物名称" />
          </NFormItem>

          <NFormItem label="关联里程碑" path="milestoneId">
            <NSelect
              v-model:value="deliverableFormData.milestoneId"
              :options="milestones.map(m => ({ label: m.name, value: m.id }))"
              placeholder="请选择里程碑"
              style="width: 100%"
              clearable
            />
          </NFormItem>

          <NFormItem label="描述">
            <NInput
              v-model:value="deliverableFormData.description"
              type="textarea"
              placeholder="请描述交付物"
              :rows="4"
            />
          </NFormItem>

          <NFormItem label="附件">
            <NUpload :custom-request="handleDeliverableCustomRequest" @change="handleUploadChange">
              <NButton>
                <template #icon>
                  <NIcon :component="CloudUploadOutline" aria-hidden="true" />
                </template>
                上传文件
              </NButton>
            </NUpload>
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="deliverableDrawerVisible = false">取消</NButton>
            <NButton type="primary" @click="handleSubmitDeliverable">提交</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Deliverable Detail Modal -->
    <NModal v-model:show="deliverableDetailVisible" preset="card" title="交付物详情" :style="{ width: '560px' }">
      <NDescriptions v-if="currentDeliverable" label-placement="left" bordered size="small">
        <NDescriptionsItem label="名称">{{ currentDeliverable.name }}</NDescriptionsItem>
        <NDescriptionsItem label="里程碑">{{ currentDeliverable.milestoneName || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="状态">
          <NTag :type="DELIVERABLE_STATUS_MAP[currentDeliverable.status].type" size="small" round>
            {{ DELIVERABLE_STATUS_MAP[currentDeliverable.status].label }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="提交人">{{ currentDeliverable.submitterName || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="提交时间">
          {{ currentDeliverable.submitTime?.substring(0, 19).replace('T', ' ') || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="审批人">{{ currentDeliverable.approverName || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="审批时间">
          {{ currentDeliverable.approveTime?.substring(0, 19).replace('T', ' ') || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="描述" :span="2">{{ currentDeliverable.description || '-' }}</NDescriptionsItem>
      </NDescriptions>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="deliverableDetailVisible = false">关闭</NButton>
          <template v-if="editable && currentDeliverable?.status === 'submitted'">
            <NButton
              type="error"
              @click="
                handleRejectDeliverable(currentDeliverable!.id);
                deliverableDetailVisible = false;
              "
            >
              驳回
            </NButton>
            <NButton
              type="success"
              @click="
                handleApproveDeliverable(currentDeliverable!.id);
                deliverableDetailVisible = false;
              "
            >
              通过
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
  color: var(--text-2);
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
  color: var(--text-3);
}

.stat-item .stat-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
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
  color: var(--text-2);
}

.progress-value {
  font-weight: 600;
  color: var(--text-1);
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
  color: var(--text-3);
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
  color: var(--text-3);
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

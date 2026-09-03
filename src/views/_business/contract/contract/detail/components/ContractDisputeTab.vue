<script setup lang="ts">
import { getLocale } from '@/utils/format';
/**
 * 合同纠纷案件管理Tab组件
 *
 * 功能说明：
 * 1. 纠纷登记 - 纠纷类型、原因、金额、涉及方
 * 2. 案件跟踪 - 案件状态（协商中/诉讼中/仲裁中/已结案）
 * 3. 案件详情 - 受理法院/仲裁机构、开庭时间
 * 4. 证据材料 - 证据上传、证据清单管理
 * 5. 进度更新 - 案件各阶段进展记录
 */
import { h, ref, computed, reactive } from 'vue';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}
import {
  NCard,
  NGrid,
  NGi,
  NButton,
  NIcon,
  NSpace,
  NTag,
  NTabs,
  NTabPane,
  NDataTable,
  NEmpty,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NDatePicker,
  NSwitch,
  NModal,
  NPopconfirm,
  useMessage,
  NTimeline,
  NTimelineItem,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NAlert,
  NUpload,
  NUploadDragger,
  NModalCard,
  NText,
  NProgress,
  NBadge
} from 'naive-ui';
import type { DataTableColumns, SelectOption, FormItemRule, UploadFileInfo } from 'naive-ui';
import {
  AddOutline,
  CloudUploadOutline,
  DocumentTextOutline
} from '@vicons/ionicons5';;;

// ==================== 类型定义 ====================

/** 纠纷类型 */
type DisputeType = 'contract_dispute' | 'payment_dispute' | 'performance_dispute' | 'breach' | 'termination' | 'other';

/** 案件状态 */
type CaseStatus = 'negotiating' | 'litigating' | 'arbitrating' | 'closed';

/** 案件阶段 */
type CaseStage = 'filed' | 'accepted' | 'mediation' | 'trial' | 'judgment' | 'appeal' | 'execution' | 'closed';

/** 纠纷记录 */
interface DisputeRecord {
  id: string;
  contractId?: string;
  disputeType: DisputeType;
  disputeTypeName: string;
  disputeReason: string;
  disputeAmount: number;
  involvedParties: string[];
  involvedPartyNames: string;
  filingDate: string;
  caseStatus: CaseStatus;
  caseStatusName: string;
  currentStage: CaseStage;
  currentStageName: string;
  courtOrArbitration?: string;
  caseNumber?: string;
  hearingDate?: string;
  handler?: string;
  handlerName?: string;
  remark?: string;
  createTime?: string;
  updateTime?: string;
}

/** 证据材料 */
interface EvidenceMaterial {
  id: string;
  disputeId: string;
  evidenceName: string;
  evidenceType: string;
  evidenceTypeName: string;
  description?: string;
  filePath?: string;
  fileName?: string;
  fileSize?: number;
  uploadDate: string;
  uploadedBy?: string;
  uploadedByName?: string;
  isKeyEvidence: boolean;
  remark?: string;
}

/** 案件进度 */
interface CaseProgress {
  id: string;
  disputeId: string;
  stage: CaseStage;
  stageName: string;
  progressDate: string;
  progressContent: string;
  progressResult?: string;
  nextStep?: string;
  operator?: string;
  operatorName?: string;
  attachments?: string[];
  createTime?: string;
}

/** 新建纠纷表单数据 */
interface DisputeFormData {
  disputeType: DisputeType | null;
  disputeReason: string;
  disputeAmount: number | null;
  involvedParties: number[];
  caseStatus: CaseStatus;
  courtOrArbitration: string;
  caseNumber: string;
  hearingDate: number | null;
  handler: number | null;
  remark: string;
}

/** 新建证据表单数据 */
interface EvidenceFormData {
  evidenceName: string;
  evidenceType: string;
  description: string;
  isKeyEvidence: boolean;
  remark: string;
}

/** 进度更新表单数据 */
interface ProgressFormData {
  stage: CaseStage | null;
  progressDate: number | null;
  progressContent: string;
  progressResult: string;
  nextStep: string;
  remark: string;
}

/** 统计卡片数据 */
interface StatisticsData {
  totalCases: number;
  negotiatingCount: number;
  litigatingCount: number;
  arbitratingCount: number;
  closedCount: number;
  totalDisputeAmount: number;
}

// ==================== 常量定义 ====================

/** 纠纷类型映射 */
const DISPUTE_TYPE_MAP: Record<DisputeType, { label: string; color: string }> = {
  contract_dispute: { label: 'Contract Dispute', color: '#0088fe' },
  payment_dispute: { label: 'Payment Dispute', color: '#e6a23c' },
  performance_dispute: { label: 'Performance Dispute', color: '#909399' },
  breach: { label: 'Breach of Contract', color: '#f56c6c' },
  termination: { label: 'Contract Termination', color: '#f56c6c' },
  other: { label: 'Other', color: '#909399' }
};

/** 案件状态映射 */
const CASE_STATUS_MAP: Record<CaseStatus, { label: string; color: string; type: 'default' | 'warning' | 'info' | 'success' }> = {
  negotiating: { label: 'Negotiating', color: '#e6a23c', type: 'warning' },
  litigating: { label: 'Litigating', color: '#0088fe', type: 'info' },
  arbitrating: { label: 'Arbitrating', color: '#909399', type: 'default' },
  closed: { label: 'Closed', color: '#67c23a', type: 'success' }
};

/** 案件阶段映射 */
const CASE_STAGE_MAP: Record<CaseStage, { label: string; progress: number }> = {
  filed: { label: 'Filed', progress: 10 },
  accepted: { label: 'Accepted', progress: 25 },
  mediation: { label: 'Mediation', progress: 40 },
  trial: { label: 'Trial', progress: 55 },
  judgment: { label: 'Judgment', progress: 70 },
  appeal: { label: 'Appeal', progress: 85 },
  execution: { label: 'Execution', progress: 95 },
  closed: { label: 'Closed', progress: 100 }
};

/** 证据类型选项 */
const EVIDENCE_TYPE_OPTIONS: SelectOption[] = [
  { label: 'Contract Document', value: 'contract_doc' },
  { label: 'Correspondence', value: 'correspondence' },
  { label: 'Invoice', value: 'invoice' },
  { label: 'Payment Record', value: 'payment_record' },
  { label: 'Performance Record', value: 'performance_record' },
  { label: 'Witness Statement', value: 'witness_statement' },
  { label: 'Expert Opinion', value: 'expert_opinion' },
  { label: 'Other', value: 'other' }
];

// ==================== Props & Emits ====================

interface Props {
  /** 合同ID */
  contractId?: string;
  /** 纠纷记录列表 */
  disputeList?: DisputeRecord[];
  /** 是否可编辑 */
  editable?: boolean;
  /** 用户选项列表 */
  userOptions?: Array<{ label: string; value: number; avatar?: string; department?: string }>;
  /** 对方当事人选项 */
  counterpartyOptions?: Array<{ label: string; value: number; name?: string }>;
}

const props = withDefaults(defineProps<Props>(), {
  contractId: '',
  disputeList: () => [],
  editable: false,
  userOptions: () => [],
  counterpartyOptions: () => []
});

const emit = defineEmits<{
  (e: 'create-dispute', data: DisputeFormData): void;
  (e: 'update-dispute', data: DisputeRecord): void;
  (e: 'delete-dispute', id: string): void;
  (e: 'create-evidence', data: EvidenceFormData & { disputeId: string }): void;
  (e: 'delete-evidence', id: string): void;
  (e: 'create-progress', data: ProgressFormData & { disputeId: string }): void;
}>();

// ==================== 响应式数据 ====================

const message = useMessage();

// 计算属性 - 替换模板中的toFixed方法调用
const totalDisputeAmountDisplay = computed(() => `¥${(statisticsData.value.totalDisputeAmount / 10000).toFixed(1)}w`);

/** 当前Tab */
const currentTab = ref<string>('case-list');

/** 当前选中的纠纷ID */
const currentDisputeId = ref<string | null>(null);

/** 新建纠纷抽屉显示状态 */
const disputeDrawerVisible = ref(false);
const disputeDrawerTitle = ref('Create Dispute Case');

/** 新建证据弹窗显示状态 */
const evidenceModalVisible = ref(false);
const evidenceModalTitle = ref('Upload Evidence');

/** 进度更新弹窗显示状态 */
const progressModalVisible = ref(false);
const progressModalTitle = ref('Update Progress');

/** 案件详情弹窗显示状态 */
const detailModalVisible = ref(false);
const detailModalTitle = ref('Case Details');

/** 表单引用 */
const disputeFormRef = ref();
const evidenceFormRef = ref();
const progressFormRef = ref();

/** 新建纠纷表单数据 */
const disputeFormData = reactive<DisputeFormData>({
  disputeType: null,
  disputeReason: '',
  disputeAmount: null,
  involvedParties: [],
  caseStatus: 'negotiating',
  courtOrArbitration: '',
  caseNumber: '',
  hearingDate: null,
  handler: null,
  remark: ''
});

/** 新建证据表单数据 */
const evidenceFormData = reactive<EvidenceFormData>({
  evidenceName: '',
  evidenceType: '',
  description: '',
  isKeyEvidence: false,
  remark: ''
});

/** 进度更新表单数据 */
const progressFormData = reactive<ProgressFormData>({
  stage: null,
  progressDate: null,
  progressContent: '',
  progressResult: '',
  nextStep: '',
  remark: ''
});

/** 表单验证规则 */
const disputeFormRules: Record<string, FormItemRule[]> = {
  disputeType: [{ required: true, message: 'Please select dispute type', trigger: 'change' }],
  disputeReason: [{ required: true, message: 'Please enter dispute reason', trigger: 'blur' }],
  disputeAmount: [{ required: true, type: 'number', message: 'Please enter dispute amount', trigger: 'blur' }]
};

const evidenceFormRules: Record<string, FormItemRule[]> = {
  evidenceName: [{ required: true, message: 'Please enter evidence name', trigger: 'blur' }],
  evidenceType: [{ required: true, message: 'Please select evidence type', trigger: 'change' }]
};

const progressFormRules: Record<string, FormItemRule[]> = {
  stage: [{ required: true, message: 'Please select case stage', trigger: 'change' }],
  progressDate: [{ required: true, type: 'number', message: 'Please select progress date', trigger: 'change' }],
  progressContent: [{ required: true, message: 'Please enter progress content', trigger: 'blur' }]
};

/** 上传文件列表 */
const uploadFileList = ref<UploadFileInfo[]>([]);

// ==================== 计算属性 ====================

/** 统计卡片数据 */
const statisticsData = computed<StatisticsData>(() => {
  const list = props.disputeList;
  return {
    totalCases: list.length,
    negotiatingCount: list.filter(item => item.caseStatus === 'negotiating').length,
    litigatingCount: list.filter(item => item.caseStatus === 'litigating').length,
    arbitratingCount: list.filter(item => item.caseStatus === 'arbitrating').length,
    closedCount: list.filter(item => item.caseStatus === 'closed').length,
    totalDisputeAmount: list.reduce((sum, item) => sum + (item.disputeAmount || 0), 0)
  };
});

/** 当前选中的纠纷详情 */
const currentDispute = computed<DisputeRecord | null>(() => {
  if (!currentDisputeId.value) return null;
  return props.disputeList.find(item => item.id === currentDisputeId.value) || null;
});

/** 当前选中纠纷的证据列表 */
const currentEvidenceList = computed<EvidenceMaterial[]>(() => {
  if (!currentDisputeId.value) return [];
  return evidenceMap.value.get(currentDisputeId.value) || [];
});

/** 当前选中纠纷的进度列表 */
const currentProgressList = computed<CaseProgress[]>(() => {
  if (!currentDisputeId.value) return [];
  return progressMap.value.get(currentDisputeId.value) || [];
});

/** 证据映射表 */
const evidenceMap = ref<Map<string, EvidenceMaterial[]>>(new Map());

/** 进度映射表 */
const progressMap = ref<Map<string, CaseProgress[]>>(new Map());

/** 纠纷记录表格列定义 */
const disputeColumns = computed<DataTableColumns<DisputeRecord>>(() => [
  {
    title: 'Dispute Type',
    key: 'disputeTypeName',
    width: 150,
    render(row) {
      const typeInfo = DISPUTE_TYPE_MAP[row.disputeType];
      return h(NTag, {
        size: 'small',
        bordered: false,
        style: { backgroundColor: typeInfo?.color || '#909399', color: '#fff' }
      }, { default: () => typeInfo?.label || row.disputeTypeName });
    }
  },
  {
    title: 'Dispute Reason',
    key: 'disputeReason',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Amount',
    key: 'disputeAmount',
    width: 120,
    render(row) {
      return h('span', { style: { color: '#f56c6c', fontWeight: 500 } },
        row.disputeAmount ? `¥${row.disputeAmount.toLocaleString(getLocale())}` : '-'
      );
    }
  },
  {
    title: 'Status',
    key: 'caseStatusName',
    width: 120,
    render(row) {
      const statusInfo = CASE_STATUS_MAP[row.caseStatus];
      return h(NBadge, {
        value: statusInfo?.label || row.caseStatusName,
        type: statusInfo?.type || 'default',
        processing: row.caseStatus !== 'closed'
      });
    }
  },
  {
    title: 'Current Stage',
    key: 'currentStageName',
    width: 120,
    render(row) {
      const stageInfo = CASE_STAGE_MAP[row.currentStage];
      return h('div', { class: 'stage-progress' }, [
        h(NProgress, {
          type: 'line',
          percentage: stageInfo?.progress || 0,
          showIndicator: false,
          height: 6,
          railColor: '#e0e0e0',
          fillColor: '#0088fe',
          style: { width: '60px', marginRight: '8px' }
        }),
        h('span', { class: 'stage-label' }, stageInfo?.label || row.currentStageName)
      ]);
    }
  },
  {
    title: 'Court/Arbitration',
    key: 'courtOrArbitration',
    width: 150,
    ellipsis: { tooltip: true },
    render(row) {
      return row.courtOrArbitration || '-';
    }
  },
  {
    title: 'Hearing Date',
    key: 'hearingDate',
    width: 120,
    render(row) {
      return row.hearingDate ? row.hearingDate.substring(0, 10) : '-';
    }
  },
  {
    title: 'Handler',
    key: 'handlerName',
    width: 100,
    render(row) {
      return row.handlerName || '-';
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      const actions: unknown[] = [
        h(NButton, {
          size: 'small',
          type: 'info',
          text: true,
          onClick: () => handleViewDetail(row)
        }, { default: () => 'View' }),
        h(NButton, {
          size: 'small',
          type: 'primary',
          text: true,
          disabled: !props.editable,
          onClick: () => handleUpdateProgress(row)
        }, { default: () => 'Progress' }),
        h(NButton, {
          size: 'small',
          type: 'default',
          text: true,
          disabled: !props.editable,
          onClick: () => handleAddEvidence(row)
        }, { default: () => 'Evidence' }),
        h(NPopconfirm, {
          onPositiveClick: () => handleDeleteDispute(row)
        }, {
          trigger: () => h(NButton, {
            size: 'small',
            type: 'error',
            text: true,
            disabled: !props.editable
          }, { default: () => 'Delete' }),
          default: () => 'Confirm delete this dispute case?'
        })
      ];
      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

/** 证据表格列定义 */
const evidenceColumns = computed<DataTableColumns<EvidenceMaterial>>(() => [
  {
    title: 'Evidence Name',
    key: 'evidenceName',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Type',
    key: 'evidenceTypeName',
    width: 140,
    render(row) {
      return h(NTag, { size: 'small', type: 'default' }, { default: () => row.evidenceTypeName });
    }
  },
  {
    title: 'Key Evidence',
    key: 'isKeyEvidence',
    width: 100,
    align: 'center',
    render(row) {
      return row.isKeyEvidence
        ? h(NTag, { size: 'small', type: 'warning' }, { default: () => 'Yes' })
        : '-';
    }
  },
  {
    title: 'Description',
    key: 'description',
    ellipsis: { tooltip: true }
  },
  {
    title: 'Upload Date',
    key: 'uploadDate',
    width: 140,
    render(row) {
      return row.uploadDate.substring(0, 16);
    }
  },
  {
    title: 'Uploaded By',
    key: 'uploadedByName',
    width: 100,
    render(row) {
      return row.uploadedByName || '-';
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render(row) {
      const actions: unknown[] = [
        h(NButton, {
          size: 'small',
          type: 'info',
          text: true,
          onClick: () => handleDownloadEvidence(row)
        }, { default: () => 'Download' }),
        h(NPopconfirm, {
          onPositiveClick: () => handleDeleteEvidence(row)
        }, {
          trigger: () => h(NButton, {
            size: 'small',
            type: 'error',
            text: true,
            disabled: !props.editable
          }, { default: () => 'Delete' }),
          default: () => 'Confirm delete this evidence?'
        })
      ];
      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

/** 纠纷类型选项 */
const disputeTypeOptions = computed<SelectOption[]>(() => [
  { label: DISPUTE_TYPE_MAP.contract_dispute.label, value: 'contract_dispute' },
  { label: DISPUTE_TYPE_MAP.payment_dispute.label, value: 'payment_dispute' },
  { label: DISPUTE_TYPE_MAP.performance_dispute.label, value: 'performance_dispute' },
  { label: DISPUTE_TYPE_MAP.breach.label, value: 'breach' },
  { label: DISPUTE_TYPE_MAP.termination.label, value: 'termination' },
  { label: DISPUTE_TYPE_MAP.other.label, value: 'other' }
]);

/** 案件状态选项 */
const caseStatusOptions = computed<SelectOption[]>(() => [
  { label: CASE_STATUS_MAP.negotiating.label, value: 'negotiating' },
  { label: CASE_STATUS_MAP.litigating.label, value: 'litigating' },
  { label: CASE_STATUS_MAP.arbitrating.label, value: 'arbitrating' },
  { label: CASE_STATUS_MAP.closed.label, value: 'closed' }
]);

/** 案件阶段选项 */
const caseStageOptions = computed<SelectOption[]>(() => [
  { label: CASE_STAGE_MAP.filed.label, value: 'filed' },
  { label: CASE_STAGE_MAP.accepted.label, value: 'accepted' },
  { label: CASE_STAGE_MAP.mediation.label, value: 'mediation' },
  { label: CASE_STAGE_MAP.trial.label, value: 'trial' },
  { label: CASE_STAGE_MAP.judgment.label, value: 'judgment' },
  { label: CASE_STAGE_MAP.appeal.label, value: 'appeal' },
  { label: CASE_STAGE_MAP.execution.label, value: 'execution' },
  { label: CASE_STAGE_MAP.closed.label, value: 'closed' }
]);

/** 用户选项映射 */
const userOptionsMap = computed(() =>
  props.userOptions.map(item => ({
    label: item.label,
    value: item.value
  }))
);

/** 当事人选项映射 */
const counterpartyOptionsMap = computed(() =>
  props.counterpartyOptions.map(item => ({
    label: item.label || item.name || String(item.value),
    value: item.value
  }))
);

// ==================== 方法 ====================

/** 打开新建纠纷抽屉 */
function openDisputeDrawer() {
  resetDisputeForm();
  disputeDrawerTitle.value = 'Create Dispute Case';
  disputeDrawerVisible.value = true;
}

/** 重置纠纷表单 */
function resetDisputeForm() {
  disputeFormData.disputeType = null;
  disputeFormData.disputeReason = '';
  disputeFormData.disputeAmount = null;
  disputeFormData.involvedParties = [];
  disputeFormData.caseStatus = 'negotiating';
  disputeFormData.courtOrArbitration = '';
  disputeFormData.caseNumber = '';
  disputeFormData.hearingDate = null;
  disputeFormData.handler = null;
  disputeFormData.remark = '';
}

/** 提交新建纠纷 */
function handleSubmitDispute() {
  disputeFormRef.value?.validate((errors: unknown) => {
    if (errors) return;

    const formData: DisputeFormData = {
      disputeType: disputeFormData.disputeType,
      disputeReason: disputeFormData.disputeReason,
      disputeAmount: disputeFormData.disputeAmount,
      involvedParties: disputeFormData.involvedParties,
      caseStatus: disputeFormData.caseStatus,
      courtOrArbitration: disputeFormData.courtOrArbitration,
      caseNumber: disputeFormData.caseNumber,
      hearingDate: disputeFormData.hearingDate,
      handler: disputeFormData.handler,
      remark: disputeFormData.remark
    };

    emit('create-dispute', formData);
    disputeDrawerVisible.value = false;
    message.success('Dispute case created successfully');
  });
}

/** 查看案件详情 */
function handleViewDetail(record: DisputeRecord) {
  currentDisputeId.value = record.id;
  detailModalTitle.value = `Case Details - ${record.disputeTypeName}`;
  detailModalVisible.value = true;
}

/** 更新案件进度 */
function handleUpdateProgress(record: DisputeRecord) {
  currentDisputeId.value = record.id;
  resetProgressForm();
  progressModalTitle.value = `Update Progress - ${record.disputeTypeName}`;
  progressModalVisible.value = true;
}

/** 重置进度表单 */
function resetProgressForm() {
  progressFormData.stage = null;
  progressFormData.progressDate = null;
  progressFormData.progressContent = '';
  progressFormData.progressResult = '';
  progressFormData.nextStep = '';
  progressFormData.remark = '';
}

/** 提交进度更新 */
function handleSubmitProgress() {
  progressFormRef.value?.validate((errors: unknown) => {
    if (errors) return;
    if (!currentDisputeId.value) return;

    const formData: ProgressFormData & { disputeId: string } = {
      disputeId: currentDisputeId.value,
      stage: progressFormData.stage,
      progressDate: progressFormData.progressDate,
      progressContent: progressFormData.progressContent,
      progressResult: progressFormData.progressResult,
      nextStep: progressFormData.nextStep,
      remark: progressFormData.remark
    };

    emit('create-progress', formData);
    progressModalVisible.value = false;
    message.success('Progress updated successfully');
  });
}

/** 添加证据 */
function handleAddEvidence(record: DisputeRecord) {
  currentDisputeId.value = record.id;
  resetEvidenceForm();
  evidenceModalTitle.value = `Upload Evidence - ${record.disputeTypeName}`;
  evidenceModalVisible.value = true;
}

/** 重置证据表单 */
function resetEvidenceForm() {
  evidenceFormData.evidenceName = '';
  evidenceFormData.evidenceType = '';
  evidenceFormData.description = '';
  evidenceFormData.isKeyEvidence = false;
  evidenceFormData.remark = '';
  uploadFileList.value = [];
}

/** 提交证据上传 */
function handleSubmitEvidence() {
  evidenceFormRef.value?.validate((errors: unknown) => {
    if (errors) return;
    if (!currentDisputeId.value) return;
    if (uploadFileList.value.length === 0) {
      message.warning('Please upload at least one file');
      return;
    }

    const formData: EvidenceFormData & { disputeId: string } = {
      disputeId: currentDisputeId.value,
      evidenceName: evidenceFormData.evidenceName,
      evidenceType: evidenceFormData.evidenceType,
      description: evidenceFormData.description,
      isKeyEvidence: evidenceFormData.isKeyEvidence,
      remark: evidenceFormData.remark
    };

    emit('create-evidence', formData);
    evidenceModalVisible.value = false;
    message.success('Evidence uploaded successfully');
  });
}

/** 删除纠纷记录 */
function handleDeleteDispute(record: DisputeRecord) {
  emit('delete-dispute', record.id);
  message.success('Dispute case deleted successfully');
}

/** 删除证据 */
function handleDeleteEvidence(record: EvidenceMaterial) {
  emit('delete-evidence', record.id);
  message.success('Evidence deleted successfully');
}

/** 下载证据 */
function handleDownloadEvidence(record: EvidenceMaterial) {
  if (record.filePath) {
    window.open(record.filePath, '_blank');
  } else {
    message.warning('File path not available');
  }
}

/** 处理文件上传 */
function handleFileChange(options: { file: UploadFileInfo }) {
  uploadFileList.value = [options.file];
}

/** 处理文件移除 */
function handleFileRemove() {
  uploadFileList.value = [];
}

/** 格式化文件大小 */
function formatFileSize(bytes: number | undefined): string {
  if (!bytes) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** 关闭详情弹窗 */
function handleCloseDetail() {
  detailModalVisible.value = false;
  currentDisputeId.value = null;
}
</script>

<template>
  <div class="contract-dispute-tab">
    <!-- Statistics Cards -->
    <NCard class="statistics-card" :bordered="false">
      <NGrid :cols="6" :x-gap="16" :y-gap="16" responsive="screen" :item-responsive="true">
        <NGi :span="1">
          <div class="stat-item">
            <div class="stat-value">{{ statisticsData.totalCases }}</div>
            <div class="stat-label">Total Cases</div>
          </div>
        </NGi>
        <NGi :span="1">
          <div class="stat-item warning">
            <div class="stat-value">{{ statisticsData.negotiatingCount }}</div>
            <div class="stat-label">Negotiating</div>
          </div>
        </NGi>
        <NGi :span="1">
          <div class="stat-item info">
            <div class="stat-value">{{ statisticsData.litigatingCount }}</div>
            <div class="stat-label">Litigating</div>
          </div>
        </NGi>
        <NGi :span="1">
          <div class="stat-item default">
            <div class="stat-value">{{ statisticsData.arbitratingCount }}</div>
            <div class="stat-label">Arbitrating</div>
          </div>
        </NGi>
        <NGi :span="1">
          <div class="stat-item success">
            <div class="stat-value">{{ statisticsData.closedCount }}</div>
            <div class="stat-label">Closed</div>
          </div>
        </NGi>
        <NGi :span="1">
          <div class="stat-item danger">
            <div class="stat-value">{{ totalDisputeAmountDisplay }}</div>
            <div class="stat-label">Total Amount</div>
          </div>
        </NGi>
      </NGrid>
    </NCard>

    <!-- Action Bar -->
    <div class="action-bar">
      <NSpace>
        <NButton
          v-if="editable"
          type="primary"
          @click="openDisputeDrawer"
        >
          <template #icon>
            <NIcon aria-hidden="true"><AddOutline /></NIcon>
          </template>
          New Dispute Case
        </NButton>
      </NSpace>
    </div>

    <!-- Main Tabs -->
    <NCard class="main-content-card" :bordered="false">
      <NTabs v-model:value="currentTab" type="line" animated>
        <!-- Case List Tab -->
        <NTabPane name="case-list" tab="Case List">
          <NEmpty v-if="disputeList.length === 0" description="No dispute cases yet" style="margin-top: 48px;">
            <template #icon>
              <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
            </template>
            <template #extra>
              <NButton v-if="editable" type="primary" @click="openDisputeDrawer">
                Create First Dispute Case
              </NButton>
            </template>
          </NEmpty>
          <NDataTable
            v-else
            :columns="disputeColumns"
            :data="disputeList"
            :bordered="false"
            :single-line="false"
            :pagination="false"
            :scroll-x="1200"
            size="small"
          />
        </NTabPane>

        <!-- Progress Tracking Tab -->
        <NTabPane name="progress-tracking" tab="Progress Tracking">
          <NAlert v-if="!currentDisputeId" type="info" :bordered="false">
            Please select a dispute case from "Case List" tab to view progress tracking.
          </NAlert>
          <template v-else>
            <div class="progress-header">
              <NText depth="3">Tracking progress for: {{ currentDispute?.disputeTypeName }}</NText>
            </div>
            <NTimeline v-if="currentProgressList.length > 0" class="progress-timeline">
              <NTimelineItem
                v-for="item in currentProgressList"
                :key="item.id"
                :type="item.stage === currentDispute?.currentStage ? 'success' : 'default'"
              >
                <template #header>
                  <NSpace align="center">
                    <NTag size="small" type="info">{{ item.stageName }}</NTag>
                    <NText depth="3">{{ item.progressDate?.substring(0, 10) }}</NText>
                  </NSpace>
                </template>
                <div class="timeline-content">
                  <NText>{{ item.progressContent }}</NText>
                  <template v-if="item.progressResult">
                    <NDivider margin="8px 0" />
                    <NText depth="3" style="font-size: 12px;">Result: {{ item.progressResult }}</NText>
                  </template>
                  <template v-if="item.nextStep">
                    <NDivider margin="8px 0" />
                    <NText depth="3" style="font-size: 12px;">Next Step: {{ item.nextStep }}</NText>
                  </template>
                  <template v-if="item.operatorName">
                    <NDivider margin="8px 0" />
                    <NText depth="3" style="font-size: 12px;">Operator: {{ item.operatorName }}</NText>
                  </template>
                </div>
              </NTimelineItem>
            </NTimeline>
            <NEmpty v-else description="No progress records yet" />
          </template>
        </NTabPane>

        <!-- Evidence Materials Tab -->
        <NTabPane name="evidence-materials" tab="Evidence Materials">
          <NAlert v-if="!currentDisputeId" type="info" :bordered="false">
            Please select a dispute case from "Case List" tab to manage evidence materials.
          </NAlert>
          <template v-else>
            <div class="evidence-header">
              <NText depth="3">Evidence for: {{ currentDispute?.disputeTypeName }}</NText>
              <NButton
                v-if="editable"
                type="primary"
                size="small"
                @click="handleAddEvidence(currentDispute!)"
              >
                <template #icon>
                  <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                </template>
                Upload Evidence
              </NButton>
            </div>
            <NDataTable
              v-if="currentEvidenceList.length > 0"
              :columns="evidenceColumns"
              :data="currentEvidenceList"
              :bordered="false"
              :single-line="false"
              :pagination="false"
              :scroll-x="1000"
              size="small"
            />
            <NEmpty v-else description="No evidence materials yet" />
          </template>
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- Create Dispute Drawer -->
    <NDrawer
      v-model:show="disputeDrawerVisible"
      :width="500"
      :mask-closable="false"
    >
      <NDrawerContent :title="disputeDrawerTitle" closable>
        <NForm
          ref="disputeFormRef"
          :model="disputeFormData"
          :rules="disputeFormRules"
          label-placement="top"
        >
          <NFormItem label="Dispute Type" path="disputeType">
            <NSelect
              v-model:value="disputeFormData.disputeType"
              :options="disputeTypeOptions"
              placeholder="Please select dispute type"
            />
          </NFormItem>

          <NFormItem label="Dispute Reason" path="disputeReason">
            <NInput
              v-model:value="disputeFormData.disputeReason"
              type="textarea"
              :rows="3"
              placeholder="Please enter dispute reason"
            />
          </NFormItem>

          <NFormItem label="Dispute Amount" path="disputeAmount">
            <NInputNumber
              v-model:value="disputeFormData.disputeAmount"
              :precision="2"
              :min="0"
              :show-button="false"
              placeholder="Please enter dispute amount"
              style="width: 100%"
            >
              <template #prefix>¥</template>
            </NInputNumber>
          </NFormItem>

          <NFormItem label="Involved Parties">
            <NSelect
              v-model:value="disputeFormData.involvedParties"
              :options="counterpartyOptionsMap"
              multiple
              placeholder="Please select involved parties"
            />
          </NFormItem>

          <NFormItem label="Case Status">
            <NSelect
              v-model:value="disputeFormData.caseStatus"
              :options="caseStatusOptions"
              placeholder="Please select case status"
            />
          </NFormItem>

          <NFormItem label="Court / Arbitration Institution">
            <NInput
              v-model:value="disputeFormData.courtOrArbitration"
              placeholder="Please enter court or arbitration institution"
            />
          </NFormItem>

          <NFormItem label="Case Number">
            <NInput
              v-model:value="disputeFormData.caseNumber"
              placeholder="Please enter case number"
            />
          </NFormItem>

          <NFormItem label="Hearing Date">
            <NDatePicker
              v-model:value="disputeFormData.hearingDate"
              type="date"
              style="width: 100%"
              clearable
            />
          </NFormItem>

          <NFormItem label="Handler">
            <NSelect
              v-model:value="disputeFormData.handler"
              :options="userOptionsMap"
              placeholder="Please select handler"
              clearable
            />
          </NFormItem>

          <NFormItem label="Remark">
            <NInput
              v-model:value="disputeFormData.remark"
              type="textarea"
              :rows="2"
              placeholder="Please enter remark"
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="disputeDrawerVisible = false">Cancel</NButton>
            <NButton type="primary" @click="handleSubmitDispute">Submit</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Add Evidence Modal -->
    <NModal
      v-model:show="evidenceModalVisible"
      :mask-closable="false"
      preset="card"
      :title="evidenceModalTitle"
      style="width: 600px;"
    >
      <NForm
        ref="evidenceFormRef"
        :model="evidenceFormData"
        :rules="evidenceFormRules"
        label-placement="top"
      >
        <NFormItem label="Evidence Name" path="evidenceName">
          <NInput
            v-model:value="evidenceFormData.evidenceName"
            placeholder="Please enter evidence name"
          />
        </NFormItem>

        <NFormItem label="Evidence Type" path="evidenceType">
          <NSelect
            v-model:value="evidenceFormData.evidenceType"
            :options="EVIDENCE_TYPE_OPTIONS"
            placeholder="Please select evidence type"
          />
        </NFormItem>

        <NFormItem label="Description">
          <NInput
            v-model:value="evidenceFormData.description"
            type="textarea"
            :rows="2"
            placeholder="Please enter description"
          />
        </NFormItem>

        <NFormItem label="Key Evidence">
          <NSwitch v-model:value="evidenceFormData.isKeyEvidence" />
        </NFormItem>

        <NFormItem label="Upload File" path="file">
          <NUpload
            v-model:file-list="uploadFileList"
            :max="1"
            @change="handleFileChange"
            @remove="handleFileRemove"
          >
            <NUploadDragger>
              <div style="padding: 20px 0;">
                <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                <NText>Click or drag file to this area to upload</NText>
              </div>
            </NUploadDragger>
          </NUpload>
        </NFormItem>

        <NFormItem label="Remark">
          <NInput
            v-model:value="evidenceFormData.remark"
            type="textarea"
            :rows="2"
            placeholder="Please enter remark"
          />
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="evidenceModalVisible = false">Cancel</NButton>
          <NButton type="primary" @click="handleSubmitEvidence">Submit</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- Update Progress Modal -->
    <NModal
      v-model:show="progressModalVisible"
      :mask-closable="false"
      preset="card"
      :title="progressModalTitle"
      style="width: 600px;"
    >
      <NForm
        ref="progressFormRef"
        :model="progressFormData"
        :rules="progressFormRules"
        label-placement="top"
      >
        <NFormItem label="Case Stage" path="stage">
          <NSelect
            v-model:value="progressFormData.stage"
            :options="caseStageOptions"
            placeholder="Please select case stage"
          />
        </NFormItem>

        <NFormItem label="Progress Date" path="progressDate">
          <NDatePicker
            v-model:value="progressFormData.progressDate"
            type="date"
            style="width: 100%"
          />
        </NFormItem>

        <NFormItem label="Progress Content" path="progressContent">
          <NInput
            v-model:value="progressFormData.progressContent"
            type="textarea"
            :rows="3"
            placeholder="Please enter progress content"
          />
        </NFormItem>

        <NFormItem label="Progress Result">
          <NInput
            v-model:value="progressFormData.progressResult"
            type="textarea"
            :rows="2"
            placeholder="Please enter progress result"
          />
        </NFormItem>

        <NFormItem label="Next Step">
          <NInput
            v-model:value="progressFormData.nextStep"
            placeholder="Please enter next step"
          />
        </NFormItem>

        <NFormItem label="Remark">
          <NInput
            v-model:value="progressFormData.remark"
            type="textarea"
            :rows="2"
            placeholder="Please enter remark"
          />
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="progressModalVisible = false">Cancel</NButton>
          <NButton type="primary" @click="handleSubmitProgress">Submit</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- Case Detail Modal -->
    <NModal
      v-model:show="detailModalVisible"
      preset="card"
      :title="detailModalTitle"
      style="width: 700px;"
    >
      <template v-if="currentDispute">
        <NDescriptions :column="2" label-placement="left" bordered>
          <NDescriptionsItem label="Dispute Type">
            <NTag size="small" :color="DISPUTE_TYPE_MAP[currentDispute.disputeType]?.color">
              {{ currentDispute.disputeTypeName }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="Case Status">
            <NTag size="small" :type="CASE_STATUS_MAP[currentDispute.caseStatus]?.type">
              {{ currentDispute.caseStatusName }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="Dispute Amount">
            <NText style="color: #f56c6c; font-weight: 500;">
              ¥{{ formatNumber(currentDispute.disputeAmount) || 0 }}
            </NText>
          </NDescriptionsItem>
          <NDescriptionsItem label="Current Stage">
            <NProgress
              type="line"
              :percentage="CASE_STAGE_MAP[currentDispute.currentStage]?.progress || 0"
              :indicator-text="CASE_STAGE_MAP[currentDispute.currentStage]?.label"
              :height="18"
              style="width: 150px;"
            />
          </NDescriptionsItem>
          <NDescriptionsItem label="Court / Arbitration" :span="2">
            {{ currentDispute.courtOrArbitration || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Case Number">
            {{ currentDispute.caseNumber || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Hearing Date">
            {{ currentDispute.hearingDate?.substring(0, 10) || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Handler">
            {{ currentDispute.handlerName || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Filing Date">
            {{ currentDispute.filingDate?.substring(0, 10) || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Dispute Reason" :span="2">
            {{ currentDispute.disputeReason || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Involved Parties" :span="2">
            {{ currentDispute.involvedPartyNames || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Remark" :span="2">
            {{ currentDispute.remark || '-' }}
          </NDescriptionsItem>
        </NDescriptions>
      </template>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleCloseDetail">Close</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.contract-dispute-tab {
  padding: 0;
}

.statistics-card {
  margin-bottom: 16px;
}

.stat-item {
  text-align: center;
  padding: 12px;
  border-radius: 8px;
  background: var(--hover-bg-color);
}

.stat-item.warning {
  background: #fff7e6;
}

.stat-item.info {
  background: #e6f7ff;
}

.stat-item.default {
  background: var(--hover-bg-color);
}

.stat-item.success {
  background: #f0f9eb;
}

.stat-item.danger {
  background: #fef0f0;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: #1f1f1f;
  margin-bottom: 4px;
}

.stat-label {
  font-size: 12px;
  color: #666;
}

.action-bar {
  margin-bottom: 16px;
}

.main-content-card {
  min-height: 400px;
}

.progress-header,
.evidence-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

.progress-timeline {
  padding: 16px 0;
}

.timeline-content {
  padding: 8px 0;
}

.stage-progress {
  display: flex;
  align-items: center;
}

.stage-label {
  font-size: 12px;
  color: #666;
}

.user-cell,
.owner-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-name {
  margin-left: 8px;
}
</style>

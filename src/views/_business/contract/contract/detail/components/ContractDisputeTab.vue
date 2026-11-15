<script setup lang="ts">
/**
 * 合同纠纷案件管理Tab组件
 *
 * 功能说明：
 * 1. 纠纷登记 - 纠纷类型、原因、金额、涉及方
 * 2. 案件跟踪 - 案件状态（协商中/诉讼中/仲裁中/已结案/已撤诉）
 * 3. 案件详情 - 受理法院/仲裁机构、开庭时间
 * 4. 证据材料 - 证据上传、证据清单管理
 * 5. 进度更新 - 案件各阶段进展记录
 *
 * 20261106-chenweihua 对接后端重构版：
 * - 本地 DisputeType/CaseStatus/CaseStage/DisputeRecord/EvidenceMaterial/CaseProgress/
 *   StatisticsData 全部删除，统一走 types.ts 的 import type / import 值映射
 *   （DISPUTE_TYPE_MAP/DISPUTE_STATUS_MAP/DISPUTE_STAGE_MAP/EVIDENCE_TYPE_OPTIONS），
 *   与后端码值对齐（类型 5 码、状态 5 码含 withdrawn、阶段 5 档、证据 6 码）；
 * - props 不再作为数据来源，父层只传 contractId；editable 默认 true；
 * - 删掉 create-dispute/update-dispute/delete-dispute/create-evidence/delete-evidence/
 *   create-progress 六个 emit 与 evidenceMap/progressMap 死 Map，改组件内直调 api.ts；
 * - statisticsData 改 fetchDisputeStats（COUNT(*) FILTER 一次扫描六口径）；
 * - 涉及方 involvedParties 改文本输入（逗号分隔）原样提交 String 列，
 *   展示时兼容旧 JSON 数组串兜底解析；
 * - 证据文件本体先走 uploadContractFile，再 saveEvidence 登记业务元数据；
 * - uploadedByName -> uploaderName（服务端取登录态）；进度 stage 用 DISPUTE_STAGE_MAP
 *   翻中文（后端不 decorate）；
 * - 经办人 NSelect（空 options 存量缺陷）改项目标准 UserSelector。
 */
import { computed, h, reactive, ref, watch } from 'vue';
import {
  NAlert,
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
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
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NText,
  NTimeline,
  NTimelineItem,
  NUpload,
  NUploadDragger,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormItemRule, SelectOption, UploadFileInfo } from 'naive-ui';
import { AddOutline, CloudUploadOutline, DocumentTextOutline } from '@vicons/ionicons5';
// 金额本地化格式化（formatNumber 内部使用）
import { getLocale } from '@/utils/format';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import type {
  CaseProgressItem,
  DisputeCaseStatus,
  DisputeFormData,
  DisputeItem,
  DisputeStage,
  DisputeStats,
  EvidenceFormData,
  EvidenceItem,
  EvidenceType,
  ProgressFormData
} from '../../types';
import { DISPUTE_STAGE_MAP, DISPUTE_STATUS_MAP, DISPUTE_TYPE_MAP, EVIDENCE_TYPE_OPTIONS } from '../../types';
import {
  deleteDispute,
  deleteEvidence,
  fetchCaseProgressList,
  fetchDisputeList,
  fetchDisputeStats,
  fetchEvidenceList,
  saveCaseProgress,
  saveDispute,
  saveEvidence,
  uploadContractFile
} from '../../api';

const props = withDefaults(defineProps<Props>(), {
  contractId: '',
  editable: true
});

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

// ==================== Props ====================

// 20261106-chenweihua props 不再作为数据来源：删除 disputeList/userOptions/counterpartyOptions
// 三个数据型 prop，父层只传 contractId。editable 是权限位，默认 true（与 TaskTab 一致）。
interface Props {
  /** 合同ID */
  contractId?: string;
  /** 是否可编辑 */
  editable?: boolean;
}

// ==================== 响应式数据 ====================

const message = useMessage();

// 计算属性 - 替换模板中的toFixed方法调用
const totalDisputeAmountDisplay = computed(() => `¥${(stats.value.totalDisputeAmount / 10000).toFixed(1)}w`);

/** 当前Tab */
const currentTab = ref<string>('case-list');

/** 当前选中的纠纷ID */
const currentDisputeId = ref<string | null>(null);

/** 新建纠纷抽屉显示状态 */
const disputeDrawerVisible = ref(false);
const disputeDrawerTitle = ref('新建纠纷案件');

/** 新建证据弹窗显示状态 */
const evidenceModalVisible = ref(false);
const evidenceModalTitle = ref('上传证据');

/** 进度更新弹窗显示状态 */
const progressModalVisible = ref(false);
const progressModalTitle = ref('更新案件进度');

/** 案件详情弹窗显示状态 */
const detailModalVisible = ref(false);
const detailModalTitle = ref('案件详情');

/** 表单引用 */
const disputeFormRef = ref();
const evidenceFormRef = ref();
const progressFormRef = ref();

/** 纠纷列表 */
const disputeList = ref<DisputeItem[]>([]);
/** 当前选中纠纷的证据列表 */
const evidenceList = ref<EvidenceItem[]>([]);
/** 当前选中纠纷的进度列表 */
const progressList = ref<CaseProgressItem[]>([]);
/** 加载状态 */
const loading = ref(false);
/** 提交状态 */
const disputeSaving = ref(false);
const evidenceSaving = ref(false);
const progressSaving = ref(false);

/** 新建纠纷表单数据 */
const disputeFormData = reactive<DisputeFormData>({
  disputeType: null,
  disputeReason: '',
  disputeAmount: null,
  involvedParties: '',
  caseStatus: 'negotiating',
  courtOrArbitration: '',
  caseNumber: '',
  hearingDate: null,
  handlerId: null,
  handlerName: '',
  remark: ''
});

/** 新建证据表单数据 */
const evidenceFormData = reactive<EvidenceFormData>({
  evidenceName: '',
  evidenceType: null,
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
  disputeType: [{ required: true, message: '请选择纠纷类型', trigger: 'change' }],
  disputeReason: [{ required: true, message: '请输入纠纷原因', trigger: 'blur' }],
  disputeAmount: [{ required: true, type: 'number', message: '请输入涉案金额', trigger: 'blur' }]
};

const evidenceFormRules: Record<string, FormItemRule[]> = {
  evidenceName: [{ required: true, message: '请输入证据名称', trigger: 'blur' }],
  evidenceType: [{ required: true, message: '请选择证据类型', trigger: 'change' }]
};

const progressFormRules: Record<string, FormItemRule[]> = {
  stage: [{ required: true, message: '请选择案件阶段', trigger: 'change' }],
  progressDate: [{ required: true, type: 'number', message: '请选择进展日期', trigger: 'change' }],
  progressContent: [{ required: true, message: '请输入进展内容', trigger: 'blur' }]
};

/** 上传文件列表 */
const uploadFileList = ref<UploadFileInfo[]>([]);

// ==================== 计算属性 ====================

/** 统计卡片数据（后端一次扫描六口径） */
const stats = ref<DisputeStats>({
  totalCases: 0,
  negotiatingCount: 0,
  litigatingCount: 0,
  arbitratingCount: 0,
  closedCount: 0,
  totalDisputeAmount: 0
});

/** 当前选中的纠纷详情（列表数据已含全部字段，直接取） */
const currentDispute = computed<DisputeItem | null>(() => {
  if (!currentDisputeId.value) return null;
  return disputeList.value.find(item => item.id === currentDisputeId.value) || null;
});

/** 阶段信息（码值 -> {label, progress}，兼容 currentStage 为 null） */
function stageInfo(stage?: DisputeStage | null): { label: string; progress: number } | undefined {
  return stage ? DISPUTE_STAGE_MAP[stage] : undefined;
}

/** 涉及方展示：后端 String 列；旧数据可能是 JSON 数组串，兜底解析 */
function formatInvolvedParties(value: string | null | undefined): string {
  if (!value) return '-';
  const trimmed = value.trim();
  if (!trimmed.startsWith('[')) return trimmed;
  try {
    const arr = JSON.parse(trimmed);
    if (Array.isArray(arr)) return arr.join('、') || '-';
  } catch {
    // 解析失败则原样展示
  }
  return trimmed;
}

/** 纠纷类型选项（后端权威映射派生） */
const disputeTypeOptions = computed<SelectOption[]>(() =>
  (Object.keys(DISPUTE_TYPE_MAP) as Array<keyof typeof DISPUTE_TYPE_MAP>).map(value => ({
    label: DISPUTE_TYPE_MAP[value].label,
    value
  }))
);

/** 案件状态选项 */
const caseStatusOptions = computed<SelectOption[]>(() =>
  (Object.keys(DISPUTE_STATUS_MAP) as DisputeCaseStatus[]).map(value => ({
    label: DISPUTE_STATUS_MAP[value].label,
    value
  }))
);

/** 案件阶段选项 */
const caseStageOptions = computed<SelectOption[]>(() =>
  (Object.keys(DISPUTE_STAGE_MAP) as DisputeStage[]).map(value => ({
    label: DISPUTE_STAGE_MAP[value].label,
    value
  }))
);

// ==================== 表格列定义 ====================

/** 纠纷记录表格列定义 */
const disputeColumns = computed<DataTableColumns<DisputeItem>>(() => [
  {
    title: '纠纷类型',
    key: 'disputeTypeName',
    width: 130,
    render(row) {
      const typeInfo = DISPUTE_TYPE_MAP[row.disputeType];
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: typeInfo?.color || '#909399', color: '#fff' }
        },
        { default: () => typeInfo?.label || row.disputeTypeName }
      );
    }
  },
  {
    title: '纠纷原因',
    key: 'disputeReason',
    width: 220,
    ellipsis: { tooltip: true }
  },
  {
    title: '涉案金额',
    key: 'disputeAmount',
    width: 130,
    render(row) {
      return h(
        'span',
        { style: { color: '#f56c6c', fontWeight: 500 } },
        row.disputeAmount ? `¥${row.disputeAmount.toLocaleString(getLocale())}` : '-'
      );
    }
  },
  {
    title: '状态',
    key: 'caseStatusName',
    width: 110,
    render(row) {
      const statusInfo = DISPUTE_STATUS_MAP[row.caseStatus];
      return h(NBadge, {
        value: statusInfo?.label || row.caseStatusName,
        type: statusInfo?.type || 'default',
        processing:
          row.caseStatus === 'negotiating' || row.caseStatus === 'litigating' || row.caseStatus === 'arbitrating'
      });
    }
  },
  {
    title: '当前阶段',
    key: 'currentStageName',
    width: 130,
    render(row) {
      const stage = stageInfo(row.currentStage);
      return h('div', { class: 'stage-progress' }, [
        h(NProgress, {
          type: 'line',
          percentage: stage?.progress || 0,
          showIndicator: false,
          height: 6,
          railColor: '#e0e0e0',
          fillColor: '#0088fe',
          style: { width: '60px', marginRight: '8px' }
        }),
        h('span', { class: 'stage-label' }, stage?.label || row.currentStageName || '-')
      ]);
    }
  },
  {
    title: '受理法院/仲裁机构',
    key: 'courtOrArbitration',
    width: 160,
    ellipsis: { tooltip: true },
    render(row) {
      return row.courtOrArbitration || '-';
    }
  },
  {
    title: '开庭日期',
    key: 'hearingDate',
    width: 120,
    render(row) {
      return row.hearingDate ? row.hearingDate.substring(0, 10) : '-';
    }
  },
  {
    title: '经办人',
    key: 'handlerName',
    width: 100,
    render(row) {
      return row.handlerName || '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      const actions = [
        h(
          NButton,
          {
            size: 'small',
            type: 'info',
            text: true,
            onClick: () => handleViewDetail(row)
          },
          { default: () => '查看' }
        ),
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            text: true,
            disabled: !props.editable,
            onClick: () => handleUpdateProgress(row)
          },
          { default: () => '进度' }
        ),
        h(
          NButton,
          {
            size: 'small',
            type: 'default',
            text: true,
            disabled: !props.editable,
            onClick: () => handleAddEvidence(row)
          },
          { default: () => '证据' }
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDeleteDispute(row)
          },
          {
            trigger: () =>
              h(
                NButton,
                {
                  size: 'small',
                  type: 'error',
                  text: true,
                  disabled: !props.editable
                },
                { default: () => '删除' }
              ),
            default: () => '确认删除该纠纷案件？'
          }
        )
      ];
      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

/** 证据表格列定义 */
const evidenceColumns = computed<DataTableColumns<EvidenceItem>>(() => [
  {
    title: '证据名称',
    key: 'evidenceName',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '类型',
    key: 'evidenceTypeName',
    width: 120,
    render(row) {
      return h(NTag, { size: 'small', type: 'default' }, { default: () => row.evidenceTypeName || row.evidenceType });
    }
  },
  {
    title: '文件',
    key: 'fileName',
    width: 200,
    ellipsis: { tooltip: true },
    render(row) {
      if (!row.fileName) return '-';
      const sizeText = formatFileSize(row.fileSize);
      return h('span', {}, `${row.fileName}${sizeText !== '-' ? `（${sizeText}）` : ''}`);
    }
  },
  {
    title: '关键证据',
    key: 'isKeyEvidence',
    width: 100,
    align: 'center',
    render(row) {
      return row.isKeyEvidence ? h(NTag, { size: 'small', type: 'warning' }, { default: () => '是' }) : '-';
    }
  },
  {
    title: '描述',
    key: 'description',
    ellipsis: { tooltip: true }
  },
  {
    title: '上传日期',
    key: 'uploadDate',
    width: 140,
    render(row) {
      return row.uploadDate ? row.uploadDate.substring(0, 10) : '-';
    }
  },
  {
    title: '上传人',
    key: 'uploaderName',
    width: 100,
    render(row) {
      return row.uploaderName || '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render(row) {
      const actions = [
        h(
          NButton,
          {
            size: 'small',
            type: 'info',
            text: true,
            onClick: () => handleDownloadEvidence(row)
          },
          { default: () => '下载' }
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDeleteEvidence(row)
          },
          {
            trigger: () =>
              h(
                NButton,
                {
                  size: 'small',
                  type: 'error',
                  text: true,
                  disabled: !props.editable
                },
                { default: () => '删除' }
              ),
            default: () => '确认删除该证据？'
          }
        )
      ];
      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

// ==================== 数据加载 ====================

/**
 * 统一加载入口：并行拉取纠纷列表与统计。
 * 20261106-chenweihua watch(() => props.contractId) 是唯一触发口（含 immediate），
 * 不依赖父层透传任何数据 prop。
 */
async function load() {
  if (!props.contractId) return;
  loading.value = true;
  try {
    const [listRes, statsRes] = await Promise.all([
      fetchDisputeList(props.contractId),
      fetchDisputeStats(props.contractId)
    ]);
    if (listRes.code === '0') {
      disputeList.value = listRes.data;
      // 若当前选中的纠纷已被删除（如级联），清空选中态
      if (currentDisputeId.value && !listRes.data.some(item => item.id === currentDisputeId.value)) {
        currentDisputeId.value = null;
        evidenceList.value = [];
        progressList.value = [];
      }
    } else message.error(listRes.message);
    if (statsRes.code === '0') stats.value = statsRes.data;
    else message.error(statsRes.message);
  } finally {
    loading.value = false;
  }
}

watch(() => props.contractId, load, { immediate: true });

/** 加载某纠纷的证据列表 */
async function loadEvidence(disputeId: string) {
  const res = await fetchEvidenceList(disputeId);
  if (res.code === '0') evidenceList.value = res.data;
  else message.error(res.message);
}

/** 加载某纠纷的进度列表 */
async function loadProgress(disputeId: string) {
  const res = await fetchCaseProgressList(disputeId);
  if (res.code === '0') progressList.value = res.data;
  else message.error(res.message);
}

/** 切换当前纠纷：并行刷新证据与进度 */
function switchDispute(disputeId: string) {
  currentDisputeId.value = disputeId;
  loadEvidence(disputeId);
  loadProgress(disputeId);
}

// ==================== 方法 ====================

/** 打开新建纠纷抽屉 */
function openDisputeDrawer() {
  resetDisputeForm();
  disputeDrawerTitle.value = '新建纠纷案件';
  disputeDrawerVisible.value = true;
}

/** 重置纠纷表单 */
function resetDisputeForm() {
  disputeFormData.disputeType = null;
  disputeFormData.disputeReason = '';
  disputeFormData.disputeAmount = null;
  disputeFormData.involvedParties = '';
  disputeFormData.caseStatus = 'negotiating';
  disputeFormData.courtOrArbitration = '';
  disputeFormData.caseNumber = '';
  disputeFormData.hearingDate = null;
  disputeFormData.handlerId = null;
  disputeFormData.handlerName = '';
  disputeFormData.remark = '';
}

/** 提交新建纠纷：直调后端 saveDispute（disputeNo 由服务端生成） */
function handleSubmitDispute() {
  disputeFormRef.value?.validate(async (errors: unknown) => {
    if (errors) return;
    disputeSaving.value = true;
    try {
      const res = await saveDispute({
        contractId: props.contractId,
        disputeType: disputeFormData.disputeType,
        disputeReason: disputeFormData.disputeReason,
        disputeAmount: disputeFormData.disputeAmount,
        involvedParties: disputeFormData.involvedParties,
        caseStatus: disputeFormData.caseStatus,
        courtOrArbitration: disputeFormData.courtOrArbitration,
        caseNumber: disputeFormData.caseNumber,
        hearingDate: disputeFormData.hearingDate ? toBackendDate(disputeFormData.hearingDate) : null,
        handlerId: disputeFormData.handlerId,
        handlerName: disputeFormData.handlerName,
        remark: disputeFormData.remark
      });
      if (res.code === '0') {
        message.success('纠纷案件创建成功');
        disputeDrawerVisible.value = false;
        await load();
      } else {
        message.error(res.message);
      }
    } finally {
      disputeSaving.value = false;
    }
  });
}

/** 查看案件详情 */
function handleViewDetail(record: DisputeItem) {
  currentDisputeId.value = record.id;
  detailModalTitle.value = `案件详情 - ${record.disputeTypeName}`;
  detailModalVisible.value = true;
}

/** 更新案件进度 */
function handleUpdateProgress(record: DisputeItem) {
  currentDisputeId.value = record.id;
  resetProgressForm();
  progressModalTitle.value = `更新进度 - ${record.disputeTypeName}`;
  progressModalVisible.value = true;
  switchDispute(record.id);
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

/** 提交进度更新：直调后端 saveCaseProgress（操作人/操作时间由服务端取登录态） */
function handleSubmitProgress() {
  progressFormRef.value?.validate(async (errors: unknown) => {
    if (errors) return;
    if (!currentDisputeId.value) return;
    progressSaving.value = true;
    try {
      const res = await saveCaseProgress({
        disputeId: currentDisputeId.value,
        stage: progressFormData.stage,
        progressDate: progressFormData.progressDate ? toBackendDate(progressFormData.progressDate) : null,
        progressContent: progressFormData.progressContent,
        progressResult: progressFormData.progressResult,
        nextStep: progressFormData.nextStep,
        remark: progressFormData.remark
      });
      if (res.code === '0') {
        message.success('进度更新成功');
        progressModalVisible.value = false;
        await loadProgress(currentDisputeId.value);
      } else {
        message.error(res.message);
      }
    } finally {
      progressSaving.value = false;
    }
  });
}

/** 添加证据 */
function handleAddEvidence(record: DisputeItem) {
  currentDisputeId.value = record.id;
  resetEvidenceForm();
  evidenceModalTitle.value = `上传证据 - ${record.disputeTypeName}`;
  evidenceModalVisible.value = true;
  switchDispute(record.id);
}

/** 重置证据表单 */
function resetEvidenceForm() {
  evidenceFormData.evidenceName = '';
  evidenceFormData.evidenceType = null;
  evidenceFormData.description = '';
  evidenceFormData.isKeyEvidence = false;
  evidenceFormData.remark = '';
  uploadFileList.value = [];
}

/** 提交证据上传：先 uploadContractFile 拿文件元数据，再 saveEvidence 登记 */
function handleSubmitEvidence() {
  evidenceFormRef.value?.validate(async (errors: unknown) => {
    if (errors) return;
    if (!currentDisputeId.value) return;
    const uploadFileInfo = uploadFileList.value[0];
    if (!uploadFileInfo?.file) {
      message.warning('请至少上传一个文件');
      return;
    }
    evidenceSaving.value = true;
    try {
      // 1) 文件本体先走合同文件上传接口
      const upRes = await uploadContractFile(uploadFileInfo.file, props.contractId);
      if (upRes.code !== '0') {
        message.error(upRes.message || '文件上传失败');
        return;
      }
      const fileMeta = upRes.data;
      // 2) 登记业务元数据
      const res = await saveEvidence({
        disputeId: currentDisputeId.value,
        contractId: props.contractId,
        evidenceName: evidenceFormData.evidenceName,
        evidenceType: evidenceFormData.evidenceType,
        description: evidenceFormData.description,
        isKeyEvidence: evidenceFormData.isKeyEvidence,
        remark: evidenceFormData.remark,
        filePath: fileMeta.relativeUrl || fileMeta.url,
        fileName: fileMeta.name,
        fileSize: uploadFileInfo.file.size
      });
      if (res.code === '0') {
        message.success('证据上传成功');
        evidenceModalVisible.value = false;
        await loadEvidence(currentDisputeId.value);
      } else {
        message.error(res.message);
      }
    } finally {
      evidenceSaving.value = false;
    }
  });
}

/** 删除纠纷记录（服务端级联删除证据与进度） */
async function handleDeleteDispute(record: DisputeItem) {
  const res = await deleteDispute(record.id);
  if (res.code === '0') {
    message.success('纠纷案件已删除');
    if (currentDisputeId.value === record.id) {
      currentDisputeId.value = null;
      evidenceList.value = [];
      progressList.value = [];
    }
    await load();
  } else {
    message.error(res.message);
  }
}

/** 删除证据 */
async function handleDeleteEvidence(record: EvidenceItem) {
  const res = await deleteEvidence(record.id);
  if (res.code === '0') {
    message.success('证据已删除');
    if (currentDisputeId.value) await loadEvidence(currentDisputeId.value);
  } else {
    message.error(res.message);
  }
}

/** 下载证据 */
function handleDownloadEvidence(record: EvidenceItem) {
  if (record.filePath) {
    window.open(record.filePath, '_blank');
  } else {
    message.warning('文件路径不可用');
  }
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

// ==================== 日期工具 ====================

/**
 * 毫秒时间戳 -> 后端要的 'yyyy-MM-dd'
 * 20261105-chenweihua 用本地时间取年月日并补零，不能用 toISOString()：
 * 那是 UTC，东八区 0 点到 8 点之间会少一天，且带 Z 后缀会被后端判 400。
 */
function toBackendDate(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ==================== 经办人选择（UserSelector） ====================

const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/** 打开人员选择器（放抽屉外实例，z-index 抬到 2000 避免被抽屉盖住） */
function openUserSelector() {
  const cur = disputeFormData.handlerId
    ? [{ id: disputeFormData.handlerId, name: disputeFormData.handlerName || '' }]
    : [];
  userSelectorRef.value?.show(cur as Array<{ id: number | string; name: string }>);
}

/** 人员选择器确认：回填经办人 id/name */
function handleUserConfirm(users: Array<{ id: number | string; name: string; photo?: string; dept?: string }>) {
  const user = users[0];
  if (!user) return;
  disputeFormData.handlerId = user.id;
  disputeFormData.handlerName = user.name;
}
</script>

<template>
  <div class="contract-dispute-tab">
    <!-- 统计卡片 -->
    <NCard class="statistics-card" :bordered="false">
      <NGrid :cols="6" :x-gap="16" :y-gap="16" responsive="screen" :item-responsive="true">
        <NGi :span="1">
          <div class="stat-item">
            <div class="stat-value">{{ stats.totalCases }}</div>
            <div class="stat-label">案件总数</div>
          </div>
        </NGi>
        <NGi :span="1">
          <div class="stat-item warning">
            <div class="stat-value">{{ stats.negotiatingCount }}</div>
            <div class="stat-label">协商中</div>
          </div>
        </NGi>
        <NGi :span="1">
          <div class="stat-item info">
            <div class="stat-value">{{ stats.litigatingCount }}</div>
            <div class="stat-label">诉讼中</div>
          </div>
        </NGi>
        <NGi :span="1">
          <div class="stat-item default">
            <div class="stat-value">{{ stats.arbitratingCount }}</div>
            <div class="stat-label">仲裁中</div>
          </div>
        </NGi>
        <NGi :span="1">
          <div class="stat-item success">
            <div class="stat-value">{{ stats.closedCount }}</div>
            <div class="stat-label">已结案</div>
          </div>
        </NGi>
        <NGi :span="1">
          <div class="stat-item danger">
            <div class="stat-value">{{ totalDisputeAmountDisplay }}</div>
            <div class="stat-label">涉案总金额</div>
          </div>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 操作栏 -->
    <div class="action-bar">
      <NSpace>
        <NButton v-if="editable" type="primary" @click="openDisputeDrawer">
          <template #icon>
            <NIcon aria-hidden="true"><AddOutline /></NIcon>
          </template>
          新建纠纷案件
        </NButton>
      </NSpace>
    </div>

    <!-- 主Tab -->
    <NCard class="main-content-card" :bordered="false">
      <NTabs v-model:value="currentTab" type="line" animated>
        <!-- 案件列表 -->
        <NTabPane name="case-list" tab="案件列表">
          <NEmpty v-if="disputeList.length === 0" description="暂无纠纷案件" style="margin-top: 48px">
            <template #icon>
              <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
            </template>
            <template #extra>
              <NButton v-if="editable" type="primary" @click="openDisputeDrawer">创建首个纠纷案件</NButton>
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

        <!-- 进度跟踪 -->
        <NTabPane name="progress-tracking" tab="进度跟踪">
          <NAlert v-if="!currentDisputeId" type="info" :bordered="false">
            请先在「案件列表」中选择纠纷案件，查看进度跟踪。
          </NAlert>
          <template v-else>
            <div class="progress-header">
              <NText depth="3">正在跟踪进度：{{ currentDispute?.disputeTypeName }}</NText>
            </div>
            <NTimeline v-if="progressList.length > 0" class="progress-timeline">
              <NTimelineItem
                v-for="item in progressList"
                :key="item.id"
                :type="item.stage === currentDispute?.currentStage ? 'success' : 'default'"
              >
                <template #header>
                  <NSpace align="center">
                    <!-- 后端不 decorate stage，前端用 DISPUTE_STAGE_MAP 翻中文 -->
                    <NTag size="small" type="info">{{ DISPUTE_STAGE_MAP[item.stage]?.label || item.stage }}</NTag>
                    <NText depth="3">{{ item.progressDate?.substring(0, 10) || '-' }}</NText>
                  </NSpace>
                </template>
                <div class="timeline-content">
                  <NText>{{ item.progressContent }}</NText>
                  <template v-if="item.progressResult">
                    <NDivider margin="8px 0" />
                    <NText depth="3" style="font-size: 12px">结果：{{ item.progressResult }}</NText>
                  </template>
                  <template v-if="item.nextStep">
                    <NDivider margin="8px 0" />
                    <NText depth="3" style="font-size: 12px">下一步：{{ item.nextStep }}</NText>
                  </template>
                  <template v-if="item.operatorName">
                    <NDivider margin="8px 0" />
                    <NText depth="3" style="font-size: 12px">经办人：{{ item.operatorName }}</NText>
                  </template>
                </div>
              </NTimelineItem>
            </NTimeline>
            <NEmpty v-else description="暂无进度记录" />
          </template>
        </NTabPane>

        <!-- 证据材料 -->
        <NTabPane name="evidence-materials" tab="证据材料">
          <NAlert v-if="!currentDisputeId" type="info" :bordered="false">
            请先在「案件列表」中选择纠纷案件，管理证据材料。
          </NAlert>
          <template v-else>
            <div class="evidence-header">
              <NText depth="3">证据材料：{{ currentDispute?.disputeTypeName }}</NText>
              <NButton v-if="editable" type="primary" size="small" @click="handleAddEvidence(currentDispute!)">
                <template #icon>
                  <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                </template>
                上传证据
              </NButton>
            </div>
            <NDataTable
              v-if="evidenceList.length > 0"
              :columns="evidenceColumns"
              :data="evidenceList"
              :bordered="false"
              :single-line="false"
              :pagination="false"
              :scroll-x="1000"
              size="small"
            />
            <NEmpty v-else description="暂无证据材料" />
          </template>
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- 新建纠纷抽屉 -->
    <NDrawer v-model:show="disputeDrawerVisible" :width="500" :mask-closable="false">
      <NDrawerContent :title="disputeDrawerTitle" closable>
        <NForm ref="disputeFormRef" :model="disputeFormData" :rules="disputeFormRules" label-placement="top">
          <NFormItem label="纠纷类型" path="disputeType">
            <NSelect
              v-model:value="disputeFormData.disputeType"
              :options="disputeTypeOptions"
              placeholder="请选择纠纷类型"
            />
          </NFormItem>

          <NFormItem label="纠纷原因" path="disputeReason">
            <NInput
              v-model:value="disputeFormData.disputeReason"
              type="textarea"
              :rows="3"
              placeholder="请输入纠纷原因"
            />
          </NFormItem>

          <NFormItem label="涉案金额" path="disputeAmount">
            <NInputNumber
              v-model:value="disputeFormData.disputeAmount"
              :precision="2"
              :min="0"
              :show-button="false"
              placeholder="请输入涉案金额"
              style="width: 100%"
            >
              <template #prefix>¥</template>
            </NInputNumber>
          </NFormItem>

          <NFormItem label="涉及方">
            <NInput v-model:value="disputeFormData.involvedParties" placeholder="多个涉及方请用逗号分隔" />
          </NFormItem>

          <NFormItem label="案件状态">
            <NSelect
              v-model:value="disputeFormData.caseStatus"
              :options="caseStatusOptions"
              placeholder="请选择案件状态"
            />
          </NFormItem>

          <NFormItem label="受理法院/仲裁机构">
            <NInput v-model:value="disputeFormData.courtOrArbitration" placeholder="请输入受理法院或仲裁机构" />
          </NFormItem>

          <NFormItem label="案号">
            <NInput v-model:value="disputeFormData.caseNumber" placeholder="请输入案号" />
          </NFormItem>

          <NFormItem label="开庭日期">
            <NDatePicker v-model:value="disputeFormData.hearingDate" type="date" style="width: 100%" clearable />
          </NFormItem>

          <NFormItem label="经办人">
            <NSpace style="width: 100%">
              <NInput
                :value="disputeFormData.handlerName"
                readonly
                placeholder="点击选择经办人"
                @click="openUserSelector"
              />
              <NButton
                v-if="disputeFormData.handlerId"
                size="small"
                @click="
                  disputeFormData.handlerId = null;
                  disputeFormData.handlerName = '';
                "
              >
                清除
              </NButton>
            </NSpace>
          </NFormItem>

          <NFormItem label="备注">
            <NInput v-model:value="disputeFormData.remark" type="textarea" :rows="2" placeholder="请输入备注" />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="disputeDrawerVisible = false">取消</NButton>
            <NButton type="primary" :loading="disputeSaving" @click="handleSubmitDispute">提交</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 上传证据弹窗 -->
    <NModal
      v-model:show="evidenceModalVisible"
      :mask-closable="false"
      preset="card"
      :title="evidenceModalTitle"
      style="width: 600px"
    >
      <NForm ref="evidenceFormRef" :model="evidenceFormData" :rules="evidenceFormRules" label-placement="top">
        <NFormItem label="证据名称" path="evidenceName">
          <NInput v-model:value="evidenceFormData.evidenceName" placeholder="请输入证据名称" />
        </NFormItem>

        <NFormItem label="证据类型" path="evidenceType">
          <NSelect
            v-model:value="evidenceFormData.evidenceType"
            :options="EVIDENCE_TYPE_OPTIONS"
            placeholder="请选择证据类型"
          />
        </NFormItem>

        <NFormItem label="描述">
          <NInput v-model:value="evidenceFormData.description" type="textarea" :rows="2" placeholder="请输入描述" />
        </NFormItem>

        <NFormItem label="关键证据">
          <NSwitch v-model:value="evidenceFormData.isKeyEvidence" />
        </NFormItem>

        <NFormItem label="上传文件" path="file">
          <NUpload v-model:file-list="uploadFileList" :max="1" :default-upload="false" accept="*">
            <NUploadDragger>
              <div style="padding: 20px 0">
                <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
                <NText>点击或拖拽文件到此处上传</NText>
              </div>
            </NUploadDragger>
          </NUpload>
        </NFormItem>

        <NFormItem label="备注">
          <NInput v-model:value="evidenceFormData.remark" type="textarea" :rows="2" placeholder="请输入备注" />
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="evidenceModalVisible = false">取消</NButton>
          <NButton type="primary" :loading="evidenceSaving" @click="handleSubmitEvidence">提交</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 更新进度弹窗 -->
    <NModal
      v-model:show="progressModalVisible"
      :mask-closable="false"
      preset="card"
      :title="progressModalTitle"
      style="width: 600px"
    >
      <NForm ref="progressFormRef" :model="progressFormData" :rules="progressFormRules" label-placement="top">
        <NFormItem label="案件阶段" path="stage">
          <NSelect v-model:value="progressFormData.stage" :options="caseStageOptions" placeholder="请选择案件阶段" />
        </NFormItem>

        <NFormItem label="进展日期" path="progressDate">
          <NDatePicker v-model:value="progressFormData.progressDate" type="date" style="width: 100%" />
        </NFormItem>

        <NFormItem label="进展内容" path="progressContent">
          <NInput
            v-model:value="progressFormData.progressContent"
            type="textarea"
            :rows="3"
            placeholder="请输入进展内容"
          />
        </NFormItem>

        <NFormItem label="阶段结果">
          <NInput
            v-model:value="progressFormData.progressResult"
            type="textarea"
            :rows="2"
            placeholder="请输入阶段结果"
          />
        </NFormItem>

        <NFormItem label="下一步计划">
          <NInput v-model:value="progressFormData.nextStep" placeholder="请输入下一步计划" />
        </NFormItem>

        <NFormItem label="备注">
          <NInput v-model:value="progressFormData.remark" type="textarea" :rows="2" placeholder="请输入备注" />
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="progressModalVisible = false">取消</NButton>
          <NButton type="primary" :loading="progressSaving" @click="handleSubmitProgress">提交</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 案件详情弹窗 -->
    <NModal v-model:show="detailModalVisible" preset="card" :title="detailModalTitle" style="width: 700px">
      <template v-if="currentDispute">
        <NDescriptions :column="2" label-placement="left" bordered>
          <NDescriptionsItem label="纠纷类型">
            <NTag size="small" :color="{ color: DISPUTE_TYPE_MAP[currentDispute.disputeType]?.color }">
              {{ currentDispute.disputeTypeName }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="案件状态">
            <NTag size="small" :type="DISPUTE_STATUS_MAP[currentDispute.caseStatus]?.type">
              {{ currentDispute.caseStatusName }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="纠纷单号">
            {{ currentDispute.disputeNo || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="当前阶段">
            <template v-if="stageInfo(currentDispute.currentStage)">
              <NProgress
                type="line"
                :percentage="stageInfo(currentDispute.currentStage)!.progress"
                :indicator-text="stageInfo(currentDispute.currentStage)!.label"
                :height="18"
                style="width: 150px"
              />
            </template>
            <template v-else>-</template>
          </NDescriptionsItem>
          <NDescriptionsItem label="涉案金额">
            <NText style="color: #f56c6c; font-weight: 500">
              ¥{{ formatNumber(currentDispute.disputeAmount) || 0 }}
            </NText>
          </NDescriptionsItem>
          <NDescriptionsItem label="受理法院/仲裁机构">
            {{ currentDispute.courtOrArbitration || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="案号">
            {{ currentDispute.caseNumber || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="开庭日期">
            {{ currentDispute.hearingDate?.substring(0, 10) || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="经办人">
            {{ currentDispute.handlerName || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="立案日期">
            {{ currentDispute.filingDate?.substring(0, 10) || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="委托律师">
            {{ currentDispute.lawyer || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="纠纷原因" :span="2">
            {{ currentDispute.disputeReason || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="涉及方" :span="2">
            {{ formatInvolvedParties(currentDispute.involvedParties) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="备注" :span="2">
            {{ currentDispute.remark || '-' }}
          </NDescriptionsItem>
        </NDescriptions>
      </template>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleCloseDetail">关闭</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 经办人选择器：放在弹窗之外（同 ContractRiskTab 的 UserSelector 处理） -->
    <UserSelector ref="userSelectorRef" :limit="1" :z-index="2000" @confirm="handleUserConfirm" />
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
  background: rgb(var(--primary-color) / 0.06);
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
  color: var(--text-2);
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
  color: var(--text-2);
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

<script setup lang="ts">
/**
 * 合同签订前管理Tab组件
 *
 * 功能说明：
 * 1. 意向书管理 - 意向书起草、审批、签署
 * 2. 谈判记录 - 谈判过程、关键条款、谈判结论
 * 3. 审批前置 - 合同审批前的各级审批
 * 4. 模板引用 - 从范本库引用条款
 * 5. 条款审查 - 关键条款审查意见
 * 6. 法务审核 - 法务意见记录
 * 7. 成本测算 - 成本估算、利润分析
 */
import { computed, h, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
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
  NCard as NModalCard,
  NPopconfirm,
  NSelect,
  NSpace,
  NStatistic,
  NStep,
  NSteps,
  NTabPane,
  NTabs,
  NTag,
  NTimeline,
  NTimelineItem,
  NUpload,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormItemRule, SelectOption, UploadCustomRequestOptions } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import {
  AddOutline,
  CheckmarkCircleOutline,
  CloseCircleOutline,
  CreateOutline,
  DocumentTextOutline,
  EyeOutline,
  TimeOutline
} from '@vicons/ionicons5';
import { uploadToHref } from '@/service/api/unified-upload';
import { getLocale } from '@/utils/format';

const props = withDefaults(defineProps<Props>(), {
  intentLetters: () => [],
  negotiationRecords: () => [],
  preApprovals: () => [],
  clauseReviews: () => [],
  legalReviews: () => [],
  costEstimation: () => ({ items: [], totalCost: 0, expectedProfit: 0, profitRate: 0 }),
  templateReferences: () => [],
  editable: false,
  currentStage: 1
});

const emit = defineEmits<{
  (e: 'createIntent', data: IntentFormData): void;
  (e: 'submitIntent', item: IntentLetter): void;
  (e: 'viewIntent', item: IntentLetter): void;
  (e: 'createNegotiation', data: NegotiationFormData): void;
  (e: 'viewNegotiation', item: NegotiationRecord): void;
  (e: 'addCostItem', data: CostFormData): void;
  (e: 'removeCostItem', id: string): void;
  (e: 'saveCostEstimation', data: CostEstimation): void;
}>();

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

// ==================== 类型定义 ====================

/** 意向书状态 */
type IntentStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'signed';

/** 意向书 */
interface IntentLetter {
  id: string;
  intentNo: string;
  title: string;
  partyA: string;
  partyB: string;
  content: string;
  amount?: number;
  status: IntentStatus;
  signDate?: string;
  expireDate?: string;
  attachments?: Array<{ name: string; url: string }>;
  createTime?: string;
  updateTime?: string;
}

/** 谈判记录 */
interface NegotiationRecord {
  id: string;
  title: string;
  negotiationDate: string;
  participants: string[];
  keyPoints: string[];
  conclusion?: string;
  nextStep?: string;
  attachments?: Array<{ name: string; url: string }>;
}

/** 审批前置 */
interface PreSignApproval {
  id: string;
  stage: string;
  stageOrder: number;
  approver: string;
  approveTime?: string;
  status: 'pending' | 'approved' | 'rejected';
  comment?: string;
  attachmentIds?: string[];
}

/** 条款审查 */
interface ClauseReview {
  id: string;
  clauseTitle: string;
  clauseContent: string;
  riskLevel: 'low' | 'medium' | 'high';
  reviewComment: string;
  reviewer: string;
  reviewTime?: string;
}

/** 法务审核 */
interface LegalReview {
  id: string;
  reviewType: string;
  opinion: string;
  riskPoints: string[];
  suggestions: string[];
  reviewer: string;
  reviewTime?: string;
  status: 'pending' | 'approved' | 'rejected';
}

/** 成本项 */
interface CostItem {
  id: string;
  itemName: string;
  amount: number;
  remark?: string;
}

/** 成本测算 */
interface CostEstimation {
  items: CostItem[];
  totalCost: number;
  expectedProfit: number;
  profitRate: number;
  remark?: string;
}

/** 模板引用 */
interface TemplateReference {
  id: string;
  templateName: string;
  templateNo: string;
  clauseContent: string;
  source: string;
  createTime?: string;
}

/** 意向书表单 */
interface IntentFormData {
  title: string;
  partyA: string;
  partyB: string;
  content: string;
  amount?: number;
  signDate?: number;
  expireDate?: number;
  attachmentIds: string[];
}

/** 谈判记录表单 */
interface NegotiationFormData {
  title: string;
  negotiationDate: number;
  participants: string;
  keyPoints: string;
  conclusion: string;
  nextStep: string;
}

/** 成本表单 */
interface CostFormData {
  itemName: string;
  amount: number;
  remark: string;
}

// ==================== 常量定义 ====================

/** 意向书状态映射 */
const INTENT_STATUS_MAP: Record<
  IntentStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  draft: { label: '草稿', type: 'default' },
  pending: { label: '待审批', type: 'warning' },
  approved: { label: '已审批', type: 'success' },
  rejected: { label: '已驳回', type: 'error' },
  signed: { label: '已签署', type: 'info' }
};

/** 审批状态映射 */
const APPROVAL_STATUS_MAP: Record<
  string,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  pending: { label: '待审批', type: 'warning' },
  approved: { label: '已审批', type: 'success' },
  rejected: { label: '已驳回', type: 'error' }
};

/** 风险等级映射 */
const RISK_LEVEL_MAP: Record<string, { label: string; type: 'success' | 'warning' | 'error' }> = {
  low: { label: '低', type: 'success' },
  medium: { label: '中', type: 'warning' },
  high: { label: '高', type: 'error' }
};

/** 阶段进度 */
const STAGE_PROGRESS = [
  { key: 'intent', label: '意向书' },
  { key: 'negotiation', label: '谈判' },
  { key: 'approval', label: '审批前置' },
  { key: 'sign', label: '合同签订' }
];

// ==================== Props & Emits ====================

interface Props {
  /** 合同ID */
  contractId?: string;
  /** 意向书列表 */
  intentLetters?: IntentLetter[];
  /** 谈判记录列表 */
  negotiationRecords?: NegotiationRecord[];
  /** 审批前置列表 */
  preApprovals?: PreSignApproval[];
  /** 条款审查列表 */
  clauseReviews?: ClauseReview[];
  /** 法务审核列表 */
  legalReviews?: LegalReview[];
  /** 成本测算 */
  costEstimation?: CostEstimation;
  /** 模板引用列表 */
  templateReferences?: TemplateReference[];
  /** 是否可编辑 */
  editable?: boolean;
  /** 当前阶段 */
  currentStage?: number;
}

// ==================== 响应式数据 ====================

const message = useMessage();

/** 当前Tab */
const activeTab = ref<string>('intent');

/** 意向书抽屉 */
const intentDrawerVisible = ref(false);
const intentDrawerTitle = ref('新建意向书');
const intentFormRef = ref();
const intentFormData = reactive<IntentFormData>({
  title: '',
  partyA: '',
  partyB: '',
  content: '',
  amount: undefined,
  signDate: undefined,
  expireDate: undefined,
  attachmentIds: []
});

/** 意向书表单验证规则 */
const intentFormRules: Record<string, FormItemRule[]> = {
  title: [{ required: true, message: '请填写标题', trigger: 'blur' }],
  partyA: [{ required: true, message: '请填写甲方', trigger: 'blur' }],
  partyB: [{ required: true, message: '请填写乙方', trigger: 'blur' }],
  content: [{ required: true, message: '请填写内容', trigger: 'blur' }]
};

/** 谈判记录抽屉 */
const negotiationDrawerVisible = ref(false);
const negotiationDrawerTitle = ref('新建谈判记录');
const negotiationFormRef = ref();
const negotiationFormData = reactive<NegotiationFormData>({
  title: '',
  negotiationDate: Date.now(),
  participants: '',
  keyPoints: '',
  conclusion: '',
  nextStep: ''
});

/** 谈判记录表单验证规则 */
const negotiationFormRules: Record<string, FormItemRule[]> = {
  title: [{ required: true, message: '请填写标题', trigger: 'blur' }],
  negotiationDate: [{ required: true, type: 'number', message: '请选择日期', trigger: 'change' }]
};

/** 成本测算抽屉 */
const costDrawerVisible = ref(false);
const costFormData = reactive<CostFormData>({
  itemName: '',
  amount: 0,
  remark: ''
});

/** 详情抽屉 */
const detailDrawerVisible = ref(false);
const detailDrawerTitle = ref('');
const detailType = ref<'intent' | 'negotiation' | 'approval' | 'cost' | 'legal' | 'clause' | 'template'>('intent');
const detailData = ref<Record<string, unknown>>({});

// ==================== 计算属性 ====================

/** 意向书列表表格列 */
const intentColumns = computed<DataTableColumns<IntentLetter>>(() => [
  {
    title: '意向书编号',
    key: 'intentNo',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '标题',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '甲方',
    key: 'partyA',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '乙方',
    key: 'partyB',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '金额',
    key: 'amount',
    width: 120,
    align: 'right',
    render(row) {
      return row.amount ? `¥${row.amount.toLocaleString(getLocale())}` : '-';
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 120,
    align: 'center',
    render(row) {
      const statusInfo = INTENT_STATUS_MAP[row.status];
      return h(NTag, { type: statusInfo.type, size: 'small', round: true }, { default: () => statusInfo.label });
    }
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 140,
    render(row) {
      return row.createTime ? row.createTime.substring(0, 16) : '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 160,
    fixed: 'right',
    render(row) {
      const actions: unknown[] = [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            text: true,
            onClick: () => handleViewIntent(row)
          },
          {
            default: () => '查看',
            icon: () => h(NIcon, { component: EyeOutline, size: 14 })
          }
        )
      ];

      if (row.status === 'draft' && props.editable) {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              text: true,
              onClick: () => handleSubmitIntent(row)
            },
            {
              default: () => '提交',
              icon: () => h(NIcon, { component: CheckmarkCircleOutline, size: 14 })
            }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

/** 谈判记录表格列 */
const negotiationColumns = computed<DataTableColumns<NegotiationRecord>>(() => [
  {
    title: '标题',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '日期',
    key: 'negotiationDate',
    width: 120,
    render(row) {
      return row.negotiationDate.substring(0, 10);
    }
  },
  {
    title: '参与方',
    key: 'participants',
    width: 180,
    ellipsis: { tooltip: true },
    render(row) {
      return row.participants.join(', ');
    }
  },
  {
    title: '关键要点',
    key: 'keyPoints',
    width: 250,
    ellipsis: { tooltip: true },
    render(row) {
      return row.keyPoints.slice(0, 2).join('; ');
    }
  },
  {
    title: '结论',
    key: 'conclusion',
    width: 150,
    ellipsis: { tooltip: true },
    render(row) {
      return row.conclusion || '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render(row) {
      return h(
        NButton,
        {
          size: 'small',
          type: 'primary',
          text: true,
          onClick: () => handleViewNegotiation(row)
        },
        {
          default: () => '查看',
          icon: () => h(NIcon, { component: EyeOutline, size: 14 })
        }
      );
    }
  }
]);

/** 条款审查表格列 */
const clauseColumns = computed<DataTableColumns<ClauseReview>>(() => [
  {
    title: '条款标题',
    key: 'clauseTitle',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '风险等级',
    key: 'riskLevel',
    width: 100,
    align: 'center',
    render(row) {
      const riskInfo = RISK_LEVEL_MAP[row.riskLevel];
      return h(NTag, { type: riskInfo.type, size: 'small' }, { default: () => riskInfo.label });
    }
  },
  {
    title: '审核意见',
    key: 'reviewComment',
    width: 250,
    ellipsis: { tooltip: true }
  },
  {
    title: '审核人',
    key: 'reviewer',
    width: 100,
    render(row) {
      return row.reviewer || '-';
    }
  },
  {
    title: '审核时间',
    key: 'reviewTime',
    width: 140,
    render(row) {
      return row.reviewTime ? row.reviewTime.substring(0, 16) : '-';
    }
  }
]);

/** 法务审核表格列 */
const legalColumns = computed<DataTableColumns<LegalReview>>(() => [
  {
    title: '审核类型',
    key: 'reviewType',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '意见',
    key: 'opinion',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const statusInfo = APPROVAL_STATUS_MAP[row.status];
      return h(NTag, { type: statusInfo.type, size: 'small', round: true }, { default: () => statusInfo.label });
    }
  },
  {
    title: '审核人',
    key: 'reviewer',
    width: 100,
    render(row) {
      return row.reviewer || '-';
    }
  },
  {
    title: '审核时间',
    key: 'reviewTime',
    width: 140,
    render(row) {
      return row.reviewTime ? row.reviewTime.substring(0, 16) : '-';
    }
  }
]);

/** 模板引用表格列 */
const templateColumns = computed<DataTableColumns<TemplateReference>>(() => [
  {
    title: '范本名称',
    key: 'templateName',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '范本编号',
    key: 'templateNo',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '来源',
    key: 'source',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '条款内容',
    key: 'clauseContent',
    width: 300,
    ellipsis: { tooltip: true }
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 140,
    render(row) {
      return row.createTime ? row.createTime.substring(0, 16) : '-';
    }
  }
]);

/** 当前阶段索引 */
const currentStepIndex = computed(() => Math.max(0, props.currentStage - 1));

/** 审批阶段排序 */
const sortedApprovals = computed(() => {
  return [...props.preApprovals].sort((a, b) => a.stageOrder - b.stageOrder);
});

/** 成本项合计 */
const costTotal = computed(() => {
  return props.costEstimation.items.reduce((sum, item) => sum + item.amount, 0);
});

/** 利润率计算 */
const profitRateComputed = computed(() => {
  if (costTotal.value === 0) return 0;
  return ((props.costEstimation.expectedProfit / costTotal.value) * 100).toFixed(2);
});

// ==================== 方法 ====================

/** 打开新建意向书抽屉 */
function openIntentDrawer() {
  resetIntentForm();
  intentDrawerTitle.value = '新建意向书';
  intentDrawerVisible.value = true;
}

/** 重置意向书表单 */
function resetIntentForm() {
  intentFormData.title = '';
  intentFormData.partyA = '';
  intentFormData.partyB = '';
  intentFormData.content = '';
  intentFormData.amount = undefined;
  intentFormData.signDate = undefined;
  intentFormData.expireDate = undefined;
  intentFormData.attachmentIds = [];
}

/** 提交意向书申请 */
function handleSubmitIntentForm() {
  intentFormRef.value?.validate((errors: unknown) => {
    if (errors) {
      message.error('请填写所有必填项');
      return;
    }

    emit('createIntent', { ...intentFormData });
    intentDrawerVisible.value = false;
    message.success('意向书创建成功');
    resetIntentForm();
  });
}

/** 提交意向书 */
function handleSubmitIntent(item: IntentLetter) {
  emit('submitIntent', item);
}

/** 查看意向书详情 */
function handleViewIntent(item: IntentLetter) {
  detailType.value = 'intent';
  detailDrawerTitle.value = `意向书：${item.intentNo}`;
  detailData.value = item;
  detailDrawerVisible.value = true;
}

/** 打开新建谈判记录抽屉 */
function openNegotiationDrawer() {
  resetNegotiationForm();
  negotiationDrawerTitle.value = '新建谈判记录';
  negotiationDrawerVisible.value = true;
}

/** 重置谈判记录表单 */
function resetNegotiationForm() {
  negotiationFormData.title = '';
  negotiationFormData.negotiationDate = Date.now();
  negotiationFormData.participants = '';
  negotiationFormData.keyPoints = '';
  negotiationFormData.conclusion = '';
  negotiationFormData.nextStep = '';
}

/** 提交谈判记录 */
function handleSubmitNegotiationForm() {
  negotiationFormRef.value?.validate((errors: unknown) => {
    if (errors) {
      message.error('请填写所有必填项');
      return;
    }

    const data: NegotiationFormData = {
      ...negotiationFormData,
      participants: negotiationFormData.participants,
      keyPoints: negotiationFormData.keyPoints
    };

    emit('createNegotiation', data);
    negotiationDrawerVisible.value = false;
    message.success('谈判记录创建成功');
    resetNegotiationForm();
  });
}

/** 查看谈判记录详情 */
function handleViewNegotiation(item: NegotiationRecord) {
  detailType.value = 'negotiation';
  detailDrawerTitle.value = `谈判记录：${item.title}`;
  detailData.value = item;
  detailDrawerVisible.value = true;
}

/** 添加成本项 */
function handleAddCostItem() {
  if (!costFormData.itemName || costFormData.amount <= 0) {
    message.warning('请填写成本项名称和金额');
    return;
  }

  emit('addCostItem', { ...costFormData });
  costFormData.itemName = '';
  costFormData.amount = 0;
  costFormData.remark = '';
  message.success('成本项已添加');
}

/** 删除成本项 */
function handleRemoveCostItem(id: string) {
  emit('removeCostItem', id);
}

/** 打开成本测算抽屉 */
function openCostDrawer() {
  costDrawerVisible.value = true;
}

/** 查看条款审查详情 */
function handleViewClause(item: ClauseReview) {
  detailType.value = 'clause';
  detailDrawerTitle.value = `条款审查：${item.clauseTitle}`;
  detailData.value = item;
  detailDrawerVisible.value = true;
}

/** 查看法务审核详情 */
function handleViewLegal(item: LegalReview) {
  detailType.value = 'legal';
  detailDrawerTitle.value = `法务审核：${item.reviewType}`;
  detailData.value = item;
  detailDrawerVisible.value = true;
}

/** 查看模板详情 */
function handleViewTemplate(item: TemplateReference) {
  detailType.value = 'template';
  detailDrawerTitle.value = `范本：${item.templateName}`;
  detailData.value = item;
  detailDrawerVisible.value = true;
}

/** 意向书上传变化 */
function handleIntentUploadChange(options: { fileList: unknown[] }) {
  intentFormData.attachmentIds = options.fileList.map((f: unknown) => (f as { id: string }).id);
}

/**
 * 意向书附件上传（20261123-chenweihua）
 * 原 action="/api/upload" 是前端臆造地址（后端无此路由，一直 404）。
 * 改走统一入口后，把返回的文件主键写回文件对象，供 @change 收集 attachmentIds。
 */
async function handleIntentCustomRequest(options: UploadCustomRequestOptions) {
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
    console.error('[ContractPreSignTab] 意向书附件上传失败:', error);
    message.error((error as Error)?.message || '上传失败');
    options.onError();
  }
}

/** 关闭意向书抽屉 */
function handleCloseIntentDrawer() {
  intentDrawerVisible.value = false;
  resetIntentForm();
}

/** 关闭谈判记录抽屉 */
function handleCloseNegotiationDrawer() {
  negotiationDrawerVisible.value = false;
  resetNegotiationForm();
}
</script>

<template>
  <div class="contract-presign-tab">
    <!-- Stage Progress -->
    <NCard :bordered="false" class="stage-card">
      <NSteps :current="currentStepIndex" size="small">
        <NStep v-for="stage in STAGE_PROGRESS" :key="stage.key" :title="stage.label" />
      </NSteps>
    </NCard>

    <!-- Main Tabs -->
    <NCard :bordered="false" class="main-card">
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- Intent Letter Tab -->
        <NTabPane name="intent" tab="意向书">
          <div class="tab-content">
            <!-- Action Bar -->
            <div class="action-bar">
              <div class="action-bar__left">
                <NAlert type="info" :show-icon="false" :bordered="false">{{ intentLetters.length }} 份意向书</NAlert>
              </div>
              <div class="action-bar__right">
                <NButton v-if="editable" type="primary" @click="openIntentDrawer">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  新建意向书
                </NButton>
              </div>
            </div>

            <!-- Intent List -->
            <NDataTable
              :columns="intentColumns"
              :data="intentLetters"
              :pagination="false"
              :row-key="(row: IntentLetter) => row.id"
              size="small"
              striped
              :scroll-x="1200"
            />

            <NEmpty v-if="intentLetters.length === 0" description="暂无意向书" class="empty-state">
              <template #icon>
                <NIcon :component="DocumentTextOutline" :size="48" aria-hidden="true" />
              </template>
              <template #extra>
                <NButton v-if="editable" type="primary" size="small" @click="openIntentDrawer">
                  新建第一份意向书
                </NButton>
              </template>
            </NEmpty>
          </div>
        </NTabPane>

        <!-- Negotiation Records Tab -->
        <NTabPane name="negotiation" tab="谈判记录">
          <div class="tab-content">
            <!-- Action Bar -->
            <div class="action-bar">
              <div class="action-bar__left">
                <NAlert type="info" :show-icon="false" :bordered="false">
                  {{ negotiationRecords.length }} 条谈判记录
                </NAlert>
              </div>
              <div class="action-bar__right">
                <NButton v-if="editable" type="primary" @click="openNegotiationDrawer">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  新建记录
                </NButton>
              </div>
            </div>

            <!-- Negotiation List -->
            <NDataTable
              :columns="negotiationColumns"
              :data="negotiationRecords"
              :pagination="false"
              :row-key="(row: NegotiationRecord) => row.id"
              size="small"
              striped
              :scroll-x="1200"
            />

            <NEmpty v-if="negotiationRecords.length === 0" description="暂无谈判记录" class="empty-state">
              <template #icon>
                <NIcon :component="CreateOutline" :size="48" aria-hidden="true" />
              </template>
              <template #extra>
                <NButton v-if="editable" type="primary" size="small" @click="openNegotiationDrawer">
                  新建第一条记录
                </NButton>
              </template>
            </NEmpty>
          </div>
        </NTabPane>

        <!-- Pre-Approval Tab -->
        <NTabPane name="approval" tab="审批前置">
          <div class="tab-content">
            <!-- Approval Flow -->
            <NCard title="审批流程" :bordered="false" class="flow-card">
              <NTimeline>
                <NTimelineItem
                  v-for="approval in sortedApprovals"
                  :key="approval.id"
                  :type="
                    approval.status === 'approved' ? 'success' : approval.status === 'rejected' ? 'error' : 'warning'
                  "
                  :title="approval.stage"
                  :content="`审批人：${approval.approver}`"
                >
                  <template #icon>
                    <NIcon
                      :component="
                        approval.status === 'approved'
                          ? CheckmarkCircleOutline
                          : approval.status === 'rejected'
                            ? CloseCircleOutline
                            : TimeOutline
                      "
                      :size="20"
                      aria-hidden="true"
                    />
                  </template>
                  <div class="approval-detail">
                    <NTag :type="APPROVAL_STATUS_MAP[approval.status].type" size="small" round>
                      {{ APPROVAL_STATUS_MAP[approval.status].label }}
                    </NTag>
                    <span v-if="approval.approveTime" class="approval-time">
                      {{ approval.approveTime }}
                    </span>
                    <p v-if="approval.comment" class="approval-comment">
                      {{ approval.comment }}
                    </p>
                  </div>
                </NTimelineItem>
              </NTimeline>

              <NEmpty v-if="sortedApprovals.length === 0" description="暂无审批记录" />
            </NCard>
          </div>
        </NTabPane>

        <!-- Cost Estimation Tab -->
        <NTabPane name="cost" tab="成本测算">
          <div class="tab-content">
            <!-- Cost Summary -->
            <NGrid :cols="3" :x-gap="16" :y-gap="16" class="cost-summary">
              <NGi>
                <NCard size="small" :bordered="false" class="stat-card stat-card--cost">
                  <NStatistic label="总成本">
                    <template #prefix>¥</template>
                    {{ formatNumber(costTotal) }}
                  </NStatistic>
                </NCard>
              </NGi>
              <NGi>
                <NCard size="small" :bordered="false" class="stat-card stat-card--profit">
                  <NStatistic label="预期利润">
                    <template #prefix>¥</template>
                    {{ formatNumber(costEstimation.expectedProfit) }}
                  </NStatistic>
                </NCard>
              </NGi>
              <NGi>
                <NCard size="small" :bordered="false" class="stat-card stat-card--rate">
                  <NStatistic label="利润率">
                    <template #suffix>%</template>
                    {{ profitRateComputed }}
                  </NStatistic>
                </NCard>
              </NGi>
            </NGrid>

            <!-- Cost Items -->
            <NCard title="成本明细" :bordered="false" class="cost-items-card">
              <template #header-extra>
                <NButton v-if="editable" type="primary" size="small" @click="openCostDrawer">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  添加明细
                </NButton>
              </template>

              <NDataTable
                :columns="[
                  { title: '项目名称', key: 'itemName', width: 200 },
                  {
                    title: '金额',
                    key: 'amount',
                    width: 150,
                    align: 'right',
                    render: row => `¥${row.amount.toLocaleString(getLocale())}`
                  },
                  { title: '备注', key: 'remark', ellipsis: { tooltip: true } },
                  {
                    title: '操作',
                    key: 'actions',
                    width: 100,
                    render(row: CostItem) {
                      if (!editable) return '-';
                      return h(
                        NPopconfirm,
                        {
                          onPositiveClick: () => handleRemoveCostItem(row.id)
                        },
                        {
                          trigger: () =>
                            h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '删除' }),
                          default: () => '确认删除？'
                        }
                      );
                    }
                  }
                ]"
                :data="costEstimation.items"
                :pagination="false"
                :row-key="(row: CostItem) => row.id"
                size="small"
                striped
              />

              <NEmpty v-if="costEstimation.items.length === 0" description="暂无成本明细" />
            </NCard>
          </div>
        </NTabPane>

        <!-- Clause Review Tab -->
        <NTabPane name="clause" tab="条款审查">
          <div class="tab-content">
            <NDataTable
              :columns="clauseColumns"
              :data="clauseReviews"
              :pagination="false"
              :row-key="(row: ClauseReview) => row.id"
              size="small"
              striped
              :scroll-x="900"
              @row-click="(row: ClauseReview) => handleViewClause(row)"
            />

            <NEmpty v-if="clauseReviews.length === 0" description="暂无条款审查记录" />
          </div>
        </NTabPane>

        <!-- Legal Review Tab -->
        <NTabPane name="legal" tab="法务审核">
          <div class="tab-content">
            <NDataTable
              :columns="legalColumns"
              :data="legalReviews"
              :pagination="false"
              :row-key="(row: LegalReview) => row.id"
              size="small"
              striped
              :scroll-x="900"
              @row-click="(row: LegalReview) => handleViewLegal(row)"
            />

            <NEmpty v-if="legalReviews.length === 0" description="暂无法务审核记录" />
          </div>
        </NTabPane>

        <!-- Template Reference Tab -->
        <NTabPane name="template" tab="范本引用">
          <div class="tab-content">
            <NDataTable
              :columns="templateColumns"
              :data="templateReferences"
              :pagination="false"
              :row-key="(row: TemplateReference) => row.id"
              size="small"
              striped
              :scroll-x="1000"
              @row-click="(row: TemplateReference) => handleViewTemplate(row)"
            />

            <NEmpty v-if="templateReferences.length === 0" description="暂无范本引用" />
          </div>
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- Intent Letter Drawer -->
    <NDrawer v-model:show="intentDrawerVisible" :width="560" @close="handleCloseIntentDrawer">
      <NDrawerContent :title="intentDrawerTitle" closable>
        <template #header>
          <div class="drawer-header">
            <span>{{ intentDrawerTitle }}</span>
          </div>
        </template>

        <NForm
          ref="intentFormRef"
          :model="intentFormData"
          :rules="intentFormRules"
          label-placement="top"
          require-mark-placement="right-hanging"
        >
          <NFormItem label="标题" path="title">
            <NInput v-model:value="intentFormData.title" placeholder="请输入标题" maxlength="100" show-count />
          </NFormItem>

          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="甲方" path="partyA">
                <NInput v-model:value="intentFormData.partyA" placeholder="请输入甲方" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="乙方" path="partyB">
                <NInput v-model:value="intentFormData.partyB" placeholder="请输入乙方" />
              </NFormItem>
            </NGi>
          </NGrid>

          <NFormItem label="金额">
            <NInputNumber
              v-model:value="intentFormData.amount"
              :min="0"
              :precision="2"
              placeholder="请输入金额"
              style="width: 100%"
            >
              <template #prefix>¥</template>
            </NInputNumber>
          </NFormItem>

          <NFormItem label="内容" path="content">
            <NInput
              v-model:value="intentFormData.content"
              type="textarea"
              placeholder="请输入内容"
              :rows="4"
              maxlength="2000"
              show-count
            />
          </NFormItem>

          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="签署日期">
                <NDatePicker v-model:value="intentFormData.signDate" type="date" style="width: 100%" clearable />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="到期日期">
                <NDatePicker v-model:value="intentFormData.expireDate" type="date" style="width: 100%" clearable />
              </NFormItem>
            </NGi>
          </NGrid>

          <NFormItem label="附件">
            <NUpload :custom-request="handleIntentCustomRequest" @change="handleIntentUploadChange">
              <NButton>上传文件</NButton>
            </NUpload>
          </NFormItem>
        </NForm>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="handleCloseIntentDrawer">取消</NButton>
              <NButton type="primary" @click="handleSubmitIntentForm">提交</NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Negotiation Record Drawer -->
    <NDrawer v-model:show="negotiationDrawerVisible" :width="560" @close="handleCloseNegotiationDrawer">
      <NDrawerContent :title="negotiationDrawerTitle" closable>
        <template #header>
          <div class="drawer-header">
            <span>{{ negotiationDrawerTitle }}</span>
          </div>
        </template>

        <NForm
          ref="negotiationFormRef"
          :model="negotiationFormData"
          :rules="negotiationFormRules"
          label-placement="top"
          require-mark-placement="right-hanging"
        >
          <NFormItem label="标题" path="title">
            <NInput v-model:value="negotiationFormData.title" placeholder="请输入标题" maxlength="100" show-count />
          </NFormItem>

          <NFormItem label="谈判日期" path="negotiationDate">
            <NDatePicker
              v-model:value="negotiationFormData.negotiationDate"
              type="date"
              style="width: 100%"
              clearable
            />
          </NFormItem>

          <NFormItem label="参与人">
            <NInput
              v-model:value="negotiationFormData.participants"
              type="textarea"
              placeholder="请输入参与人姓名（每行一个）"
              :rows="2"
            />
          </NFormItem>

          <NFormItem label="要点">
            <NInput
              v-model:value="negotiationFormData.keyPoints"
              type="textarea"
              placeholder="请输入谈判要点"
              :rows="3"
            />
          </NFormItem>

          <NFormItem label="结论">
            <NInput
              v-model:value="negotiationFormData.conclusion"
              type="textarea"
              placeholder="请输入谈判结论"
              :rows="2"
            />
          </NFormItem>

          <NFormItem label="下一步">
            <NInput
              v-model:value="negotiationFormData.nextStep"
              type="textarea"
              placeholder="请输入下一步计划"
              :rows="2"
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="handleCloseNegotiationDrawer">取消</NButton>
              <NButton type="primary" @click="handleSubmitNegotiationForm">提交</NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Cost Item Drawer -->
    <NDrawer v-model:show="costDrawerVisible" :width="400" placement="right">
      <NDrawerContent title="添加成本项" closable>
        <NForm :model="costFormData" label-placement="top">
          <NFormItem label="项目名称">
            <NInput v-model:value="costFormData.itemName" placeholder="请输入项目名称" />
          </NFormItem>

          <NFormItem label="金额">
            <NInputNumber
              v-model:value="costFormData.amount"
              :min="0"
              :precision="2"
              placeholder="请输入金额"
              style="width: 100%"
            >
              <template #prefix>¥</template>
            </NInputNumber>
          </NFormItem>

          <NFormItem label="备注">
            <NInput v-model:value="costFormData.remark" type="textarea" placeholder="请输入备注" :rows="2" />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="costDrawerVisible = false">取消</NButton>
            <NButton type="primary" @click="handleAddCostItem">添加</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Detail Drawer -->
    <NDrawer v-model:show="detailDrawerVisible" :width="600" placement="right">
      <NDrawerContent :title="detailDrawerTitle" closable>
        <!-- Intent Detail -->
        <template v-if="detailType === 'intent'">
          <NDescriptions :column="1" label-placement="left" bordered>
            <NDescriptionsItem label="意向书编号">{{ (detailData as IntentLetter).intentNo }}</NDescriptionsItem>
            <NDescriptionsItem label="标题">{{ (detailData as IntentLetter).title }}</NDescriptionsItem>
            <NDescriptionsItem label="甲方">{{ (detailData as IntentLetter).partyA }}</NDescriptionsItem>
            <NDescriptionsItem label="乙方">{{ (detailData as IntentLetter).partyB }}</NDescriptionsItem>
            <NDescriptionsItem label="金额">
              {{ (detailData as IntentLetter).amount ? `¥${formatNumber((detailData as IntentLetter).amount!)}` : '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="状态">
              <NTag :type="INTENT_STATUS_MAP[(detailData as IntentLetter).status].type" round>
                {{ INTENT_STATUS_MAP[(detailData as IntentLetter).status].label }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="内容">{{ (detailData as IntentLetter).content }}</NDescriptionsItem>
            <NDescriptionsItem label="签署日期">{{ (detailData as IntentLetter).signDate || '-' }}</NDescriptionsItem>
            <NDescriptionsItem label="到期日期">
              {{ (detailData as IntentLetter).expireDate || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="创建时间">
              {{ (detailData as IntentLetter).createTime || '-' }}
            </NDescriptionsItem>
          </NDescriptions>
        </template>

        <!-- Negotiation Detail -->
        <template v-if="detailType === 'negotiation'">
          <NDescriptions :column="1" label-placement="left" bordered>
            <NDescriptionsItem label="标题">{{ (detailData as NegotiationRecord).title }}</NDescriptionsItem>
            <NDescriptionsItem label="日期">{{ (detailData as NegotiationRecord).negotiationDate }}</NDescriptionsItem>
            <NDescriptionsItem label="参与人">
              {{ (detailData as NegotiationRecord).participants.join(', ') }}
            </NDescriptionsItem>
            <NDescriptionsItem label="要点">
              <ul style="margin: 0; padding-left: 20px">
                <li v-for="(point, index) in (detailData as NegotiationRecord).keyPoints" :key="index">{{ point }}</li>
              </ul>
            </NDescriptionsItem>
            <NDescriptionsItem label="结论">
              {{ (detailData as NegotiationRecord).conclusion || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="下一步">
              {{ (detailData as NegotiationRecord).nextStep || '-' }}
            </NDescriptionsItem>
          </NDescriptions>
        </template>

        <!-- Clause Review Detail -->
        <template v-if="detailType === 'clause'">
          <NDescriptions :column="1" label-placement="left" bordered>
            <NDescriptionsItem label="条款标题">{{ (detailData as ClauseReview).clauseTitle }}</NDescriptionsItem>
            <NDescriptionsItem label="风险等级">
              <NTag :type="RISK_LEVEL_MAP[(detailData as ClauseReview).riskLevel].type">
                {{ RISK_LEVEL_MAP[(detailData as ClauseReview).riskLevel].label }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="条款内容">
              {{ (detailData as ClauseReview).clauseContent }}
            </NDescriptionsItem>
            <NDescriptionsItem label="审查意见">
              {{ (detailData as ClauseReview).reviewComment }}
            </NDescriptionsItem>
            <NDescriptionsItem label="审查人">{{ (detailData as ClauseReview).reviewer }}</NDescriptionsItem>
            <NDescriptionsItem label="审查时间">
              {{ (detailData as ClauseReview).reviewTime || '-' }}
            </NDescriptionsItem>
          </NDescriptions>
        </template>

        <!-- Legal Review Detail -->
        <template v-if="detailType === 'legal'">
          <NDescriptions :column="1" label-placement="left" bordered>
            <NDescriptionsItem label="审查类型">{{ (detailData as LegalReview).reviewType }}</NDescriptionsItem>
            <NDescriptionsItem label="意见">{{ (detailData as LegalReview).opinion }}</NDescriptionsItem>
            <NDescriptionsItem label="状态">
              <NTag :type="APPROVAL_STATUS_MAP[(detailData as LegalReview).status].type" round>
                {{ APPROVAL_STATUS_MAP[(detailData as LegalReview).status].label }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="风险点">
              <ul style="margin: 0; padding-left: 20px">
                <li v-for="(point, index) in (detailData as LegalReview).riskPoints" :key="index">{{ point }}</li>
              </ul>
            </NDescriptionsItem>
            <NDescriptionsItem label="建议">
              <ul style="margin: 0; padding-left: 20px">
                <li v-for="(suggestion, index) in (detailData as LegalReview).suggestions" :key="index">
                  {{ suggestion }}
                </li>
              </ul>
            </NDescriptionsItem>
            <NDescriptionsItem label="审查人">{{ (detailData as LegalReview).reviewer }}</NDescriptionsItem>
            <NDescriptionsItem label="审查时间">
              {{ (detailData as LegalReview).reviewTime || '-' }}
            </NDescriptionsItem>
          </NDescriptions>
        </template>

        <!-- Template Reference Detail -->
        <template v-if="detailType === 'template'">
          <NDescriptions :column="1" label-placement="left" bordered>
            <NDescriptionsItem label="范本名称">
              {{ (detailData as TemplateReference).templateName }}
            </NDescriptionsItem>
            <NDescriptionsItem label="范本编号">
              {{ (detailData as TemplateReference).templateNo }}
            </NDescriptionsItem>
            <NDescriptionsItem label="来源">{{ (detailData as TemplateReference).source }}</NDescriptionsItem>
            <NDescriptionsItem label="条款内容">
              {{ (detailData as TemplateReference).clauseContent }}
            </NDescriptionsItem>
            <NDescriptionsItem label="创建时间">
              {{ (detailData as TemplateReference).createTime || '-' }}
            </NDescriptionsItem>
          </NDescriptions>
        </template>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="detailDrawerVisible = false">关闭</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.contract-presign-tab {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* Stage Card */
.stage-card {
  border-radius: 8px;
  background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
}

/* Main Card */
.main-card {
  border-radius: 8px;
  flex: 1;
}

/* Tab Content */
.tab-content {
  min-height: 300px;
}

/* Action Bar */
.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 0 4px;
}

.action-bar__left {
  flex: 1;
}

.action-bar__right {
  flex-shrink: 0;
}

/* Empty State */
.empty-state {
  padding: 48px 0;
}

/* Flow Card */
.flow-card {
  margin-bottom: 16px;
}

.approval-detail {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}

.approval-time {
  font-size: 12px;
  color: var(--text-3);
}

.approval-comment {
  margin: 0;
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.5;
}

/* Cost Summary */
.cost-summary {
  margin-bottom: 16px;
}

.stat-card {
  text-align: center;
}

.stat-card--cost {
  background: linear-gradient(135deg, #fff9e6 0%, #fff3cc 100%);
  border-left: 3px solid #e6a23c;
}

.stat-card--profit {
  background: linear-gradient(135deg, #e6f7e9 0%, #d4edda 100%);
  border-left: 3px solid #67c23a;
}

.stat-card--rate {
  background: linear-gradient(135deg, #e8f4fd 0%, #d0e8fc 100%);
  border-left: 3px solid rgb(var(--primary-color));
}

/* Cost Items Card */
.cost-items-card {
  border-radius: 8px;
}

/* Drawer Header */
.drawer-header {
  display: flex;
  align-items: center;
  font-weight: 600;
}

/* Drawer Footer */
.drawer-footer {
  padding: 16px;
  border-top: 1px solid var(--line-color);
}

/* Deep styles */
:deep(.n-card-header) {
  padding-bottom: 12px;
}

:deep(.n-descriptions-table) {
  font-size: 14px;
}

:deep(.n-statistic .n-statistic-value) {
  font-size: 24px;
  font-weight: 600;
}

:deep(.n-data-table tr) {
  cursor: pointer;
}
</style>

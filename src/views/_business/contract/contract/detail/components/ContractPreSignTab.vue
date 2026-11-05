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
import type { DataTableColumns, FormItemRule, SelectOption } from 'naive-ui';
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
import { getAuthorization } from '@/service/request/shared';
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
  draft: { label: 'Draft', type: 'default' },
  pending: { label: 'Pending Approval', type: 'warning' },
  approved: { label: 'Approved', type: 'success' },
  rejected: { label: 'Rejected', type: 'error' },
  signed: { label: 'Signed', type: 'info' }
};

/** 审批状态映射 */
const APPROVAL_STATUS_MAP: Record<
  string,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  pending: { label: 'Pending', type: 'warning' },
  approved: { label: 'Approved', type: 'success' },
  rejected: { label: 'Rejected', type: 'error' }
};

/** 风险等级映射 */
const RISK_LEVEL_MAP: Record<string, { label: string; type: 'success' | 'warning' | 'error' }> = {
  low: { label: 'Low', type: 'success' },
  medium: { label: 'Medium', type: 'warning' },
  high: { label: 'High', type: 'error' }
};

/** 阶段进度 */
const STAGE_PROGRESS = [
  { key: 'intent', label: 'Letter of Intent' },
  { key: 'negotiation', label: 'Negotiation' },
  { key: 'approval', label: 'Pre-approval' },
  { key: 'sign', label: 'Contract Signing' }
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
const intentDrawerTitle = ref('New Letter of Intent');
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
  title: [{ required: true, message: 'Please enter title', trigger: 'blur' }],
  partyA: [{ required: true, message: 'Please enter Party A', trigger: 'blur' }],
  partyB: [{ required: true, message: 'Please enter Party B', trigger: 'blur' }],
  content: [{ required: true, message: 'Please enter content', trigger: 'blur' }]
};

/** 谈判记录抽屉 */
const negotiationDrawerVisible = ref(false);
const negotiationDrawerTitle = ref('New Negotiation Record');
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
  title: [{ required: true, message: 'Please enter title', trigger: 'blur' }],
  negotiationDate: [{ required: true, type: 'number', message: 'Please select date', trigger: 'change' }]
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
    title: 'Intent No.',
    key: 'intentNo',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Title',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Party A',
    key: 'partyA',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Party B',
    key: 'partyB',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Amount',
    key: 'amount',
    width: 120,
    align: 'right',
    render(row) {
      return row.amount ? `¥${row.amount.toLocaleString(getLocale())}` : '-';
    }
  },
  {
    title: 'Status',
    key: 'status',
    width: 120,
    align: 'center',
    render(row) {
      const statusInfo = INTENT_STATUS_MAP[row.status];
      return h(NTag, { type: statusInfo.type, size: 'small', round: true }, { default: () => statusInfo.label });
    }
  },
  {
    title: 'Create Time',
    key: 'createTime',
    width: 140,
    render(row) {
      return row.createTime ? row.createTime.substring(0, 16) : '-';
    }
  },
  {
    title: 'Actions',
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
            default: () => 'View',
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
              default: () => 'Submit',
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
    title: 'Title',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Date',
    key: 'negotiationDate',
    width: 120,
    render(row) {
      return row.negotiationDate.substring(0, 10);
    }
  },
  {
    title: 'Participants',
    key: 'participants',
    width: 180,
    ellipsis: { tooltip: true },
    render(row) {
      return row.participants.join(', ');
    }
  },
  {
    title: 'Key Points',
    key: 'keyPoints',
    width: 250,
    ellipsis: { tooltip: true },
    render(row) {
      return row.keyPoints.slice(0, 2).join('; ');
    }
  },
  {
    title: 'Conclusion',
    key: 'conclusion',
    width: 150,
    ellipsis: { tooltip: true },
    render(row) {
      return row.conclusion || '-';
    }
  },
  {
    title: 'Actions',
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
          default: () => 'View',
          icon: () => h(NIcon, { component: EyeOutline, size: 14 })
        }
      );
    }
  }
]);

/** 条款审查表格列 */
const clauseColumns = computed<DataTableColumns<ClauseReview>>(() => [
  {
    title: 'Clause Title',
    key: 'clauseTitle',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Risk Level',
    key: 'riskLevel',
    width: 100,
    align: 'center',
    render(row) {
      const riskInfo = RISK_LEVEL_MAP[row.riskLevel];
      return h(NTag, { type: riskInfo.type, size: 'small' }, { default: () => riskInfo.label });
    }
  },
  {
    title: 'Review Comment',
    key: 'reviewComment',
    width: 250,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Reviewer',
    key: 'reviewer',
    width: 100,
    render(row) {
      return row.reviewer || '-';
    }
  },
  {
    title: 'Review Time',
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
    title: 'Review Type',
    key: 'reviewType',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Opinion',
    key: 'opinion',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Status',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const statusInfo = APPROVAL_STATUS_MAP[row.status];
      return h(NTag, { type: statusInfo.type, size: 'small', round: true }, { default: () => statusInfo.label });
    }
  },
  {
    title: 'Reviewer',
    key: 'reviewer',
    width: 100,
    render(row) {
      return row.reviewer || '-';
    }
  },
  {
    title: 'Review Time',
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
    title: 'Template Name',
    key: 'templateName',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Template No.',
    key: 'templateNo',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Source',
    key: 'source',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Clause Content',
    key: 'clauseContent',
    width: 300,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Create Time',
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
  intentDrawerTitle.value = 'New Letter of Intent';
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
      message.error('Please fill in all required fields');
      return;
    }

    emit('createIntent', { ...intentFormData });
    intentDrawerVisible.value = false;
    message.success('Letter of intent created successfully');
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
  detailDrawerTitle.value = `Intent Letter: ${item.intentNo}`;
  detailData.value = item;
  detailDrawerVisible.value = true;
}

/** 打开新建谈判记录抽屉 */
function openNegotiationDrawer() {
  resetNegotiationForm();
  negotiationDrawerTitle.value = 'New Negotiation Record';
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
      message.error('Please fill in all required fields');
      return;
    }

    const data: NegotiationFormData = {
      ...negotiationFormData,
      participants: negotiationFormData.participants,
      keyPoints: negotiationFormData.keyPoints
    };

    emit('createNegotiation', data);
    negotiationDrawerVisible.value = false;
    message.success('Negotiation record created successfully');
    resetNegotiationForm();
  });
}

/** 查看谈判记录详情 */
function handleViewNegotiation(item: NegotiationRecord) {
  detailType.value = 'negotiation';
  detailDrawerTitle.value = `Negotiation Record: ${item.title}`;
  detailData.value = item;
  detailDrawerVisible.value = true;
}

/** 添加成本项 */
function handleAddCostItem() {
  if (!costFormData.itemName || costFormData.amount <= 0) {
    message.warning('Please enter cost item name and amount');
    return;
  }

  emit('addCostItem', { ...costFormData });
  costFormData.itemName = '';
  costFormData.amount = 0;
  costFormData.remark = '';
  message.success('Cost item added');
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
  detailDrawerTitle.value = `Clause Review: ${item.clauseTitle}`;
  detailData.value = item;
  detailDrawerVisible.value = true;
}

/** 查看法务审核详情 */
function handleViewLegal(item: LegalReview) {
  detailType.value = 'legal';
  detailDrawerTitle.value = `Legal Review: ${item.reviewType}`;
  detailData.value = item;
  detailDrawerVisible.value = true;
}

/** 查看模板详情 */
function handleViewTemplate(item: TemplateReference) {
  detailType.value = 'template';
  detailDrawerTitle.value = `Template: ${item.templateName}`;
  detailData.value = item;
  detailDrawerVisible.value = true;
}

/** 意向书上传变化 */
function handleIntentUploadChange(options: { fileList: unknown[] }) {
  intentFormData.attachmentIds = options.fileList.map((f: unknown) => (f as { id: string }).id);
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
        <NTabPane name="intent" tab="Letter of Intent">
          <div class="tab-content">
            <!-- Action Bar -->
            <div class="action-bar">
              <div class="action-bar__left">
                <NAlert type="info" :show-icon="false" :bordered="false">
                  {{ intentLetters.length }} Letter(s) of Intent
                </NAlert>
              </div>
              <div class="action-bar__right">
                <NButton v-if="editable" type="primary" @click="openIntentDrawer">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  New Intent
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

            <NEmpty v-if="intentLetters.length === 0" description="No Letter of Intent" class="empty-state">
              <template #icon>
                <NIcon :component="DocumentTextOutline" :size="48" aria-hidden="true" />
              </template>
              <template #extra>
                <NButton v-if="editable" type="primary" size="small" @click="openIntentDrawer">
                  Create First Intent
                </NButton>
              </template>
            </NEmpty>
          </div>
        </NTabPane>

        <!-- Negotiation Records Tab -->
        <NTabPane name="negotiation" tab="Negotiation Records">
          <div class="tab-content">
            <!-- Action Bar -->
            <div class="action-bar">
              <div class="action-bar__left">
                <NAlert type="info" :show-icon="false" :bordered="false">
                  {{ negotiationRecords.length }} Negotiation Record(s)
                </NAlert>
              </div>
              <div class="action-bar__right">
                <NButton v-if="editable" type="primary" @click="openNegotiationDrawer">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  New Record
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

            <NEmpty v-if="negotiationRecords.length === 0" description="No Negotiation Records" class="empty-state">
              <template #icon>
                <NIcon :component="CreateOutline" :size="48" aria-hidden="true" />
              </template>
              <template #extra>
                <NButton v-if="editable" type="primary" size="small" @click="openNegotiationDrawer">
                  Create First Record
                </NButton>
              </template>
            </NEmpty>
          </div>
        </NTabPane>

        <!-- Pre-Approval Tab -->
        <NTabPane name="approval" tab="Pre-Approval">
          <div class="tab-content">
            <!-- Approval Flow -->
            <NCard title="Approval Flow" :bordered="false" class="flow-card">
              <NTimeline>
                <NTimelineItem
                  v-for="approval in sortedApprovals"
                  :key="approval.id"
                  :type="
                    approval.status === 'approved' ? 'success' : approval.status === 'rejected' ? 'error' : 'warning'
                  "
                  :title="approval.stage"
                  :content="`Approver: ${approval.approver}`"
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

              <NEmpty v-if="sortedApprovals.length === 0" description="No approval records" />
            </NCard>
          </div>
        </NTabPane>

        <!-- Cost Estimation Tab -->
        <NTabPane name="cost" tab="Cost Estimation">
          <div class="tab-content">
            <!-- Cost Summary -->
            <NGrid :cols="3" :x-gap="16" :y-gap="16" class="cost-summary">
              <NGi>
                <NCard size="small" :bordered="false" class="stat-card stat-card--cost">
                  <NStatistic label="Total Cost">
                    <template #prefix>¥</template>
                    {{ formatNumber(costTotal) }}
                  </NStatistic>
                </NCard>
              </NGi>
              <NGi>
                <NCard size="small" :bordered="false" class="stat-card stat-card--profit">
                  <NStatistic label="Expected Profit">
                    <template #prefix>¥</template>
                    {{ formatNumber(costEstimation.expectedProfit) }}
                  </NStatistic>
                </NCard>
              </NGi>
              <NGi>
                <NCard size="small" :bordered="false" class="stat-card stat-card--rate">
                  <NStatistic label="Profit Rate">
                    <template #suffix>%</template>
                    {{ profitRateComputed }}
                  </NStatistic>
                </NCard>
              </NGi>
            </NGrid>

            <!-- Cost Items -->
            <NCard title="Cost Items" :bordered="false" class="cost-items-card">
              <template #header-extra>
                <NButton v-if="editable" type="primary" size="small" @click="openCostDrawer">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  Add Item
                </NButton>
              </template>

              <NDataTable
                :columns="[
                  { title: 'Item Name', key: 'itemName', width: 200 },
                  {
                    title: 'Amount',
                    key: 'amount',
                    width: 150,
                    align: 'right',
                    render: row => `¥${row.amount.toLocaleString(getLocale())}`
                  },
                  { title: 'Remark', key: 'remark', ellipsis: { tooltip: true } },
                  {
                    title: 'Actions',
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
                            h(NButton, { size: 'small', type: 'error', text: true }, { default: () => 'Delete' }),
                          default: () => 'Confirm delete?'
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

              <NEmpty v-if="costEstimation.items.length === 0" description="No cost items" />
            </NCard>
          </div>
        </NTabPane>

        <!-- Clause Review Tab -->
        <NTabPane name="clause" tab="Clause Review">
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

            <NEmpty v-if="clauseReviews.length === 0" description="No clause reviews" />
          </div>
        </NTabPane>

        <!-- Legal Review Tab -->
        <NTabPane name="legal" tab="Legal Review">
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

            <NEmpty v-if="legalReviews.length === 0" description="No legal reviews" />
          </div>
        </NTabPane>

        <!-- Template Reference Tab -->
        <NTabPane name="template" tab="Template Reference">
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

            <NEmpty v-if="templateReferences.length === 0" description="No template references" />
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
          <NFormItem label="Title" path="title">
            <NInput v-model:value="intentFormData.title" placeholder="Please enter title" maxlength="100" show-count />
          </NFormItem>

          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="Party A" path="partyA">
                <NInput v-model:value="intentFormData.partyA" placeholder="Please enter Party A" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="Party B" path="partyB">
                <NInput v-model:value="intentFormData.partyB" placeholder="Please enter Party B" />
              </NFormItem>
            </NGi>
          </NGrid>

          <NFormItem label="Amount">
            <NInputNumber
              v-model:value="intentFormData.amount"
              :min="0"
              :precision="2"
              placeholder="Please enter amount"
              style="width: 100%"
            >
              <template #prefix>¥</template>
            </NInputNumber>
          </NFormItem>

          <NFormItem label="Content" path="content">
            <NInput
              v-model:value="intentFormData.content"
              type="textarea"
              placeholder="Please enter content"
              :rows="4"
              maxlength="2000"
              show-count
            />
          </NFormItem>

          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="Sign Date">
                <NDatePicker v-model:value="intentFormData.signDate" type="date" style="width: 100%" clearable />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="Expire Date">
                <NDatePicker v-model:value="intentFormData.expireDate" type="date" style="width: 100%" clearable />
              </NFormItem>
            </NGi>
          </NGrid>

          <NFormItem label="Attachments">
            <NUpload
              action="/api/upload"
              :headers="{ Authorization: getAuthorization() || '' }"
              @change="handleIntentUploadChange"
            >
              <NButton>Upload Files</NButton>
            </NUpload>
          </NFormItem>
        </NForm>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="handleCloseIntentDrawer">Cancel</NButton>
              <NButton type="primary" @click="handleSubmitIntentForm">Submit</NButton>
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
          <NFormItem label="Title" path="title">
            <NInput
              v-model:value="negotiationFormData.title"
              placeholder="Please enter title"
              maxlength="100"
              show-count
            />
          </NFormItem>

          <NFormItem label="Negotiation Date" path="negotiationDate">
            <NDatePicker
              v-model:value="negotiationFormData.negotiationDate"
              type="date"
              style="width: 100%"
              clearable
            />
          </NFormItem>

          <NFormItem label="Participants">
            <NInput
              v-model:value="negotiationFormData.participants"
              type="textarea"
              placeholder="Please enter participant names (one per line)"
              :rows="2"
            />
          </NFormItem>

          <NFormItem label="Key Points">
            <NInput
              v-model:value="negotiationFormData.keyPoints"
              type="textarea"
              placeholder="Please enter key negotiation points"
              :rows="3"
            />
          </NFormItem>

          <NFormItem label="Conclusion">
            <NInput
              v-model:value="negotiationFormData.conclusion"
              type="textarea"
              placeholder="Please enter negotiation conclusion"
              :rows="2"
            />
          </NFormItem>

          <NFormItem label="Next Step">
            <NInput
              v-model:value="negotiationFormData.nextStep"
              type="textarea"
              placeholder="Please enter next step"
              :rows="2"
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="handleCloseNegotiationDrawer">Cancel</NButton>
              <NButton type="primary" @click="handleSubmitNegotiationForm">Submit</NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Cost Item Drawer -->
    <NDrawer v-model:show="costDrawerVisible" :width="400" placement="right">
      <NDrawerContent title="Add Cost Item" closable>
        <NForm :model="costFormData" label-placement="top">
          <NFormItem label="Item Name">
            <NInput v-model:value="costFormData.itemName" placeholder="Please enter item name" />
          </NFormItem>

          <NFormItem label="Amount">
            <NInputNumber
              v-model:value="costFormData.amount"
              :min="0"
              :precision="2"
              placeholder="Please enter amount"
              style="width: 100%"
            >
              <template #prefix>¥</template>
            </NInputNumber>
          </NFormItem>

          <NFormItem label="Remark">
            <NInput v-model:value="costFormData.remark" type="textarea" placeholder="Please enter remark" :rows="2" />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="costDrawerVisible = false">Cancel</NButton>
            <NButton type="primary" @click="handleAddCostItem">Add</NButton>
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
            <NDescriptionsItem label="Intent No.">{{ (detailData as IntentLetter).intentNo }}</NDescriptionsItem>
            <NDescriptionsItem label="Title">{{ (detailData as IntentLetter).title }}</NDescriptionsItem>
            <NDescriptionsItem label="Party A">{{ (detailData as IntentLetter).partyA }}</NDescriptionsItem>
            <NDescriptionsItem label="Party B">{{ (detailData as IntentLetter).partyB }}</NDescriptionsItem>
            <NDescriptionsItem label="Amount">
              {{ (detailData as IntentLetter).amount ? `¥${formatNumber((detailData as IntentLetter).amount!)}` : '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Status">
              <NTag :type="INTENT_STATUS_MAP[(detailData as IntentLetter).status].type" round>
                {{ INTENT_STATUS_MAP[(detailData as IntentLetter).status].label }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="Content">{{ (detailData as IntentLetter).content }}</NDescriptionsItem>
            <NDescriptionsItem label="Sign Date">{{ (detailData as IntentLetter).signDate || '-' }}</NDescriptionsItem>
            <NDescriptionsItem label="Expire Date">
              {{ (detailData as IntentLetter).expireDate || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Create Time">
              {{ (detailData as IntentLetter).createTime || '-' }}
            </NDescriptionsItem>
          </NDescriptions>
        </template>

        <!-- Negotiation Detail -->
        <template v-if="detailType === 'negotiation'">
          <NDescriptions :column="1" label-placement="left" bordered>
            <NDescriptionsItem label="Title">{{ (detailData as NegotiationRecord).title }}</NDescriptionsItem>
            <NDescriptionsItem label="Date">{{ (detailData as NegotiationRecord).negotiationDate }}</NDescriptionsItem>
            <NDescriptionsItem label="Participants">
              {{ (detailData as NegotiationRecord).participants.join(', ') }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Key Points">
              <ul style="margin: 0; padding-left: 20px">
                <li v-for="(point, index) in (detailData as NegotiationRecord).keyPoints" :key="index">{{ point }}</li>
              </ul>
            </NDescriptionsItem>
            <NDescriptionsItem label="Conclusion">
              {{ (detailData as NegotiationRecord).conclusion || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Next Step">
              {{ (detailData as NegotiationRecord).nextStep || '-' }}
            </NDescriptionsItem>
          </NDescriptions>
        </template>

        <!-- Clause Review Detail -->
        <template v-if="detailType === 'clause'">
          <NDescriptions :column="1" label-placement="left" bordered>
            <NDescriptionsItem label="Clause Title">{{ (detailData as ClauseReview).clauseTitle }}</NDescriptionsItem>
            <NDescriptionsItem label="Risk Level">
              <NTag :type="RISK_LEVEL_MAP[(detailData as ClauseReview).riskLevel].type">
                {{ RISK_LEVEL_MAP[(detailData as ClauseReview).riskLevel].label }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="Clause Content">
              {{ (detailData as ClauseReview).clauseContent }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Review Comment">
              {{ (detailData as ClauseReview).reviewComment }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Reviewer">{{ (detailData as ClauseReview).reviewer }}</NDescriptionsItem>
            <NDescriptionsItem label="Review Time">
              {{ (detailData as ClauseReview).reviewTime || '-' }}
            </NDescriptionsItem>
          </NDescriptions>
        </template>

        <!-- Legal Review Detail -->
        <template v-if="detailType === 'legal'">
          <NDescriptions :column="1" label-placement="left" bordered>
            <NDescriptionsItem label="Review Type">{{ (detailData as LegalReview).reviewType }}</NDescriptionsItem>
            <NDescriptionsItem label="Opinion">{{ (detailData as LegalReview).opinion }}</NDescriptionsItem>
            <NDescriptionsItem label="Status">
              <NTag :type="APPROVAL_STATUS_MAP[(detailData as LegalReview).status].type" round>
                {{ APPROVAL_STATUS_MAP[(detailData as LegalReview).status].label }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="Risk Points">
              <ul style="margin: 0; padding-left: 20px">
                <li v-for="(point, index) in (detailData as LegalReview).riskPoints" :key="index">{{ point }}</li>
              </ul>
            </NDescriptionsItem>
            <NDescriptionsItem label="Suggestions">
              <ul style="margin: 0; padding-left: 20px">
                <li v-for="(suggestion, index) in (detailData as LegalReview).suggestions" :key="index">
                  {{ suggestion }}
                </li>
              </ul>
            </NDescriptionsItem>
            <NDescriptionsItem label="Reviewer">{{ (detailData as LegalReview).reviewer }}</NDescriptionsItem>
            <NDescriptionsItem label="Review Time">
              {{ (detailData as LegalReview).reviewTime || '-' }}
            </NDescriptionsItem>
          </NDescriptions>
        </template>

        <!-- Template Reference Detail -->
        <template v-if="detailType === 'template'">
          <NDescriptions :column="1" label-placement="left" bordered>
            <NDescriptionsItem label="Template Name">
              {{ (detailData as TemplateReference).templateName }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Template No.">
              {{ (detailData as TemplateReference).templateNo }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Source">{{ (detailData as TemplateReference).source }}</NDescriptionsItem>
            <NDescriptionsItem label="Clause Content">
              {{ (detailData as TemplateReference).clauseContent }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Create Time">
              {{ (detailData as TemplateReference).createTime || '-' }}
            </NDescriptionsItem>
          </NDescriptions>
        </template>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="detailDrawerVisible = false">Close</NButton>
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
  color: #999;
}

.approval-comment {
  margin: 0;
  font-size: 13px;
  color: #666;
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
  border-left: 3px solid #0088fe;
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
  border-top: 1px solid #f0f0f0;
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

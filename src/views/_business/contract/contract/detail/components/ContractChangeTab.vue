<script setup lang="ts">
/**
 * 合同变更管理Tab组件
 *
 * 功能说明：
 * 1. 变更申请 - 抽屉表单
 * 2. 变更审批 - 审批状态流转展示
 * 3. 变更记录 - 历史变更列表
 * 4. 版本对比 - 变更前后字段级diff对比
 * 5. 变更统计 - 变更次数、变更金额汇总
 */
import { computed, h, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NPopconfirm,
  NSelect,
  NSpace,
  NStatistic,
  NTag,
  NUpload,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormItemRule, SelectOption } from 'naive-ui';
import { getLocale } from '@/utils/format';
import { getAuthorization } from '@/service/request/shared';

const props = withDefaults(defineProps<Props>(), {
  list: () => [],
  originalAmount: 0,
  originalPeriod: 0,
  editable: false,
  stats: () => ({
    pendingCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
    totalAmountChange: 0
  })
});

const emit = defineEmits<{
  (e: 'apply', data: ChangeFormData): void;
  (e: 'view', item: ChangeItem): void;
  (e: 'compare', item: ChangeItem): void;
  (e: 'withdraw', item: ChangeItem): void;
}>();

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

// ==================== 类型定义 ====================

/** 变更类型 */
type ChangeType = 'amount' | 'period' | 'term' | 'party' | 'other';

/** 变更状态 */
type ChangeStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'withdrawn';

/** 变更项 */
interface ChangeItem {
  id: string;
  changeNo: string;
  changeType: ChangeType;
  changeTypeName: string;
  title: string;
  content: string;
  reason: string;
  impactAnalysis?: string;
  originalValue?: string;
  newValue?: string;
  amountChange?: number;
  periodChange?: number;
  status: ChangeStatus;
  statusName: string;
  applicantId?: number;
  applicantName?: string;
  applyTime?: string;
  approveTime?: string;
  version?: number;
  remark?: string;
}

/** 变更Diff */
interface ChangeDiff {
  field: string;
  fieldName: string;
  oldValue: string;
  newValue: string;
}

/** 变更表单数据 */
interface ChangeFormData {
  changeType: ChangeType | null;
  title: string;
  content: string;
  reason: string;
  impactAnalysis: string;
  originalValue: string;
  newValue: string;
  attachmentIds: string[];
  remark: string;
}

// ==================== 常量定义 ====================

/** 变更类型映射 */
const CHANGE_TYPE_MAP: Record<ChangeType, { label: string; color: string }> = {
  amount: { label: 'Amount Change', color: '#e6a23c' },
  period: { label: 'Period Change', color: '#0088fe' },
  term: { label: 'Term Change', color: '#67c23a' },
  party: { label: 'Party Change', color: '#f56c6c' },
  other: { label: 'Other Change', color: '#909399' }
};

/** 变更类型中文映射 */
const CHANGE_TYPE_LABEL_MAP: Record<ChangeType, string> = {
  amount: 'Amount Change',
  period: 'Period Change',
  term: 'Term Change',
  party: 'Party Change',
  other: 'Other Change'
};

/** 变更状态映射 */
const CHANGE_STATUS_MAP: Record<
  ChangeStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  draft: { label: 'Draft', type: 'default' },
  pending: { label: 'Pending', type: 'warning' },
  approved: { label: 'Approved', type: 'success' },
  rejected: { label: 'Rejected', type: 'error' },
  withdrawn: { label: 'Withdrawn', type: 'info' }
};

// ==================== Props & Emits ====================

interface Props {
  /** 变更列表数据 */
  list: ChangeItem[];
  /** 合同原始金额（用于对比） */
  originalAmount?: number;
  /** 合同原始期限（天，用于对比） */
  originalPeriod?: number;
  /** 是否可编辑（发起变更） */
  editable?: boolean;
  /** 变更统计信息 */
  stats?: {
    pendingCount: number;
    approvedCount: number;
    rejectedCount: number;
    totalAmountChange: number;
  };
}

// ==================== 响应式数据 ====================

const message = useMessage();

/** 抽屉显示状态 */
const drawerVisible = ref(false);
const drawerTitle = ref('New Change Application');

/** 变更表单 */
const formRef = ref();
const formData = reactive<ChangeFormData>({
  changeType: null,
  title: '',
  content: '',
  reason: '',
  impactAnalysis: '',
  originalValue: '',
  newValue: '',
  attachmentIds: [],
  remark: ''
});

/** 表单验证规则 */
const formRules: Record<string, FormItemRule[]> = {
  changeType: [{ required: true, message: 'Please select change type', trigger: 'blur' }],
  title: [{ required: true, message: 'Please enter change title', trigger: 'blur' }],
  content: [{ required: true, message: 'Please enter change content', trigger: 'blur' }],
  reason: [{ required: true, message: 'Please enter change reason', trigger: 'blur' }]
};

/** 对比抽屉显示状态 */
const compareDrawerVisible = ref(false);
const compareItem = ref<ChangeItem | null>(null);
const compareDiffs = ref<ChangeDiff[]>([]);

/** 变更类型选项 */
const changeTypeOptions = computed<SelectOption[]>(() => {
  return Object.entries(CHANGE_TYPE_LABEL_MAP).map(([value, label]) => ({
    value,
    label
  }));
});

// ==================== 表格列定义 ====================

/** 表格列定义 */
const columns = computed<DataTableColumns<ChangeItem>>(() => [
  {
    title: 'Change No.',
    key: 'changeNo',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Change Type',
    key: 'changeType',
    width: 120,
    render(row) {
      const typeInfo = CHANGE_TYPE_MAP[row.changeType];
      return h(
        NTag,
        {
          type: 'info' as const,
          size: 'small',
          bordered: false,
          color: { color: `${typeInfo.color}20`, textColor: typeInfo.color }
        },
        { default: () => typeInfo.label }
      );
    }
  },
  {
    title: 'Title',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Status',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const statusInfo = CHANGE_STATUS_MAP[row.status];
      return h(
        NTag,
        {
          type: statusInfo.type,
          size: 'small',
          round: true
        },
        { default: () => statusInfo.label }
      );
    }
  },
  {
    title: 'Applicant',
    key: 'applicantName',
    width: 100,
    ellipsis: { tooltip: true },
    render(row) {
      return row.applicantName || '-';
    }
  },
  {
    title: 'Apply Time',
    key: 'applyTime',
    width: 140,
    render(row) {
      return row.applyTime ? row.applyTime.substring(0, 16) : '-';
    }
  },
  {
    title: 'Amount Change',
    key: 'amountChange',
    width: 120,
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
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render(row) {
      const actions: unknown[] = [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            text: true,
            onClick: () => handleView(row)
          },
          {
            default: () => 'View',
            icon: () => h(NIcon, { component: EyeOutline, size: 14 })
          }
        )
      ];

      if (row.status !== 'draft' && row.status !== 'rejected' && row.status !== 'withdrawn') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'info',
              text: true,
              onClick: () => handleCompare(row)
            },
            {
              default: () => 'Compare',
              icon: () => h(NIcon, { component: gitCompareOutline, size: 14 })
            }
          )
        );
      }

      if (row.status === 'draft' || row.status === 'pending') {
        actions.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleWithdraw(row)
            },
            {
              trigger: () =>
                h(
                  NButton,
                  {
                    size: 'small',
                    type: 'warning',
                    text: true
                  },
                  {
                    default: () => 'Withdraw',
                    icon: () => h(NIcon, { component: ArrowUndoOutline, size: 14 })
                  }
                ),
              default: () => 'Are you sure to withdraw this change?'
            }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

// ==================== 方法 ====================

/** 打开新建变更抽屉 */
function openApplyDrawer() {
  resetForm();
  drawerTitle.value = 'New Change Application';
  drawerVisible.value = true;
}

/** 重置表单 */
function resetForm() {
  formData.changeType = null;
  formData.title = '';
  formData.content = '';
  formData.reason = '';
  formData.impactAnalysis = '';
  formData.originalValue = '';
  formData.newValue = '';
  formData.attachmentIds = [];
  formData.remark = '';
}

/** 查看变更详情 */
function handleView(item: ChangeItem) {
  emit('view', item);
}

/** 对比变更 */
function handleCompare(item: ChangeItem) {
  compareItem.value = item;
  // Generate diffs based on change type
  const diffs: ChangeDiff[] = [];

  if (item.changeType === 'amount' && item.amountChange !== undefined) {
    diffs.push({
      field: 'amount',
      fieldName: 'Contract Amount',
      oldValue: `¥${props.originalAmount.toLocaleString(getLocale())}`,
      newValue: `¥${(props.originalAmount + item.amountChange).toLocaleString(getLocale())}`
    });
  }

  if (item.changeType === 'period' && item.periodChange !== undefined) {
    diffs.push({
      field: 'period',
      fieldName: 'Contract Period',
      oldValue: `${props.originalPeriod} days`,
      newValue: `${props.originalPeriod + item.periodChange} days`
    });
  }

  if (item.originalValue) {
    diffs.push({
      field: 'originalValue',
      fieldName: 'Original Value',
      oldValue: item.originalValue,
      newValue: item.newValue || ''
    });
  }

  if (item.content) {
    diffs.push({
      field: 'content',
      fieldName: 'Change Content',
      oldValue: '-',
      newValue: item.content
    });
  }

  if (item.reason) {
    diffs.push({
      field: 'reason',
      fieldName: 'Change Reason',
      oldValue: '-',
      newValue: item.reason
    });
  }

  compareDiffs.value = diffs;
  compareDrawerVisible.value = true;
}

/** 撤回变更 */
function handleWithdraw(item: ChangeItem) {
  emit('withdraw', item);
}

/** 提交变更申请 */
function handleSubmit() {
  formRef.value?.validate((errors: unknown) => {
    if (errors) {
      message.error('Please fill in all required fields');
      return;
    }

    emit('apply', { ...formData });
    drawerVisible.value = false;
    message.success('Change application submitted successfully');
    resetForm();
  });
}

/** 关闭抽屉 */
function handleCloseDrawer() {
  drawerVisible.value = false;
  resetForm();
}

/** 上传文件变化 */
function handleUploadChange(options: { file: unknown; fileList: unknown[] }) {
  formData.attachmentIds = options.fileList.map((f: unknown) => (f as { id: string }).id);
}
</script>

<template>
  <div class="contract-change-tab">
    <!-- Statistics Cards -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="stats-grid">
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--pending">
          <NStatistic label="Pending Approval" :value="stats?.pendingCount ?? 0">
            <template #prefix>
              <NIcon :component="DocumentTextOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--approved">
          <NStatistic label="Approved" :value="stats?.approvedCount ?? 0">
            <template #prefix>
              <NIcon :component="DocumentTextOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--rejected">
          <NStatistic label="Rejected" :value="stats?.rejectedCount ?? 0">
            <template #prefix>
              <NIcon :component="DocumentTextOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--amount">
          <NStatistic label="Total Amount Change">
            <template #prefix>
              <span :style="{ color: (stats?.totalAmountChange ?? 0) >= 0 ? '#67c23a' : '#f56c6c' }">
                {{ (stats?.totalAmountChange ?? 0) >= 0 ? '+' : '' }}¥{{ formatNumber(stats?.totalAmountChange ?? 0) }}
              </span>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <!-- Action Bar -->
    <div class="action-bar">
      <div class="action-bar__left">
        <NAlert type="info" :show-icon="false" :bordered="false">Total {{ list.length }} change records</NAlert>
      </div>
      <div class="action-bar__right">
        <NButton v-if="editable" type="primary" @click="openApplyDrawer">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          New Change
        </NButton>
      </div>
    </div>

    <!-- Change List Table -->
    <NCard :bordered="false" class="table-card">
      <NDataTable
        :columns="columns"
        :data="list"
        :pagination="false"
        :row-key="(row: ChangeItem) => row.id"
        size="small"
        striped
        :scroll-x="1200"
      />

      <NEmpty v-if="list.length === 0" description="No change records" class="empty-state">
        <template #icon>
          <NIcon :component="DocumentTextOutline" :size="48" aria-hidden="true" />
        </template>
        <template #extra>
          <NButton v-if="editable" type="primary" size="small" @click="openApplyDrawer">Create First Change</NButton>
        </template>
      </NEmpty>
    </NCard>

    <!-- Apply Drawer -->
    <NDrawer v-model:show="drawerVisible" :width="560" @close="handleCloseDrawer">
      <NDrawerContent :title="drawerTitle" closable>
        <template #header>
          <div class="drawer-header">
            <span>{{ drawerTitle }}</span>
          </div>
        </template>

        <NForm
          ref="formRef"
          :model="formData"
          :rules="formRules"
          label-placement="top"
          require-mark-placement="right-hanging"
        >
          <NFormItem label="Change Type" path="changeType">
            <NSelect
              v-model:value="formData.changeType"
              :options="changeTypeOptions"
              placeholder="Please select change type"
            />
          </NFormItem>

          <NFormItem label="Change Title" path="title">
            <NInput v-model:value="formData.title" placeholder="Please enter change title" maxlength="100" show-count />
          </NFormItem>

          <NFormItem label="Change Content" path="content">
            <NInput
              v-model:value="formData.content"
              type="textarea"
              placeholder="Please describe the change details"
              :rows="4"
              maxlength="2000"
              show-count
            />
          </NFormItem>

          <NFormItem label="Change Reason" path="reason">
            <NInput
              v-model:value="formData.reason"
              type="textarea"
              placeholder="Please explain the reason for this change"
              :rows="3"
              maxlength="500"
              show-count
            />
          </NFormItem>

          <NFormItem label="Impact Analysis">
            <NInput
              v-model:value="formData.impactAnalysis"
              type="textarea"
              placeholder="Please analyze the impact of this change"
              :rows="3"
              maxlength="500"
              show-count
            />
          </NFormItem>

          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="Original Value">
                <NInput v-model:value="formData.originalValue" placeholder="Current value" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="New Value">
                <NInput v-model:value="formData.newValue" placeholder="New value after change" />
              </NFormItem>
            </NGi>
          </NGrid>

          <NFormItem label="Attachments">
            <NUpload
              action="/api/upload"
              :headers="{ Authorization: getAuthorization() || '' }"
              @change="handleUploadChange"
            >
              <NButton>Upload Files</NButton>
            </NUpload>
          </NFormItem>

          <NFormItem label="Remarks">
            <NInput
              v-model:value="formData.remark"
              type="textarea"
              placeholder="Additional remarks"
              :rows="2"
              maxlength="200"
              show-count
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="handleCloseDrawer">Cancel</NButton>
              <NButton type="primary" @click="handleSubmit">Submit</NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Compare Drawer -->
    <NDrawer v-model:show="compareDrawerVisible" :width="800" placement="right">
      <NDrawerContent title="Version Comparison" closable>
        <template #header>
          <div class="drawer-header">
            <span>Version Comparison</span>
            <NTag v-if="compareItem" type="info" size="small" style="margin-left: 12px">
              {{ compareItem.changeNo }}
            </NTag>
          </div>
        </template>

        <div v-if="compareItem" class="compare-container">
          <NAlert v-if="compareItem.status === 'pending'" type="warning" :bordered="false" style="margin-bottom: 16px">
            This change is pending approval. The comparison shows the expected changes.
          </NAlert>

          <NGrid :cols="2" :x-gap="24" :y-gap="16">
            <!-- Before Card -->
            <NGi>
              <NCard title="Before Change" :bordered="false" class="compare-card compare-card--before">
                <div class="compare-fields">
                  <div v-for="diff in compareDiffs" :key="diff.field" class="compare-field">
                    <div class="compare-field__label">{{ diff.fieldName }}</div>
                    <div class="compare-field__value compare-field__value--old">
                      {{ diff.oldValue }}
                    </div>
                  </div>
                </div>
              </NCard>
            </NGi>

            <!-- After Card -->
            <NGi>
              <NCard title="After Change" :bordered="false" class="compare-card compare-card--after">
                <div class="compare-fields">
                  <div v-for="diff in compareDiffs" :key="diff.field" class="compare-field">
                    <div class="compare-field__label">{{ diff.fieldName }}</div>
                    <div class="compare-field__value compare-field__value--new">
                      {{ diff.newValue }}
                    </div>
                  </div>
                </div>
              </NCard>
            </NGi>
          </NGrid>

          <!-- Change Summary -->
          <NCard title="Change Summary" :bordered="false" style="margin-top: 16px">
            <div class="summary-content">
              <div class="summary-item">
                <span class="summary-label">Change Type:</span>
                <NTag :type="CHANGE_TYPE_MAP[compareItem.changeType] ? 'info' : 'default'" size="small">
                  {{ CHANGE_TYPE_MAP[compareItem.changeType]?.label || compareItem.changeType }}
                </NTag>
              </div>
              <div class="summary-item">
                <span class="summary-label">Status:</span>
                <NTag :type="CHANGE_STATUS_MAP[compareItem.status]?.type || 'default'" size="small" round>
                  {{ CHANGE_STATUS_MAP[compareItem.status]?.label || compareItem.status }}
                </NTag>
              </div>
              <div class="summary-item">
                <span class="summary-label">Applicant:</span>
                <span>{{ compareItem.applicantName || '-' }}</span>
              </div>
              <div class="summary-item">
                <span class="summary-label">Apply Time:</span>
                <span>{{ compareItem.applyTime || '-' }}</span>
              </div>
              <div v-if="compareItem.amountChange !== undefined" class="summary-item">
                <span class="summary-label">Amount Change:</span>
                <span :style="{ color: compareItem.amountChange >= 0 ? '#67c23a' : '#f56c6c', fontWeight: 600 }">
                  {{ compareItem.amountChange >= 0 ? '+' : '' }}¥{{ formatNumber(compareItem.amountChange) }}
                </span>
              </div>
            </div>
          </NCard>
        </div>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="compareDrawerVisible = false">Close</NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.contract-change-tab {
  padding: 16px;
}

/* Stats Grid */
.stats-grid {
  margin-bottom: 16px;
}

.stat-card {
  text-align: center;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-card--pending {
  background: linear-gradient(135deg, #fff9e6 0%, #fff3cc 100%);
  border-left: 3px solid #e6a23c;
}

.stat-card--approved {
  background: linear-gradient(135deg, #e6f7e9 0%, #d4edda 100%);
  border-left: 3px solid #67c23a;
}

.stat-card--rejected {
  background: linear-gradient(135deg, #fce8e8 0%, #f5c6c6 100%);
  border-left: 3px solid #f56c6c;
}

.stat-card--amount {
  background: linear-gradient(135deg, #e8f4fd 0%, #d0e8fc 100%);
  border-left: 3px solid #0088fe;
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

/* Table Card */
.table-card {
  border-radius: 8px;
}

.empty-state {
  padding: 48px 0;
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

/* Compare Container */
.compare-container {
  padding-bottom: 16px;
}

.compare-card {
  height: 100%;
  border-radius: 8px;
}

.compare-card--before {
  background: linear-gradient(180deg, #fff5f5 0%, #ffe8e8 100%);
  border: 1px solid #f5c6c6;
}

.compare-card--after {
  background: linear-gradient(180deg, #f0fdf4 0%, #dcfce7 100%);
  border: 1px solid #86efac;
}

.compare-fields {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.compare-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.compare-field__label {
  font-size: 12px;
  color: #666;
  font-weight: 500;
}

.compare-field__value {
  font-size: 14px;
  padding: 8px 12px;
  border-radius: 4px;
  font-weight: 500;
}

.compare-field__value--old {
  background: rgba(245, 108, 108, 0.1);
  color: #c45656;
  border: 1px dashed #f5c6c6;
}

.compare-field__value--new {
  background: rgba(103, 194, 58, 0.1);
  color: #4a8c2e;
  border: 1px dashed #86efac;
}

/* Summary Content */
.summary-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.summary-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.summary-label {
  width: 100px;
  color: #666;
  font-size: 13px;
}

/* Deep styles */
:deep(.n-card-header) {
  padding-bottom: 12px;
}

:deep(.n-statistic .n-statistic-value) {
  font-size: 24px;
  font-weight: 600;
}
</style>

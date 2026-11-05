<script setup lang="ts">
/**
 * Contract Archive Tab Component
 *
 * Features:
 * 1. Archive Information - archive time, archivist, location (physical/electronic)
 * 2. Borrow Application - borrow reason, approval flow, borrow period
 * 3. Borrow Records - borrow/return status, borrow history
 * 4. Archive Statistics - archived count, pending, borrowing
 * 5. Electronic Archive - PDF full-text search, tag management
 */
import { computed, h, reactive, ref } from 'vue';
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
  NInputGroup,
  NInputGroupLabel,
  NModal,
  NSelect,
  NSpace,
  NSplit,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormItemRule, SelectOption } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import {
  AlertCircleOutline,
  ArchiveOutline,
  BookOutline,
  CheckmarkCircleOutline,
  CloudUploadOutline,
  CreateOutline,
  DocumentAttachOutline,
  DocumentTextOutline,
  EyeOutline,
  LocationOutline,
  PersonOutline,
  PricetagsOutline,
  SearchOutline,
  TimeOutline
} from '@vicons/ionicons5';

// ==================== Type Definitions ====================

/** Archive status */
type ArchiveStatus = 'not_archived' | 'pending' | 'archived';

/** Archive type */
type ArchiveType = 'electronic' | 'physical' | 'both';

/** Borrow status */
type BorrowStatus = 'borrowed' | 'returned' | 'overdue';

/** Approval status */
type ApproveStatus = 'pending' | 'approved' | 'rejected';

/** Archive information */
interface ArchiveInfo {
  id: string;
  contractId: string;
  archiveNo: string;
  archiveDate: string;
  archiveType: ArchiveType;
  archiveLocation?: string;
  electronicPath?: string;
  archivePerson: string;
  archivePersonId?: number;
  archiveStatus: ArchiveStatus;
  remark?: string;
  electronicFileId?: string;
  tags?: string[];
}

/** Borrow record */
interface BorrowRecord {
  id: string;
  archiveId: string;
  borrowNo: string;
  borrower: string;
  borrowerId?: number;
  borrowDate: string;
  returnDate?: string;
  dueDate: string;
  status: BorrowStatus;
  reason: string;
  approveStatus: ApproveStatus;
  approveComment?: string;
  approver?: string;
  approveTime?: string;
}

/** Archive statistics */
interface ArchiveStats {
  totalArchives: number;
  electronicArchives: number;
  physicalArchives: number;
  borrowingCount: number;
  overdueCount: number;
  pendingArchives: number;
}

/** Borrow form data */
interface BorrowFormData {
  borrowReason: string;
  dueDate: number | null;
  contactPhone: string;
  remark: string;
}

/** Tag form data */
interface TagFormData {
  name: string;
  color: string;
  description: string;
}

const props = withDefaults(defineProps<Props>(), {
  archiveInfo: null,
  borrowRecords: () => [],
  stats: null,
  contractId: '',
  editable: false
});

const emit = defineEmits<{
  (e: 'applyArchive'): void;
  (e: 'applyBorrow', data: BorrowFormData): void;
  (e: 'returnBorrow', record: BorrowRecord): void;
  (e: 'viewArchive'): void;
  (e: 'downloadFile'): void;
  (e: 'manageTags'): void;
  (e: 'searchContent', keyword: string): void;
}>();

// ==================== Constant Definitions ====================

/** Archive status mapping */
const ARCHIVE_STATUS_MAP: Record<
  ArchiveStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  not_archived: { label: 'Not Archived', type: 'default' },
  pending: { label: 'Pending', type: 'warning' },
  archived: { label: 'Archived', type: 'success' }
};

/** Archive type mapping */
const ARCHIVE_TYPE_MAP: Record<ArchiveType, { label: string; color: string }> = {
  electronic: { label: 'Electronic', color: '#0088fe' },
  physical: { label: 'Physical', color: '#67c23a' },
  both: { label: 'Both', color: '#e6a23c' }
};

/** Borrow status mapping */
const BORROW_STATUS_MAP: Record<
  BorrowStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  borrowed: { label: 'Borrowed', type: 'warning' },
  returned: { label: 'Returned', type: 'success' },
  overdue: { label: 'Overdue', type: 'error' }
};

/** Approval status mapping */
const APPROVE_STATUS_MAP: Record<
  ApproveStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  pending: { label: 'Pending', type: 'warning' },
  approved: { label: 'Approved', type: 'success' },
  rejected: { label: 'Rejected', type: 'error' }
};

/** Tag color options */
const TAG_COLORS: string[] = [
  '#0088fe',
  '#67c23a',
  '#e6a23c',
  '#f56c6c',
  '#909399',
  '#7c3aed',
  '#db2777',
  '#0891b2',
  '#65a30d',
  '#ca8a04'
];

// ==================== Props & Emits ====================

interface Props {
  /** Archive information data */
  archiveInfo?: ArchiveInfo | null;
  /** Borrow records list */
  borrowRecords?: BorrowRecord[];
  /** Archive statistics */
  stats?: ArchiveStats | null;
  /** Contract ID */
  contractId: string;
  /** Editable flag */
  editable?: boolean;
}

// ==================== Reactive Data ====================

const message = useMessage();

/** Current tab */
const activeTab = ref<string>('archive-info');

/** Borrow drawer visibility */
const borrowDrawerVisible = ref(false);
const borrowFormRef = ref();
const borrowFormData = reactive<BorrowFormData>({
  borrowReason: '',
  dueDate: null,
  contactPhone: '',
  remark: ''
});

/** Archive detail drawer visibility */
const archiveDetailDrawerVisible = ref(false);

/** Search keyword for electronic archive */
const searchKeyword = ref('');

/** Tag management modal visibility */
const tagModalVisible = ref(false);
const tagFormData = reactive<TagFormData>({
  name: '',
  color: TAG_COLORS[0],
  description: ''
});

/** Current tags */
const currentTags = ref<string[]>(props.archiveInfo?.tags || []);

/** Form validation rules */
const borrowFormRules: Record<string, FormItemRule[]> = {
  borrowReason: [{ required: true, message: 'Please enter borrow reason', trigger: 'blur' }],
  dueDate: [{ required: true, type: 'number', message: 'Please select due date', trigger: 'change' }],
  contactPhone: [
    { required: true, message: 'Please enter contact phone', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: 'Invalid phone format', trigger: 'blur' }
  ]
};

/** Due date range (7-30 days) */
const dueDateRange = computed<[number, number]>(() => {
  const now = Date.now();
  return [now + 7 * 24 * 60 * 60 * 1000, now + 30 * 24 * 60 * 60 * 1000];
});

/** Filtered borrow records */
const activeBorrows = computed(() =>
  props.borrowRecords.filter(r => r.status === 'borrowed' || r.status === 'overdue')
);

const returnedBorrows = computed(() => props.borrowRecords.filter(r => r.status === 'returned'));

// ==================== Table Column Definitions ====================

/** Borrow records columns */
const borrowColumns = computed<DataTableColumns<BorrowRecord>>(() => [
  {
    title: 'Borrow No.',
    key: 'borrowNo',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Borrower',
    key: 'borrower',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Borrow Date',
    key: 'borrowDate',
    width: 140,
    render(row) {
      return row.borrowDate ? row.borrowDate.substring(0, 10) : '-';
    }
  },
  {
    title: 'Due Date',
    key: 'dueDate',
    width: 140,
    render(row) {
      return row.dueDate ? row.dueDate.substring(0, 10) : '-';
    }
  },
  {
    title: 'Status',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const statusInfo = BORROW_STATUS_MAP[row.status];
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
    title: 'Approval',
    key: 'approveStatus',
    width: 100,
    align: 'center',
    render(row) {
      const statusInfo = APPROVE_STATUS_MAP[row.approveStatus];
      return h(
        NTag,
        {
          type: statusInfo.type,
          size: 'small',
          bordered: false
        },
        { default: () => statusInfo.label }
      );
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      const actions: unknown[] = [
        h(
          NButton,
          {
            size: 'small',
            type: 'info',
            text: true,
            onClick: () => handleViewBorrow(row)
          },
          {
            default: () => 'View'
          }
        )
      ];

      if (row.status === 'borrowed' || row.status === 'overdue') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              text: true,
              onClick: () => handleReturn(row)
            },
            {
              default: () => 'Return'
            }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

// ==================== Methods ====================

/** Handle apply archive */
function handleApplyArchive() {
  emit('applyArchive');
}

/** Open borrow drawer */
function openBorrowDrawer() {
  resetBorrowForm();
  borrowDrawerVisible.value = true;
}

/** Reset borrow form */
function resetBorrowForm() {
  borrowFormData.borrowReason = '';
  borrowFormData.dueDate = null;
  borrowFormData.contactPhone = '';
  borrowFormData.remark = '';
}

/** Submit borrow application */
function handleSubmitBorrow() {
  borrowFormRef.value?.validate((errors: unknown) => {
    if (errors) return;

    emit('applyBorrow', { ...borrowFormData });
    borrowDrawerVisible.value = false;
    message.success('Borrow application submitted successfully');
    resetBorrowForm();
  });
}

/** Close borrow drawer */
function handleCloseBorrowDrawer() {
  borrowDrawerVisible.value = false;
  resetBorrowForm();
}

/** View borrow record detail */
function handleViewBorrow(record: BorrowRecord) {
  archiveDetailDrawerVisible.value = true;
}

/** Handle return borrow */
function handleReturn(record: BorrowRecord) {
  emit('returnBorrow', record);
}

/** Handle view archive */
function handleViewArchive() {
  emit('viewArchive');
}

/** Handle download file */
function handleDownloadFile() {
  emit('downloadFile');
}

/** Handle search */
function handleSearch() {
  emit('searchContent', searchKeyword.value);
}

/** Open tag management */
function openTagManagement() {
  tagModalVisible.value = true;
}

/** Add tag */
function handleAddTag() {
  if (!tagFormData.name.trim()) {
    message.warning('Please enter tag name');
    return;
  }
  if (!currentTags.value.includes(tagFormData.name)) {
    currentTags.value.push(tagFormData.name);
    message.success('Tag added successfully');
  }
  tagFormData.name = '';
}

/** Remove tag */
function handleRemoveTag(tag: string) {
  const index = currentTags.value.indexOf(tag);
  if (index > -1) {
    currentTags.value.splice(index, 1);
    message.success('Tag removed');
  }
}

/** Get status badge type */
function getStatusBadgeType(status: ArchiveStatus): 'success' | 'warning' | 'info' {
  switch (status) {
    case 'archived':
      return 'success';
    case 'pending':
      return 'warning';
    default:
      return 'info';
  }
}
</script>

<template>
  <div class="contract-archive-tab">
    <!-- Statistics Cards -->
    <NGrid :cols="6" :x-gap="12" :y-gap="12" class="stats-grid">
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--total">
          <NStatistic label="Total Archives">
            <template #prefix>
              <NIcon :component="ArchiveOutline" :size="18" aria-hidden="true" />
            </template>
            <template #default>
              {{ stats?.totalArchives ?? 0 }}
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--electronic">
          <NStatistic label="Electronic">
            <template #prefix>
              <NIcon :component="CloudUploadOutline" :size="18" aria-hidden="true" />
            </template>
            <template #default>
              {{ stats?.electronicArchives ?? 0 }}
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--physical">
          <NStatistic label="Physical">
            <template #prefix>
              <NIcon :component="DocumentTextOutline" :size="18" aria-hidden="true" />
            </template>
            <template #default>
              {{ stats?.physicalArchives ?? 0 }}
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--pending">
          <NStatistic label="Pending">
            <template #prefix>
              <NIcon :component="TimeOutline" :size="18" aria-hidden="true" />
            </template>
            <template #default>
              {{ stats?.pendingArchives ?? 0 }}
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--borrowing">
          <NStatistic label="Borrowing">
            <template #prefix>
              <NIcon :component="BookOutline" :size="18" aria-hidden="true" />
            </template>
            <template #default>
              {{ stats?.borrowingCount ?? 0 }}
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--overdue">
          <NStatistic label="Overdue">
            <template #prefix>
              <NIcon :component="AlertCircleOutline" :size="18" aria-hidden="true" />
            </template>
            <template #default>
              {{ stats?.overdueCount ?? 0 }}
            </template>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <!-- Tabs Container -->
    <div class="tabs-container">
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- Archive Information Tab -->
        <NTabPane name="archive-info" tab="Archive Information">
          <NCard :bordered="false" class="content-card">
            <template #header-extra>
              <NSpace>
                <NButton
                  v-if="archiveInfo?.archiveStatus === 'archived'"
                  type="info"
                  size="small"
                  @click="handleViewArchive"
                >
                  <template #icon>
                    <NIcon :component="EyeOutline" aria-hidden="true" />
                  </template>
                  View Archive
                </NButton>
                <NButton
                  v-if="archiveInfo?.archiveStatus === 'archived' && archiveInfo?.electronicFileId"
                  type="default"
                  size="small"
                  @click="handleDownloadFile"
                >
                  <template #icon>
                    <NIcon :component="DocumentAttachOutline" aria-hidden="true" />
                  </template>
                  Download
                </NButton>
                <NButton
                  v-if="editable && archiveInfo?.archiveStatus !== 'archived'"
                  type="primary"
                  size="small"
                  @click="handleApplyArchive"
                >
                  <template #icon>
                    <NIcon :component="ArchiveOutline" aria-hidden="true" />
                  </template>
                  Apply Archive
                </NButton>
              </NSpace>
            </template>

            <div v-if="archiveInfo" class="archive-detail">
              <NDescriptions :column="2" label-placement="left" bordered size="small">
                <NDescriptionsItem label="Archive No.">
                  <NTag type="info" size="small">{{ archiveInfo.archiveNo }}</NTag>
                </NDescriptionsItem>
                <NDescriptionsItem label="Archive Status">
                  <NBadge
                    :type="getStatusBadgeType(archiveInfo.archiveStatus)"
                    :value="ARCHIVE_STATUS_MAP[archiveInfo.archiveStatus].label"
                  />
                </NDescriptionsItem>
                <NDescriptionsItem label="Archive Type">
                  <NTag
                    :color="{
                      color: ARCHIVE_TYPE_MAP[archiveInfo.archiveType].color + '20',
                      textColor: ARCHIVE_TYPE_MAP[archiveInfo.archiveType].color
                    }"
                    size="small"
                  >
                    {{ ARCHIVE_TYPE_MAP[archiveInfo.archiveType].label }}
                  </NTag>
                </NDescriptionsItem>
                <NDescriptionsItem label="Archive Date">
                  {{ archiveInfo.archiveDate ? archiveInfo.archiveDate.substring(0, 10) : '-' }}
                </NDescriptionsItem>
                <NDescriptionsItem label="Archivist">
                  <NSpace :size="4">
                    <NIcon :component="PersonOutline" :size="14" aria-hidden="true" />
                    <span>{{ archiveInfo.archivePerson }}</span>
                  </NSpace>
                </NDescriptionsItem>
                <NDescriptionsItem label="Location">
                  <NSpace :size="4">
                    <NIcon :component="LocationOutline" :size="14" aria-hidden="true" />
                    <span>{{ archiveInfo.archiveLocation || '-' }}</span>
                  </NSpace>
                </NDescriptionsItem>
                <NDescriptionsItem label="Electronic Path" :span="2">
                  <NInput v-if="archiveInfo.electronicPath" :value="archiveInfo.electronicPath" readonly size="small">
                    <template #prefix>
                      <NIcon :component="CloudUploadOutline" aria-hidden="true" />
                    </template>
                  </NInput>
                  <span v-else>-</span>
                </NDescriptionsItem>
                <NDescriptionsItem label="Remark" :span="2">
                  {{ archiveInfo.remark || '-' }}
                </NDescriptionsItem>
              </NDescriptions>

              <!-- Tags Section -->
              <div v-if="archiveInfo.tags && archiveInfo.tags.length > 0" class="tags-section">
                <NDivider>Tags</NDivider>
                <NSpace :size="8">
                  <NTooltip v-for="tag in archiveInfo.tags" :key="tag">
                    <!--
 20261105-chenweihua 触发元素必须放进 #trigger：原先 NTag 和提示文案平铺在默认插槽，
                         NTooltip 取不到 trigger，每渲染一个标签就抛一条
                         [naive/getFirstSlotVNode]: slot[trigger] is empty，并连带抛
                         [vueuc/follower]: slot[default] should have exactly one child，提示也弹不出来。
                         本文件的借阅日期（L719）、当前标签（L973）是同一种写法，修法一致。 
-->
                    <template #trigger>
                      <NTag type="info" size="small" closable @close="handleRemoveTag(tag)">
                        {{ tag }}
                      </NTag>
                    </template>
                    Click to remove
                  </NTooltip>
                  <NButton v-if="editable" text type="primary" size="small" @click="openTagManagement">
                    <template #icon>
                      <NIcon :component="PricetagsOutline" :size="14" aria-hidden="true" />
                    </template>
                    Manage Tags
                  </NButton>
                </NSpace>
              </div>
            </div>

            <NEmpty v-else description="No archive information" />
          </NCard>
        </NTabPane>

        <!-- Borrow Application Tab -->
        <NTabPane name="borrow-apply" tab="Borrow Application">
          <NCard :bordered="false" class="content-card">
            <template #header-extra>
              <NButton
                v-if="editable && archiveInfo?.archiveStatus === 'archived'"
                type="primary"
                @click="openBorrowDrawer"
              >
                <template #icon>
                  <NIcon :component="BookOutline" aria-hidden="true" />
                </template>
                Apply Borrow
              </NButton>
            </template>

            <!-- Current Borrowing Info -->
            <div v-if="activeBorrows.length > 0" class="active-borrows">
              <NAlert type="warning" :bordered="false" show-icon>
                <template #header>Currently {{ activeBorrows.length }} active borrow(s)</template>
                <template #default>
                  <NSpace vertical :size="12">
                    <div v-for="borrow in activeBorrows" :key="borrow.id" class="borrow-item">
                      <NSpace justify="space-between" align="center">
                        <NSpace :size="16">
                          <span class="borrow-label">{{ borrow.borrower }}</span>
                          <NTooltip>
                            <!-- 20261105-chenweihua 触发元素放进 #trigger，原因见 Tags 处注释 -->
                            <template #trigger>
                              <span class="borrow-date">Due: {{ borrow.dueDate?.substring(0, 10) }}</span>
                            </template>
                            Borrow date: {{ borrow.borrowDate?.substring(0, 10) }}
                          </NTooltip>
                        </NSpace>
                        <NSpace :size="8">
                          <NTag :type="BORROW_STATUS_MAP[borrow.status].type" size="small">
                            {{ BORROW_STATUS_MAP[borrow.status].label }}
                          </NTag>
                          <NButton v-if="editable" type="success" size="small" @click="handleReturn(borrow)">
                            Return
                          </NButton>
                        </NSpace>
                      </NSpace>
                    </div>
                  </NSpace>
                </template>
              </NAlert>
              <NDivider />
            </div>

            <!-- Borrow Application Form Info -->
            <div class="apply-info">
              <NAlert type="info" :bordered="false">
                <template #header>How to Apply for Borrow</template>
                <template #default>
                  <ul class="info-list">
                    <li>Select the archive materials you need to borrow</li>
                    <li>Fill in the borrow reason and expected return date</li>
                    <li>Submit the application for approval</li>
                    <li>Pick up the materials after approval</li>
                  </ul>
                </template>
              </NAlert>
            </div>
          </NCard>
        </NTabPane>

        <!-- Borrow Records Tab -->
        <NTabPane name="borrow-records" tab="Borrow Records">
          <NCard :bordered="false" class="content-card">
            <template #header-extra>
              <NTag type="info" size="small">Total {{ borrowRecords.length }} records</NTag>
            </template>

            <NDataTable
              :columns="borrowColumns"
              :data="borrowRecords"
              :pagination="{ pageSize: 10 }"
              :row-key="(row: BorrowRecord) => row.id"
              size="small"
              striped
              :scroll-x="1000"
            />

            <NEmpty v-if="borrowRecords.length === 0" description="No borrow records" />
          </NCard>
        </NTabPane>

        <!-- Electronic Archive Tab -->
        <NTabPane name="electronic-archive" tab="Electronic Archive">
          <NCard :bordered="false" class="content-card">
            <template #header-extra>
              <NButton v-if="archiveInfo?.electronicFileId" type="default" size="small" @click="handleDownloadFile">
                <template #icon>
                  <NIcon :component="DocumentAttachOutline" aria-hidden="true" />
                </template>
                Download PDF
              </NButton>
            </template>

            <div class="electronic-archive-content">
              <!-- Search Section -->
              <div class="search-section">
                <NInputGroup>
                  <NInputGroupLabel>
                    <NIcon :component="SearchOutline" aria-hidden="true" />
                  </NInputGroupLabel>
                  <NInput
                    v-model:value="searchKeyword"
                    placeholder="Search in electronic archive..."
                    clearable
                    @keyup.enter="handleSearch"
                  />
                  <NButton type="primary" @click="handleSearch">Search</NButton>
                </NInputGroup>
              </div>

              <!-- Electronic Archive Preview -->
              <div v-if="archiveInfo?.electronicFileId" class="preview-section">
                <NCard title="Electronic Archive Preview" size="small" :bordered="false">
                  <template #header-extra>
                    <NTag type="success" size="small">
                      <template #icon>
                        <NIcon :component="CheckmarkCircleOutline" :size="14" aria-hidden="true" />
                      </template>
                      Available
                    </NTag>
                  </template>
                  <div class="preview-placeholder">
                    <NIcon :component="DocumentTextOutline" :size="64" aria-hidden="true" />
                    <p>Electronic archive PDF preview</p>
                    <p class="preview-hint">Click download to view full document</p>
                  </div>
                </NCard>
              </div>

              <!-- Metadata Section -->
              <div v-if="archiveInfo" class="metadata-section">
                <NCard title="Archive Metadata" size="small" :bordered="false">
                  <NDescriptions :column="2" label-placement="left" size="small">
                    <NDescriptionsItem label="File ID">
                      {{ archiveInfo.electronicFileId || '-' }}
                    </NDescriptionsItem>
                    <NDescriptionsItem label="File Size">-</NDescriptionsItem>
                    <NDescriptionsItem label="Pages">-</NDescriptionsItem>
                    <NDescriptionsItem label="Last Modified">
                      {{ archiveInfo.archiveDate?.substring(0, 10) || '-' }}
                    </NDescriptionsItem>
                  </NDescriptions>
                </NCard>
              </div>

              <NEmpty v-if="!archiveInfo?.electronicFileId" description="No electronic archive available" />
            </div>
          </NCard>
        </NTabPane>
      </NTabs>
    </div>

    <!-- Borrow Drawer -->
    <NDrawer v-model:show="borrowDrawerVisible" :width="480" @close="handleCloseBorrowDrawer">
      <NDrawerContent title="Apply for Borrow" closable>
        <template #header>
          <div class="drawer-header">
            <NIcon :component="BookOutline" :size="20" aria-hidden="true" />
            <span style="margin-left: 8px">Apply for Borrow</span>
          </div>
        </template>

        <NForm
          ref="borrowFormRef"
          :model="borrowFormData"
          :rules="borrowFormRules"
          label-placement="top"
          require-mark-placement="right-hanging"
        >
          <NFormItem label="Borrow Reason" path="borrowReason">
            <NInput
              v-model:value="borrowFormData.borrowReason"
              type="textarea"
              placeholder="Please explain the reason for borrowing this archive"
              :rows="4"
              maxlength="500"
              show-count
            />
          </NFormItem>

          <NFormItem label="Expected Return Date" path="dueDate">
            <NDatePicker
              v-model:value="borrowFormData.dueDate"
              type="date"
              :is-date-disabled="(ts: number) => ts < dueDateRange[0] || ts > dueDateRange[1]"
              :formatted-value="borrowFormData.dueDate"
              placeholder="Select return date (7-30 days from now)"
              style="width: 100%"
            />
            <template #feedback>
              <span style="font-size: 12px; color: #909399">Borrow period should be between 7 and 30 days</span>
            </template>
          </NFormItem>

          <NFormItem label="Contact Phone" path="contactPhone">
            <NInput
              v-model:value="borrowFormData.contactPhone"
              placeholder="Please enter your contact phone number"
              maxlength="11"
            >
              <template #prefix>
                <NIcon :component="PersonOutline" aria-hidden="true" />
              </template>
            </NInput>
          </NFormItem>

          <NFormItem label="Remark">
            <NInput
              v-model:value="borrowFormData.remark"
              type="textarea"
              placeholder="Additional remarks (optional)"
              :rows="3"
              maxlength="200"
              show-count
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="handleCloseBorrowDrawer">Cancel</NButton>
              <NButton type="primary" @click="handleSubmitBorrow">Submit</NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Tag Management Modal -->
    <NModal v-model:show="tagModalVisible" preset="card" title="Manage Tags" style="width: 480px" :bordered="false">
      <div class="tag-management">
        <NForm :model="tagFormData" label-placement="top">
          <NGrid :cols="3" :x-gap="12">
            <NGi :span="2">
              <NFormItem label="Tag Name">
                <NInput v-model:value="tagFormData.name" placeholder="Enter tag name" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="Color">
                <NSelect
                  v-model:value="tagFormData.color"
                  :options="TAG_COLORS.map(c => ({ label: '', value: c }))"
                  style="width: 100%"
                >
                  <template #render-label>
                    <div
                      :style="{
                        width: '100%',
                        height: '24px',
                        backgroundColor: tagFormData.color,
                        borderRadius: '4px'
                      }"
                    />
                  </template>
                </NSelect>
              </NFormItem>
            </NGi>
          </NGrid>
          <NFormItem label="Description">
            <NInput v-model:value="tagFormData.description" placeholder="Tag description (optional)" />
          </NFormItem>
          <NButton type="primary" size="small" @click="handleAddTag">
            <template #icon>
              <NIcon :component="CreateOutline" aria-hidden="true" />
            </template>
            Add Tag
          </NButton>
        </NForm>

        <NDivider />

        <div class="current-tags">
          <div class="tags-label">Current Tags:</div>
          <NSpace v-if="currentTags.length > 0" :size="8">
            <NTooltip v-for="tag in currentTags" :key="tag">
              <!-- 20261105-chenweihua 触发元素放进 #trigger，原因见 Tags 处注释 -->
              <template #trigger>
                <NTag type="info" closable @close="handleRemoveTag(tag)">
                  {{ tag }}
                </NTag>
              </template>
              Click to remove
            </NTooltip>
          </NSpace>
          <NEmpty v-else description="No tags added" size="small" />
        </div>
      </div>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="tagModalVisible = false">Close</NButton>
          <NButton
            type="primary"
            @click="
              emit('manageTags', currentTags);
              tagModalVisible = false;
            "
          >
            Save
          </NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.contract-archive-tab {
  padding: 16px;
  background: var(--hover-bg-color);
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

.stat-card--total {
  background: linear-gradient(135deg, #e8f4fd 0%, #d0e8fc 100%);
  border-left: 3px solid #0088fe;
}

.stat-card--electronic {
  background: linear-gradient(135deg, #f3e8ff 0%, #e9d5ff 100%);
  border-left: 3px solid #7c3aed;
}

.stat-card--physical {
  background: linear-gradient(135deg, #e6f7e9 0%, #d4edda 100%);
  border-left: 3px solid #67c23a;
}

.stat-card--pending {
  background: linear-gradient(135deg, #fff9e6 0%, #fff3cc 100%);
  border-left: 3px solid #e6a23c;
}

.stat-card--borrowing {
  background: linear-gradient(135deg, #fff0f0 0%, #ffe0e0 100%);
  border-left: 3px solid #f56c6c;
}

.stat-card--overdue {
  background: linear-gradient(135deg, #fee2e2 0%, #fecaca 100%);
  border-left: 3px solid #dc2626;
}

/* Tabs Container */
.tabs-container {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
}

.content-card {
  margin-top: 16px;
  border-radius: 8px;
}

/* Archive Detail */
.archive-detail {
  padding: 8px 0;
}

.tags-section {
  margin-top: 16px;
}

/* Borrow Item */
.borrow-item {
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  border: 1px solid #f0f0f0;
}

.borrow-label {
  font-weight: 500;
}

.borrow-date {
  color: #666;
  font-size: 13px;
}

/* Apply Info */
.apply-info {
  margin-top: 16px;
}

.info-list {
  margin: 0;
  padding-left: 20px;
  line-height: 1.8;
  color: #666;
}

/* Search Section */
.search-section {
  margin-bottom: 16px;
}

.preview-section {
  margin-bottom: 16px;
}

.preview-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  border: 2px dashed #e0e0e0;
  color: #999;
}

.preview-placeholder p {
  margin: 8px 0 0;
}

.preview-hint {
  font-size: 12px;
  color: #bbb;
}

.metadata-section {
  margin-bottom: 16px;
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

/* Tag Management */
.tag-management {
  padding: 8px 0;
}

.current-tags {
  margin-top: 16px;
}

.tags-label {
  font-size: 13px;
  color: #666;
  margin-bottom: 12px;
}

/* Deep styles */
:deep(.n-statistic .n-statistic-value) {
  font-size: 20px;
  font-weight: 600;
}

:deep(.n-tabs-tab) {
  font-size: 14px;
}

:deep(.n-descriptions-table) {
  font-size: 13px;
}

:deep(.n-descriptions-item-label) {
  width: 120px;
  background: var(--hover-bg-color);
}
</style>

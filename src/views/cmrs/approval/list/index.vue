<script setup lang="ts">
/**
 * 审批管理
 *
 * 20261026-chenweihua：
 * - 业务类型（订单 / 回款 / 退款 / 报销 / 请假 / 出差 / 借款 / 请示 / 拜访）与审批状态
 *   是两个维度，所以是两排 Tab；
 * - 审批动作只对「审批中」的单据给，已出结果的单据再改会把审批人的裁决记录抹掉；
 * - 发起申请时申请人是当前登录人，编号与申请时间由服务端生成。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { approveCrmApproval, crmApprovalApi } from '@/service/api/cmrs';
import { useCrmStore } from '@/store/modules/cmrs';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import type { CrmApproval, CrmApprovalAction, CrmApprovalCmd } from '@/types/api/cmrs';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/cmrs/components/CrmListToolbar.vue';
import { useCrmListColumns } from '@/views/cmrs/utils/list-columns';
import { APPROVAL_PERMS } from '@/views/cmrs/approval/perms';
import { fetchCrmUserOptions } from '@/views/cmrs/utils/crm-picker';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';
import ApprovalActionModal from './components/ApprovalActionModal.vue';
import ApprovalCreateModal from './components/ApprovalCreateModal.vue';
import ApprovalTransferModal from './components/ApprovalTransferModal.vue';
import {
  APPROVAL_BIZ_OPTIONS,
  APPROVAL_STATUS_OPTIONS,
  CRM_APPROVAL_SCROLL_X,
  buildApprovalColumns
} from './approvalColumns';
import type { ApprovalBizCategory, ApprovalStatusCategory } from './approvalColumns';

defineOptions({ name: 'CrmApprovalList' });

const message = useMessage();
const { hasAuth } = useAuth();
const authStore = useAuthStore();
const store = useCrmStore();

const currentUser = computed(() => authStore.userInfo.user);

const rows = ref<CrmApproval[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const bizCategory = ref<ApprovalBizCategory>('all');
const statusCategory = ref<ApprovalStatusCategory>('approving');
const keyword = ref('');
const userOptions = ref<CrmPickerOption[]>([]);

/** 申请人 → 部门：审批单表没有部门名称冗余列，只能借人员目录反查 */
const deptNameByUserId = computed(() => {
  const map = new Map<string, string>();
  userOptions.value.forEach(item => {
    if (item.deptName) map.set(item.value, item.deptName);
  });
  return map;
});

function deptNameOf(row: CrmApproval): string {
  if (!row.deptId) return '—';
  const byApplicant = row.applicantId ? deptNameByUserId.value.get(row.applicantId) : undefined;
  return byApplicant ?? row.deptId;
}

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmApprovalApi.page({
      pageNum: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value.trim() || undefined,
      bizType: bizCategory.value === 'all' ? undefined : bizCategory.value,
      status: statusCategory.value === 'all' ? undefined : statusCategory.value
    });
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

async function loadOptions(): Promise<void> {
  try {
    userOptions.value = await fetchCrmUserOptions();
  } catch {
    // 20261026-chenweihua：失败已冒泡，不塞空数组假装「没有可选人员」。
  }
}

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleBizChange(value: string | number | boolean): void {
  bizCategory.value = String(value) as ApprovalBizCategory;
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleStatusChange(value: string | number | boolean): void {
  statusCategory.value = String(value) as ApprovalStatusCategory;
  page.value = 1;
  loadData().catch(() => undefined);
}

function handlePageChange(next: number): void {
  page.value = next;
  loadData().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadData().catch(() => undefined);
}

const pagination = computed(() => ({
  page: page.value,
  pageSize: pageSize.value,
  itemCount: total.value,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  showQuickJumper: true,
  onChange: handlePageChange,
  onUpdatePageSize: handlePageSizeChange
}));

// 20261026-chenweihua：转办弹窗状态先于 columns 声明，列定义里要能打开它
const transferShow = ref(false);
const transferring = ref<CrmApproval | null>(null);

/** 审批动作只在「审批中」的单据上出现（列定义里按行状态再兜一次） */
const baseColumns = computed(() =>
  buildApprovalColumns(
    {
      onApprove: hasAuth(APPROVAL_PERMS.approve.code) ? row => openAction('approved', row) : undefined,
      onReject: hasAuth(APPROVAL_PERMS.approve.code) ? row => openAction('rejected', row) : undefined,
      onReturn: hasAuth(APPROVAL_PERMS.approve.code) ? row => openAction('returned', row) : undefined,
      onTransfer: hasAuth(APPROVAL_PERMS.edit.code)
        ? row => {
            transferring.value = row;
            transferShow.value = true;
          }
        : undefined
    },
    deptNameOf
  )
);
/**
 * 列设置接线：把基础列接上「勾选 + 拖拽排序 + 导出列」。
 * 20261026-chenweihua：这一页的列定义只有一份（baseColumns），
 * 列设置面板、表格列序、导出列都从它推导，避免三处各写一遍对不上。
 */
const {
  columns,
  defs: columnDefs,
  state: columnState,
  exportColumns
} = useCrmListColumns({
  baseColumns,
  module: 'approval',
  list: 'list'
});

const rowKey = (row: CrmApproval): string => row.id;

/* ---------------- 审批动作 ---------------- */

const actionShow = ref(false);
const actionResult = ref<CrmApprovalAction>('approved');
const actionTarget = ref<CrmApproval | null>(null);
const submitting = ref(false);

function openAction(result: CrmApprovalAction, row: CrmApproval): void {
  actionResult.value = result;
  actionTarget.value = row;
  actionShow.value = true;
}

async function submitAction(remark: string): Promise<void> {
  const target = actionTarget.value;
  if (!target) return;
  submitting.value = true;
  try {
    await approveCrmApproval(target.id, { result: actionResult.value, remark });
    message.success('审批已提交');
    actionShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

/* ---------------- 转他人审批 ---------------- */

async function submitTransfer(payload: { approverId: string; approverName: string }): Promise<void> {
  const target = transferring.value;
  if (!target) return;
  submitting.value = true;
  try {
    const option = userOptions.value.find(item => item.value === payload.approverId);
    await crmApprovalApi.update({
      id: target.id,
      currentApproverId: payload.approverId,
      currentApproverName: option?.name ?? option?.label
    });
    message.success('已转交审批');
    transferShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/* ---------------- 发起申请 ---------------- */

const createShow = ref(false);

async function submitCreate(payload: CrmApprovalCmd): Promise<void> {
  submitting.value = true;
  try {
    await crmApprovalApi.create({
      ...payload,
      applicantId: currentUser.value?.userId === undefined ? undefined : String(currentUser.value.userId),
      applicantName: currentUser.value?.nickName ?? currentUser.value?.userName
    });
    message.success('申请已提交');
    createShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

onMounted(() => {
  loadData().catch(() => undefined);
  loadOptions().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="审批管理" description="订单、回款、退款、报销等单据的审批都在这里流转">
    <template #extra>
      <NButton v-if="hasAuth(APPROVAL_PERMS.add.code)" type="primary" @click="createShow = true">发起申请</NButton>
    </template>

    <NTabs :value="bizCategory" type="line" size="small" class="crm-approval-list__biz" @update:value="handleBizChange">
      <NTabPane v-for="item in APPROVAL_BIZ_OPTIONS" :key="item.value" :name="item.value" :tab="item.label" />
    </NTabs>

    <NSpace :size="8" align="center" class="crm-approval-list__status">
      <NRadioGroup :value="statusCategory" size="small" @update:value="handleStatusChange">
        <NRadioButton v-for="item in APPROVAL_STATUS_OPTIONS" :key="item.value" :value="item.value">
          {{ item.label }}
        </NRadioButton>
      </NRadioGroup>
      <NInput
        :value="keyword"
        placeholder="单号 / 业务名称"
        clearable
        class="crm-approval-list__search"
        @update:value="v => (keyword = v)"
        @keyup:enter="handleSearch"
      />
      <NButton type="primary" @click="handleSearch">查询</NButton>
    </NSpace>

    <CrmListToolbar
      :column-state="columnState"
      module="approval"
      list="list"
      :export-columns="exportColumns"
      export-file-name="订单审批"
      :column-defs="columnDefs"
      @update:column-state="v => (columnState = v)"
    />

    <NDataTable
      class="crm-approval-list__table"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="CRM_APPROVAL_SCROLL_X"
      remote
      :pagination="pagination"
    />

    <ApprovalActionModal
      :show="actionShow"
      :result="actionResult"
      :submitting="submitting"
      @update:show="v => (actionShow = v)"
      @submit="submitAction"
    />
    <ApprovalTransferModal
      :show="transferShow"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (transferShow = v)"
      @submit="submitTransfer"
    />
    <ApprovalCreateModal
      :show="createShow"
      :submitting="submitting"
      @update:show="v => (createShow = v)"
      @submit="submitCreate"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-approval-list__biz {
  margin-bottom: 8px;
}

.crm-approval-list__status {
  margin-bottom: 12px;
}

.crm-approval-list__search {
  width: 220px;
}

.crm-approval-list__table {
  margin-top: 12px;
}
</style>

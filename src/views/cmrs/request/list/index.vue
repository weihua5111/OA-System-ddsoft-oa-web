<script setup lang="ts">
/**
 * 办工申请
 *
 * 20261026-chenweihua：
 * - 数据来源是审批单（契约 §4.3 的 /crm/approval），而契约 §3.6 的 bizType 里
 *   并没有「办工申请」这一类，所以本页按真实枚举渲染，并在口径说明卡里讲清
 *   「办工申请」对应的是哪几个办公事务类型 —— 编一个不存在的枚举值，
 *   后端白名单会直接拒掉，用户只会看到一句看不懂的报错；
 * - 默认看「我发起的」：办工申请是员工提需求的地方，先看自己的单子；
 * - 审批动作只对「审批中」的单据开放。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { approveCrmApproval, crmApprovalApi } from '@/service/api/cmrs';
import { useCrmStore } from '@/store/modules/cmrs';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import type {
  CrmApproval,
  CrmApprovalAction,
  CrmApprovalBizType,
  CrmApprovalCmd,
  CrmApprovalStatus
} from '@/types/api/cmrs';
import { CRM_APPROVAL_BIZ_TYPE_LABEL, CRM_APPROVAL_STATUS_LABEL } from '@/types/api/cmrs';
import { buildCrmOptions } from '@/views/cmrs/utils/dict';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import { REQUEST_PERMS } from '@/views/cmrs/request/perms';
import RequestActionModal from './components/RequestActionModal.vue';
import RequestCreateModal from './components/RequestCreateModal.vue';
import { CRM_REQUEST_SCROLL_X, buildRequestColumns } from './requestColumns';

defineOptions({ name: 'CrmRequestList' });

const message = useMessage();
const { hasAuth } = useAuth();
const authStore = useAuthStore();
const store = useCrmStore();

/** 列表范围 */
type RequestScope = 'mine' | 'approving' | 'all';

const rows = ref<CrmApproval[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const keyword = ref('');
const scope = ref<RequestScope>('mine');
const bizType = ref<CrmApprovalBizType | null>(null);
const status = ref<CrmApprovalStatus | null>(null);

const bizTypeOptions = buildCrmOptions(CRM_APPROVAL_BIZ_TYPE_LABEL);
const statusOptions = buildCrmOptions(CRM_APPROVAL_STATUS_LABEL);

/** 当前登录人 id */
const currentUserId = computed(() => {
  const userId = authStore.userInfo.user?.userId;
  return userId === undefined || userId === null ? '' : String(userId);
});

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmApprovalApi.page({
      pageNum: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value.trim() || undefined,
      bizType: bizType.value ?? undefined,
      status: status.value ?? undefined,
      // 「我发起的」落到申请人、「我审批的」落到当前审批人；两个筛选位都由后端收敛
      applicantId: scope.value === 'mine' ? currentUserId.value || undefined : undefined,
      currentApproverId: scope.value === 'approving' ? currentUserId.value || undefined : undefined
    });
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组，
    // 免得把「查询失败」显示成「没有数据」。
  } finally {
    loading.value = false;
  }
}

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  keyword.value = '';
  scope.value = 'mine';
  bizType.value = null;
  status.value = null;
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleScopeChange(value: string | number | boolean): void {
  scope.value = String(value) as RequestScope;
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

/* ---------------- 弹窗状态 ---------------- */

const createShow = ref(false);
const actionShow = ref(false);
const actionResult = ref<CrmApprovalAction>('approved');
const actionTarget = ref<CrmApproval | null>(null);
const submitting = ref(false);

function openAction(result: CrmApprovalAction, row: CrmApproval): void {
  actionResult.value = result;
  actionTarget.value = row;
  actionShow.value = true;
}

async function submitCreate(payload: CrmApprovalCmd): Promise<void> {
  submitting.value = true;
  try {
    await crmApprovalApi.create({
      ...payload,
      applicantId: currentUserId.value || undefined,
      applicantName: authStore.userInfo.user?.nickName ?? authStore.userInfo.user?.userName
    });
    message.success('申请已提交');
    createShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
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
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

const columns = computed(() =>
  buildRequestColumns({
    onApprove: hasAuth(REQUEST_PERMS.approve.code) ? row => openAction('approved', row) : undefined,
    onReject: hasAuth(REQUEST_PERMS.approve.code) ? row => openAction('rejected', row) : undefined,
    onReturn: hasAuth(REQUEST_PERMS.approve.code) ? row => openAction('returned', row) : undefined
  })
);

const rowKey = (row: CrmApproval): string => row.id;

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

onMounted(() => loadData().catch(() => undefined));
</script>

<template>
  <CrmPageShell title="办工申请" description="请假、出差、借款、请示、拜访等办公事务的申请与审批">
    <template #extra>
      <NButton v-if="hasAuth(REQUEST_PERMS.add.code)" type="primary" @click="createShow = true">发起申请</NButton>
    </template>

    <NAlert type="info" :bordered="false" size="small" class="crm-request__tip">
      契约 §3.6 的审批业务类型里没有独立的「办工申请」枚举，本页按真实枚举渲染； 办工申请对应的是请假 / 出差 / 借款 /
      请示 / 拜访这几类办公事务， 订单、回款、退款、报销四类请到「审批管理」页查看。
    </NAlert>

    <NSpace :size="8" align="center" class="crm-request__filter">
      <NRadioGroup :value="scope" size="small" @update:value="handleScopeChange">
        <NRadioButton value="mine">我发起的</NRadioButton>
        <NRadioButton value="approving">我审批的</NRadioButton>
        <NRadioButton value="all">全部</NRadioButton>
      </NRadioGroup>
      <NInput
        :value="keyword"
        placeholder="单号 / 申请事由"
        clearable
        class="crm-request__search"
        @update:value="v => (keyword = v)"
        @keyup:enter="handleSearch"
      />
      <NSelect
        :value="bizType"
        :options="bizTypeOptions"
        clearable
        placeholder="业务类型"
        class="crm-request__item"
        @update:value="v => (bizType = v)"
      />
      <NSelect
        :value="status"
        :options="statusOptions"
        clearable
        placeholder="审批状态"
        class="crm-request__item"
        @update:value="v => (status = v)"
      />
      <NButton type="primary" @click="handleSearch">查询</NButton>
      <NButton @click="handleReset">重置</NButton>
    </NSpace>

    <NDataTable
      class="crm-request__table"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="CRM_REQUEST_SCROLL_X"
      remote
      :pagination="pagination"
    >
      <template #empty>
        <NEmpty description="暂无办工申请" size="small" />
      </template>
    </NDataTable>

    <RequestCreateModal
      :show="createShow"
      :submitting="submitting"
      @update:show="v => (createShow = v)"
      @submit="submitCreate"
    />
    <RequestActionModal
      :show="actionShow"
      :result="actionResult"
      :submitting="submitting"
      @update:show="v => (actionShow = v)"
      @submit="submitAction"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-request__tip {
  margin-bottom: 12px;
}

.crm-request__filter {
  margin-bottom: 12px;
}

.crm-request__search {
  width: 220px;
}

.crm-request__item {
  width: 150px;
}
</style>

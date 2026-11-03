<script setup lang="ts">
/**
 * 邮件群发（结构级 1:1 对齐原型《邮件群发》，新建弹窗对齐《新建群发_1》）
 *
 * 20261030-chenweihua：页面的骨架与短信群发完全一样，逻辑收敛到
 * useMassSendTaskPage，本页只提供接口、权限码与三处表头措辞。
 *
 * <p><b>页签</b>：群发记录 / 群发审核 / 邮件模板。
 * 邮件模板不再在本页重写一套模板表 —— 模板库在本仓是独立页面
 * （/crms/marketing/template/email），点页签直接跳过去。
 *
 * <p><b>已知差距（后端缺接口 / 缺入参）**：
 * - 「发送时间」筛选：后端查询对象只有一组日期区间且落在 create_time 上（即「提交时间」），
 *   「发送时间」当前只对已加载的这一页生效，页面上写明；
 * - 「发送人员」多选：后端入参只接受一个人，多选时改为对已加载的这一页过滤；
 * - 「审批时间」筛选：后端群发查询没有这个入参，只对已加载的这一页生效。
 */
import { computed } from 'vue';
import {
  auditCrmEmailTask,
  crmEmailTaskApi,
  revokeCrmEmailTask,
  sendCrmEmailTask,
  submitCrmEmailTask
} from '@/service/api/crms';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { MARKETING_PERMS } from '@/views/crms/marketing/perms';
import MassSendFilterBar from '@/views/crms/marketing/components/MassSendFilterBar.vue';
import MassSendAuditFilterBar from '@/views/crms/marketing/components/MassSendAuditFilterBar.vue';
import MassSendCreateModal from '@/views/crms/marketing/components/MassSendCreateModal.vue';
import MassSendInfoModal from '@/views/crms/marketing/components/MassSendInfoModal.vue';
import MassSendReviewModal from '@/views/crms/marketing/components/MassSendReviewModal.vue';
import MassSendRevokeModal from '@/views/crms/marketing/components/MassSendRevokeModal.vue';
import { useMassSendTaskPage } from '@/views/crms/marketing/components/useMassSendTaskPage';
import { crmScrollX } from '@/views/crms/utils/column';

defineOptions({ name: 'CrmEmailTaskList' });

const { hasAuth } = useAuth();

const {
  activeTab,
  auditFilters,
  channel,
  checkedRowKeys,
  columnDefs,
  columnState,
  columns,
  createShow,
  customers,
  editingTask,
  exportColumns,
  exportQuery,
  filters,
  handleInvert,
  handleMoreSelect,
  handlePageChange,
  handlePageSizeChange,
  handleReset,
  handleSearch,
  handleSelectAll,
  handleTabChange,
  infoShow,
  infoTask,
  loading,
  moreOptions,
  openCreate,
  page,
  pageSize,
  reviewShow,
  reviewingTask,
  revokeShow,
  revokingTask,
  rowKey,
  rows,
  submitCreate,
  submitReview,
  submitRevoke,
  submitting,
  tabs,
  total,
  userOptions
} = useMassSendTaskPage({
  module: 'email-task',
  channel: 'email',
  labels: { content: '邮件标题', count: '邮件数量', arrive: '到达数量' },
  perms: {
    add: MARKETING_PERMS.emailTask.add.code,
    edit: MARKETING_PERMS.emailTask.edit.code,
    remove: MARKETING_PERMS.emailTask.remove.code,
    audit: MARKETING_PERMS.emailTask.audit.code,
    send: MARKETING_PERMS.emailTask.send.code
  },
  api: crmEmailTaskApi,
  auditApi: auditCrmEmailTask,
  submitApi: submitCrmEmailTask,
  revokeApi: revokeCrmEmailTask,
  sendApi: sendCrmEmailTask,
  templateRoute: '/crms/marketing/template/email',
  templateTabLabel: '邮件模板'
});

/** 新建群发按钮的权限 */
const canAdd = computed(() => hasAuth(MARKETING_PERMS.emailTask.add.code));

/** 导出文件名 */
const EXPORT_FILE_NAME = '邮件群发';
</script>

<template>
  <CrmPageShell title="邮件群发" description="按客户或联系人批量发邮件，任务需审核通过后才进入发送">
    <NTabs :value="activeTab" type="line" class="crm-email-task__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in tabs" :key="tab.key" :name="tab.key">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
    </NTabs>

    <MassSendAuditFilterBar
      v-if="activeTab === 'audit'"
      :filters="auditFilters"
      :user-options="userOptions"
      :loading="loading"
      @update:filters="v => (auditFilters = v)"
      @search="handleSearch"
      @reset="handleReset"
    />
    <MassSendFilterBar
      v-else
      :filters="filters"
      :user-options="userOptions"
      @update:filters="v => (filters = v)"
      @search="handleSearch"
      @reset="handleReset"
    />

    <NAlert
      v-if="activeTab !== 'audit' && filters.sendDateRange"
      type="warning"
      :bordered="false"
      size="small"
      class="crm-email-task__tip"
    >
      后端群发任务的查询只提供一组日期区间（落在提交时间上），「发送时间」当前只对已加载的这一页生效。
    </NAlert>
    <NAlert
      v-if="activeTab !== 'audit' && filters.senderIds.length > 1"
      type="warning"
      :bordered="false"
      size="small"
      class="crm-email-task__tip"
    >
      后端「发送人员」过滤入参只接受一个人，多选时改为对已加载的这一页过滤。
    </NAlert>
    <NAlert
      v-if="activeTab === 'audit' && auditFilters.auditDateRange"
      type="warning"
      :bordered="false"
      size="small"
      class="crm-email-task__tip"
    >
      后端群发查询没有「审批时间」入参，这一项当前只对已加载的这一页生效。
    </NAlert>

    <CrmListToolbar
      module="email-task"
      :list="activeTab === 'audit' ? 'audit' : 'list'"
      :column-state="columnState"
      :query="exportQuery"
      :export-columns="exportColumns"
      :export-file-name="EXPORT_FILE_NAME"
      :column-defs="columnDefs"
      :show-add="false"
      :show-import="false"
      :show-sort="false"
      :show-column-setting="false"
      :show-batch-edit="false"
      :show-view-switch="false"
      @update:column-state="v => (columnState = v)"
    >
      <template #actions>
        <NButton v-if="canAdd" type="primary" @click="openCreate">新建群发</NButton>
      </template>
    </CrmListToolbar>

    <NDataTable
      class="crm-email-task__table"
      size="small"
      :bordered="false"
      :checked-row-keys="checkedRowKeys"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="crmScrollX(columns)"
      remote
      :pagination="false"
      @update:checked-row-keys="v => (checkedRowKeys = v as string[])"
    >
      <template #empty>
        <NEmpty description="暂无邮件群发任务" size="small" />
      </template>
    </NDataTable>

    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="total"
      :selected-count="checkedRowKeys.length"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
      @select-all="handleSelectAll"
      @invert="handleInvert"
    >
      <template #actions>
        <NDropdown :options="moreOptions" trigger="click" @select="handleMoreSelect">
          <NButton size="small">
            更多操作
            <template #icon>
              <span>▾</span>
            </template>
          </NButton>
        </NDropdown>
      </template>
    </CrmListFooter>

    <MassSendCreateModal
      :show="createShow"
      :channel="channel"
      :customers="customers"
      :submitting="submitting"
      :task="editingTask"
      @update:show="v => (createShow = v)"
      @submit="submitCreate"
    />
    <MassSendInfoModal :show="infoShow" :task="infoTask" :channel="channel" @update:show="v => (infoShow = v)" />
    <MassSendReviewModal
      :show="reviewShow"
      :task-name="reviewingTask?.taskName ?? ''"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (reviewShow = v)"
      @submit="submitReview"
    />
    <MassSendRevokeModal
      :show="revokeShow"
      :task-name="revokingTask?.taskName ?? ''"
      :submitting="submitting"
      @update:show="v => (revokeShow = v)"
      @submit="submitRevoke"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-email-task__tabs {
  margin-bottom: 12px;
}

.crm-email-task__tip {
  margin-bottom: 12px;
}
</style>

<script setup lang="ts">
/**
 * 邮件群发（结构级 1:1 对齐原型《邮件群发》）
 *
 * 20261027-chenweihua：这一页逐项照原型抄，差异都写在这里：
 *
 * <p><b>页签</b>：群发记录 / 群发审核 / 邮件模板（原型截图第一行，顺序照抄）。
 *
 * <p><b>筛选行</b>：搜索关键词 / 群发状态 / 发送人员 / 提交时间 / 发送时间 / 查询 / 重置。
 *
 * <p><b>工具栏</b>：新建群发 / 导出⌄。
 *
 * <p><b>列</b>：邮件标题 / 发送人员 / 群发状态 / 邮件数量 / 到达数量 / 提交时间 / 发送时间 / 操作（详情 · 删除）。
 *
 * <p><b>底栏</b>：全选 / 反选 / 更多操作⌄（提交审核 · 撤销 · 编辑 · 删除记录）+ 分页器。
 * 原型行内只有「详情 / 删除」，提交审核 / 撤销 / 编辑是原型没有的额外动作，
 * 按规矩挪到底栏「更多操作⌄」，对勾选行生效。
 *
 * <p><b>已知差距（后端缺接口 / 缺入参）**：
 * - 「邮件模板」页签：结构已按原型《邮件模板》搭全（筛选行 / 工具栏 / 五列 / 底栏），
 *   但后端没有邮件模板表与接口（进度总表 BP-12），所以这一档暂时没有数据，
 *   页面写明「接口未就绪」而不是塞假数据；
 * - 「发送时间」筛选：后端查询对象只有一组日期区间且落在 create_time 上（即「提交时间」），
 *   「发送时间」当前只对已加载的这一页生效，页面上写明；
 * - 「发送人员」多选：后端入参只接受一个人，多选时改为对已加载的这一页过滤。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { auditCrmEmailTask, crmEmailTaskApi, revokeCrmEmailTask, submitCrmEmailTask } from '@/service/api/cmrs';
import { useCrmStore } from '@/store/modules/cmrs';
import { useAuth } from '@/hooks/business/auth';
import type { CrmEmailTask } from '@/types/api/cmrs';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/cmrs/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/cmrs/components/CrmListFooter.vue';
import { useCrmListColumns } from '@/views/cmrs/utils/list-columns';
import type { CrmColumnState } from '@/views/cmrs/utils/column';
import { MARKETING_PERMS } from '@/views/cmrs/marketing/perms';
import {
  type MassSendFilterValue,
  type MassSendPayload,
  buildMassSendQuery,
  createMassSendFilters
} from '@/views/cmrs/marketing/massSend';
import { fetchCrmCustomerOptions, fetchCrmUserOptions } from '@/views/cmrs/utils/crm-picker';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';
import MassSendAuditModal from '@/views/cmrs/marketing/components/MassSendAuditModal.vue';
import MassSendAuditFilterBar from '@/views/cmrs/marketing/components/MassSendAuditFilterBar.vue';
import {
  type MassSendAuditFilterValue,
  buildMassSendAuditQuery,
  createMassSendAuditFilters,
  filterAuditRowsByApproveTime
} from '@/views/cmrs/marketing/components/massSendAudit';
import {
  CRM_MASS_SEND_AUDIT_SCROLL_X,
  buildMassSendAuditColumns
} from '@/views/cmrs/marketing/components/massSendAuditColumns';
import MassSendTemplateFilterBar from '@/views/cmrs/marketing/components/MassSendTemplateFilterBar.vue';
import MassSendTemplateFormModal from '@/views/cmrs/marketing/components/MassSendTemplateFormModal.vue';
import MassSendTemplateCategoryModal from '@/views/cmrs/marketing/components/MassSendTemplateCategoryModal.vue';
import {
  type MassSendTemplateFilterValue,
  type MassSendTemplateFormValue,
  type MassSendTemplateRow,
  createMassSendTemplateFilters
} from '@/views/cmrs/marketing/components/massSendTemplate';
import {
  CRM_MASS_SEND_TEMPLATE_SCROLL_X,
  buildMassSendTemplateColumns
} from '@/views/cmrs/marketing/components/massSendTemplateColumns';
import MassSendDetailModal from '@/views/cmrs/marketing/components/MassSendDetailModal.vue';
import MassSendFilterBar from '@/views/cmrs/marketing/components/MassSendFilterBar.vue';
import MassSendFormModal from '@/views/cmrs/marketing/components/MassSendFormModal.vue';
import { CRM_MASS_SEND_SCROLL_X, buildMassSendColumns } from '@/views/cmrs/marketing/components/massSendColumns';
import { fetchMassSendContactOptions } from '@/views/cmrs/marketing/components/useMassSendTargets';
import type { MassSendContactOption } from '@/views/cmrs/marketing/components/useMassSendTargets';

defineOptions({ name: 'CrmEmailTaskList' });

/** 页签：群发记录 / 群发审核 / 邮件模板 */
type MassSendTabKey = 'records' | 'audit' | 'template';

const MASS_SEND_TABS: { key: MassSendTabKey; label: string }[] = [
  { key: 'records', label: '群发记录' },
  { key: 'audit', label: '群发审核' },
  { key: 'template', label: '邮件模板' }
];

/** 表头文案：邮件这边是「邮件标题 / 邮件数量 / 到达数量」 */
const COLUMN_LABELS = { content: '邮件标题', count: '邮件数量', arrive: '到达数量' };

const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();
const store = useCrmStore();

const rows = ref<CrmEmailTask[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref<MassSendFilterValue>(createMassSendFilters());
const customerOptions = ref<CrmPickerOption[]>([]);
const contactOptions = ref<MassSendContactOption[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const optionsLoading = ref(false);
const activeTab = ref<MassSendTabKey>('records');
/** 审核档的筛选态（与记录档分开，两档的筛选位本来就不一样） */
const auditFilters = ref<MassSendAuditFilterValue>(createMassSendAuditFilters());
/** 模板档的筛选态（第三档页签，筛选位与前两档都不同） */
const templateFilters = ref<MassSendTemplateFilterValue>(createMassSendTemplateFilters());
/**
 * 模板档的行。
 *
 * 20261028-chenweihua：后端还没有模板表与接口（BP-12），这里保持为空数组 ——
 * 不塞假数据冒充模板，结构先照原型搭好，接口就绪后直接接上。
 */
const templateRows = ref<MassSendTemplateRow[]>([]);

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    if (activeTab.value === 'audit') {
      const query = buildMassSendAuditQuery(auditFilters.value, page.value, pageSize.value);
      const res = await crmEmailTaskApi.page(query);
      // 20261027-chenweihua：审批时间后端没有入参，只对已加载的这一页生效
      rows.value = filterAuditRowsByApproveTime(res.rows, auditFilters.value);
      total.value = res.total;
      return;
    }
    const query = buildMassSendQuery(filters.value, page.value, pageSize.value);
    const res = await crmEmailTaskApi.page(query);
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

async function loadOptions(): Promise<void> {
  optionsLoading.value = true;
  try {
    const [customers, contacts, users] = await Promise.all([
      fetchCrmCustomerOptions(),
      fetchMassSendContactOptions(),
      fetchCrmUserOptions()
    ]);
    customerOptions.value = customers;
    contactOptions.value = contacts;
    userOptions.value = users;
  } catch {
    // 20261026-chenweihua：失败已冒泡，不塞空数组假装「没有可选目标」。
  } finally {
    optionsLoading.value = false;
  }
}

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = createMassSendFilters();
  auditFilters.value = createMassSendAuditFilters();
  templateFilters.value = createMassSendTemplateFilters();
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleTabChange(value: string): void {
  activeTab.value = value as MassSendTabKey;
  checkedRowKeys.value = [];
  page.value = 1;
  // 模板档没有后端接口，不发请求
  if (activeTab.value === 'template') {
    total.value = 0;
    return;
  }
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

/* ---------------- 弹窗状态 ---------------- */

const formShow = ref(false);
const editingTask = ref<CrmEmailTask | null>(null);
const auditShow = ref(false);
const auditingTask = ref<CrmEmailTask | null>(null);
const detailShow = ref(false);
const detailTask = ref<CrmEmailTask | null>(null);
const submitting = ref(false);

function openCreate(): void {
  editingTask.value = null;
  formShow.value = true;
}

function openEdit(row: CrmEmailTask): void {
  editingTask.value = row;
  formShow.value = true;
}

function openAudit(row: CrmEmailTask): void {
  auditingTask.value = row;
  auditShow.value = true;
}

function openDetail(row: CrmEmailTask): void {
  detailTask.value = row;
  detailShow.value = true;
}

async function submitForm(payload: MassSendPayload): Promise<void> {
  submitting.value = true;
  try {
    if (editingTask.value) {
      await crmEmailTaskApi.update({ ...payload, id: editingTask.value.id });
      message.success('群发任务已更新');
    } else {
      await crmEmailTaskApi.create({ ...payload, status: 'draft' });
      message.success('群发任务已创建');
    }
    formShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

async function submitAudit(payload: { pass: boolean; remark: string }): Promise<void> {
  const target = auditingTask.value;
  if (!target) return;
  submitting.value = true;
  try {
    await auditCrmEmailTask(target.id, payload);
    message.success('审核已提交');
    auditShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

function handleRemove(row: CrmEmailTask): void {
  dialog.warning({
    title: '删除群发任务',
    content: `确认删除群发任务「${row.taskName}」？删除为逻辑删除，列表不再展示。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmEmailTaskApi.remove(row.id);
        message.success('群发任务已删除');
        store.bump();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/**
 * 提交审核。
 *
 * 20261026-chenweihua：提交后任务进入「待审核」，要审核人点通过才会真的发出去 ——
 * 这点必须让发起人看见，否则会以为「提交了就已经发出去了」。
 */
function handleSubmitAudit(row: CrmEmailTask): void {
  dialog.warning({
    title: '提交审核',
    content: `确认提交群发任务「${row.taskName}」进入审核？审核通过后才会进入发送队列。`,
    positiveText: '确认提交',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await submitCrmEmailTask(row.id);
        message.success('已提交审核');
        store.bump();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 撤销：待审核 / 待发送都能撤，撤回到未提交后可重新编辑 */
function handleRevoke(row: CrmEmailTask): void {
  dialog.warning({
    title: '撤销群发任务',
    content: `确认撤销群发任务「${row.taskName}」？撤销后任务回到未提交，可重新编辑后再提交。`,
    positiveText: '确认撤销',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await revokeCrmEmailTask(row.id);
        message.success('群发任务已撤销');
        store.bump();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/* ---------------- 模板档（第三档页签） ---------------- */

const templateFormShow = ref(false);
const templateCategoryShow = ref(false);
const editingTemplate = ref<MassSendTemplateRow | null>(null);
const templateForm = ref<MassSendTemplateFormValue>({ content: '', category: 'blessing' });

function openTemplateCreate(): void {
  editingTemplate.value = null;
  templateForm.value = { content: '', category: 'blessing' };
  templateFormShow.value = true;
}

function openTemplateEdit(row: MassSendTemplateRow): void {
  editingTemplate.value = row;
  templateForm.value = { content: row.content, category: 'blessing' };
  templateFormShow.value = true;
}

/**
 * 20261028-chenweihua：模板保存没有后端接口（BP-12），
 * 这里不假装保存成功 —— 直接告诉用户还没接，并把这一条记进进度总表。
 */
function handleTemplateSubmit(payload: MassSendTemplateFormValue): void {
  message.warning('邮件模板的后端表与接口还没有（进度总表 BP-12），暂时无法保存模板');
  templateFormShow.value = false;
  templateForm.value = { content: '', category: payload.category };
}

/** 20261028-chenweihua：模板删除同样没有后端接口，不能假装删掉了 */
function handleTemplateRemove(_row: MassSendTemplateRow): void {
  message.warning('邮件模板的后端表与接口还没有（进度总表 BP-12），暂时无法删除模板');
}

/* ---------------- 更多操作⌄（勾选行生效） ---------------- */

const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  if (activeTab.value === 'template') {
    if (hasAuth(MARKETING_PERMS.emailTask.remove.code)) options.push({ label: '删除记录', key: 'remove' });
    return options;
  }
  if (activeTab.value === 'audit') {
    if (hasAuth(MARKETING_PERMS.emailTask.audit.code)) options.push({ label: '审核', key: 'audit' });
  } else if (hasAuth(MARKETING_PERMS.emailTask.edit.code)) {
    options.push({ label: '提交审核', key: 'submit' });
    options.push({ label: '撤销', key: 'revoke' });
    options.push({ label: '编辑', key: 'edit' });
  }
  if (hasAuth(MARKETING_PERMS.emailTask.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  return options;
});

function selectedRows(): CrmEmailTask[] {
  return rows.value.filter(row => checkedRowKeys.value.includes(row.id));
}

function handleMoreSelect(key: string): void {
  const targets = selectedRows();
  if (!targets.length) {
    message.warning('至少需选择1条数据');
    return;
  }
  if (key === 'submit') {
    targets.forEach(row => handleSubmitAudit(row));
    return;
  }
  if (key === 'revoke') {
    targets.forEach(row => handleRevoke(row));
    return;
  }
  if (key === 'edit') {
    openEdit(targets[0]);
    return;
  }
  if (key === 'audit') {
    openAudit(targets[0]);
    return;
  }
  if (key === 'remove') {
    handleRemoveSelected(targets).catch(() => undefined);
  }
}

async function handleRemoveSelected(targets: CrmEmailTask[]): Promise<void> {
  dialog.warning({
    title: '删除群发任务',
    content: `确认删除勾选的 ${targets.length} 个群发任务？删除为逻辑删除，列表不再展示。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const results = await Promise.allSettled(targets.map(row => crmEmailTaskApi.remove(row.id)));
        const failed = results.filter(result => result.status === 'rejected').length;
        if (failed) {
          message.warning(`已删除 ${targets.length - failed} 个，${failed} 个失败（原因见全局提示）`);
        } else {
          message.success(`已删除 ${targets.length} 个群发任务`);
        }
        checkedRowKeys.value = [];
        store.bump();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/* ---------------- 全选 / 反选 ---------------- */

function handleSelectAll(): void {
  checkedRowKeys.value = rows.value.map(row => row.id);
}

function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = rows.value.filter(row => !selected.has(row.id)).map(row => row.id);
}

/* ---------------- 列 ---------------- */

/**
 * 20261027-chenweihua：记录档与审核档的列不同（原型的两档各有一份列），
 * 所以这里挂两套列设置（list 名不同，持久化互不干扰），按当前页签取用。
 */
const recordBaseColumns = computed(() =>
  buildMassSendColumns<CrmEmailTask>(
    {
      onDetail: row => openDetail(row),
      onRemove: hasAuth(MARKETING_PERMS.emailTask.remove.code) ? row => handleRemove(row) : undefined
    },
    COLUMN_LABELS
  )
);

const auditBaseColumns = computed(() =>
  buildMassSendAuditColumns<CrmEmailTask>(
    { onDetail: row => openDetail(row) },
    { content: COLUMN_LABELS.content, count: COLUMN_LABELS.count }
  )
);

/**
 * 20261028-chenweihua：模板档的列是第三份（原型模板页自己有一份列），
 * 第一列的表头文案按渠道不同，由 TEMPLATE_CONTENT_LABEL 给出。
 */
const TEMPLATE_CONTENT_LABEL = '模板标题';

const templateBaseColumns = computed(() =>
  buildMassSendTemplateColumns(
    {
      onEdit: row => openTemplateEdit(row),
      onRemove: row => handleTemplateRemove(row)
    },
    { content: TEMPLATE_CONTENT_LABEL }
  )
);

const recordColumns = useCrmListColumns({
  baseColumns: recordBaseColumns,
  module: 'email-task',
  list: 'list',
  fixedKeys: ['action'],
  selection: true
});

const auditColumns = useCrmListColumns({
  baseColumns: auditBaseColumns,
  module: 'email-task',
  list: 'audit',
  fixedKeys: ['action'],
  selection: true
});

const templateColumns = useCrmListColumns({
  baseColumns: templateBaseColumns,
  module: 'email-task',
  list: 'template',
  fixedKeys: ['action'],
  selection: true
});

/** 当前页签用的列 */
const columns = computed(() => {
  if (activeTab.value === 'audit') return auditColumns.columns.value;
  if (activeTab.value === 'template') return templateColumns.columns.value;
  return recordColumns.columns.value;
});

/** 当前页签用的列定义（列设置面板） */
const columnDefs = computed(() => {
  if (activeTab.value === 'audit') return auditColumns.defs.value;
  if (activeTab.value === 'template') return templateColumns.defs.value;
  return recordColumns.defs.value;
});

/** 当前页签用的列状态 */
const columnState = computed<CrmColumnState>({
  get: () => {
    if (activeTab.value === 'audit') return auditColumns.state.value;
    if (activeTab.value === 'template') return templateColumns.state.value;
    return recordColumns.state.value;
  },
  set: value => {
    if (activeTab.value === 'audit') auditColumns.state.value = value;
    else if (activeTab.value === 'template') templateColumns.state.value = value;
    else recordColumns.state.value = value;
  }
});

/** 当前页签用的导出列 */
const exportColumns = computed(() => {
  if (activeTab.value === 'audit') return auditColumns.exportColumns.value;
  if (activeTab.value === 'template') return templateColumns.exportColumns.value;
  return recordColumns.exportColumns.value;
});

const rowKey = (row: CrmEmailTask): string => row.id;

/** 模板档的行 key */
const templateRowKey = (row: MassSendTemplateRow): string => row.id;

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
  <CrmPageShell title="邮件群发" description="按客户或联系人批量发短信，任务需审核通过后才进入发送">
    <NTabs :value="activeTab" type="line" class="crm-email-task__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in MASS_SEND_TABS" :key="tab.key" :name="tab.key" :tab="tab.label" />
    </NTabs>

    <template v-if="activeTab !== 'template'">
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

      <NAlert v-if="filters.sendDateRange" type="warning" :bordered="false" size="small" class="crm-email-task__tip">
        后端群发任务的查询只提供一组日期区间（落在提交时间上），「发送时间」当前只对已加载的这一页生效。
      </NAlert>
      <NAlert
        v-if="filters.senderIds.length > 1"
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
        :query="activeTab === 'audit' ? auditFilters : filters"
        :export-columns="exportColumns"
        export-file-name="邮件群发"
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
          <NButton v-if="hasAuth(MARKETING_PERMS.emailTask.add.code)" type="primary" @click="openCreate">
            新建群发
          </NButton>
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
        :scroll-x="activeTab === 'audit' ? CRM_MASS_SEND_AUDIT_SCROLL_X : CRM_MASS_SEND_SCROLL_X"
        remote
        :pagination="false"
        @update:checked-row-keys="v => (checkedRowKeys = v as string[])"
      >
        <template #empty>
          <NEmpty description="暂无邮件群发任务" size="small" />
        </template>
      </NDataTable>
    </template>

    <!-- 原型第三档是「邮件模板」：结构照原型搭全，数据位等后端模板接口（BP-12） -->
    <template v-else>
      <MassSendTemplateFilterBar
        :filters="templateFilters"
        :user-options="userOptions"
        @update:filters="v => (templateFilters = v)"
        @search="handleSearch"
        @reset="handleReset"
      />

      <NAlert type="info" :bordered="false" size="small" class="crm-email-task__tip">
        后端尚未提供邮件模板的表与接口（进度总表 BP-12），这一档的结构已按原型搭好，列表暂时没有数据。
      </NAlert>

      <CrmListToolbar
        module="email-task"
        list="template"
        :column-state="columnState"
        :query="templateFilters"
        :export-columns="exportColumns"
        export-file-name="邮件模板"
        :column-defs="columnDefs"
        :show-add="false"
        :show-import="false"
        :show-export="false"
        :show-sort="false"
        :show-column-setting="false"
        :show-batch-edit="false"
        :show-view-switch="false"
        @update:column-state="v => (columnState = v)"
      >
        <template #actions>
          <NButton type="primary" @click="openTemplateCreate">新建模板</NButton>
          <NButton @click="templateCategoryShow = true">分类管理</NButton>
        </template>
      </CrmListToolbar>

      <NDataTable
        class="crm-email-task__table"
        size="small"
        :bordered="false"
        :checked-row-keys="checkedRowKeys"
        :columns="columns"
        :data="templateRows"
        :row-key="templateRowKey"
        :scroll-x="CRM_MASS_SEND_TEMPLATE_SCROLL_X"
        remote
        :pagination="false"
        @update:checked-row-keys="v => (checkedRowKeys = v as string[])"
      >
        <template #empty>
          <NEmpty description="暂无邮件模板" size="small" />
        </template>
      </NDataTable>
    </template>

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

    <MassSendFormModal
      :show="formShow"
      :task="editingTask"
      :customer-options="customerOptions"
      :contact-options="contactOptions"
      :options-loading="optionsLoading"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />
    <MassSendAuditModal
      :show="auditShow"
      :task-name="auditingTask?.taskName ?? ''"
      :submitting="submitting"
      @update:show="v => (auditShow = v)"
      @submit="submitAudit"
    />
    <MassSendDetailModal
      :show="detailShow"
      :task="detailTask"
      :content-label="COLUMN_LABELS.content"
      :count-label="COLUMN_LABELS.count"
      @update:show="v => (detailShow = v)"
    />
    <MassSendTemplateFormModal
      :show="templateFormShow"
      :template="editingTemplate"
      :content-label="TEMPLATE_CONTENT_LABEL"
      :value="templateForm"
      :submitting="submitting"
      @update:show="v => (templateFormShow = v)"
      @update:value="v => (templateForm = v)"
      @submit="handleTemplateSubmit"
    />
    <MassSendTemplateCategoryModal :show="templateCategoryShow" @update:show="v => (templateCategoryShow = v)" />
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

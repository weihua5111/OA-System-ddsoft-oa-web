<script setup lang="ts">
/**
 * 工作报告（结构级 1:1 对齐原型《工作报告》）
 *
 * 20261027-chenweihua：这一页的结构逐项照原型抄，差异都写在这里：
 *
 * <p><b>页签</b>：提交给我的 / 我提交的 / 下属提交的 / 报告统计。
 * 原型的顺序就是这四个（截图第一行），不按「全部 / 我的 / 下属」那套通用页签改 ——
 * 工作报告的三个列表页签是三种**业务视角**（待我批阅 / 我写的 / 我下属写的），
 * 不是同一条数据的归属筛选。
 *
 * <p><b>各页签的取数口径</b>（后端 `WorkReportQuery.relation`，BP-13 起）：
 * - 提交给我的：relation=received，按报告的**接收人** = 当前登录人；
 * - 我提交的：relation=submitted，按**提交人** = 当前登录人；
 * - 下属提交的：relation=subordinate，按本部门且提交人 ≠ 当前登录人（自己不算自己的下属）。
 *
 * <p><b>筛选行</b>：搜索关键词 / 报告类型 / 批阅状态 / 提交部门 / 提交人员 / 查询 / 重置。
 *
 * <p><b>工具栏</b>：添加 / 导出 ……（原型没有「导入」「排序」「列表」）。
 * 「全选 / 反选 / 更多操作⌄」在**底栏**，不在工具栏。
 *
 * <p><b>列</b>：报告标题 / 提交人员 / 报告类型 / 批阅状态 / 提交时间 / 操作。
 *
 * <p><b>行内动作</b>：详情（跳《报告详情》页）。编辑 / 标记已阅 / 删除是原型没有的额外动作，
 * 按「原型没有的额外动作挪到更多操作」的规矩放到底栏「更多操作⌄」下拉，对勾选行生效。
 *
 * <p><b>已知差距（后端暂无字段/入参）**：
 * - 「提交部门」列后端只有 dept_id，页面上按人员目录反查成部门名；
 * - 「标记已阅」没有独立接口，走 update 的「已提交 → 已阅」单向流转，
 *   且必须把原记录整条回传（否则后端会把没传的字段置空，表现为「阅完就没内容了」）。
 * - 报告统计的完成率是前端按提交记录折算的（后端无统计端点）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { crmWorkReportApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { useCrmListColumns } from '@/views/crms/utils/list-columns';
import type {
  CrmDataScope,
  CrmWorkReport,
  CrmWorkReportCmd,
  CrmWorkReportQuery,
  CrmWorkReportStatus,
  CrmWorkReportType
} from '@/types/api/crms';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { WORK_REPORT_PERMS } from '@/views/crms/office/perms';
import {
  OFFICE_WORK_REPORT_APPROVE_STATUS_OPTIONS,
  OFFICE_WORK_REPORT_TYPE_OPTIONS
} from '@/views/crms/office/components/officeDict';
import WorkReportFormModal from '@/views/crms/office/components/WorkReportFormModal.vue';
import { crmScrollX } from '@/views/crms/utils/column';
import CrmWorkReportStatsGrid from './components/CrmWorkReportStatsGrid.vue';
import {
  WORK_REPORT_DEFAULT_COLUMN_KEYS,
  WORK_REPORT_FIXED_COLUMN_KEYS,
  buildWorkReportColumns
} from './workReportColumns';

defineOptions({ name: 'CrmOfficeWorkReport' });

/** 页签取值（顺序与原型一致） */
type WorkReportTabKey = 'pending' | 'mine' | 'subordinate' | 'stats';

const WORK_REPORT_TABS: { key: WorkReportTabKey; label: string }[] = [
  { key: 'pending', label: '提交给我的' },
  { key: 'mine', label: '我提交的' },
  { key: 'subordinate', label: '下属提交的' },
  { key: 'stats', label: '报告统计' }
];

const router = useRouter();
const route = useRoute();
const message = useMessage();
const dialog = useDialog();
const { hasAuth, hasRole } = useAuth();
const store = useCrmStore();

const rows = ref<CrmWorkReport[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const optionFailed = ref(false);

/** 当前页签 */
const activeTab = ref<WorkReportTabKey>('pending');
/** 报告统计的粒度 */
const statsReportType = ref<CrmWorkReportType>('daily');

/**
 * URL 上带的 relation → 页签。
 *
 * 20261031-chenweihua（BP-13）：《报告统计》页的三个页签跳过来时带 relation，
 * 这里据此落到对应的那一档 —— 否则三个入口落点完全一样，页签切了等于没切。
 */
const RELATION_TAB: Record<string, WorkReportTabKey> = {
  received: 'pending',
  submitted: 'mine',
  subordinate: 'subordinate'
};

const isSuper = computed(() => hasRole(['superadmin', 'admin']));

/** 筛选模型 */
const filters = ref({
  keyword: '',
  reportType: null as CrmWorkReportType | null,
  status: null as CrmWorkReportStatus | null,
  deptId: null as string | null,
  submitterId: null as string | null
});

/** 部门下拉选项（从人员目录去重生成，不写死） */
const deptOptions = computed(() => {
  const map = new Map<string, string>();
  userOptions.value.forEach(item => {
    if (item.deptId && item.deptName) map.set(String(item.deptId), item.deptName);
  });
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

/**
 * 当前页签的数据范围口径。
 *
 * 20261027-chenweihua：显式按部门筛选时不下发 scope ——
 * 后端 `CrmDataScopeResolver` 看到显式的 dept_id 就不再叠加归属收敛，
 * 若同时下发 scope='all'，显式部门条件会被清掉，「按部门筛」等于没筛。
 *
 * 20261031-chenweihua（BP-13）：三个页签改用后端的 `relation` 入参 ——
 * submitted 我提交的（按提交人）/ received 提交给我的（按接收人）/ subordinate 我下属的
 * （按本部门且排除自己）。这三个是**三种业务视角**，不是同一条数据的归属筛选；
 * 此前这一页是靠 scope 硬凑的，三个页签筛出来的东西差别不大。
 * 后端认了 relation 之后就不再叠加通用收敛，所以这里不再下发 scope。
 */
const statsScope = computed<CrmDataScope>(() => (isSuper.value ? 'all' : 'subordinate'));

/** 组装当前页签 + 筛选条件的查询 */
function buildQuery(): CrmWorkReportQuery {
  const deptId = filters.value.deptId ?? undefined;
  const query: CrmWorkReportQuery = {
    pageNum: page.value,
    pageSize: pageSize.value,
    keyword: filters.value.keyword.trim() || undefined,
    reportType: filters.value.reportType ?? undefined,
    submitterId: filters.value.submitterId ?? undefined,
    deptId
  };

  if (activeTab.value === 'pending') {
    // 提交给我的 = 接收人是我（BP-13 之前只能拿「未批阅」近似）
    query.relation = 'received';
    query.status = filters.value.status ?? undefined;
    return query;
  }

  query.status = filters.value.status ?? undefined;
  if (activeTab.value === 'mine') {
    query.relation = 'submitted';
    return query;
  }
  // 下属提交的：同部门且排除自己（自己不算自己的下属）
  query.relation = 'subordinate';
  return query;
}

/**
 * 导出用的查询条件。
 *
 * 20261027-chenweihua：导出取数范围必须与列表看到的一致，所以条件沿用同一份 buildQuery；
 * 但**不带分页参数** —— 导出的是整个筛选结果，不是当前这一页。
 */
const exportQuery = computed<Record<string, unknown>>(() => {
  const query = buildQuery();
  return {
    keyword: query.keyword,
    reportType: query.reportType,
    status: query.status,
    submitterId: query.submitterId,
    deptId: query.deptId,
    relation: query.relation
  };
});

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmWorkReportApi.page(buildQuery());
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
    optionFailed.value = true;
  }
}

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = { keyword: '', reportType: null, status: null, deptId: null, submitterId: null };
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 切页签 */
function handleTabChange(value: string): void {
  const next = value as WorkReportTabKey;
  activeTab.value = next;
  if (next === 'pending') store.setScope('collaborated');
  if (next === 'mine') store.setScope('mine');
  if (next === 'subordinate') store.setScope('subordinate');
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

/* ---------------- 表单弹窗 ---------------- */

const formShow = ref(false);
const editingReport = ref<CrmWorkReport | null>(null);
const submitting = ref(false);

function openCreate(): void {
  editingReport.value = null;
  formShow.value = true;
}

async function submitForm(payload: CrmWorkReportCmd): Promise<void> {
  submitting.value = true;
  try {
    if (payload.id) {
      await crmWorkReportApi.update(payload);
      message.success('工作报告已更新');
    } else {
      await crmWorkReportApi.create(payload);
      message.success('工作报告已提交');
    }
    formShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

/** 标记已阅：必须整条回传，否则后端 update 会把没传的字段置空 */
async function handleRead(row: CrmWorkReport): Promise<void> {
  submitting.value = true;
  try {
    await crmWorkReportApi.update({
      id: row.id,
      reportNo: row.reportNo,
      reportType: row.reportType,
      title: row.title,
      content: row.content,
      workSummary: row.workSummary,
      workPlan: row.workPlan,
      submitterId: row.submitterId,
      submitterName: row.submitterName,
      // 20261031-chenweihua（BP-13）：接收人必须一起回传 ——
      // 后端 update 是整条覆盖，不传的列会被置空，接收人一空，
      // 这份报告就从「提交给我的」那一档里消失了。
      recipientId: row.recipientId,
      recipientName: row.recipientName,
      deptId: row.deptId,
      submitTime: row.submitTime,
      periodStart: row.periodStart,
      periodEnd: row.periodEnd,
      status: 'read',
      remark: row.remark
    });
    message.success('已标记为已阅');
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/* ---------------- 更多操作（勾选行生效） ---------------- */

const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  if (hasAuth(WORK_REPORT_PERMS.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  if (hasAuth(WORK_REPORT_PERMS.edit.code)) options.push({ label: '标记已阅', key: 'read' });
  return options;
});

function selectedRows(): CrmWorkReport[] {
  return rows.value.filter(row => checkedRowKeys.value.includes(row.id));
}

/** 批量标记已阅：逐条整条回传（并发） */
async function handleReadSelected(): Promise<void> {
  const targets = selectedRows().filter(row => row.status !== 'read');
  if (!targets.length) {
    message.warning('请勾选一份未批阅的工作报告');
    return;
  }
  const results = await Promise.allSettled(targets.map(row => handleRead(row)));
  const failed = results.filter(result => result.status === 'rejected').length;
  if (failed) {
    message.warning(`已批阅 ${targets.length - failed} 份，${failed} 份失败（原因见全局提示）`);
  } else {
    message.success(`已批阅 ${targets.length} 份工作报告`);
  }
}

/** 批量删除 */
async function handleRemoveSelected(): Promise<void> {
  const targets = selectedRows();
  if (!targets.length) {
    message.warning('至少需选择 1 条数据');
    return;
  }
  dialog.warning({
    title: '删除工作报告',
    content: `确认删除勾选的 ${targets.length} 份工作报告？删除为逻辑删除。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const results = await Promise.allSettled(targets.map(row => crmWorkReportApi.remove(row.id)));
        const failed = results.filter(result => result.status === 'rejected').length;
        if (failed) {
          message.warning(`已删除 ${targets.length - failed} 份，${failed} 份失败（原因见全局提示）`);
        } else {
          message.success(`已删除 ${targets.length} 份工作报告`);
        }
        checkedRowKeys.value = [];
        store.bump();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

function handleMoreSelect(key: string): void {
  if (key === 'remove') {
    handleRemoveSelected().catch(() => undefined);
    return;
  }
  if (key === 'read') {
    handleReadSelected().catch(() => undefined);
  }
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

const baseColumns = computed(() =>
  buildWorkReportColumns({
    // 20261027-chenweihua：原型行内只有「详情」一个动作 ——
    // 删除 / 标记已阅是原型没有的额外动作，按规矩放到底栏「更多操作⌄」对勾选行生效。
    // 20261028-chenweihua：《报告详情》原型只有一份实现，落在统计域，
    // 办公域列表的「详情」也跳过去，不再各挂一份页面。
    onDetail: row => router.push({ path: '/crms/stat/report/work-report-detail', query: { id: row.id } })
  })
);

const {
  columns,
  defs: columnDefs,
  state: columnState,
  exportColumns
} = useCrmListColumns({
  baseColumns,
  module: 'work-report',
  list: 'list',
  defaultKeys: WORK_REPORT_DEFAULT_COLUMN_KEYS,
  fixedKeys: WORK_REPORT_FIXED_COLUMN_KEYS,
  selection: true
});

const rowKey = (row: CrmWorkReport): string => row.id;

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

onMounted(() => {
  // 20261031-chenweihua（BP-13）：先按 URL 上的 relation 落页签，再取数
  const relation = String(route.query.relation ?? '');
  const tab = RELATION_TAB[relation];
  if (tab) {
    activeTab.value = tab;
    handleTabChange(tab);
  } else {
    loadData().catch(() => undefined);
  }
  loadOptions().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="工作报告" description="日报、周报、月报在这里提交，主管阅批后状态变为已批阅">
    <!-- 原型的一层页签：提交给我的 / 我提交的 / 下属提交的 / 报告统计 -->
    <NTabs :value="activeTab" type="line" class="crm-office-work-report__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in WORK_REPORT_TABS" :key="tab.key" :name="tab.key">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
    </NTabs>

    <template v-if="activeTab !== 'stats'">
      <NSpace :size="8" align="center" :wrap="true" class="crm-office-work-report__filter">
        <NInput
          :value="filters.keyword"
          placeholder="搜索关键词"
          clearable
          class="crm-office-work-report__item"
          @update:value="v => (filters.keyword = v)"
          @keyup:enter="handleSearch"
        />
        <NSelect
          :value="filters.reportType"
          :options="OFFICE_WORK_REPORT_TYPE_OPTIONS"
          clearable
          placeholder="报告类型"
          class="crm-office-work-report__item"
          @update:value="v => (filters.reportType = v)"
        />
        <NSelect
          :value="filters.status"
          :options="OFFICE_WORK_REPORT_APPROVE_STATUS_OPTIONS"
          clearable
          placeholder="批阅状态"
          class="crm-office-work-report__item"
          @update:value="v => (filters.status = v)"
        />
        <NSelect
          :value="filters.deptId"
          :options="deptOptions"
          filterable
          clearable
          placeholder="提交部门"
          class="crm-office-work-report__item"
          @update:value="v => (filters.deptId = v)"
        />
        <NSelect
          :value="filters.submitterId"
          :options="userOptions"
          filterable
          clearable
          placeholder="提交人员"
          class="crm-office-work-report__item"
          @update:value="v => (filters.submitterId = v)"
        />
        <NButton type="primary" @click="handleSearch">查询</NButton>
        <NButton @click="handleReset">重置</NButton>
      </NSpace>

      <NAlert
        v-if="activeTab === 'pending'"
        type="warning"
        :bordered="false"
        size="small"
        class="crm-office-work-report__tip"
      >
        「提交给我的」按报告的接收人筛选（BP-13
        起后端有接收人列了）。历史报告的接收人无从得知、保持为空，所以这一档只对指定了接收人的新报告有效。
      </NAlert>

      <NAlert v-if="optionFailed" type="warning" :bordered="false" size="small" class="crm-office-work-report__tip">
        人员 / 部门下拉数据加载失败，筛选与表单中的关联项暂时无法选择。
      </NAlert>

      <CrmListToolbar
        :column-state="columnState"
        module="work-report"
        list="list"
        :query="exportQuery"
        :export-columns="exportColumns"
        export-file-name="工作报告"
        :column-defs="columnDefs"
        :default-column-keys="WORK_REPORT_DEFAULT_COLUMN_KEYS"
        :show-import="false"
        :show-sort="false"
        :show-column-setting="false"
        :show-batch-edit="false"
        :show-view-switch="false"
        @update:column-state="v => (columnState = v)"
        @add="openCreate"
      >
        <template #tip>已选 {{ checkedRowKeys.length }} 条 / 共 {{ total }} 条</template>
      </CrmListToolbar>

      <NDataTable
        class="crm-office-work-report__table"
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
      />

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
    </template>

    <CrmWorkReportStatsGrid
      v-else
      :report-type="statsReportType"
      :scope="statsScope"
      @update:report-type="v => (statsReportType = v)"
    />

    <WorkReportFormModal
      :show="formShow"
      :work-report="editingReport"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-office-work-report__tabs {
  margin-bottom: 12px;
}

.crm-office-work-report__filter {
  margin-bottom: 12px;
}

.crm-office-work-report__item {
  width: 170px;
}

.crm-office-work-report__tip {
  margin-bottom: 12px;
}

.crm-office-work-report__table {
  margin-top: 12px;
}
</style>

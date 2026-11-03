<script setup lang="ts">
/**
 * 跟进任务（结构级 1:1 对齐原型《跟进任务》）
 *
 * 20261028-chenweihua：这一页逐项照原型截图抄：
 *
 * <p><b>页签（一层 4 个）</b>：全部任务 / 我发起的 / 我负责的 / 我参与的。
 *
 * <p><b>筛选行</b>：跟进任务（任务类型，原型里已选中「跟进任务」）/ 任务标题/任务描述 /
 * 任务状态 / 发起人员 / 跟进人员 / 开始时间 / 查询 / 重置。
 *
 * <p><b>工具栏</b>：添加 / 导出⌄（导出下拉项：当前分类 / 选中数据）。
 *
 * <p>20261028-chenweihua：原型的「添加⌄」下拉是「普通任务 / 跟进任务」两项，这里照做。
 * 共享弹窗 {@link TaskFormModal} 没有「预置任务类型」的入参，
 * 所以下拉选的类型在**保存时**落到 payload 上（弹窗里的「任务类型」仍是默认的普通任务），
 * 这条口径在页面上写明 —— 不能出现「下拉选了跟进任务、存进去却是普通任务」。
 *
 * <p><b>列表形态</b>：原型不是表格，是**一张张独立的卡片**（见 {@link FollowupTaskCard}）——
 * 与《任务管理》那种「一条边框内连续分行」不同，这里卡片之间有留白。
 *
 * <p><b>底栏</b>：只有分页器 —— 原型这一页没有「全选 / 反选 / 更多操作」。
 *
 * <p><b>已知差距（后端暂无字段 / 入参）</b>：卡片「紧要程度」显示「—」（fe_crm_task 无 priority）；
 * 「我参与的」页签没有参与人字段可筛（该页签取空态 + 说明，不拿别的数据凑）；
 * 「跟进人员」多选时后端 owner_id 只接受一个人，选多个降级为只过滤当前页；
 * 「开始时间」筛选落在 deadline 上；关键词只匹配标题与任务编号。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { crmTaskApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import CrmExportDropdown from '@/views/crms/components/CrmExportDropdown.vue';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { filterRowsByPersonName, resolvePerson } from '@/views/crms/utils/scope-filter';
import type { CrmTask, CrmTaskCmd, CrmTaskQuery, CrmTaskStatus, CrmTaskType } from '@/types/api/crms';
import { TASK_PERMS } from '@/views/crms/office/perms';
import { OFFICE_TASK_STATUS_OPTIONS, OFFICE_TASK_TYPE_OPTIONS } from '@/views/crms/office/components/officeDict';
import TaskFormModal from '@/views/crms/office/components/TaskFormModal.vue';
import FollowupTaskCard from './FollowupTaskCard.vue';

defineOptions({ name: 'CrmOfficeFollowupTask' });

/** 页签取值（原型是一层页签，没有二级） */
type FollowupTabKey = 'all' | 'created' | 'owned' | 'joined';

const router = useRouter();
const message = useMessage();
const { hasAuth } = useAuth();
const store = useCrmStore();
const authStore = useAuthStore();

const rows = ref<CrmTask[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const userOptions = ref<CrmPickerOption[]>([]);
const activeTab = ref<FollowupTabKey>('all');
const optionFailed = ref(false);

/** 筛选模型：taskType 默认「跟进任务」—— 原型这一页打开时选中的就是它 */
const filters = ref({
  taskType: 'followup' as CrmTaskType | null,
  keyword: '',
  status: null as CrmTaskStatus | null,
  creatorId: null as string | null,
  ownerIds: [] as string[],
  dateRange: null as [string, string] | null
});

/** 当前登录人 id */
const currentUserId = computed(() => {
  const userId = authStore.userInfo.user?.userId;
  return userId === undefined || userId === null ? '' : String(userId);
});

/** 已选跟进人员（多选） */
const selectedPersons = computed<CrmPickerOption[]>(() =>
  filters.value.ownerIds
    .map(id => userOptions.value.find(item => item.value === id))
    .filter((item): item is CrmPickerOption => Boolean(item))
);

/**
 * 人员多选 → 后端口径。
 *
 * 20261028-chenweihua：复用 CRM 各域共用的 {@link resolvePerson} ——
 * 后端 owner_id 是单值，多选时只能退回「前端过滤当前页」，
 * 各域各写一遍必然出现「这一页筛了、翻页就没了」的差异。
 */
const personPlan = computed(() => resolvePerson(selectedPersons.value, true));

/** 多选降级时只对已加载的这一页过滤 */
const displayRows = computed(() =>
  filterRowsByPersonName(rows.value, personPlan.value.clientNames, row => row.ownerName)
);

/** 后端能力缺口的说明（写给用户看，不埋在注释里） */
const PRIORITY_NOTE =
  '卡片上的「紧要程度」后端暂无对应列（fe_crm_task 无 priority），当前显示「—」（进度总表 BP-13）。';
const JOINED_NOTE = '「我参与的」后端暂无任务参与人字段（进度总表 BP-13），这一页签暂时取不到数据。';
const DATE_NOTE = '「开始时间」的时间区间后端落在截止时间（deadline）上筛选，不是开始时间。';
const KEYWORD_NOTE = '关键词后端只匹配任务标题与任务编号，不匹配任务描述。';
const EXPORT_SELECTED_NOTE = '导出下拉里的「选中数据」在本页不可用 —— 卡片列表没有勾选行。';
const ADD_TYPE_NOTE = '「添加」下拉选的任务类型在保存时生效 —— 新增弹窗是共享组件，没有预置任务类型的入参。';

/** 「添加」下拉项（原型：普通任务 / 跟进任务），文案与任务类型字典同源 */
const ADD_TYPE_OPTIONS = OFFICE_TASK_TYPE_OPTIONS.map(item => ({ label: item.label, key: item.value }));

/** 空态文案：不同页签给不同的说明，免得「暂无数据」说不清是筛选没命中还是后端没这个能力 */
const emptyText = computed(() => (activeTab.value === 'joined' ? '后端暂无「我参与的」任务' : '暂无跟进任务'));

/** 查询条件 */
function buildQuery(): CrmTaskQuery {
  const query: CrmTaskQuery = {
    pageNum: page.value,
    pageSize: pageSize.value,
    keyword: filters.value.keyword.trim() || undefined,
    status: filters.value.status ?? undefined,
    taskType: filters.value.taskType ?? undefined,
    creatorId: filters.value.creatorId ?? undefined,
    // 选一个人时后端能精确过滤（owner_id 单值）；选多个时只能前端过滤当前页
    ownerId: personPlan.value.creatorId,
    dateStart: filters.value.dateRange ? filters.value.dateRange[0] : undefined,
    dateEnd: filters.value.dateRange ? filters.value.dateRange[1] : undefined
  };
  // 页签落到具体的人员条件上：后端有 creator_id / owner_id，没有「任务分类」入参。
  // 筛选位里显式选了人时以筛选位为准 —— 否则「我发起的」页签会盖掉用户刚选的人，列表与下拉对不上。
  if (activeTab.value === 'created' && !filters.value.creatorId) query.creatorId = currentUserId.value || undefined;
  if (activeTab.value === 'owned' && !selectedPersons.value.length) query.ownerId = currentUserId.value || undefined;
  return query;
}

async function loadData(): Promise<void> {
  // 20261028-chenweihua：「我参与的」后端没有参与人字段，
  // 这一页签不请求后端 —— 拿「我发起的」的查询凑一份「我参与的」列表就是造假数据。
  if (activeTab.value === 'joined') {
    rows.value = [];
    total.value = 0;
    return;
  }
  loading.value = true;
  try {
    const res = await crmTaskApi.page(buildQuery());
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261028-chenweihua：请求层已把失败冒到全局提示；这里保留上一次的数据，不塞空数组。
  } finally {
    loading.value = false;
  }
}

async function loadOptions(): Promise<void> {
  try {
    userOptions.value = await fetchCrmUserOptions();
  } catch {
    optionFailed.value = true;
  }
}

/** 任务类型下拉（后端枚举 normal / followup） */
function handleTaskTypeChange(value: string | null): void {
  filters.value.taskType = value as CrmTaskType | null;
}

/** 任务状态下拉（后端枚举） */
function handleStatusChange(value: string | null): void {
  filters.value.status = value as CrmTaskStatus | null;
}

/** 跟进人员多选：值统一成字符串，避免雪花 id 用 number 承载丢精度 */
function handleOwnerChange(value: string[] | null): void {
  filters.value.ownerIds = (value ?? []).map(item => String(item));
}

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = {
    taskType: 'followup',
    keyword: '',
    status: null,
    creatorId: null,
    ownerIds: [],
    dateRange: null
  };
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleTabChange(key: string): void {
  activeTab.value = key as FollowupTabKey;
  // 页签与筛选位口径对齐：切到「我发起的」时清掉手动选的发起人员，
  // 切到「我负责的」时清掉手动选的跟进人员 —— 否则页签与筛选会互相盖掉，用户看不出列表到底按什么过滤。
  if (activeTab.value === 'created') filters.value.creatorId = null;
  if (activeTab.value === 'owned') filters.value.ownerIds = [];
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

/* ---------------- 导出⌄（当前分类 / 选中数据） ---------------- */

const exportRef = ref<{ submit: () => Promise<void> } | null>(null);

/**
 * 导出下拉项。
 *
 * 20261028-chenweihua：「选中数据」置灰 —— 原型这一页是卡片列表，没有勾选列，
 * 留着能点的入口就是给了个点了没反应的死按钮。
 */
const exportMenuOptions = [
  { label: '当前分类', key: 'category' },
  { label: '选中数据', key: 'selected', disabled: true }
];

/** 导出用的筛选条件（与列表同口径，去掉分页） */
const exportQuery = computed<Record<string, unknown>>(() => {
  const query = buildQuery();
  return {
    keyword: query.keyword,
    status: query.status,
    taskType: query.taskType,
    creatorId: query.creatorId,
    ownerId: query.ownerId,
    dateStart: query.dateStart,
    dateEnd: query.dateEnd
  };
});

async function handleExportSelect(key: string): Promise<void> {
  if (key !== 'category') return;
  await exportRef.value?.submit();
}

/* ---------------- 新增任务 / 详情 ---------------- */

const formShow = ref(false);
const submitting = ref(false);
/** 「添加」下拉选中的任务类型（保存时落到 payload 上） */
const createType = ref<CrmTaskType>('normal');

/**
 * 「添加⌄」下拉选任务类型后开新增弹窗。
 *
 * 20261028-chenweihua：下拉只有原型给的「普通任务 / 跟进任务」两项，
 * 选中即开弹窗，类型记在这里，保存时写进 payload（共享弹窗没有预置类型的入参）。
 */
function handleAddTypeSelect(key: string): void {
  createType.value = key as CrmTaskType;
  formShow.value = true;
}

async function submitForm(payload: CrmTaskCmd): Promise<void> {
  submitting.value = true;
  try {
    // 20261028-chenweihua：弹窗里的「任务类型」停在默认的普通任务，
    // 下拉选的类型要能生效；用户在弹窗里改过类型时以弹窗为准。
    const taskType = payload.taskType === 'normal' ? createType.value : payload.taskType;
    await crmTaskApi.create({ ...payload, taskType });
    message.success('任务已创建');
    formShow.value = false;
    store.bump();
  } catch {
    // 20261028-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

function goDetail(task: CrmTask): void {
  router.push({ path: '/crms/office/task/detail', query: { id: task.id } });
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
  <CrmPageShell title="跟进任务" description="客户的跟进待办在这里统一跟踪">
    <!-- 原型的一层页签：全部任务 / 我发起的 / 我负责的 / 我参与的 -->
    <NTabs :value="activeTab" type="line" class="crm-office-followup__tabs" @update:value="handleTabChange">
      <NTabPane name="all">
        <template #tab>全部任务</template>
      </NTabPane>
      <NTabPane name="created">
        <template #tab>我发起的</template>
      </NTabPane>
      <NTabPane name="owned">
        <template #tab>我负责的</template>
      </NTabPane>
      <NTabPane name="joined">
        <template #tab>我参与的</template>
      </NTabPane>
    </NTabs>

    <NAlert v-if="activeTab === 'joined'" type="info" :bordered="false" size="small" class="crm-office-followup__tip">
      {{ JOINED_NOTE }}
    </NAlert>

    <div class="crm-office-followup__filter-row crm-filter-row">
      <NSpace :size="8" align="center" :wrap="true">
        <NSelect
          :value="filters.taskType"
          :options="OFFICE_TASK_TYPE_OPTIONS"
          clearable
          placeholder="跟进任务"
          class="crm-office-followup__item"
          @update:value="handleTaskTypeChange"
        />
        <NInput
          :value="filters.keyword"
          placeholder="任务标题/任务描述"
          clearable
          class="crm-office-followup__item"
          @update:value="v => (filters.keyword = v)"
          @keyup:enter="handleSearch"
        />
        <NSelect
          :value="filters.status"
          :options="OFFICE_TASK_STATUS_OPTIONS"
          clearable
          placeholder="任务状态"
          class="crm-office-followup__item"
          @update:value="handleStatusChange"
        />
        <NSelect
          :value="filters.creatorId"
          :options="userOptions"
          filterable
          clearable
          placeholder="发起人员"
          class="crm-office-followup__item"
          @update:value="v => (filters.creatorId = v)"
        />
        <NSelect
          :value="filters.ownerIds"
          :options="userOptions"
          multiple
          filterable
          clearable
          placeholder="跟进人员"
          class="crm-office-followup__item"
          @update:value="handleOwnerChange"
        />
        <NDatePicker
          :formatted-value="filters.dateRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          start-placeholder="开始时间"
          end-placeholder="结束时间"
          clearable
          class="crm-office-followup__date"
          @update:formatted-value="v => (filters.dateRange = v)"
        />
        <NButton type="primary" @click="handleSearch">
          <template #icon>
            <span>🔍</span>
          </template>
          查询
        </NButton>
        <NButton @click="handleReset">
          <template #icon>
            <span>↻</span>
          </template>
          重置
        </NButton>
      </NSpace>
    </div>

    <NAlert v-if="optionFailed" type="warning" :bordered="false" size="small" class="crm-office-followup__tip">
      人员下拉数据加载失败，「发起人员」「跟进人员」暂时无法选择。
    </NAlert>
    <NAlert v-if="personPlan.note" type="warning" :bordered="false" size="small" class="crm-office-followup__tip">
      {{ personPlan.note }}（进度总表 BP-13）
    </NAlert>
    <NAlert type="info" :bordered="false" size="small" class="crm-office-followup__tip">
      {{ PRIORITY_NOTE }}
      {{ DATE_NOTE }}
      {{ KEYWORD_NOTE }}
      {{ EXPORT_SELECTED_NOTE }}
      {{ ADD_TYPE_NOTE }}
    </NAlert>

    <div class="crm-office-followup__toolbar">
      <NSpace :size="8" align="center">
        <NDropdown
          v-if="hasAuth(TASK_PERMS.add.code)"
          :options="ADD_TYPE_OPTIONS"
          trigger="click"
          @select="handleAddTypeSelect"
        >
          <NButton type="primary">
            <template #icon>
              <span>+</span>
            </template>
            添加 ▾
          </NButton>
        </NDropdown>
        <NDropdown :options="exportMenuOptions" trigger="click" @select="handleExportSelect">
          <NButton>
            <template #icon>
              <span>⇩</span>
            </template>
            导出 ▾
          </NButton>
        </NDropdown>
      </NSpace>
    </div>

    <NSpin :show="loading">
      <div class="crm-office-followup__cards">
        <FollowupTaskCard v-for="task in displayRows" :key="task.id" :task="task" @detail="goDetail" />
        <NEmpty v-if="!displayRows.length && !loading" :description="emptyText" class="crm-office-followup__empty" />
      </div>
    </NSpin>

    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="total"
      :show-select="false"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
    />

    <TaskFormModal
      :show="formShow"
      :task="null"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />

    <CrmExportDropdown ref="exportRef" trigger="hidden" module="task" :query="exportQuery" file-name="跟进任务" />
  </CrmPageShell>
</template>

<style scoped>
.crm-office-followup__tabs {
  margin-bottom: 12px;
}

.crm-office-followup__filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.crm-office-followup__item {
  width: 170px;
}

.crm-office-followup__date {
  width: 260px;
}

.crm-office-followup__tip {
  margin-bottom: 12px;
}

.crm-office-followup__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 12px 0;
  flex-wrap: wrap;
}

.crm-office-followup__empty {
  padding: 32px 0;
}
</style>

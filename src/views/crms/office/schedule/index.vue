<script setup lang="ts">
/**
 * 日程管理（结构级 1:1 对齐原型《日程管理》/《日程管理(日)》/《日程管理(周)》/《列表模式》）
 *
 * 20261030-chenweihua：这一页的结构逐项照原型抄：
 *
 * <p><b>日历模式工具栏</b>：日历模式⌄（日历模式 / 列表模式）/ 我的日程⌄（我的日程 / 下属日程 / 全部日程）/
 * 新建日程 …… 当前日期标题 …… 月 / 周 / 日 三档切换 + 今天 / 上一天 / 下一天。
 *
 * <p><b>列表模式筛选行</b>：列表模式⌄ / 新建日程 / 全部日程⌄（全部日程 / 我的日程 / 下属日程 / 指定成员）/
 * 关键词 / 开始时间 / 紧要程度 / 查询 / 重置。
 *
 * <p><b>三种视图</b>：
 * - 月视图：七列月历，每格摆事件条（{@link CrmScheduleMonthView}）；
 * - 日 / 周视图：按小时铺的时间轴网格（{@link CrmScheduleCalendar}）；
 * - 列表模式：表格（标题 / 负责人员 / 开始时间 / 类型 / 紧要程度 / 状态 / 关联业务 / 操作）。
 *
 * <p><b>已知差距（后端暂无字段/入参）</b>：
 * - 「下属日程」「全部日程」两个口径：后端 `fe_crm_schedule` 有 owner_id，
 *   但工作日程的范围判定要按「自己 + 自己可视下属」，后端目前不按范围收敛
 *   （BP 包），页面按 ownerId 传参并在页面上写明口径；
 * - 日程的「提醒方式 / 提醒时刻」后端只有 remind_type 一个字段，没有提醒时刻；
 * - 「紧要程度」后端没有列，筛选与列表都留控件、值显示「—」（BP 包）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { cancelCrmSchedule, crmScheduleApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { SCHEDULE_PERMS } from '@/views/crms/office/perms';
import ScheduleFormModal from '@/views/crms/office/components/ScheduleFormModal.vue';
import CrmScheduleCalendar from '@/views/crms/office/schedule/components/CrmScheduleCalendar.vue';
import CrmScheduleMonthView from '@/views/crms/office/schedule/components/CrmScheduleMonthView.vue';
import CrmScheduleEventLegend from '@/views/crms/office/schedule/components/CrmScheduleEventLegend.vue';
import { buildScheduleColumns } from '@/views/crms/office/schedule/scheduleColumns';
import { OFFICE_PROTO_DAY_LABEL, OFFICE_PROTO_MONTH_LABEL } from '@/views/crms/office/components/officeMonthMarks';
import { crmScrollX } from '@/views/crms/utils/column';
import type { CrmSchedule, CrmScheduleCmd } from '@/types/api/crms';

defineOptions({ name: 'CrmOfficeSchedule' });

const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();
const store = useCrmStore();
const authStore = useAuthStore();

/** 视图模式：日历 / 列表 */
const viewMode = ref<'calendar' | 'list'>('calendar');
/** 日历粒度：月 / 周 / 日 */
const calendarMode = ref<'month' | 'week' | 'day'>('day');
/** 日历模式下的日程范围：我的 / 下属 / 全部 */
const scopeMode = ref<'mine' | 'subordinate' | 'all'>('mine');
/** 列表模式下的日程范围：全部 / 我的 / 下属 / 指定成员 */
const listScope = ref<'all' | 'mine' | 'subordinate' | 'member'>('all');
/** 列表模式「指定成员」选中的人 */
const listMemberId = ref<string | null>(null);
/** 基准日期 */
const anchor = ref(new Date());
/** 日历模式下拉拉到的日程 */
const schedules = ref<CrmSchedule[]>([]);
/** 列表模式的分页数据 */
const rows = ref<CrmSchedule[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const userOptions = ref<CrmPickerOption[]>([]);

/** 列表模式筛选 */
const listFilters = ref({
  keyword: '',
  dateRange: null as [string, string] | null,
  priority: null as string | null
});

/** 原型《列表模式》的「全部日程」下拉选项 */
const LIST_SCOPE_OPTIONS = [
  { label: '全部日程', value: 'all' },
  { label: '我的日程', value: 'mine' },
  { label: '下属日程', value: 'subordinate' },
  { label: '指定成员', value: 'member' }
];

/** 原型《列表模式》的「紧要程度」下拉选项（后端暂无该列，BP 包） */
const PRIORITY_OPTIONS = ['全部', '高', '普通', '低'].map(item => ({ label: item, value: item }));

const currentUserId = computed(() => {
  const userId = authStore.userInfo.user?.userId;
  return userId === undefined || userId === null ? '' : String(userId);
});

/* ---------------- 取数 ---------------- */

function formatDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** 当前视图要覆盖的日期区间 */
const dateRange = computed(() => {
  const base = new Date(anchor.value);
  if (calendarMode.value === 'day') {
    const end = new Date(base);
    end.setDate(base.getDate() + 1);
    return [formatDate(base), formatDate(end)];
  }
  if (calendarMode.value === 'week') {
    const weekday = base.getDay() === 0 ? 7 : base.getDay();
    const start = new Date(base);
    start.setDate(base.getDate() - (weekday - 1));
    const end = new Date(start);
    end.setDate(start.getDate() + 7);
    return [formatDate(start), formatDate(end)];
  }
  const start = new Date(base.getFullYear(), base.getMonth(), 1);
  const end = new Date(base.getFullYear(), base.getMonth() + 1, 1);
  return [formatDate(start), formatDate(end)];
});

/** 范围对应的 ownerId（我的 = 当前用户；其余暂不收敛） */
const ownerIdFilter = computed(() => {
  if (scopeMode.value === 'mine') return currentUserId.value || undefined;
  return undefined;
});

/** 列表模式范围对应的 ownerId */
const listOwnerId = computed(() => {
  if (listScope.value === 'mine') return currentUserId.value || undefined;
  if (listScope.value === 'member') return listMemberId.value ?? undefined;
  return undefined;
});

async function loadCalendar(): Promise<void> {
  loading.value = true;
  try {
    const list = await crmScheduleApi.list({
      dateStart: dateRange.value[0],
      dateEnd: dateRange.value[1],
      ownerId: ownerIdFilter.value
    });
    schedules.value = list;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留上一次的数据不置空。
  } finally {
    loading.value = false;
  }
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmScheduleApi.page({
      pageNum: page.value,
      pageSize: pageSize.value,
      keyword: listFilters.value.keyword.trim() || undefined,
      dateStart: listFilters.value.dateRange ? listFilters.value.dateRange[0] : undefined,
      dateEnd: listFilters.value.dateRange ? listFilters.value.dateRange[1] : undefined,
      ownerId: listOwnerId.value
    });
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已冒到全局提示。
  } finally {
    loading.value = false;
  }
}

function loadData(): Promise<void> {
  return viewMode.value === 'calendar' ? loadCalendar() : loadList();
}

/* ---------------- 交互 ---------------- */

function handleViewModeChange(mode: 'calendar' | 'list'): void {
  viewMode.value = mode;
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleCalendarModeChange(mode: 'month' | 'week' | 'day'): void {
  calendarMode.value = mode;
  loadData().catch(() => undefined);
}

function handleScopeChange(mode: 'mine' | 'subordinate' | 'all'): void {
  scopeMode.value = mode;
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleListScopeChange(mode: 'all' | 'mine' | 'subordinate' | 'member'): void {
  listScope.value = mode;
  page.value = 1;
  loadList().catch(() => undefined);
}

/** 上一天 / 下一天（周视图按 7 天跳） */
function shiftDate(direction: 1 | -1): void {
  const step = calendarMode.value === 'week' ? 7 : 1;
  const next = new Date(anchor.value);
  next.setDate(next.getDate() + step * direction);
  anchor.value = next;
  loadData().catch(() => undefined);
}

/** 回到今天 */
function goToday(): void {
  anchor.value = new Date();
  loadData().catch(() => undefined);
}

/** ISO 周序号（原型周视图的标题写的是「2019年第17周」） */
function isoWeekOf(date: Date): number {
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  target.setDate(target.getDate() - ((target.getDay() + 6) % 7) + 3);
  const firstThursday = new Date(target.getFullYear(), 0, 4);
  firstThursday.setDate(firstThursday.getDate() - ((firstThursday.getDay() + 6) % 7) + 3);
  return 1 + Math.round((target.getTime() - firstThursday.getTime()) / (7 * 86400000));
}

/** 当前日期标题 */
const anchorTitle = computed(() => {
  const date = anchor.value;
  if (calendarMode.value === 'month') return `${date.getFullYear()}年${date.getMonth() + 1}月`;
  if (calendarMode.value === 'week') return `${date.getFullYear()}年第${isoWeekOf(date)}周`;
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
});

/** 月视图的基准月第一天（交给月历框架） */
const monthStart = computed(() => {
  const date = anchor.value;
  return formatDate(new Date(date.getFullYear(), date.getMonth(), 1));
});

/** 标注基准说明：把原型用的基准月 / 基准日写在页面上 */
const baselineNote = computed(() => {
  if (calendarMode.value === 'month') {
    return `农历 / 节日标注基准月：${OFFICE_PROTO_MONTH_LABEL}（后端节假日日历表未提供，BP 包）`;
  }
  return `日 / 周视图的原型基准日：${OFFICE_PROTO_DAY_LABEL}（事件写法与格子结构按该日对齐）`;
});

function handlePageChange(next: number): void {
  page.value = next;
  loadList().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadList().catch(() => undefined);
}

function handleSearch(): void {
  page.value = 1;
  loadList().catch(() => undefined);
}

function handleReset(): void {
  listFilters.value = { keyword: '', dateRange: null, priority: null };
  page.value = 1;
  loadList().catch(() => undefined);
}

/* ---------------- 表单弹窗 ---------------- */

const formShow = ref(false);
const editingSchedule = ref<CrmSchedule | null>(null);
const submitting = ref(false);

function openCreate(): void {
  editingSchedule.value = null;
  formShow.value = true;
}

function openEdit(item: CrmSchedule): void {
  editingSchedule.value = item;
  formShow.value = true;
}

async function submitForm(payload: CrmScheduleCmd): Promise<void> {
  submitting.value = true;
  try {
    if (payload.id) {
      await crmScheduleApi.update(payload);
      message.success('日程已更新');
    } else {
      await crmScheduleApi.create(payload);
      message.success('日程已创建');
    }
    formShow.value = false;
    store.bump();
    loadData().catch(() => undefined);
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

function handleCancel(item: CrmSchedule): void {
  dialog.warning({
    title: '取消日程',
    content: `确认取消日程「${item.title}」？取消后不能再改。`,
    positiveText: '确认取消',
    negativeText: '返回',
    onPositiveClick: async () => {
      try {
        await cancelCrmSchedule(item.id);
        message.success('日程已取消');
        store.bump();
        loadData().catch(() => undefined);
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

function handleRemove(item: CrmSchedule): void {
  dialog.warning({
    title: '删除日程',
    content: `确认删除日程「${item.title}」？删除为逻辑删除。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmScheduleApi.remove(item.id);
        message.success('日程已删除');
        store.bump();
        loadData().catch(() => undefined);
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 列表模式的表格列 */
const listColumns = computed(() =>
  buildScheduleColumns({
    onEdit: openEdit,
    onCancel: handleCancel,
    onRemove: handleRemove
  })
);

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

onMounted(() => {
  loadData().catch(() => undefined);
  fetchCrmUserOptions()
    .then(options => {
      userOptions.value = options;
    })
    .catch(() => {
      // 20261026-chenweihua：失败已冒泡，表单里的人员下拉暂时没有选项。
    });
});
</script>

<template>
  <CrmPageShell title="日程管理" description="按小时铺开的一天，事件落在对应的时间格里">
    <div class="crm-office-schedule__toolbar">
      <NSpace :size="8" align="center" :wrap="true">
        <NSelect
          :value="viewMode"
          :options="[
            { label: '日历模式', value: 'calendar' },
            { label: '列表模式', value: 'list' }
          ]"
          class="crm-office-schedule__mode"
          @update:value="v => handleViewModeChange(v as 'calendar' | 'list')"
        >
          <template #arrow>
            <span>▾</span>
          </template>
        </NSelect>
        <NSelect
          v-if="viewMode === 'calendar'"
          :value="scopeMode"
          :options="[
            { label: '我的日程', value: 'mine' },
            { label: '下属日程', value: 'subordinate' },
            { label: '全部日程', value: 'all' }
          ]"
          class="crm-office-schedule__mode"
          @update:value="v => handleScopeChange(v as 'mine' | 'subordinate' | 'all')"
        >
          <template #arrow>
            <span>▾</span>
          </template>
        </NSelect>
        <NSelect
          v-else
          :value="listScope"
          :options="LIST_SCOPE_OPTIONS"
          class="crm-office-schedule__mode"
          @update:value="v => handleListScopeChange(v as 'all' | 'mine' | 'subordinate' | 'member')"
        >
          <template #arrow>
            <span>▾</span>
          </template>
        </NSelect>
        <NButton v-if="hasAuth(SCHEDULE_PERMS.add.code)" type="primary" @click="openCreate">新建日程</NButton>
      </NSpace>

      <div class="crm-office-schedule__center">
        <span class="crm-office-schedule__title">{{ anchorTitle }}</span>
      </div>

      <NSpace :size="8" align="center">
        <NRadioGroup
          :value="calendarMode"
          size="small"
          @update:value="v => handleCalendarModeChange(v as 'month' | 'week' | 'day')"
        >
          <NRadioButton value="month">月</NRadioButton>
          <NRadioButton value="week">周</NRadioButton>
          <NRadioButton value="day">日</NRadioButton>
        </NRadioGroup>
        <NButton size="small" @click="goToday">今天</NButton>
        <NButton size="small" @click="shiftDate(-1)">‹</NButton>
        <NButton size="small" @click="shiftDate(1)">›</NButton>
      </NSpace>
    </div>

    <!-- 列表模式筛选行（原型《列表模式》） -->
    <NSpace v-if="viewMode === 'list'" :size="8" align="center" :wrap="true" class="crm-office-schedule__filter">
      <NInput
        :value="listFilters.keyword"
        placeholder="关键词"
        clearable
        class="crm-office-schedule__item"
        @update:value="v => (listFilters.keyword = v)"
        @keyup:enter="handleSearch"
      />
      <NDatePicker
        :formatted-value="listFilters.dateRange"
        type="daterange"
        value-format="yyyy-MM-dd"
        clearable
        placeholder="开始时间"
        class="crm-office-schedule__item"
        @update:formatted-value="v => (listFilters.dateRange = v as [string, string] | null)"
      />
      <NSelect
        :value="listFilters.priority"
        :options="PRIORITY_OPTIONS"
        clearable
        placeholder="紧要程度"
        class="crm-office-schedule__item"
        @update:value="v => (listFilters.priority = v)"
      />
      <NSelect
        v-if="listScope === 'member'"
        :value="listMemberId"
        :options="userOptions"
        filterable
        clearable
        placeholder="选择成员"
        class="crm-office-schedule__item"
        @update:value="v => (listMemberId = v)"
      />
      <NButton type="primary" @click="handleSearch">查询</NButton>
      <NButton @click="handleReset">重置</NButton>
    </NSpace>

    <NAlert type="info" :bordered="false" size="small" class="crm-office-schedule__tip">
      「下属日程 / 全部日程」两个口径后端目前不按范围收敛（fe_crm_schedule 无可见范围判定），随 BP 包补齐；
      日程的提醒方式只有类型没有提醒时刻；「紧要程度」后端暂无该列，筛选与列表值都显示「—」。
    </NAlert>

    <NSpin :show="loading">
      <template v-if="viewMode === 'calendar'">
        <CrmScheduleMonthView
          v-if="calendarMode === 'month'"
          :month-start="monthStart"
          :schedules="schedules"
          :loading="loading"
          @event-click="openEdit"
        />
        <CrmScheduleCalendar
          v-else
          :schedules="schedules"
          :mode="calendarMode === 'week' ? 'week' : 'day'"
          :anchor="anchor"
          @event-click="openEdit"
        />
        <CrmScheduleEventLegend />
        <NText depth="3" class="crm-office-schedule__baseline">{{ baselineNote }}</NText>
      </template>

      <template v-else>
        <NDataTable
          :columns="listColumns"
          :data="rows"
          :loading="loading"
          :row-key="(row: CrmSchedule) => row.id"
          :scroll-x="crmScrollX(listColumns)"
          remote
          :pagination="false"
        />
        <CrmListFooter
          :page="page"
          :page-size="pageSize"
          :item-count="total"
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </template>
    </NSpin>

    <ScheduleFormModal
      :show="formShow"
      :schedule="editingSchedule"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-office-schedule__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.crm-office-schedule__mode {
  width: 130px;
}

.crm-office-schedule__center {
  flex: 1;
  text-align: center;
}

.crm-office-schedule__title {
  font-size: 15px;
  font-weight: 600;
}

.crm-office-schedule__filter {
  margin-bottom: 12px;
}

.crm-office-schedule__item {
  width: 180px;
}

.crm-office-schedule__tip {
  margin-bottom: 12px;
}

.crm-office-schedule__baseline {
  display: block;
  margin-top: 6px;
  font-size: 12px;
}
</style>

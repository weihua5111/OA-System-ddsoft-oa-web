<script setup lang="ts">
/**
 * 日程管理（结构级 1:1 对齐原型《日程管理》/《日程管理(日)》/《日程管理(周)》/《列表模式》）
 *
 * 20261027-chenweihua：这一页的结构逐项照原型抄：
 *
 * <p><b>工具栏行</b>：日历模式⌄（日历模式 / 列表模式）/ 我的日程⌄（我的日程 / 下属日程 / 全部日程）/
 * 新建日程 …… 当前日期标题 …… 月 / 周 / 日 三档切换 + 上一天 / 下一天。
 *
 * <p><b>三种视图</b>：
 * - 日视图 / 周视图：按小时铺的时间轴网格（{@link CrmScheduleCalendar}）；
 * - 列表模式：表格（标题 / 开始时间 / 结束时间 / 状态 / 负责人 / 地点 / 操作）。
 *
 * <p><b>已知差距（后端暂无字段/入参）</b>：
 * - 「下属日程」「全部日程」两个口径：后端 `fe_crm_schedule` 有 owner_id，
 *   但工作日程的范围判定要按「自己 + 自己可视下属」，后端目前不按范围收敛
 *   （BP 包），页面按 ownerId 传参并在页面上写明口径；
 * - 日程的「提醒方式 / 提醒时间」后端只有 remind_type 一个字段，没有提醒时刻；
 * - 日程的移动端「签到」联动（原型《移动签到》）后端无接口。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { cancelCrmSchedule, crmScheduleApi } from '@/service/api/cmrs';
import { useCrmStore } from '@/store/modules/cmrs';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmListFooter from '@/views/cmrs/components/CrmListFooter.vue';
import { formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import { CRM_SCHEDULE_STATUS_LABEL } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import type { CrmSchedule, CrmScheduleCmd } from '@/types/api/cmrs';
import { fetchCrmUserOptions } from '@/views/cmrs/utils/crm-picker';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';
import { SCHEDULE_PERMS } from '@/views/cmrs/office/perms';
import ScheduleFormModal from '@/views/cmrs/office/components/ScheduleFormModal.vue';
import CrmScheduleCalendar from '@/views/cmrs/office/schedule/components/CrmScheduleCalendar.vue';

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
/** 日程范围：我的 / 下属 / 全部 */
const scopeMode = ref<'mine' | 'subordinate' | 'all'>('mine');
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

const currentUserId = computed(() => {
  const userId = authStore.userInfo.user?.userId;
  return userId === undefined || userId === null ? '' : String(userId);
});

/* ---------------- 取数 ---------------- */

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

function formatDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** 范围对应的 ownerId（我的 = 当前用户；其余暂不收敛） */
const ownerIdFilter = computed(() => {
  if (scopeMode.value === 'mine') return currentUserId.value || undefined;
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
      dateStart: dateRange.value[0],
      dateEnd: dateRange.value[1],
      ownerId: ownerIdFilter.value
    });
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示。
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

/** 上一天 / 下一天（周视图按 7 天跳） */
function shiftDate(direction: 1 | -1): void {
  const step = calendarMode.value === 'week' ? 7 : 1;
  const next = new Date(anchor.value);
  next.setDate(next.getDate() + step * direction);
  anchor.value = next;
  loadData().catch(() => undefined);
}

/** 当前日期标题 */
const anchorTitle = computed(() => {
  const date = anchor.value;
  if (calendarMode.value === 'month') return `${date.getFullYear()}年${date.getMonth() + 1}月`;
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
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
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 列表模式下的表格列 */
const listColumns = computed(() => [
  { title: '日程标题', key: 'title', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '开始时间', key: 'startTime', width: 170, render: (row: CrmSchedule) => formatCrmDateTime(row.startTime) },
  { title: '结束时间', key: 'endTime', width: 170, render: (row: CrmSchedule) => formatCrmDateTime(row.endTime) },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: CrmSchedule) => crmLabel(CRM_SCHEDULE_STATUS_LABEL, row.status)
  },
  { title: '负责人', key: 'ownerName', width: 110, render: (row: CrmSchedule) => formatCrmText(row.ownerName) },
  { title: '地点', key: 'location', width: 160, render: (row: CrmSchedule) => formatCrmText(row.location) },
  {
    title: '操作',
    key: 'actions',
    width: 160,
    render: (row: CrmSchedule) => [
      h(
        NButton,
        { size: 'tiny', text: true, type: 'primary', onClick: () => openEdit(row) },
        { default: () => '编辑' }
      ),
      h(
        NButton,
        { size: 'tiny', text: true, type: 'warning', onClick: () => handleCancel(row) },
        { default: () => '取消' }
      ),
      h(
        NButton,
        { size: 'tiny', text: true, type: 'error', onClick: () => handleRemove(row) },
        { default: () => '删除' }
      )
    ]
  }
]);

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
      <NSpace :size="8" align="center">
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
        <NButton size="small" @click="shiftDate(-1)">‹</NButton>
        <NButton size="small" @click="shiftDate(1)">›</NButton>
      </NSpace>
    </div>

    <NAlert type="info" :bordered="false" size="small" class="crm-office-schedule__tip">
      「下属日程 / 全部日程」两个口径后端目前不按范围收敛（fe_crm_schedule 无可见范围判定），随 BP 包补齐；
      日程的提醒方式只有类型没有提醒时刻。
    </NAlert>

    <NSpin :show="loading">
      <CrmScheduleCalendar
        v-if="viewMode === 'calendar'"
        :schedules="schedules"
        :mode="calendarMode === 'week' ? 'week' : 'day'"
        :anchor="anchor"
        @event-click="openEdit"
      />

      <template v-else>
        <NDataTable
          :columns="listColumns"
          :data="rows"
          :loading="loading"
          :row-key="(row: CrmSchedule) => row.id"
          :scroll-x="1100"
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

.crm-office-schedule__tip {
  margin-bottom: 12px;
}
</style>

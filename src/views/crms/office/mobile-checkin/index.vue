<script setup lang="ts">
/**
 * 移动签到（结构级 1:1 对齐原型《移动签到》）
 *
 * 20261027-chenweihua：原型的版面 = 页签（全部记录 / 我的记录 / 下属记录）→
 * 筛选行（时间范围 / 选择部门 / 选择人员 / 查询 / 重置）→ 工具栏（导出）→
 * 表格（签到时间 / 姓名 / 所属部门 / 签到地址 / 关联业务 / 关联任务 / 关联工单）
 * → 分页器。关联任务与关联工单两列是「查看」下拉。
 *
 * <p>20261027-chenweihua：移动签到 = 外勤打卡，后端考勤模块有 `/attendance/outsideRecords`
 * （外勤打卡记录，带定位地址），数据是真的。
 *
 * <p>20261027-chenweihua：**三个页签当前口径相同** —— 外勤打卡记录接口只返回当前登录人的记录，
 * 没有「全员外勤打卡」的管理端接口，所以「全部记录 / 我的记录 / 下属记录」取到的是同一批数据，
 * 页面上一并写明（随 BP 包补管理端接口后自动分档）。
 *
 * <p>20261027-chenweihua：「关联业务 / 关联任务 / 关联工单」三列后端**没有对应字段**，
 * 外勤打卡记录与 CRM 的业务对象之间也没有关联表 ⇒ 三列显示「—」，不编造关联关系。
 */
import { computed, h, onMounted, ref } from 'vue';
import { useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchOutsideRecords } from '@/service/api/modules/attendance';
import type { AttendanceOutsideRecord } from '@/service/api/modules/attendance';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { crmScrollX } from '@/views/crms/utils/column';

defineOptions({ name: 'CrmOfficeMobileCheckin' });

/** 页签 */
type MobileCheckinTab = 'all' | 'mine' | 'subordinate';

const MOBILE_CHECKIN_TABS: { key: MobileCheckinTab; label: string }[] = [
  { key: 'all', label: '全部记录' },
  { key: 'mine', label: '我的记录' },
  { key: 'subordinate', label: '下属记录' }
];

const message = useMessage();

const loading = ref(false);
const records = ref<AttendanceOutsideRecord[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const page = ref(1);
const pageSize = ref(10);
const activeTab = ref<MobileCheckinTab>('all');

/** 筛选 */
const filters = ref({
  dateRange: null as [string, string] | null,
  deptId: null as string | null,
  userId: null as string | null
});

/** 部门选项 */
const deptOptions = computed(() => {
  const map = new Map<string, string>();
  userOptions.value.forEach(item => {
    if (item.deptId && item.deptName) map.set(String(item.deptId), item.deptName);
  });
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

/** 筛选后的记录 */
const filteredRecords = computed(() => {
  return records.value.filter(record => {
    if (filters.value.deptId && String(record.deptId) !== filters.value.deptId) return false;
    if (filters.value.userId && String(record.userId) !== filters.value.userId) return false;
    const range = filters.value.dateRange;
    if (range && range.length === 2) {
      if (record.checkDate < range[0] || record.checkDate > range[1]) return false;
    }
    return true;
  });
});

/** 分页后的行 */
const rows = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredRecords.value.slice(start, start + pageSize.value);
});

const columns = computed<DataTableColumns<AttendanceOutsideRecord>>(() => [
  {
    title: '签到时间',
    key: 'checkTime',
    width: 170,
    render: (row: AttendanceOutsideRecord) => (row.checkDate ? `${row.checkDate} ${row.checkTime ?? ''}`.trim() : '—')
  },
  { title: '姓名', key: 'userName', width: 110 },
  { title: '所属部门', key: 'deptName', width: 140, render: (row: AttendanceOutsideRecord) => row.deptName || '—' },
  {
    title: '签到地址',
    key: 'address',
    width: 240,
    ellipsis: { tooltip: true },
    render: (row: AttendanceOutsideRecord) => row.address || row.locationName || '—'
  },
  { title: '关联业务', key: 'biz', width: 160, render: () => '—' },
  {
    title: '关联任务',
    key: 'task',
    width: 110,
    render: () => h('span', { class: 'crm-mobile-checkin__link-disabled' }, '查看')
  },
  {
    title: '关联工单',
    key: 'workOrder',
    width: 110,
    render: () => h('span', { class: 'crm-mobile-checkin__link-disabled' }, '查看')
  }
]);

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const range = filters.value.dateRange;
    records.value = (await fetchOutsideRecords(range?.[0], range?.[1])) ?? [];
  } catch {
    // 20261027-chenweihua：请求层已冒泡，这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = { dateRange: null, deptId: null, userId: null };
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleTabChange(value: string): void {
  activeTab.value = value as MobileCheckinTab;
  page.value = 1;
  loadData().catch(() => undefined);
}

function handlePageChange(next: number): void {
  page.value = next;
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
}

/**
 * 导出。
 *
 * 20261027-chenweihua：CRM 的导出走后端异步任务队列（按 module 找导出器），
 * 考勤域还没有对应的导出器（BP 包），这里明确告知而不是点下去才报一个看不懂的错。
 */
function handleExport(): void {
  message.warning('考勤域尚未接入 CRM 导出任务队列，导出能力随 BP 包一起落地。');
}

onMounted(() => {
  fetchCrmUserOptions()
    .then(options => {
      userOptions.value = options;
      return loadData();
    })
    .catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="移动签到" description="外勤打卡记录：签到时间、签到人与签到地址">
    <NTabs :value="activeTab" type="line" class="crm-mobile-checkin__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in MOBILE_CHECKIN_TABS" :key="tab.key" :name="tab.key">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
    </NTabs>

    <NSpace :size="8" align="center" :wrap="true" class="crm-mobile-checkin__filter">
      <NDatePicker
        :formatted-value="filters.dateRange"
        type="daterange"
        value-format="yyyy-MM-dd"
        clearable
        placeholder="时间范围"
        class="crm-mobile-checkin__range"
        @update:formatted-value="v => (filters.dateRange = v as [string, string] | null)"
      />
      <NSelect
        :value="filters.deptId"
        :options="deptOptions"
        filterable
        clearable
        placeholder="选择部门"
        class="crm-mobile-checkin__item"
        @update:value="v => (filters.deptId = v)"
      />
      <NSelect
        :value="filters.userId"
        :options="userOptions"
        filterable
        clearable
        placeholder="选择人员"
        class="crm-mobile-checkin__item"
        @update:value="v => (filters.userId = v)"
      />
      <NButton type="primary" @click="handleSearch">查询</NButton>
      <NButton @click="handleReset">重置</NButton>
    </NSpace>

    <NAlert type="warning" :bordered="false" size="small" class="crm-mobile-checkin__tip">
      外勤打卡记录接口只返回当前登录人的记录，所以「全部记录 / 我的记录 / 下属记录」三档当前口径相同； 「关联业务 /
      关联任务 / 关联工单」三列后端没有对应关联字段，显示「—」（随 BP 包补关联表后自动回填）。
    </NAlert>

    <div class="crm-mobile-checkin__toolbar">
      <NButton @click="handleExport">
        <template #icon>
          <span>⇩</span>
        </template>
        导出
      </NButton>
      <NText depth="3">共 {{ filteredRecords.length }} 条</NText>
    </div>

    <NDataTable
      class="crm-mobile-checkin__table"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="(row: AttendanceOutsideRecord) => row.id"
      :scroll-x="crmScrollX(columns)"
      remote
      :pagination="false"
    />

    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="filteredRecords.length"
      :selected-count="0"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-mobile-checkin__tabs {
  margin-bottom: 12px;
}

.crm-mobile-checkin__filter {
  margin-bottom: 12px;
}

.crm-mobile-checkin__range {
  width: 260px;
}

.crm-mobile-checkin__item {
  width: 180px;
}

.crm-mobile-checkin__tip {
  margin-bottom: 12px;
}

.crm-mobile-checkin__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 12px 0;
}

.crm-mobile-checkin__table {
  margin-top: 12px;
}

.crm-mobile-checkin__link-disabled {
  color: rgb(var(--n-text-color-3));
  cursor: not-allowed;
}
</style>

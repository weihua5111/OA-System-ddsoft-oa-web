<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 统计页 /reservation/admin/stat：部门维度统计 + 导出（useDownload 走文件流）。
 *
 * 依赖：fetchDeptStat、request（blob 透传）。
 * 约束：完成率/爽约率在前端做展示层换算，不做业务口径加工。
 *
 * 审计修复（20261007）：
 *   1. 导出实际是 CSV（后端不引 POI，见 StatController 注释），下载名此前写成 .xlsx，
 *      Excel 打开会弹「文件格式与扩展名不匹配」——改成 .csv；
 *   2. 删除 utilization 列：后端 DeptStatVO 无此字段，该列恒为「--」，
 *      留着会让运营以为「利用率统计坏了」。
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NCard, NDataTable, NDatePicker, NSelect, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchDeptStat } from '@/service/api/reservation';
import { request } from '@/service/request';
import { addDays, localDateStr } from '@/hooks/reservation';

const dateFrom = ref('');
const dateTo = ref('');
const bizForm = ref('');
const rows = ref<Api.Reservation.DeptStat[]>([]);
const loading = ref(false);

const BIZ_OPTIONS = ['', 'booking', 'signup', 'workorder', 'repair', 'onsite'].map(v => ({
  label: v || 'all',
  value: v
}));

const total = computed(() => rows.value.reduce((s, r) => s + r.total, 0));
const completed = computed(() => rows.value.reduce((s, r) => s + r.completed, 0));
const noshow = computed(() => rows.value.reduce((s, r) => s + r.noshow, 0));

/** 完成率：completed/total，除零给空 */
function pct(n: number, d: number) {
  return d ? `${Math.round((n / d) * 100)}%` : '--';
}

const KPIS = computed(() => [
  { label: 'total', val: String(total.value) },
  { label: 'completed', val: pct(completed.value, total.value) },
  { label: 'noshow', val: pct(noshow.value, total.value) }
]);

interface StatRow extends Api.Reservation.DeptStat {
  rate: string;
}

const tableData = computed<StatRow[]>(() =>
  rows.value.map(r => ({
    ...r,
    rate: pct(r.completed, r.total)
  }))
);

const columns: DataTableColumns<StatRow> = [
  { title: 'dept', key: 'deptName' },
  { title: 'total', key: 'total' },
  { title: 'completed', key: 'completed' },
  { title: 'rate', key: 'rate' },
  { title: 'cancelled', key: 'cancelled' },
  { title: 'noshow', key: 'noshow' },
  { title: 'avgScore', key: 'avgScore', render: row => String(row.avgScore ?? '--') }
];

async function load() {
  if (!dateFrom.value || !dateTo.value) return;
  loading.value = true;
  const res = await fetchDeptStat({
    dateFrom: dateFrom.value,
    dateTo: dateTo.value,
    bizForm: bizForm.value || undefined
  });
  rows.value = res.data ?? [];
  loading.value = false;
}

/** 导出：项目 request 封装对 blob 直接透传，拿流后用 a 标签触发保存 */
async function exportExcel() {
  try {
    const qs = `dateFrom=${dateFrom.value}&dateTo=${dateTo.value}${bizForm.value ? `&bizForm=${bizForm.value}` : ''}`;
    // 20261007-chenweihua: 平台 request 选项类型未列 blob，这里收窄断言；transform 层对 blob 透传
    const res = await request<Blob>({
      url: `/reservation/stat/export?${qs}`,
      method: 'get',
      responseType: 'blob'
    } as never);
    const blob = res.data as unknown as Blob;
    if (!(blob instanceof Blob)) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    // 后端返回 text/csv + UTF-8 BOM，扩展名必须与内容一致
    a.download = `stat-${dateFrom.value}-${dateTo.value}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    // 后端未就绪时静默失败，不阻断页面
  }
}

onMounted(() => {
  // 默认查最近 30 天，减少一次空态点击
  // 20261007-chenweihua（P4 审计修复）：toISOString() 是 UTC 日期，UTC+8 下早上 8 点前
  // 会把区间整体前移一天（默认查「昨天往前 30 天」），改用本地日期。
  const to = new Date();
  dateTo.value = localDateStr(to);
  dateFrom.value = localDateStr(addDays(to, -29));
  load();
});
</script>

<template>
  <div class="st">
    <NSpace class="st__filter" :size="10" align="center">
      <NDatePicker
        :formatted-value="dateFrom"
        type="date"
        size="small"
        value-format="yyyy-MM-dd"
        @update:formatted-value="(v: string | null) => (dateFrom = v ?? '')"
      />
      <NDatePicker
        :formatted-value="dateTo"
        type="date"
        size="small"
        value-format="yyyy-MM-dd"
        @update:formatted-value="(v: string | null) => (dateTo = v ?? '')"
      />
      <NSelect
        class="st__biz"
        :value="bizForm"
        :options="BIZ_OPTIONS"
        size="small"
        @update:value="(v: string) => (bizForm = v)"
      />
      <NButton type="primary" size="small" :loading="loading" @click="load">query</NButton>
      <NButton size="small" secondary type="primary" @click="exportExcel">export</NButton>
    </NSpace>

    <NSpace class="st__kpis" :size="12">
      <NCard v-for="k in KPIS" :key="k.label" size="small" class="st__kpi">
        <span class="st__kpi-val">{{ k.val }}</span>
        <span class="st__kpi-label">{{ k.label }}</span>
      </NCard>
    </NSpace>

    <NDataTable :columns="columns" :data="tableData" :loading="loading" size="small" />
  </div>
</template>

<style scoped>
.st__filter {
  margin-bottom: 16px;
}
.st__biz {
  width: 140px;
}
.st__kpis {
  margin-bottom: 16px;
}
.st__kpi {
  min-width: 120px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.st__kpi-val {
  font-size: 24px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.st__kpi-label {
  font-size: 12px;
  color: var(--n-text-color-3, #94a3b8);
}
</style>

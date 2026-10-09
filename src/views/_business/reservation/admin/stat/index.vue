<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 统计页 /reservation/admin/stat：部门维度统计 + 导出。
 *
 * 依赖：fetchDeptStat、useDownload（统一文件流下载）。
 * 约束：完成率/爽约率在前端做展示层换算，不做业务口径加工。
 *
 * 审计修复（20261007）：
 *   1. 导出走useDownload：原实现自己 fetch blob + 手搓<a download>，
 *      绕开了全局 loading、统一错误提示与 StreamSaver 流式下载，
 *      且catch 里静默失败——后端报错时用户点导出毫无反应。
 *      全项目 7 个业务导出都走useDownload，这里是唯一例外。
 *   2. 后端已从 CSV 改成真 xlsx（StatController 引入 EasyExcel），
 *      手册 §5P4-33 要求的就是 Excel；旧实现「不引 POI」的前提不成立——
 *      根 pom 早已管理 easyexcel.version，仓库内 7 个模块在用。
 *   3. 删除 utilization 列：后端 DeptStatVO 无此字段，该列恒为「--」，
 *      留着会让运营以为「利用率统计坏了」。
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NCard, NDataTable, NDatePicker, NSelect, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { STAT_EXPORT_URL, fetchDeptStat } from '@/service/api/reservation';
import { useDownload } from '@/hooks/business/download';
import { addDays, localDateStr, usePortalText } from '@/hooks/reservation';

const { t } = usePortalText();

const { download } = useDownload();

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
  try {
    const res = await fetchDeptStat({
      dateFrom: dateFrom.value,
      dateTo: dateTo.value,
      bizForm: bizForm.value || undefined
    });
    rows.value = res.data ?? [];
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[stat] load failed:', e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

/**
 * 导出：交给 useDownload 发 POST + form 参数。
 * 后端已改成真 xlsx，故扩展名与内容一致，Excel 打开不会再弹「格式与扩展名不匹配」。
 */
function exportExcel() {
  download(
    STAT_EXPORT_URL,
    {
      dateFrom: dateFrom.value,
      dateTo: dateTo.value,
      ...(bizForm.value ? { bizForm: bizForm.value } : {})
    },
    `统计_${dateFrom.value}_${dateTo.value}.xlsx`
  );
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
      <NButton type="primary" size="small" :loading="loading" @click="load">{{ t('action', 'query') }}</NButton>
      <NButton size="small" secondary type="primary" @click="exportExcel">{{ t('action', 'export_excel') }}</NButton>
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

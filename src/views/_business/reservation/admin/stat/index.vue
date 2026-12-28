<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 统计报表页 /reservation/admin/stat：按部门汇总的预约统计 + 纯 CSS 概览可视化 + 导出 Excel。
 * 完成率/爽约率仅做展示层换算，数据全部来自 fetchDeptStat 返回值聚合，不写死任何数字。
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NDataTable, NDatePicker, NSelect } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { STAT_EXPORT_URL, fetchDeptStat } from '@/service/api/reservation';
import { useDownload } from '@/hooks/business/download';
import { addDays, localDateStr, usePortalText } from '@/hooks/reservation';
import RsvEmpty from '../../components/RsvEmpty.vue';
import RsvIcon from '../../components/RsvIcon.vue';
import RsvPageHead from '../../components/RsvPageHead.vue';
import RsvStat from '../../components/RsvStat.vue';
import type { Tone } from '../../shared/meta';

const { t } = usePortalText();
const { download } = useDownload();

const initTo = new Date();
const dateFrom = ref(localDateStr(addDays(initTo, -29)));
const dateTo = ref(localDateStr(initTo));
const bizForm = ref('');
const rows = ref<Api.Reservation.DeptStat[]>([]);
const loading = ref(false);
const loadFailed = ref(false);

const BIZ_LABELS: Record<string, string> = {
  '': '全部形态',
  booking: '会议空间预约',
  signup: '活动报名',
  workorder: '工单处理',
  repair: '设施报修',
  onsite: '上门服务'
};
const BIZ_OPTIONS = ['', 'booking', 'signup', 'workorder', 'repair', 'onsite'].map(v => ({
  label: BIZ_LABELS[v] ?? v,
  value: v
}));

const total = computed(() => rows.value.reduce((s, r) => s + r.total, 0));
const completed = computed(() => rows.value.reduce((s, r) => s + r.completed, 0));
const cancelled = computed(() => rows.value.reduce((s, r) => s + r.cancelled, 0));
const noshow = computed(() => rows.value.reduce((s, r) => s + r.noshow, 0));

/** 完成率：completed/total，除零给空 */
function pct(n: number, d: number) {
  return d ? `${Math.round((n / d) * 100)}%` : '--';
}

function share(n: number, d: number) {
  return d ? Math.max(0, Math.min(100, Math.round((n / d) * 100))) : 0;
}

const KPIS = computed<Array<{ label: string; val: string; hint: string; icon: string; tone: Tone }>>(() => [
  { label: '预约总数', val: String(total.value), hint: '所选区间内全部单据', icon: 'ledger', tone: 'primary' },
  {
    label: '完成率',
    val: pct(completed.value, total.value),
    hint: `已完成 ${completed.value} 单`,
    icon: 'check',
    tone: 'success'
  },
  {
    label: '爽约率',
    val: pct(noshow.value, total.value),
    hint: `爽约 ${noshow.value} 单`,
    icon: 'warn',
    tone: 'warning'
  }
]);

/** 部门排行：按单据量倒序，条形宽度 = 完成率 */
const deptBars = computed(() =>
  [...rows.value]
    .sort((a, b) => b.total - a.total)
    .map(r => ({
      name: r.deptName || '未命名部门',
      total: r.total,
      completed: r.completed,
      rate: share(r.completed, r.total),
      rateText: pct(r.completed, r.total)
    }))
);

/** 单据状态构成：完成/取消/爽约占总数比例 */
const statusBars = computed(() => [
  { label: '已完成', value: completed.value, ratio: share(completed.value, total.value), tone: 'success' },
  { label: '已取消', value: cancelled.value, ratio: share(cancelled.value, total.value), tone: 'neutral' },
  { label: '爽约', value: noshow.value, ratio: share(noshow.value, total.value), tone: 'warning' }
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
  { title: '部门', key: 'deptName', render: row => row.deptName || '未命名部门' },
  { title: '总数', key: 'total' },
  { title: '已完成', key: 'completed' },
  { title: '完成率', key: 'rate' },
  { title: '已取消', key: 'cancelled' },
  { title: '爽约', key: 'noshow' },
  { title: '平均满意度', key: 'avgScore', render: row => String(row.avgScore ?? '--') }
];

async function load() {
  if (!dateFrom.value || !dateTo.value) return;
  loading.value = true;
  loadFailed.value = false;
  try {
    const res = await fetchDeptStat({
      dateFrom: dateFrom.value,
      dateTo: dateTo.value,
      bizForm: bizForm.value || undefined
    });
    if (res?.error) {
      rows.value = [];
      loadFailed.value = true;
      return;
    }
    rows.value = res.data ?? [];
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[stat] load failed:', e);
    rows.value = [];
    loadFailed.value = true;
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

onMounted(load);
</script>

<template>
  <div class="rsv-page st">
    <RsvPageHead
      class="st__head"
      title="统计报表"
      icon="chart"
      subtitle="按部门汇总所选区间的预约量、完成率与爽约率，支持按业务形态筛选并导出 Excel"
    >
      <!-- 20261228-chenweihua：统计区间筛选条并入页头 actions 行，与标题和导出按钮同行 -->
      <template #actions>
        <div class="st__actions">
          <div class="rsv-toolbar st__toolbar">
            <span class="st__filter-label">统计区间</span>
            <NDatePicker
              class="st__date"
              :formatted-value="dateFrom || null"
              type="date"
              size="small"
              value-format="yyyy-MM-dd"
              placeholder="开始日期"
              @update:formatted-value="(v: string | null) => (dateFrom = v ?? '')"
            />
            <span class="rsv-muted">至</span>
            <NDatePicker
              class="st__date"
              :formatted-value="dateTo || null"
              type="date"
              size="small"
              value-format="yyyy-MM-dd"
              placeholder="结束日期"
              @update:formatted-value="(v: string | null) => (dateTo = v ?? '')"
            />
            <NSelect
              class="st__biz"
              :value="bizForm"
              :options="BIZ_OPTIONS"
              size="small"
              @update:value="(v: string) => (bizForm = v)"
            />
            <NButton type="primary" size="small" :loading="loading" @click="load">
              <template #icon>
                <RsvIcon name="search" :size="14" />
              </template>
              {{ t('action', 'query') }}
            </NButton>
          </div>
          <NButton size="small" secondary type="primary" @click="exportExcel">
            <template #icon>
              <RsvIcon name="download" :size="15" />
            </template>
            {{ t('action', 'export_excel') }}
          </NButton>
        </div>
      </template>
    </RsvPageHead>

    <div class="rsv-grid--stats">
      <RsvStat
        v-for="k in KPIS"
        :key="k.label"
        class="st__kpi"
        :label="k.label"
        :value="k.val"
        :hint="k.hint"
        :icon="k.icon"
        :tone="k.tone"
      />
    </div>

    <div v-if="loadFailed" class="rsv-panel">
      <RsvEmpty icon="warn" title="统计数据加载失败" description="请检查网络或调整时间范围后重试。">
        <NButton type="primary" size="small" :loading="loading" @click="load">重新加载</NButton>
      </RsvEmpty>
    </div>
    <div v-else-if="loading && !rows.length" class="rsv-panel">
      <RsvEmpty icon="refresh" title="正在统计…" description="正在按所选区间与业务形态汇总部门数据。" />
    </div>
    <div v-else-if="!rows.length" class="rsv-panel">
      <RsvEmpty
        icon="search"
        title="所选区间暂无统计数据"
        description="可以调整起止日期或切换到「全部形态」，也可以确认该区间内是否产生过预约单。"
      />
    </div>

    <template v-else>
      <div class="rsv-grid--2 st__charts">
        <section class="rsv-panel">
          <div class="rsv-panel__head">
            <span class="rsv-panel__title">
              <RsvIcon name="chart" :size="16" />
              部门完成率排行
            </span>
            <span class="rsv-faint st__panel-hint">条形长度 = 完成率，按单据量排序</span>
          </div>
          <div class="rsv-panel__body st__bars">
            <div v-for="b in deptBars" :key="b.name" class="st__bar-row">
              <div class="st__bar-head">
                <span class="st__bar-name">{{ b.name }}</span>
                <span class="st__bar-val">{{ b.completed }} / {{ b.total }} · {{ b.rateText }}</span>
              </div>
              <div class="st__track">
                <div class="st__fill is-success" :style="{ width: `${b.rate}%` }" />
              </div>
            </div>
          </div>
        </section>

        <section class="rsv-panel">
          <div class="rsv-panel__head">
            <span class="rsv-panel__title">
              <RsvIcon name="layers" :size="16" />
              单据状态构成
            </span>
            <span class="rsv-faint st__panel-hint">共 {{ total }} 单</span>
          </div>
          <div class="rsv-panel__body st__bars">
            <div v-for="s in statusBars" :key="s.label" class="st__bar-row">
              <div class="st__bar-head">
                <span class="st__bar-name">{{ s.label }}</span>
                <span class="st__bar-val">{{ s.value }} 单 · {{ s.ratio }}%</span>
              </div>
              <div class="st__track">
                <div class="st__fill" :class="`is-${s.tone}`" :style="{ width: `${s.ratio}%` }" />
              </div>
            </div>
          </div>
        </section>
      </div>

      <section class="rsv-panel st__table-panel">
        <div class="rsv-panel__head">
          <span class="rsv-panel__title">
            <RsvIcon name="ledger" :size="16" />
            部门明细
          </span>
          <span class="rsv-faint">共 {{ rows.length }} 个部门</span>
        </div>
        <div class="st__table">
          <NDataTable :columns="columns" :data="tableData" :loading="loading" size="small" />
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
/* 20261228-chenweihua：标题区不参与平分，右侧操作区拿到足够宽度承载筛选条 */
.st__head :deep(.rsv-head__main) {
  flex: 0 0 auto;
}
.st__head :deep(.rsv-head__actions) {
  flex: 1 1 720px;
  min-width: 0;
}
.st__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  min-width: 0;
}
.st__toolbar {
  flex-wrap: nowrap;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}
.st__toolbar::-webkit-scrollbar {
  display: none;
}
.st__date {
  flex: 0 0 auto;
}
.st__filter-label {
  font-size: 12.5px;
  color: var(--pv-muted);
}
.st__date {
  width: 142px;
}
.st__biz {
  flex: 0 0 auto;
  width: 148px;
}
.st__charts {
  align-items: stretch;
}
.st__panel-hint {
  font-size: 12px;
}
.st__bars {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.st__bar-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.st__bar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12.5px;
}
.st__bar-name {
  color: var(--pv-text);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.st__bar-val {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.st__track {
  height: 8px;
  border-radius: 999px;
  background: var(--pv-fill);
  overflow: hidden;
}
.st__fill {
  height: 100%;
  border-radius: 999px;
  background: var(--pv-primary);
  transition: width 0.24s ease;
}
.st__fill.is-success {
  background: var(--pv-success);
}
.st__fill.is-warning {
  background: var(--pv-warning);
}
.st__fill.is-neutral {
  background: var(--pv-muted);
}
.st__table-panel {
  overflow: hidden;
}
.st__table {
  padding: 6px 10px 10px;
}
@media (max-width: 640px) {
  .st__date,
  .st__biz {
    flex: 1 1 130px;
    width: auto;
  }
  .st__bar-head {
    flex-wrap: wrap;
    gap: 4px;
  }
}
</style>

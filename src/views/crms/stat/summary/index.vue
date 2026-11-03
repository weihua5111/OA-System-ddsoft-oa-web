<script setup lang="ts">
/**
 * 综合数据统计
 *
 * 20261026-chenweihua：
 * - 契约 §4.6 的 /crm/stat/summary 是一次性汇总八个计数，页面只是把这八个数
 *   摊成指标卡 + 一张对照表，不做二次加工 —— 自己再算一遍汇总只会和后端对不上；
 * - 每一项都标了它统计的是哪张表，运营问「审批 12 是审批单还是工作流」时能当场回答；
 * - 契约 §4.6 的这个接口不接受任何查询参数，所以本页没有筛选区 ——
 *   硬塞一个「年份」下拉只会让人以为筛了真的生效。
 */
import { computed, onMounted, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { fetchCrmSummary } from '@/service/api/crms';
import { useAuth } from '@/hooks/business/auth';
import type { CrmSummaryVO } from '@/types/api/crms';
import { formatCrmNumber } from '@/views/crms/utils/format';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import { STAT_PERMS } from '@/views/crms/stat/perms';
import CrmStatCard from '@/views/crms/stat/components/CrmStatCard.vue';

defineOptions({ name: 'CrmStatSummary' });

const summary = ref<CrmSummaryVO | null>(null);
const loading = ref(false);

const { hasAuth } = useAuth();

/** 无查看权限与「没有数据」必须分开显示：前者是权限问题，后者是业务事实 */
const canView = computed(() => hasAuth(STAT_PERMS.view.code));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    summary.value = await fetchCrmSummary();
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空数组，
    // 免得把「查询失败」显示成「没有数据」。
  } finally {
    loading.value = false;
  }
}

/** 汇总项定义：名称、取值、口径说明 */
const summaryItems = computed(() => {
  const value = summary.value;
  return [
    { label: '审批单', count: value?.approvalCount ?? 0, hint: 'fe_crm_approval 审批单总数' },
    { label: '任务', count: value?.taskCount ?? 0, hint: 'fe_crm_task 任务总数' },
    { label: '工作报告', count: value?.workReportCount ?? 0, hint: 'fe_crm_work_report 工作报告总数' },
    // 考勤数不能用 ?? 0：后端在数据源不可用时返回 null，
    // 换成 0 就等于对外宣称「本期没有人打卡」（假零）。保持 null，由 formatCrmNumber 渲染成「—」。
    { label: '考勤', count: value?.attendanceCount ?? null, hint: 'attendance_checkin_record 打卡记录总数' },
    { label: '工单', count: value?.workOrderCount ?? 0, hint: 'fe_crm_work_order 工单总数' },
    { label: '短信发送', count: value?.smsSentCount ?? 0, hint: '短信群发任务的发送量' },
    { label: '邮件发送', count: value?.emailSentCount ?? 0, hint: '邮件群发任务的发送量' },
    { label: '通话', count: value?.callCount ?? 0, hint: 'fe_crm_call_record 通话记录总数' }
  ];
});

/** 八项合计：任一项缺数时合计也不给 —— 少算一项的合计比不给合计更误导 */
const totalCount = computed(() => {
  const items = summaryItems.value;
  if (items.some(item => item.count === null)) return null;
  return items.reduce((acc, item) => acc + (item.count ?? 0), 0);
});

const columns: DataTableColumns<{ label: string; count: number | null; hint: string }> = [
  { title: '汇总项', key: 'label', width: 160 },
  { title: '数量', key: 'count', width: 120, align: 'right', render: row => formatCrmNumber(row.count) },
  { title: '统计口径', key: 'hint', minWidth: 260 }
];

const rowKey = (row: { label: string }): string => row.label;

onMounted(() => loadData().catch(() => undefined));
</script>

<template>
  <CrmPageShell title="综合数据统计" description="审批、任务、报告、考勤、工单与群发通话的一次性汇总">
    <NAlert v-if="!canView" type="warning" :bordered="false">
      当前账号没有查看统计数据的权限（{{ STAT_PERMS.view.code }}）。
    </NAlert>
    <template v-else>
      <NSpace :size="8" align="center" class="crm-stat-summary__filter">
        <NButton type="primary" :loading="loading" @click="loadData">刷新</NButton>
        <NText depth="3" class="crm-stat-summary__hint">数据来自 /crm/stat/summary，后端一次性汇总八个计数。</NText>
      </NSpace>

      <div class="crm-stat-summary__cards">
        <CrmStatCard
          v-for="item in summaryItems"
          :key="item.label"
          :label="item.label"
          :value="formatCrmNumber(item.count)"
          :hint="item.hint"
        />
      </div>

      <NCard title="汇总明细" :bordered="false" size="small" class="crm-stat-summary__card">
        <NDataTable
          size="small"
          :bordered="false"
          :columns="columns"
          :data="summaryItems"
          :loading="loading"
          :pagination="false"
          :row-key="rowKey"
        >
          <template #empty>
            <NEmpty description="暂无统计数据" size="small" />
          </template>
        </NDataTable>
      </NCard>

      <div class="crm-stat-summary__total">
        <NText depth="3">八项合计：{{ formatCrmNumber(totalCount) }}</NText>
      </div>
    </template>
  </CrmPageShell>
</template>

<style scoped>
.crm-stat-summary__filter {
  margin-bottom: 12px;
}

.crm-stat-summary__hint {
  font-size: 12px;
}

.crm-stat-summary__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}

.crm-stat-summary__card {
  margin-bottom: 12px;
}

.crm-stat-summary__total {
  text-align: right;
}
</style>

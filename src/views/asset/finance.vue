<script setup lang="ts">
// 20261219-chenweihua：财务价值与折旧（期间结账 + 计提 + 折旧明细 + 价值变动 + 汇总分析）。
// 依赖：AsPage/AsKpi/AsPanel/AsTable/AsChart、demo/index、components/cell、components/chart-theme。
// 被依赖：路由 /asset/finance。
// 约束：计提幂等、结账后冻结、仅最近期间可反结账；暂估入账不计提；尾差调整保证累计折旧精确等于应计折旧额（03 册）。
import { computed, ref } from 'vue';
import { type DataTableColumns, useDialog, useMessage } from 'naive-ui';
import type { EChartsOption } from 'echarts';
import { pushVoucher } from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import AsBackendPending from './components/AsBackendPending.vue';
import AsChart from './components/AsChart.vue';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import DepPostModal from './components/DepPostModal.vue';
import { moneyCell, numCell, tagCell, toneFrom, twoLineCell } from './components/cell';
import {
  CHART_GRID,
  baseTooltip,
  categoryAxis,
  seriesColors,
  useChartColors,
  valueAxis
} from './components/chart-theme';
import { categoryDistribution, db, depMethodLabel, fmtMoney, fmtPct, fmtWan, kpi } from './demo';
import { blockDemoWrite } from './demo/source';
import { ASSET_F0_PERMS } from './perms';

defineOptions({ name: 'AssetFinance' });

const message = useMessage();
const dialog = useDialog();
const colors = useChartColors();
// 20261220-chenweihua：写操作按钮按 perms.ts 权限码门控，读操作不门控。
const { hasAuth } = useAuth();
const activeTab = ref('dep');
const depPostShow = ref(false);

const periodTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  已结账: 'success',
  进行中: 'info',
  未开始: 'default'
};
const depTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  正常: 'success',
  尾差调整: 'warning',
  已冲回: 'default'
};
const valueTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  减值: 'error',
  盘亏: 'error',
  改良增值: 'success',
  重估: 'info',
  处置: 'info',
  调整: 'info'
};

const periodColumns: DataTableColumns<any> = [
  { title: '期间', key: 'period', width: 96, render: (r: any) => numCell(r.period) },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: any) => tagCell(r.status, toneFrom(periodTone, r.status))
  },
  {
    title: '计提资产数',
    key: 'assetCount',
    width: 110,
    render: (r: any) => (r.assetCount ? numCell(r.assetCount) : '—')
  },
  {
    title: '本期折旧合计',
    key: 'depAmount',
    width: 140,
    render: (r: any) => (r.depAmount !== undefined ? moneyCell(fmtMoney(r.depAmount)) : '—')
  },
  { title: '结账人', key: 'closedBy', width: 96, render: (r: any) => r.closedBy ?? '—' },
  { title: '结账时间', key: 'closedTime', width: 168, render: (r: any) => r.closedTime ?? '—' }
];

const depColumns: DataTableColumns<any> = [
  { title: '资产', key: 'assetNo', width: 220, render: (r: any) => twoLineCell(r.assetName, r.assetNo) },
  { title: '期间', key: 'period', width: 88, render: (r: any) => numCell(r.period) },
  { title: '方法', key: 'method', width: 132, render: (r: any) => depMethodLabel[r.method] },
  { title: '期初净值', key: 'openingNet', width: 120, render: (r: any) => moneyCell(fmtMoney(r.openingNet)) },
  { title: '本期折旧', key: 'amount', width: 120, render: (r: any) => moneyCell(fmtMoney(r.amount)) },
  {
    title: '累计折旧',
    key: 'accumulatedAfter',
    width: 130,
    render: (r: any) => moneyCell(fmtMoney(r.accumulatedAfter))
  },
  { title: '期末净值', key: 'closingNet', width: 120, render: (r: any) => moneyCell(fmtMoney(r.closingNet)) },
  { title: '剩余月数', key: 'remainingMonths', width: 88, render: (r: any) => numCell(r.remainingMonths) },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: any) => tagCell(r.status, toneFrom(depTone, r.status))
  }
];

const valueColumns: DataTableColumns<any> = [
  { title: '资产', key: 'assetNo', width: 220, render: (r: any) => twoLineCell(r.assetName, r.assetNo) },
  {
    title: '类型',
    key: 'type',
    width: 96,
    render: (r: any) => tagCell(r.type, toneFrom(valueTone, r.type, 'info'))
  },
  { title: '期间', key: 'period', width: 88, render: (r: any) => numCell(r.period) },
  { title: '金额', key: 'amount', width: 120, render: (r: any) => moneyCell(fmtMoney(r.amount)) },
  { title: '变更前', key: 'before', width: 120, render: (r: any) => moneyCell(fmtMoney(r.before)) },
  { title: '变更后', key: 'after', width: 120, render: (r: any) => moneyCell(fmtMoney(r.after)) },
  { title: '审批人', key: 'approver', width: 96 },
  { title: '原因', key: 'reason', minWidth: 220, ellipsis: { tooltip: true } }
];

const voucherTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  已推送: 'success',
  待推送: 'warning',
  推送失败: 'error'
};

const voucherColumns: DataTableColumns<any> = [
  { title: '期间', key: 'period', width: 88, render: (r: any) => numCell(r.period) },
  { title: '凭证号', key: 'voucherNo', width: 176, render: (r: any) => twoLineCell(r.voucherNo, r.targetSystem) },
  { title: '资产数', key: 'assetCount', width: 88, render: (r: any) => numCell(r.assetCount) },
  { title: '金额', key: 'amount', width: 130, render: (r: any) => moneyCell(fmtMoney(r.amount)) },
  {
    title: '推送状态',
    key: 'status',
    width: 100,
    render: (r: any) => tagCell(r.status, toneFrom(voucherTone, r.status))
  },
  { title: '推送时间', key: 'pushTime', width: 150, render: (r: any) => r.pushTime ?? '—' }
];

const depRows = computed(() => db.depreciations);
const periodOptions = computed(() => db.periods.map(p => ({ label: p.period, value: p.period })));

const summaryOption = computed<EChartsOption>(() => {
  const c = colors.value;
  const rows = categoryDistribution.value.slice(0, 6);
  return {
    grid: { ...CHART_GRID, right: 24 },
    tooltip: { trigger: 'axis', ...baseTooltip(c), formatter: '{b}：{c} 万元' },
    xAxis: categoryAxis(
      c,
      rows.map(r => r.name)
    ),
    yAxis: valueAxis(c, '万元'),
    series: [
      {
        name: '原值',
        type: 'bar',
        barWidth: 20,
        itemStyle: { color: seriesColors[2], borderRadius: [4, 4, 0, 0] },
        data: rows.map(r => Number(r.value.toFixed(1)))
      }
    ]
  };
});

const currentPeriod = computed(() => db.periods.find(p => p.status === '进行中'));

function calc(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  if (!currentPeriod.value) {
    message.warning('当前没有进行中的期间');
    return;
  }
  message.success(
    `期间 ${currentPeriod.value.period} 计提完成：${currentPeriod.value.assetCount} 件资产，合计 ${fmtMoney(currentPeriod.value.depAmount ?? 0)}（幂等，重复执行不重复计提）`
  );
}

function closePeriod(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  const p = currentPeriod.value;
  if (!p) return;
  const prev = db.periods.find(x => x.period === '202611');
  if (prev && prev.status !== '已结账') {
    message.error('必须按顺序结账：上一期间未结账');
    return;
  }
  p.status = '已结账';
  p.closedBy = '孙丽';
  p.closedTime = '2026-12-19 11:00';
  message.success(`期间 ${p.period} 已结账，该期间折旧记录冻结`);
}

function reopen(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  const closed = db.periods.filter(p => p.status === '已结账');
  const latest = closed[closed.length - 1];
  if (!latest) {
    message.warning('没有已结账期间');
    return;
  }
  if (latest.period !== '202611') {
    message.error('仅允许反结账最近一个已结账期间（03 册 R-FN-051）');
    return;
  }
  latest.status = '进行中';
  latest.closedBy = undefined;
  latest.closedTime = undefined;
  message.success(`期间 ${latest.period} 已反结账，可重新计提（操作已留痕）`);
}

function verify(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  const bad = db.assets.filter(a => {
    const sum = db.depreciations
      .filter(d => d.assetNo === a.assetNo && d.status !== '已冲回')
      .reduce((s, d) => s + d.amount, 0);
    return a.accumulatedDepreciation > 0 && sum > 0 && Math.abs(sum - a.accumulatedDepreciation) > 1;
  });
  if (bad.length) {
    message.error(`发现 ${bad.length} 件资产「卡片累计折旧 ≠ 明细汇总」，已阻止下期计提`);
    return;
  }
  message.success('一致性校验通过：卡片累计折旧与折旧明细汇总一致');
}

function exportFinance(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  message.info('已提交财务导出任务（Excel + JSON），导出内容按角色脱敏并留痕');
}

// 凭证推送对接财务系统属外部写操作，必须二次确认；后台态失败不回退种子。
function pushVouchers(): void {
  dialog.warning({
    title: '推送凭证到财务系统',
    content: '确认将待推送凭证推送至金蝶云·财务？推送后凭证状态锁定，重复推送需先在财务系统撤销。',
    positiveText: '确认推送',
    negativeText: '取消',
    onPositiveClick: async () => {
      const pending = db.vouchers.filter(v => v.status === '待推送');
      if (!pending.length) {
        message.info('当前没有待推送凭证');
        return;
      }
      try {
        await pushVoucher({ period: kpi.currentPeriod.value });
        pending.forEach(v => {
          v.status = '已推送';
          v.pushTime = '2026-12-20 10:30';
        });
        message.success(`已推送 ${pending.length} 张凭证至财务系统（已同步后台）`);
      } catch {
        // 后台未开放或请求失败：演示态落本地并明确提示，后台态不回退种子。
        if (blockDemoWrite(msg => message.warning(msg))) return;
        pending.forEach(v => {
          v.status = '已推送';
          v.pushTime = '2026-12-20 10:30';
        });
        message.success(`已推送 ${pending.length} 张凭证（演示数据仅存于当前会话）`);
      }
    }
  });
}
</script>

<template>
  <AsPage
    title="财务价值与折旧"
    desc="口径：当月增加次月起提、当月减少当月仍提；应计折旧额 = 原值 − 残值 − 减值；本系统只计算不生成凭证。"
  >
    <template #actions>
      <NButton size="small" @click="verify">一致性校验</NButton>
      <NButton size="small" @click="exportFinance">导出</NButton>
      <NButton v-if="hasAuth(ASSET_F0_PERMS.depreciationPost.code)" size="small" @click="calc">执行计提</NButton>
      <NButton
        v-if="hasAuth(ASSET_F0_PERMS.depreciationPost.code)"
        size="small"
        type="primary"
        @click="depPostShow = true"
      >
        计提与过账
      </NButton>
    </template>

    <AsBackendPending :keys="['periods', 'depreciations', 'valueChanges', 'vouchers']" label="财务价值与折旧" />

    <div class="kpi-grid">
      <AsKpi
        label="本期折旧"
        :value="fmtMoney(kpi.currentPeriodDep.value)"
        :sub="`期间 ${kpi.currentPeriod.value} · 进行中`"
        icon="mdi:calculator-variant-outline"
        tone="primary"
      />
      <AsKpi
        label="净值率"
        :value="fmtPct(kpi.netValueRate.value)"
        :sub="`原值 ${fmtWan(kpi.originalValue.value)} · 净值 ${fmtWan(kpi.netValue.value)}`"
        icon="mdi:chart-line-variant"
        tone="default"
      />
      <AsKpi
        label="暂估未确认"
        :value="kpi.unconfirmedCount.value"
        sub="价值未确认前不计提折旧"
        icon="mdi:alert-circle-outline"
        tone="warning"
      />
      <AsKpi
        label="已提足折旧"
        :value="kpi.fullDepCount.value"
        sub="净值 = 残值，仍在用需评估处置"
        icon="mdi:check-all"
        tone="info"
      />
    </div>

    <div class="two-col">
      <AsPanel title="会计期间" extra="结账后该期间数据冻结；仅最近期间可反结账">
        <NDataTable
          size="small"
          :bordered="false"
          :columns="periodColumns"
          :data="db.periods"
          :row-key="(r: any) => r.period"
        />
        <NSpace class="period-actions">
          <NButton v-if="hasAuth(ASSET_F0_PERMS.depreciationPost.code)" size="small" @click="closePeriod">
            结账当前期间
          </NButton>
          <NButton size="small" @click="reopen">反结账</NButton>
        </NSpace>
      </AsPanel>

      <AsPanel title="分类原值分布" extra="单位万元 · 按固定资产原值">
        <AsChart :option="summaryOption" :height="240" />
      </AsPanel>
    </div>

    <AsPanel title="折旧与价值" :extra="`折旧明细 ${depRows.length} 条 · 价值变动 ${db.valueChanges.length} 条`">
      <template #extra>
        <NTabs v-model:value="activeTab" type="line" size="small">
          <NTab name="dep">折旧明细</NTab>
          <NTab name="val">价值变动</NTab>
          <NTab name="voucher">凭证推送记录</NTab>
        </NTabs>
      </template>

      <AsTable
        v-if="activeTab === 'dep'"
        :rows="depRows"
        :columns="depColumns"
        :search-keys="['assetNo', 'assetName', 'period']"
        search-placeholder="搜索资产 / 期间"
        :filters="[{ key: 'period', label: '期间', options: periodOptions }]"
        :page-size="10"
        :actions="[]"
      />
      <AsTable
        v-else-if="activeTab === 'val'"
        :rows="db.valueChanges"
        :columns="valueColumns"
        :search-keys="['assetNo', 'assetName', 'reason']"
        search-placeholder="搜索资产 / 原因"
        :filters="[
          {
            key: 'type',
            label: '类型',
            options: ['改良增值', '减值', '重估', '处置', '盘亏', '调整'].map(v => ({ label: v, value: v }))
          }
        ]"
        :page-size="10"
        :actions="[]"
      />
      <AsTable
        v-else
        :rows="db.vouchers"
        :columns="voucherColumns"
        :search-keys="['voucherNo', 'period', 'targetSystem']"
        search-placeholder="搜索凭证号 / 期间 / 系统"
        :filters="[
          {
            key: 'status',
            label: '推送状态',
            options: ['已推送', '待推送', '推送失败'].map(v => ({ label: v, value: v }))
          }
        ]"
        :page-size="10"
        :actions="[]"
      >
        <template #toolbar>
          <NButton v-if="hasAuth(ASSET_F0_PERMS.depreciationVoucher.code)" size="small" @click="pushVouchers">
            推送凭证
          </NButton>
        </template>
      </AsTable>
    </AsPanel>

    <DepPostModal v-model:show="depPostShow" />
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.period-actions {
  margin-top: 12px;
}

/*
 * 两栏面板等高：默认 stretch 让「会计期间」与「分类原值分布」两个 section 盒高一致，
 * 不再因内容多少出现一高一矮（旧写法 align-items: start 会让短的那块悬空）。
 */
.two-col {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: 16px;
  align-items: stretch;
}

@media (max-width: 1100px) {
  .two-col {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

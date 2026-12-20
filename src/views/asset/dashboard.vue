<script setup lang="ts">
// 20261219-chenweihua：资产工作台（行动优先：左 2fr 图表 + 右 1fr 待办与动态）。
// 依赖：AsPage/AsKpi/AsPanel/AsChart、demo/index、demo/mode、components/chart-theme、vue-router。
// 被依赖：路由 /asset/dashboard。
// 约束：KPI 一排 4 张且副指标可核对；后台态无指标聚合接口，展示空态而不拿台账分页推算全量指标。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import type { EChartsOption } from 'echarts';
import AsChart from './components/AsChart.vue';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import {
  CHART_GRID,
  baseTooltip,
  categoryAxis,
  seriesColors,
  useChartColors,
  valueAxis
} from './components/chart-theme';
import { categoryDistribution, db, depTrend, fmtMoney, fmtPct, fmtWan, kpi, statusDistribution } from './demo';
import { demoMode } from './demo/mode';
import { statusColor } from './demo/theme';

defineOptions({ name: 'AssetDashboard' });

const router = useRouter();
const colors = useChartColors();

/* ------------------------------ KPI ------------------------------ */

const kpis = computed(() => [
  {
    label: '资产总数',
    value: kpi.assetTotal.value,
    sub: `固定资产 ${kpi.fixedAssetCount.value} 件 · 终态 ${kpi.finalCount.value} 件`,
    icon: 'mdi:cube-outline',
    tone: 'primary' as const,
    to: '/asset/ledger'
  },
  {
    label: '资产原值',
    value: fmtWan(kpi.originalValue.value),
    sub: `净值 ${fmtWan(kpi.netValue.value)} · 净值率 ${fmtPct(kpi.netValueRate.value)}`,
    icon: 'mdi:cash-multiple',
    tone: 'default' as const,
    to: '/asset/finance'
  },
  {
    label: '闲置率',
    value: fmtPct(kpi.idleRate.value),
    sub: `闲置 ${kpi.idleCount.value} 件 · 长期闲置 ${kpi.longIdleCount.value} 件`,
    icon: 'mdi:package-variant-closed',
    tone: 'warning' as const,
    to: '/asset/ledger?useStatus=闲置'
  },
  {
    label: '待处理预警',
    value: kpi.alertPending.value,
    sub: `紧急/严重 ${kpi.alertCritical.value} 条 · 已升级 ${kpi.alertEscalated.value} 条`,
    icon: 'mdi:bell-alert-outline',
    tone: 'danger' as const,
    to: '/asset/alert'
  }
]);

/* ------------------------------ 图表 ------------------------------ */

const depOption = computed<EChartsOption>(() => {
  const c = colors.value;
  const rows = depTrend.value;
  return {
    grid: CHART_GRID,
    tooltip: { trigger: 'axis', ...baseTooltip(c) },
    xAxis: categoryAxis(
      c,
      rows.map(r => r.period)
    ),
    yAxis: valueAxis(c, '万元'),
    series: [
      {
        name: '本期折旧',
        type: 'line',
        smooth: false,
        symbol: 'circle',
        symbolSize: 4,
        lineStyle: { width: 2, color: c.primary },
        itemStyle: { color: c.primary, borderColor: c.surface, borderWidth: 1.5 },
        areaStyle: { color: c.primary, opacity: 0.08 },
        data: rows.map(r => Number(r.value.toFixed(2)))
      }
    ]
  };
});

const statusOption = computed<EChartsOption>(() => {
  const c = colors.value;
  const rows = statusDistribution.value.filter(r => r.count > 0);
  return {
    tooltip: { trigger: 'item', ...baseTooltip(c), formatter: '{b}：{c} 件（{d}%）' },
    legend: {
      bottom: 0,
      itemWidth: 8,
      itemHeight: 8,
      textStyle: { color: c.text2, fontSize: 12 }
    },
    series: [
      {
        name: '状态分布',
        type: 'pie',
        radius: ['48%', '70%'],
        center: ['50%', '42%'],
        itemStyle: { borderColor: c.surface, borderWidth: 2 },
        label: { show: false },
        data: rows.map(r => ({ name: r.label, value: r.count, itemStyle: { color: statusColor[r.status] } }))
      }
    ],
    graphic: [
      {
        type: 'text',
        left: 'center',
        top: '36%',
        style: { text: String(kpi.assetTotal.value), fontSize: 24, fontWeight: 600, fill: c.text1, textAlign: 'center' }
      },
      {
        type: 'text',
        left: 'center',
        top: '47%',
        style: { text: '件', fontSize: 12, fill: c.text3, textAlign: 'center' }
      }
    ]
  };
});

const categoryOption = computed<EChartsOption>(() => {
  const c = colors.value;
  const rows = categoryDistribution.value.slice(0, 6);
  return {
    grid: { ...CHART_GRID, left: 8, right: 24 },
    tooltip: { trigger: 'axis', ...baseTooltip(c), formatter: '{b}：{c} 万元' },
    xAxis: { ...valueAxis(c, '万元'), type: 'value' },
    yAxis: {
      ...categoryAxis(
        c,
        rows.map(r => r.name)
      ),
      type: 'category',
      inverse: true
    },
    series: [
      {
        name: '原值',
        type: 'bar',
        barWidth: 14,
        itemStyle: { color: seriesColors[2], borderRadius: [0, 4, 4, 0] },
        label: { show: true, position: 'right', color: c.text2, fontSize: 11, formatter: '{c}' },
        data: rows.map(r => Number(r.value.toFixed(1)))
      }
    ]
  };
});

/* ------------------------------ 行动栏 ------------------------------ */

const todoBills = computed(() =>
  db.bills
    .filter(b => b.approveStatus === '审批中' || (b.approveStatus === '已通过' && b.effectStatus === '未生效'))
    .slice(0, 3)
);

const criticalAlerts = computed(() =>
  db.alerts.filter(a => a.status === '待处理' && (a.severity === '严重' || a.severity === '紧急')).slice(0, 3)
);

const pendingDiffs = computed(() => db.inventoryResults.filter(r => r.handleStatus === '待处理').slice(0, 3));

const stockoutSpares = computed(() => db.spareParts.filter(p => p.onHand - p.reserved < p.safetyStock).slice(0, 3));

const recentEvents = computed(() => [...db.events].sort((a, b) => (a.time < b.time ? 1 : -1)).slice(0, 6));

function go(path: string): void {
  router.push(path);
}
</script>

<template>
  <AsPage
    title="资产工作台"
    desc="口径：资产总数含终态；闲置率 = 闲置资产数 / 非终态资产数；账实一致率 = 账实相符数 / 盘点基线数。数据截至 2026-12-19。"
  >
    <template #actions>
      <NButton size="small" @click="go('/asset/inventory')">盘点任务</NButton>
      <NButton size="small" type="primary" @click="go('/asset/ledger')">资产台账</NButton>
    </template>

    <NAlert v-if="!demoMode" type="info" :bordered="false">
      M1 后台仅提供台账分页与基础主数据，未提供全量指标聚合接口；工作台指标暂不展示，请到资产台账查询。
    </NAlert>

    <div v-if="demoMode" class="kpi-grid">
      <AsKpi
        v-for="k in kpis"
        :key="k.label"
        :label="k.label"
        :value="k.value"
        :sub="k.sub"
        :icon="k.icon"
        :tone="k.tone"
        clickable
        @click="go(k.to)"
      />
    </div>

    <div v-if="demoMode" class="main-grid">
      <div class="left-col">
        <AsPanel title="折旧趋势" extra="近 6 期 · 单位万元 · 含已结账与进行中期间">
          <AsChart :option="depOption" :height="220" />
        </AsPanel>

        <div class="two-col">
          <AsPanel title="资产状态分布" extra="按件数计 · 中心数字为资产总数">
            <AsChart :option="statusOption" :height="240" />
          </AsPanel>
          <AsPanel title="分类原值分布" extra="按原值计 · 单位万元 · 取前 6 类">
            <AsChart :option="categoryOption" :height="240" />
          </AsPanel>
        </div>

        <AsPanel title="维修成本 TOP" extra="按累计维修费用排序 · 维修费/原值 ≥ 50% 建议评估报废">
          <div class="repair-list">
            <button
              v-for="r in db.assets
                .filter(a => a.repairCost > 0)
                .sort((x, y) => y.repairCost - x.repairCost)
                .slice(0, 5)"
              :key="r.assetNo"
              type="button"
              class="row"
              @click="go(`/asset/ledger?assetNo=${r.assetNo}`)"
            >
              <span class="row-main">
                <strong>{{ r.name }}</strong>
                <span>{{ r.assetNo }} · 维修 {{ r.repairCount }} 次 · 停机 {{ r.downtimeHours }} 小时</span>
              </span>
              <span class="row-right">
                <span class="row-num">{{ fmtMoney(r.repairCost) }}</span>
                <span class="row-sub">
                  {{ r.originalValue ? fmtPct((r.repairCost / r.originalValue) * 100) : '—' }}
                </span>
              </span>
            </button>
            <NEmpty v-if="!db.assets.some(a => a.repairCost > 0)" description="暂无维修记录" size="small" />
          </div>
        </AsPanel>
      </div>

      <div class="right-col">
        <AsPanel title="今日关注" extra="点击进入处理">
          <div class="group">
            <div class="group-title">待办单据（{{ kpi.billInflight.value }}）</div>
            <button
              v-for="b in todoBills"
              :key="b.id"
              type="button"
              class="row"
              @click="go(`/asset/bill?billNo=${b.billNo}`)"
            >
              <span class="row-main">
                <strong>{{ b.title }}</strong>
                <span>{{ b.billNo }} · {{ b.applicant }} · {{ b.applyTime }}</span>
              </span>
              <NTag size="small" :bordered="false" :type="b.approveStatus === '审批中' ? 'info' : 'warning'">
                {{ b.approveStatus === '审批中' ? '待审批' : '待生效' }}
              </NTag>
            </button>
            <div v-if="!todoBills.length" class="group-empty">在途单据已清空</div>
          </div>

          <div class="group">
            <div class="group-title">紧急预警（{{ kpi.alertCritical.value }}）</div>
            <button v-for="a in criticalAlerts" :key="a.id" type="button" class="row" @click="go('/asset/alert')">
              <span class="row-main">
                <strong>{{ a.ruleName }}</strong>
                <span>{{ a.objectName }} · {{ a.owner }}</span>
              </span>
              <NTag size="small" :bordered="false" type="error">{{ a.severity }}</NTag>
            </button>
            <div v-if="!criticalAlerts.length" class="group-empty">无紧急预警</div>
          </div>

          <div class="group">
            <div class="group-title">盘点差异待处理（{{ kpi.invDiffPending.value }}）</div>
            <button v-for="d in pendingDiffs" :key="d.id" type="button" class="row" @click="go('/asset/inventory')">
              <span class="row-main">
                <strong>{{ d.assetName }}</strong>
                <span>{{ d.planNo }} · {{ d.result }} · {{ d.checker }}</span>
              </span>
              <NTag size="small" :bordered="false" type="warning">待处理</NTag>
            </button>
            <div v-if="!pendingDiffs.length" class="group-empty">差异已全部闭环</div>
          </div>

          <div class="group">
            <div class="group-title">备件低于安全库存（{{ kpi.spareBelowRop.value }}）</div>
            <button v-for="p in stockoutSpares" :key="p.id" type="button" class="row" @click="go('/asset/spare')">
              <span class="row-main">
                <strong>{{ p.name }}</strong>
                <span>{{ p.code }} · 可用 {{ p.onHand - p.reserved }} / 安全 {{ p.safetyStock }}</span>
              </span>
              <NTag size="small" :bordered="false" :type="p.onHand - p.reserved <= 0 ? 'error' : 'warning'">
                {{ p.onHand - p.reserved <= 0 ? '缺货' : '偏低' }}
              </NTag>
            </button>
            <div v-if="!stockoutSpares.length" class="group-empty">备件库存充足</div>
          </div>
        </AsPanel>

        <AsPanel title="最近动态" extra="资产事件流水 · 最新 6 条">
          <div class="feed">
            <button
              v-for="e in recentEvents"
              :key="e.id"
              type="button"
              class="row"
              @click="go(`/asset/ledger?assetNo=${db.assets.find(a => a.id === e.assetId)?.assetNo ?? ''}`)"
            >
              <span class="row-main">
                <strong>{{ e.type }}</strong>
                <span>{{ e.time }} · {{ e.operator }} · {{ e.location }}</span>
              </span>
            </button>
          </div>
        </AsPanel>
      </div>
    </div>
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.main-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.left-col,
.right-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.group {
  display: flex;
  flex-direction: column;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--line-color);
}

.group:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}

.group + .group {
  padding-top: 8px;
}

.group-title {
  margin-bottom: 4px;
  font-size: 12px;
  color: var(--text-3);
}

.group-empty {
  padding: 8px 6px;
  font-size: 12px;
  color: var(--text-3);
}

.row {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 8px 6px;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 6px;
  transition: background 0.15s;
}

.row:hover {
  background: var(--hover-bg-color);
}

.row-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.row-main strong {
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.row-main span {
  overflow: hidden;
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.row-right {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.row-num {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}

.row-sub {
  font-size: 12px;
  color: var(--text-3);
}

.feed {
  display: flex;
  flex-direction: column;
}

@media (max-width: 1280px) {
  .main-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 820px) {
  .two-col {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

<script setup lang="ts">
// 20261220-chenweihua：资产工作台支持演示/后台双数据源：演示开关打开时用本地种子按同口径汇总，关闭后走后端 /asset/dashboard/summary。
// 依赖：AsPage/AsKpi/AsPanel/AsChart、chart-theme、@/service/api/asset-dashboard、./demo/mode、./composables/use-dashboard-demo、vue-router。
// 被依赖：路由 /asset/dashboard。
// 约束：口径见需求规格书 07 册；每个指标标注口径与数据截至时间（R-KPI-002）；卡片与图表点击必须能下钻到明细（R-KPI-003/012）。
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { getAssetDashboardSummary } from '@/service/api/asset-dashboard';
import type { AssetDashboardSummary } from '@/types/api/asset-dashboard';
import AsChart from './components/AsChart.vue';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import { useDashboardCharts } from './composables/use-dashboard-charts';
import { buildDemoDashboardSummary } from './composables/use-dashboard-demo';
import { demoMode } from './demo/mode';

defineOptions({ name: 'AssetDashboard' });

const router = useRouter();

const loading = ref(false);
const errorMessage = ref('');
const data = ref<AssetDashboardSummary | null>(null);
const { depOption, depExtra, statusOption, categoryOption } = useDashboardCharts(data);

interface ChartClickParam {
  data?: { status?: string; categoryId?: string };
}

async function load(): Promise<void> {
  errorMessage.value = '';
  if (demoMode.value) {
    // 演示态：直接用本地静态种子按后端同口径汇总，不请求接口、不显示加载遮罩
    data.value = buildDemoDashboardSummary();
    return;
  }
  loading.value = true;
  try {
    data.value = await getAssetDashboardSummary();
  } catch (e) {
    errorMessage.value = e instanceof Error ? e.message : '工作台指标加载失败';
  } finally {
    loading.value = false;
  }
}

onMounted(load);
watch(demoMode, () => {
  load();
});

const kpi = computed(() => data.value?.kpi ?? null);
const asOfText = computed(() => (data.value?.asOf ?? '').replace('T', ' ').slice(0, 16));
const isEmpty = computed(() => data.value !== null && data.value.kpi.assetTotal === 0);

// 后端金额/比率字段为 BigDecimal，序列化可能是字符串；统一转数值再格式化，避免 toFixed 作用在字符串上
function fmtMoney(value: number | string | null): string {
  if (value === null || value === '') return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return `¥${n.toLocaleString('zh-CN', { maximumFractionDigits: 2 })}`;
}

function fmtWan(value: number | string | null): string {
  if (value === null || value === '') return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return (n / 10000).toFixed(2);
}

function fmtPct(value: number | string | null): string {
  if (value === null || value === '') return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return `${n.toFixed(2)}%`;
}

const kpis = computed(() => {
  const k = kpi.value;
  if (!k) return [];
  return [
    {
      label: '资产总数',
      value: k.assetTotal,
      unit: '件',
      sub: `固定资产 ${k.fixedAssetCount} 件 · 终态 ${k.finalCount} 件`,
      icon: 'mdi:cube-outline',
      tone: 'primary' as const,
      hint: '口径：有效资产卡片数（del_flag=0），含终态；终态 = 已报废/已处置/盘亏。',
      to: '/asset/ledger'
    },
    {
      label: '资产原值',
      value: fmtWan(k.originalValue),
      unit: k.originalValue === null ? '' : '万元',
      sub: `净值 ${fmtWan(k.netValue)} 万元 · 净值率 ${fmtPct(k.netValueRate)}`,
      icon: 'mdi:cash-multiple',
      tone: 'default' as const,
      hint: '口径：仅固定资产的原值合计；净值率 = 净值 / 原值。无金额权限时不出数。',
      to: '/asset/finance'
    },
    {
      label: '闲置率',
      value: fmtPct(k.idleRate),
      unit: '',
      sub: `闲置 ${k.idleCount} 件 · 长期闲置 ${k.longIdleCount} 件`,
      icon: 'mdi:package-variant-closed',
      tone: 'warning' as const,
      hint: '口径：闲置资产数 / 非终态资产数；长期闲置 = 闲置且闲置天数 > 90 天。',
      to: '/asset/ledger?useStatus=IDLE'
    },
    {
      label: '在途单据',
      value: data.value?.billInflightCount ?? 0,
      unit: '件',
      sub: `盘点进行中 ${data.value?.inventory.doingTasks ?? 0} · 待开始 ${data.value?.inventory.pendingTasks ?? 0}`,
      icon: 'mdi:file-clock-outline',
      tone: 'info' as const,
      hint: '口径：审批中或已通过且未生效的单据（02 册 R-BL-010）。',
      to: '/asset/bill'
    }
  ];
});

function onStatusClick(params: unknown): void {
  const status = (params as ChartClickParam).data?.status;
  if (status) router.push({ path: '/asset/ledger', query: { status } });
}

function onCategoryClick(params: unknown): void {
  const categoryId = (params as ChartClickParam).data?.categoryId;
  if (categoryId) router.push({ path: '/asset/ledger', query: { categoryId } });
}

function go(path: string): void {
  router.push(path);
}
</script>

<template>
  <AsPage title="资产工作台" :desc="`数据截至 ${asOfText || '—'}；指标口径见各卡片问号与需求规格书 07 册。`">
    <template #actions>
      <NButton size="small" @click="go('/asset/inventory')">盘点任务</NButton>
      <NButton size="small" type="primary" @click="go('/asset/ledger')">资产台账</NButton>
    </template>

    <NAlert v-if="errorMessage" type="error" :bordered="false" title="工作台指标加载失败">
      <div class="error-row">
        <span>{{ errorMessage }}</span>
        <NButton size="small" @click="load">重试</NButton>
      </div>
    </NAlert>

    <NSpin :show="loading">
      <NAlert v-if="isEmpty" type="info" :bordered="false">
        当前租户还没有资产卡片，指标全为 0；资产入库建卡后这里会自动出数。
      </NAlert>

      <div v-if="data" class="kpi-grid">
        <AsKpi
          v-for="k in kpis"
          :key="k.label"
          :label="k.label"
          :value="k.value"
          :unit="k.unit"
          :sub="k.sub"
          :icon="k.icon"
          :tone="k.tone"
          :hint="k.hint"
          clickable
          @click="go(k.to)"
        />
      </div>

      <div v-if="data" class="main-grid">
        <div class="left-col">
          <AsPanel title="折旧趋势" :extra="depExtra">
            <AsChart :option="depOption" :height="220" />
            <NEmpty v-if="!data.depreciationTrend.length" description="暂无折旧记录" size="small" />
          </AsPanel>

          <div class="two-col">
            <AsPanel title="资产状态分布" extra="按件数计 · 点击扇区下钻台账">
              <AsChart :option="statusOption" :height="240" @chart-click="onStatusClick" />
              <NEmpty v-if="!data.statusDistribution.length" description="暂无资产" size="small" />
            </AsPanel>
            <AsPanel title="分类原值分布" extra="按原值计 · 单位万元 · 点击条形下钻台账">
              <AsChart :option="categoryOption" :height="240" @chart-click="onCategoryClick" />
              <NEmpty v-if="!data.categoryValues.length" description="暂无资产" size="small" />
            </AsPanel>
          </div>

          <AsPanel title="维修成本 TOP" extra="按累计维修费用排序 · 维修费/原值 ≥ 50% 建议评估报废">
            <div class="repair-list">
              <button
                v-for="r in data.repairTop"
                :key="r.assetNo"
                type="button"
                class="row"
                @click="go(`/asset/ledger?assetNo=${r.assetNo}`)"
              >
                <span class="row-main">
                  <strong>{{ r.assetName }}</strong>
                  <span>{{ r.assetNo }} · 维修 {{ r.repairCount }} 次 · 停机 {{ r.downtimeHours }} 小时</span>
                </span>
                <span class="row-right">
                  <span class="row-num">{{ fmtMoney(r.repairCost) }}</span>
                  <span class="row-sub">
                    {{
                      r.repairCost === null || !r.originalValue ? '—' : fmtPct((r.repairCost / r.originalValue) * 100)
                    }}
                  </span>
                </span>
              </button>
              <NEmpty v-if="!data.repairTop.length" description="暂无维修记录" size="small" />
            </div>
          </AsPanel>
        </div>

        <div class="right-col">
          <AsPanel title="今日关注" extra="点击进入处理">
            <div class="group">
              <div class="group-title">在途单据（{{ data.billInflightCount }}）</div>
              <button
                v-for="b in data.billTodos"
                :key="b.billNo"
                type="button"
                class="row"
                @click="go(`/asset/bill?billNo=${b.billNo}`)"
              >
                <span class="row-main">
                  <strong>{{ b.title }}</strong>
                  <span>{{ b.billNo }} · {{ b.applicantName }} · {{ b.applyTime.replace('T', ' ').slice(0, 16) }}</span>
                </span>
                <NTag size="small" :bordered="false" :type="b.approveStatus === 'APPROVING' ? 'info' : 'warning'">
                  {{ b.approveStatus === 'APPROVING' ? '待审批' : '待生效' }}
                </NTag>
              </button>
              <div v-if="!data.billTodos.length" class="group-empty">在途单据已清空</div>
            </div>

            <div class="group">
              <div class="group-title">备件可用量低于安全库存（{{ data.spareShortageCount }}）</div>
              <button
                v-for="p in data.spareShortages"
                :key="p.partCode"
                type="button"
                class="row"
                @click="go('/asset/spare')"
              >
                <span class="row-main">
                  <strong>{{ p.partName }}</strong>
                  <span>{{ p.partCode }} · 可用 {{ p.onHand - p.reserved }} / 安全 {{ p.safetyStock }}</span>
                </span>
                <NTag size="small" :bordered="false" :type="p.onHand - p.reserved <= 0 ? 'error' : 'warning'">
                  {{ p.onHand - p.reserved <= 0 ? '缺货' : '偏低' }}
                </NTag>
              </button>
              <div v-if="!data.spareShortages.length" class="group-empty">备件库存充足</div>
            </div>

            <div class="group">
              <div class="group-title">盘点（差异合计 {{ data.inventory.diffTotal }}）</div>
              <button type="button" class="row" @click="go('/asset/inventory')">
                <span class="row-main">
                  <strong>盘点任务</strong>
                  <span>进行中 {{ data.inventory.doingTasks }} · 待开始 {{ data.inventory.pendingTasks }}</span>
                </span>
              </button>
            </div>
          </AsPanel>

          <AsPanel title="最近动态" extra="资产事件流水 · 最新 6 条">
            <div class="feed">
              <button
                v-for="e in data.recentEvents"
                :key="`${e.assetNo}-${e.eventTime}`"
                type="button"
                class="row"
                @click="go(`/asset/ledger?assetNo=${e.assetNo}`)"
              >
                <span class="row-main">
                  <strong>{{ e.eventType }}</strong>
                  <span>
                    {{ e.eventTime.replace('T', ' ').slice(0, 16) }} · {{ e.operatorName ?? '—' }} · {{ e.assetNo }}
                  </span>
                </span>
              </button>
              <NEmpty v-if="!data.recentEvents.length" description="暂无事件流水" size="small" />
            </div>
          </AsPanel>
        </div>
      </div>
    </NSpin>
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
  margin-top: 16px;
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

.error-row {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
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

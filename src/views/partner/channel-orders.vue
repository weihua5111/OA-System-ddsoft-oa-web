<script setup lang="ts">
// 20261114-chenweihua：渠道订单与终端动销页（门店铺货 + sell-out 流转 + POS 趋势 + 渠道结构 + 健康巡检）。
// 依赖：demo/channel（数据与派生口径）、Pv* 壳组件。被依赖：路由 /partner/channel-orders。
// 约束：铺货率/动销率/同比环比/异常判定一律取数据层函数；写操作只走数据层动作函数。
import { computed, ref } from 'vue';
import { NButton } from 'naive-ui';
import {
  RETURN_WARN_RATIO,
  SILENT_DAYS,
  cdb,
  channelMetrics,
  currentMonth,
  isPendingOverdue,
  lowCoverageStores,
  monthTotal,
  partnerName,
  selloutIssuesOf,
  silentStores
} from './demo/channel';
import type { PvStatItem } from './demo/theme';
import PvChannelStructure from './components/PvChannelStructure.vue';
import PvChannelTrend from './components/PvChannelTrend.vue';
import PvPage from './components/PvPage.vue';
import PvSelloutPanel from './components/PvSelloutPanel.vue';
import PvStatCard from './components/PvStatCard.vue';
import PvStorePanel from './components/PvStorePanel.vue';

defineOptions({ name: 'PvChannelOrders' });

const trendRef = ref<InstanceType<typeof PvChannelTrend> | null>(null);
const storeRef = ref<InstanceType<typeof PvStorePanel> | null>(null);
const selloutRef = ref<InstanceType<typeof PvSelloutPanel> | null>(null);

const metrics = computed(() => channelMetrics());

function fmtRatio(v: number | null) {
  if (v === null) return '—';
  return `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)}%`;
}

// 20261114-chenweihua：元组表 + map 收敛指标卡，避免逐张展开对象撑过 500 行
const statCards = computed<PvStatItem[]>(() => {
  const m = metrics.value;
  const rows: [string, string, string | number, string, PvStatItem['tone']][] = [
    ['sellout', '本月动销（万）', m.monthSellOut, 'mdi:chart-line', 'primary'],
    ['mom', '环比（同口径）', fmtRatio(m.mom), 'mdi:trending-up', 'success'],
    ['coverage', '平均铺货率', `${(m.avgCoverage * 100).toFixed(1)}%`, 'mdi:storefront-outline', 'info'],
    ['silent', '静默门店', m.silentCount, 'mdi:store-off-outline', 'warning'],
    ['violation', '越铺货订单', m.violationOrders, 'mdi:shield-alert-outline', 'danger'],
    ['overdue', '待发货超时', m.pendingOverdue, 'mdi:truck-alert', 'warning']
  ];
  return rows.map(([key, label, value, icon, tone]) => ({ key, label, value, icon, tone }));
});

function scrollTo(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function pickCard(key?: string | null): void {
  if (key === 'sellout' || key === 'mom') {
    trendRef.value?.resetToAll();
    scrollTo('channel-trend');
  } else if (key === 'coverage') {
    scrollTo('channel-stores');
  } else if (key === 'silent') {
    const first = silentStores()[0];
    if (first) storeRef.value?.locate(first.id);
    scrollTo('channel-stores');
  } else if (key === 'violation') {
    selloutRef.value?.showAbnormal();
    scrollTo('channel-sellout');
  } else if (key === 'overdue') {
    selloutRef.value?.showOverdue();
    scrollTo('channel-sellout');
  }
}

// ---------------------------------------------------------------- 健康巡检（阈值全部来自数据层）
interface HealthIssue {
  key: string;
  text: string;
  run: () => void;
}
const healthIssues = computed<HealthIssue[]>(() => {
  const list: HealthIssue[] = [];
  const silent = silentStores();
  if (silent.length) {
    const names = silent
      .slice(0, 3)
      .map(s => s.name)
      .join('、');
    list.push({
      key: 'silent',
      text: `静默门店 ${silent.length} 家（${names}${silent.length > 3 ? ' 等' : ''}）超 ${SILENT_DAYS} 天无动销，建议走访或调整铺货`,
      run: () => {
        storeRef.value?.locate(silent[0].id);
        scrollTo('channel-stores');
      }
    });
  }
  const low = lowCoverageStores();
  if (low.length) {
    list.push({
      key: 'low',
      text: `铺货不足门店 ${low.length} 家（${low
        .slice(0, 3)
        .map(s => s.name)
        .join('、')}），铺货率低于预警线，优先扩铺`,
      run: () => {
        storeRef.value?.locate(low[0].id);
        scrollTo('channel-stores');
      }
    });
  }
  const abnormal = cdb.orders.filter(o => selloutIssuesOf(o).length > 0);
  if (abnormal.length) {
    list.push({
      key: 'abnormal',
      text: `越铺货订单 ${abnormal.length} 笔（闭店后下单 / 未铺产品线），历史留痕供整改，新单已在入口拦截`,
      run: () => {
        selloutRef.value?.showAbnormal();
        scrollTo('channel-sellout');
      }
    });
  }
  const overdue = cdb.orders.filter(isPendingOverdue);
  if (overdue.length) {
    list.push({
      key: 'overdue',
      text: `待发货超时 ${overdue.length} 笔（${overdue.map(o => o.orderNo).join('、')}），影响终端供货体验`,
      run: () => {
        selloutRef.value?.showOverdue();
        scrollTo('channel-sellout');
      }
    });
  }
  const cur = currentMonth();
  const ids = [...new Set(cdb.pos.filter(p => p.month === cur).map(p => p.partnerId))];
  for (const id of ids) {
    const t = monthTotal(cur, id);
    if (t.sellIn > 0 && t.sellOut > t.sellIn) {
      list.push({
        key: `through-${id}`,
        text: `${partnerName(id)} 本月动销 ${t.sellOut} 万 > 进货 ${t.sellIn} 万，疑似消化库存或 POS 数据异常，建议核对`,
        run: () => {
          trendRef.value?.focusPartner(id);
          scrollTo('channel-trend');
        }
      });
    }
  }
  for (const p of cdb.pos) {
    if (p.sellOut > 0 && p.returns / p.sellOut > RETURN_WARN_RATIO) {
      list.push({
        key: `ret-${p.id}`,
        text: `${partnerName(p.partnerId)} ${p.month} 退货率 ${((p.returns / p.sellOut) * 100).toFixed(1)}% 超预警线，建议质量追溯`,
        run: () => {
          trendRef.value?.focusPartner(p.partnerId);
          scrollTo('channel-trend');
        }
      });
    }
  }
  return list;
});
</script>

<template>
  <PvPage
    title="渠道订单与终端动销"
    desc="终端门店铺货率 + sell-out 订单流转 + POS 动销趋势与渠道结构；下单必须落在已铺产品线内，同比环比按同口径伙伴比较。"
  >
    <template #actions>
      <NButton type="primary" @click="selloutRef?.openCreate()">＋ 新建终端订单</NButton>
    </template>

    <NGrid cols="1 s:2 m:3 l:6" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          @click="pickCard(c.key)"
        />
      </NGi>
    </NGrid>

    <NAlert type="info" title="为什么盯铺货率、动销率与同口径增长">
      铺货率决定「终端有没有货可卖」，动销率（sell-out / sell-in）决定「货有没有真正卖出去」——只压进货不看动销，
      渠道库存会越积越多。同比/环比只比较「两期都有数据的伙伴」，新增伙伴或缺数月份不混入，避免把口径变化误读成增长。
      闭店、未铺产品线的订单在入口拦截；历史异常保留留痕，作为整改与追溯依据。
    </NAlert>

    <NAlert v-if="healthIssues.length" type="warning" :title="`渠道健康巡检 · ${healthIssues.length} 项需关注`">
      <div v-for="x in healthIssues" :key="x.key" class="issue-row">
        <span>{{ x.text }}</span>
        <NButton size="tiny" quaternary type="primary" @click="x.run()">定位</NButton>
      </div>
    </NAlert>
    <NAlert v-else type="success" title="渠道健康巡检">
      当前无静默门店、铺货不足、越铺货订单与超时待发货，动销与退货口径均在预警线内。
    </NAlert>

    <PvChannelTrend id="channel-trend" ref="trendRef" />
    <PvChannelStructure />
    <PvStorePanel id="channel-stores" ref="storeRef" />
    <PvSelloutPanel id="channel-sellout" ref="selloutRef" />
  </PvPage>
</template>

<style scoped>
.issue-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 0;
  font-size: 13px;
  line-height: 1.6;
}
</style>

<script setup lang="ts">
// 20261114-chenweihua：伙伴健康度（四象限看板 + 参与度明细 + 运营介入清单）。
// 依赖：demo/governance（buildHealthRows / healthCounts / ACTIVE_SPLIT）、components/Pv* 壳组件。
// 被依赖：伙伴治理域菜单「伙伴健康度」。
// 约束：健康度口径全部下沉到数据层（buildHealthRows / healthCounts），页面与侧边栏徽标共用同一份结果，
//       页面不再自带 gradeScore / 合规 / 风险扣分逻辑，避免同屏出现两套互斥事实。
import { computed, ref } from 'vue';
import type { EngagementMetric, HealthRow } from './demo/governance';
import { ACTIVE_SPLIT, buildHealthRows, engagementLevelLabel, healthCounts } from './demo/governance';
import PvEngagementTable from './components/PvEngagementTable.vue';
import PvHealthMatrix from './components/PvHealthMatrix.vue';
import PvPage from './components/PvPage.vue';
import PvHelpTip from './components/PvHelpTip.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';

// 文件名由实现约定固定为 health.vue，组件名显式声明以满足多词命名约束
defineOptions({ name: 'PartnerHealthPage' });

const keyword = ref('');
const levelFilter = ref<string | null>(null);

/** 健康度明细：绩效 / 合规 / 风险扣分与四象限归属都由数据层算好，页面只读 */
const rows = computed<HealthRow[]>(() => buildHealthRows());

const filtered = computed(() =>
  rows.value.filter(
    r =>
      (!levelFilter.value || r.quadrant === levelFilter.value) &&
      (!keyword.value || `${r.partnerName}${r.perfGrade}`.includes(keyword.value))
  )
);

/** 顶部指标卡：key 即健康等级筛选值；计数取数据层 healthCounts，与侧边栏徽标同源 */
const statCards = computed(() => {
  const counts = healthCounts();
  return [
    { key: 'excellent', label: '优秀', value: counts.excellent, icon: 'mdi:star-circle-outline', tone: 'success' },
    { key: 'good', label: '良好', value: counts.good, icon: 'mdi:thumb-up-outline', tone: 'primary' },
    { key: 'watch', label: '关注', value: counts.watch, icon: 'mdi:eye-outline', tone: 'warning' },
    { key: 'risk', label: '风险', value: counts.risk, icon: 'mdi:alert-octagon-outline', tone: 'danger' }
  ] as {
    key: string;
    label: string;
    value: number;
    icon: string;
    tone: 'success' | 'primary' | 'warning' | 'danger';
  }[];
});

const levelOptions = (Object.keys(engagementLevelLabel) as EngagementMetric['level'][]).map(k => ({
  label: engagementLevelLabel[k],
  value: k
}));

/** 运营介入清单：连续低活跃（数据层参与度等级 watch / risk）按参与度总分升序 */
const intervention = computed(() =>
  rows.value
    .filter(r => r.level === 'watch' || r.level === 'risk')
    .slice()
    .sort((a, b) => a.activeScore - b.activeScore)
);

function suggestionOf(r: HealthRow): string {
  if (r.quadrant === 'risk') return '安排 concierge 触达 + 复盘未完成 QBR 改进项';
  if (r.quadrant === 'watch') return '复盘未完成 QBR 改进项 + 补充赋能资料';
  return '补充赋能资料（培训 / 素材），把参与度拉回 good 线以上';
}

// 20261226-chenweihua：活跃轴口径由页头操作区整块提示并入页头疑问号（PvPage desc），不再占用版面
const pageDesc =
  '活跃度 × 绩效 × 合规 × 风险 四维健康视图：参与度比营收更早预示伙伴流失，先看参与度，再看绩效结果。' +
  ' 参与度比营收更早预示伙伴流失：登录天数、资料完整度、培训完成率与响应时长的下滑，通常早于订单额下滑出现；连续低活跃的伙伴要靠运营介入（触达 / 赋能 / QBR 复盘）拉回，而不是等到营收掉了再追。' +
  ` 活跃轴口径：参与度总分 ≥ ${ACTIVE_SPLIT} 视为活跃（阈值取自数据层，与参与度等级同源）。`;
</script>

<template>
  <!-- 20261226-chenweihua：原「参与度比营收更早预示伙伴流失」NAlert 说明与活跃轴口径并入页头 desc 疑问号，不再用整块提示占用版面 -->
  <PvPage title="伙伴健康度" :desc="pageDesc">
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索伙伴"
        :filters="[{ key: 'level', label: '健康等级', options: levelOptions }]"
        :values="{ level: levelFilter }"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="(k: string, v: string | null) => k === 'level' && (levelFilter = v)"
      />
    </template>
    <NGrid cols="1 s:2 m:4 l:4" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="levelFilter === c.key"
          @click="levelFilter = levelFilter === c.key ? null : c.key"
        />
      </NGi>
    </NGrid>

    <NCard title="健康度四象限" size="small" :bordered="false">
      <PvHealthMatrix
        :rows="rows"
        @pick="(id: string) => (keyword = rows.find(r => r.partnerId === id)?.partnerName ?? '')"
      />
    </NCard>

    <PvEngagementTable :rows="filtered" />

    <NCard size="small" :bordered="false">
      <!-- 20261226-chenweihua：介入清单排序口径由卡片右上整块文字收成标题旁问号悬停提示，不再占版面 -->
      <template #header>
        <div class="hl-head">
          <span>运营介入清单（连续低活跃）</span>
          <PvHelpTip>按参与度总分升序 · 数据层参与度等级为关注/风险</PvHelpTip>
        </div>
      </template>
      <ul class="hl-list">
        <li v-for="r in intervention" :key="r.id" class="hl-item">
          <span class="hl-name">{{ r.partnerName }}</span>
          <span class="hl-score">{{ r.activeScore }} 分</span>
          <span class="hl-level" :class="`lv-${r.level}`">{{ engagementLevelLabel[r.level] }}</span>
          <span class="hl-quad" :class="`lv-${r.quadrant}`">{{ engagementLevelLabel[r.quadrant] }}</span>
          <span class="hl-action">{{ suggestionOf(r) }}</span>
          <span class="hl-issue">{{ r.issues.join('；') || '无异常项' }}</span>
        </li>
      </ul>
    </NCard>
  </PvPage>
</template>

<style scoped>
/* 20261226-chenweihua：卡片标题行——标题 + 问号口径说明同行 */
.hl-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.hl-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 0;
  margin: 0;
  list-style: none;
}
.hl-item {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  padding: 8px 10px;
  background: var(--pv-fill);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text-2);
}
.hl-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.hl-score {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.hl-level,
.hl-quad {
  padding: 1px 7px;
  border: 1px solid var(--pv-border);
  border-radius: 4px;
}
.hl-level.lv-watch,
.hl-quad.lv-watch {
  color: var(--pv-warning);
  border-color: color-mix(in srgb, var(--pv-warning) 45%, transparent);
}
.hl-level.lv-risk,
.hl-quad.lv-risk {
  color: var(--pv-error);
  border-color: color-mix(in srgb, var(--pv-error) 45%, transparent);
}
.hl-level.lv-good,
.hl-quad.lv-good {
  color: var(--pv-primary);
  border-color: color-mix(in srgb, var(--pv-primary) 45%, transparent);
}
.hl-level.lv-excellent,
.hl-quad.lv-excellent {
  color: var(--pv-success);
  border-color: color-mix(in srgb, var(--pv-success) 45%, transparent);
}
.hl-action {
  color: var(--pv-text-2);
}
.hl-issue {
  margin-left: auto;
  color: var(--pv-faint);
}
</style>

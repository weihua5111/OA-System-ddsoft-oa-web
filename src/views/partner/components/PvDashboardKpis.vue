<script setup lang="ts">
// 20261115-chenweihua：工作台 KPI 卡片区（从 dashboard.vue 抽出）。
// 为什么要抽：dashboard.vue 一度 543 行，超出「新增 .vue ≤500 行」硬规则；
// KPI 区自成一块展示单元（指标 + 图标 + 跳转），单独成组件后首页只留编排。
// 20261116-chenweihua：副文案改为真实可核对的指标（合格数、草稿数、临期/过期拆分、均额），
// 不再放「环比 +12%」这类没有数据来源的假增幅；配色改用主题语义色，深浅色都不跑偏。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { db, stats } from '../demo/store';

defineOptions({ name: 'PvDashboardKpis' });

const router = useRouter();
const s = stats;

const kpis = computed(() => {
  const qualExpiring = db.qualifications.filter(q => q.status === 'expiring').length;
  const qualExpired = db.qualifications.filter(q => q.status === 'expired').length;
  const draft = db.admissions.filter(a => a.status === 'draft').length;
  const avgAmount = s.value.total > 0 ? Math.round(s.value.amount / s.value.total) : 0;
  return [
    {
      label: '伙伴总数',
      value: s.value.total,
      unit: '家',
      sub: `其中合格 ${s.value.qualified} 家`,
      icon: 'users',
      tone: 'primary',
      to: '/partner/list'
    },
    {
      label: '待审核准入',
      value: s.value.pending,
      unit: '单',
      sub: `另有草稿 ${draft} 份`,
      icon: 'check',
      tone: 'warning',
      to: '/partner/admission'
    },
    {
      label: '资质临期/过期',
      value: s.value.expiring,
      unit: '项',
      sub: `临期 ${qualExpiring} · 过期 ${qualExpired}`,
      icon: 'cert',
      tone: 'danger',
      to: '/partner/qualification'
    },
    {
      label: '年度合作额',
      value: (s.value.amount / 10000).toFixed(2),
      unit: '亿',
      sub: `均 ${avgAmount} 万/家`,
      icon: 'chart',
      tone: 'info',
      to: '/partner/list'
    }
  ];
});

const icons: Record<string, string> = {
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  check: 'M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01l-3-3',
  cert: 'M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14M8.21 13.89 7 23l5-3 5 3-1.21-9.12',
  chart: 'M3 3v18h18M18 17V9M13 17V5M8 17v-3'
};
</script>

<template>
  <section class="kpi-grid">
    <button
      v-for="k in kpis"
      :key="k.label"
      type="button"
      class="kpi"
      :class="`tone-${k.tone}`"
      @click="router.push(k.to)"
    >
      <div class="kpi-icon">
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path :d="icons[k.icon]" />
        </svg>
      </div>
      <div class="kpi-body">
        <div class="kpi-label">{{ k.label }}</div>
        <!-- 20261226-chenweihua：副指标与主数值同行，按基线对齐；窄卡片下副指标单行省略，不挤掉数值 -->
        <div class="kpi-line">
          <div class="kpi-value">
            {{ k.value }}
            <em>{{ k.unit }}</em>
          </div>
          <div class="kpi-sub">{{ k.sub }}</div>
        </div>
      </div>
    </button>
  </section>
</template>

<style scoped>
/* KPI 卡片 */
.kpi-grid {
  display: grid;
  /* auto-fit：卡片宽度不足 220px 时自动换行，不再靠 1280 一条硬断点从 4 列掉到 2 列 */
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi {
  --sc: var(--pv-text);
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 20px;
  text-align: left;
  cursor: pointer;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}
/* 语义色只作用在图标与右下强调，数值仍用正文色，四张大数字不至于花 */
.tone-primary {
  --sc: var(--pv-primary);
}
.tone-warning {
  --sc: var(--pv-warning);
}
.tone-danger {
  --sc: var(--pv-error);
}
.tone-info {
  --sc: var(--pv-info);
}
.kpi:hover {
  border-color: var(--sc);
  box-shadow: 0 2px 10px rgb(var(--base-text-color) / 0.08);
}
.kpi-icon {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 44px;
  height: 44px;
  color: var(--sc);
  background: color-mix(in srgb, var(--sc) 12%, transparent);
  border-radius: 10px;
}
.kpi-body {
  flex: 1;
  min-width: 0;
}
.kpi-label {
  margin-bottom: 4px;
  font-size: 13px;
  color: var(--pv-muted);
}
/* 20261226-chenweihua：数值与副指标同一行，基线对齐；数值不收缩，副指标可压缩并省略 */
.kpi-line {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}
.kpi-value {
  flex: 0 0 auto;
  font-size: 28px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-value em {
  margin-left: 4px;
  font-size: 13px;
  font-style: normal;
  font-weight: 400;
  color: var(--pv-muted);
}
.kpi-sub {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>

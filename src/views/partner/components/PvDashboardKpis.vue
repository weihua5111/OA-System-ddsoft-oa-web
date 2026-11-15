<script setup lang="ts">
// 20261115-chenweihua：工作台 KPI 卡片区（从 dashboard.vue 抽出）。
// 为什么要抽：dashboard.vue 一度 543 行，超出「新增 .vue ≤500 行」硬规则；
// KPI 区自成一块展示单元（指标 + 图标 + 跳转），单独成组件后首页只留编排。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { stats } from '../demo/store';
import { palette } from '../demo/theme';

defineOptions({ name: 'PvDashboardKpis' });

const router = useRouter();
const s = stats;

const kpis = computed(() => [
  {
    label: '伙伴总数',
    value: s.value.total,
    unit: '家',
    sub: `合格 ${s.value.qualified}`,
    icon: 'users',
    color: palette.teal,
    to: '/partner/list'
  },
  {
    label: '待审核准入',
    value: s.value.pending,
    unit: '单',
    sub: '待处理',
    icon: 'check',
    color: palette.amber,
    to: '/partner/admission'
  },
  {
    label: '资质临期/过期',
    value: s.value.expiring,
    unit: '项',
    sub: '需跟进',
    icon: 'cert',
    color: palette.red,
    to: '/partner/qualification'
  },
  {
    label: '年度合作额',
    value: (s.value.amount / 10000).toFixed(2),
    unit: '亿',
    sub: '采购+渠道',
    icon: 'chart',
    color: palette.blue,
    to: '/partner/list'
  }
]);

const icons: Record<string, string> = {
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  check: 'M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01l-3-3',
  cert: 'M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14M8.21 13.89 7 23l5-3 5 3-1.21-9.12',
  chart: 'M3 3v18h18M18 17V9M13 17V5M8 17v-3'
};
</script>

<template>
  <section class="kpi-grid">
    <button v-for="k in kpis" :key="k.label" class="kpi" @click="router.push(k.to)">
      <div class="kpi-icon" :style="{ background: k.color + '14', color: k.color }">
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
        <!--
          20261113-chenweihua：单位与副文案并到数值同一行（原来各占一行，卡片白高一截），
          span 跟在 em 后面自然排布，副文案过长时靠 nowrap 收住，不把卡片撑宽。
        -->
        <div class="kpi-value">
          {{ k.value }}
          <em>{{ k.unit }}</em>
          <span class="kpi-sub">{{ k.sub }}</span>
        </div>
      </div>
    </button>
  </section>
</template>

<style scoped>
/* ===== KPI 卡片 ===== */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}
.kpi {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  text-align: left;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 6px;
  padding: 20px;
  cursor: pointer;
  transition:
    border-color 0.2s,
    background-color 0.2s;
}
.kpi:hover {
  border-color: var(--pv-primary);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}
.kpi-icon {
  width: 44px;
  height: 44px;
  border-radius: 6px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.kpi-body {
  flex: 1;
  min-width: 0;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-muted);
  margin-bottom: 6px;
}
.kpi-value {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.2;
}
.kpi-value em {
  font-size: 13px;
  font-style: normal;
  color: var(--pv-faint);
  margin-left: 4px;
  font-weight: 400;
}
.kpi-sub {
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-faint);
  white-space: nowrap;
  text-overflow: ellipsis;
  margin-left: 6px;
}

/* ===== 响应式 ===== */
@media (max-width: 1280px) {
  .kpi-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (max-width: 820px) {
  .kpi-grid {
    grid-template-columns: 1fr;
  }
}
</style>

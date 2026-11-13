<script setup lang="ts">
// 20261113-chenweihua：伙伴管理工作台（演示首页，决策 D4 临时演示层）。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { db, stats } from './demo/store';
import { gradeLabel, palette, roleLabel } from './demo/theme';
import PvChart from './components/PvChart.vue';
import PvBadge from './components/PvBadge.vue';
import PartnerFrame from './partner-shell.vue';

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

const roleDist = computed(() => {
  const keys = ['supplier', 'dealer', 'service', 'agent', 'isv', 'outsourcer', 'strategic'];
  return keys
    .map(k => ({ label: roleLabel[k], value: db.partners.filter(p => p.roles.some(r => r.type === k)).length }))
    .filter(d => d.value > 0);
});
const gradeDist = computed(() => {
  const keys = ['A', 'B', 'C', 'D', 'E'];
  const colors = ['#C8912A', palette.teal, palette.blue, palette.amber, palette.red];
  return keys.map((k, i) => ({
    label: gradeLabel[k],
    value: db.partners.flatMap(p => p.roles).filter(r => r.grade === k).length,
    color: colors[i]
  }));
});
const funnel = computed(() => {
  const a = db.admissions;
  return [
    { label: '申请提交', value: a.length },
    { label: '资质初审', value: a.filter(x => x.status !== 'draft').length },
    { label: '审核通过', value: a.filter(x => x.status === 'approved').length },
    { label: '正式建档', value: db.partners.filter(p => p.status === 'qualified').length }
  ];
});
const trend = computed(() =>
  [6, 9, 7, 12, 10, 15, 13, 18, 16, 21, 19, s.value.total].map((v, i) => ({ label: `${i + 1}月`, value: v }))
);

const expiringQuals = computed(() =>
  db.qualifications
    .filter(q => q.status === 'expiring' || q.status === 'expired')
    .sort((a, b) => a.expireDate.localeCompare(b.expireDate))
    .slice(0, 6)
);
const pendingAdmissions = computed(() => db.admissions.filter(a => a.status === 'submitted').slice(0, 5));
const recentLogs = computed(() => db.changelog.slice(0, 8));
const highRisk = computed(() =>
  [...db.partners]
    .filter(p => p.riskScore >= 60)
    .sort((a, b) => b.riskScore - a.riskScore)
    .slice(0, 5)
);
function partnerName(id: string): string {
  return db.partners.find(p => p.id === id)?.shortName ?? '—';
}

const icons: Record<string, string> = {
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  check: 'M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01l-3-3',
  cert: 'M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14M8.21 13.89 7 23l5-3 5 3-1.21-9.12',
  chart: 'M3 3v18h18M18 17V9M13 17V5M8 17v-3'
};
</script>

<template>
  <PartnerFrame>
    <div class="dash">
      <div class="page-head">
        <div class="page-head-text">
          <h2>工作台</h2>
          <span class="page-date">
            今天是
            {{
              new Date().toLocaleDateString('zh-CN', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                weekday: 'long'
              })
            }}
          </span>
        </div>
        <div class="page-actions">
          <button class="btn" @click="router.push('/partner/admission')">准入审核 ({{ s.pending }})</button>
          <button class="btn btn-primary" @click="router.push('/partner/list')">伙伴档案</button>
        </div>
      </div>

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

      <section class="chart-grid">
        <div class="panel panel-wide">
          <div class="panel-head">
            <h3>伙伴增长趋势</h3>
            <span class="panel-extra">累计建档 {{ s.total }} 家</span>
          </div>
          <PvChart type="line" :data="trend" :height="220" />
        </div>
        <div class="panel">
          <div class="panel-head"><h3>角色结构</h3></div>
          <PvChart type="donut" :data="roleDist" :height="220" unit="家" />
        </div>
      </section>

      <section class="chart-grid-2">
        <div class="panel">
          <div class="panel-head"><h3>分级分布</h3></div>
          <PvChart type="bars" :data="gradeDist" :height="180" unit="" />
        </div>
        <div class="panel">
          <div class="panel-head"><h3>准入漏斗</h3></div>
          <PvChart type="funnel" :data="funnel" :height="180" />
        </div>
      </section>

      <section class="list-grid">
        <div class="panel">
          <div class="panel-head">
            <h3>资质到期预警</h3>
            <button class="link" @click="router.push('/partner/qualification')">全部 →</button>
          </div>
          <div v-if="expiringQuals.length" class="mini-list">
            <div v-for="q in expiringQuals" :key="q.id" class="mini-row">
              <div class="mini-main">
                <strong>{{ q.qualName }}</strong>
                <span>{{ partnerName(q.partnerId) }} · {{ q.expireDate }}</span>
              </div>
              <PvBadge kind="qual" :value="q.status" />
            </div>
          </div>
          <div v-else class="empty-mini">暂无临期证照</div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <h3>待办准入</h3>
            <button class="link" @click="router.push('/partner/admission')">审核 →</button>
          </div>
          <div v-if="pendingAdmissions.length" class="mini-list">
            <div v-for="a in pendingAdmissions" :key="a.id" class="mini-row">
              <div class="mini-main">
                <strong>{{ a.partnerName }}</strong>
                <span>{{ roleLabel[a.roleType] }} · {{ a.submitDate }} · 评分 {{ a.score ?? '—' }}</span>
              </div>
              <PvBadge kind="admission" :value="a.status" />
            </div>
          </div>
          <div v-else class="empty-mini">准入队列已清空</div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <h3>高风险伙伴</h3>
            <button class="link" @click="router.push('/partner/blacklist')">风险台 →</button>
          </div>
          <div class="mini-list">
            <div v-for="p in highRisk" :key="p.id" class="mini-row" @click="router.push(`/partner/detail/${p.id}`)">
              <div class="mini-main">
                <strong>{{ p.shortName }}</strong>
                <span>{{ p.industry }} · {{ p.city }}</span>
              </div>
              <div class="risk-meter">
                <span
                  :style="{ width: `${p.riskScore}%`, background: p.riskScore >= 80 ? palette.red : palette.amber }"
                />
                <em>{{ p.riskScore }}</em>
              </div>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><h3>最近动态</h3></div>
          <div class="timeline">
            <div v-for="l in recentLogs" :key="l.id" class="tl-row">
              <span class="tl-dot" />
              <div class="tl-body">
                <strong>{{ partnerName(l.partnerId) }}</strong>
                {{ l.changeType }} · {{ l.fieldName }}
                <span class="tl-meta">{{ l.operator }} · {{ l.createTime }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </PartnerFrame>
</template>

<style scoped>
.dash {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* ===== 页面头部 ===== */
.page-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
/*
  20261113-chenweihua：标题与日期并到一行（h2 默认块级会把日期挤到次行），
  与各子页 PvPage 的单行页头一致，省出一行首屏高度。
*/
.page-head-text {
  display: flex;
  gap: 10px;
  align-items: baseline;
  min-width: 0;
}
.page-head-text h2 {
  flex: 0 0 auto;
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.4;
}
.page-date {
  overflow: hidden;
  font-size: 13px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.page-actions {
  display: flex;
  gap: 8px;
}

.btn {
  background: var(--pv-surface);
  color: var(--pv-text);
  border: 1px solid var(--pv-border);
  padding: 6px 16px;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  transition:
    border-color 0.2s,
    background-color 0.2s;
}
.btn:hover {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
}
.btn-primary {
  background: var(--pv-primary);
  color: #fff;
  border-color: var(--pv-primary);
}
.btn-primary:hover {
  opacity: 0.9;
  color: #fff;
}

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

/* ===== 图表区 ===== */
.chart-grid {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 16px;
}
.chart-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.list-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}
.panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 6px;
  padding: 20px;
  transition: box-shadow 0.2s;
}
.panel:hover {
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-head h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-extra {
  font-size: 12px;
  color: var(--pv-muted);
}
.link {
  background: none;
  border: 0;
  color: var(--pv-primary);
  font-size: 13px;
  cursor: pointer;
  padding: 0;
}
.link:hover {
  opacity: 0.8;
}

/* ===== 列表 ===== */
.mini-list {
  display: flex;
  flex-direction: column;
}
.mini-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 4px;
  cursor: pointer;
  border-bottom: 1px solid var(--pv-border-soft);
  transition: background 0.15s;
}
.mini-row:last-child {
  border-bottom: 0;
}
.mini-row:hover {
  background: var(--pv-fill);
}
.mini-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.mini-main strong {
  font-size: 13px;
  color: var(--pv-text);
  font-weight: 500;
}
.mini-main span {
  font-size: 12px;
  color: var(--pv-faint);
}
.empty-mini {
  padding: 40px;
  text-align: center;
  color: var(--pv-faint);
  font-size: 13px;
}

/* ===== 风险条 ===== */
.risk-meter {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100px;
  position: relative;
}
.risk-meter span {
  height: 4px;
  border-radius: 2px;
  display: block;
  position: absolute;
  left: 0;
}
.risk-meter em {
  font-style: normal;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-error);
  margin-left: auto;
}

/* ===== 时间线 ===== */
.timeline {
  display: flex;
  flex-direction: column;
}
.tl-row {
  display: flex;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.tl-row:last-child {
  border-bottom: 0;
}
.tl-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--pv-primary);
  margin-top: 7px;
  flex: 0 0 auto;
}
.tl-body {
  font-size: 13px;
  color: var(--pv-text-2);
  line-height: 1.5;
}
.tl-body strong {
  color: var(--pv-text);
  font-weight: 500;
}
.tl-meta {
  display: block;
  font-size: 12px;
  color: var(--pv-faint);
  margin-top: 2px;
}

/* ===== 响应式 ===== */
@media (max-width: 1280px) {
  .kpi-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .chart-grid,
  .chart-grid-2 {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 820px) {
  .kpi-grid {
    grid-template-columns: 1fr;
  }
  .list-grid {
    grid-template-columns: 1fr;
  }
}
</style>

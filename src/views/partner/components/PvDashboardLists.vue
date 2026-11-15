<script setup lang="ts">
// 20261115-chenweihua：工作台列表区（资质到期预警 / 待办准入 / 高风险伙伴 / 最近动态，从 dashboard.vue 抽出）。
// 为什么要抽：dashboard.vue 一度 543 行，超出「新增 .vue ≤500 行」硬规则；
// 四块列表共用一套 .panel/.mini-* 样式，合成一个组件后首页只留编排与图表区。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { db } from '../demo/store';
import { palette, roleLabel } from '../demo/theme';
import PvBadge from './PvBadge.vue';

defineOptions({ name: 'PvDashboardLists' });

const router = useRouter();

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
</script>

<template>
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
            <span :style="{ width: `${p.riskScore}%`, background: p.riskScore >= 80 ? palette.red : palette.amber }" />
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
</template>

<style scoped>
/* ===== 列表 ===== */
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
@media (max-width: 820px) {
  .list-grid {
    grid-template-columns: 1fr;
  }
}
</style>

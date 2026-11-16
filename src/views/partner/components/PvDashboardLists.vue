<script setup lang="ts">
// 20261115-chenweihua：工作台列表区（从 dashboard.vue 抽出）。
// 20261116-chenweihua：改为右侧行动栏「今日关注 + 最近动态」：待办准入/资质预警/高风险各取前 3 条，
// 全部行都可点击并落到对应页面；补齐空态、修掉悬空的风险条，并复用外壳里的 .pv-panel 外观。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { db } from '../demo/store';
import { roleLabel } from '../demo/theme';
import PvBadge from './PvBadge.vue';

defineOptions({ name: 'PvDashboardLists' });

const router = useRouter();
function go(path: string): void {
  router.push(path);
}

const pendingTotal = computed(() => db.admissions.filter(a => a.status === 'submitted').length);
const pendingAdmissions = computed(() => db.admissions.filter(a => a.status === 'submitted').slice(0, 3));

const expiringTotal = computed(
  () => db.qualifications.filter(q => q.status === 'expiring' || q.status === 'expired').length
);
const expiringQuals = computed(() =>
  db.qualifications
    .filter(q => q.status === 'expiring' || q.status === 'expired')
    .sort((a, b) => a.expireDate.localeCompare(b.expireDate))
    .slice(0, 3)
);

const highRiskTotal = computed(() => db.partners.filter(p => p.riskScore >= 60).length);
const highRisk = computed(() =>
  [...db.partners]
    .filter(p => p.riskScore >= 60)
    .sort((a, b) => b.riskScore - a.riskScore)
    .slice(0, 3)
);

const recentLogs = computed(() => db.changelog.slice(0, 6));

/** 快捷入口：与页头两个按钮互补，覆盖伙伴管理最高频的四个落点 */
const quickLinks = [
  { label: '伙伴主数据', to: '/partner/list' },
  { label: '邀约伙伴', to: '/partner/invitation' },
  { label: '资质证照', to: '/partner/qualification' },
  { label: '风险黑名单', to: '/partner/blacklist' }
];

function partnerName(id: string): string {
  return db.partners.find(p => p.id === id)?.shortName ?? '—';
}
</script>

<template>
  <aside class="dash-rail">
    <section class="pv-panel">
      <div class="pv-panel-head">
        <h3 class="pv-panel-title">今日关注</h3>
        <span class="pv-panel-extra">按紧急度排序</span>
      </div>

      <!-- 待办准入 -->
      <div class="group">
        <div class="group-head">
          <button type="button" class="group-title" @click="go('/partner/admission')">
            待办准入
            <span class="count warning">{{ pendingTotal }}</span>
          </button>
          <button type="button" class="pv-link" @click="go('/partner/admission')">审核 →</button>
        </div>
        <button v-for="a in pendingAdmissions" :key="a.id" type="button" class="row" @click="go('/partner/admission')">
          <span class="row-main">
            <strong>{{ a.partnerName }}</strong>
            <span>{{ roleLabel[a.roleType] }} · {{ a.submitDate }} · 评分 {{ a.score ?? '—' }}</span>
          </span>
          <PvBadge kind="admission" :value="a.status" />
        </button>
        <div v-if="!pendingAdmissions.length" class="row-empty">准入队列已清空</div>
      </div>

      <!-- 资质到期 -->
      <div class="group">
        <div class="group-head">
          <button type="button" class="group-title" @click="go('/partner/qualification')">
            资质到期预警
            <span class="count danger">{{ expiringTotal }}</span>
          </button>
          <button type="button" class="pv-link" @click="go('/partner/qualification')">全部 →</button>
        </div>
        <button v-for="q in expiringQuals" :key="q.id" type="button" class="row" @click="go('/partner/qualification')">
          <span class="row-main">
            <strong>{{ q.qualName }}</strong>
            <span>{{ partnerName(q.partnerId) }} · {{ q.expireDate }}</span>
          </span>
          <PvBadge kind="qual" :value="q.status" />
        </button>
        <div v-if="!expiringQuals.length" class="row-empty">暂无临期证照</div>
      </div>

      <!-- 高风险 -->
      <div class="group">
        <div class="group-head">
          <button type="button" class="group-title" @click="go('/partner/blacklist')">
            高风险伙伴
            <span class="count danger">{{ highRiskTotal }}</span>
          </button>
          <button type="button" class="pv-link" @click="go('/partner/blacklist')">风险台 →</button>
        </div>
        <button v-for="p in highRisk" :key="p.id" type="button" class="row" @click="go(`/partner/detail/${p.id}`)">
          <span class="row-main">
            <strong>{{ p.shortName }}</strong>
            <span>{{ p.industry }} · {{ p.city }}</span>
          </span>
          <!-- 风险条：轨道 + 填充，60-79 琥珀、80 以上红，数值与颜色同源 -->
          <span class="risk" :class="{ hot: p.riskScore >= 80 }">
            <span class="risk-track"><span class="risk-fill" :style="{ width: `${p.riskScore}%` }" /></span>
            <em>{{ p.riskScore }}</em>
          </span>
        </button>
        <div v-if="!highRisk.length" class="row-empty">暂无高风险伙伴</div>
      </div>

      <!-- 快捷入口 -->
      <div class="quick">
        <button v-for="l in quickLinks" :key="l.to" type="button" class="quick-btn" @click="go(l.to)">
          {{ l.label }}
        </button>
      </div>
    </section>

    <section class="pv-panel">
      <div class="pv-panel-head">
        <h3 class="pv-panel-title">最近动态</h3>
        <span class="pv-panel-extra">最近 {{ recentLogs.length }} 条</span>
      </div>
      <div class="timeline">
        <button
          v-for="l in recentLogs"
          :key="l.id"
          type="button"
          class="tl-row"
          @click="go(`/partner/detail/${l.partnerId}`)"
        >
          <span class="tl-dot" />
          <span class="tl-body">
            <strong>{{ partnerName(l.partnerId) }}</strong>
            {{ l.changeType }} · {{ l.fieldName }}
            <span class="tl-meta">{{ l.operator }} · {{ l.createTime }}</span>
          </span>
        </button>
        <div v-if="!recentLogs.length" class="row-empty">暂无变更记录</div>
      </div>
    </section>
  </aside>
</template>

<style scoped>
.dash-rail {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

/* ===== 行动分组 ===== */
.group + .group {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px dashed var(--pv-border-soft);
}
.group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 2px;
}
.group-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--pv-text);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.count {
  padding: 0 6px;
  border-radius: 9px;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
}
/* 计数用「语义色文字 + 同色淡底」，深浅色下都清晰，也不用担心白字压琥珀底读不清 */
.count.warning {
  color: var(--pv-warning);
  background: color-mix(in srgb, var(--pv-warning) 15%, transparent);
}
.count.danger {
  color: var(--pv-error);
  background: color-mix(in srgb, var(--pv-error) 12%, transparent);
}

/* 行：统一用 button，可点击语义与键盘可达都由原生按钮提供 */
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 8px 6px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s;
}
.row:hover {
  background: var(--pv-fill);
}
.row-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.row-main strong {
  overflow: hidden;
  color: var(--pv-text);
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.row-main span {
  overflow: hidden;
  color: var(--pv-muted);
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.row-empty {
  padding: 16px 6px;
  color: var(--pv-muted);
  font-size: 12px;
  text-align: center;
}

/* ===== 风险条 ===== */
.risk {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
}
.risk-track {
  position: relative;
  width: 52px;
  height: 4px;
  overflow: hidden;
  border-radius: 2px;
  background: rgb(var(--base-text-color) / 0.1);
}
.risk-fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 2px;
  background: var(--pv-warning);
}
.risk em {
  width: 20px;
  color: var(--pv-warning);
  font-size: 12px;
  font-style: normal;
  font-weight: 600;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.risk.hot .risk-fill {
  background: var(--pv-error);
}
.risk.hot em {
  color: var(--pv-error);
}

/* ===== 快捷入口 ===== */
.quick {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px dashed var(--pv-border-soft);
}
.quick-btn {
  padding: 6px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  color: var(--pv-text-2);
  font-size: 12px;
  text-align: center;
  cursor: pointer;
  transition:
    border-color 0.15s,
    color 0.15s,
    background 0.15s;
}
.quick-btn:hover {
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
}

/* ===== 时间线 ===== */
.timeline {
  display: flex;
  flex-direction: column;
}
.tl-row {
  display: flex;
  gap: 10px;
  width: 100%;
  padding: 8px 6px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s;
}
.tl-row:hover {
  background: var(--pv-fill);
}
.tl-dot {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  margin-top: 6px;
  border-radius: 50%;
  background: var(--pv-primary);
}
.tl-body {
  min-width: 0;
  color: var(--pv-text-2);
  font-size: 13px;
  line-height: 1.5;
}
.tl-body strong {
  color: var(--pv-text);
  font-weight: 500;
}
.tl-meta {
  display: block;
  margin-top: 2px;
  color: var(--pv-muted);
  font-size: 12px;
}

/* 中等宽度下行动栏落到图表下方：两块面板并排，避免拉成一整条超宽列表 */
@media (max-width: 1280px) {
  .dash-rail {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 820px) {
  .dash-rail {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

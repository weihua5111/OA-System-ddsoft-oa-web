<script setup lang="ts">
// 20261115-chenweihua：工作台列表区（从 dashboard.vue 抽出）。
// 20261116-chenweihua：改为右侧行动栏「今日关注 + 最近动态」：待办准入/资质预警/高风险各取前 3 条，
// 全部行都可点击并落到对应页面；补齐空态、修掉悬空的风险条，并复用外壳里的 .pv-panel 外观。
import { computed, ref } from 'vue';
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

/*
  20261226-chenweihua：今日关注三组纵向列表改为三页签，一屏只展示一类待办；
  页签标题即原分组标题（计数沿用原口径），默认停在最紧急的待办准入。
*/
type FocusTab = 'admission' | 'qual' | 'risk';
const tab = ref<FocusTab>('admission');
const tabs = computed(() => [
  {
    key: 'admission' as FocusTab,
    label: '待办准入',
    count: pendingTotal.value,
    tone: 'warning',
    link: '审核 →',
    to: '/partner/admission'
  },
  {
    key: 'qual' as FocusTab,
    label: '资质到期预警',
    count: expiringTotal.value,
    tone: 'danger',
    link: '全部 →',
    to: '/partner/qualification'
  },
  {
    key: 'risk' as FocusTab,
    label: '高风险伙伴',
    count: highRiskTotal.value,
    tone: 'danger',
    link: '风险台 →',
    to: '/partner/blacklist'
  }
]);
/** 当前页签对应的跳转文案与路由，供页签面板右下角的「查看全部」入口使用 */
const activeTab = computed(() => tabs.value.find(t => t.key === tab.value) ?? tabs.value[0]);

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

      <!-- 20261226-chenweihua：三类待办改为页签切换（待办准入 / 资质到期预警 / 高风险伙伴） -->
      <div class="tabs" role="tablist" aria-label="今日关注分类">
        <button
          v-for="t in tabs"
          :key="t.key"
          type="button"
          role="tab"
          class="tab"
          :class="{ active: tab === t.key }"
          :aria-selected="tab === t.key"
          @click="tab = t.key"
        >
          {{ t.label }}
          <span class="count" :class="t.tone">{{ t.count }}</span>
        </button>
      </div>

      <div class="tab-pane" role="tabpanel">
        <!-- 待办准入 -->
        <template v-if="tab === 'admission'">
          <button
            v-for="a in pendingAdmissions"
            :key="a.id"
            type="button"
            class="row"
            @click="go('/partner/admission')"
          >
            <span class="row-main">
              <strong>{{ a.partnerName }}</strong>
              <span>{{ roleLabel[a.roleType] }} · {{ a.submitDate }} · 评分 {{ a.score ?? '—' }}</span>
            </span>
            <PvBadge kind="admission" :value="a.status" />
          </button>
          <div v-if="!pendingAdmissions.length" class="row-empty">准入队列已清空</div>
        </template>

        <!-- 资质到期 -->
        <template v-else-if="tab === 'qual'">
          <button
            v-for="q in expiringQuals"
            :key="q.id"
            type="button"
            class="row"
            @click="go('/partner/qualification')"
          >
            <span class="row-main">
              <strong>{{ q.qualName }}</strong>
              <span>{{ partnerName(q.partnerId) }} · {{ q.expireDate }}</span>
            </span>
            <PvBadge kind="qual" :value="q.status" />
          </button>
          <div v-if="!expiringQuals.length" class="row-empty">暂无临期证照</div>
        </template>

        <!-- 高风险 -->
        <template v-else>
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
        </template>

        <!-- 原分组标题上的「审核 → / 全部 → / 风险台 →」入口移到页签面板底部右侧 -->
        <div class="tab-foot">
          <button type="button" class="pv-link" @click="go(activeTab.to)">{{ activeTab.link }}</button>
        </div>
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

/*
  今日关注页签：底边细线 + 激活项主色下划线，计数徽标沿用原分组口径。
  三项合计接近窄栏宽度，放不下时页签条自身横向滚动（隐藏滚动条），不撑破面板。
*/
.tabs {
  display: flex;
  gap: 12px;
  margin-bottom: 4px;
  overflow-x: auto;
  border-bottom: 1px solid var(--pv-border-soft);
  scrollbar-width: none;
}
.tabs::-webkit-scrollbar {
  display: none;
}
.tab {
  position: relative;
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  padding: 8px 0;
  border: 0;
  background: none;
  color: var(--pv-muted);
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s;
}
.tab:hover {
  color: var(--pv-text);
}
.tab.active {
  color: var(--pv-primary);
  font-weight: 600;
}
.tab.active::after {
  content: '';
  position: absolute;
  right: 0;
  bottom: -1px;
  left: 0;
  height: 2px;
  border-radius: 1px;
  background: var(--pv-primary);
}
.tab:focus-visible {
  border-radius: 4px;
  outline: 1px solid var(--pv-primary);
  outline-offset: -1px;
}
.tab-pane {
  padding-top: 6px;
}
.tab-foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 4px;
}
.count {
  padding: 0 6px;
  border-radius: 4px;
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
  border-radius: 6px;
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

/* 风险条 */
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

/*
  20261226-chenweihua：快捷入口由居中文字块改成卡片按钮——
  文字左对齐、右侧常驻箭头（hover 时变主色并右移 2px），hover 主色描边 + 淡底，
  和上方页签的交互语言一致；2×2 网格不变，避免 4 列时「伙伴主数据」被挤压截断。
*/
.quick {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px dashed var(--pv-border-soft);
}
.quick-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 8px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
  color: var(--pv-text-2);
  font-size: 12px;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s,
    color 0.15s,
    background 0.15s;
}
.quick-btn::after {
  flex: 0 0 auto;
  color: var(--pv-faint);
  font-size: 12px;
  content: '→';
  transition:
    color 0.15s,
    transform 0.15s;
}
.quick-btn:hover {
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
}
.quick-btn:hover::after {
  color: var(--pv-primary);
  transform: translateX(2px);
}
.quick-btn:focus-visible {
  outline: 1px solid var(--pv-primary);
  outline-offset: -1px;
}

/* 时间线 */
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
  border-radius: 6px;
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

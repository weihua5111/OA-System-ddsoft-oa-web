<script setup lang="ts">
// 20261114-chenweihua：伙伴管理外壳左侧导航（品牌区 + 分组导航 + 实时徽标）。
// 依赖：demo/store（stats）、demo/authorization（adb）、demo/governance（gdb / healthCounts / unclosedQbrItems）、demo/incentive（idb）、
//       demo/fulfillment（fdb）、demo/performance（pdb）、demo/settlement 与 demo/sourcing（两者都导出 sdb，须别名区分）。
// 被依赖：partner-shell.vue。
// 约束：徽标数值一律取数据层既有口径，不在组件内另建统计口径；导航分组、顺序与路由路径与拆分前保持一致。
import { computed, reactive } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import { auditMetrics } from '../demo/audit';
import { adb } from '../demo/authorization';
import { QUOTA_WARN_RATIO, qdb, usedRatioOf } from '../demo/quota';
import { concentrationGroups } from '../demo/analytics';
import { approvalMetrics } from '../demo/workflow';
import { changeMetrics } from '../demo/change';
import { channelMetrics } from '../demo/channel';
import { exitMetrics } from '../demo/exit';
import { fdb } from '../demo/fulfillment';
import { gdb, healthCounts, unclosedQbrItems } from '../demo/governance';
import { idb } from '../demo/incentive';
import { integrationMetrics } from '../demo/integration';
import { notifyMetrics } from '../demo/notify';
import { opportunityMetrics } from '../demo/opportunity';
import { pdb } from '../demo/performance';
import { portalMetrics, ptdb } from '../demo/portal';
import { pdb as priceDb } from '../demo/pricebook';
import { sampleMetrics } from '../demo/sample';
import { serviceMetrics } from '../demo/service';
import { sdb as settleDb } from '../demo/settlement';
import { sdb as sourceDb } from '../demo/sourcing';
import { stats } from '../demo/store';
import { trainingMetrics } from '../demo/training';

interface NavItem {
  path: string;
  label: string;
  icon: string;
  badge?: number;
  soon?: boolean;
  /** 20261226-chenweihua：子菜单项；有值时父项点击跳转首页并展开子级，箭头单独控制展开/收起 */
  children?: { path: string; label: string }[];
}
interface NavGroup {
  title: string;
  items: NavItem[];
}

const route = useRoute();
const router = useRouter();

/** 20261228-chenweihua：左侧栏整体收起/展开（与 PvPartnerTopbar 共享状态，按钮已移至顶栏面包屑左侧） */
const sideCollapsed = useSidebarCollapsed('partner');

/** 侧边栏徽标：直接读各域状态，保证与页面筛选口径一致（不另建统计口径） */
const complianceBadge = computed(
  () =>
    gdb.sensitive.filter(s => s.status === 'pending').length + gdb.reviews.filter(r => r.status === 'overdue').length
);
/** 健康度徽标：取数据层 healthCounts 的风险数，与健康度页面「风险」卡同源（旧口径只按参与度等级判风险，会与页面分叉） */
const healthBadge = computed(() => healthCounts().risk);
/** QBR 徽标：未闭环改进项（open + doing）统一走数据层口径 */
const qbrBadge = computed(() => unclosedQbrItems().length);
const incentiveBadge = computed(() => idb.accruals.filter(a => a.payoutStatus === 'accrued').length);
const protectionBadge = computed(() => idb.protections.filter(p => p.status === 'submitted').length);
const posBadge = computed(() => idb.posImports.filter(p => p.status !== 'parsed').length);
const dealBadge = computed(() => idb.deals.filter(d => d.status === 'submitted').length);
/** 寻源徽标：报价中 + 定标中的 RFQ，与寻源页「进行中」口径同源 */
const sourcingBadge = computed(
  () => sourceDb.rfqs.filter(r => r.status === 'quoting' || r.status === 'evaluating').length
);
/** 订单徽标：待审批的订单变更（变更不审批就不能回写订单，是本页最需要被看见的待办） */
const orderBadge = computed(() => fdb.changes.filter(c => c.status === 'pending').length);
/** 对账徽标：待匹配 + 差异发票，与对账页「待处理」口径同源 */
const settleBadge = computed(() => settleDb.invoices.filter(i => i.status === 'pending' || i.status === 'diff').length);
/** 记分卡徽标：待复核记分卡（发布前必须先复核） */
const scorecardBadge = computed(() => pdb.cards.filter(c => c.status === 'reviewing').length);
/** 样品徽标：待验收 + 验证中（采购方待办量），与样品页指标卡口径同源 */
const sampleBadge = computed(() => {
  const m = sampleMetrics();
  return m.pending + m.testing;
});
/** 价盘徽标：待审批价格变更（与价盘页变更面板同源） */
const priceBadge = computed(() => priceDb.changes.filter(c => c.status === 'pending').length);
/** 授权徽标：待审批续期申请（与授权页续期面板同源） */
const authBadge = computed(() => adb.renewals.filter(r => r.status === 'pending').length);
/** 配额徽标：已超额 + 接近上限的配额条数（与配额页口径同源，20261115 X2） */
const quotaBadge = computed(
  () => qdb.quotas.filter(q => q.status === 'active' && usedRatioOf(q) >= QUOTA_WARN_RATIO).length
);
/** 渠道徽标：静默门店 + 越铺货订单 + 待发货超时（与渠道页健康巡检同源） */
const channelBadge = computed(() => {
  const m = channelMetrics();
  return m.silentCount + m.violationOrders + m.pendingOverdue;
});
/** 商机徽标：待审批联合方案（与商机页方案面板同源，审批是本页最该被看见的待办） */
const oppBadge = computed(() => opportunityMetrics().pendingSolutions);
/** 门户徽标：未读消息 + 确认超时 + 过期报价（与门户页健康巡检同源） */
const portalBadge = computed(() => {
  const m = portalMetrics(ptdb.partnerId);
  return m.unread + m.confirmOverdue + m.expiredQuotes;
});
/** 工单徽标：响应超时 + 解决超时（与工单页两张超时卡同源，超时是最该被看见的待办） */
const ticketBadge = computed(() => {
  const m = serviceMetrics();
  return m.responseOverdue + m.resolveOverdue;
});
/** 培训徽标：逾期计划 + 合规风险伙伴（与培训页逾期卡/合规风险卡同源，这两类是最该被看见的待办） */
const trainingBadge = computed(() => {
  const m = trainingMetrics();
  return m.overduePlans + m.complianceRisk;
});
/** 变更徽标：待审批变更（与变更页待审批卡同源，审批是本页最该被看见的待办） */
const changeBadge = computed(() => changeMetrics().pending);
/** 审核徽标：逾期整改 + 高危待处理告警（与审核页逾期整改卡/高危告警卡同源） */
const auditBadge = computed(() => {
  const m = auditMetrics();
  return m.overdueFindings + m.highOpenAlerts;
});
/** 退出徽标：执行中 + 清单受阻（与退出页执行中卡/受阻卡同源，这两类是最该被看见的待办） */
const exitBadge = computed(() => {
  const m = exitMetrics();
  return m.executing + m.blockedCases;
});
/** 360 分析徽标：集中度预警角色数（与分析页集中度卡同源） */
const analyticsBadge = computed(() => concentrationGroups().filter(g => g.level !== 'normal').length);
/** 审批徽标：待办审批 + 超时（与审批页待办/超时卡同源，超时最该被看见） */
const approvalBadge = computed(() => {
  const m = approvalMetrics();
  return m.open + m.overdue;
});
/** 通知徽标：未读消息（与消息中心未读卡同源） */
const notifyBadge = computed(() => notifyMetrics().unread);
/** 集成徽标：断开/降级接口数（与集成页状态卡同源） */
const integrationBadge = computed(() => {
  const m = integrationMetrics();
  return m.degraded + m.disconnected;
});

const groups = computed<NavGroup[]>(() => [
  { title: '总览', items: [{ path: '/partner/dashboard', label: '工作台', icon: 'grid' }] },
  {
    title: '伙伴档案',
    items: [
      { path: '/partner/list', label: '伙伴主数据', icon: 'users', badge: stats.value.total },
      { path: '/partner/contract', label: '合同管理', icon: 'cert' }
    ]
  },
  {
    title: '准入与合规',
    items: [
      { path: '/partner/admission', label: '准入审核', icon: 'check', badge: stats.value.pending },
      { path: '/partner/invitation', label: '邀请管理', icon: 'mail' },
      { path: '/partner/qualification', label: '资质证照', icon: 'cert', badge: stats.value.expiring },
      { path: '/partner/compliance', label: '合规与复审', icon: 'shield', badge: complianceBadge.value },
      { path: '/partner/tier', label: '分层治理', icon: 'scale' }
    ]
  },
  {
    title: '治理与风险',
    items: [
      { path: '/partner/category', label: '分类分级', icon: 'tree' },
      { path: '/partner/blacklist', label: '风险黑名单', icon: 'shield', badge: stats.value.blackActive },
      { path: '/partner/health', label: '伙伴健康度', icon: 'chart', badge: healthBadge.value }
    ]
  },
  {
    title: '采购执行与结算',
    items: [
      { path: '/partner/sourcing', label: '寻源比价', icon: 'scale', badge: sourcingBadge.value },
      { path: '/partner/orders', label: '采购订单履约', icon: 'truck', badge: orderBadge.value },
      { path: '/partner/reconciliation', label: '发票对账付款', icon: 'coin', badge: settleBadge.value },
      { path: '/partner/scorecard', label: '绩效记分卡', icon: 'chart', badge: scorecardBadge.value },
      { path: '/partner/samples', label: '样品验证', icon: 'flask', badge: sampleBadge.value }
    ]
  },
  {
    title: '渠道商务与生态',
    items: [
      { path: '/partner/pricebook', label: '价格与政策', icon: 'coin', badge: priceBadge.value },
      { path: '/partner/authorization', label: '经销商授权', icon: 'cert', badge: authBadge.value },
      { path: '/partner/quota', label: '提货配额', icon: 'gauge', badge: quotaBadge.value },
      { path: '/partner/channel-orders', label: '渠道终端动销', icon: 'store', badge: channelBadge.value },
      {
        // 20261226-chenweihua：原单页内容过长，拆成 5 个侧栏子菜单（总览 + 4 个独立子页）
        path: '/partner/joint-opportunity',
        label: '联合商机',
        icon: 'handshake',
        badge: oppBadge.value,
        children: [
          { path: '/partner/joint-opportunity', label: '商机总览' },
          { path: '/partner/joint-opportunity/leads', label: '线索池' },
          { path: '/partner/joint-opportunity/solutions', label: '联合方案分成审批' },
          { path: '/partner/joint-opportunity/milestones', label: '推进里程碑' },
          { path: '/partner/joint-opportunity/certs', label: '生态认证与权益' }
        ]
      }
    ]
  },
  {
    title: '采购门户（招标）',
    items: [
      { path: '/partner/procurement/dashboard', label: '采购总览', icon: 'grid' },
      { path: '/partner/procurement/projects', label: '招标项目', icon: 'cert' },
      { path: '/partner/procurement/notices', label: '公告管理', icon: 'mail' },
      { path: '/partner/procurement/registrations', label: '报名与保证金', icon: 'check' },
      { path: '/partner/procurement/bids', label: '投标与开标', icon: 'box' },
      { path: '/partner/procurement/evaluations', label: '评标管理', icon: 'scale' },
      { path: '/partner/procurement/awards', label: '定标与公示', icon: 'cert' },
      { path: '/partner/procurement/suppliers', label: '供应商名录', icon: 'users' },
      { path: '/partner/procurement/experts', label: '专家库与抽取', icon: 'shield' },
      // 20261226-chenweihua：采购驾驶舱已并入采购总览页（页头分段器切换），侧栏不再单列入口
      { path: '/partner/procurement/audit', label: '流程审计', icon: 'store' }
    ]
  },
  {
    title: '服务赋能与风险合规',
    items: [
      { path: '/partner/tickets', label: '服务工单', icon: 'mail', badge: ticketBadge.value },
      { path: '/partner/training', label: '培训认证', icon: 'cert', badge: trainingBadge.value },
      { path: '/partner/change', label: '变更管理', icon: 'check', badge: changeBadge.value },
      { path: '/partner/audit', label: '现场审核', icon: 'shield', badge: auditBadge.value },
      { path: '/partner/exit', label: '退出承接', icon: 'box', badge: exitBadge.value }
    ]
  },
  {
    title: '分析与平台',
    items: [
      { path: '/partner/analytics', label: '伙伴 360 分析', icon: 'target', badge: analyticsBadge.value },
      { path: '/partner/approvals', label: '审批工作流', icon: 'stamp', badge: approvalBadge.value },
      { path: '/partner/notifications', label: '通知消息中心', icon: 'bell', badge: notifyBadge.value },
      { path: '/partner/integration', label: '数据同步集成', icon: 'sync', badge: integrationBadge.value },
      { path: '/partner/cockpit', label: '经营驾驶舱', icon: 'chart' }
    ]
  },
  {
    title: '业务协同',
    items: [
      { path: '/partner/srm', label: '供应商协同 SRM', icon: 'truck' },
      { path: '/partner/drm', label: '渠道管理 DRM', icon: 'store' },
      { path: '/partner/prm', label: '伙伴生态 PRM', icon: 'handshake' },
      { path: '/partner/qbr', label: 'QBR 业务评审', icon: 'cert', badge: qbrBadge.value },
      { path: '/partner/incentive', label: '统一激励台账', icon: 'coin', badge: incentiveBadge.value },
      { path: '/partner/price-protection', label: '价格保护', icon: 'coin', badge: protectionBadge.value },
      { path: '/partner/channel-stock', label: '渠道库存与 POS', icon: 'box', badge: posBadge.value },
      { path: '/partner/marketing', label: '联合营销与报备', icon: 'megaphone', badge: dealBadge.value },
      { path: '/partner/portal', label: '伙伴门户', icon: 'handshake' },
      { path: '/partner/partner-portal', label: '伙伴自助门户', icon: 'store', badge: portalBadge.value }
    ]
  }
]);

const isActive = (path: string): boolean => route.path === path || route.path.startsWith(`${path}/`);
function go(path: string): void {
  if (path) router.push(path);
}

/*
  20261226-chenweihua：子菜单展开态。未手动点过时跟随路由——当前路由在父项路径下就自动展开；
  点箭头写入显式状态（可收起），父项点击跳转首页并确保展开。
*/
const subOpenMap = reactive<Record<string, boolean>>({});
const isSubOpen = (path: string): boolean => subOpenMap[path] ?? route.path.startsWith(path);
function toggleSub(path: string): void {
  subOpenMap[path] = !isSubOpen(path);
}
function goParent(it: NavItem): void {
  subOpenMap[it.path] = true;
  go(it.path);
}

const icons: Record<string, string> = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  users:
    'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  check: 'M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01l-3-3',
  mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M22 6l-10 7L2 6',
  cert: 'M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14M8.21 13.89 7 23l5-3 5 3-1.21-9.12',
  tree: 'M12 3v6M12 15v6M5 9h14M5 9v6h4M19 9v6h-4M9 21h6',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10M9 12l2 2 4-4',
  truck:
    'M1 3h15v13H1zM16 8h4l3 3v5h-7V8M5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
  store: 'M3 9l1-5h16l1 5M4 9v11h16V9M9 20v-6h6v6M3 9h18',
  handshake:
    'M11 17l2 2a1 1 0 0 0 3-3M14 14l2.5 2.5a1 1 0 0 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 0 1-3-3l2.81-2.81a5 5 0 0 1 7.06 0l1.41 1.41',
  chart: 'M3 3v18h18M18 17V9M13 17V5M8 17v-3',
  scale: 'M12 3v18M7 21h10M5 7h14M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z',
  coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M14.5 9.5a3 3 0 0 0-4.2-.4L8.5 10.5v3h5v3l-1.8 1.4a3 3 0 0 1-4.2-.4',
  box: 'M21 8l-9-5-9 5 9 5 9-5M3 8v8l9 5 9-5V8M12 13v8',
  megaphone: 'M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1M17 8a5 5 0 0 1 0 8M19.5 5a9 9 0 0 1 0 14',
  flask: 'M9 3h6M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3M7.5 15h9',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2',
  stamp: 'M5 22h14M6 18h12v-2a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2zM9 14V6a3 3 0 0 1 6 0v8',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  sync: 'M21 2v6h-6M3 22v-6h6M3.5 9a9 9 0 0 1 14.9-3.4L21 8M20.5 15a9 9 0 0 1-14.9 3.4L3 16',
  // 20261226-chenweihua：补上提货配额用的 gauge 图标——此前 icons 表缺这个键，<path :d> 拿到 undefined，侧栏该行图标空白
  gauge: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M13.4 10.6 17 7M4 19a9 9 0 1 1 16 0'
};
</script>

<template>
  <aside class="pv-side" :class="{ 'is-collapsed': sideCollapsed }">
    <div class="brand">
      <div class="brand-mark">
        <svg viewBox="0 0 32 32" width="24" height="24">
          <circle cx="16" cy="7" r="3.4" fill="rgb(var(--warning-color))" />
          <circle cx="7" cy="24" r="3.4" fill="rgb(var(--success-color))" />
          <circle cx="25" cy="24" r="3.4" fill="rgb(var(--primary-color))" />
          <path
            d="M16 10.4 9 21M16 10.4 23 21M9.5 24h13"
            stroke="rgb(var(--primary-color))"
            stroke-width="1.6"
            fill="none"
            opacity="0.5"
          />
        </svg>
      </div>
      <div class="brand-text">
        <!-- 20261226-chenweihua：品牌名由「伙伴管理」改为「生态伙伴平台」，与顶栏面包屑根节点、路由标题统一 -->
        <strong>生态伙伴平台</strong>
        <span>ERM · 全渠道关系</span>
      </div>
    </div>

    <nav class="nav">
      <div v-for="g in groups" :key="g.title" class="nav-group">
        <div class="nav-title">{{ g.title }}</div>
        <div v-for="it in g.items" :key="it.label" class="nav-entry">
          <div class="nav-row">
            <button
              class="nav-item"
              :class="{ active: isActive(it.path), soon: it.soon }"
              :disabled="it.soon"
              @click="it.children?.length ? goParent(it) : go(it.path)"
            >
              <svg
                class="nav-ico"
                viewBox="0 0 24 24"
                width="17"
                height="17"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path :d="icons[it.icon]" />
              </svg>
              <span class="nav-label">{{ it.label }}</span>
              <span v-if="it.soon" class="soon-tag">P1/P2</span>
              <span v-else-if="it.badge" class="nav-badge">{{ it.badge }}</span>
            </button>
            <!-- 子菜单展开/收起：独立按钮，避免与父项跳转抢点击 -->
            <button
              v-if="it.children?.length"
              type="button"
              class="nav-caret"
              :class="{ open: isSubOpen(it.path) }"
              :aria-expanded="isSubOpen(it.path)"
              :aria-label="`展开或收起${it.label}`"
              @click="toggleSub(it.path)"
            >
              <svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M7.41 8.58L12 13.17l4.59-4.59L18 10l-6 6l-6-6z" />
              </svg>
            </button>
          </div>
          <div v-if="it.children?.length && isSubOpen(it.path)" class="nav-sub">
            <button
              v-for="c in it.children"
              :key="c.path"
              type="button"
              class="nav-item nav-sub-item"
              :class="{ active: route.path === c.path }"
              @click="go(c.path)"
            >
              <span class="nav-sub-dot" />
              <span class="nav-label">{{ c.label }}</span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  </aside>
</template>

<style scoped>
.pv-side {
  width: 220px;
  flex: 0 0 220px;
  display: flex;
  flex-direction: column;
  background: var(--pv-surface);
  border-right: 1px solid var(--pv-border-soft);
  position: relative;
  z-index: 5;
}
/* 20261228-chenweihua：收起后侧栏完全隐藏、不占列；收起/展开按钮在顶栏面包屑左侧内联显示 */
.pv-side.is-collapsed {
  display: none;
}
.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 18px 18px 14px;
}
.brand-mark {
  width: 38px;
  height: 38px;
  border-radius: var(--pv-radius);
  display: grid;
  place-items: center;
  background: var(--pv-primary-soft);
}
.brand-text strong {
  display: block;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--pv-text);
}
.brand-text span {
  font-size: 11px;
  color: var(--pv-muted);
  letter-spacing: 0.03em;
}
.nav {
  flex: 1;
  overflow-y: auto;
  padding: 6px 12px 12px;
}
.nav-group {
  margin-bottom: 12px;
}
.nav-title {
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--pv-faint);
  padding: 6px 10px;
  font-weight: 600;
}
/* 20261226-chenweihua：导航行——父项按钮 + 子菜单箭头；无子菜单时行内只有一个按钮，布局与原先一致 */
.nav-row {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-bottom: 2px;
}
.nav-row .nav-item {
  flex: 1 1 auto;
  min-width: 0;
  margin-bottom: 0;
}
.nav-caret {
  flex: 0 0 auto;
  width: 24px;
  /* 20261228-chenweihua：与一级菜单 36px 行高对齐 */
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--pv-radius);
  background: transparent;
  color: var(--pv-faint);
  cursor: pointer;
  transition:
    background 0.15s,
    color 0.15s;
}
.nav-caret:hover {
  background: var(--pv-fill);
  color: var(--pv-text);
}
.nav-caret svg {
  transition: transform 0.15s;
}
.nav-caret.open svg {
  transform: rotate(180deg);
}
/* 20261228-chenweihua：子菜单对齐审计侧栏 .ws-nav-sub（左缩进 20 + 细竖线引导） */
.nav-sub {
  display: flex;
  flex-direction: column;
  gap: 1px;
  margin: 1px 0 3px 20px;
  padding: 0 0 0 8px;
  border-left: 1px solid var(--pv-border-soft);
}
.nav-sub-item {
  /* 20261228-chenweihua：二级菜单对齐审计侧栏 .ws-nav-sub-item（高 30、12.5px、左右 10px） */
  height: 30px;
  padding: 0 10px;
  font-size: 12.5px;
  color: var(--pv-muted);
}
.nav-sub-item.active {
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-weight: 600;
}
.nav-sub-dot {
  flex: 0 0 auto;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.55;
}
/* 20261228-chenweihua：一级菜单对齐审计侧栏 .nav-list 主入口（高 36、13px、左右 12px、间距 8、图标 17） */
.nav-item {
  width: 100%;
  height: 36px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border: 0;
  cursor: pointer;
  background: transparent;
  color: var(--pv-text-2);
  border-radius: var(--pv-radius-sm);
  font-size: 13px;
  text-align: left;
  transition:
    background 0.15s,
    color 0.15s;
  margin-bottom: 2px;
}
.nav-item:hover:not(:disabled) {
  background: var(--pv-fill);
  color: var(--pv-text);
}
.nav-item.active {
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-weight: 600;
}
.nav-item.soon {
  opacity: 0.5;
  cursor: not-allowed;
}
.nav-ico {
  flex: 0 0 auto;
  /* 20261228-chenweihua：对齐审计侧栏图标透明度 */
  opacity: 0.85;
}
.nav-label {
  flex: 1;
}
.nav-badge {
  background: var(--pv-primary);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
}
.soon-tag {
  font-size: 10px;
  color: var(--pv-faint);
  border: 1px solid var(--pv-border);
  padding: 0 5px;
  border-radius: 2px;
}
@media (max-width: 900px) {
  .pv-side {
    width: 64px;
    flex: 0 0 64px;
  }
  .brand-text,
  .nav-title,
  .nav-label,
  .nav-badge,
  .soon-tag {
    display: none;
  }
  .nav-item {
    justify-content: center;
  }
  /* 20261226-chenweihua：窄侧栏只留图标，子菜单与箭头一并收起 */
  .nav-caret,
  .nav-sub {
    display: none;
  }
}
</style>

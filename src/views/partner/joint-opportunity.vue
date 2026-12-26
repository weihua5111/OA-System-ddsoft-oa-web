<script setup lang="ts">
// 20261114-chenweihua：联合商机与生态协同页（商机主表 + 漏斗加权管道 + 线索转化 + 方案分成审批 + 里程碑 + 认证权益 + 健康巡检）。
// 依赖：demo/opportunity（数据与派生口径）、Pv* 壳组件。被依赖：路由 /partner/joint-opportunity。
// 约束：阶段概率/分成上限/赢单率/逾期判定一律取数据层函数；写操作只走数据层动作函数。
import { computed, h, ref } from 'vue';
import { NButton, NIcon, NTag, NTooltip } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { HelpCircleOutline } from '@vicons/ionicons5';
import {
  CERT_EXPIRING_DAYS,
  type Opportunity,
  advanceOpp,
  expiredCerts,
  isActiveOpp,
  isCertExpiringSoon,
  missingReviewOpps,
  odb,
  oppStageLabel,
  oppStageTagType,
  opportunityMetrics,
  overCapSolutions,
  overdueMilestones,
  partnerName,
  reviewOf,
  stageProbability,
  weightedAmount
} from './demo/opportunity';
import type { PvStatItem } from './demo/theme';
import PvEcoCertPanel from './components/PvEcoCertPanel.vue';
import PvLeadPanel from './components/PvLeadPanel.vue';
import PvMilestonePanel from './components/PvMilestonePanel.vue';
import PvOppFunnel from './components/PvOppFunnel.vue';
import PvOppModals from './components/PvOppModals.vue';
import PvPage from './components/PvPage.vue';
import PvSolutionPanel from './components/PvSolutionPanel.vue';
import PvStatCard from './components/PvStatCard.vue';

defineOptions({ name: 'PvJointOpportunity' });

const solutionRef = ref<InstanceType<typeof PvSolutionPanel> | null>(null);
const milestoneRef = ref<InstanceType<typeof PvMilestonePanel> | null>(null);
const certRef = ref<InstanceType<typeof PvEcoCertPanel> | null>(null);
const modalsRef = ref<InstanceType<typeof PvOppModals> | null>(null);

const metrics = computed(() => opportunityMetrics());

function fmtPct(v: number | null) {
  return v === null ? '—' : `${(v * 100).toFixed(1)}%`;
}

// 20261114-chenweihua：元组表 + map 收敛指标卡，避免逐张展开对象撑过 500 行
const statCards = computed<PvStatItem[]>(() => {
  const m = metrics.value;
  const rows: [string, string, string | number, string, PvStatItem['tone']][] = [
    ['active', '进行中商机', m.active, 'mdi:briefcase-outline', 'primary'],
    ['pipeline', '加权期望管道（万）', m.pipeline, 'mdi:cash-multiple', 'info'],
    ['winRate', '赢单率', fmtPct(m.winRate), 'mdi:trophy-outline', 'success'],
    ['solutions', '待审方案', m.pendingSolutions, 'mdi:file-document-edit-outline', 'warning'],
    ['milestones', '逾期里程碑', m.overdueMilestones, 'mdi:calendar-alert', 'danger'],
    ['leads', '待转化线索', m.openLeads, 'mdi:account-search-outline', 'info']
  ];
  return rows.map(([key, label, value, icon, tone]) => ({ key, label, value, icon, tone }));
});

function scrollTo(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function pickCard(key?: string | null): void {
  if (key === 'active') {
    scrollTo('opp-table');
  } else if (key === 'pipeline' || key === 'winRate') {
    scrollTo('opp-funnel');
  } else if (key === 'solutions') {
    solutionRef.value?.showReviewing();
    scrollTo('opp-solutions');
  } else if (key === 'milestones') {
    milestoneRef.value?.showOverdue();
    scrollTo('opp-milestones');
  } else if (key === 'leads') {
    scrollTo('opp-leads');
  }
}

// 商机主表
const keyword = ref('');
const stageFilter = ref<string | null>(null);
const partnerFilter = ref<string | null>(null);
const stageOptions = Object.entries(oppStageLabel).map(([value, label]) => ({ label, value }));
const partnerOptions = computed(() => {
  const ids = [...new Set(odb.opps.map(o => o.partnerId))];
  return ids.map(id => ({ label: partnerName(id), value: id }));
});
const filteredOpps = computed(() =>
  odb.opps.filter(o => {
    if (stageFilter.value && o.stage !== stageFilter.value) return false;
    if (partnerFilter.value && o.partnerId !== partnerFilter.value) return false;
    const k = keyword.value.trim().toLowerCase();
    if (!k) return true;
    return (
      o.title.toLowerCase().includes(k) || o.oppNo.toLowerCase().includes(k) || o.customerName.toLowerCase().includes(k)
    );
  })
);

function oppActions(o: Opportunity) {
  if (isActiveOpp(o)) {
    return h('div', { class: 'op-cell' }, [
      h(
        NButton,
        {
          size: 'tiny',
          type: 'primary',
          quaternary: true,
          disabled: o.stage === 'negotiation',
          title: o.stage === 'negotiation' ? '商务中之后请走赢单/丢单关闭' : '',
          onClick: () => advanceOpp(o.id)
        },
        { default: () => '推进' }
      ),
      h(
        NButton,
        { size: 'tiny', type: 'warning', quaternary: true, onClick: () => modalsRef.value?.openClose(o) },
        { default: () => '关闭' }
      )
    ]);
  }
  const rv = reviewOf(o.id);
  if (rv) return h('span', { class: 'muted', title: rv.lessons }, '已复盘');
  return h(
    NButton,
    { size: 'tiny', type: 'error', quaternary: true, onClick: () => modalsRef.value?.openReview(o) },
    { default: () => '补复盘' }
  );
}

const columns: DataTableColumns<Opportunity> = [
  {
    title: '商机 / 编号',
    key: 'title',
    minWidth: 210,
    render: o =>
      h('div', { class: 'p-name' }, [h('div', o.title), h('div', { class: 'p-sub' }, `${o.oppNo} · ${o.customerName}`)])
  },
  { title: '伙伴', key: 'partnerId', width: 110, render: o => partnerName(o.partnerId) },
  { title: '区域 · 产品线', key: 'region', width: 120, render: o => `${o.region} · ${o.line}` },
  {
    title: '阶段',
    key: 'stage',
    width: 90,
    render: o =>
      h(NTag, { size: 'small', type: oppStageTagType[o.stage], bordered: false }, () => oppStageLabel[o.stage])
  },
  {
    title: '预计金额(万)',
    key: 'expectedAmount',
    width: 105,
    render: o => h('span', { class: 'num' }, o.expectedAmount)
  },
  {
    title: '概率',
    key: 'probability',
    width: 70,
    render: o => h('span', { class: 'num' }, `${(stageProbability(o.stage) * 100).toFixed(0)}%`)
  },
  { title: '加权(万)', key: 'weighted', width: 90, render: o => h('span', { class: 'num strong' }, weightedAmount(o)) },
  {
    title: '预计关闭',
    key: 'expectedCloseAt',
    width: 105,
    render: o => h('span', { class: 'num' }, o.expectedCloseAt)
  },
  { title: '负责人', key: 'owner', width: 120 },
  { title: '操作', key: 'op', width: 130, render: o => oppActions(o) }
];

// 健康巡检（阈值全部来自数据层）
interface HealthIssue {
  key: string;
  text: string;
  run: () => void;
}
const healthIssues = computed<HealthIssue[]>(() => {
  const list: HealthIssue[] = [];
  const overCap = overCapSolutions();
  if (overCap.length) {
    list.push({
      key: 'overcap',
      text: `分成超限方案 ${overCap.length} 个（${overCap.map(s => s.solNo).join('、')}），历史留痕待整改，新方案入口已拦截`,
      run: () => {
        solutionRef.value?.showOverCap();
        scrollTo('opp-solutions');
      }
    });
  }
  const missing = missingReviewOpps();
  if (missing.length) {
    list.push({
      key: 'review',
      text: `已关闭商机缺复盘 ${missing.length} 个（${missing.map(o => o.title).join('、')}），赢单/丢单必须沉淀经验教训`,
      run: () => modalsRef.value?.openReview(missing[0])
    });
  }
  const overdue = overdueMilestones();
  if (overdue.length) {
    list.push({
      key: 'milestone',
      text: `逾期里程碑 ${overdue.length} 项（${overdue.map(m => m.name).join('、')}），影响商机推进节奏`,
      run: () => {
        milestoneRef.value?.showOverdue();
        scrollTo('opp-milestones');
      }
    });
  }
  const expired = expiredCerts();
  if (expired.length) {
    list.push({
      key: 'expired',
      text: `过期认证 ${expired.length} 张（${expired.map(c => partnerName(c.partnerId)).join('、')}），权益应暂停并尽快续期`,
      run: () => {
        certRef.value?.showExpired();
        scrollTo('opp-certs');
      }
    });
  }
  const expiring = odb.certs.filter(isCertExpiringSoon);
  if (expiring.length) {
    list.push({
      key: 'expiring',
      text: `临期认证 ${expiring.length} 张（${expiring.map(c => partnerName(c.partnerId)).join('、')}），${CERT_EXPIRING_DAYS} 天内到期，提前启动续期`,
      run: () => {
        certRef.value?.showExpiring();
        scrollTo('opp-certs');
      }
    });
  }
  return list;
});
</script>

<template>
  <PvPage
    title="联合商机与生态协同"
    desc="线索转化 + 商机漏斗与加权管道 + 联合方案分成审批 + 推进里程碑 + 赢单丢单复盘 + 生态认证权益；阶段概率与分成上限统一口径。"
  >
    <template #actions>
      <NSpace>
        <NButton @click="modalsRef?.openSolution()">＋ 联合方案</NButton>
        <NButton type="primary" @click="modalsRef?.openCreate()">＋ 报备商机</NButton>
      </NSpace>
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

    <NAlert type="info" title="为什么盯加权管道、分成上限与复盘">
      加权期望金额 = 预计金额 × 阶段概率，阶段概率固定不允许手填，管道才能横向比较；伙伴分成设上限，
      防止联合方案把利润过度让渡；赢单/丢单都必须带复盘，丢单的经验同样是资产。历史超限与缺复盘保留留痕作整改对象，
      新建与关闭入口已按口径拦截。
    </NAlert>

    <NAlert v-if="healthIssues.length" type="warning" :title="`商机健康巡检 · ${healthIssues.length} 项需关注`">
      <div v-for="x in healthIssues" :key="x.key" class="issue-row">
        <span>{{ x.text }}</span>
        <NButton size="tiny" quaternary type="primary" @click="x.run()">定位</NButton>
      </div>
    </NAlert>
    <NAlert v-else type="success" title="商机健康巡检">
      当前无分成超限、缺复盘、逾期里程碑与过期/临期认证，管道与生态权益均在口径内。
    </NAlert>

    <section id="opp-table" class="panel">
      <!-- 20261226-chenweihua：口径说明收成标题后的疑问号（与页头 desc 同款），检索条与标题同排靠右 -->
      <div class="p-head">
        <h3 class="p-title">商机主表（{{ filteredOpps.length }} / {{ odb.opps.length }} 个）</h3>
        <NTooltip trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '420px' }">
          <template #trigger>
            <NIcon class="p-help" :size="15" :component="HelpCircleOutline" />
          </template>
          推进只能沿 线索→已验证→方案中→商务中 前进；赢单/丢单走关闭并强制复盘。加权金额 = 预计金额 × 阶段概率，
          关闭商机不计入管道。
        </NTooltip>
        <div class="toolbar">
          <NInput
            :value="keyword"
            placeholder="搜索商机 / 编号 / 客户"
            clearable
            class="kw"
            @update:value="(v: string) => (keyword = v)"
          />
          <NSelect
            :value="stageFilter"
            :options="stageOptions"
            placeholder="阶段"
            clearable
            class="sel"
            @update:value="(v: string | null) => (stageFilter = v)"
          />
          <NSelect
            :value="partnerFilter"
            :options="partnerOptions"
            placeholder="伙伴"
            clearable
            filterable
            class="sel"
            @update:value="(v: string | null) => (partnerFilter = v)"
          />
        </div>
      </div>
      <NDataTable
        size="small"
        :bordered="false"
        striped
        :columns="columns"
        :data="filteredOpps"
        :row-key="(o: Opportunity) => o.id"
        :pagination="{ pageSize: 10 }"
        :scroll-x="1250"
        :max-height="460"
      />
    </section>

    <NGrid cols="1 m:2" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi>
        <PvOppFunnel id="opp-funnel" />
      </NGi>
      <NGi>
        <PvLeadPanel id="opp-leads" />
      </NGi>
    </NGrid>

    <PvSolutionPanel id="opp-solutions" ref="solutionRef" />
    <PvMilestonePanel id="opp-milestones" ref="milestoneRef" />
    <PvEcoCertPanel id="opp-certs" ref="certRef" />
    <PvOppModals ref="modalsRef" />
  </PvPage>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题行——标题 + 疑问号口径说明 + 检索条同排靠右；放不下时检索条折行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.p-title {
  flex: 0 0 auto;
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.p-help {
  flex: 0 0 auto;
  color: var(--pv-faint);
  cursor: help;
  transition: color 0.15s;
}
.p-help:hover {
  color: var(--pv-primary);
}
.toolbar {
  display: flex;
  gap: 8px;
  margin-left: auto;
}
.kw {
  width: 260px;
}
.sel {
  width: 150px;
}
.issue-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 0;
  font-size: 13px;
  line-height: 1.6;
}
:deep(.p-name) {
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.p-sub) {
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.strong) {
  font-weight: 600;
  color: var(--pv-primary);
}
:deep(.op-cell) {
  display: flex;
  gap: 2px;
}
:deep(.muted) {
  color: var(--pv-faint);
}
</style>

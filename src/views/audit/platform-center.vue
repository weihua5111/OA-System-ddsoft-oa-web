<script setup lang="ts">
// 20261225-chenweihua：GRC 平台运营中心（W36-01~12，R4 运营支撑）：报告中心、管理建议书/提示函台账、巡检风险单、整改考核、全平台搜索。
// 依赖：api-grc.ts（/platform/report-center、/letter、/patrol/ticket、/appraise/eval）；被依赖：GRC 驾驶舱待办入口。
// 约束：状态一律中文映射；动作按钮只对合法前置状态可用（服务端亦校验）；发布/发函/派单/核实/关闭为写操作并留痕。
import { computed, h, onMounted, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NSpin, NTabPane, NTabs } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PanelCard from './components/PanelCard.vue';
import LightTag from './components/LightTag.vue';
import AiAdvice from './components/AiAdvice.vue';
import { grcApi } from './api-grc';
import { errText, toastOk } from './feedback';
import type { AiAdviceData, AppraiseRow, LetterRow, PatrolTicket, ReportRow } from './types-grc';

const loading = ref(false);
const err = ref('');
const reports = ref<ReportRow[]>([]);
const letters = ref<LetterRow[]>([]);
const tickets = ref<PatrolTicket[]>([]);
const appraises = ref<AppraiseRow[]>([]);
const busy = ref('');
const tab = ref('reports');
const keyword = ref('');

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [r, l, t, a] = await Promise.all([
      grcApi.platform.reports(),
      grcApi.platform.letters(),
      grcApi.platform.tickets(),
      grcApi.platform.appraises()
    ]);
    reports.value = r;
    letters.value = l;
    tickets.value = t;
    appraises.value = a;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const REPORT_STATUS: Record<ReportRow['status'], { text: string; tone: 'neutral' | 'info' | 'green' }> = {
  DRAFT: { text: '草稿', tone: 'neutral' },
  REVIEW: { text: '审阅中', tone: 'info' },
  PUBLISHED: { text: '已发布', tone: 'green' }
};
const LETTER_STATUS: Record<LetterRow['status'], { text: string; tone: 'neutral' | 'info' | 'yellow' | 'green' }> = {
  DRAFT: { text: '草稿', tone: 'neutral' },
  SENT: { text: '已发出', tone: 'info' },
  SIGNED: { text: '已签收', tone: 'info' },
  FEEDBACK: { text: '已反馈', tone: 'yellow' },
  CLOSED: { text: '已关闭', tone: 'green' }
};
const TICKET_STATUS: Record<PatrolTicket['status'], { text: string; tone: 'neutral' | 'info' | 'yellow' | 'green' }> = {
  OPEN: { text: '待派单', tone: 'neutral' },
  ASSIGNED: { text: '已派单', tone: 'info' },
  HANDLING: { text: '处理中', tone: 'yellow' },
  VERIFIED: { text: '已核实', tone: 'info' },
  CLOSED: { text: '已关闭', tone: 'green' }
};
const APPRAISE_STATUS: Record<AppraiseRow['status'], { text: string; tone: 'neutral' | 'info' | 'yellow' | 'green' }> =
  {
    SELF_REVIEWING: { text: '自评中', tone: 'neutral' },
    SUPERIOR_REVIEWING: { text: '上级评价中', tone: 'info' },
    REVIEWED: { text: '已评定', tone: 'yellow' },
    PUBLISHED: { text: '已发布', tone: 'green' }
  };

const SEV_TONE: Record<PatrolTicket['severity'], 'red' | 'yellow' | 'neutral'> = {
  HIGH: 'red',
  MID: 'yellow',
  LOW: 'neutral'
};
const SEV_TEXT: Record<PatrolTicket['severity'], string> = { HIGH: '高', MID: '中', LOW: '低' };
function sevText(s: PatrolTicket['severity']): string {
  return SEV_TEXT[s];
}
function sevTone(s: PatrolTicket['severity']): 'red' | 'yellow' | 'neutral' {
  return SEV_TONE[s];
}
function letterNextLabel(s: LetterRow['status']): string {
  if (s === 'SENT') return '登记签收';
  if (s === 'SIGNED') return '登记反馈';
  return '关闭提示函';
}
function appraiseGradeTone(g: string): 'green' | 'info' | 'yellow' {
  if (g.startsWith('A')) return 'green';
  if (g.startsWith('B')) return 'info';
  return 'yellow';
}

// eslint-disable-next-line max-params -- 统一动作包装器（key、请求、成功提示、兜底文案），仅本页使用
async function act(key: string, fn: () => Promise<unknown>, okText: string, fallback: string): Promise<void> {
  if (busy.value) return;
  busy.value = key;
  try {
    await fn();
    toastOk(okText);
  } catch (e) {
    err.value = errText(e, fallback);
  } finally {
    busy.value = '';
  }
}

const reportCols = computed(() => [
  { title: '编号', key: 'no', width: 128 },
  {
    title: '报告标题',
    key: 'title',
    minWidth: 230,
    render: (r: ReportRow) =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'c-org' }, r.title),
        h('span', { class: 'c-sub' }, `${r.type} · ${r.period}`)
      ])
  },
  { title: '数据权限范围', key: 'authScope', minWidth: 150, ellipsis: { tooltip: true } },
  { title: '生成计划', key: 'schedule', minWidth: 130, ellipsis: { tooltip: true } },
  { title: '责任人', key: 'owner', width: 90 },
  { title: '更新时间', key: 'updatedAt', width: 160 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: ReportRow) => h(LightTag, { tone: REPORT_STATUS[r.status].tone, text: REPORT_STATUS[r.status].text })
  },
  {
    title: '操作',
    key: 'op',
    width: 96,
    fixed: 'right' as const,
    render: (r: ReportRow) =>
      r.status === 'PUBLISHED'
        ? h('span', { class: 'c-sub' }, '已发布')
        : h(
            NButton,
            {
              size: 'tiny',
              type: 'primary',
              loading: busy.value === `rep-${r.id}`,
              onClick: () =>
                act(
                  `rep-${r.id}`,
                  () => grcApi.platform.publishReport(r.id),
                  '报告已发布（按路由范围授权可见）',
                  '发布失败'
                )
            },
            () => '发布'
          )
  }
]);

const letterCols = computed(() => [
  { title: '编号', key: 'no', width: 128 },
  { title: '收函单位', key: 'targetOrg', minWidth: 150, ellipsis: { tooltip: true } },
  { title: '事项', key: 'subject', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '来源', key: 'sourceType', width: 110 },
  { title: '反馈截止', key: 'deadline', width: 110 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: LetterRow) => h(LightTag, { tone: LETTER_STATUS[r.status].tone, text: LETTER_STATUS[r.status].text })
  },
  {
    title: '操作',
    key: 'op',
    width: 120,
    fixed: 'right' as const,
    render: (r: LetterRow) => {
      if (r.status === 'DRAFT') {
        return h(
          NButton,
          {
            size: 'tiny',
            type: 'primary',
            loading: busy.value === `let-${r.id}`,
            onClick: () => act(`let-${r.id}`, () => grcApi.platform.sendLetter(r.id), '提示函已发出', '发函失败')
          },
          () => '发出'
        );
      }
      if (r.status === 'CLOSED') return h('span', { class: 'c-sub' }, '已闭环');
      return h(
        NButton,
        {
          size: 'tiny',
          secondary: true,
          loading: busy.value === `let-${r.id}`,
          onClick: () => act(`let-${r.id}`, () => grcApi.platform.advanceLetter(r.id), '状态已推进', '推进失败')
        },
        () => letterNextLabel(r.status)
      );
    }
  }
]);

const ticketCols = computed(() => [
  { title: '单号', key: 'no', width: 128 },
  {
    title: '规则 / 命中对象',
    key: 'ruleName',
    minWidth: 220,
    render: (r: PatrolTicket) =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'c-org' }, r.ruleName),
        h('span', { class: 'c-sub' }, r.target)
      ])
  },
  {
    title: '影响',
    key: 'severity',
    width: 74,
    render: (r: PatrolTicket) => h(LightTag, { tone: sevTone(r.severity), text: sevText(r.severity) })
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: PatrolTicket) =>
      h('div', { class: 'cell-main' }, [
        h(LightTag, { tone: TICKET_STATUS[r.status].tone, text: TICKET_STATUS[r.status].text }),
        r.autoClosed ? h('span', { class: 'c-sub' }, '自动闭环') : null
      ])
  },
  { title: '处置建议', key: 'suggestion', minWidth: 210, ellipsis: { tooltip: true } },
  { title: '最近运行', key: 'runAt', width: 160 },
  {
    title: '操作',
    key: 'op',
    width: 150,
    fixed: 'right' as const,
    render: (r: PatrolTicket) => {
      if (r.status === 'OPEN') {
        return h(
          NButton,
          {
            size: 'tiny',
            type: 'primary',
            loading: busy.value === `tk-${r.id}`,
            onClick: () => act(`tk-${r.id}`, () => grcApi.platform.dispatchTicket(r.id), '已派单给责任人', '派单失败')
          },
          () => '派单'
        );
      }
      if (r.status === 'ASSIGNED' || r.status === 'HANDLING') {
        return h(
          NButton,
          {
            size: 'tiny',
            secondary: true,
            loading: busy.value === `tk-${r.id}`,
            onClick: () => act(`tk-${r.id}`, () => grcApi.platform.verifyTicket(r.id), '已核实处置结果', '核实失败')
          },
          () => '核实'
        );
      }
      if (r.status === 'VERIFIED') {
        return h(
          NButton,
          {
            size: 'tiny',
            type: 'primary',
            loading: busy.value === `tk-${r.id}`,
            onClick: () => act(`tk-${r.id}`, () => grcApi.platform.closeTicket(r.id), '风险单已关闭', '关闭失败')
          },
          () => '关闭'
        );
      }
      return h('span', { class: 'c-sub' }, r.autoClosed ? '规则自动闭环' : '已关闭');
    }
  }
]);

const appraiseCols = computed(() => [
  { title: '被考核单位', key: 'orgName', minWidth: 200 },
  {
    title: '自评 / 上级 / 最终',
    key: 'score',
    width: 180,
    render: (r: AppraiseRow) => h('span', { class: 'num' }, `${r.selfScore} / ${r.superiorScore} / ${r.finalScore}`)
  },
  {
    title: '等级',
    key: 'grade',
    width: 84,
    render: (r: AppraiseRow) =>
      h(LightTag, {
        tone: appraiseGradeTone(r.grade),
        text: r.grade
      })
  },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: (r: AppraiseRow) =>
      h(LightTag, { tone: APPRAISE_STATUS[r.status].tone, text: APPRAISE_STATUS[r.status].text })
  }
]);

const searchHits = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return [];
  const hits: Array<{ type: string; title: string; sub: string }> = [];
  reports.value.forEach(r => {
    if (`${r.title} ${r.type} ${r.no}`.toLowerCase().includes(kw))
      hits.push({ type: '报告', title: r.title, sub: `${r.no} · ${REPORT_STATUS[r.status].text}` });
  });
  letters.value.forEach(l => {
    if (`${l.subject} ${l.targetOrg} ${l.no}`.toLowerCase().includes(kw))
      hits.push({
        type: '提示函',
        title: l.subject,
        sub: `${l.no} · ${l.targetOrg} · ${LETTER_STATUS[l.status].text}`
      });
  });
  tickets.value.forEach(t => {
    if (`${t.ruleName} ${t.target} ${t.no}`.toLowerCase().includes(kw))
      hits.push({ type: '巡检单', title: t.ruleName, sub: `${t.no} · ${t.target}` });
  });
  appraises.value.forEach(a => {
    if (a.orgName.toLowerCase().includes(kw))
      hits.push({ type: '考核', title: a.orgName, sub: `${a.grade} · ${APPRAISE_STATUS[a.status].text}` });
  });
  return hits;
});

const counts = computed(() => ({
  pendingPublish: reports.value.filter(r => r.status !== 'PUBLISHED').length,
  openLetters: letters.value.filter(l => l.status !== 'CLOSED' && l.status !== 'DRAFT').length,
  openTickets: tickets.value.filter(t => t.status !== 'CLOSED').length,
  autoClosed: tickets.value.filter(t => t.autoClosed).length
}));

const advice = computed<AiAdviceData>(() => ({
  title: '平台运营解读',
  text:
    `报告中心 ${reports.value.length} 份（待发布 ${counts.value.pendingPublish} 份）；提示函 ${letters.value.length} 封（在办 ${counts.value.openLetters} 封）；` +
    `巡检风险单 ${tickets.value.length} 张（在办 ${counts.value.openTickets} 张，其中规则自动闭环 ${counts.value.autoClosed} 张）；整改考核 ${appraises.value.length} 家。` +
    `建议按"提示函反馈截止日"排序推进签收与反馈，再处理待派单的巡检风险单（建议，需人工确认）。`,
  basis: [
    '报告可见范围按组织路由 + 数据权限计算（authScope）',
    '提示函/风险单状态机：草稿→发出→签收→反馈→关闭；待派单→已派单→处理中→已核实→已关闭',
    '巡检规则自动闭环标记由规则执行器写回'
  ],
  confidence: 0.88,
  mode: '规则取数 + 模板生成 · 演示口径'
}));
</script>

<template>
  <AuditPage
    title="平台运营中心"
    desc="管理报告与建议书 · 提示函台账 · 巡检风险单 · 整改考核 · 全平台搜索（v1 范围：报告/提示函/巡检/考核）"
  >
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !reports.length">
      <PanelCard title="运营总览" extra="各对象状态统计与驾驶舱同源">
        <div class="kpis">
          <div class="kpi">
            <span class="kpi-k">报告待发布</span>
            <b class="kpi-v">{{ counts.pendingPublish }}</b>
            <span class="kpi-s">共 {{ reports.length }} 份</span>
          </div>
          <div class="kpi">
            <span class="kpi-k">提示函在办</span>
            <b class="kpi-v">{{ counts.openLetters }}</b>
            <span class="kpi-s">共 {{ letters.length }} 封</span>
          </div>
          <div class="kpi">
            <span class="kpi-k">巡检单在办</span>
            <b class="kpi-v">{{ counts.openTickets }}</b>
            <span class="kpi-s">自动闭环 {{ counts.autoClosed }} 张</span>
          </div>
          <div class="kpi">
            <span class="kpi-k">整改考核单位</span>
            <b class="kpi-v">{{ appraises.length }}</b>
            <span class="kpi-s">自评→上级→评定→发布</span>
          </div>
        </div>
      </PanelCard>

      <PanelCard title="运营作业台">
        <NTabs v-model:value="tab" type="line" size="small" animated>
          <NTabPane name="reports" :tab="`报告中心（${reports.length}）`">
            <NDataTable
              :columns="reportCols"
              :data="reports"
              :bordered="false"
              size="small"
              :max-height="560"
              :row-key="(r: ReportRow) => r.id"
              :scroll-x="1180"
            >
              <template #empty>
                <NEmpty description="暂无数据" size="small" />
              </template>
            </NDataTable>
          </NTabPane>
          <NTabPane name="letters" :tab="`提示函台账（${letters.length}）`">
            <NDataTable
              :columns="letterCols"
              :data="letters"
              :bordered="false"
              size="small"
              :max-height="560"
              :row-key="(r: LetterRow) => r.id"
              :scroll-x="1040"
            >
              <template #empty>
                <NEmpty description="暂无数据" size="small" />
              </template>
            </NDataTable>
          </NTabPane>
          <NTabPane name="tickets" :tab="`巡检风险单（${tickets.length}）`">
            <NDataTable
              :columns="ticketCols"
              :data="tickets"
              :bordered="false"
              size="small"
              :max-height="560"
              :row-key="(r: PatrolTicket) => r.id"
              :scroll-x="1120"
            >
              <template #empty>
                <NEmpty description="暂无数据" size="small" />
              </template>
            </NDataTable>
          </NTabPane>
          <NTabPane name="appraise" :tab="`整改考核（${appraises.length}）`">
            <NDataTable
              :columns="appraiseCols"
              :data="appraises"
              :bordered="false"
              size="small"
              :max-height="560"
              :row-key="(r: AppraiseRow) => r.id"
              :scroll-x="640"
            >
              <template #empty>
                <NEmpty description="暂无数据" size="small" />
              </template>
            </NDataTable>
          </NTabPane>
          <NTabPane name="search" tab="全平台搜索">
            <div class="search">
              <NInput
                v-model:value="keyword"
                size="small"
                clearable
                placeholder="输入关键词：报告标题 / 提示函事项 / 巡检规则 / 被考核单位"
              />
              <div class="search-hint">
                v1 搜索范围：报告中心、提示函、巡检风险单、整改考核；返回 {{ searchHits.length }} 条（按当前权限过滤）
              </div>
              <div class="hits">
                <div v-for="(hit, i) in searchHits" :key="i" class="hit">
                  <LightTag tone="info" :text="hit.type" />
                  <span class="hit-main">
                    <b class="hit-title">{{ hit.title }}</b>
                    <span class="hit-sub">{{ hit.sub }}</span>
                  </span>
                </div>
                <div v-if="keyword && !searchHits.length" class="empty">
                  未找到匹配项（请更换关键词或切换到演示数据）
                </div>
              </div>
            </div>
          </NTabPane>
        </NTabs>
      </PanelCard>

      <AiAdvice :advice="advice" />
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.kpi {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.kpi-k {
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi-v {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.25;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-s {
  font-size: 12px;
  color: var(--pv-muted);
}
.search {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.search-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
.hits {
  display: flex;
  flex-direction: column;
}
.hit {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.hit:last-child {
  border-bottom: 0;
}
.hit-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.hit-title {
  font-size: 13px;
  color: var(--pv-text);
}
.hit-sub {
  font-size: 12px;
  color: var(--pv-muted);
}
.empty {
  padding: 20px 12px;
  text-align: center;
  font-size: 12px;
  color: var(--pv-muted);
}
:deep(.n-data-table) {
  background: var(--pv-surface);
  border-radius: var(--pv-radius);
  overflow: hidden;
}
:deep(.n-data-table__pagination) {
  padding: 12px 16px;
  border-top: 1px solid var(--pv-border-soft);
}
:deep(.cell-main) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}
:deep(.c-org) {
  overflow: hidden;
  max-width: 100%;
  font-size: 13px;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
:deep(.c-sub) {
  overflow: hidden;
  max-width: 100%;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
</style>

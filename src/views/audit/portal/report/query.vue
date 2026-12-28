<script setup lang="ts">
// 20261225-chenweihua：FE-W07-04 举报进度查询。
// 凭查询码 + 4 位验证码查询工单进度时间轴（已受理/初核/立案/调查/反馈）；
// 错误查询码给出中文提示，页面列出演示查询码供试用。数据出口：fraudCoreApi.report。
import { defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NRadio, NRadioGroup, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../../components/AuditPage.vue';
import PageAiAdvice from '../../components/PageAiAdvice.vue';
import GapAReadonlyBadge from '../../components/gap/GapAReadonlyBadge.vue';
import PanelCard from '../../components/PanelCard.vue';
import { fraudCoreApi } from '../../api/fraud-core-ext-api';
import { errText, toastError, toastOk } from '../../feedback';
import { downloadCsv, fileStamp } from '../../demo/ext/depth-C07';
import type { FraudCase, FraudInvestigation, FraudTicket, TicketStatus } from '../../demo/ext/fraud-core';
import { AUDIT_EXPORT_PAGE_SIZE } from '../../constants/pagination';
import AuditFilterBar from '../../components/AuditFilterBar.vue';

defineOptions({ name: 'PortalReportQuery' });

const loading = ref(false);
const err = ref('');
const codes = ref<string[]>([]);
const categories = ref<string[]>([]);
const ticket = ref<FraudTicket | null>(null);

const form = reactive({ queryCode: '', captcha: '' });
const CAPTCHA_CODE = '7391';

// C07：演示环境条件查询（正式环境门户仅允许查询码查询，条件检索为内控工作台能力）
const mode = ref<'code' | 'condition'>('code');
const cond = reactive({ category: null as string | null, status: null as TicketStatus | null, keyword: '' });
const condLoading = ref(false);
const condSearched = ref(false);
const condRows = ref<FraudTicket[]>([]);
const relatedInvestigations = ref<FraudInvestigation[]>([]);
const relatedCases = ref<FraudCase[]>([]);

const STATUS_MAP: Record<TicketStatus, { label: string; type: 'default' | 'info' | 'warning' | 'success' | 'error' }> =
  {
    PENDING: { label: '待受理', type: 'default' },
    ACCEPTED: { label: '已受理', type: 'info' },
    INITIAL: { label: '初核中', type: 'warning' },
    FILED: { label: '已立案', type: 'info' },
    INVESTIGATING: { label: '调查中', type: 'warning' },
    FEEDBACK: { label: '已反馈', type: 'success' },
    CLOSED: { label: '已办结', type: 'success' },
    REJECTED: { label: '已退回', type: 'error' }
  };

async function loadCodes(): Promise<void> {
  try {
    const [demoCodes, cats] = await Promise.all([
      fraudCoreApi.report.demoCodes(),
      fraudCoreApi.ticket.categories().catch(() => [] as string[])
    ]);
    codes.value = demoCodes;
    categories.value = cats;
  } catch {
    codes.value = [];
  }
}

onMounted(loadCodes);

const statusOptions = (Object.keys(STATUS_MAP) as TicketStatus[]).map(v => ({
  label: STATUS_MAP[v].label,
  value: v
}));

async function loadRelated(ticketCode: string, category: string): Promise<void> {
  relatedInvestigations.value = [];
  relatedCases.value = [];
  try {
    const invPage = await fraudCoreApi.investigation.page({ keyword: ticketCode, pageNum: 1, pageSize: 20 });
    relatedInvestigations.value = invPage.rows || [];
  } catch {
    relatedInvestigations.value = [];
  }
  try {
    const casePage = await fraudCoreApi.case.page({ keyword: category, pageNum: 1, pageSize: 10 });
    relatedCases.value = (casePage.rows || []).slice(0, 5);
  } catch {
    relatedCases.value = [];
  }
}

async function searchByCondition(): Promise<void> {
  condLoading.value = true;
  err.value = '';
  try {
    const page = await fraudCoreApi.ticket.page({
      category: cond.category,
      status: cond.status,
      keyword: cond.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    condRows.value = page.rows || [];
    condSearched.value = true;
  } catch (e) {
    err.value = errText(e, '条件查询失败，请稍后重试');
    condRows.value = [];
  } finally {
    condLoading.value = false;
  }
}

function exportCondCsv(): void {
  if (!condRows.value.length) {
    toastError('当前条件检索无结果可导出，请先检索');
    return;
  }
  downloadCsv(
    `举报工单条件检索_${fileStamp()}.csv`,
    ['工单编号', '分类', '被举报对象', '事发单位', '状态', '紧急程度', '受理日期'],
    condRows.value.map(t => [
      t.code,
      t.category,
      t.targetName,
      t.targetUnit,
      STATUS_MAP[t.status].label,
      t.urgency || '',
      t.acceptDate || ''
    ])
  );
  toastOk(`已导出 ${condRows.value.length} 条检索结果（CSV，内控视角）`);
}

async function drillTicket(row: FraudTicket): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const detail = await fraudCoreApi.ticket.detail(row.id);
    ticket.value = detail;
    await loadRelated(detail.code, detail.category);
  } catch (e) {
    toastError(e);
  } finally {
    loading.value = false;
  }
}

const condColumns = [
  { title: '工单编号', key: 'code', width: 130, render: (t: FraudTicket) => h('span', { class: 'mono' }, t.code) },
  { title: '分类', key: 'category', width: 120, render: (t: FraudTicket) => t.category },
  { title: '被举报对象', key: 'targetName', render: (t: FraudTicket) => t.targetName },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (t: FraudTicket) =>
      h(NTag, { size: 'tiny', bordered: false, type: STATUS_MAP[t.status].type }, () => STATUS_MAP[t.status].label)
  },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (t: FraudTicket) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => drillTicket(t) }, () => '下钻进度')
  }
];

async function query(): Promise<void> {
  if (!form.queryCode.trim()) {
    toastError('请输入查询码');
    return;
  }
  if (form.captcha.trim().length !== 4) {
    toastError('请输入 4 位验证码');
    return;
  }
  if (form.captcha.trim() !== CAPTCHA_CODE) {
    toastError('验证码不正确，请按右侧字符输入');
    return;
  }
  loading.value = true;
  err.value = '';
  ticket.value = null;
  try {
    const res = await fraudCoreApi.report.query(form.queryCode.trim());
    ticket.value = res;
    await loadRelated(res.code, res.category);
  } catch (e) {
    err.value = errText(e, '查询码不存在或已被注销，请核对后重试');
  } finally {
    loading.value = false;
  }
}

function fillCode(code: string): void {
  form.queryCode = code;
  ticket.value = null;
  err.value = '';
}
</script>

<template>
  <AuditPage title="举报进度查询" desc="凭举报受理回执上的查询码跟踪工单办理进度；查询过程不展示举报人身份信息">
    <PageAiAdvice page-key="portal/report/query" />
    <!-- 20261227 L2-A：举报进度公开查询为只读视图，不做假表单 -->
    <GapAReadonlyBadge
      block
      label="只读查询"
      reason="本页为举报处理进度公开查询入口，凭查询编号与验证码检索工单，或按类别/状态/关键词条件查询，仅展示工单、调查与案件关联信息；本页不提供新增、编辑、删除等维护入口，也没有提交、关闭、作废等状态流转操作，故不存在二次确认场景。"
    />
    <PanelCard title="查询条件">
      <NRadioGroup v-model:value="mode" size="small" class="mode-group">
        <NRadio value="code">查询码查询（举报人本渠道）</NRadio>
        <NRadio value="condition">条件检索（演示/内控视角）</NRadio>
      </NRadioGroup>

      <template v-if="mode === 'code'">
        <AuditFilterBar class="query-line">
          <NInput
            v-model:value="form.queryCode"
            size="small"
            placeholder="查询码，如 JB-2026-000123"
            clearable
            style="width: 240px"
            @keyup.enter="query"
          />
          <div class="captcha-line">
            <div class="captcha-box">{{ CAPTCHA_CODE }}</div>
            <NInput
              v-model:value="form.captcha"
              size="small"
              maxlength="4"
              placeholder="4 位验证码"
              style="width: 150px"
            />
          </div>
          <NButton size="small" type="primary" :loading="loading" @click="query">查询</NButton>
        </AuditFilterBar>
        <div class="demo-codes">
          <span class="demo-label">演示查询码：</span>
          <button v-for="c in codes" :key="c" class="code-chip" @click="fillCode(c)">{{ c }}</button>
        </div>
      </template>

      <template v-else>
        <AuditFilterBar class="query-line">
          <NSelect
            v-model:value="cond.category"
            size="small"
            placeholder="举报分类"
            clearable
            filterable
            :options="categories.map(c => ({ label: c, value: c }))"
            style="width: 170px"
          />
          <NSelect
            v-model:value="cond.status"
            size="small"
            placeholder="办理状态"
            clearable
            :options="statusOptions"
            style="width: 140px"
          />
          <NInput
            v-model:value="cond.keyword"
            size="small"
            placeholder="工单编号 / 对象 / 事项关键词"
            clearable
            style="width: 240px"
            @keyup.enter="searchByCondition"
          />
          <NButton size="small" type="primary" :loading="condLoading" @click="searchByCondition">检索</NButton>
          <NButton size="small" :disabled="!condRows.length" @click="exportCondCsv">导出结果 CSV</NButton>
        </AuditFilterBar>
        <NDataTable
          class="dt portal-th-compact"
          :columns="condColumns"
          :data="condRows"
          :loading="condLoading"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty
              :description="condSearched ? '没有符合条件的演示工单' : '设置条件后点击检索，或直接检索全部演示工单'"
              size="small"
            />
          </template>
        </NDataTable>
      </template>

      <div v-if="err" class="err">{{ err }}</div>
    </PanelCard>

    <NSpin :show="loading">
      <PanelCard v-if="ticket" :title="`工单进度 ${ticket.code}`">
        <div class="head-row">
          <div class="head-meta">
            <NTag size="small" :bordered="false" :type="STATUS_MAP[ticket.status].type">
              {{ STATUS_MAP[ticket.status].label }}
            </NTag>
            <span>分类：{{ ticket.category }}</span>
            <span>被举报对象：{{ ticket.targetName }}</span>
            <span>事发单位：{{ ticket.targetUnit }}</span>
          </div>
        </div>

        <div v-if="ticket.timeline.length" class="timeline">
          <div v-for="(t, i) in ticket.timeline" :key="i" class="tl-item">
            <div class="tl-dot" :class="{ last: i === ticket.timeline.length - 1 }"></div>
            <div class="tl-body">
              <div class="tl-head">
                <span class="tl-stage">{{ t.stage }}</span>
                <span class="tl-time">{{ t.at }}</span>
              </div>
              <div class="tl-note">{{ t.note }}</div>
              <div class="tl-by">经办人：{{ t.by }}</div>
            </div>
          </div>
        </div>
        <NEmpty v-else description="暂无进度记录" size="small" />

        <div v-if="ticket.conclusion" class="d-block">
          <label>调查结论</label>
          <p>{{ ticket.conclusion }}</p>
        </div>
        <div v-if="ticket.feedback" class="d-block">
          <label>反馈意见</label>
          <p>{{ ticket.feedback }}</p>
        </div>

        <div class="d-block">
          <label>关联调查项目（按工单编号关联，{{ relatedInvestigations.length }}）</label>
          <div v-if="relatedInvestigations.length" class="rel-mini">
            <div v-for="inv in relatedInvestigations" :key="inv.id" class="rel-mini-row">
              <span class="mono">{{ inv.code }}</span>
              <span>{{ inv.name }}</span>
              <NTag size="tiny" :bordered="false">{{ inv.stage }}</NTag>
              <span class="muted">{{ inv.leader }} · 取证 {{ inv.evidenceCount }} 份</span>
            </div>
          </div>
          <NEmpty v-else description="暂无按该工单编号关联的调查项目" size="small" />
        </div>

        <div class="d-block">
          <label>同分类警示教育案例（参考，{{ relatedCases.length }}）</label>
          <div v-if="relatedCases.length" class="rel-mini">
            <div v-for="c in relatedCases" :key="c.id" class="rel-mini-row">
              <span class="mono">{{ c.code }}</span>
              <span>{{ c.title }}</span>
              <span class="muted">{{ c.industry }} · {{ c.year }}</span>
            </div>
          </div>
          <NEmpty v-else description="暂无同分类参考案例" size="small" />
        </div>
      </PanelCard>

      <PanelCard v-else-if="!loading && !err" title="查询结果">
        <NEmpty description="输入查询码与验证码后，在此查看工单办理进度" size="small" />
      </PanelCard>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.mode-group {
  margin-bottom: 12px;
}
.query-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.dt :deep(.n-data-table-td) {
  padding: 8px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.rel-mini {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.rel-mini-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
}
.rel-mini-row .muted {
  color: var(--pv-muted);
  font-size: 11px;
}
.captcha-line {
  display: flex;
  align-items: center;
  gap: 10px;
}
.captcha-box {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 32px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 4px;
  color: var(--pv-text);
}
.demo-codes {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}
.demo-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.code-chip {
  padding: 4px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-primary);
  font-size: 12px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  cursor: pointer;
}
.code-chip:hover {
  background: var(--pv-fill);
}
.err {
  margin-top: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.head-row {
  margin-bottom: 16px;
}
.head-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.tl-item {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr);
  gap: 12px;
}
.tl-dot {
  width: 10px;
  height: 10px;
  margin-top: 4px;
  border-radius: 50%;
  background: var(--pv-primary);
}
.tl-dot.last {
  background: var(--pv-success);
}
.tl-body {
  min-width: 0;
}
.tl-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.tl-stage {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.tl-time {
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.tl-note {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.tl-by {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.d-block {
  margin-top: 16px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
</style>

<script setup lang="ts">
// 20261225-chenweihua：FE-W37-03 监督评价与三年全覆盖。
// 三类评价 Tab（单位自评 / 上级抽查 / 外部审计协同）；自评批准与备案；抽查问题样本；
// 三年全覆盖矩阵（2025/2026/2027，超期标红）；外部审计导入缺陷；履职考核与责任约谈。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSpin,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import { useGapAForm } from '../components/gap/gapA-kit';
import AuditPage from '../components/AuditPage.vue';
import AuditGlyph from '../components/AuditGlyph.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { icsCoreApi } from '../api/ics-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportRowsAuto } from '../demo/ext/depth-C11';
import type { Appraise, CoverageRow, EvalRow, Interview } from '../demo/ext/ics-core';

defineOptions({ name: 'IcsEvaluate' });

const loading = ref(false);
const err = ref('');
const activeTab = ref('self');
const evals = ref<EvalRow[]>([]);
const coverage = ref<CoverageRow[]>([]);
const appraises = ref<Appraise[]>([]);
const interviews = ref<Interview[]>([]);

const selfEvals = computed(() => evals.value.filter(e => e.type === 'SELF'));
const spotEvals = computed(() => evals.value.filter(e => e.type === 'SPOT'));
const extEvals = computed(() => evals.value.filter(e => e.type === 'EXTERNAL'));

const statusTone = (s: string): 'green' | 'yellow' | 'red' | 'neutral' => {
  if (s === '已备案') return 'green';
  if (s === '待批准') return 'yellow';
  if (s === '退回') return 'red';
  return 'neutral';
};
const gradeTone = (g: string): 'green' | 'yellow' | 'red' | 'neutral' | 'info' => {
  if (g === 'A') return 'green';
  if (g === 'B') return 'info';
  if (g === 'C') return 'yellow';
  if (g === 'D') return 'red';
  return 'neutral';
};

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [ev, cov, ap, iv] = await Promise.all([
      icsCoreApi.eval.list(),
      icsCoreApi.coverage(),
      icsCoreApi.appraise.list(),
      icsCoreApi.appraise.interviews()
    ]);
    evals.value = ev;
    coverage.value = cov;
    appraises.value = ap;
    interviews.value = iv;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

const C11_TITLE_MAP = {
  id: '编号',
  code: '评价编号',
  title: '评价事项',
  org: '单位',
  type: '评价类型',
  status: '状态',
  grade: '评级',
  period: '评价期间',
  score: '得分',
  reportNo: '报告编号',
  fileNo: '回执编号',
  submittedAt: '报送时间',
  approvedAt: '批准时间',
  approver: '批准人',
  meetingNo: '会议编号',
  remark: '备注',
  issueCount: '问题数',
  year: '年度',
  covered: '是否覆盖',
  planDate: '计划时间',
  actualDate: '实际时间',
  interviewee: '被约谈人',
  position: '职务',
  reason: '约谈事由',
  statusText: '状态',
  deadline: '整改期限',
  penalty: '处理措施',
  feedback: '反馈意见',
  createdAt: '登记时间',
  ownerName: '责任人'
};

function exportRows(fileBase: string, title: string, rows: unknown[]): void {
  exportRowsAuto({ fileBase, title, rows: rows as Record<string, unknown>[], titleMap: C11_TITLE_MAP });
  toastOk(`已导出 ${rows.length} 条记录（CSV）`);
}

function exportCurrentTab(): void {
  if (activeTab.value === 'spot') exportRows('ICS上级抽查评价', '上级抽查评价台账', spotEvals.value);
  else if (activeTab.value === 'ext') exportRows('ICS外部审计协同', '外部审计协同评价台账', extEvals.value);
  else exportRows('ICS单位自评', '单位自评评价台账', selfEvals.value);
}

function exportCoverage(): void {
  exportRows('ICS三年全覆盖矩阵', '内控评价三年全覆盖矩阵', coverage.value);
}

function exportInterviews(): void {
  exportRows('ICS履职考核约谈记录', '履职考核与责任约谈记录', interviews.value);
}

onMounted(load);

// ---------------- 批准 / 备案 ----------------

const approveDrawer = reactive({ show: false, item: null as EvalRow | null, meetingNo: '' });

function openApprove(e: EvalRow): void {
  approveDrawer.item = e;
  approveDrawer.meetingNo = e.decisionMeetingNo;
  approveDrawer.show = true;
}

async function submitApprove(): Promise<void> {
  if (!approveDrawer.item) return;
  if (!approveDrawer.meetingNo.trim()) {
    toastError('请填写决策机构会议号，批准记录需可追溯');
    return;
  }
  try {
    await icsCoreApi.eval.approve(approveDrawer.item.id, approveDrawer.meetingNo);
    toastOk('决策机构已批准');
    approveDrawer.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const fileDrawer = reactive({ show: false, item: null as EvalRow | null, fileNo: '' });

function openFile(e: EvalRow): void {
  fileDrawer.item = e;
  fileDrawer.fileNo = e.fileNo;
  fileDrawer.show = true;
}

async function submitFile(): Promise<void> {
  if (!fileDrawer.item) return;
  if (!fileDrawer.fileNo.trim()) {
    toastError('请填写备案回执号');
    return;
  }
  try {
    await icsCoreApi.eval.file(fileDrawer.item.id, fileDrawer.fileNo);
    toastOk('备案回执已登记');
    fileDrawer.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function importDefects(e: EvalRow): Promise<void> {
  try {
    const r = await icsCoreApi.eval.importDefects(e.id);
    toastOk(`缺陷导入完成：新增 ${r.created} 条，跳过 ${r.skipped} 条（重复去重）`);
  } catch (caught) {
    toastError(caught);
  }
}

// ---------------- 全覆盖矩阵 ----------------

/** 覆盖矩阵年度：当前年前后各一年，避免写死 */
const years = computed(() => {
  const y = new Date().getFullYear();
  return [y - 1, y, y + 1];
});
const overdueCount = computed(() => coverage.value.filter(c => c.overdue).length);

// ---------------- 约谈 ----------------

async function closeInterview(it: Interview): Promise<void> {
  try {
    await icsCoreApi.appraise.closeInterview(it.id);
    toastOk('约谈已闭环');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function movePenalty(it: Interview): Promise<void> {
  try {
    await icsCoreApi.appraise.moveToPenalty(it.id);
    toastOk('已移交问责，生成问责单并回写');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const interviewStatusMap: Record<Interview['status'], string> = {
  ISSUED: '已约谈',
  PROMISED: '已承诺',
  TRACKING: '跟踪中',
  CLOSED: '已闭环'
};

// ---------------- 退回补正（前端状态流转 + 留痕） ----------------

interface ActionLog {
  at: string;
  note: string;
}
const resubmitLogs = reactive<Record<string, ActionLog[]>>({});
const resubmitModal = reactive({ show: false, item: null as EvalRow | null, note: '', saving: false });

function openResubmit(e: EvalRow): void {
  resubmitModal.item = e;
  resubmitModal.note = '';
  resubmitModal.show = true;
}

function nowText(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

async function submitResubmit(): Promise<void> {
  const item = resubmitModal.item;
  if (!item) return;
  if (!resubmitModal.note.trim()) {
    toastError('请填写补正说明，说明补充材料与重新报送内容');
    return;
  }
  resubmitModal.saving = true;
  try {
    // 演示态：本地完成“退回 → 待批准”流转并记录轨迹（后端接口未提供补正重报端点）
    item.status = '待批准';
    item.fileReturn = '';
    const log: ActionLog = { at: nowText(), note: resubmitModal.note.trim() };
    (resubmitLogs[item.id] ||= []).push(log);
    toastOk('补正材料已重新报送，状态流转为“待批准”，记录已留痕');
    resubmitModal.show = false;
  } finally {
    resubmitModal.saving = false;
  }
}

// ---------------- 约谈催办（前端留痕） ----------------

const urgeLogs = reactive<Record<string, ActionLog[]>>({});
const urgeModal = reactive({ show: false, item: null as Interview | null, note: '', saving: false });

function openUrge(it: Interview): void {
  urgeModal.item = it;
  urgeModal.note = '';
  urgeModal.show = true;
}

function submitUrge(): void {
  const item = urgeModal.item;
  if (!item) return;
  if (!urgeModal.note.trim()) {
    toastError('请填写催办意见');
    return;
  }
  const log: ActionLog = { at: nowText(), note: urgeModal.note.trim() };
  (urgeLogs[item.id] ||= []).push(log);
  toastOk(`已向 ${item.objUnit} 发送催办提醒并记录留痕`);
  urgeModal.show = false;
}

const selfColumns = [
  { title: '编号', key: 'code', width: 120, render: (r: EvalRow) => h('span', { class: 'mono' }, r.code) },
  { title: '单位', key: 'org', minWidth: 140 },
  { title: '评价方式', key: 'method', width: 120 },
  { title: '得分', key: 'score', width: 80, render: (r: EvalRow) => h('span', { class: 'num' }, String(r.score)) },
  {
    title: '等级',
    key: 'grade',
    width: 90,
    render: (r: EvalRow) =>
      r.grade ? h(LightTag, { tone: gradeTone(r.grade), text: `${r.grade} 级` }) : h('span', {}, '-')
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: EvalRow) => h(LightTag, { tone: statusTone(r.status), text: r.status })
  },
  {
    title: '批准 / 备案信息',
    key: 'meta',
    minWidth: 240,
    render: (r: EvalRow) =>
      h('div', { class: 'meta-cell' }, [
        r.decisionMeetingNo
          ? h('div', {}, [`批准会议：${r.decisionMeetingNo}`, r.decisionAt ? h('span', {}, `· ${r.decisionAt}`) : null])
          : null,
        r.fileNo ? h('div', {}, `备案回执：${r.fileNo} · ${r.fileAt}`) : null,
        r.fileReturn ? h('div', { class: 'return-reason' }, `退回原因：${r.fileReturn}`) : null,
        (resubmitLogs[r.id] || [])
          .slice(-1)
          .map(log => h('div', { class: 'resubmit-log' }, `补正重报 ${log.at}：${log.note}`)),
        !r.decisionMeetingNo && !r.fileNo && !r.fileReturn ? h('div', {}, '待批准后报送备案') : null
      ])
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (r: EvalRow) => {
      const btns = [];
      if (r.status === '待批准') {
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openApprove(r) }, () => '批准')
        );
      }
      if (r.status === '已备案') {
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openFile(r) }, () => '备案回执')
        );
      }
      if (r.status === '退回') {
        btns.push(
          h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openResubmit(r) }, () => '补正重报')
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];

const spotDefectColumns = [
  {
    title: '样本号',
    key: 'sampleNo',
    width: 120,
    render: (r: EvalRow['defects'][number]) => h('span', { class: 'mono' }, r.sampleNo)
  },
  { title: '问题发现', key: 'finding', minWidth: 200 },
  {
    title: '关联缺陷',
    key: 'defectId',
    width: 130,
    render: (r: EvalRow['defects'][number]) => h('span', { class: 'mono' }, r.defectId)
  },
  {
    title: '评分',
    key: 'score',
    width: 80,
    render: (r: EvalRow['defects'][number]) => h('span', { class: 'num' }, String(r.score))
  }
];

const extColumns = [
  { title: '编号', key: 'code', width: 120, render: (r: EvalRow) => h('span', { class: 'mono' }, r.code) },
  { title: '被评单位', key: 'org', width: 140 },
  { title: '机构', key: 'agency', width: 140 },
  { title: '审计范围 / 方式', key: 'method', minWidth: 160 },
  { title: '报告号', key: 'reportNo', width: 140, render: (r: EvalRow) => h('span', { class: 'mono' }, r.reportNo) },
  { title: '审计意见', key: 'opinion', minWidth: 160, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'ops',
    width: 110,
    render: (r: EvalRow) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => importDefects(r) },
        {
          trigger: () => h(NButton, { text: true, type: 'primary', size: 'tiny' }, () => '导入缺陷'),
          default: () => '按单位 + 控制点 + 描述相似度去重后导入缺陷草稿？'
        }
      )
  }
];

const coverageColumns = computed(() => [
  { title: '子企业', key: 'subOrg', minWidth: 180 },
  ...years.value.map(y => ({
    title: `${y} 年度`,
    key: `year-${y}`,
    width: 160,
    align: 'center' as const,
    render: (r: CoverageRow) =>
      r.years[y]?.covered
        ? h('span', { class: 'cov-check' }, [h(AuditGlyph, { name: 'check', size: 14 }), ' ', r.years[y].type])
        : h('span', { class: 'cov-empty' }, '—')
  })),
  {
    title: '覆盖状态',
    key: 'overdue',
    width: 120,
    render: (r: CoverageRow) =>
      r.overdue ? h(LightTag, { tone: 'red', text: '超期未覆盖' }) : h(LightTag, { tone: 'green', text: '已覆盖' })
  }
]);

const appraiseColumns = [
  { title: '考核对象', key: 'objName', width: 140 },
  { title: '类型', key: 'objType', width: 90, render: (r: Appraise) => (r.objType === 'ORG' ? '单位' : '岗位个人') },
  {
    title: '指标（权重 / 得分）',
    key: 'indicators',
    minWidth: 240,
    render: (r: Appraise) =>
      h(
        'div',
        {},
        r.indicators.map(ind =>
          h('div', { class: 'ind-line', key: ind.name }, `${ind.name}（${ind.weight}% / ${ind.score}）`)
        )
      )
  },
  {
    title: '总分',
    key: 'score',
    width: 80,
    render: (r: Appraise) => h('span', { class: 'num strong' }, String(r.score))
  },
  {
    title: '等级',
    key: 'grade',
    width: 90,
    render: (r: Appraise) => h(LightTag, { tone: gradeTone(r.grade), text: `${r.grade} 级` })
  },
  { title: '排名', key: 'rankNo', width: 80, render: (r: Appraise) => h('span', { class: 'num' }, String(r.rankNo)) },
  { title: '结果运用', key: 'resultUse', minWidth: 160 }
];
// 20261227 L2-A：内控评价记录删除入口（演示内存态；审批/归档/整改催办流程不变）
const {
  selectedId: gapASelectedId,
  rowOptions: gapAOptions,
  removeSelected: removeGapA
} = useGapAForm<EvalRow>(evals, {
  label: '内控评价记录',
  idPrefix: 'ICS-EVAL',
  fields: [],
  optionLabel: row => `${row.code} ${row.org}`
});
</script>

<template>
  <AuditPage title="监督评价与三年全覆盖" desc="单位自评、上级抽查、外部审计协同；三年覆盖台账、履职考核与责任约谈联动">
    <PageAiAdvice page-key="ics/evaluate" />
    <template #actions>
      <NButton size="small" @click="exportCurrentTab">导出当前评价 CSV</NButton>
      <NButton size="small" @click="exportCoverage">导出覆盖矩阵</NButton>
      <NButton size="small" @click="exportInterviews">导出约谈记录</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <PanelCard title="年度监督评价方案" extra="2026 年度 · 自评 + 抽查 + 外部审计三层协同">
        <div class="scheme-grid">
          <div class="scheme-item">
            <span class="scheme-num">{{ selfEvals.length }}</span>
            <span class="scheme-label">单位自评单位</span>
          </div>
          <div class="scheme-item">
            <span class="scheme-num">{{ spotEvals.length }}</span>
            <span class="scheme-label">上级抽查批次</span>
          </div>
          <div class="scheme-item">
            <span class="scheme-num">{{ extEvals.length }}</span>
            <span class="scheme-label">外部审计项目</span>
          </div>
          <div class="scheme-item">
            <span class="scheme-num">{{ overdueCount }}</span>
            <span class="scheme-label">三年未覆盖预警</span>
          </div>
        </div>
      </PanelCard>

      <NTabs v-model:value="activeTab" type="line">
        <!-- 单位自评 -->
        <NTabPane name="self" tab="单位自评">
          <NDataTable
            class="dt"
            :columns="selfColumns"
            :data="selfEvals"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: EvalRow) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无自评记录" size="small" />
            </template>
          </NDataTable>
        </NTabPane>

        <!-- 上级抽查 -->
        <NTabPane name="spot" tab="上级抽查">
          <div class="spot-grid">
            <div v-for="e in spotEvals" :key="e.id" class="spot-card">
              <div class="spot-head">
                <div>
                  <div class="spot-name">{{ e.org }}</div>
                  <div class="spot-meta">抽查人：{{ e.spotBy }} · {{ e.method }}</div>
                </div>
                <div class="spot-score">
                  <span class="score-num">{{ e.score }}</span>
                  <LightTag :tone="gradeTone(e.grade)" :text="`${e.grade} 级`" />
                </div>
              </div>
              <NDataTable
                class="dt inner"
                :columns="spotDefectColumns"
                :data="e.defects"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="r => r.sampleNo"
              >
                <template #empty>
                  <NEmpty description="暂无抽查样本" size="small" />
                </template>
              </NDataTable>
            </div>
          </div>
        </NTabPane>

        <!-- 外部审计协同 -->
        <NTabPane name="ext" tab="外部审计协同">
          <NDataTable
            class="dt"
            :columns="extColumns"
            :data="extEvals"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: EvalRow) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无外部审计项目" size="small" />
            </template>
          </NDataTable>
        </NTabPane>
      </NTabs>

      <!-- 三年全覆盖矩阵 -->
      <PanelCard title="三年监督评价全覆盖矩阵" :extra="`${coverage.length} 家子企业 · 超期未覆盖 ${overdueCount} 家`">
        <div v-if="overdueCount" class="warn-strip">
          有 {{ overdueCount }} 家子企业近三年内无抽查或外部审计覆盖记录，已列入超期预警，需优先安排本年度抽查。
        </div>
        <NDataTable
          class="dt cov-tbl"
          :columns="coverageColumns"
          :data="coverage"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: CoverageRow) => r.id"
          :row-class-name="(r: CoverageRow) => (r.overdue ? 'overdue-row' : '')"
        >
          <template #empty>
            <NEmpty description="暂无覆盖矩阵数据" size="small" />
          </template>
        </NDataTable>
      </PanelCard>

      <!-- 履职考核与约谈 -->
      <PanelCard title="履职考核与责任约谈" extra="考核得分排名与结果运用；约谈承诺、跟踪与追责移交">
        <div class="appraise-grid">
          <NDataTable
            class="dt"
            :columns="appraiseColumns"
            :data="appraises"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: Appraise) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无考核记录" size="small" />
            </template>
          </NDataTable>
        </div>
        <div class="interview-list">
          <div v-for="it in interviews" :key="it.id" class="interview-card">
            <div class="iv-head">
              <span class="mono">{{ it.no }}</span>
              <span>{{ it.objUnit }} · {{ it.objPerson }}</span>
              <NTag size="tiny" :bordered="false" :type="it.status === 'CLOSED' ? 'success' : 'info'">
                {{ interviewStatusMap[it.status] }}
              </NTag>
            </div>
            <p>{{ it.problem }}</p>
            <div class="iv-meta">
              <span>触发类型：{{ it.triggerType }}</span>
              <span>要求：{{ it.requirement }}</span>
              <span>承诺：{{ it.promise || '待承诺' }}</span>
              <span>期限：{{ it.deadline }}</span>
            </div>
            <div v-if="urgeLogs[it.id]?.length" class="iv-urge-log">
              最近催办：{{ urgeLogs[it.id][urgeLogs[it.id].length - 1].at }} ·
              {{ urgeLogs[it.id][urgeLogs[it.id].length - 1].note }}（共 {{ urgeLogs[it.id].length }} 次）
            </div>
            <div class="iv-ops">
              <NButton size="tiny" :disabled="it.status === 'CLOSED'" @click="openUrge(it)">催办</NButton>
              <NPopconfirm @positive-click="closeInterview(it)">
                <template #trigger>
                  <NButton size="tiny" :disabled="it.status === 'CLOSED'">闭环</NButton>
                </template>
                确认该约谈事项已完成整改并闭环？闭环后不可再催办。
              </NPopconfirm>
              <NPopconfirm @positive-click="movePenalty(it)">
                <template #trigger>
                  <NButton size="tiny" type="warning" :disabled="it.moveToPenalty">移交追责</NButton>
                </template>
                确认将该约谈事项移交问责并生成问责单？
              </NPopconfirm>
            </div>
          </div>
        </div>
      </PanelCard>
    </NSpin>

    <!-- 批准抽屉 -->
    <NDrawer v-model:show="approveDrawer.show" :width="480" placement="right">
      <NDrawerContent v-if="approveDrawer.item" :title="`批准自评 · ${approveDrawer.item.org}`" closable>
        <div class="form-block">
          <label>
            决策机构会议号
            <i>*</i>
          </label>
          <NInput v-model:value="approveDrawer.meetingNo" size="small" placeholder="如 DM-2027-004" />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="approveDrawer.show = false">取消</NButton>
            <NButton size="small" type="primary" @click="submitApprove">确认批准</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 备案抽屉 -->
    <NDrawer v-model:show="fileDrawer.show" :width="480" placement="right">
      <NDrawerContent v-if="fileDrawer.item" :title="`备案登记 · ${fileDrawer.item.org}`" closable>
        <div class="form-block">
          <label>
            备案回执号
            <i>*</i>
          </label>
          <NInput v-model:value="fileDrawer.fileNo" size="small" placeholder="如 IC-FILE-2027-016" />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="fileDrawer.show = false">取消</NButton>
            <NButton size="small" type="primary" @click="submitFile">登记回执</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 退回补正重报 -->
    <NModal v-model:show="resubmitModal.show" preset="card" title="退回补正后重新报送" :style="{ width: '500px' }">
      <div v-if="resubmitModal.item" class="modal-body">
        <p class="modal-target">评价对象：{{ resubmitModal.item.org }}（{{ resubmitModal.item.code }}）</p>
        <p v-if="resubmitModal.item.fileReturn" class="return-reason">退回原因：{{ resubmitModal.item.fileReturn }}</p>
        <div class="form-block">
          <label>
            补正说明
            <i>*</i>
          </label>
          <NInput
            v-model:value="resubmitModal.note"
            type="textarea"
            :rows="4"
            size="small"
            placeholder="请说明补充的材料、修改内容与重新报送安排"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="resubmitModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="resubmitModal.saving" @click="submitResubmit">
            确认重新报送
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- 约谈催办 -->
    <NModal v-model:show="urgeModal.show" preset="card" title="发送约谈催办" :style="{ width: '480px' }">
      <div v-if="urgeModal.item" class="modal-body">
        <p class="modal-target">
          {{ urgeModal.item.no }} · {{ urgeModal.item.objUnit }} · {{ urgeModal.item.objPerson }}
        </p>
        <div class="form-block">
          <label>
            催办意见
            <i>*</i>
          </label>
          <NInput
            v-model:value="urgeModal.note"
            type="textarea"
            :rows="4"
            size="small"
            placeholder="请填写催办要求与反馈时限，将记录到约谈跟踪轨迹"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="urgeModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitUrge">确认发送</NButton>
        </div>
      </template>
    </NModal>
    <!-- 20261227 L2-A：评价记录删除（演示内存态，刷新复位） -->
    <GapAToolbar
      v-model:selected-id="gapASelectedId"
      label="内控评价记录"
      :options="gapAOptions"
      :show-create="false"
      :show-edit="false"
      delete-text="删除评价记录"
      confirm-text="确认删除选中的内控评价记录？删除后仅在当前页面内存移除，刷新页面后复位，不影响既有评价、审批与归档数据。"
      @delete="removeGapA"
    />
  </AuditPage>
</template>

<style scoped>
.scheme-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}
.scheme-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.scheme-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.scheme-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.strong) {
  font-weight: 600;
  color: var(--pv-text);
}
.dt :deep(.ops) {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.meta-cell) {
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.7;
}
.dt :deep(.return-reason) {
  color: rgb(var(--error-color));
}
.spot-grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.spot-card {
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
}
.spot-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 12px;
}
.spot-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.spot-meta {
  font-size: 12px;
  color: var(--pv-muted);
  margin-top: 4px;
}
.spot-score {
  display: flex;
  align-items: center;
  gap: 10px;
}
.score-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.warn-strip {
  margin-bottom: 12px;
  padding: 10px 16px;
  border: 1px solid rgb(var(--warning-color) / 0.3);
  border-radius: var(--pv-radius);
  background: rgb(var(--warning-color) / 0.08);
  font-size: 12px;
  color: var(--pv-text-2);
}
.dt :deep(.cov-check) {
  color: rgb(var(--success-color));
  font-size: 12px;
  white-space: nowrap;
}
.dt :deep(.cov-empty) {
  color: var(--pv-faint);
}
.dt :deep(.overdue-row .n-data-table-td) {
  background: rgb(var(--error-color) / 0.04);
}
.appraise-grid {
  margin-bottom: 16px;
}
.dt :deep(.ind-line) {
  font-size: 11px;
  color: var(--pv-text-2);
  line-height: 1.7;
}
.interview-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.interview-card {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.iv-head {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.interview-card p {
  margin: 8px 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.iv-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 11px;
  color: var(--pv-muted);
}
.iv-ops {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
.iv-urge-log {
  margin-top: 8px;
  padding: 6px 8px;
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
  font-size: 11px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.resubmit-log {
  color: rgb(var(--info-color));
  font-size: 11px;
}
.modal-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.modal-target {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.modal-body .return-reason {
  margin: 0;
  font-size: 12px;
  color: rgb(var(--error-color));
}
.form-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 12px;
}
.form-block label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.form-block i {
  color: rgb(var(--error-color));
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
@media (max-width: 1280px) {
  .scheme-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>

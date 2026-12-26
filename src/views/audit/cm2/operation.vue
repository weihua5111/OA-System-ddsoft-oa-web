<script setup lang="ts">
// 20261225-chenweihua：FE-W40-05 合规运行管理。
// 6 个 Tab：培训 / 咨询与举报 / 第三方与境外 / 考核与汇报 / 体系评价与 CAPA / 评审与文化。
// 举报工单仅显示去标识编号 W-2027-xxxx，任何位置不出现举报人姓名 / 联系方式。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSpin,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import RiskBar from '../components/RiskBar.vue';
import { cm2CoreApi } from '../api/cm2-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { thirdpartyApprove } from '../demo/ext/cm2-core';
import type {
  Appraise,
  Consult,
  Cpa,
  RetrainTask,
  Thirdparty,
  TrainPlan,
  TrainRecord,
  Whistle
} from '../demo/ext/cm2-core';

defineOptions({ name: 'Cm2Operation' });

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const loading = ref(false);
const err = ref('');
const trainPlans = ref<TrainPlan[]>([]);
const trainRecords = ref<TrainRecord[]>([]);
const retrainTasks = ref<RetrainTask[]>([]);
const consults = ref<Consult[]>([]);
const whistles = ref<Whistle[]>([]);
const thirdparties = ref<Thirdparty[]>([]);
const abroadProjects = ref<{ id: string; name: string; country: string; reviewStatus: string }[]>([]);
const appraises = ref<Appraise[]>([]);
const evalElements = ref<{ code: string; name: string; score: number }[]>([]);
const capas = ref<Cpa[]>([]);
type ReviewAction = { id: string; item: string; owner: string; status: string };
const reviewMeeting = ref<{
  inputs: string[];
  outputs: string[];
  actions: ReviewAction[];
}>({ inputs: [], outputs: [], actions: [] });
const culturePlan = ref('');

/** 导出合规运行台账（Markdown，多板块，数据全部来自当前已加载数据集） */
function exportOperationLedger(): void {
  const lines: string[] = [];
  lines.push('# 合规运行管理台账');
  lines.push('');
  lines.push(`导出时间：${dayjs().format('YYYY-MM-DD HH:mm:ss')}`);
  lines.push('');
  lines.push('## 一、培训计划');
  lines.push('| 课程 | 分层 | 形式 | 必修 | 计划日期 |');
  lines.push('| --- | --- | --- | --- | --- |');
  trainPlans.value.forEach(p =>
    lines.push(`| ${p.name} | ${p.layer} | ${p.form} | ${p.required ? '必修' : '选修'} | ${p.date} |`)
  );
  lines.push('');
  lines.push('## 二、培训记录');
  lines.push('| 课程 | 受众 | 参训 | 通过率 |');
  lines.push('| --- | --- | --- | --- |');
  trainRecords.value.forEach(r =>
    lines.push(`| ${r.topic} | ${r.audience} | ${r.attend}/${r.total} | ${r.passRate}% |`)
  );
  lines.push('');
  lines.push('## 三、合规咨询');
  lines.push('| 编号 | 事项 | 紧急度 | 状态 | 提交时间 | 答复 |');
  lines.push('| --- | --- | --- | --- | --- | --- |');
  consults.value.forEach(c =>
    lines.push(`| ${c.no} | ${c.topic} | ${c.urgency} | ${c.status} | ${c.submitAt} | ${c.reply || '待答复'} |`)
  );
  lines.push('');
  lines.push('## 四、第三方准入');
  lines.push('| 名称 | 类型 | 国别 | 风险 | 尽调 | 承诺函 | 审批 | 缺项 |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
  thirdparties.value.forEach(t =>
    lines.push(
      `| ${t.name} | ${t.type} | ${t.country} | ${t.riskLevel} | ${t.ddStatus} | ${t.promiseSigned ? '已签' : '未签'} | ${t.approved ? `已批准(${t.approvedAt || ''})` : '未审批'} | ${t.missing.join('、') || '无'} |`
    )
  );
  lines.push('');
  lines.push('## 五、CAPA 闭环');
  lines.push('| 问题 | 纠正措施 | 状态 | 验证结果 | 重开次数 |');
  lines.push('| --- | --- | --- | --- | --- |');
  capas.value.forEach(c =>
    lines.push(`| ${c.problem} | ${c.corrective} | ${c.status} | ${c.verifyResult || '待验证'} | ${c.reopenCount} |`)
  );
  lines.push('');
  lines.push('## 六、境外项目');
  abroadProjects.value.forEach(p => lines.push(`- ${p.name}（${p.country}）：${p.reviewStatus}`));
  lines.push('');
  downloadBlob(
    `合规运行管理台账-${dayjs().format('YYYYMMDD-HHmm')}.md`,
    `\uFEFF${lines.join('\n')}`,
    'text/markdown;charset=utf-8'
  );
  toastOk('合规运行台账 Markdown 已开始下载');
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [tp, tr, rt, cs, wh, tpList, ap, apList, ev, cp, rm, cpCulture] = await Promise.all([
      cm2CoreApi.operation.trainPlans(),
      cm2CoreApi.operation.trainRecords(),
      cm2CoreApi.operation.retrainTasks(),
      cm2CoreApi.operation.consults(),
      cm2CoreApi.operation.whistles(),
      cm2CoreApi.operation.thirdparties(),
      cm2CoreApi.operation.abroadProjects(),
      cm2CoreApi.operation.appraises(),
      cm2CoreApi.operation.evalElements(),
      cm2CoreApi.operation.capas(),
      cm2CoreApi.operation.reviewMeeting(),
      cm2CoreApi.operation.culturePlan()
    ]);
    trainPlans.value = tp;
    trainRecords.value = tr;
    retrainTasks.value = rt;
    consults.value = cs;
    whistles.value = wh;
    thirdparties.value = tpList;
    abroadProjects.value = ap;
    appraises.value = apList;
    evalElements.value = ev;
    capas.value = cp;
    reviewMeeting.value = rm;
    culturePlan.value = cpCulture;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 咨询 ----------------

function sla(c: Consult): { tone: 'info' | 'yellow' | 'red'; text: string } {
  if (c.overdue) return { tone: 'red', text: '已超时' };
  const left = (new Date(c.dueAt).getTime() - Date.now()) / 3600000;
  if (left <= 2) return { tone: 'yellow', text: `剩余 ${Math.max(0, Math.round(left))} 小时` };
  return { tone: 'info', text: `剩余 ${Math.round(left)} 小时` };
}

const consultDrawer = reactive({ show: false, item: null as Consult | null, reply: '' });

function openConsult(c: Consult): void {
  consultDrawer.item = c;
  consultDrawer.reply = c.reply;
  consultDrawer.show = true;
}

async function saveReply(): Promise<void> {
  if (!consultDrawer.item) return;
  if (!consultDrawer.reply.trim()) {
    toastError('请填写答复内容后再提交');
    return;
  }
  try {
    await cm2CoreApi.operation.consultReply(consultDrawer.item.id, consultDrawer.reply.trim());
    toastOk('答复已提交并同步咨询工单');
    consultDrawer.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 举报 ----------------

const whistleDrawer = reactive({ show: false, item: null as Whistle | null });

async function openWhistle(w: Whistle): Promise<void> {
  try {
    whistleDrawer.item = await cm2CoreApi.operation.whistleDetail(w.id);
    whistleDrawer.show = true;
  } catch (e) {
    toastError(e);
  }
}

const whistleStatusMap: Record<Whistle['status'], 'yellow' | 'info' | 'green'> = {
  待受理: 'yellow',
  调查中: 'info',
  已办结: 'green'
};

// ---------------- 第三方 ----------------

const RISK_TONE_MAP: Record<Thirdparty['riskLevel'], 'red' | 'yellow' | 'green'> = {
  高: 'red',
  中: 'yellow',
  低: 'green'
};
function riskTone(r: Thirdparty['riskLevel']): 'red' | 'yellow' | 'green' {
  return RISK_TONE_MAP[r];
}

async function approveThirdparty(t: Thirdparty): Promise<void> {
  try {
    const updated = thirdpartyApprove(t.id);
    const idx = thirdparties.value.findIndex(x => x.id === t.id);
    if (idx >= 0) thirdparties.value[idx] = { ...updated };
    toastOk(`${t.name} 准入审批通过（${updated.approvedAt}，审批人：${updated.approvedBy}）`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- CAPA ----------------

async function verifyCapa(c: Cpa, valid: boolean): Promise<void> {
  try {
    await cm2CoreApi.operation.capaVerify(c.id, valid);
    toastOk(valid ? '验证有效，CAPA 已关闭' : '验证无效，已退回重开');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const capaStatusMap: Record<Cpa['status'], 'green' | 'info' | 'yellow' | 'red'> = {
  开放: 'yellow',
  验证中: 'info',
  已关闭: 'green',
  重开: 'red'
};

const overdueText = (deadline: string, overdue: boolean): string => {
  if (overdue) return '已到期需完成';
  const left = (new Date(deadline).getTime() - Date.now()) / 3600000;
  return `剩余 ${Math.max(0, Math.round(left))} 小时`;
};

const evalAvg = computed(() => {
  if (!evalElements.value.length) return 0;
  return Math.round((evalElements.value.reduce((a, b) => a + b.score, 0) / evalElements.value.length) * 10) / 10;
});

function requiredTag(t: TrainPlan) {
  return h(LightTag, { tone: t.required ? 'red' : 'neutral', text: t.required ? '必修' : '选修' });
}

function urgencyTone(u: Consult['urgency']): 'red' | 'yellow' | 'neutral' {
  if (u === '紧急') return 'red';
  if (u === '一般') return 'yellow';
  return 'neutral';
}

function ddStatusTone(s: Thirdparty['ddStatus']): 'green' | 'yellow' | 'red' {
  if (s === '已完成') return 'green';
  if (s === '进行中') return 'yellow';
  return 'red';
}

const trainPlanColumns = [
  { title: '课程', key: 'name', minWidth: 180 },
  { title: '分层', key: 'layer', width: 100 },
  { title: '形式', key: 'form', width: 100 },
  { title: '必修', key: 'required', width: 80, render: (r: TrainPlan) => requiredTag(r) },
  { title: '计划日期', key: 'date', width: 120, render: (r: TrainPlan) => h('span', { class: 'mono' }, r.date) }
];

const trainRecordColumns = [
  { title: '课程', key: 'topic', minWidth: 180 },
  { title: '受众', key: 'audience', width: 140 },
  { title: '参训', key: 'attend', width: 100, render: (r: TrainRecord) => `${r.attend}/${r.total}` },
  {
    title: '通过率',
    key: 'passRate',
    width: 180,
    render: (r: TrainRecord) => h(RiskBar, { value: r.passRate, max: 100 })
  }
];

const retrainColumns = [
  {
    title: '触发类型',
    key: 'trigger',
    width: 120,
    render: (r: RetrainTask) =>
      h(NTag, { size: 'tiny', bordered: false, type: r.overdue ? 'error' : 'default' }, () => r.trigger)
  },
  { title: '培训主题', key: 'topic', minWidth: 200 },
  { title: '到期', key: 'deadline', width: 130, render: (r: RetrainTask) => h('span', { class: 'mono' }, r.deadline) },
  {
    title: '状态',
    key: 'status',
    width: 180,
    render: (r: RetrainTask) =>
      h(LightTag, { tone: r.overdue ? 'red' : 'yellow', text: overdueText(r.deadline, r.overdue) })
  }
];

const consultColumns = [
  { title: '编号', key: 'no', width: 120, render: (r: Consult) => h('span', { class: 'mono' }, r.no) },
  { title: '咨询事项', key: 'topic', minWidth: 200 },
  {
    title: '紧急度',
    key: 'urgency',
    width: 90,
    render: (r: Consult) => h(LightTag, { tone: urgencyTone(r.urgency), text: r.urgency })
  },
  { title: '提交时间', key: 'submitAt', width: 150, render: (r: Consult) => h('span', { class: 'mono' }, r.submitAt) },
  {
    title: 'SLA',
    key: 'sla',
    width: 120,
    render: (r: Consult) => {
      const s = sla(r);
      return h(LightTag, { tone: s.tone, text: s.text });
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: Consult) => h(LightTag, { tone: r.status === '已答复' ? 'green' : 'yellow', text: r.status })
  },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (r: Consult) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openConsult(r) }, () => '答复')
  }
];

const whistleColumns = [
  { title: '编号', key: 'code', width: 140, render: (r: Whistle) => h('span', { class: 'mono' }, r.code) },
  { title: '类别', key: 'category', width: 120 },
  {
    title: '匿名',
    key: 'anonymous',
    width: 110,
    render: (r: Whistle) =>
      h(LightTag, { tone: r.anonymous ? 'neutral' : 'info', text: r.anonymous ? '匿名' : '实名(受控)' })
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: Whistle) => h(LightTag, { tone: whistleStatusMap[r.status], text: r.status })
  },
  {
    title: '受理日期',
    key: 'acceptDate',
    width: 130,
    render: (r: Whistle) => h('span', { class: 'mono' }, r.acceptDate)
  },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (r: Whistle) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openWhistle(r) }, () => '详情')
  }
];

const thirdpartyColumns = [
  { title: '第三方', key: 'name', minWidth: 160 },
  { title: '类型', key: 'type', width: 110 },
  { title: '国别', key: 'country', width: 90 },
  {
    title: '风险等级',
    key: 'riskLevel',
    width: 100,
    render: (r: Thirdparty) => h(LightTag, { tone: riskTone(r.riskLevel), text: r.riskLevel })
  },
  {
    title: '尽调状态',
    key: 'ddStatus',
    width: 100,
    render: (r: Thirdparty) => h(LightTag, { tone: ddStatusTone(r.ddStatus), text: r.ddStatus })
  },
  {
    title: '承诺函',
    key: 'promiseSigned',
    width: 100,
    render: (r: Thirdparty) =>
      h(LightTag, { tone: r.promiseSigned ? 'green' : 'red', text: r.promiseSigned ? '已签署' : '未签署' })
  },
  {
    title: '缺项',
    key: 'missing',
    minWidth: 140,
    render: (r: Thirdparty) =>
      h(
        'div',
        { class: 'chip-cell' },
        r.missing.length
          ? r.missing.map(m => h('span', { class: 'missing-chip' }, m))
          : [h('span', { class: 'sub' }, '—')]
      )
  },
  {
    title: '准入审批',
    key: 'approved',
    width: 150,
    render: (r: Thirdparty) =>
      r.approved
        ? h('span', { class: 'sub' }, `已批准 ${r.approvedAt || ''}`)
        : h(LightTag, { tone: 'yellow', text: '待审批' })
  },
  {
    title: '操作',
    key: 'ops',
    width: 100,
    render: (r: Thirdparty) => {
      if (r.approved) {
        return h(NButton, { text: true, size: 'tiny', disabled: true }, () => '已审批');
      }
      const blocked = r.missing.length > 0 || !r.promiseSigned;
      return h(
        NPopconfirm,
        {
          onPositiveClick: () => approveThirdparty(r),
          disabled: blocked
        },
        {
          trigger: () =>
            h(NButton, { text: true, type: blocked ? 'default' : 'primary', size: 'tiny', disabled: blocked }, () =>
              blocked ? '条件未齐' : '审批通过'
            ),
          default: () => `确认批准「${r.name}」准入？审批将写入留痕（审批人/时间）。`
        }
      );
    }
  }
];

const appraiseColumns = [
  { title: '指标', key: 'indicator', minWidth: 200 },
  { title: '得分', key: 'score', width: 200, render: (r: Appraise) => h(RiskBar, { value: r.score, max: 100 }) },
  {
    title: '等级',
    key: 'grade',
    width: 100,
    render: (r: Appraise) => h(NTag, { size: 'tiny', bordered: false }, () => r.grade)
  },
  { title: '结果运用', key: 'application', minWidth: 200 }
];

const capaColumns = [
  { title: '问题', key: 'problem', minWidth: 180 },
  { title: '纠正措施', key: 'corrective', minWidth: 180 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: Cpa) => h(LightTag, { tone: capaStatusMap[r.status], text: r.status })
  },
  {
    title: '验证结果',
    key: 'verifyResult',
    width: 160,
    render: (r: Cpa) => h('span', { class: 'ellipsis' }, r.verifyResult || '待验证')
  },
  { title: '重开次数', key: 'reopenCount', width: 90 },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (r: Cpa) =>
      h('div', { class: 'ops' }, [
        h(
          NPopconfirm,
          { onPositiveClick: () => verifyCapa(r, true) },
          {
            trigger: () => h(NButton, { size: 'tiny', type: 'primary' }, () => '验证有效'),
            default: () => `确认「${r.problem}」整改措施验证有效并关闭 CAPA？`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => verifyCapa(r, false) },
          {
            trigger: () => h(NButton, { size: 'tiny', type: 'warning' }, () => '验证无效'),
            default: () => `确认验证无效？该 CAPA 将退回重开并累计重开次数。`
          }
        )
      ])
  }
];

const actionColumns = [
  { title: '行动项', key: 'item', minWidth: 220 },
  { title: '责任人', key: 'owner', width: 120 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: ReviewAction) => h(LightTag, { tone: r.status === '进行中' ? 'info' : 'neutral', text: r.status })
  }
];
</script>

<template>
  <AuditPage title="合规运行管理" desc="培训、咨询举报、第三方、考核、体系评价、CAPA 与评审文化">
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportOperationLedger">导出台账（Markdown）</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <NTabs type="line">
        <!-- 培训 -->
        <NTabPane name="train" tab="培训">
          <div class="two-col">
            <PanelCard title="培训计划">
              <NDataTable
                class="dt"
                :columns="trainPlanColumns"
                :data="trainPlans"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(r: TrainPlan) => r.id"
              >
                <template #empty><NEmpty description="暂无培训计划" size="small" /></template>
              </NDataTable>
            </PanelCard>
            <PanelCard title="培训记录与通过率">
              <NDataTable
                class="dt"
                :columns="trainRecordColumns"
                :data="trainRecords"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(r: TrainRecord) => r.id"
              >
                <template #empty><NEmpty description="暂无培训记录" size="small" /></template>
              </NDataTable>
            </PanelCard>
          </div>
          <PanelCard title="再培训触发任务" extra="制度更新 / 违规事件 / 岗位调整等触发">
            <NDataTable
              class="dt"
              :columns="retrainColumns"
              :data="retrainTasks"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: RetrainTask) => r.id"
              :row-class-name="(r: RetrainTask) => (r.overdue ? 'overdue-row' : '')"
            >
              <template #empty><NEmpty description="暂无再培训任务" size="small" /></template>
            </NDataTable>
          </PanelCard>
        </NTabPane>

        <!-- 咨询与举报 -->
        <NTabPane name="consult" tab="咨询与举报">
          <PanelCard title="合规咨询" extra="紧急度与 SLA 倒计时">
            <NDataTable
              class="dt"
              :columns="consultColumns"
              :data="consults"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: Consult) => r.id"
            >
              <template #empty><NEmpty description="暂无咨询记录" size="small" /></template>
            </NDataTable>
          </PanelCard>

          <PanelCard title="合规举报" extra="举报人身份受保护，工单仅以去标识编号呈现">
            <NDataTable
              class="dt"
              :columns="whistleColumns"
              :data="whistles"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: Whistle) => r.id"
            >
              <template #empty><NEmpty description="暂无举报工单" size="small" /></template>
            </NDataTable>
          </PanelCard>
        </NTabPane>

        <!-- 第三方与境外 -->
        <NTabPane name="third" tab="第三方与境外">
          <PanelCard title="第三方清单" extra="高风险准入须完成尽调并签署承诺函">
            <NDataTable
              class="dt"
              :columns="thirdpartyColumns"
              :data="thirdparties"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: Thirdparty) => r.id"
            >
              <template #empty><NEmpty description="暂无第三方记录" size="small" /></template>
            </NDataTable>
          </PanelCard>
          <PanelCard title="境外项目">
            <NEmpty v-if="!abroadProjects.length" description="暂无境外项目" size="small" />
            <div v-else class="proj-grid">
              <div v-for="p in abroadProjects" :key="p.id" class="proj-card">
                <div class="proj-name">{{ p.name }}</div>
                <div class="proj-meta">{{ p.country }}</div>
                <LightTag tone="info" :text="p.reviewStatus" />
              </div>
            </div>
          </PanelCard>
        </NTabPane>

        <!-- 考核与汇报 -->
        <NTabPane name="appraise" tab="考核与汇报">
          <PanelCard title="合规考核">
            <NDataTable
              class="dt"
              :columns="appraiseColumns"
              :data="appraises"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: Appraise) => r.id"
            >
              <template #empty><NEmpty description="暂无考核记录" size="small" /></template>
            </NDataTable>
          </PanelCard>
          <PanelCard title="合规汇报记录" :extra="`体系评价均分 ${evalAvg} 分`">
            <div class="report-block">
              <div class="rb-title">管理评审输入</div>
              <ul class="rb-list">
                <li v-for="(x, i) in reviewMeeting.inputs" :key="i">{{ x }}</li>
              </ul>
            </div>
            <div class="report-block">
              <div class="rb-title">评审输出</div>
              <ul class="rb-list">
                <li v-for="(x, i) in reviewMeeting.outputs" :key="i">{{ x }}</li>
              </ul>
            </div>
          </PanelCard>
        </NTabPane>

        <!-- 体系评价与 CAPA -->
        <NTabPane name="capa" tab="体系评价与 CAPA">
          <PanelCard title="ISO 19600 要素评分" :extra="`均分 ${evalAvg} 分`">
            <NEmpty v-if="!evalElements.length" description="暂无要素评分" size="small" />
            <div v-for="e in evalElements" :key="e.code" class="eval-row">
              <div class="eval-head">
                <span class="eval-code mono">{{ e.code }}</span>
                <span class="eval-name">{{ e.name }}</span>
              </div>
              <RiskBar :value="e.score" :max="100" />
            </div>
          </PanelCard>
          <PanelCard title="CAPA 闭环跟踪" extra="验证有效关闭；无效重开并累计次数">
            <NDataTable
              class="dt"
              :columns="capaColumns"
              :data="capas"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: Cpa) => r.id"
            >
              <template #empty><NEmpty description="暂无 CAPA 记录" size="small" /></template>
            </NDataTable>
          </PanelCard>
        </NTabPane>

        <!-- 评审与文化 -->
        <NTabPane name="review" tab="评审与文化">
          <PanelCard title="管理评审行动项">
            <NDataTable
              class="dt"
              :columns="actionColumns"
              :data="reviewMeeting.actions"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: ReviewAction) => r.id"
            >
              <template #empty><NEmpty description="暂无行动项" size="small" /></template>
            </NDataTable>
          </PanelCard>
          <PanelCard title="合规文化计划">
            <NEmpty v-if="!culturePlan" description="暂无文化建设计划" size="small" />
            <p v-else class="culture-text">{{ culturePlan }}</p>
          </PanelCard>
        </NTabPane>
      </NTabs>
    </NSpin>

    <!-- 咨询答复抽屉 -->
    <NDrawer v-model:show="consultDrawer.show" :width="520" placement="right">
      <NDrawerContent v-if="consultDrawer.item" :title="`咨询答复 · ${consultDrawer.item.no}`" closable>
        <div class="d-meta">
          <span>{{ consultDrawer.item.topic }}</span>
          <span class="mono">承办：{{ consultDrawer.item.dept }}</span>
        </div>
        <div class="form-block">
          <label>
            答复内容
            <i>*</i>
          </label>
          <NInput v-model:value="consultDrawer.reply" type="textarea" :rows="4" size="small" />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="consultDrawer.show = false">取消</NButton>
            <NPopconfirm @positive-click="saveReply">
              <template #trigger>
                <NButton size="small" type="primary">提交答复</NButton>
              </template>
              确认提交该咨询答复？提交后工单状态将变更为「已答复」。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 举报详情抽屉（身份受保护，不显示举报人信息） -->
    <NDrawer v-model:show="whistleDrawer.show" :width="560" placement="right">
      <NDrawerContent v-if="whistleDrawer.item" :title="`举报工单 · ${whistleDrawer.item.code}`" closable>
        <div class="protected-strip">举报人身份受保护；非调查角色不可见任何身份信息。</div>
        <div class="d-meta">
          <NTag size="tiny" :bordered="false">{{ whistleDrawer.item.category }}</NTag>
          <LightTag :tone="whistleStatusMap[whistleDrawer.item.status]" :text="whistleDrawer.item.status" />
          <span>阶段：{{ whistleDrawer.item.stage }}</span>
          <span class="mono">受理 {{ whistleDrawer.item.acceptDate }}</span>
        </div>
        <div class="form-block">
          <label>调查方案</label>
          <p class="plain">{{ whistleDrawer.item.plan }}</p>
        </div>
        <div class="form-block">
          <label>调查结论</label>
          <p class="plain">{{ whistleDrawer.item.conclusion || '待形成结论' }}</p>
        </div>
        <div class="form-block">
          <label>处理与反馈</label>
          <p class="plain">{{ whistleDrawer.item.feedback || '待办结反馈' }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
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
.dt :deep(.overdue-row .n-data-table-td) {
  color: rgb(var(--error-color));
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
  max-width: 180px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.ops) {
  display: flex;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.chip-cell) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
}
.dt :deep(.missing-chip) {
  display: inline-block;
  margin: 0 4px 4px 0;
  padding: 2px 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--error-color) / 0.1);
  color: rgb(var(--error-color));
  font-size: 11px;
}
.proj-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.proj-card {
  padding: 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.proj-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.proj-meta {
  font-size: 12px;
  color: var(--pv-muted);
}
.eval-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.eval-row:last-child {
  border-bottom: 0;
}
.eval-head {
  display: flex;
  gap: 10px;
  margin-bottom: 6px;
}
.eval-code {
  color: var(--pv-muted);
  min-width: 56px;
}
.eval-name {
  font-size: 12px;
  color: var(--pv-text-2);
}
.report-block {
  margin-bottom: 12px;
}
.rb-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 6px;
}
.rb-list {
  margin: 0;
  padding-left: 16px;
  font-size: 12px;
  line-height: 1.8;
  color: var(--pv-text-2);
}
.culture-text {
  margin: 0;
  font-size: 12px;
  line-height: 1.8;
  color: var(--pv-text-2);
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--pv-muted);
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
.plain {
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.protected-strip {
  padding: 10px 12px;
  border: 1px solid rgb(var(--info-color) / 0.4);
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--info-color) / 0.08);
  color: var(--pv-text-2);
  font-size: 12px;
  margin-bottom: 12px;
  line-height: 1.6;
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
:deep(.n-tabs-nav) {
  margin-bottom: 12px;
}
@media (max-width: 1280px) {
  .two-col,
  .proj-grid {
    grid-template-columns: 1fr;
  }
}
</style>

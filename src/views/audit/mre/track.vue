<script setup lang="ts">
// 20261225-chenweihua：FE-W39-02 跟踪监测与销号。
// 季度跟踪表 + 填报抽屉；不时报告（2 工作日倒计时）；销号专项报告（附录 F 字段、三签字栏、步骤条）；模板下载。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { mreCoreApi } from '../api/mre-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AdhocTrack, CloseReport, MreTrack } from '../demo/ext/mre-core';
import { DepthFormDrawer, DepthTrailTimeline, downloadCsv, uid, useDepthTrail } from '../demo/ext/depth-C09';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'MreTrack' });

const loading = ref(false);
const err = ref('');
const tracks = ref<MreTrack[]>([]);
const adhocs = ref<AdhocTrack[]>([]);
const closes = ref<CloseReport[]>([]);
function currentPeriod(): string {
  const d = new Date();
  return `${d.getFullYear()}Q${Math.floor(d.getMonth() / 3) + 1}`;
}
const period = ref(currentPeriod());
const activeTab = ref('quarter');

const periods = computed(() => {
  const list: string[] = [];
  const now = new Date();
  let y = now.getFullYear();
  let q = Math.floor(now.getMonth() / 3) + 1;
  for (let i = 0; i < 6; i += 1) {
    list.push(`${y}Q${q}`);
    q -= 1;
    if (q === 0) {
      q = 4;
      y -= 1;
    }
  }
  return list;
});
const filteredTracks = computed(() => tracks.value.filter(t => t.period === period.value));

const pendingCloses = computed(() => closes.value.filter(c => c.status !== 'CLOSED'));
const closedCloses = computed(() => closes.value.filter(c => c.status === 'CLOSED'));

function adhocCountdown(a: AdhocTrack): { tone: 'yellow' | 'red'; text: string } {
  if (a.overdue) return { tone: 'red', text: '已超 2 工作日时限' };
  const left = (new Date(a.deadlineAt).getTime() - Date.now()) / 3600000;
  return { tone: 'yellow', text: `剩余 ${Math.max(0, Math.round(left))} 小时` };
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [t, a, c] = await Promise.all([mreCoreApi.track.page(), mreCoreApi.track.adhoc(), mreCoreApi.close.list()]);
    tracks.value = t;
    adhocs.value = a;
    closes.value = c;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 季度跟踪填报抽屉 ----------------

const fill = reactive({ show: false, item: null as MreTrack | null });

function openFill(t: MreTrack): void {
  fill.item = { ...t };
  fill.show = true;
}

// ---------------- 销号 ----------------

const closeDrawer = reactive({ show: false, item: null as CloseReport | null });

function openClose(c: CloseReport): void {
  closeDrawer.item = { ...c };
  closeDrawer.show = true;
}

const closeSteps = ['业务部门审核', '法律备案', '报送登记', '确认销号'];
function stepIndex(status: CloseReport['status']): number {
  if (status === 'BIZ_REVIEW') return 1;
  if (status === 'FILING') return 2;
  if (status === 'SENDING') return 3;
  if (status === 'CLOSED') return 4;
  return 0;
}

function closeMissing(c: CloseReport): boolean {
  return !c.course.trim() || !c.measures.trim() || !c.result.trim() || !c.accountability.trim();
}

async function applyClose(c: CloseReport): Promise<void> {
  try {
    await mreCoreApi.close.apply(c.id);
    toastOk('专项报告已提交业务部门审核');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function confirmClose(c: CloseReport): Promise<void> {
  try {
    await mreCoreApi.close.confirm(c.id);
    toastOk('事件已确认销号并归档复盘');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 催报（演示态前端留痕） ----------------

const urgeLogs = reactive<Record<string, { at: string; note: string }[]>>({});

function nowText(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function urgeTrack(r: MreTrack): void {
  (urgeLogs[r.id] ||= []).push({ at: nowText(), note: `催办责任单位 ${r.respDept} 按时反馈季度进展` });
  toastOk(`已向 ${r.respDept} 发送催报提醒（第 ${urgeLogs[r.id].length} 次，留痕可查）`);
}

/** 真实生成附录 D/E/F 报告模板 Markdown 文件 */
function downloadTemplates(): void {
  const content = `# 重大经营风险事件报告模板汇编

> 由 DDSOFT-OA 重大经营风险事件管理模块导出，包含附录 D 事件报告单、附录 E 不定期报告、附录 F 销号专项报告模板。

## 附录 D：重大经营风险事件报告单

| 字段 | 内容 |
| --- | --- |
| 事件编号 |  |
| 报告单位 |  |
| 报告时间 |  |
| 事件名称 |  |
| 事件类型 | 战略 / 财务 / 市场 / 运营 / 法律合规 / 其他 |
| 发生时间 / 地点 |  |
| 事件经过 |  |
| 已造成 / 预计损失（万元） |  |
| 影响范围 |  |
| 已采取应急措施 |  |
| 后续处置计划 |  |
| 报告人 / 联系电话 |  |

## 附录 E：重大经营风险事件不定期报告

- 关联事件编号：
- 报告时限：事件发生后 2 个工作日内
- 重大变化事项：
- 损失与影响变化：
- 处置进展与下一步：
- 报告单位 / 报告人 / 时间：

## 附录 F：事件销号专项报告

### 一、事件基本情况
事件编号、名称、责任单位、发生时间、报告时间、损失金额。

### 二、处置过程与措施
1. 应急处置措施；
2. 原因调查与责任认定；
3. 整改措施与完成情况。

### 三、处置结果与损失核定
- 最终损失（万元）：
- 挽回 / 追偿金额（万元）：
- 风险是否解除：

### 四、问责与复盘
- 责任追究情况：
- 管理改进与制度完善：
- 改进项转入整改台账编号：

### 五、三签字栏

| 业务部门审核 | 法律合规备案 | 报送登记 / 确认销号 |
| --- | --- | --- |
| 签字： 日期： | 签字： 日期： | 签字： 日期： |

---
导出时间：${new Date().toLocaleString('zh-CN')}
`;
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `MRE报告模板汇编-附录D-E-F-${Date.now()}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk('附录 D/E/F 模板已导出为 Markdown 文件');
}

// ---------------- 台账维护（页面演示内存态，刷新复位） ----------------

const { trailMap, log: logTrail } = useDepthTrail();
const localTrackIds = new Set<string>();
const localAdhocIds = new Set<string>();

function openTrackCreate(): void {
  const t: MreTrack = {
    id: uid('TRK'),
    eventId: '',
    eventName: '',
    period: period.value,
    lossAmount10k: 0,
    measures: '',
    respDept: '',
    coopDept: '',
    quarterProgress: '',
    nextPlan: '',
    issue: '',
    status: 'DRAFT',
    submitAt: ''
  };
  localTrackIds.add(t.id);
  tracks.value.unshift(t);
  openFill(t);
}

async function saveFill(): Promise<void> {
  if (!fill.item) return;
  if (!fill.item.eventName.trim()) {
    toastError('请填写关联事件名称');
    return;
  }
  if (!fill.item.quarterProgress.trim()) {
    toastError('请填写本季进度');
    return;
  }
  if (!fill.item.measures.trim()) {
    toastError('请填写应对措施');
    return;
  }
  const loss = Number(fill.item.lossAmount10k);
  if (fill.item.lossAmount10k != null && (Number.isNaN(loss) || loss < 0)) {
    toastError('损失金额（万元）必须为不小于 0 的数字');
    return;
  }
  try {
    if (localTrackIds.has(fill.item.id)) {
      const target = tracks.value.find(x => x.id === fill.item!.id);
      if (target) Object.assign(target, { ...fill.item, eventName: fill.item.eventName.trim() });
      logTrail(fill.item.id, '保存季度跟踪', `季度 ${fill.item.period} 跟踪记录已保存（演示内存态）`);
    } else {
      await mreCoreApi.track.save(fill.item.id, { ...fill.item });
      await mreCoreApi.track.submit(fill.item.id);
      logTrail(fill.item.id, '提交季度跟踪', '季度跟踪已提交并留痕');
    }
    toastOk('季度跟踪已保存');
    fill.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

function removeTrack(t: MreTrack): void {
  tracks.value = tracks.value.filter(x => x.id !== t.id);
  localTrackIds.delete(t.id);
  logTrail(t.id, '删除跟踪记录', `删除 ${t.eventName} · ${t.period}`);
  toastOk('跟踪记录已删除（演示内存态，刷新复位）');
}

function exportTrackCsv(): void {
  const list = filteredTracks.value;
  if (!list.length) {
    toastError('当前季度暂无跟踪记录可导出');
    return;
  }
  const n = downloadCsv(
    `季度风险跟踪-${period.value}.csv`,
    ['事件', '季度', '损失(万元)', '责任部门', '配合部门', '应对措施', '本季进度', '下季计划', '问题建议', '状态'],
    list.map(t => [
      t.eventName,
      t.period,
      t.lossAmount10k ?? '',
      t.respDept,
      t.coopDept,
      t.measures,
      t.quarterProgress,
      t.nextPlan,
      t.issue,
      t.status === 'SUBMITTED' ? '已提交' : '草稿'
    ])
  );
  toastOk(`已导出 ${n} 条季度跟踪记录（CSV）`);
}

// ---------------- 不时报告维护 ----------------

const adhocModal = reactive({
  show: false,
  saving: false,
  model: { eventName: '', deadlineAt: '', changeDesc: '' }
});
const adhocFields = [
  { key: 'eventName', label: '关联事件', required: true },
  { key: 'deadlineAt', label: '报告时限', required: true, placeholder: '如 2027-01-24 18:00' },
  { key: 'changeDesc', label: '变化说明', type: 'textarea' as const, required: true }
];

function openAdhocCreate(): void {
  adhocModal.model = { eventName: '', deadlineAt: '', changeDesc: '' };
  adhocModal.show = true;
}

function submitAdhoc(): void {
  if (!adhocModal.model.eventName.trim() || !adhocModal.model.changeDesc.trim()) {
    toastError('请填写关联事件与变化说明');
    return;
  }
  const a: AdhocTrack = {
    id: uid('ADH'),
    eventId: '',
    eventName: adhocModal.model.eventName.trim(),
    submitAt: '',
    deadlineAt: adhocModal.model.deadlineAt.trim(),
    changeDesc: adhocModal.model.changeDesc.trim(),
    overdue: false,
    status: 'DRAFT'
  };
  localAdhocIds.add(a.id);
  adhocs.value.unshift(a);
  logTrail(a.id, '新增不时报告', a.eventName);
  toastOk('不时报告草稿已创建（演示内存态）');
  adhocModal.show = false;
}

function submitAdhocRow(a: AdhocTrack): void {
  a.status = 'SUBMITTED';
  a.submitAt = nowText();
  logTrail(a.id, '提交不时报告', a.eventName);
  toastOk('不时报告已提交并记录提交时间');
}

function removeAdhoc(a: AdhocTrack): void {
  adhocs.value = adhocs.value.filter(x => x.id !== a.id);
  localAdhocIds.delete(a.id);
  toastOk('不时报告已删除（演示内存态）');
}

// ---------------- 销号报告维护 ----------------

function saveCloseDraft(): void {
  const c = closeDrawer.item;
  if (!c) return;
  const target = closes.value.find(x => x.id === c.id);
  if (target) Object.assign(target, { ...c });
  logTrail(c.id, '保存销号专项报告', '专项报告要素已保存（演示内存态）');
  toastOk('专项报告已保存');
}

function toggleSign(key: 'signBiz' | 'signLegal' | 'signCompany'): void {
  const c = closeDrawer.item;
  if (!c) return;
  c[key] = !c[key];
  const target = closes.value.find(x => x.id === c.id);
  if (target) Object.assign(target, { ...c });
  logTrail(c.id, c[key] ? '完成签字' : '撤销签字', key);
  toastOk(c[key] ? '签字已记录' : '签字已撤销');
}

function removeClose(c: CloseReport): void {
  closes.value = closes.value.filter(x => x.id !== c.id);
  if (closeDrawer.item?.id === c.id) closeDrawer.show = false;
  toastOk('销号报告已删除（演示内存态，刷新复位）');
}

const closeStatusMap: Record<CloseReport['status'], string> = {
  DRAFT: '草稿',
  BIZ_REVIEW: '业务审核中',
  FILING: '法律备案中',
  SENDING: '报送登记中',
  CLOSED: '已销号',
  REJECTED: '已退回'
};

const trackColumns = [
  {
    title: '事件',
    key: 'eventName',
    minWidth: 200,
    render: (r: MreTrack) =>
      h('div', { class: 'cell-stack' }, [
        h('div', {}, r.eventName),
        h('div', { class: 'sub mono' }, `${r.respDept} / 配合 ${r.coopDept}`)
      ])
  },
  {
    title: '损失(万元)',
    key: 'lossAmount10k',
    width: 100,
    render: (r: MreTrack) => h('span', { class: 'num' }, r.lossAmount10k || '-')
  },
  { title: '应对措施', key: 'measures', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '本季进度', key: 'quarterProgress', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '下季计划', key: 'nextPlan', minWidth: 160, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: MreTrack) =>
      h(LightTag, {
        tone: r.status === 'SUBMITTED' ? 'green' : 'neutral',
        text: r.status === 'SUBMITTED' ? '已提交' : '草稿'
      })
  },
  {
    title: '操作',
    key: 'ops',
    width: 200,
    fixed: 'right' as const,
    render: (r: MreTrack) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openFill(r) }, () => '填报'),
        h(
          NPopconfirm,
          { onPositiveClick: () => urgeTrack(r) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'warning', size: 'tiny' }, () =>
                urgeLogs[r.id]?.length ? `催报(${urgeLogs[r.id].length})` : '提醒'
              ),
            default: () => `确认向 ${r.respDept} 发送催报提醒？催办记录将在本页留痕。`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeTrack(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => '确认删除该季度跟踪记录？仅作用于当前演示内存态。'
          }
        )
      ])
  }
];

const adhocColumns = [
  { title: '关联事件', key: 'eventName', minWidth: 180 },
  {
    title: '提交时间',
    key: 'submitAt',
    width: 150,
    render: (r: AdhocTrack) => h('span', { class: 'mono' }, r.submitAt || '未提交')
  },
  {
    title: '时限倒计时',
    key: 'countdown',
    width: 150,
    render: (r: AdhocTrack) => {
      const c = adhocCountdown(r);
      return h(LightTag, { tone: c.tone, text: c.text });
    }
  },
  { title: '变化说明', key: 'changeDesc', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: AdhocTrack) =>
      h(LightTag, {
        tone: r.status === 'SUBMITTED' ? 'green' : 'neutral',
        text: r.status === 'SUBMITTED' ? '已提交' : '草稿'
      })
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    fixed: 'right' as const,
    render: (r: AdhocTrack) =>
      h('div', { class: 'ops' }, [
        r.status === 'DRAFT'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => submitAdhocRow(r) }, () => '提交')
          : null,
        h(
          NPopconfirm,
          { onPositiveClick: () => removeAdhoc(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => '确认删除该不时报告？仅作用于当前演示内存态。'
          }
        )
      ])
  }
];

const closedColumns = [
  { title: '事件', key: 'eventName', minWidth: 180 },
  { title: '责任单位', key: 'fillOrg', width: 140 },
  {
    title: '损失(万元)',
    key: 'lossAmount10k',
    width: 100,
    render: (r: CloseReport) => h('span', { class: 'num' }, r.lossAmount10k)
  },
  { title: '处置结果', key: 'result', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '状态', key: 'status', width: 90, render: () => h(LightTag, { tone: 'green', text: '已销号' }) }
];
</script>

<template>
  <AuditPage title="跟踪监测与销号" desc="季度跟踪填报、重大变化不定期报告与处置后专项报告销号">
    <PageAiAdvice page-key="mre/track" />
    <template #actions>
      <NButton size="small" type="primary" @click="openTrackCreate">新增季度跟踪</NButton>
      <NButton size="small" secondary :disabled="!filteredTracks.length" @click="exportTrackCsv">导出季度台账</NButton>
      <NButton size="small" @click="downloadTemplates">下载模板（附录 D/E/F · MD）</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <NTabs v-model:value="activeTab" type="line">
        <!-- 季度跟踪 -->
        <NTabPane name="quarter" tab="季度跟踪">
          <PanelCard :title="`按季度跟踪 · ${period}`" :extra="`共 ${filteredTracks.length} 项`">
            <template #extra>
              <NSelect
                v-model:value="period"
                size="small"
                :options="periods.map(p => ({ label: p, value: p }))"
                style="width: 120px"
              />
              <NButton size="tiny" type="primary" ghost @click="openTrackCreate">新增</NButton>
            </template>
            <NDataTable
              class="dt"
              :columns="trackColumns"
              :data="filteredTracks"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: MreTrack) => r.id"
            >
              <template #empty>
                <NEmpty description="本季度暂无跟踪记录，可点击新增" size="small">
                  <NButton size="tiny" type="primary" @click="openTrackCreate">新增季度跟踪</NButton>
                </NEmpty>
              </template>
            </NDataTable>
          </PanelCard>
        </NTabPane>

        <!-- 不时报告 -->
        <NTabPane name="adhoc" tab="不时报告">
          <PanelCard title="重大变化 / 重要进展" extra="提交后 2 个工作日时限内补充书面材料">
            <template #extra>
              <NButton size="tiny" type="primary" ghost @click="openAdhocCreate">新增不时报告</NButton>
            </template>
            <NDataTable
              class="dt"
              :columns="adhocColumns"
              :data="adhocs"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: AdhocTrack) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无不时报告，可点击新增" size="small">
                  <NButton size="tiny" type="primary" @click="openAdhocCreate">新增不时报告</NButton>
                </NEmpty>
              </template>
            </NDataTable>
          </PanelCard>
        </NTabPane>

        <!-- 销号 -->
        <NTabPane name="close" tab="销号管理">
          <PanelCard title="待销号事件" extra="专项报告要素齐全且三签字完成后方可确认销号">
            <div v-for="c in pendingCloses" :key="c.id" class="close-card">
              <div class="close-head">
                <div>
                  <div class="close-name">{{ c.eventName }}</div>
                  <div class="close-meta">
                    {{ c.fillOrg }} · 损失 {{ c.lossAmount10k }} 万元 · 申请 {{ c.applyAt || '未提交' }}
                  </div>
                </div>
                <NTag size="tiny" :bordered="false" :type="c.status === 'REJECTED' ? 'error' : 'info'">
                  {{ closeStatusMap[c.status] }}
                </NTag>
              </div>
              <div class="steps">
                <div
                  v-for="(s, i) in closeSteps"
                  :key="s"
                  class="step"
                  :class="{ done: stepIndex(c.status) > i, active: stepIndex(c.status) === i + 1 }"
                >
                  <span class="step-no">{{ i + 1 }}</span>
                  <span>{{ s }}</span>
                </div>
              </div>
              <div class="close-ops">
                <NButton size="small" @click="openClose(c)">查看专项报告</NButton>
                <NPopconfirm @positive-click="applyClose(c)">
                  <template #trigger>
                    <NButton size="small" :disabled="closeMissing(c)">提交业务部门审核</NButton>
                  </template>
                  确认提交「{{ c.eventName }}」销号专项报告至业务部门审核？提交后进入审核流转。
                </NPopconfirm>
                <NPopconfirm @positive-click="confirmClose(c)">
                  <template #trigger>
                    <NButton size="small" type="primary" :disabled="!c.signBiz || !c.signLegal || !c.signCompany">
                      确认销号
                    </NButton>
                  </template>
                  确认该事件已处置完成并销号归档？
                </NPopconfirm>
                <NPopconfirm @positive-click="removeClose(c)">
                  <template #trigger>
                    <NButton size="small" type="error" ghost>删除</NButton>
                  </template>
                  确认删除该销号报告？仅作用于当前演示内存态。
                </NPopconfirm>
              </div>
            </div>
          </PanelCard>

          <PanelCard title="已销号事件" extra="复盘记录已生成并转入改进项">
            <NDataTable
              class="dt"
              :columns="closedColumns"
              :data="closedCloses"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: CloseReport) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无已销号事件" size="small" />
              </template>
            </NDataTable>
          </PanelCard>
        </NTabPane>
      </NTabs>
    </NSpin>

    <!-- 跟踪填报抽屉 -->
    <NDrawer v-model:show="fill.show" :width="560" placement="right">
      <NDrawerContent v-if="fill.item" :title="`季度跟踪填报 · ${fill.item.eventName}`" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>可能 / 已造成损失(万元)</label>
            <NInput
              :value="inputText(fill.item.lossAmount10k)"
              size="small"
              :type="numberInputType"
              @update:value="
                (v: string) => {
                  if (fill.item) setInputValue(fill.item, 'lossAmount10k', v);
                }
              "
            />
          </div>
          <div class="f-row">
            <label>责任部门</label>
            <NInput v-model:value="fill.item.respDept" size="small" />
          </div>
          <div class="f-row">
            <label>配合部门</label>
            <NInput v-model:value="fill.item.coopDept" size="small" />
          </div>
          <div class="f-row">
            <label>本季进度</label>
            <NInput v-model:value="fill.item.quarterProgress" size="small" />
          </div>
          <div class="f-row span2">
            <label>应对措施</label>
            <NInput v-model:value="fill.item.measures" type="textarea" :rows="2" size="small" />
          </div>
          <div class="f-row span2">
            <label>下季度计划</label>
            <NInput v-model:value="fill.item.nextPlan" type="textarea" :rows="2" size="small" />
          </div>
          <div class="f-row span2">
            <label>问题与建议</label>
            <NInput v-model:value="fill.item.issue" type="textarea" :rows="2" size="small" />
          </div>
        </div>
        <div class="form-block">
          <label>维护留痕</label>
          <DepthTrailTimeline :items="trailMap.get(fill.item.id) || []" />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="fill.show = false">取消</NButton>
            <NButton size="small" type="primary" @click="saveFill">保存并提交</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 销号专项报告抽屉 -->
    <NDrawer v-model:show="closeDrawer.show" :width="600" placement="right">
      <NDrawerContent v-if="closeDrawer.item" :title="`专项报告 · ${closeDrawer.item.eventName}`" closable>
        <div class="d-grid">
          <div>
            <label>填报单位</label>
            {{ closeDrawer.item.fillOrg }}
          </div>
          <div>
            <label>损失(万元)</label>
            {{ closeDrawer.item.lossAmount10k }}
          </div>
        </div>
        <div class="form-block">
          <label>事件发生经过</label>
          <NInput v-model:value="closeDrawer.item.course" type="textarea" :rows="2" size="small" />
        </div>
        <div class="form-block">
          <label>处置措施</label>
          <NInput v-model:value="closeDrawer.item.measures" type="textarea" :rows="2" size="small" />
        </div>
        <div class="form-block">
          <label>处置结果</label>
          <NInput v-model:value="closeDrawer.item.result" type="textarea" :rows="2" size="small" />
        </div>
        <div class="form-block">
          <label>责任追究</label>
          <NInput v-model:value="closeDrawer.item.accountability" type="textarea" :rows="2" size="small" />
        </div>
        <div class="sign-grid">
          <button type="button" class="sign" :class="{ ok: closeDrawer.item.signBiz }" @click="toggleSign('signBiz')">
            业务部门签字 {{ closeDrawer.item.signBiz ? '已签（点击撤销）' : '待签（点击签署）' }}
          </button>
          <button
            type="button"
            class="sign"
            :class="{ ok: closeDrawer.item.signLegal }"
            @click="toggleSign('signLegal')"
          >
            法律备案签字 {{ closeDrawer.item.signLegal ? '已签（点击撤销）' : '待签（点击签署）' }}
          </button>
          <button
            type="button"
            class="sign"
            :class="{ ok: closeDrawer.item.signCompany }"
            @click="toggleSign('signCompany')"
          >
            公司签字 {{ closeDrawer.item.signCompany ? '已签（点击撤销）' : '待签（点击签署）' }}
          </button>
        </div>
        <div class="form-block">
          <label>维护留痕</label>
          <DepthTrailTimeline :items="trailMap.get(closeDrawer.item.id) || []" />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="closeDrawer.show = false">关闭</NButton>
            <NButton size="small" type="primary" ghost @click="saveCloseDraft">保存报告</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <DepthFormDrawer
      v-model:show="adhocModal.show"
      title="新增不时报告"
      :fields="adhocFields"
      :model="adhocModal.model"
      :saving="adhocModal.saving"
      @submit="submitAdhoc"
    />
  </AuditPage>
</template>

<style scoped>
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ops) {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.close-card {
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
  margin-bottom: 16px;
}
.close-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 12px;
}
.close-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.close-meta {
  font-size: 12px;
  color: var(--pv-muted);
  margin-top: 4px;
}
.steps {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.step {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.step.done {
  color: rgb(var(--success-color));
}
.step.active {
  color: var(--pv-text);
  font-weight: 600;
}
.step-no {
  display: inline-grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--pv-fill);
  font-size: 11px;
}
.close-ops {
  display: flex;
  gap: 12px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 130px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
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
.d-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 12px;
  font-size: 12px;
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.sign-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 16px;
}
.sign {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-muted);
  background: var(--pv-surface);
  text-align: left;
  cursor: pointer;
  font-family: inherit;
}
.sign.ok {
  color: rgb(var(--success-color));
  border-color: rgb(var(--success-color) / 0.3);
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
</style>

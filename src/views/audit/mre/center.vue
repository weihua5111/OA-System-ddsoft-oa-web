<script setup lang="ts">
// 20261225-chenweihua：FE-W39-01 重大经营风险事件报告中心。
// 统计卡（报告/备案/处置中/销号/临期/超期/瞒报）+ 事件表（类型/等级/损失/倒计时/阶段）；
// 登记事件三步向导（基本信息 → 定级测算 → 系统定级卡提交）；特急即时报告；详情抽屉流转时间线与回执。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NSelect,
  NSpin,
  NStep,
  NSteps,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { mreCoreApi } from '../api/mre-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ClassifyHit, ClassifyInput, MreEvent, ReqLevel, RiskType } from '../demo/ext/mre-core';
import { LEVEL_MAP, RISK_TYPE_MAP, STAGE_MAP } from '../demo/ext/mre-core';

defineOptions({ name: 'MreCenter' });

const loading = ref(false);
const err = ref('');
const events = ref<MreEvent[]>([]);
const stats = ref<Record<string, number>>({});
const query = reactive({ keyword: '', riskType: '', level: '', stage: '' });

const riskTypeOptions = (Object.keys(RISK_TYPE_MAP) as RiskType[]).map(k => ({ label: RISK_TYPE_MAP[k], value: k }));
const levelOptions = (Object.keys(LEVEL_MAP) as ReqLevel[]).map(k => ({ label: LEVEL_MAP[k], value: k }));

const filtered = computed(() =>
  events.value.filter(e => {
    if (query.riskType && e.riskType !== query.riskType) return false;
    if (query.level && e.reqLevel !== query.level) return false;
    if (query.stage && e.stage !== query.stage) return false;
    const text = query.keyword.trim().toLowerCase();
    if (text && !`${e.name} ${e.org} ${e.no}`.toLowerCase().includes(text)) return false;
    return true;
  })
);

const TYPE_TONE_MAP: Record<RiskType, 'red' | 'info' | 'neutral' | 'green'> = {
  ASSET_LOSS: 'red',
  LEGAL: 'info',
  INTL: 'neutral',
  OPINION: 'green'
};
function typeTone(t: RiskType): 'red' | 'info' | 'neutral' | 'green' {
  return TYPE_TONE_MAP[t];
}

const LEVEL_TONE_MAP: Record<ReqLevel, 'red' | 'yellow' | 'neutral'> = {
  REPORT: 'red',
  FILING: 'yellow',
  TO_CONFIRM: 'neutral'
};
function levelTone(l: ReqLevel): 'red' | 'yellow' | 'neutral' {
  return LEVEL_TONE_MAP[l];
}

function countdown(e: MreEvent): { tone: 'info' | 'yellow' | 'red' | 'neutral'; text: string } {
  if (e.overdue) return { tone: 'red', text: `超期 ${e.hoursOverdue} 小时` };
  if (!e.dueAt) return { tone: 'neutral', text: '待排期' };
  const left = (new Date(e.dueAt).getTime() - Date.now()) / 3600000;
  if (left <= 2) return { tone: 'yellow', text: `剩余 ${Math.max(0, Math.round(left))} 小时` };
  return { tone: 'info', text: `剩余 ${Math.round(left)} 小时` };
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [p, s] = await Promise.all([mreCoreApi.event.page({ pageNum: 1, pageSize: 50 }), mreCoreApi.event.stats()]);
    events.value = p.rows;
    stats.value = s;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as MreEvent | null, rejectReason: '' });

async function openDetail(e: MreEvent): Promise<void> {
  try {
    detail.item = await mreCoreApi.event.detail(e.id);
    detail.rejectReason = '';
    detail.show = true;
  } catch (err2) {
    toastError(err2);
  }
}

function rejectFlow(): void {
  if (!detail.rejectReason.trim()) {
    toastError('驳回必须填写原因');
    return;
  }
  toastOk('已退回上一节点并记录原因');
  detail.show = false;
}

// ---------------- 登记事件向导 ----------------

const wizard = reactive({
  show: false,
  step: 0,
  form: {
    name: '',
    riskType: 'ASSET_LOSS' as RiskType,
    org: '',
    occurTime: '',
    occurPlace: '',
    impactDesc: '',
    lossAmount10k: 0,
    respOrg: '',
    respPerson: ''
  },
  classify: {
    amount: 0,
    profitTarget: 100000,
    assetTotal: 500000,
    adminPenalty: '',
    intlHit: false,
    opinionLevel: ''
  } as ClassifyInput,
  result: null as { suggestReqLevel: ReqLevel; hits: ClassifyHit[]; leadDept: string; standardVersion: number } | null
});

function openWizard(): void {
  wizard.step = 0;
  wizard.form = {
    name: '',
    riskType: 'ASSET_LOSS',
    org: '',
    occurTime: '',
    occurPlace: '',
    impactDesc: '',
    lossAmount10k: 0,
    respOrg: '',
    respPerson: ''
  };
  wizard.classify = {
    riskType: 'ASSET_LOSS',
    amount: 0,
    profitTarget: 100000,
    assetTotal: 500000,
    adminPenalty: '',
    intlHit: false,
    opinionLevel: ''
  };
  wizard.result = null;
  wizard.show = true;
}

async function runClassify(): Promise<void> {
  wizard.classify.riskType = wizard.form.riskType;
  wizard.classify.amount = Number(wizard.form.lossAmount10k) || 0;
  try {
    wizard.result = await mreCoreApi.event.classify(wizard.classify);
  } catch (e) {
    toastError(e);
  }
}

async function nextStep(): Promise<void> {
  if (wizard.step === 0) {
    if (!wizard.form.name.trim()) {
      toastError('请填写事件名称');
      return;
    }
    if (!wizard.form.org.trim()) {
      toastError('请填写发生单位');
      return;
    }
    wizard.step = 1;
    return;
  }
  if (wizard.step === 1) {
    await runClassify();
    wizard.step = 2;
  }
}

async function submitWizard(): Promise<void> {
  try {
    await mreCoreApi.event.create(wizard.form);
    toastOk('事件已登记，定级结论待人工确认');
    wizard.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 特急即时报告 ----------------

const quick = reactive({ show: false, reportTime: '', receiver: '', method: '', points: '' });

function openQuick(): void {
  quick.reportTime = '';
  quick.receiver = '';
  quick.method = '';
  quick.points = '';
  quick.show = true;
}

function submitQuick(): void {
  if (!quick.reportTime || !quick.receiver) {
    toastError('请填写报告时间与接报人');
    return;
  }
  toastOk('特急即时报告已记录，书面报告须在 1 个工作日内补齐');
  quick.show = false;
}

const eventColumns = [
  {
    title: '事件',
    key: 'name',
    minWidth: 200,
    render: (r: MreEvent) =>
      h('div', { class: 'cell-stack' }, [h('div', {}, r.name), h('div', { class: 'sub mono' }, r.no)])
  },
  {
    title: '类型',
    key: 'riskType',
    width: 110,
    render: (r: MreEvent) => h(LightTag, { tone: typeTone(r.riskType), text: RISK_TYPE_MAP[r.riskType] })
  },
  {
    title: '级别',
    key: 'reqLevel',
    width: 100,
    render: (r: MreEvent) => h(LightTag, { tone: levelTone(r.reqLevel), text: LEVEL_MAP[r.reqLevel] })
  },
  { title: '单位', key: 'org', width: 140 },
  {
    title: '损失(万元)',
    key: 'lossAmount10k',
    width: 110,
    render: (r: MreEvent) => h('span', { class: 'num' }, r.lossAmount10k || '-')
  },
  {
    title: '剩余时限',
    key: 'countdown',
    width: 120,
    render: (r: MreEvent) => {
      const c = countdown(r);
      return h(LightTag, { tone: c.tone, text: c.text });
    }
  },
  {
    title: '阶段',
    key: 'stage',
    width: 100,
    render: (r: MreEvent) => h(NTag, { size: 'tiny', bordered: false }, () => STAGE_MAP[r.stage])
  },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (r: MreEvent) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
  }
];

function flowTagType(f: MreEvent['flow'][number]): 'error' | 'success' | 'default' {
  if (f.overdue) return 'error';
  if (f.actualAt) return 'success';
  return 'default';
}

function flowStatusText(f: MreEvent['flow'][number]): string {
  if (f.overdue) return '超时';
  if (f.actualAt) return '已完成';
  return '待办';
}

const flowColumns = [
  { title: '节点', key: 'node', minWidth: 120 },
  { title: '责任角色', key: 'role', width: 120 },
  {
    title: '应完成',
    key: 'dueAt',
    width: 150,
    render: (r: MreEvent['flow'][number]) => h('span', { class: 'mono' }, r.dueAt)
  },
  {
    title: '实际完成',
    key: 'actualAt',
    width: 150,
    render: (r: MreEvent['flow'][number]) => h('span', { class: 'mono' }, r.actualAt || '—')
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: MreEvent['flow'][number]) =>
      h(NTag, { size: 'tiny', bordered: false, type: flowTagType(r) }, () => flowStatusText(r))
  }
];
</script>

<template>
  <AuditPage title="重大经营风险事件报告中心" desc="事件登记、自动定级、流转时限跟踪与销号全过程管理">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 事件 / 单位"
          clearable
          style="width: 220px"
        />
        <NSelect
          v-model:value="query.riskType"
          size="small"
          placeholder="事件类型"
          clearable
          :options="riskTypeOptions"
          style="width: 130px"
        />
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="报告级别"
          clearable
          :options="levelOptions"
          style="width: 130px"
        />
      </div>
      <NButton size="small" @click="openQuick">特急即时报告</NButton>
      <NButton size="small" type="primary" @click="openWizard">登记事件</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="stats">
        <div class="stat-card">
          <span class="stat-num">{{ stats.report ?? 0 }}</span>
          <span class="stat-label">报告类</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.filing ?? 0 }}</span>
          <span class="stat-label">备案类</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.handling ?? 0 }}</span>
          <span class="stat-label">处置中</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.closed ?? 0 }}</span>
          <span class="stat-label">已销号</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.due ?? 0 }}</span>
          <span class="stat-label">临期</span>
        </div>
        <div class="stat-card">
          <span class="stat-num danger">{{ stats.overdue ?? 0 }}</span>
          <span class="stat-label">超期</span>
        </div>
        <div class="stat-card">
          <span class="stat-num danger">{{ stats.conceal ?? 0 }}</span>
          <span class="stat-label">瞒报线索</span>
        </div>
      </div>

      <PanelCard title="事件台账" extra="倒计时：>24h 蓝色 · ≤2h 黄色 · 超期红色">
        <NDataTable
          class="dt"
          :columns="eventColumns"
          :data="filtered"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: MreEvent) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无事件记录" size="small" />
          </template>
        </NDataTable>
      </PanelCard>
    </NSpin>

    <!-- 登记事件向导 -->
    <NModal v-model:show="wizard.show" preset="card" :style="{ width: '720px' }" title="登记重大经营风险事件">
      <NSteps :current="wizard.step" size="small">
        <NStep title="基本信息" />
        <NStep title="定级测算" />
        <NStep title="确认提交" />
      </NSteps>

      <div v-if="wizard.step === 0" class="wizard-body">
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              事件名称
              <i>*</i>
            </label>
            <NInput v-model:value="wizard.form.name" size="small" />
          </div>
          <div class="f-row">
            <label>事件类型</label>
            <NSelect v-model:value="wizard.form.riskType" size="small" :options="riskTypeOptions" />
          </div>
          <div class="f-row">
            <label>
              发生单位
              <i>*</i>
            </label>
            <NInput v-model:value="wizard.form.org" size="small" />
          </div>
          <div class="f-row">
            <label>发生时间</label>
            <NInput v-model:value="wizard.form.occurTime" size="small" placeholder="2027-01-22 10:00" />
          </div>
          <div class="f-row">
            <label>发生地点</label>
            <NInput v-model:value="wizard.form.occurPlace" size="small" />
          </div>
          <div class="f-row">
            <label>损失(万元)</label>
            <NInput v-model:value="wizard.form.lossAmount10k" size="small" type="number" />
          </div>
          <div class="f-row">
            <label>责任单位</label>
            <NInput v-model:value="wizard.form.respOrg" size="small" />
          </div>
          <div class="f-row span2">
            <label>影响说明</label>
            <NInput v-model:value="wizard.form.impactDesc" type="textarea" :rows="3" size="small" />
          </div>
        </div>
      </div>

      <div v-else-if="wizard.step === 1" class="wizard-body">
        <div class="form-grid">
          <div class="f-row">
            <label>净利润目标(万元)</label>
            <NInput v-model:value="wizard.classify.profitTarget" size="small" type="number" />
          </div>
          <div class="f-row">
            <label>资产总额(万元)</label>
            <NInput v-model:value="wizard.classify.assetTotal" size="small" type="number" />
          </div>
          <div class="f-row">
            <label>处罚级别</label>
            <NSelect
              v-model:value="wizard.classify.adminPenalty"
              size="small"
              clearable
              :options="[
                { label: '省级吊销 / 停产停业', value: 'REVOKE' },
                { label: '地市级处罚', value: 'CITY_LEVEL' }
              ]"
            />
          </div>
          <div class="f-row">
            <label>国际业务命中</label>
            <NSelect
              v-model:value="wizard.classify.intlHit"
              size="small"
              :options="[
                { label: '是', value: true },
                { label: '否', value: false }
              ]"
            />
          </div>
          <div class="f-row">
            <label>舆情等级</label>
            <NSelect
              v-model:value="wizard.classify.opinionLevel"
              size="small"
              clearable
              :options="[
                { label: '一级', value: 'LEVEL_1' },
                { label: '二级', value: 'LEVEL_2' }
              ]"
            />
          </div>
        </div>
      </div>

      <div v-else class="wizard-body">
        <div v-if="wizard.result" class="classify-card">
          <div class="cc-head">
            <span>系统定级建议</span>
            <LightTag
              :tone="levelTone(wizard.result.suggestReqLevel)"
              :text="LEVEL_MAP[wizard.result.suggestReqLevel]"
            />
          </div>
          <div class="cc-line">牵头部门：{{ wizard.result.leadDept }}</div>
          <div class="cc-line">标准版本：V{{ wizard.result.standardVersion }}</div>
          <ul class="cc-hits">
            <li v-for="hit in wizard.result.hits" :key="hit.itemId">
              {{ hit.conditionName }}：{{ hit.thresholdText }}（{{ hit.actualText }}）— {{ hit.clauseRef }}
            </li>
            <li v-if="!wizard.result.hits.length">未命中明确阈值条款，级别待定，转人工确认。</li>
          </ul>
        </div>
        <div class="cc-line">
          时限预览：单位报告 1 个工作日 → 业务/法律审核 2 个工作日 → 签发报出；备案类不生成报送国务院国资委环节。
        </div>
      </div>

      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="wizard.show = false">取消</NButton>
          <NButton v-if="wizard.step > 0" size="small" @click="wizard.step -= 1">上一步</NButton>
          <NButton v-if="wizard.step < 2" size="small" type="primary" @click="nextStep">下一步</NButton>
          <NButton v-else size="small" type="primary" @click="submitWizard">提交登记</NButton>
        </div>
      </template>
    </NModal>

    <!-- 特急即时报告 -->
    <NModal
      v-model:show="quick.show"
      preset="card"
      :style="{ width: '520px' }"
      title="特急即时报告（先电话报告，1 个工作日内补书面）"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>
            报告时间
            <i>*</i>
          </label>
          <NInput v-model:value="quick.reportTime" size="small" placeholder="2027-01-22 09:30" />
        </div>
        <div class="f-row">
          <label>
            接报人
            <i>*</i>
          </label>
          <NInput v-model:value="quick.receiver" size="small" />
        </div>
        <div class="f-row">
          <label>报告方式</label>
          <NSelect
            v-model:value="quick.method"
            size="small"
            :options="[
              { label: '电话', value: '电话' },
              { label: '即时通讯', value: '即时通讯' },
              { label: '当面', value: '当面' }
            ]"
          />
        </div>
        <div class="f-row span2">
          <label>事件要点</label>
          <NInput v-model:value="quick.points" type="textarea" :rows="3" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="quick.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitQuick">记录即时报告</NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" :title="`${detail.item.no} · ${detail.item.name}`" closable>
        <div class="d-meta">
          <LightTag :tone="typeTone(detail.item.riskType)" :text="RISK_TYPE_MAP[detail.item.riskType]" />
          <LightTag :tone="levelTone(detail.item.reqLevel)" :text="LEVEL_MAP[detail.item.reqLevel]" />
          <NTag size="tiny" :bordered="false">{{ STAGE_MAP[detail.item.stage] }}</NTag>
          <span>{{ detail.item.org }}</span>
        </div>
        <p class="d-desc">{{ detail.item.impactDesc }}</p>
        <div class="d-grid">
          <div>
            <label>发生时间</label>
            {{ detail.item.occurTime }}
          </div>
          <div>
            <label>发生地点</label>
            {{ detail.item.occurPlace }}
          </div>
          <div>
            <label>损失(万元)</label>
            {{ detail.item.lossAmount10k || '-' }}
          </div>
          <div>
            <label>责任单位</label>
            {{ detail.item.respOrg }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.item.respPerson }}
          </div>
          <div>
            <label>报文 / 回执</label>
            {{ detail.item.reportNo || '待签发' }}
            <span v-if="detail.item.receiptNo">/ {{ detail.item.receiptNo }}</span>
          </div>
        </div>

        <div class="box-title">流转时间线</div>
        <NDataTable
          class="dt inner"
          :columns="flowColumns"
          :data="detail.item.flow"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: MreEvent['flow'][number]) => `${r.node}-${r.role}`"
        >
          <template #empty>
            <NEmpty description="暂无流转记录" size="small" />
          </template>
        </NDataTable>

        <div class="form-block">
          <label>驳回原因（驳回必填）</label>
          <NInput
            v-model:value="detail.rejectReason"
            type="textarea"
            :rows="2"
            size="small"
            placeholder="退回上一节点时填写"
          />
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="toastOk('导出报告单 PDF（含水印）')">导出 PDF</NButton>
            <NButton size="small" type="warning" @click="rejectFlow">驳回</NButton>
            <NButton size="small" type="primary" @click="toastOk('已完成会签 / 审核 / 签发操作')">审核通过</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-num.danger {
  color: rgb(var(--error-color));
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;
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
.dt.inner :deep(.n-data-table-th) {
  background: transparent;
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
.wizard-body {
  padding: 16px 0 4px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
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
.f-row i {
  color: rgb(var(--error-color));
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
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
.d-desc {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
  font-size: 12px;
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.box-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin: 12px 0 8px;
}
.classify-card {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  margin-bottom: 12px;
}
.cc-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 8px;
}
.cc-line {
  font-size: 12px;
  color: var(--pv-text-2);
  margin: 4px 0;
}
.cc-hits {
  margin: 8px 0 0;
  padding-left: 16px;
  font-size: 12px;
  line-height: 1.7;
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
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
@media (max-width: 1280px) {
  .stats {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>

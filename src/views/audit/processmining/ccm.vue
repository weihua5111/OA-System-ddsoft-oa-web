<script setup lang="ts">
// 20261225-chenweihua：FE-W17-02 持续监控 CCM。
// 监控规则列表（规则 / 流程 / 阈值 / 频率 / 状态 / 影响案例）；告警记录（时间 / 规则 / 案例数 / 处置状态）；
// 启停开关、立即检测内存操作；规则与告警详情抽屉。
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
  NRadio,
  NRadioGroup,
  NSelect,
  NSpin,
  NSwitch,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { procCoreApi } from '../api/proc-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { CcmAlert, CcmRule, FlowOption } from '../demo/ext/proc-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditProcCcm' });

const RULE_STATUS_MAP: Record<string, string> = { ENABLED: '启用', DISABLED: '停用' };
const RULE_TAG: Record<string, 'success' | 'default'> = { ENABLED: 'success', DISABLED: 'default' };
const ALERT_STATUS_MAP: Record<string, string> = { OPEN: '待处置', PROCESSING: '处理中', CLOSED: '已闭环' };
const ALERT_TAG: Record<string, 'warning' | 'info' | 'success'> = {
  OPEN: 'warning',
  PROCESSING: 'info',
  CLOSED: 'success'
};

const loading = ref(false);
const err = ref('');
const rules = ref<CcmRule[]>([]);
const alerts = ref<CcmAlert[]>([]);
const flowOptions = ref<FlowOption[]>([]);

const ruleQuery = reactive({
  status: null as string | null,
  flowCode: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});
const alertQuery = reactive({
  status: null as string | null,
  flowCode: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const ruleFiltered = computed(() => filterRules(rules.value, ruleQuery));
const alertFiltered = computed(() => filterAlerts(alerts.value, alertQuery));

const rulePageCount = computed(() => Math.max(1, Math.ceil(ruleFiltered.value.length / ruleQuery.pageSize)));
const alertPageCount = computed(() => Math.max(1, Math.ceil(alertFiltered.value.length / alertQuery.pageSize)));

const ruleRows = computed(() =>
  ruleFiltered.value.slice((ruleQuery.pageNum - 1) * ruleQuery.pageSize, ruleQuery.pageNum * ruleQuery.pageSize)
);
const alertRows = computed(() =>
  alertFiltered.value.slice((alertQuery.pageNum - 1) * alertQuery.pageSize, alertQuery.pageNum * alertQuery.pageSize)
);

const stats = computed(() => ({
  enabled: rules.value.filter(r => r.status === 'ENABLED').length,
  open: alerts.value.filter(a => a.status === 'OPEN').length,
  processing: alerts.value.filter(a => a.status === 'PROCESSING').length,
  closed: alerts.value.filter(a => a.status === 'CLOSED').length
}));

function filterRules(list: CcmRule[], q: typeof ruleQuery): CcmRule[] {
  const text = q.keyword.trim().toLowerCase();
  return list.filter(r => {
    if (q.status && r.status !== q.status) return false;
    if (q.flowCode && r.flowCode !== q.flowCode) return false;
    if (text && !r.ruleName.toLowerCase().includes(text) && !r.owner.toLowerCase().includes(text)) return false;
    return true;
  });
}

function filterAlerts(list: CcmAlert[], q: typeof alertQuery): CcmAlert[] {
  const text = q.keyword.trim().toLowerCase();
  return list.filter(a => {
    if (q.status && a.status !== q.status) return false;
    if (q.flowCode && a.flowCode !== q.flowCode) return false;
    if (text && !a.ruleName.toLowerCase().includes(text) && !a.summary.toLowerCase().includes(text)) return false;
    return true;
  });
}

function flowName(code: string): string {
  return flowOptions.value.find(f => f.code === code)?.name || code;
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [r, a] = await Promise.all([procCoreApi.ccm.rules(ruleQuery), procCoreApi.ccm.alerts(alertQuery)]);
    rules.value = r;
    alerts.value = a;
  } catch (e) {
    err.value = errText(e);
    rules.value = [];
    alerts.value = [];
  } finally {
    loading.value = false;
  }
}

async function loadFlows(): Promise<void> {
  flowOptions.value = await procCoreApi.mining.flowOptions();
}

onMounted(async () => {
  await loadFlows();
  await load();
});

async function toggleRule(rule: CcmRule, enabled: boolean): Promise<void> {
  try {
    await procCoreApi.ccm.toggle(rule.id, enabled ? 'ENABLED' : 'DISABLED');
    toastOk(enabled ? '规则已启用' : '规则已停用');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const detail = reactive({
  show: false,
  kind: 'rule' as 'rule' | 'alert',
  rule: null as CcmRule | null,
  alert: null as CcmAlert | null
});

async function runCheck(): Promise<void> {
  try {
    const res = await procCoreApi.ccm.runCheck();
    toastOk(`已检测 ${res.checked} 条规则，命中 ${res.hit} 条告警`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function nowText(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// 演示态告警处置轨迹（模块级响应式；proc-core API 暂无处置接口，状态在内存行对象上更新）
type AlertTrail = { at: string; action: string; operator: string; note?: string };
const alertTrailMap = reactive<Record<string, AlertTrail[]>>({});
function ensureAlertTrail(a: CcmAlert): AlertTrail[] {
  if (!alertTrailMap[a.id]) {
    alertTrailMap[a.id] = [
      { at: a.time, action: '告警产生', operator: 'CCM 监控引擎', note: a.summary },
      ...(a.status !== 'OPEN'
        ? [
            {
              at: a.time,
              action: `当前状态：${ALERT_STATUS_MAP[a.status]}（演示初始状态）`,
              operator: a.handler || '监控值班人'
            }
          ]
        : [])
    ];
  }
  return alertTrailMap[a.id];
}

const disposeModal = reactive({
  show: false,
  saving: false,
  id: '',
  status: 'PROCESSING' as 'PROCESSING' | 'CLOSED',
  note: ''
});

function openDispose(a: CcmAlert): void {
  ensureAlertTrail(a);
  disposeModal.id = a.id;
  disposeModal.status = a.status === 'OPEN' ? 'PROCESSING' : 'CLOSED';
  disposeModal.note = '';
  disposeModal.show = true;
}

async function submitDispose(): Promise<void> {
  const alert = alerts.value.find(a => a.id === disposeModal.id) || detail.alert;
  if (!alert) {
    toastError('告警记录不存在，请刷新后重试');
    return;
  }
  if (disposeModal.status === 'CLOSED' && !disposeModal.note.trim()) {
    toastError('闭环时必须填写处置说明');
    return;
  }
  disposeModal.saving = true;
  try {
    const prev = ALERT_STATUS_MAP[alert.status];
    alert.status = disposeModal.status;
    if (!alert.handler || alert.handler === '未分配') alert.handler = '审计监察部值班人（演示）';
    alertTrailMap[alert.id] ||= [];
    alertTrailMap[alert.id].unshift({
      at: nowText(),
      action: `处置流转：${prev} → ${ALERT_STATUS_MAP[alert.status]}`,
      operator: alert.handler,
      note: disposeModal.note.trim() || (disposeModal.status === 'PROCESSING' ? '已受理，正在核查' : '处置完成并闭环')
    });
    toastOk(disposeModal.status === 'CLOSED' ? '告警已闭环，轨迹已记录' : '告警已受理，状态更新为处理中');
    disposeModal.show = false;
    if (detail.alert && detail.alert.id === alert.id) {
      detail.alert = alert;
    }
    await load();
  } finally {
    disposeModal.saving = false;
  }
}

// ---------------- 详情抽屉 ----------------

function openRule(r: CcmRule): void {
  detail.kind = 'rule';
  detail.rule = r;
  detail.alert = null;
  detail.show = true;
}

function openAlert(a: CcmAlert): void {
  detail.kind = 'alert';
  detail.alert = a;
  detail.rule = null;
  detail.show = true;
}

const ruleColumns = [
  { title: '编号', key: 'id', width: 110, render: (r: CcmRule) => h('span', { class: 'mono' }, r.id) },
  {
    title: '规则名称',
    key: 'ruleName',
    minWidth: 160,
    render: (r: CcmRule) => h('button', { class: 'link', type: 'button', onClick: () => openRule(r) }, () => r.ruleName)
  },
  { title: '对应流程', key: 'flowCode', width: 130, render: (r: CcmRule) => flowName(r.flowCode) },
  { title: '阈值口径', key: 'threshold', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '频率', key: 'frequency', width: 90 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: CcmRule) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => toggleRule(r, r.status !== 'ENABLED') },
        {
          trigger: () =>
            h(NSwitch, { value: r.status === 'ENABLED', size: 'small', 'onUpdate:value': () => undefined }),
          default: () =>
            r.status === 'ENABLED'
              ? `确认停用监控规则「${r.ruleName}」？停用后不再产生新告警。`
              : `确认启用监控规则「${r.ruleName}」？启用后按频率持续检测。`
        }
      )
  },
  {
    title: '影响案例',
    key: 'impactedCases',
    width: 90,
    render: (r: CcmRule) => h('span', { class: 'num' }, r.impactedCases)
  },
  {
    title: '最近触发',
    key: 'lastTriggered',
    width: 150,
    render: (r: CcmRule) => h('span', { class: 'sub-text' }, r.lastTriggered)
  },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    render: (r: CcmRule) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openRule(r) }, () => '详情')
  }
];

const alertColumns = [
  { title: '触发时间', key: 'time', width: 150, render: (a: CcmAlert) => h('span', { class: 'sub-text' }, a.time) },
  {
    title: '规则名称',
    key: 'ruleName',
    minWidth: 160,
    render: (a: CcmAlert) =>
      h('button', { class: 'link', type: 'button', onClick: () => openAlert(a) }, () => a.ruleName)
  },
  { title: '对应流程', key: 'flowCode', width: 130, render: (a: CcmAlert) => flowName(a.flowCode) },
  {
    title: '影响案例',
    key: 'impactCases',
    width: 90,
    render: (a: CcmAlert) => h('span', { class: 'num' }, a.impactCases)
  },
  {
    title: '处置状态',
    key: 'status',
    width: 110,
    render: (a: CcmAlert) =>
      h(NTag, { size: 'small', bordered: false, type: ALERT_TAG[a.status] }, () => ALERT_STATUS_MAP[a.status])
  },
  { title: '处理人', key: 'handler', width: 100 },
  { title: '摘要', key: 'summary', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    render: (a: CcmAlert) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openAlert(a) }, () => '详情')
  }
];
</script>

<template>
  <AuditPage title="持续监控 CCM" desc="关键流程规则化持续监控：阈值、检测频率与告警处置闭环跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="ruleQuery.status"
          size="small"
          placeholder="状态"
          clearable
          :options="
            (
              [
                ['ENABLED', '启用'],
                ['DISABLED', '停用']
              ] as const
            ).map(([v, l]) => ({ label: l, value: v }))
          "
          style="width: 110px"
          @update:value="((ruleQuery.pageNum = 1), load)"
        />
        <NSelect
          v-model:value="ruleQuery.flowCode"
          size="small"
          placeholder="对应流程"
          clearable
          :options="flowOptions.map(f => ({ label: f.name, value: f.code }))"
          style="width: 160px"
          @update:value="((ruleQuery.pageNum = 1), load)"
        />
        <NInput
          v-model:value="ruleQuery.keyword"
          size="small"
          placeholder="规则 / 责任人"
          clearable
          style="width: 180px"
          @keyup.enter="((ruleQuery.pageNum = 1), load)"
        />
      </AuditFilterBar>
      <AuditFilterBar>
        <NSelect
          v-model:value="alertQuery.status"
          size="small"
          placeholder="处置状态"
          clearable
          :options="
            (
              [
                ['OPEN', '待处置'],
                ['PROCESSING', '处理中'],
                ['CLOSED', '已闭环']
              ] as const
            ).map(([v, l]) => ({ label: l, value: v }))
          "
          style="width: 120px"
          @update:value="((alertQuery.pageNum = 1), load)"
        />
        <NSelect
          v-model:value="alertQuery.flowCode"
          size="small"
          placeholder="对应流程"
          clearable
          :options="flowOptions.map(f => ({ label: f.name, value: f.code }))"
          style="width: 160px"
          @update:value="((alertQuery.pageNum = 1), load)"
        />
        <NInput
          v-model:value="alertQuery.keyword"
          size="small"
          placeholder="规则 / 摘要"
          clearable
          style="width: 180px"
          @keyup.enter="((alertQuery.pageNum = 1), load)"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NPopconfirm @positive-click="runCheck">
        <template #trigger>
          <NButton size="small" type="primary" :loading="loading">立即检测</NButton>
        </template>
        确认立即对全部启用规则执行一次检测？检测结果将刷新告警时间。
      </NPopconfirm>
    </template>

    <div class="kpi-row">
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.enabled }}</span>
        <span class="kpi-label">启用规则</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.open }}</span>
        <span class="kpi-label">待处置告警</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.processing }}</span>
        <span class="kpi-label">处理中</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.closed }}</span>
        <span class="kpi-label">已闭环</span>
      </div>
    </div>

    <PanelCard title="监控规则列表" :extra="`共 ${ruleFiltered.length} 条`">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="ruleColumns"
          :data="ruleRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: CcmRule) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无监控规则" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">第 {{ ruleQuery.pageNum }} / {{ rulePageCount }} 页</span>
        <NButton size="tiny" :disabled="ruleQuery.pageNum <= 1" @click="((ruleQuery.pageNum -= 1), load)">
          上一页
        </NButton>
        <NButton size="tiny" :disabled="ruleQuery.pageNum >= rulePageCount" @click="((ruleQuery.pageNum += 1), load)">
          下一页
        </NButton>
      </div>
    </PanelCard>

    <PanelCard title="告警记录" :extra="`共 ${alertFiltered.length} 条`">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="alertColumns"
          :data="alertRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(a: CcmAlert) => a.id"
        >
          <template #empty>
            <NEmpty description="暂无告警记录" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">第 {{ alertQuery.pageNum }} / {{ alertPageCount }} 页</span>
        <NButton size="tiny" :disabled="alertQuery.pageNum <= 1" @click="((alertQuery.pageNum -= 1), load)">
          上一页
        </NButton>
        <NButton
          size="tiny"
          :disabled="alertQuery.pageNum >= alertPageCount"
          @click="((alertQuery.pageNum += 1), load)"
        >
          下一页
        </NButton>
      </div>
    </PanelCard>

    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.kind === 'rule' && detail.rule" :title="detail.rule.ruleName" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="RULE_TAG[detail.rule.status]">
            {{ RULE_STATUS_MAP[detail.rule.status] }}
          </NTag>
          <span>{{ flowName(detail.rule.flowCode) }}</span>
          <span>{{ detail.rule.frequency }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>规则编号</label>
            {{ detail.rule.id }}
          </div>
          <div>
            <label>影响案例</label>
            {{ detail.rule.impactedCases }}
          </div>
          <div>
            <label>最近触发</label>
            {{ detail.rule.lastTriggered }}
          </div>
        </div>
        <div class="d-block">
          <label>阈值口径</label>
          <p>{{ detail.rule.threshold }}</p>
        </div>
        <div class="d-block">
          <label>规则说明</label>
          <p>{{ detail.rule.description }}</p>
        </div>
        <div class="d-block">
          <label>责任人</label>
          <p>{{ detail.rule.owner }}</p>
        </div>
      </NDrawerContent>

      <NDrawerContent v-if="detail.kind === 'alert' && detail.alert" :title="detail.alert.ruleName" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="ALERT_TAG[detail.alert.status]">
            {{ ALERT_STATUS_MAP[detail.alert.status] }}
          </NTag>
          <span>{{ flowName(detail.alert.flowCode) }}</span>
          <span>{{ detail.alert.time }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>告警编号</label>
            {{ detail.alert.id }}
          </div>
          <div>
            <label>影响案例</label>
            {{ detail.alert.impactCases }}
          </div>
          <div>
            <label>处理人</label>
            {{ detail.alert.handler }}
          </div>
        </div>
        <div class="d-block">
          <label>告警摘要</label>
          <p>{{ detail.alert.summary }}</p>
        </div>
        <div class="d-block">
          <label>处置操作</label>
          <div class="drawer-ops">
            <NButton
              v-if="detail.alert.status !== 'CLOSED'"
              size="small"
              type="primary"
              @click="openDispose(detail.alert)"
            >
              {{ detail.alert.status === 'OPEN' ? '受理并处置' : '闭环处置' }}
            </NButton>
            <NTag v-else size="small" :bordered="false" type="success">该告警已闭环</NTag>
          </div>
        </div>
        <div class="d-block">
          <label>处置轨迹（{{ alertTrailMap[detail.alert.id]?.length || 0 }}）</label>
          <ul v-if="alertTrailMap[detail.alert.id]?.length" class="trail-list">
            <li v-for="(t, i) in alertTrailMap[detail.alert.id]" :key="i" class="trail-item">
              <span class="trail-dot" />
              <div class="trail-body">
                <div class="trail-head">
                  <b>{{ t.action }}</b>
                  <span class="mono">{{ t.at }}</span>
                </div>
                <div class="trail-meta">
                  {{ t.operator }}
                  <template v-if="t.note">· {{ t.note }}</template>
                </div>
              </div>
            </li>
          </ul>
          <NEmpty v-else description="暂无处置轨迹" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 告警处置弹窗 -->
    <NModal v-model:show="disposeModal.show" preset="card" title="告警处置" style="width: 480px">
      <div class="dispose-form">
        <div class="f-row">
          <label>处置结果</label>
          <NRadioGroup v-model:value="disposeModal.status">
            <NRadio value="PROCESSING">受理 / 处理中</NRadio>
            <NRadio value="CLOSED">闭环</NRadio>
          </NRadioGroup>
        </div>
        <div class="f-row align-start">
          <label>
            处置说明
            <i v-if="disposeModal.status === 'CLOSED'">*</i>
          </label>
          <NInput
            v-model:value="disposeModal.note"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="200"
            show-count
            :placeholder="disposeModal.status === 'CLOSED' ? '闭环时必须填写核查与处置说明' : '可填写受理说明（选填）'"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="disposeModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="disposeModal.saving" @click="submitDispose">提交处置</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.ops) {
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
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
}
.drawer-ops {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.dispose-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.f-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.f-row label {
  font-size: 12px;
  color: var(--pv-muted);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
  margin-left: 2px;
}
.f-row.align-start {
  align-items: stretch;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.trail-list {
  list-style: none;
  margin: 0;
  padding: 0 0 0 4px;
}
.trail-item {
  position: relative;
  display: flex;
  gap: 10px;
  padding: 0 0 14px 14px;
  border-left: 1px solid var(--pv-border-soft);
}
.trail-item:last-child {
  padding-bottom: 0;
}
.trail-dot {
  position: absolute;
  left: -4px;
  top: 3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pv-primary);
}
.trail-body {
  min-width: 0;
}
.trail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text);
}
.trail-head .mono {
  font-size: 11px;
  color: var(--pv-muted);
}
.trail-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
</style>

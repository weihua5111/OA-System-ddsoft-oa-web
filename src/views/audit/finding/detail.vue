<script setup lang="ts">
// 20261225-chenweihua：G2-审计发现详情（动态 id）。
// 基本信息 / 事实描述 / 定性依据 / 影响与金额 / 原因分析 / 审计建议 / 证据清单（关联 EVD/WP）/ 整改要求 / 流转时间线；
// 编辑要点弹窗、确认 / 下发整改 / 销号；记录不存在 NEmpty + 返回列表。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { findingReportApi } from '../api/finding-report-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { FINDING_SEVERITY_MAP, FINDING_STATUS_MAP } from '../demo/ext/finding-report';
import type { Finding } from '../demo/ext/finding-report';
import { c05Advice, downloadWordDoc, fileStamp } from '../demo/ext/depth-C05';

defineOptions({ name: 'AuditFindingDetail' });

const aiAdvice = c05Advice('finding/detail');

function dateToTs(v: string): number | null {
  if (!v) return null;
  const t = new Date(`${v}T00:00:00`).getTime();
  return Number.isNaN(t) ? null : t;
}
function tsToDate(v: number | null): string {
  if (!v) return '';
  const d = new Date(v);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const route = useRoute();
const router = useRouter();
const findingId = String(route.params.id || '');

const loading = ref(false);
const err = ref('');
const notFound = ref(false);
const finding = ref<Finding | null>(null);

const editModal = reactive({
  show: false,
  saving: false,
  form: { facts: '', impact: '', cause: '', suggestion: '', basis: '', deadline: '' }
});

function severityTagType(s: Finding['severity']): 'error' | 'warning' | 'info' {
  if (s === 'MAJOR') return 'error';
  if (s === 'MEDIUM') return 'warning';
  return 'info';
}

function statusTagType(s: Finding['status']): 'default' | 'info' | 'success' | 'warning' {
  if (s === 'CLOSED') return 'success';
  if (s === 'RECTIFIED') return 'info';
  if (s === 'ISSUED') return 'warning';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  notFound.value = false;
  try {
    finding.value = await findingReportApi.finding.get(findingId);
  } catch (e) {
    err.value = errText(e);
    finding.value = null;
    notFound.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function openEdit(): void {
  if (!finding.value) return;
  editModal.form = {
    facts: finding.value.facts,
    impact: finding.value.impact,
    cause: finding.value.cause,
    suggestion: finding.value.suggestion,
    basis: finding.value.basis,
    deadline: finding.value.deadline
  };
  editModal.show = true;
}

async function saveEdit(): Promise<void> {
  if (!finding.value) return;
  if (!editModal.form.facts.trim()) {
    toastError('请填写问题事实描述');
    return;
  }
  if (editModal.form.deadline && !/^\d{4}-\d{2}-\d{2}$/.test(editModal.form.deadline)) {
    toastError('整改时限格式应为 YYYY-MM-DD');
    return;
  }
  editModal.saving = true;
  try {
    await findingReportApi.finding.update(finding.value.id, { ...editModal.form, facts: editModal.form.facts.trim() });
    toastOk('要点已保存，变更已写入流转记录');
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

async function confirm(): Promise<void> {
  if (!finding.value) return;
  try {
    await findingReportApi.finding.confirm(finding.value.id);
    toastOk('已确认发现');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function issue(): Promise<void> {
  if (!finding.value) return;
  try {
    await findingReportApi.finding.issue(finding.value.id);
    toastOk('已下发整改');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function close(): Promise<void> {
  if (!finding.value) return;
  try {
    await findingReportApi.finding.close(finding.value.id);
    toastOk('已销号');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const evidenceList = computed(() => finding.value?.evidence || []);

type EvidenceRow = NonNullable<Finding['evidence']>[number];

// ---------------- 证据关联维护（子表 CRUD） ----------------

const evdModal = reactive({
  show: false,
  saving: false,
  form: { evdNo: '', title: '', kind: '证据底稿' }
});

function openEvdCreate(): void {
  evdModal.form = { evdNo: '', title: '', kind: '证据底稿' };
  evdModal.show = true;
}

async function submitEvd(): Promise<void> {
  if (!finding.value) return;
  if (!evdModal.form.title.trim()) {
    toastError('请填写证据名称');
    return;
  }
  evdModal.saving = true;
  try {
    await findingReportApi.finding.evidenceAdd(finding.value.id, {
      evdNo: evdModal.form.evdNo.trim(),
      title: evdModal.form.title.trim(),
      kind: evdModal.form.kind.trim() || '证据底稿'
    });
    toastOk('证据已关联并写入轨迹');
    evdModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    evdModal.saving = false;
  }
}

async function removeEvidence(ev: EvidenceRow): Promise<void> {
  if (!finding.value) return;
  try {
    await findingReportApi.finding.evidenceRemove(finding.value.id, ev.evdNo);
    toastOk(`已解除证据 ${ev.evdNo} 的关联`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportWord(): void {
  if (!finding.value) return;
  const f = finding.value;
  downloadWordDoc(`审计发现-${f.id}-${fileStamp()}.doc`, `审计发现 ${f.id}`, {
    header: ['项目', '内容'],
    rows: [
      ['发现标题', f.title],
      ['被审计单位', f.orgName],
      ['类别 / 严重程度', `${f.category} / ${FINDING_SEVERITY_MAP[f.severity]}`],
      ['金额（万元）', f.amount.toFixed(1)],
      ['状态', FINDING_STATUS_MAP[f.status]],
      ['整改时限', f.deadline],
      ['条件（事实）', f.facts],
      ['标准（定性依据）', f.basis],
      ['原因（Cause）', f.cause],
      ['影响（Impact）', f.impact],
      ['建议（Suggestion）', f.suggestion],
      ['关联证据', f.evidence.map(e => `${e.evdNo} ${e.title}`).join('；')]
    ]
  });
  toastOk('已导出 Word 文档（.doc）');
}

const evidenceColumns = [
  { title: '证据编号', key: 'evdNo', width: 150, render: (ev: EvidenceRow) => h('span', { class: 'mono' }, ev.evdNo) },
  { title: '证据名称', key: 'title', minWidth: 200 },
  { title: '类型', key: 'kind', width: 110 },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (ev: EvidenceRow) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => router.push('/audit/evidence/list') },
          () => '查看证据'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeEvidence(ev) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '解除关联'),
            default: () => `解除证据 ${ev.evdNo} 与本发现的关联？证据底稿本身不会被删除。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    :title="finding ? finding.title : '审计发现详情'"
    desc="发现事实、定性依据、影响金额、原因分析、审计建议、证据清单与整改流转记录"
  >
    <AiAdvice v-if="aiAdvice" :advice="aiAdvice" page-key="finding/detail" />
    <template #actions>
      <NButton size="small" @click="router.push('/audit/finding/list')">返回发现列表</NButton>
      <NButton size="small" @click="router.push('/audit/evidence/list')">证据清单</NButton>
      <NButton size="small" :disabled="!finding" @click="exportWord">导出 Word</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">
        加载失败：{{ err }}
        <NButton size="tiny" type="primary" text @click="load">重试</NButton>
      </div>
      <div v-if="notFound && !loading" class="missing">
        <NEmpty description="未找到对应记录" size="small" />
        <div class="missing-actions">
          <NButton size="small" type="primary" @click="router.push('/audit/finding/list')">返回发现列表</NButton>
        </div>
      </div>

      <div v-else-if="finding" class="profile">
        <section class="head-card">
          <div class="head-main">
            <div class="head-name">
              {{ finding.title }}
              <span class="head-code mono">{{ finding.id }}</span>
            </div>
            <div class="head-meta">
              <NTag size="small" :bordered="false" :type="severityTagType(finding.severity)">
                {{ FINDING_SEVERITY_MAP[finding.severity] }}
              </NTag>
              <NTag size="small" :bordered="false" :type="statusTagType(finding.status)">
                {{ FINDING_STATUS_MAP[finding.status] }}
              </NTag>
              <span>类别：{{ finding.category }}</span>
              <span>被审计单位：{{ finding.orgName }}</span>
            </div>
          </div>
          <div class="head-amount">
            <div class="amount-num">{{ finding.amount.toFixed(1) }}</div>
            <div class="amount-label">问题金额（万元）</div>
          </div>
        </section>

        <div class="grid-2">
          <section class="panel">
            <div class="panel-title">问题事实描述</div>
            <p class="panel-text">{{ finding.facts || '-' }}</p>
          </section>
          <section class="panel">
            <div class="panel-title">定性依据 / 违反制度</div>
            <p class="panel-text">{{ finding.basis || '-' }}</p>
          </section>
          <section class="panel">
            <div class="panel-title">影响与风险</div>
            <p class="panel-text">{{ finding.impact || '-' }}</p>
          </section>
          <section class="panel">
            <div class="panel-title">原因分析</div>
            <p class="panel-text">{{ finding.cause || '-' }}</p>
          </section>
        </div>

        <section class="panel">
          <div class="panel-title">审计建议</div>
          <p class="panel-text">{{ finding.suggestion || '-' }}</p>
        </section>

        <section class="panel">
          <div class="panel-title panel-title-row">
            <span>证据清单（{{ evidenceList.length }}）</span>
            <NButton size="tiny" type="primary" @click="openEvdCreate">关联证据</NButton>
          </div>
          <NDataTable
            class="dt"
            :columns="evidenceColumns"
            :data="evidenceList"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(ev: EvidenceRow) => ev.evdNo"
          >
            <template #empty>
              <NEmpty description="暂无关联证据，可关联证据底稿或手工登记" size="small">
                <template #extra>
                  <NButton size="small" type="primary" @click="openEvdCreate">关联证据</NButton>
                </template>
              </NEmpty>
            </template>
          </NDataTable>
        </section>

        <section class="panel">
          <div class="panel-title">整改要求与时限</div>
          <div class="d-grid">
            <div>
              <label>整改时限</label>
              {{ finding.deadline }}
            </div>
            <div>
              <label>所属项目</label>
              {{ finding.projectName }}
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-title">流转记录</div>
          <div class="timeline">
            <div v-for="(t, i) in finding.timeline" :key="i" class="tl-item">
              <div class="tl-dot" />
              <div class="tl-body">
                <div class="tl-action">{{ t.action }}</div>
                <div class="tl-meta">{{ t.actor }} · {{ t.time }}</div>
              </div>
            </div>
            <div v-if="!finding.timeline.length" class="tl-empty">
              <NEmpty description="暂无流转记录" size="small" />
            </div>
          </div>
        </section>

        <div class="ops-bar">
          <NButton size="small" @click="openEdit">编辑要点</NButton>
          <NPopconfirm
            v-if="finding.status === 'PENDING_CONFIRM' || finding.status === 'DRAFT'"
            positive-text="确认"
            negative-text="取消"
            @positive-click="confirm"
          >
            <template #trigger>
              <NButton size="small" type="warning">确认发现</NButton>
            </template>
            确认后发现进入已确认状态并写入流转记录，确认无误？
          </NPopconfirm>
          <NButton v-else size="small" type="warning" disabled>确认发现</NButton>
          <NPopconfirm
            v-if="finding.status === 'CONFIRMED'"
            positive-text="下发"
            negative-text="取消"
            @positive-click="issue"
          >
            <template #trigger>
              <NButton size="small" type="warning">下发整改</NButton>
            </template>
            下发后整改要求将通知被审计单位，确认下发？
          </NPopconfirm>
          <NButton v-else size="small" type="warning" disabled>下发整改</NButton>
          <NPopconfirm
            v-if="finding.status === 'RECTIFIED'"
            positive-text="销号"
            negative-text="取消"
            @positive-click="close"
          >
            <template #trigger>
              <NButton size="small" type="success">问题销号</NButton>
            </template>
            销号后发现关闭，确认整改证据齐备并销号？
          </NPopconfirm>
          <NButton v-else size="small" type="success" disabled>问题销号</NButton>
        </div>
      </div>
    </NSpin>

    <!-- 编辑要点 -->
    <NDrawer v-model:show="editModal.show" :width="640" placement="right">
      <NDrawerContent title="编辑发现要点" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>事实描述</label>
            <NInput v-model:value="editModal.form.facts" type="textarea" size="small" :rows="3" />
          </div>
          <div class="f-row span2">
            <label>定性依据</label>
            <NInput v-model:value="editModal.form.basis" type="textarea" size="small" :rows="2" />
          </div>
          <div class="f-row span2">
            <label>影响与风险</label>
            <NInput v-model:value="editModal.form.impact" type="textarea" size="small" :rows="2" />
          </div>
          <div class="f-row span2">
            <label>原因分析</label>
            <NInput v-model:value="editModal.form.cause" type="textarea" size="small" :rows="2" />
          </div>
          <div class="f-row span2">
            <label>审计建议</label>
            <NInput v-model:value="editModal.form.suggestion" type="textarea" size="small" :rows="2" />
          </div>
          <div class="f-row">
            <label>整改时限</label>
            <NDatePicker
              :value="dateToTs(editModal.form.deadline)"
              type="date"
              size="small"
              clearable
              style="width: 100%"
              placeholder="选择整改时限"
              @update:value="(v: number | null) => (editModal.form.deadline = tsToDate(v))"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="editModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="editModal.saving" @click="saveEdit">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 关联证据 -->
    <NDrawer v-model:show="evdModal.show" :width="480" placement="right">
      <NDrawerContent title="关联审计证据" closable>
        <div class="form-grid single">
          <div class="f-row">
            <label>证据编号</label>
            <NInput v-model:value="evdModal.form.evdNo" size="small" placeholder="留空自动生成 EVD-2026-XX" />
          </div>
          <div class="f-row">
            <label>
              证据名称
              <i>*</i>
            </label>
            <NInput
              v-model:value="evdModal.form.title"
              size="small"
              maxlength="120"
              placeholder="如：银行对账单及余额调节表"
            />
          </div>
          <div class="f-row">
            <label>证据类型</label>
            <NInput
              v-model:value="evdModal.form.kind"
              size="small"
              maxlength="30"
              placeholder="证据底稿 / 凭证 / 合同 / 函证"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="evdModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="evdModal.saving" @click="submitEvd">确认关联</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.date-native {
  width: 100%;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text);
  font-size: 12px;
  box-sizing: border-box;
}
.date-native:focus {
  outline: none;
  border-color: var(--pv-primary);
}
.missing {
  padding: 32px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}
.missing-actions {
  display: flex;
  gap: 12px;
}
.profile {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.head-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.head-main {
  min-width: 0;
}
.head-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
}
.head-code {
  margin-left: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.head-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.head-amount {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 110px;
}
.amount-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.amount-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.panel {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.form-grid.single {
  grid-template-columns: minmax(0, 1fr);
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.panel-text {
  margin: 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--pv-text);
  white-space: pre-wrap;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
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
.tl-empty {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.tl-item {
  display: flex;
  gap: 12px;
}
.tl-dot {
  flex: 0 0 8px;
  width: 8px;
  height: 8px;
  margin-top: 4px;
  border-radius: 50%;
  background: rgb(var(--primary-color));
}
.tl-body {
  min-width: 0;
}
.tl-action {
  font-size: 13px;
  color: var(--pv-text);
}
.tl-meta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-muted);
}
.ops-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
@media (max-width: 1280px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

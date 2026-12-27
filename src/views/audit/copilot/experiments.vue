<script setup lang="ts">
// 20261225-chenweihua：FE-W25-05 实验与评测。
// A/B 实验列表（状态 / 结论筛选 + 关键词 + 分页）+ 评测集列表；详情抽屉含指标对比条；新建实验弹窗。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { mgApi } from '../api/mg-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AiExperiment, EvalSet, ExperimentConclusion, ExperimentStatus } from '../demo/ext/mg-core';

defineOptions({ name: 'CopilotExperiments' });

const loading = ref(false);
const err = ref('');
const rows = ref<AiExperiment[]>([]);
const total = ref(0);
const evalSets = ref<EvalSet[]>([]);

const query = reactive({
  keyword: '',
  status: null as ExperimentStatus | null,
  conclusion: null as ExperimentConclusion | null,
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const STATUS_MAP: Record<ExperimentStatus, string> = { RUNNING: '进行中', DONE: '已结束', ARCHIVED: '已归档' };
const CONCLUSION_MAP: Record<ExperimentConclusion, string> = {
  WIN_A: '版本 A 胜出',
  WIN_B: '版本 B 胜出',
  TIE: '无差异',
  FAIL: '未达标'
};
const STATUS_OPTIONS = [
  { label: '进行中', value: 'RUNNING' },
  { label: '已结束', value: 'DONE' },
  { label: '已归档', value: 'ARCHIVED' }
];
const CONCLUSION_OPTIONS = [
  { label: '版本 A 胜出', value: 'WIN_A' },
  { label: '版本 B 胜出', value: 'WIN_B' },
  { label: '无差异', value: 'TIE' },
  { label: '未达标', value: 'FAIL' }
];

const STATUS_TAG_TYPE: Record<ExperimentStatus, 'warning' | 'success' | 'default'> = {
  RUNNING: 'warning',
  DONE: 'success',
  ARCHIVED: 'default'
};
const CONCLUSION_TAG_TYPE: Record<ExperimentConclusion, 'success' | 'info' | 'error'> = {
  WIN_A: 'success',
  WIN_B: 'success',
  TIE: 'info',
  FAIL: 'error'
};
function statusTagType(s: ExperimentStatus): 'warning' | 'success' | 'default' {
  return STATUS_TAG_TYPE[s];
}
function conclusionTagType(c: ExperimentConclusion): 'success' | 'info' | 'error' {
  return CONCLUSION_TAG_TYPE[c];
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function nowText(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// 演示态审批/流转轨迹（模块级响应式，会话内保留；mg-core 演示库不在本次改动范围，状态在内存行对象上更新）
type TrailEntry = { at: string; action: string; operator: string; note?: string };
const trailMap = reactive<Record<string, TrailEntry[]>>({});
function ensureTrail(row: AiExperiment): TrailEntry[] {
  if (!trailMap[row.id]) {
    trailMap[row.id] = [
      {
        at: row.startDate,
        action: '实验创建',
        operator: row.owner || '实验负责人',
        note: `${row.variantA} vs ${row.variantB}`
      },
      { at: row.startDate, action: `初始状态：${STATUS_MAP[row.status]}`, operator: '系统（演示初始状态）' }
    ];
  }
  return trailMap[row.id];
}
function pushTrail(id: string, action: string, note?: string): void {
  trailMap[id] ||= [];
  trailMap[id].unshift({ at: nowText(), action, operator: '模型治理负责人（演示）', note });
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, sets] = await Promise.all([mgApi.experiment.page({ ...query }), mgApi.experiment.evalSets()]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    evalSets.value = sets;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}
function reset(): void {
  query.keyword = '';
  query.status = null;
  query.conclusion = null;
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as AiExperiment | null });

async function openDetail(row: AiExperiment): Promise<void> {
  try {
    detail.item = await mgApi.experiment.detail(row.id);
    ensureTrail(detail.item);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新建实验 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    name: '',
    variantA: '',
    variantB: '',
    metric: '',
    sampleSize: null as number | null,
    owner: '',
    desc: ''
  }
});

function openCreate(): void {
  modal.form = { name: '', variantA: '', variantB: '', metric: '', sampleSize: null, owner: '', desc: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写实验名称');
    return;
  }
  if (!modal.form.variantA.trim() || !modal.form.variantB.trim()) {
    toastError('请填写对比版本 A 与 B');
    return;
  }
  if (!modal.form.metric.trim()) {
    toastError('请填写评测指标');
    return;
  }
  if (modal.form.sampleSize === null || !Number.isFinite(modal.form.sampleSize) || modal.form.sampleSize <= 0) {
    toastError('样本量须为大于 0 的整数');
    return;
  }
  if (!modal.form.owner.trim()) {
    toastError('请填写实验负责人');
    return;
  }
  modal.saving = true;
  try {
    await mgApi.experiment.create({ ...modal.form, sampleSize: Math.floor(Number(modal.form.sampleSize)) });
    toastOk('实验已创建，进入数据采集阶段');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 实验审批与状态流转（演示态页面留痕） ----------------

const approveModal = reactive({
  show: false,
  saving: false,
  id: '',
  decision: 'APPROVED' as 'APPROVED' | 'REJECTED',
  note: ''
});

function openApprove(row: AiExperiment): void {
  approveModal.id = row.id;
  approveModal.decision = 'APPROVED';
  approveModal.note = '';
  approveModal.show = true;
}

async function submitApprove(): Promise<void> {
  const row =
    rows.value.find(r => r.id === approveModal.id) ||
    (detail.item && detail.item.id === approveModal.id ? detail.item : null);
  if (!row) {
    toastError('实验记录不存在，请刷新后重试');
    return;
  }
  if (approveModal.decision === 'REJECTED' && !approveModal.note.trim()) {
    toastError('驳回时必须填写审批意见');
    return;
  }
  approveModal.saving = true;
  try {
    ensureTrail(row);
    if (approveModal.decision === 'APPROVED') {
      pushTrail(row.id, '审批通过', approveModal.note.trim() || '同意按实验结论推进');
      if (row.status === 'RUNNING') {
        row.status = 'DONE';
        pushTrail(row.id, '状态流转：进行中 → 已结束', '审批通过后结项');
      }
      toastOk('审批通过，状态与轨迹已更新');
    } else {
      pushTrail(row.id, '审批驳回', approveModal.note.trim());
      toastOk('已驳回，审批意见已记录');
    }
    approveModal.show = false;
  } finally {
    approveModal.saving = false;
  }
}

function archive(row: AiExperiment): void {
  const prev = STATUS_MAP[row.status];
  row.status = 'ARCHIVED';
  pushTrail(row.id, `状态流转：${prev} → 已归档`, '实验资料归档留存');
  toastOk('实验已归档，轨迹已记录');
}

const experimentColumns = [
  {
    title: '实验名称',
    key: 'name',
    minWidth: 200,
    render: (r: AiExperiment) =>
      h('div', {}, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text' }, `${r.owner} · ${r.startDate}`)
      ])
  },
  {
    title: '对比版本',
    key: 'variant',
    width: 170,
    render: (r: AiExperiment) => h('span', { class: 'variant' }, `${r.variantA} vs ${r.variantB}`)
  },
  { title: '评测指标', key: 'metric', width: 110 },
  {
    title: '样本量',
    key: 'sampleSize',
    width: 90,
    render: (r: AiExperiment) => h('span', { class: 'num' }, r.sampleSize.toLocaleString())
  },
  {
    title: '结论',
    key: 'conclusion',
    width: 110,
    render: (r: AiExperiment) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: conclusionTagType(r.conclusion) },
        () => CONCLUSION_MAP[r.conclusion]
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: AiExperiment) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (r: AiExperiment) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openApprove(r) }, () => '审批')
      ])
  }
];
</script>

<template>
  <AuditPage
    title="实验与评测"
    desc="模型版本 A/B 对比实验：指标、样本量与结论留痕；评测集按场景维护，作为准入与版本升级的评测基准"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="实验状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.conclusion"
          size="small"
          placeholder="实验结论"
          clearable
          :options="CONCLUSION_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="实验名称 / 对比版本 / 指标 / 负责人"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建实验</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="layout">
      <div class="card">
        <div class="card-title">A/B 实验列表</div>
        <NSpin :show="loading">
          <NDataTable
            class="dt"
            :columns="experimentColumns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="r => r.id"
          >
            <template #empty>
              <NEmpty description="暂无符合条件的实验记录" size="small" />
            </template>
          </NDataTable>
        </NSpin>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </div>

      <div class="side">
        <div class="card">
          <div class="card-title">评测集清单</div>
          <div v-for="set in evalSets" :key="set.id" class="set-row">
            <div class="set-head">
              <span class="set-name">{{ set.name }}</span>
              <span class="mono">{{ set.size }} 题</span>
            </div>
            <div class="set-sub">{{ set.scene }} · {{ set.owner }} · 更新于 {{ set.updatedAt }}</div>
            <div class="set-metrics">
              <div class="mini-metric">
                <span>准确率</span>
                <div class="mini-track"><div class="mini-fill" :style="{ width: `${set.accuracy}%` }"></div></div>
                <span class="num">{{ set.accuracy.toFixed(1) }}</span>
              </div>
              <div class="mini-metric">
                <span>满意度</span>
                <div class="mini-track"><div class="mini-fill" :style="{ width: `${set.satisfaction}%` }"></div></div>
                <span class="num">{{ set.satisfaction.toFixed(1) }}</span>
              </div>
            </div>
          </div>
          <div v-if="!evalSets.length"><NEmpty description="暂无评测集" size="small" /></div>
        </div>
      </div>
    </div>

    <!-- 实验详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="conclusionTagType(detail.item.conclusion)">
              {{ CONCLUSION_MAP[detail.item.conclusion] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ STATUS_MAP[detail.item.status] }}
            </NTag>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>评测指标</label>
            {{ detail.item.metric }}
          </div>
          <div>
            <label>样本量</label>
            {{ detail.item.sampleSize.toLocaleString() }}
          </div>
          <div>
            <label>负责人</label>
            {{ detail.item.owner }}
          </div>
        </div>

        <div class="d-block">
          <label>指标对比</label>
          <div class="cmp-row">
            <span class="cmp-label">{{ detail.item.variantA }}</span>
            <div class="cmp-track"><div class="cmp-fill" :style="{ width: `${detail.item.scoreA}%` }"></div></div>
            <span class="num">{{ detail.item.scoreA.toFixed(1) }}</span>
          </div>
          <div class="cmp-row">
            <span class="cmp-label">{{ detail.item.variantB }}</span>
            <div class="cmp-track"><div class="cmp-fill alt" :style="{ width: `${detail.item.scoreB}%` }"></div></div>
            <span class="num">{{ detail.item.scoreB.toFixed(1) }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>实验说明</label>
          <p>{{ detail.item.desc }}</p>
        </div>

        <div class="d-block">
          <label>审批与流转</label>
          <div class="drawer-ops">
            <NButton size="small" type="warning" @click="openApprove(detail.item)">审批实验</NButton>
            <NPopconfirm v-if="detail.item.status === 'RUNNING'" @positive-click="archive(detail.item)">
              <template #trigger>
                <NButton size="small" type="primary" ghost>直接结项归档</NButton>
              </template>
              确认将该进行中实验直接结项并归档？归档后不可再编辑。
            </NPopconfirm>
            <NPopconfirm v-if="detail.item.status === 'DONE'" @positive-click="archive(detail.item)">
              <template #trigger>
                <NButton size="small" type="primary" ghost>归档实验</NButton>
              </template>
              确认归档该已结束实验？
            </NPopconfirm>
          </div>
        </div>

        <div class="d-block">
          <label>审批/流转轨迹（{{ trailMap[detail.item.id]?.length || 0 }}）</label>
          <ul v-if="trailMap[detail.item.id]?.length" class="trail-list">
            <li v-for="(t, i) in trailMap[detail.item.id]" :key="i" class="trail-item">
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
          <NEmpty v-else description="暂无审批轨迹" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 实验审批弹窗 -->
    <NModal v-model:show="approveModal.show" preset="card" title="实验审批" style="width: 480px">
      <div class="approve-form">
        <div class="f-row">
          <label>审批结论</label>
          <NRadioGroup v-model:value="approveModal.decision">
            <NRadio value="APPROVED">通过（进行中实验将同步结项）</NRadio>
            <NRadio value="REJECTED">驳回（继续运行）</NRadio>
          </NRadioGroup>
        </div>
        <div class="f-row align-start">
          <label>
            审批意见
            <i v-if="approveModal.decision === 'REJECTED'">*</i>
          </label>
          <NInput
            v-model:value="approveModal.note"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="200"
            show-count
            :placeholder="approveModal.decision === 'REJECTED' ? '驳回时必须填写意见' : '可填写审批意见（选填）'"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="approveModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="approveModal.saving" @click="submitApprove">提交审批</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新建实验 -->
    <NDrawer v-model:show="modal.show" :width="620" placement="right">
      <NDrawerContent title="新建实验" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              实验名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" maxlength="60" placeholder="如：合同审查准确率对比" />
          </div>
          <div class="f-row">
            <label>
              版本 A
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.variantA" size="small" placeholder="如：通义 v2.6" />
          </div>
          <div class="f-row">
            <label>
              版本 B
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.variantB" size="small" placeholder="如：通义 v2.7" />
          </div>
          <div class="f-row">
            <label>
              评测指标
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.metric" size="small" placeholder="如：准确率" />
          </div>
          <div class="f-row">
            <label>
              样本量
              <i>*</i>
            </label>
            <NInputNumber
              v-model:value="modal.form.sampleSize"
              size="small"
              class="w-full"
              :min="1"
              :precision="0"
              placeholder="样本条数"
            />
          </div>
          <div class="f-row">
            <label>
              负责人
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.owner" size="small" placeholder="实验负责人" />
          </div>
          <div class="f-row span2">
            <label>实验说明</label>
            <NInput v-model:value="modal.form.desc" type="textarea" size="small" :rows="3" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存实验</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 360px);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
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
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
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
.dt :deep(.variant) {
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover {
  color: var(--pv-primary);
  text-decoration: underline;
}
.variant {
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.set-row {
  padding: 12px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.set-row:last-child {
  border-bottom: 0;
}
.set-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
}
.set-name {
  color: var(--pv-text);
  font-weight: 600;
}
.set-sub {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.set-metrics {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
}
.mini-metric {
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr) 44px;
  align-items: center;
  gap: 10px;
  font-size: 11px;
  color: var(--pv-text-2);
}
.mini-track {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.mini-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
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
  margin-bottom: 6px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
}
.cmp-row {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr) 56px;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
  font-size: 12px;
}
.cmp-label {
  color: var(--pv-text-2);
}
.cmp-track {
  height: 10px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.cmp-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.cmp-fill.alt {
  background: var(--pv-info);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.num {
  font-variant-numeric: tabular-nums;
  text-align: right;
  color: var(--pv-text);
}
.w-full {
  width: 100%;
}
.drawer-ops {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.approve-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.f-row.align-start {
  align-items: flex-start;
}
.f-row.align-start label {
  padding-top: 4px;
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
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

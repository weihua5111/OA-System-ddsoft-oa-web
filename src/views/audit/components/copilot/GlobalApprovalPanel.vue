<script setup lang="ts">
// 20261225-chenweihua：AI 写操作闭环面板（挂载于 /audit/copilot/suggestions 顶部）。
// 状态机：PENDING_APPROVAL（仅可审批/驳回）→ APPROVED（仅可执行一次）→ EXECUTED（executedAt 幂等）/ REJECTED。
// 本面板只操作 copilot-global 演示内存库，不直接改任何业务 demo 字段；审批人/意见/时间与执行身份全部落痕。
import { computed, h, onMounted, reactive, ref, watch } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import PanelCard from '../PanelCard.vue';
import { copilotGlobalApi } from '../../api/copilot-global-api';
import {
  type ApprovalStatus,
  type ApprovalTask,
  DEFAULT_APPROVER,
  SCENE_OPTIONS,
  STATUS_META,
  type WriteScene
} from '../../demo/ext/copilot-global';
import { errText, toastError, toastOk } from '../../feedback';
import ApprovalChain from './ApprovalChain.vue';
import { copilotUi } from './copilot-ui';
import AuditFilterBar from '../AuditFilterBar.vue';

defineOptions({ name: 'GlobalApprovalPanel' });

const loading = ref(false);
const err = ref('');
const rows = ref<ApprovalTask[]>([]);
const total = ref(0);
const allRows = ref<ApprovalTask[]>([]);
const panelRef = ref<HTMLElement | null>(null);

const query = reactive({
  scene: null as WriteScene | null,
  status: null as ApprovalStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const STATUS_OPTIONS = (Object.keys(STATUS_META) as ApprovalStatus[]).map(v => ({
  label: STATUS_META[v].label,
  value: v
}));

const stats = computed(() => ({
  total: allRows.value.length,
  pending: allRows.value.filter(t => t.status === 'PENDING_APPROVAL').length,
  approved: allRows.value.filter(t => t.status === 'APPROVED').length,
  executed: allRows.value.filter(t => t.status === 'EXECUTED').length,
  rejected: allRows.value.filter(t => t.status === 'REJECTED').length
}));

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await copilotGlobalApi.task.page({
      scene: query.scene || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    const all = await copilotGlobalApi.task.page({ pageNum: 1, pageSize: 500 });
    allRows.value = all.rows || [];
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.scene = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as ApprovalTask | null });

async function openDetail(row: ApprovalTask): Promise<void> {
  try {
    detail.item = await copilotGlobalApi.task.detail(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 审批 / 驳回 ----------------

const approveModal = reactive({
  show: false,
  saving: false,
  id: '',
  approver: DEFAULT_APPROVER,
  opinion: ''
});

function openApprove(row: ApprovalTask): void {
  approveModal.id = row.id;
  approveModal.approver = DEFAULT_APPROVER;
  approveModal.opinion = '';
  approveModal.show = true;
}

async function submitApprove(): Promise<void> {
  if (!approveModal.approver.trim()) {
    toastError('请填写审批人');
    return;
  }
  if (!approveModal.opinion.trim()) {
    toastError('请填写审批意见');
    return;
  }
  approveModal.saving = true;
  try {
    await copilotGlobalApi.task.approve(approveModal.id, {
      approver: approveModal.approver.trim(),
      opinion: approveModal.opinion.trim()
    });
    toastOk('已批准：任务进入「待执行」，执行按钮已解锁');
    approveModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    approveModal.saving = false;
  }
}

const rejectModal = reactive({ show: false, saving: false, id: '', approver: DEFAULT_APPROVER, reason: '' });

function openReject(row: ApprovalTask): void {
  rejectModal.id = row.id;
  rejectModal.approver = DEFAULT_APPROVER;
  rejectModal.reason = '';
  rejectModal.show = true;
}

async function submitReject(): Promise<void> {
  if (!rejectModal.approver.trim()) {
    toastError('请填写审批人');
    return;
  }
  if (!rejectModal.reason.trim()) {
    toastError('驳回必须填写原因');
    return;
  }
  rejectModal.saving = true;
  try {
    await copilotGlobalApi.task.reject(rejectModal.id, {
      approver: rejectModal.approver.trim(),
      reason: rejectModal.reason.trim()
    });
    toastOk('已驳回该建议任务');
    rejectModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    rejectModal.saving = false;
  }
}

// ---------------- 执行（仅 APPROVED，幂等一次） ----------------

async function doExecute(row: ApprovalTask): Promise<void> {
  if (row.status !== 'APPROVED' || row.executedAt) {
    toastError('仅「已批准·待执行」且未执行的任务可执行');
    return;
  }
  try {
    const trace = await copilotGlobalApi.task.execute(row.id);
    toastOk(`已以申请人身份执行一次，留痕编号 ${trace.code}`);
    await load();
    if (detail.item?.id === row.id) await openDetail(row);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新建建议任务（5 类场景模板） ----------------

interface SceneFormTpl {
  targetCode: string;
  targetName: string;
  title: string;
  writeScope: string;
  basis: string;
  field: string;
  before: string;
  after: string;
}

const SCENE_FORM_TPL: Record<WriteScene, SceneFormTpl> = {
  WARN_RULE_TRIAL: {
    targetCode: 'WR-2026-022',
    targetName: '大额资金划转异常预警规则',
    title: '建议试运行并启用「大额资金划转异常」预警规则',
    writeScope: '启用规则并将单日累计阈值设为 800 万元（规则配置 WRITE）',
    basis: '试运行 15 天命中 19 次，人工研判真实异常 4 次，建议审批后启用并按周复核误报。',
    field: '规则状态',
    before: '草稿（停用）',
    after: '启用'
  },
  RISK_LEVEL_ADJUST: {
    targetCode: 'R-1071',
    targetName: '供应链集中度风险',
    title: '建议将 R-1071 风险等级由「中」上调为「高」',
    writeScope: '调整风险等级与风险贡献分（风险库 WRITE，保留历史评估）',
    basis: '前五大供应商采购占比 58%，单一供应商断供情景下生产影响超过 30 天，建议调级。',
    field: '风险等级',
    before: '中',
    after: '高'
  },
  DEFECT_REMEDY_CLOSE: {
    targetCode: 'DF-2026-038',
    targetName: '采购验收与付款职责未分离',
    title: '建议对 DF-2026-038 整改完成予以销号',
    writeScope: '缺陷销号并写入复测结论（缺陷台账 WRITE，保留整改轨迹）',
    basis: '已完成岗位分离调整并复核 30 笔采购付款，验收与付款岗位分离率 100%。',
    field: '缺陷状态',
    before: '整改中',
    after: '已销号'
  },
  LIMIT_PREF_ADJUST: {
    targetCode: 'LP-2026-012',
    targetName: '票据承兑余额限额',
    title: '建议将票据承兑余额限额由净资产 25% 调整为 22%',
    writeScope: '限额参数变更（限额台账 WRITE）',
    basis: '票据承兑余额已达净资产 23.4%，保证金比例下降后杠杆上升，建议下调限额。',
    field: '承兑余额限额',
    before: '净资产 25%',
    after: '净资产 22%'
  },
  SUPERVISION_LETTER: {
    targetCode: 'DB-2026-021',
    targetName: '关于限期完成采购整改的督办函',
    title: '建议生成采购整改逾期督办函 DB-2026-021',
    writeScope: '生成督办函草稿并登记签发（文书 WRITE，线下用印按制度执行）',
    basis: '采购审计 12 项问题中 3 项逾期未改，符合二级督办条件，建议抄送采购分管领导。',
    field: '督办函编号',
    before: '—',
    after: 'DB-2026-021'
  }
};

const createModal = reactive({
  show: false,
  saving: false,
  form: {
    scene: 'WARN_RULE_TRIAL' as WriteScene,
    targetCode: '',
    targetName: '',
    title: '',
    writeScope: '',
    basis: '',
    field: '',
    before: '',
    after: ''
  }
});

function applySceneTpl(scene: WriteScene): void {
  Object.assign(createModal.form, SCENE_FORM_TPL[scene]);
}

function openCreate(scene?: string): void {
  const s = (scene as WriteScene) || 'WARN_RULE_TRIAL';
  createModal.form.scene = SCENE_OPTIONS.some(o => o.value === s) ? s : 'WARN_RULE_TRIAL';
  applySceneTpl(createModal.form.scene);
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = createModal.form;
  if (!f.targetCode.trim() || !f.targetName.trim()) {
    toastError('请填写对象编号与名称');
    return;
  }
  if (!f.title.trim() || !f.writeScope.trim() || !f.basis.trim()) {
    toastError('请填写建议标题、写操作范围与依据');
    return;
  }
  createModal.saving = true;
  try {
    const task = await copilotGlobalApi.task.create({
      scene: f.scene,
      targetCode: f.targetCode.trim(),
      targetName: f.targetName.trim(),
      title: f.title.trim(),
      writeScope: f.writeScope.trim(),
      basis: f.basis.trim(),
      confidence: 84,
      changes: f.field.trim() ? [[f.field.trim(), f.before.trim() || '—', f.after.trim() || '—']] : []
    });
    toastOk(`已生成待审批任务 ${task.code}，未审批前不会执行任何变更`);
    createModal.show = false;
    query.status = null;
    query.pageNum = 1;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

watch(
  () => copilotUi.createTaskTick,
  tick => {
    if (tick > 0) openCreate(copilotUi.createScene);
  }
);

watch(
  () => copilotUi.panelTick,
  tick => {
    if (tick > 0) panelRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
);

onMounted(load);

// ---------------- 表格列 ----------------

function renderApprovalCell(t: ApprovalTask) {
  if (t.status === 'PENDING_APPROVAL') {
    return h('div', { class: 'cell-sub' }, `待 ${t.applicant} 发起审批`);
  }
  if (t.status === 'APPROVED') {
    return h('div', {}, [
      h('div', { class: 'cell-sub' }, ['审批单 ', h('span', { class: 'mono' }, t.approvalNo)]),
      h('div', { class: 'cell-sub' }, `${t.approver} · ${t.approvedAt}`)
    ]);
  }
  if (t.status === 'EXECUTED') {
    return h('div', {}, [
      h('div', { class: 'cell-sub' }, ['审批单 ', h('span', { class: 'mono' }, t.approvalNo)]),
      h('div', { class: 'cell-sub' }, `执行 ${t.executedAt}`),
      h('div', { class: 'cell-sub mono' }, t.traceId)
    ]);
  }
  return h('div', {}, [
    h('div', { class: 'cell-sub' }, ['审批单 ', h('span', { class: 'mono' }, t.approvalNo || '—')]),
    h('div', { class: 'cell-sub err-text', title: t.rejectReason }, `驳回：${t.rejectReason}`)
  ]);
}

const taskColumns = [
  {
    title: '任务编号',
    key: 'code',
    width: 132,
    render: (t: ApprovalTask) =>
      h('div', {}, [
        h('div', { class: 'code-cell' }, [
          h('span', { class: 'mono' }, t.code),
          h(NTag, { size: 'tiny', type: 'warning', bordered: false }, () => 'WRITE')
        ]),
        h('div', { class: 'cell-sub' }, t.createdAt)
      ])
  },
  {
    title: '场景 / 对象',
    key: 'scene',
    width: 150,
    render: (t: ApprovalTask) =>
      h('div', {}, [
        h('div', { class: 'scene-text' }, t.sceneLabel),
        h('div', { class: 'cell-sub' }, [h('span', { class: 'mono' }, t.targetCode), ` ${t.targetName}`])
      ])
  },
  {
    title: '建议与变更',
    key: 'title',
    minWidth: 220,
    render: (t: ApprovalTask) =>
      h('div', {}, [
        h('div', { class: 'title-cell', title: t.title }, t.title),
        h('div', { class: 'cell-sub ellipsis', title: t.writeScope }, t.writeScope)
      ])
  },
  {
    title: '闭环链路',
    key: 'chain',
    width: 264,
    render: (t: ApprovalTask) => h(ApprovalChain, { status: t.status, size: 'small' })
  },
  { title: '审批 / 执行', key: 'approval', width: 170, render: (t: ApprovalTask) => renderApprovalCell(t) },
  {
    title: '操作',
    key: 'ops',
    width: 210,
    render: (t: ApprovalTask) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(t) }, () => '详情'),
        t.status === 'PENDING_APPROVAL'
          ? h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => openApprove(t) }, () => '批准')
          : null,
        t.status === 'PENDING_APPROVAL'
          ? h(NButton, { text: true, type: 'error', size: 'tiny', onClick: () => openReject(t) }, () => '驳回')
          : null,
        t.status === 'APPROVED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => doExecute(t) },
              {
                trigger: () => h(NButton, { text: true, type: 'primary', size: 'tiny' }, () => '执行一次'),
                default: () => '确认以申请人身份执行该已批准任务？执行后不可重复执行（幂等）。'
              }
            )
          : null,
        t.status === 'EXECUTED'
          ? h(NTag, { size: 'tiny', type: 'success', bordered: false }, () => '已执行·幂等')
          : null,
        t.status === 'REJECTED' ? h(NTag, { size: 'tiny', type: 'error', bordered: false }, () => '已驳回') : null
      ])
  }
];
</script>

<template>
  <div ref="panelRef" class="gap-panel">
    <PanelCard
      title="AI 写操作闭环：建议 → 待审批 → 已批准 → 已执行 / 已驳回"
      extra="WRITE 声明 · 审批人/意见/时间 · 申请人身份执行一次 · executedAt 幂等"
    >
      <div class="stat-grid">
        <div class="stat-cell">
          <span class="stat-num">{{ stats.total }}</span>
          <span class="stat-label">建议任务</span>
        </div>
        <div class="stat-cell is-warning">
          <span class="stat-num">{{ stats.pending }}</span>
          <span class="stat-label">待审批</span>
        </div>
        <div class="stat-cell is-info">
          <span class="stat-num">{{ stats.approved }}</span>
          <span class="stat-label">已批准待执行</span>
        </div>
        <div class="stat-cell is-success">
          <span class="stat-num">{{ stats.executed }}</span>
          <span class="stat-label">已执行</span>
        </div>
        <div class="stat-cell is-error">
          <span class="stat-num">{{ stats.rejected }}</span>
          <span class="stat-label">已驳回</span>
        </div>
      </div>

      <AuditFilterBar>
        <NSelect
          v-model:value="query.scene"
          size="small"
          placeholder="五类写操作场景"
          clearable
          :options="SCENE_OPTIONS"
          style="width: 190px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="链路状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 150px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="任务编号 / 对象 / 审批单号"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
        <NButton size="small" type="primary" secondary class="create-btn" @click="openCreate()">
          新建 AI 建议任务
        </NButton>
      </AuditFilterBar>

      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="taskColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty size="small" description="暂无符合条件的 AI 写操作任务" />
          </template>
        </NDataTable>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </NSpin>
    </PanelCard>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="STATUS_META[detail.item.status].type">
              {{ STATUS_META[detail.item.status].label }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
            <span>{{ detail.item.sceneLabel }}</span>
            <span>
              {{ detail.item.targetType }} ·
              <span class="mono">{{ detail.item.targetCode }}</span>
            </span>
          </div>
          <ApprovalChain :status="detail.item.status" />
        </div>

        <div class="write-box">
          <span class="write-flag">WRITE 声明</span>
          <span>{{ detail.item.writeScope }}</span>
        </div>

        <div class="d-block">
          <label>对象与依据</label>
          <p>
            <b>{{ detail.item.targetName }}</b>
            （{{ detail.item.targetPath }}）
          </p>
          <p>{{ detail.item.basis }}</p>
          <p class="cell-sub">
            申请人：{{ detail.item.applicant }} · 生成时间 {{ detail.item.createdAt }} · 置信度
            {{ detail.item.confidence }}%
          </p>
        </div>

        <div class="d-block">
          <label>字段级变更（审批后执行）</label>
          <div class="diff-list">
            <div v-for="(c, i) in detail.item.changes" :key="i" class="diff-row">
              <div class="diff-field">{{ c.field }}</div>
              <div class="diff-cols">
                <div class="diff-old">
                  <span class="diff-label">原值</span>
                  <span>{{ c.before }}</span>
                </div>
                <div class="diff-arrow">→</div>
                <div class="diff-new">
                  <span class="diff-label">建议值</span>
                  <span>{{ c.after }}</span>
                </div>
              </div>
            </div>
            <NEmpty
              v-if="!detail.item.changes.length"
              description="本条任务无字段级变更（文书/状态类操作）。"
              size="small"
            />
          </div>
        </div>

        <div v-if="detail.item.approvalNo" class="d-block">
          <label>审批信息</label>
          <div class="info-grid">
            <div>
              <span>审批单号</span>
              <b class="mono">{{ detail.item.approvalNo }}</b>
            </div>
            <div>
              <span>审批人</span>
              <b>{{ detail.item.approver }}</b>
            </div>
            <div>
              <span>审批时间</span>
              <b>{{ detail.item.approvedAt || '—' }}</b>
            </div>
          </div>
          <p v-if="detail.item.approvalOpinion" class="opinion">审批意见：{{ detail.item.approvalOpinion }}</p>
          <p v-if="detail.item.rejectReason" class="opinion err-text">
            驳回原因：{{ detail.item.rejectReason }}（{{ detail.item.rejectedAt }}）
          </p>
        </div>

        <div v-if="detail.item.executedAt" class="d-block">
          <label>执行留痕（幂等）</label>
          <div class="info-grid">
            <div>
              <span>执行身份</span>
              <b>{{ detail.item.executeActor }}</b>
            </div>
            <div>
              <span>执行时间</span>
              <b>{{ detail.item.executedAt }}</b>
            </div>
            <div>
              <span>留痕编号</span>
              <b class="mono">{{ detail.item.traceId }}</b>
            </div>
          </div>
          <p class="opinion">{{ detail.item.executeResult }}</p>
        </div>

        <div class="d-actions">
          <template v-if="detail.item.status === 'PENDING_APPROVAL'">
            <NButton size="small" type="success" @click="openApprove(detail.item)">批准</NButton>
            <NButton size="small" type="error" @click="openReject(detail.item)">驳回</NButton>
          </template>
          <NPopconfirm v-else-if="detail.item.status === 'APPROVED'" @positive-click="doExecute(detail.item)">
            <template #trigger>
              <NButton size="small" type="primary">以申请人身份执行一次</NButton>
            </template>
            确认执行？executedAt 写入后不可重复执行。
          </NPopconfirm>
          <NTag v-else-if="detail.item.status === 'EXECUTED'" type="success" :bordered="false">
            已执行，禁止重复执行
          </NTag>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 审批弹窗 -->
    <NModal v-model:show="approveModal.show" preset="card" title="批准 AI 写操作建议" :style="{ width: '520px' }">
      <div class="form">
        <div class="f-row">
          <label>审批人</label>
          <NInput v-model:value="approveModal.approver" size="small" />
        </div>
        <div class="f-row span2">
          <label>审批意见</label>
          <NInput
            v-model:value="approveModal.opinion"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="填写审批意见（必填）"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="approveModal.show = false">取消</NButton>
          <NButton size="small" type="success" :loading="approveModal.saving" @click="submitApprove">确认批准</NButton>
        </div>
      </template>
    </NModal>

    <!-- 驳回弹窗 -->
    <NModal v-model:show="rejectModal.show" preset="card" title="驳回 AI 写操作建议" :style="{ width: '480px' }">
      <div class="form">
        <div class="f-row">
          <label>审批人</label>
          <NInput v-model:value="rejectModal.approver" size="small" />
        </div>
        <div class="f-row span2">
          <label>驳回原因</label>
          <NInput
            v-model:value="rejectModal.reason"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="驳回必须填写原因"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="rejectModal.show = false">取消</NButton>
          <NButton size="small" type="error" :loading="rejectModal.saving" @click="submitReject">确认驳回</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新建建议任务 -->
    <NModal
      v-model:show="createModal.show"
      preset="card"
      title="新建 AI 写操作建议（生成后进入待审批）"
      :style="{ width: '640px' }"
    >
      <div class="form">
        <div class="f-row">
          <label>场景</label>
          <NSelect
            v-model:value="createModal.form.scene"
            size="small"
            :options="SCENE_OPTIONS"
            @update:value="applySceneTpl"
          />
        </div>
        <div class="f-row">
          <label>对象编号</label>
          <NInput v-model:value="createModal.form.targetCode" size="small" />
        </div>
        <div class="f-row">
          <label>对象名称</label>
          <NInput v-model:value="createModal.form.targetName" size="small" />
        </div>
        <div class="f-row span2">
          <label>建议标题</label>
          <NInput v-model:value="createModal.form.title" size="small" />
        </div>
        <div class="f-row span2">
          <label>WRITE 范围</label>
          <NInput v-model:value="createModal.form.writeScope" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row span2">
          <label>生成依据</label>
          <NInput v-model:value="createModal.form.basis" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row">
          <label>变更字段</label>
          <NInput v-model:value="createModal.form.field" size="small" placeholder="如：风险等级" />
        </div>
        <div class="f-row">
          <label>原值 → 新值</label>
          <div class="change-inputs">
            <NInput v-model:value="createModal.form.before" size="small" placeholder="原值" />
            <span>→</span>
            <NInput v-model:value="createModal.form.after" size="small" placeholder="建议值" />
          </div>
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">
            生成待审批任务
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.gap-panel {
  scroll-margin-top: 12px;
}
.stat-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
}
.stat-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.stat-cell.is-warning .stat-num {
  color: var(--pv-warning);
}
.stat-cell.is-info .stat-num {
  color: var(--pv-info);
}
.stat-cell.is-success .stat-num {
  color: var(--pv-success);
}
.stat-cell.is-error .stat-num {
  color: var(--pv-error);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.create-btn {
  margin-left: auto;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
.dt :deep(.code-cell) {
  display: flex;
  align-items: center;
  gap: 6px;
}
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.6;
}
.dt :deep(.scene-text) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.dt :deep(.title-cell) {
  font-size: 12px;
  color: var(--pv-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 320px;
}
.dt :deep(.ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 320px;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.err-text) {
  color: var(--pv-error);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.cell-sub {
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.6;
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
.d-head {
  margin-bottom: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.5;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.write-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  margin-bottom: 12px;
  border: 1px solid rgb(var(--warning-color) / 0.3);
  border-radius: var(--pv-radius);
  background: rgb(var(--warning-color) / 0.08);
  font-size: 12px;
  color: var(--pv-text);
}
.write-flag {
  flex: 0 0 auto;
  padding: 2px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-warning);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0 0 6px;
  color: var(--pv-text);
  line-height: 1.6;
}
.diff-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.diff-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.diff-field {
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.diff-cols {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 8px;
}
.diff-cols > div {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  line-height: 1.5;
}
.diff-old {
  background: rgb(var(--base-text-color) / 0.06);
  color: var(--pv-text-2);
}
.diff-new {
  background: var(--pv-primary-softer);
  color: var(--pv-text);
}
.diff-label {
  font-size: 11px;
  color: var(--pv-muted);
}
.diff-arrow {
  font-size: 14px;
  color: var(--pv-muted);
}
.info-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px 12px;
  margin-bottom: 8px;
}
.info-grid div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  font-size: 12px;
}
.info-grid span {
  color: var(--pv-muted);
  font-size: 11px;
}
.info-grid b {
  color: var(--pv-text);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.opinion {
  padding: 8px 10px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.err-text {
  color: var(--pv-error);
}
.d-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.f-row {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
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
.change-inputs {
  display: flex;
  align-items: center;
  gap: 8px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>

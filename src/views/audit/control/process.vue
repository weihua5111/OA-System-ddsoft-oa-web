<script setup lang="ts">
// 20261225-chenweihua：流程库（FE-W01-05）。条线/状态/关键词筛选 + 流程卡片列表 + 详情（流程图预览与空态、节点、输入输出、涉及系统、叙述编辑、风险→控制链路）。
// 数据流：GET /audit/v1/process/**；演示态走本地内存库。链路视图风险/控制可跳转风险库、控制库。
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTabPane, NTabs, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C03';
import { processSodApi } from '../api/process-sod-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ChainView, OrgProcess, ProcessCmd, ProcessDetail } from '../types/process-sod';
import { c03Csv } from '../demo/ext/depth-C03';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const router = useRouter();

const LINE_OPTIONS = [
  { value: 'PURCHASE', label: '采购' },
  { value: 'SALES', label: '销售' },
  { value: 'TREASURY', label: '资金' },
  { value: 'ASSET', label: '资产' },
  { value: 'HR', label: '人力' },
  { value: 'FINANCE', label: '财务报告' },
  { value: 'IT', label: '信息系统' },
  { value: 'COMPLIANCE', label: '合同合规' },
  { value: 'OTHER', label: '其他' }
];
const LINE_MAP: Record<string, string> = Object.fromEntries(LINE_OPTIONS.map(o => [o.value, o.label]));
const STATUS_OPTIONS = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'ACTIVE', label: '在用' },
  { value: 'ARCHIVED', label: '归档' }
];
const STATUS_MAP: Record<string, string> = Object.fromEntries(STATUS_OPTIONS.map(o => [o.value, o.label]));

const loading = ref(false);
const err = ref('');
const rows = ref<OrgProcess[]>([]);
const total = ref(0);
const query = reactive({
  keyword: '',
  businessLine: null as string | null,
  status: null as string | null,
  pageNum: 1,
  pageSize: 20
});

const currentId = ref('');
const current = ref<OrgProcess | null>(null);
const detail = ref<ProcessDetail | null>(null);
const chain = ref<ChainView | null>(null);
const detailLoading = ref(false);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await processSodApi.process.page({
      keyword: query.keyword.trim() || undefined,
      businessLine: query.businessLine || undefined,
      status: query.status || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && query.pageNum > 1) {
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

/** 按当前筛选导出流程台账全量 CSV */
async function exportProcesses(): Promise<void> {
  try {
    const page = await processSodApi.process.page({
      keyword: query.keyword.trim() || undefined,
      businessLine: query.businessLine || undefined,
      status: query.status || undefined,
      pageNum: 1,
      pageSize: 1000
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的流程');
      return;
    }
    c03Csv(
      '业务流程台账',
      [
        '流程编码',
        '流程名称',
        '业务条线',
        '状态',
        '版本',
        '责任部门/人',
        '涉及系统',
        '关键节点',
        '输入',
        '输出',
        '备注'
      ],
      list.map(p => [
        p.code,
        p.name,
        LINE_MAP[p.businessLine] || p.businessLine,
        STATUS_MAP[p.status] || p.status,
        p.versionNo,
        p.ownerName || p.orgName || '',
        p.involvedSystems || '',
        p.keyNodes || '',
        p.inputDesc || '',
        p.outputDesc || '',
        p.remark || ''
      ])
    );
    toastOk(`已导出 ${list.length} 条流程（当前筛选全量）`);
  } catch (e) {
    toastError(e);
  }
}

async function loadDetail(id: string): Promise<void> {
  currentId.value = id;
  current.value = rows.value.find(p => p.id === id) || current.value;
  detailLoading.value = true;
  try {
    const [d, c] = await Promise.all([processSodApi.process.detail(id), processSodApi.process.chain(id)]);
    detail.value = d;
    chain.value = c;
  } catch (e) {
    err.value = errText(e);
    detail.value = null;
    chain.value = null;
  } finally {
    detailLoading.value = false;
  }
}

onMounted(async () => {
  await load();
  if (rows.value.length) await loadDetail(rows.value[0].id);
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.businessLine = null;
  query.status = null;
  query.pageNum = 1;
  load();
}

function selectRow(p: OrgProcess): void {
  loadDetail(p.id);
}

function statusType(s: string): 'success' | 'warning' | 'default' {
  if (s === 'ACTIVE') return 'success';
  if (s === 'DRAFT') return 'warning';
  return 'default';
}

// ---------------- 新增 / 编辑流程 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    code: '',
    name: '',
    businessLine: 'OTHER',
    ownerName: '',
    status: 'DRAFT',
    keyNodes: '',
    inputDesc: '',
    outputDesc: '',
    involvedSystems: '',
    remark: ''
  }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = {
    code: '',
    name: '',
    businessLine: 'OTHER',
    ownerName: '',
    status: 'DRAFT',
    keyNodes: '',
    inputDesc: '',
    outputDesc: '',
    involvedSystems: '',
    remark: ''
  };
  modal.show = true;
}

function openEdit(p: OrgProcess): void {
  modal.mode = 'edit';
  modal.id = p.id;
  modal.form = {
    code: p.code,
    name: p.name,
    businessLine: p.businessLine,
    ownerName: p.ownerName || '',
    status: p.status,
    keyNodes: p.keyNodes || '',
    inputDesc: p.inputDesc || '',
    outputDesc: p.outputDesc || '',
    involvedSystems: p.involvedSystems || '',
    remark: p.remark || ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写流程名称');
    return;
  }
  const cmd: ProcessCmd = {
    code: f.code.trim(),
    name: f.name.trim(),
    businessLine: f.businessLine,
    ownerName: f.ownerName.trim() || null,
    status: f.status,
    keyNodes: f.keyNodes.trim() || null,
    inputDesc: f.inputDesc.trim() || null,
    outputDesc: f.outputDesc.trim() || null,
    involvedSystems: f.involvedSystems.trim() || null,
    remark: f.remark.trim() || null
  };
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await processSodApi.process.create(cmd);
      toastOk('流程已创建');
    } else {
      await processSodApi.process.update(modal.id, cmd);
      toastOk('流程已保存');
    }
    modal.show = false;
    await load();
    if (currentId.value) await loadDetail(currentId.value);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function changeStatus(p: OrgProcess, status: string): Promise<void> {
  try {
    await processSodApi.process.changeStatus(p.id, status, status === 'ARCHIVED' ? '流程已归档' : undefined);
    toastOk(`已调整为「${STATUS_MAP[status]}」`);
    await load();
    if (currentId.value === p.id) await loadDetail(p.id);
  } catch (e) {
    toastError(e);
  }
}

async function remove(p: OrgProcess): Promise<void> {
  try {
    await processSodApi.process.remove(p.id);
    toastOk('已删除');
    if (currentId.value === p.id) {
      currentId.value = '';
      current.value = null;
      detail.value = null;
      chain.value = null;
    }
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 叙述编辑 ----------------

const narrModal = reactive({
  show: false,
  saving: false,
  items: [] as Array<{
    id: string | null;
    seq: number;
    narrative: string;
    riskPoints: string;
    controlPoints: string;
    riskIds: string;
    controlIds: string;
  }>
});

function openNarratives(): void {
  if (!detail.value) return;
  narrModal.items = (detail.value.narratives || []).map(n => ({
    id: n.id,
    seq: n.seq,
    narrative: n.narrative,
    riskPoints: n.riskPoints || '',
    controlPoints: n.controlPoints || '',
    riskIds: n.riskIds || '',
    controlIds: n.controlIds || ''
  }));
  narrModal.show = true;
}

function addNarrative(): void {
  narrModal.items.push({
    id: null,
    seq: narrModal.items.length + 1,
    narrative: '',
    riskPoints: '',
    controlPoints: '',
    riskIds: '',
    controlIds: ''
  });
}

function removeNarrative(idx: number): void {
  narrModal.items.splice(idx, 1);
}

async function saveNarratives(): Promise<void> {
  if (!currentId.value) return;
  const emptyIdx = narrModal.items.findIndex(n => !n.narrative.trim());
  if (emptyIdx >= 0) {
    toastError(`第 ${emptyIdx + 1} 条流程叙述内容不能为空，如不需要请删除该条`);
    return;
  }
  narrModal.saving = true;
  try {
    await processSodApi.process.saveNarratives(currentId.value, {
      narratives: narrModal.items.map((n, i) => ({
        id: n.id,
        seq: i + 1,
        narrative: n.narrative,
        riskPoints: n.riskPoints,
        controlPoints: n.controlPoints,
        riskIds: n.riskIds || null,
        controlIds: n.controlIds || null
      }))
    });
    toastOk('叙述已保存');
    narrModal.show = false;
    await loadDetail(currentId.value);
  } catch (e) {
    toastError(e);
  } finally {
    narrModal.saving = false;
  }
}

const flowUrl = computed(() => current.value?.flowChartUrl || current.value?.flowChartFile || null);

function goRisks(): void {
  router.push('/audit/risk/list');
}

function goControls(): void {
  router.push('/audit/control/list');
}
</script>

<template>
  <AuditPage title="流程库" desc="业务流程主数据：条线归属、流程节点、输入输出、涉及系统，以及流程→风险→控制联动链路">
    <PageAiAdvice page-key="control/process" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编码 / 名称 / 责任人 / 系统"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.businessLine"
          size="small"
          placeholder="业务条线"
          clearable
          :options="LINE_OPTIONS"
          style="width: 130px"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 110px"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportProcesses">导出</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增流程</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="layout">
      <div class="list-card">
        <NSpin :show="loading">
          <div v-if="rows.length" class="proc-list">
            <div
              v-for="p in rows"
              :key="p.id"
              class="proc-item"
              :class="{ active: p.id === currentId }"
              @click="selectRow(p)"
            >
              <div class="proc-head">
                <span class="mono">{{ p.code }}</span>
                <NTag size="tiny" :bordered="false" :type="statusType(p.status)">{{ STATUS_MAP[p.status] }}</NTag>
              </div>
              <div class="proc-name">{{ p.name }}</div>
              <div class="proc-meta">
                <span>{{ LINE_MAP[p.businessLine] || p.businessLine }}</span>
                <span>{{ p.ownerName || '-' }}</span>
                <span>v{{ p.versionNo }}</span>
              </div>
            </div>
          </div>
          <NEmpty v-else description="暂无流程数据" />
        </NSpin>
      </div>

      <div class="detail-card">
        <NSpin :show="detailLoading">
          <template v-if="detail">
            <div class="d-head">
              <div class="d-title">
                <span class="mono">{{ detail.process.code || current?.code }}</span>
                {{ detail.process.name || current?.name }}
              </div>
              <NTag size="small" :bordered="false" :type="statusType(detail.process.status)">
                {{ STATUS_MAP[detail.process.status] || detail.process.status }}
              </NTag>
            </div>

            <div class="flow-box">
              <template v-if="flowUrl">
                <img v-if="!/\.pdf(\?|$)/i.test(flowUrl)" :src="flowUrl" class="flow-img" alt="流程图" />
                <iframe v-else :src="flowUrl" class="flow-frame" title="流程图" />
              </template>
              <NEmpty v-else description="暂无流程图（支持 PNG / SVG / PDF 预览）" class="flow-empty" />
            </div>

            <div class="d-grid">
              <div>
                <label>业务条线</label>
                {{ LINE_MAP[current?.businessLine || ''] || current?.businessLine || '-' }}
              </div>
              <div>
                <label>责任人</label>
                {{ current?.ownerName || '-' }}
              </div>
              <div>
                <label>版本</label>
                v{{ current?.versionNo ?? 1 }}
              </div>
              <div>
                <label>涉及系统</label>
                {{ current?.involvedSystems || '-' }}
              </div>
              <div class="span2">
                <label>关键节点</label>
                {{ current?.keyNodes || '-' }}
              </div>
              <div>
                <label>输入</label>
                {{ current?.inputDesc || '-' }}
              </div>
              <div>
                <label>输出</label>
                {{ current?.outputDesc || '-' }}
              </div>
            </div>

            <NTabs type="line" size="small">
              <NTabPane name="narrative" tab="叙述 / 风险点 / 控制点">
                <div class="pane-head">
                  <span class="muted">共 {{ detail.narratives.length }} 条流程叙述</span>
                  <NButton size="tiny" type="primary" @click="openNarratives">编辑叙述</NButton>
                </div>
                <div v-for="n in detail.narratives" :key="n.id" class="narr">
                  <div class="narr-row">
                    <b>叙述</b>
                    <p>{{ n.narrative }}</p>
                  </div>
                  <div class="narr-row">
                    <b>风险点</b>
                    <p>{{ n.riskPoints || '-' }}</p>
                  </div>
                  <div class="narr-row">
                    <b>控制点</b>
                    <p>{{ n.controlPoints || '-' }}</p>
                  </div>
                </div>
                <NEmpty v-if="!detail.narratives.length" description="暂无叙述" />
              </NTabPane>

              <NTabPane name="chain" tab="流程→风险→控制 链路">
                <div class="pane-head">
                  <span class="muted">按叙述解析真实风险与控制</span>
                  <span class="chain-links">
                    <NButton text type="primary" size="tiny" @click="goRisks">前往风险库 →</NButton>
                    <NButton text type="primary" size="tiny" @click="goControls">前往控制库 →</NButton>
                  </span>
                </div>
                <div v-if="chain && chain.narratives.length" class="chain-list">
                  <div v-for="node in chain.narratives" :key="node.narrative.id" class="chain-node">
                    <div class="chain-row">
                      <b>风险：</b>
                      <NTag
                        v-for="r in node.risks"
                        :key="r.id"
                        size="tiny"
                        type="error"
                        :bordered="false"
                        class="chain-tag"
                      >
                        {{ r.name }}
                      </NTag>
                      <span v-if="!node.risks.length" class="muted">未关联</span>
                    </div>
                    <div class="chain-row">
                      <b>控制：</b>
                      <NTag
                        v-for="c in node.controls"
                        :key="c.id"
                        size="tiny"
                        type="success"
                        :bordered="false"
                        class="chain-tag"
                      >
                        {{ c.name }}
                      </NTag>
                      <span v-if="!node.controls.length" class="muted">未关联</span>
                    </div>
                  </div>
                </div>
                <NEmpty v-else description="暂无链路数据" />
              </NTabPane>

              <NTabPane name="policy" tab="关联制度">
                <div v-if="detail.policies.length" class="policy-list">
                  <div v-for="pl in detail.policies" :key="pl.id" class="policy-item">
                    <span class="mono">{{ pl.code }}</span>
                    <button class="link" @click="router.push('/audit/control/policy')">{{ pl.name }}</button>
                  </div>
                </div>
                <NEmpty v-else description="暂无关联制度" />
              </NTabPane>
            </NTabs>

            <div class="d-ops">
              <NButton v-if="current" size="small" @click="openEdit(current)">编辑</NButton>
              <NPopconfirm
                v-if="current && current.status !== 'ARCHIVED'"
                @positive-click="changeStatus(current, 'ARCHIVED')"
              >
                <template #trigger>
                  <NButton size="small">归档</NButton>
                </template>
                确认归档流程「{{ current.name }}」？归档后默认不在新增流程选择中展示，历史版本与叙述保留。
              </NPopconfirm>
              <NPopconfirm v-if="current" @positive-click="remove(current)">
                <template #trigger><NButton size="small" type="error">删除</NButton></template>
                确认删除流程「{{ current.name }}」？
              </NPopconfirm>
            </div>
          </template>
          <NEmpty v-else description="选择左侧流程查看详情" />
        </NSpin>
      </div>
    </div>

    <!-- 新增 / 编辑 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.mode === 'create' ? '新增流程' : '编辑流程'"
      style="width: 720px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>流程编码</label>
          <NInput v-model:value="modal.form.code" size="small" placeholder="留空自动生成" />
        </div>
        <div class="f-row">
          <label>
            流程名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>业务条线</label>
          <NSelect v-model:value="modal.form.businessLine" size="small" :options="LINE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="modal.form.ownerName" size="small" placeholder="部门-姓名" />
        </div>
        <div class="f-row">
          <label>状态</label>
          <NSelect v-model:value="modal.form.status" size="small" :options="STATUS_OPTIONS" />
        </div>
        <div class="f-row">
          <label>涉及系统</label>
          <NInput v-model:value="modal.form.involvedSystems" size="small" />
        </div>
        <div class="f-row span2">
          <label>关键节点</label>
          <NInput
            v-model:value="modal.form.keyNodes"
            type="textarea"
            size="small"
            :rows="2"
            placeholder="节点一→节点二→节点三"
          />
        </div>
        <div class="f-row span2">
          <label>输入</label>
          <NInput v-model:value="modal.form.inputDesc" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row span2">
          <label>输出</label>
          <NInput v-model:value="modal.form.outputDesc" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="modal.form.remark" size="small" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 叙述编辑 -->
    <NModal v-model:show="narrModal.show" preset="card" title="流程叙述维护" style="width: 780px">
      <div class="pane-head">
        <span class="muted">全量替换本流程叙述</span>
        <NButton size="tiny" type="primary" @click="addNarrative">新增一条</NButton>
      </div>
      <div v-for="(n, idx) in narrModal.items" :key="idx" class="narr-form">
        <div class="narr-form-head">
          <span>叙述 {{ idx + 1 }}</span>
          <NButton text type="error" size="tiny" @click="removeNarrative(idx)">删除</NButton>
        </div>
        <NInput v-model:value="n.narrative" type="textarea" size="small" :rows="2" placeholder="流程叙述" />
        <NInput v-model:value="n.riskPoints" type="textarea" size="small" :rows="2" placeholder="风险点" />
        <NInput v-model:value="n.controlPoints" type="textarea" size="small" :rows="2" placeholder="控制点" />
        <div class="narr-form-ids">
          <NInput v-model:value="n.riskIds" size="small" placeholder="风险 ID，逗号分隔" />
          <NInput v-model:value="n.controlIds" size="small" placeholder="控制 ID，逗号分隔" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="narrModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="narrModal.saving" @click="saveNarratives">保存</NButton>
        </div>
      </template>
    </NModal>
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
  grid-template-columns: 320px minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.list-card,
.detail-card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.proc-list {
  display: flex;
  flex-direction: column;
}
.proc-item {
  border: 0;
  border-bottom: 1px solid var(--pv-border-soft);
  border-radius: 0;
  padding: 12px 4px;
  cursor: pointer;
}
.proc-item:last-child {
  border-bottom: 0;
}
.proc-item.active {
  background: var(--pv-fill);
}
.proc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}
.proc-name {
  font-size: 13px;
  color: var(--pv-text);
  margin-bottom: 4px;
}
.proc-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.d-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}
.d-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.flow-box {
  height: 220px;
  border: 1px dashed var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  margin-bottom: 16px;
}
.flow-img {
  max-width: 100%;
  max-height: 100%;
}
.flow-frame {
  width: 100%;
  height: 100%;
  border: 0;
}
.flow-empty {
  padding: 20px;
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  font-size: 12px;
  color: var(--pv-text-2);
  margin-bottom: 16px;
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-grid .span2 {
  grid-column: 1 / -1;
}
.pane-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 0 0 12px;
}
.muted {
  color: var(--pv-muted);
  font-size: 12px;
}
.narr {
  border: 0;
  border-bottom: 1px solid var(--pv-border-soft);
  padding: 12px 0;
  margin-bottom: 0;
}
.narr-row {
  margin-bottom: 6px;
  font-size: 12px;
}
.narr-row:last-child {
  margin-bottom: 0;
}
.narr-row b {
  color: var(--pv-muted);
  margin-right: 6px;
}
.narr-row p {
  display: inline;
  color: var(--pv-text);
}
.chain-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.chain-node {
  border: 0;
  border-bottom: 1px solid var(--pv-border-soft);
  padding-bottom: 12px;
}
.chain-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  margin-bottom: 6px;
}
.chain-tag {
  margin-right: 4px;
}
.chain-links {
  display: flex;
  gap: 12px;
}
.policy-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.policy-item {
  display: flex;
  gap: 10px;
  font-size: 12px;
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  cursor: pointer;
}
.link:hover {
  color: var(--pv-primary);
  text-decoration: underline;
}
.d-ops {
  display: flex;
  gap: 12px;
  margin-top: 16px;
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
.narr-form {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  padding: 12px;
  margin-bottom: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.narr-form-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--pv-muted);
}
.narr-form-ids {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
</style>

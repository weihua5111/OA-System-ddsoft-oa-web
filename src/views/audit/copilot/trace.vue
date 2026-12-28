<script setup lang="ts">
// 20261225-chenweihua：FE-W12-02 AI 轨迹查看。
// 场景 / 处置 / 关键词筛选 + 分页；详情抽屉分输入、检索片段、输出、人工处置四段展示；复制轨迹 ID 与真实 JSON 导出。
// 数据出口：copilotApi.trace。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCollapse,
  NCollapseItem,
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
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import GlobalTracePanel from '../components/copilot/GlobalTracePanel.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { copilotApi } from '../api/copilot-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AiTrace, ManualAction, SuggestionScene } from '../demo/ext/copilot-ext';
import { DepthTrailTimeline, downloadCsv, useDepthTrail } from '../demo/ext/depth-C09';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditCopilotTrace' });

const trail = useDepthTrail();

/** 审计轨迹为系统生成、不可删除；此处仅补登人工处置结果（演示内存态，刷新复位） */
const manualOverride = reactive<Record<string, { manual: ManualAction; note: string; at: string }>>({});

function effectiveManual(r: AiTrace): ManualAction {
  return manualOverride[r.id]?.manual || r.manual;
}

const sceneOfMap: Record<SuggestionScene, string> = {
  RISK_ID: '风险识别',
  WP_DRAFT: '底稿编制',
  ISSUE_CLASSIFY: '问题定性',
  REMEDY_SUGG: '整改建议',
  REPORT_POLISH: '报告润色',
  WARN_JUDGE: '预警研判'
};

const MANUAL_MAP: Record<ManualAction, { label: string; type: 'success' | 'info' | 'error' | 'default' }> = {
  ADOPTED: { label: '已采纳', type: 'success' },
  MODIFIED: { label: '已修改', type: 'info' },
  REJECTED: { label: '已拒绝', type: 'error' },
  NONE: { label: '未处置', type: 'default' }
};
const MANUAL_OPTIONS = Object.entries(MANUAL_MAP).map(([value, v]) => ({ label: v.label, value }));
const SCENE_OPTIONS = (Object.keys(sceneOfMap) as SuggestionScene[]).map(s => ({
  label: sceneOfMap[s],
  value: s
}));

const loading = ref(false);
const err = ref('');
const rows = ref<AiTrace[]>([]);
const total = ref(0);

const query = reactive({
  scene: null as SuggestionScene | null,
  manual: null as ManualAction | null,
  keyword: '',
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

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await copilotApi.trace.page({
      scene: query.scene || undefined,
      manual: query.manual || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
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
  query.manual = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

const detail = reactive({ show: false, item: null as AiTrace | null });

async function openDetail(row: AiTrace): Promise<void> {
  try {
    detail.item = await copilotApi.trace.detail(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function copyId(row: AiTrace): Promise<void> {
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(row.code);
    }
    toastOk(`轨迹 ID ${row.code} 已复制`);
  } catch {
    toastOk(`轨迹 ID：${row.code}`);
  }
}

function downloadBlob(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function exportTrace(row: AiTrace): Promise<void> {
  try {
    const full = await copilotApi.trace.detail(row.id);
    const payload = { exportedAt: new Date().toISOString(), trace: full };
    downloadBlob(JSON.stringify(payload, null, 2), `ai-trace-${row.code}.json`, 'application/json;charset=utf-8');
    toastOk(`轨迹 ${row.code} 已导出为 JSON 文件`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 人工处置补登（审计轨迹不可删改，仅追加处置记录） ----------------

const handleModal = reactive({
  show: false,
  saving: false,
  item: null as AiTrace | null,
  manual: 'ADOPTED' as ManualAction,
  note: ''
});

function openHandle(row: AiTrace): void {
  handleModal.item = row;
  handleModal.manual = effectiveManual(row) === 'NONE' ? 'ADOPTED' : effectiveManual(row);
  handleModal.note = manualOverride[row.id]?.note || '';
  handleModal.show = true;
}

function submitHandle(): void {
  if (!handleModal.item) return;
  if (handleModal.manual === 'REJECTED' && !handleModal.note.trim()) {
    toastError('登记为「已拒绝」时必须填写原因');
    return;
  }
  const row = handleModal.item;
  const at = dayjs().format('YYYY-MM-DD HH:mm');
  manualOverride[row.id] = { manual: handleModal.manual, note: handleModal.note.trim(), at };
  trail.log(
    row.id,
    `人工处置补登：${MANUAL_MAP[handleModal.manual].label}`,
    `轨迹 ${row.code}；${handleModal.note.trim() || '无补充说明'}（演示内存态，刷新复位）`
  );
  toastOk('处置结果已登记并追加轨迹（演示内存态）');
  handleModal.show = false;
}

async function exportCsv(): Promise<void> {
  try {
    const page = await copilotApi.trace.page({
      scene: query.scene || undefined,
      manual: query.manual || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选结果为空，无可导出轨迹');
      return;
    }
    const n = downloadCsv(
      `AI轨迹清单-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      [
        '轨迹编号',
        '场景',
        '操作人',
        '时间',
        '模型',
        '耗时(ms)',
        '输入Token',
        '输出Token',
        '人工处置',
        '处置说明',
        '输出摘要'
      ],
      list.map(r => [
        r.code,
        sceneOfMap[r.scene],
        r.operator,
        r.time,
        r.model,
        r.latencyMs,
        r.inputTokens,
        r.outputTokens,
        MANUAL_MAP[effectiveManual(r)].label,
        manualOverride[r.id]?.note || '',
        r.outputSummary
      ])
    );
    toastOk(`已导出 ${n} 条轨迹（CSV，基于当前筛选全量）`);
  } catch (e) {
    toastError(e);
  }
}

onMounted(load);

// ---------------- 表格列 ----------------

const traceColumns = [
  { title: '轨迹编号', key: 'code', width: 120, render: (r: AiTrace) => h('span', { class: 'mono' }, r.code) },
  { title: '场景', key: 'scene', width: 100, render: (r: AiTrace) => sceneOfMap[r.scene] },
  { title: '操作人', key: 'operator', width: 90 },
  { title: '时间', key: 'time', width: 130, render: (r: AiTrace) => h('span', { class: 'cell-sub' }, r.time) },
  {
    title: '模型',
    key: 'model',
    width: 150,
    render: (r: AiTrace) => h('span', { class: 'ellipsis', title: r.model }, r.model)
  },
  {
    title: '耗时',
    key: 'latencyMs',
    width: 90,
    render: (r: AiTrace) => h('span', { class: 'num' }, `${r.latencyMs} ms`)
  },
  {
    title: 'Token',
    key: 'tokens',
    width: 110,
    render: (r: AiTrace) => h('span', { class: 'num' }, `${r.inputTokens} / ${r.outputTokens}`)
  },
  {
    title: '输出摘要',
    key: 'outputSummary',
    minWidth: 200,
    render: (r: AiTrace) => h('span', { class: 'ellipsis', title: r.outputSummary }, r.outputSummary)
  },
  {
    title: '人工处置',
    key: 'manual',
    width: 100,
    render: (r: AiTrace) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: MANUAL_MAP[effectiveManual(r)].type },
        () => MANUAL_MAP[effectiveManual(r)].label
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 232,
    fixed: 'right' as const,
    render: (r: AiTrace) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, size: 'tiny', onClick: () => copyId(r) }, () => '复制 ID'),
        h(NButton, { text: true, size: 'tiny', onClick: () => exportTrace(r) }, () => 'JSON'),
        h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openHandle(r) }, () => '处置登记')
      ])
  }
];
</script>

<template>
  <AuditPage
    title="AI 轨迹查看"
    desc="顶部为 AI 写操作执行留痕（申请人身份执行、审批单号、变更前后值、幂等键）；下方为 Copilot 每次调用的模型轨迹：请求场景、操作人、耗时与 token、检索引用及人工处置结果"
  >
    <PageAiAdvice page-key="copilot/trace" />
    <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
    <template #actions>
      <AuditFilterBar>
        <NSelect
          v-model:value="query.scene"
          size="small"
          placeholder="请求场景"
          clearable
          :options="SCENE_OPTIONS"
          style="width: 150px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.manual"
          size="small"
          placeholder="人工处置"
          clearable
          :options="MANUAL_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 操作人 / 模型 / 摘要"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
        <NButton size="small" secondary :disabled="!total" @click="exportCsv">导出 CSV</NButton>
      </AuditFilterBar>
    </template>
    <GlobalTracePanel />
    <NSpin :show="loading">
      <PanelCard title="轨迹清单" extra="审计轨迹由系统生成，不可删除或修改，仅可追加人工处置记录与导出">
        <div v-if="err" class="err">
          加载失败：{{ err }}
          <NButton size="tiny" type="primary" secondary style="margin-left: 8px" @click="load">重试</NButton>
        </div>

        <NDataTable
          class="dt"
          :columns="traceColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的 AI 轨迹" size="small" />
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
      </PanelCard>
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.code }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="MANUAL_MAP[detail.item.manual].type">
              {{ MANUAL_MAP[detail.item.manual].label }}
            </NTag>
            <span>{{ sceneOfMap[detail.item.scene] }}</span>
            <span>操作人：{{ detail.item.operator }}</span>
            <span>模型：{{ detail.item.model }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>耗时</label>
            {{ detail.item.latencyMs }} ms
          </div>
          <div>
            <label>输入 / 输出 Token</label>
            {{ detail.item.inputTokens }} / {{ detail.item.outputTokens }}
          </div>
          <div>
            <label>调用时间</label>
            {{ detail.item.time }}
          </div>
        </div>

        <NCollapse default-expanded-names="input" accordion>
          <NCollapseItem name="input" title="输入">
            <p class="d-text">{{ detail.item.inputSummary }}</p>
          </NCollapseItem>
          <NCollapseItem name="citation" title="检索片段（引用来源）">
            <div v-if="detail.item.citations.length" class="cite-list">
              <div v-for="(c, i) in detail.item.citations" :key="i" class="cite-item">
                <div class="cite-snippet">{{ c.snippet }}</div>
                <div class="cite-source">来源：{{ c.source }}</div>
              </div>
            </div>
            <NEmpty v-else description="无检索片段。" size="small" />
          </NCollapseItem>
          <NCollapseItem name="output" title="输出">
            <p class="d-text">{{ detail.item.outputSummary }}</p>
          </NCollapseItem>
          <NCollapseItem name="manual" title="人工处置">
            <div class="manual-row">
              <NTag size="small" :bordered="false" :type="MANUAL_MAP[effectiveManual(detail.item)].type">
                {{ MANUAL_MAP[effectiveManual(detail.item)].label }}
              </NTag>
              <span class="cell-sub">原始处置时间：{{ detail.item.time }}</span>
            </div>
            <div v-if="manualOverride[detail.item.id]" class="d-block" style="margin-top: 8px">
              <label>补登说明（{{ manualOverride[detail.item.id].at }}）</label>
              <p class="d-text">{{ manualOverride[detail.item.id].note || '无补充说明' }}</p>
            </div>
            <NButton size="tiny" type="warning" secondary style="margin-top: 8px" @click="openHandle(detail.item)">
              处置登记 / 更正
            </NButton>
          </NCollapseItem>
        </NCollapse>

        <div class="d-block" style="margin-top: 12px">
          <label>处置与导出轨迹（{{ trail.trailMap.get(detail.item.id)?.length || 0 }}）</label>
          <DepthTrailTimeline :items="trail.trailMap.get(detail.item.id) || []" />
        </div>

        <template #footer>
          <div class="m-foot" style="display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="copyId(detail.item)">复制轨迹 ID</NButton>
            <NButton size="small" @click="exportTrace(detail.item)">导出 JSON</NButton>
            <NButton size="small" type="warning" @click="openHandle(detail.item)">处置登记</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="handleModal.show" preset="card" style="width: 480px" title="AI 轨迹人工处置登记">
      <div
        class="f-row"
        style="display: grid; grid-template-columns: 96px 1fr; gap: 12px; align-items: center; margin-bottom: 12px"
      >
        <label>处置结果</label>
        <NSelect v-model:value="handleModal.manual" size="small" :options="MANUAL_OPTIONS" />
      </div>
      <div class="f-row" style="display: grid; grid-template-columns: 96px 1fr; gap: 12px; align-items: start">
        <label style="padding-top: 4px">处置说明</label>
        <NInput
          v-model:value="handleModal.note"
          type="textarea"
          size="small"
          :rows="3"
          :placeholder="handleModal.manual === 'REJECTED' ? '拒绝时必填原因' : '可补充采纳/修改依据'"
        />
      </div>
      <template #footer>
        <div style="display: flex; justify-content: flex-end; gap: 8px">
          <NButton size="small" @click="handleModal.show = false">取消</NButton>
          <NPopconfirm @positive-click="submitHandle">
            <template #trigger>
              <NButton size="small" type="primary" :loading="handleModal.saving">保存登记</NButton>
            </template>
            确认提交该人工处置登记？提交后将作为追加记录写入不可变审计轨迹，不可删除或修改。
          </NPopconfirm>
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
  margin-bottom: 12px;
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
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.ellipsis) {
  display: block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.cell-sub {
  font-size: 11px;
  color: var(--pv-muted);
}
.ellipsis {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.num {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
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
.err {
  margin-bottom: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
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
  gap: 12px 16px;
  margin: 12px 0;
  padding: 12px 0;
  border-top: 1px solid var(--pv-border-soft);
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-text {
  margin: 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--pv-text);
  white-space: pre-wrap;
}
.cite-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cite-item {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.cite-snippet {
  font-size: 12px;
  line-height: 1.55;
  color: var(--pv-text);
}
.cite-source {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.manual-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
</style>

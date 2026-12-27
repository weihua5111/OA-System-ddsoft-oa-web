<script setup lang="ts">
// 20261225-chenweihua：AI 写操作执行留痕面板（挂载于 /audit/copilot/trace 顶部）。
// 每条留痕展示：申请人身份执行、审批单号、对象、变更前后值、执行时间、幂等键；数据经 copilotGlobalApi.trace。
import { computed, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import PanelCard from '../PanelCard.vue';
import { copilotGlobalApi } from '../../api/copilot-global-api';
import { type ExecuteTrace, SCENE_OPTIONS, type WriteScene } from '../../demo/ext/copilot-global';
import { errText } from '../../feedback';
import AuditFilterBar from '../AuditFilterBar.vue';

defineOptions({ name: 'GlobalTracePanel' });

const loading = ref(false);
const err = ref('');
const rows = ref<ExecuteTrace[]>([]);
const total = ref(0);

const query = reactive({
  scene: null as WriteScene | null,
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
    const page = await copilotGlobalApi.trace.page({
      scene: query.scene || undefined,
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
  query.keyword = '';
  query.pageNum = 1;
  load();
}

const detail = reactive({ show: false, item: null as ExecuteTrace | null });

function openDetail(row: ExecuteTrace): void {
  detail.item = row;
  detail.show = true;
}

onMounted(load);

// ---------------- 表格列 ----------------

const traceColumns = [
  {
    title: '留痕编号',
    key: 'code',
    width: 140,
    render: (t: ExecuteTrace) =>
      h('div', {}, [h('span', { class: 'mono' }, t.code), h('div', { class: 'cell-sub mono' }, t.taskId)])
  },
  {
    title: '审批单号',
    key: 'approvalNo',
    width: 150,
    render: (t: ExecuteTrace) => h('span', { class: 'mono' }, t.approvalNo)
  },
  {
    title: '场景 / 对象',
    key: 'scene',
    width: 150,
    render: (t: ExecuteTrace) =>
      h('div', {}, [
        h('div', { class: 'scene-text' }, t.sceneLabel),
        h('div', { class: 'cell-sub' }, [h('span', { class: 'mono' }, t.targetCode), ` ${t.targetName}`])
      ])
  },
  {
    title: '执行身份 / 审批人',
    key: 'actor',
    width: 180,
    render: (t: ExecuteTrace) =>
      h('div', {}, [
        h('div', { class: 'cell-sub' }, `执行：${t.applicant}`),
        h('div', { class: 'cell-sub' }, `审批：${t.approver}`)
      ])
  },
  {
    title: '变更摘要（前 → 后）',
    key: 'changes',
    minWidth: 240,
    render: (t: ExecuteTrace) =>
      t.changes.length
        ? h(
            'div',
            {},
            t.changes
              .slice(0, 2)
              .map(c =>
                h('div', { class: 'change-line', key: c.field }, [
                  h('span', { class: 'change-field' }, c.field),
                  h('span', { class: 'change-before' }, c.before),
                  h('span', { class: 'change-arrow' }, '→'),
                  h('span', { class: 'change-after' }, c.after)
                ])
              )
          )
        : h('div', { class: 'cell-sub' }, t.result)
  },
  {
    title: '执行时间',
    key: 'executedAt',
    width: 150,
    render: (t: ExecuteTrace) => h('span', { class: 'cell-sub' }, t.executedAt)
  },
  {
    title: '操作',
    key: 'ops',
    width: 72,
    render: (t: ExecuteTrace) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(t) }, () => '详情')
  }
];
</script>

<template>
  <PanelCard
    title="AI 写操作执行留痕（申请人身份 · 审批单号 · 前后值 · 幂等键）"
    extra="仅 APPROVED 任务可执行一次，executedAt 与幂等键双重保护"
  >
    <AuditFilterBar>
      <NSelect
        v-model:value="query.scene"
        size="small"
        placeholder="五类场景"
        clearable
        :options="SCENE_OPTIONS"
        style="width: 190px"
        @update:value="search"
      />
      <NInput
        v-model:value="query.keyword"
        size="small"
        placeholder="留痕编号 / 审批单号 / 对象 / 申请人"
        clearable
        style="width: 260px"
        @keyup.enter="search"
      />
      <NButton size="small" type="primary" @click="search">查询</NButton>
      <NButton size="small" @click="reset">重置</NButton>
    </AuditFilterBar>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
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
          <NEmpty size="small" description="暂无 AI 写操作执行留痕；批准并执行建议任务后在此呈现" />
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

    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">执行留痕 {{ detail.item.code }}</div>
          <div class="d-meta">
            <NTag size="small" type="success" :bordered="false">已执行</NTag>
            <span class="mono">审批单 {{ detail.item.approvalNo }}</span>
            <span>{{ detail.item.sceneLabel }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>执行身份（申请人本人，AI 不获得独立写权限）</label>
          <p>{{ detail.item.applicant }}</p>
          <p class="cell-sub">审批人：{{ detail.item.approver }} · 执行时间：{{ detail.item.executedAt }}</p>
        </div>

        <div class="d-block">
          <label>操作对象</label>
          <p>
            {{ detail.item.targetType }} ·
            <span class="mono">{{ detail.item.targetCode }}</span>
            {{ detail.item.targetName }}
          </p>
          <p class="cell-sub">对象页面：{{ detail.item.targetPath }}</p>
        </div>

        <div class="d-block">
          <label>变更前后值</label>
          <div class="diff-list">
            <div v-for="(c, i) in detail.item.changes" :key="i" class="diff-row">
              <div class="diff-field">{{ c.field }}</div>
              <div class="diff-cols">
                <div class="diff-old">
                  <span class="diff-label">变更前</span>
                  <span>{{ c.before }}</span>
                </div>
                <div class="diff-arrow">→</div>
                <div class="diff-new">
                  <span class="diff-label">变更后</span>
                  <span>{{ c.after }}</span>
                </div>
              </div>
            </div>
            <NEmpty v-if="!detail.item.changes.length" description="文书/状态类操作，无字段级变更。" size="small" />
          </div>
        </div>

        <div class="d-block">
          <label>执行结果</label>
          <p>{{ detail.item.result }}</p>
        </div>

        <div class="d-block">
          <label>幂等键（重复执行不产生第二条留痕）</label>
          <p class="mono idem-key">{{ detail.item.idempotentKey }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>
  </PanelCard>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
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
  vertical-align: top;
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
  line-height: 1.6;
}
.dt :deep(.scene-text) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.dt :deep(.change-line) {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
  line-height: 1.8;
}
.dt :deep(.change-field) {
  color: var(--pv-muted);
}
.dt :deep(.change-before) {
  padding: 2px 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.06);
  color: var(--pv-text-2);
}
.dt :deep(.change-after) {
  padding: 2px 6px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary-softer);
  color: var(--pv-text);
}
.dt :deep(.change-arrow) {
  color: var(--pv-muted);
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
.scene-text {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.change-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
  line-height: 1.8;
}
.change-field {
  color: var(--pv-muted);
}
.change-before {
  padding: 2px 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.06);
  color: var(--pv-text-2);
}
.change-after {
  padding: 2px 6px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary-softer);
  color: var(--pv-text);
}
.change-arrow {
  color: var(--pv-muted);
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
.d-head {
  margin-bottom: 12px;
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
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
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
.idem-key {
  padding: 8px 10px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  word-break: break-all;
}
</style>

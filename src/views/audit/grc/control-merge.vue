<script setup lang="ts">
// 20261225-chenweihua：FE-W31-03 控制整合。
// 重复 / 相近控制清单（建议 / 状态 / 关键词 + 分页）+ 选中控制对比卡 + 合并决策弹窗填理由 + 整合后清单 + 详情抽屉。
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
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcArchMainApi } from '../api/grc-arch-main-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  C01TraceTimeline,
  addTrace,
  exportCsv,
  fileStamp,
  overlayList,
  overlayNewId,
  overlayPage,
  overlayRemove,
  overlayUpsert,
  todayText,
  traceScope
} from '../demo/ext/depth-C01';
import type { C01Column } from '../demo/ext/depth-C01';
import type { MergeItem, MergeStatus, MergeSuggestion } from '../demo/ext/grc-arch-main';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  MERGE_STATUS_MAP,
  MERGE_STATUS_OPTIONS,
  MERGE_SUGGESTION_MAP,
  MERGE_SUGGESTION_OPTIONS
} from '../demo/ext/grc-arch-main';

defineOptions({ name: 'AuditGrcControlMerge' });

const loading = ref(false);
const err = ref('');
const rows = ref<MergeItem[]>([]);
const mergedList = ref<MergeItem[]>([]);
const total = ref(0);

const query = reactive({
  suggestion: null as MergeSuggestion | null,
  status: null as MergeStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const suggestionTag: Record<MergeSuggestion, 'success' | 'default' | 'warning'> = {
  MERGE: 'success',
  KEEP: 'default',
  REVIEW: 'warning'
};
const statusTag: Record<MergeStatus, 'warning' | 'info' | 'success'> = {
  PENDING: 'warning',
  DECIDED: 'info',
  MERGED: 'success'
};

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, mergedPage] = await Promise.all([
      grcArchMainApi.merge.page({
        suggestion: query.suggestion || undefined,
        status: query.status || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      // 「整合后控制清单」为独立全量视图，不能只取当前分页中的 MERGED 行
      grcArchMainApi.merge.page({ status: 'MERGED', pageNum: 1, pageSize: 200 })
    ]);
    const mergedPageRows = overlayPage('c01-merge', page.rows || [], page.total || 0);
    rows.value = mergedPageRows.rows;
    total.value = mergedPageRows.total;
    mergedList.value = overlayList('c01-merge', mergedPage.rows || []).filter(r => r.status === 'MERGED');
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
    mergedList.value = [];
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.suggestion = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(load);

// ---------------- 详情抽屉 ----------------

const detailShow = ref(false);
const detail = ref<MergeItem | null>(null);

async function openDetail(item: MergeItem): Promise<void> {
  try {
    const fetched = await grcArchMainApi.merge.detail(item.id);
    const [merged] = overlayList('c01-merge', [fetched]);
    detail.value = merged ?? fetched;
    detailShow.value = true;
  } catch (e) {
    toastError(e);
  }
}

function isLocal(item: MergeItem): boolean {
  return item.id.startsWith('C01MRG-');
}

// ---------------- 新增 / 编辑 / 删除 / 导出 ----------------

const editModal = reactive({
  show: false,
  editId: '',
  form: {
    code: '',
    aCode: '',
    aName: '',
    bCode: '',
    bName: '',
    similarity: 80,
    owner: '',
    suggestion: 'REVIEW' as MergeSuggestion
  }
});

function openCreate(): void {
  editModal.editId = '';
  editModal.form = {
    code: `MRG-LOCAL-${Date.now().toString(36).toUpperCase()}`,
    aCode: '',
    aName: '',
    bCode: '',
    bName: '',
    similarity: 80,
    owner: '',
    suggestion: 'REVIEW'
  };
  editModal.show = true;
}

function openEdit(item: MergeItem): void {
  editModal.editId = item.id;
  editModal.form = {
    code: item.code,
    aCode: item.controlA.code,
    aName: item.controlA.name,
    bCode: item.controlB.code,
    bName: item.controlB.name,
    similarity: item.similarity,
    owner: item.owner,
    suggestion: item.suggestion
  };
  editModal.show = true;
}

function validateMergeForm(): boolean {
  const f = editModal.form;
  if (!f.aCode.trim() || !f.aName.trim() || !f.bCode.trim() || !f.bName.trim()) {
    toastError('请完整填写控制 A / 控制 B 的编号与名称');
    return false;
  }
  if (f.similarity === null || f.similarity < 0 || f.similarity > 100) {
    toastError('相似度需为 0-100 的数值');
    return false;
  }
  if (!f.owner.trim()) {
    toastError('请填写责任部门');
    return false;
  }
  return true;
}

function buildMergeItem(): MergeItem {
  const f = editModal.form;
  const origin = rows.value.find(r => r.id === editModal.editId) ?? detail.value;
  return {
    id: editModal.editId || overlayNewId('C01MRG'),
    code: f.code.trim(),
    controlA: { code: f.aCode.trim(), name: f.aName.trim() },
    controlB: { code: f.bCode.trim(), name: f.bName.trim() },
    similarity: Number(f.similarity),
    suggestion: f.suggestion,
    status: origin?.status ?? 'PENDING',
    reason: origin?.reason ?? '',
    mergedName: origin?.mergedName ?? null,
    owner: f.owner.trim(),
    updatedAt: todayText()
  };
}

function submitEdit(): void {
  if (!validateMergeForm()) return;
  const existed = Boolean(editModal.editId);
  const item = buildMergeItem();
  overlayUpsert('c01-merge', item, existed);
  addTrace(
    traceScope('grc-merge', item.id),
    existed ? '编辑控制对' : '新增控制对',
    `${item.code} ${item.controlA.name} ↔ ${item.controlB.name}`
  );
  toastOk(existed ? '控制对已更新（演示内存态）' : '控制对已登记（演示内存态，刷新复位）');
  editModal.show = false;
  if (detail.value?.id === item.id) detail.value = item;
  load();
}

async function removeItem(item: MergeItem): Promise<void> {
  overlayRemove('c01-merge', item.id);
  addTrace(traceScope('grc-merge', item.id), '删除控制对', item.code);
  toastOk('控制对已删除（演示内存态，刷新复位）');
  if (detail.value?.id === item.id) detailShow.value = false;
  await load();
}

const exportColumns: C01Column<MergeItem>[] = [
  { title: '编号', key: 'code' },
  { title: '控制A编号', key: 'aCode', format: r => r.controlA.code },
  { title: '控制A名称', key: 'aName', format: r => r.controlA.name },
  { title: '控制B编号', key: 'bCode', format: r => r.controlB.code },
  { title: '控制B名称', key: 'bName', format: r => r.controlB.name },
  { title: '相似度%', key: 'similarity' },
  { title: '建议', key: 'suggestion', format: r => MERGE_SUGGESTION_MAP[r.suggestion] },
  { title: '状态', key: 'status', format: r => MERGE_STATUS_MAP[r.status] },
  { title: '责任部门', key: 'owner' },
  { title: '整合后控制', key: 'mergedName', format: r => r.mergedName ?? '' },
  { title: '更新时间', key: 'updatedAt' }
];

async function exportMerges(): Promise<void> {
  try {
    const page = await grcArchMainApi.merge.page({
      suggestion: query.suggestion || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const exportRows = overlayList('c01-merge', page.rows || []);
    const count = exportCsv(`控制整合台账-${fileStamp()}`, exportColumns, exportRows);
    toastOk(`已按当前筛选导出 ${count} 条控制对（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 决策弹窗 ----------------

const decideModal = reactive({
  show: false,
  saving: false,
  target: null as MergeItem | null,
  decision: 'MERGE' as MergeSuggestion,
  reason: ''
});

function openDecide(item: MergeItem, decision: MergeSuggestion): void {
  decideModal.target = item;
  decideModal.decision = decision;
  decideModal.reason = item.reason;
  decideModal.show = true;
}

async function submitDecide(): Promise<void> {
  if (!decideModal.target) return;
  if (!decideModal.reason.trim()) {
    toastError('请填写决策理由');
    return;
  }
  decideModal.saving = true;
  try {
    const target = decideModal.target;
    if (isLocal(target)) {
      const nextStatus: MergeStatus = decideModal.decision === 'MERGE' ? 'MERGED' : 'DECIDED';
      const updated: MergeItem = {
        ...target,
        suggestion: decideModal.decision,
        status: nextStatus,
        reason: decideModal.reason.trim(),
        mergedName: decideModal.decision === 'MERGE' ? target.controlA.name : target.mergedName,
        updatedAt: todayText()
      };
      overlayUpsert('c01-merge', updated, true);
      addTrace(
        traceScope('grc-merge', target.id),
        '整合决策',
        `${MERGE_SUGGESTION_MAP[decideModal.decision]}：${decideModal.reason.trim()}`
      );
      if (detail.value?.id === target.id) detail.value = updated;
    } else {
      await grcArchMainApi.merge.decide(target.id, decideModal.decision, decideModal.reason.trim());
      addTrace(
        traceScope('grc-merge', target.id),
        '整合决策',
        `${MERGE_SUGGESTION_MAP[decideModal.decision]}：${decideModal.reason.trim()}`
      );
      toastOk('决策已保存');
      await load();
      if (detail.value) {
        const fetched = await grcArchMainApi.merge.detail(detail.value.id);
        const [merged] = overlayList('c01-merge', [fetched]);
        detail.value = merged ?? fetched;
      }
    }
    decideModal.show = false;
  } catch (e) {
    toastError(e);
  } finally {
    decideModal.saving = false;
  }
}

const pendingColumns = [
  { title: '编号', key: 'code', width: 70, render: (item: MergeItem) => h('span', { class: 'mono' }, item.code) },
  {
    title: '控制 A',
    key: 'controlA',
    minWidth: 180,
    render: (item: MergeItem) =>
      h('div', {}, [
        h('div', { class: 'ctl-name' }, item.controlA.name),
        h('div', { class: 'sub-text' }, item.controlA.code)
      ])
  },
  {
    title: '控制 B',
    key: 'controlB',
    minWidth: 180,
    render: (item: MergeItem) =>
      h('div', {}, [
        h('div', { class: 'ctl-name' }, item.controlB.name),
        h('div', { class: 'sub-text' }, item.controlB.code)
      ])
  },
  {
    title: '相似度',
    key: 'similarity',
    width: 130,
    render: (item: MergeItem) => [
      h('div', { class: 'sim-bar' }, [h('span', { class: 'sim-fill', style: { width: `${item.similarity}%` } })]),
      h('span', { class: 'sim-num' }, `${item.similarity}%`)
    ]
  },
  {
    title: '建议',
    key: 'suggestion',
    width: 110,
    render: (item: MergeItem) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: suggestionTag[item.suggestion] },
        () => MERGE_SUGGESTION_MAP[item.suggestion]
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (item: MergeItem) =>
      h(NTag, { size: 'small', bordered: false, type: statusTag[item.status] }, () => MERGE_STATUS_MAP[item.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    fixed: 'right' as const,
    render: (item: MergeItem) =>
      h('div', { class: 'row-ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(item) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeItem(item) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除控制对「${item.code}」？`
          }
        )
      ])
  }
];

const mergedColumns = [
  {
    title: '整合后控制',
    key: 'mergedName',
    minWidth: 220,
    render: (item: MergeItem) =>
      h(
        'button',
        { class: 'link', type: 'button', onClick: () => openDetail(item) },
        () => item.mergedName || item.controlA.name
      )
  },
  { title: '责任部门', key: 'owner', width: 140 },
  {
    title: '来源控制对',
    key: 'source',
    minWidth: 220,
    render: (item: MergeItem) => h('span', { class: 'sub-text' }, `${item.controlA.name} ↔ ${item.controlB.name}`)
  }
];
</script>

<template>
  <AuditPage title="控制整合" desc="识别重复与相近控制，评估合并、保留或待评估，沉淀整合后标准控制清单">
    <PageAiAdvice page-key="grc/control-merge" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.suggestion"
          size="small"
          placeholder="建议"
          clearable
          :options="MERGE_SUGGESTION_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="MERGE_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="控制名称 / 编号"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportMerges">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增控制对</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <PanelCard title="待评估控制对" :extra="`共 ${total} 条`">
        <NDataTable
          class="dt"
          :columns="pendingColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: MergeItem) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无待评估控制对" size="small" />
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

      <PanelCard title="整合后控制清单" :extra="`已整合 ${mergedList.length} 项`">
        <NDataTable
          class="dt"
          :columns="mergedColumns"
          :data="mergedList"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: MergeItem) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无已整合控制" size="small" />
          </template>
        </NDataTable>
      </PanelCard>
    </NSpin>

    <NDrawer v-model:show="detailShow" :width="640" placement="right">
      <NDrawerContent v-if="detail" closable>
        <div class="d-head">
          <div class="d-name">控制对 {{ detail.code }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="suggestionTag[detail.suggestion]">
              {{ MERGE_SUGGESTION_MAP[detail.suggestion] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTag[detail.status]">
              {{ MERGE_STATUS_MAP[detail.status] }}
            </NTag>
            <span>责任部门 {{ detail.owner }}</span>
          </div>
        </div>

        <div class="compare">
          <div class="compare-card">
            <div class="cc-title">控制 A</div>
            <div class="cc-name">{{ detail.controlA.name }}</div>
            <div class="cc-code">{{ detail.controlA.code }}</div>
          </div>
          <div class="sim-vs">
            <span class="sim-num">{{ detail.similarity }}%</span>
            <span class="sub-text">相似度</span>
          </div>
          <div class="compare-card">
            <div class="cc-title">控制 B</div>
            <div class="cc-name">{{ detail.controlB.name }}</div>
            <div class="cc-code">{{ detail.controlB.code }}</div>
          </div>
        </div>

        <div class="d-block">
          <label>决策理由</label>
          <p>{{ detail.reason }}</p>
        </div>
        <div v-if="detail.mergedName" class="d-block">
          <label>整合后控制</label>
          <NTag size="small" type="success" :bordered="false">{{ detail.mergedName }}</NTag>
        </div>

        <div v-if="detail.status !== 'MERGED'" class="d-actions">
          <NButton
            size="small"
            type="success"
            :disabled="String(detail.status) === 'MERGED'"
            @click="openDecide(detail, 'MERGE')"
          >
            合并
          </NButton>
          <NButton size="small" :disabled="String(detail.status) === 'MERGED'" @click="openDecide(detail, 'KEEP')">
            保留独立
          </NButton>
          <NButton
            size="small"
            type="warning"
            :disabled="String(detail.status) === 'MERGED'"
            @click="openDecide(detail, 'REVIEW')"
          >
            待评估
          </NButton>
        </div>
        <NPopconfirm v-if="detail.status === 'MERGED'" @positive-click="openDecide(detail, 'REVIEW')">
          <template #trigger>
            <NButton size="small" text type="warning">撤回整合决策</NButton>
          </template>
          确认将该控制对退回待评估？
        </NPopconfirm>

        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="detail.id" entity="grc-merge" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detailShow = false">关闭</NButton>
            <NButton size="small" @click="exportMerges">导出</NButton>
            <NButton size="small" @click="openEdit(detail)">编辑</NButton>
            <NButton v-if="detail.status !== 'MERGED'" size="small" type="success" @click="openDecide(detail, 'MERGE')">
              合并
            </NButton>
            <NButton v-if="detail.status !== 'MERGED'" size="small" @click="openDecide(detail, 'KEEP')">
              保留独立
            </NButton>
            <NButton
              v-if="detail.status !== 'MERGED'"
              size="small"
              type="warning"
              @click="openDecide(detail, 'REVIEW')"
            >
              待评估
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="editModal.show"
      preset="card"
      :title="editModal.editId ? '编辑控制对' : '新增控制对'"
      :style="{ width: '620px' }"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>
            编号
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.code" size="small" />
        </div>
        <div class="f-row">
          <label>
            责任部门
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.owner" size="small" placeholder="如：采购管理部" />
        </div>
        <div class="f-row">
          <label>
            控制 A 编号
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.aCode" size="small" />
        </div>
        <div class="f-row">
          <label>
            控制 A 名称
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.aName" size="small" />
        </div>
        <div class="f-row">
          <label>
            控制 B 编号
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.bCode" size="small" />
        </div>
        <div class="f-row">
          <label>
            控制 B 名称
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.bName" size="small" />
        </div>
        <div class="f-row">
          <label>相似度（0-100）</label>
          <NInputNumber
            v-model:value="editModal.form.similarity"
            size="small"
            :min="0"
            :max="100"
            :precision="0"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>初步建议</label>
          <NSelect v-model:value="editModal.form.suggestion" size="small" :options="MERGE_SUGGESTION_OPTIONS" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitEdit">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="decideModal.show" preset="card" :style="{ width: '520px' }" title="控制整合决策">
      <div class="form-grid">
        <div class="f-row">
          <label>决策结论</label>
          <NSelect v-model:value="decideModal.decision" size="small" :options="MERGE_SUGGESTION_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>
            决策理由
            <i>*</i>
          </label>
          <NInput v-model:value="decideModal.reason" type="textarea" size="small" :rows="4" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="decideModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="decideModal.saving" @click="submitDecide">保存决策</NButton>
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
.row-ops {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.drawer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.tbl th {
  padding: 10px 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.tbl td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.tbl tbody tr:last-child td {
  border-bottom: 0;
}
.tbl .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.ctl-name {
  font-size: 12px;
  color: var(--pv-text);
}
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.sim-bar {
  display: inline-block;
  width: 84px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
  vertical-align: middle;
}
.sim-fill {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.sim-num {
  margin-left: 6px;
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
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
.compare {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 16px;
  align-items: stretch;
  margin-bottom: 16px;
}
.compare-card {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.cc-title {
  font-size: 12px;
  color: var(--pv-muted);
}
.cc-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.cc-code {
  font-size: 11px;
  color: var(--pv-muted);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.sim-vs {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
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
  line-height: 1.6;
  white-space: pre-wrap;
}
.d-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 16px;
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
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
</style>

<script setup lang="ts">
// 20261225-chenweihua：FE-W22-06 审计案例库。
// 案例列表（领域 / 年份 / 问题类型 + 关键词筛选分页）；详情抽屉含背景、审计思路、发现过程、处理结果与启示；
// 收藏操作；新增案例弹窗。数据出口：talentKnowledgeApi.case。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { talentKnowledgeApi } from '../api/talent-knowledge-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c12Advice, downloadCsv, fileStamp, pushTrace } from '../demo/ext/depth-C12';
import type { DepthTrace } from '../demo/ext/depth-C12';
import type { AuditCase } from '../demo/ext/talent-knowledge';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'KnowledgeCase' });

const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const loading = ref(false);
const err = ref('');
const rows = ref<AuditCase[]>([]);
const total = ref(0);
const fields = ref<string[]>([]);
const issueTypes = ref<string[]>([]);
const years = ref<number[]>([]);

const query = reactive({
  field: null as string | null,
  year: null as number | null,
  issueType: null as string | null,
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

const fieldOptions = computed(() => fields.value.map(f => ({ label: f, value: f })));
const issueTypeOptions = computed(() => issueTypes.value.map(t => ({ label: t, value: t })));
const yearOptions = computed(() => years.value.map(y => ({ label: `${y} 年`, value: y })));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await talentKnowledgeApi.case.page({
      field: query.field,
      year: query.year,
      issueType: query.issueType,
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

async function loadMeta(): Promise<void> {
  try {
    const [f, t, y] = await Promise.all([
      talentKnowledgeApi.case.fields(),
      talentKnowledgeApi.case.issueTypes(),
      talentKnowledgeApi.case.years()
    ]);
    fields.value = f;
    issueTypes.value = t;
    years.value = y;
  } catch {
    fields.value = [];
    issueTypes.value = [];
    years.value = [];
  }
}

onMounted(async () => {
  await loadMeta();
  await load();
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.field = null;
  query.year = null;
  query.issueType = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as AuditCase | null });

async function openDetail(item: AuditCase): Promise<void> {
  try {
    detail.item = await talentKnowledgeApi.case.get(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function refreshDetail(): Promise<void> {
  if (!detail.item) return;
  try {
    detail.item = await talentKnowledgeApi.case.get(detail.item.id);
  } catch (e) {
    toastError(e);
  }
}

async function toggleFavorite(item: AuditCase): Promise<void> {
  try {
    await talentKnowledgeApi.case.favorite(item.id);
    addTrace(item.favorite ? '取消收藏案例' : '收藏案例', item.code);
    await load();
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

async function removeCase(item: AuditCase): Promise<void> {
  try {
    await talentKnowledgeApi.case.remove(item.id);
    addTrace('删除审计案例', `${item.code} · ${item.name}`);
    toastOk('案例已删除');
    if (detail.item?.id === item.id) detail.show = false;
    await Promise.all([loadMeta(), load()]);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 批量勾选删除 ----------------

const checkedKeys = ref<string[]>([]);

async function batchRemoveCases(): Promise<void> {
  const ids = [...checkedKeys.value];
  if (!ids.length) return;
  const results = await Promise.allSettled(ids.map(id => talentKnowledgeApi.case.remove(id)));
  const ok = results.filter(r => r.status === 'fulfilled').length;
  addTrace('批量删除审计案例', `成功 ${ok}/${ids.length} 条`);
  toastOk(`已删除 ${ok} 个案例（前端演示内存态，刷新复位）`);
  if (detail.item && ids.includes(detail.item.id)) detail.show = false;
  checkedKeys.value = [];
  await Promise.all([loadMeta(), load()]);
}

async function exportCases(): Promise<void> {
  try {
    const page = await talentKnowledgeApi.case.page({ ...query, pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出案例');
      return;
    }
    downloadCsv(
      `审计案例库-${fileStamp()}.csv`,
      [
        '编号',
        '案例名称',
        '领域',
        '问题类型',
        '金额(万元)',
        '年份',
        '收藏',
        '背景',
        '审计思路',
        '发现过程',
        '处理结果',
        '经验启示'
      ],
      page.rows.map(c => [
        c.code,
        c.name,
        c.field,
        c.issueType,
        c.amountWan,
        c.year,
        c.favorite ? '是' : '否',
        c.background,
        c.approach,
        c.discovery,
        c.result,
        c.lesson
      ])
    );
    addTrace('导出案例库 CSV', `${page.rows.length} 条（按当前筛选全量）`);
    toastOk(`已导出 ${page.rows.length} 个案例（CSV，含 BOM）`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增 / 编辑案例 ----------------

const modal = reactive({
  show: false,
  saving: false,
  id: '',
  form: {
    name: '',
    field: '',
    issueType: '',
    amountWan: 0,
    year: new Date().getFullYear(),
    background: '',
    approach: '',
    discovery: '',
    result: '',
    lesson: ''
  }
});

function openCreate(): void {
  modal.id = '';
  modal.form = {
    name: '',
    field: '',
    issueType: '',
    amountWan: 0,
    year: new Date().getFullYear(),
    background: '',
    approach: '',
    discovery: '',
    result: '',
    lesson: ''
  };
  modal.show = true;
}

function openEdit(item: AuditCase): void {
  modal.id = item.id;
  modal.form = {
    name: item.name,
    field: item.field,
    issueType: item.issueType,
    amountWan: item.amountWan,
    year: item.year,
    background: item.background,
    approach: item.approach,
    discovery: item.discovery,
    result: item.result,
    lesson: item.lesson
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写案例名称');
    return;
  }
  if (Number.isNaN(Number(modal.form.amountWan)) || Number(modal.form.amountWan) < 0) {
    toastError('涉及金额（万元）必须为不小于 0 的数字');
    return;
  }
  if (!Number.isInteger(Number(modal.form.year)) || Number(modal.form.year) < 2000 || Number(modal.form.year) > 2100) {
    toastError('案例年份须为 2000-2100 的整数');
    return;
  }
  modal.saving = true;
  try {
    const cmd = { ...modal.form, amountWan: Number(modal.form.amountWan), year: Number(modal.form.year) };
    if (modal.id) {
      await talentKnowledgeApi.case.update(modal.id, cmd);
      addTrace('编辑审计案例', modal.form.name);
      toastOk('案例已更新');
    } else {
      await talentKnowledgeApi.case.create(cmd);
      addTrace('新增审计案例', modal.form.name);
      toastOk('案例已登记入库（演示内存态，刷新复位）');
    }
    modal.show = false;
    await Promise.all([loadMeta(), load()]);
    await refreshDetail();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns: DataTableColumns<AuditCase> = [
  { type: 'selection' as const, width: 42 },
  { title: '编号', key: 'code', width: 120, render: (r: AuditCase) => h('span', { class: 'mono' }, r.code) },
  {
    title: '案例名称',
    key: 'name',
    minWidth: 200,
    render: (r: AuditCase) => h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name)
  },
  { title: '领域', key: 'field', width: 120 },
  { title: '问题类型', key: 'issueType', width: 140 },
  {
    title: '金额(万元)',
    key: 'amountWan',
    width: 110,
    align: 'right',
    render: (r: AuditCase) => h('span', { class: 'num' }, String(r.amountWan))
  },
  {
    title: '年份',
    key: 'year',
    width: 90,
    align: 'right',
    render: (r: AuditCase) => h('span', { class: 'num' }, String(r.year))
  },
  {
    title: '收藏',
    key: 'favorite',
    width: 90,
    render: (r: AuditCase) =>
      h(
        NButton,
        { text: true, type: r.favorite ? 'warning' : 'default', size: 'tiny', onClick: () => toggleFavorite(r) },
        () => (r.favorite ? '已收藏' : '收藏')
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 190,
    render: (r: AuditCase) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeCase(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除案例「${r.name}」？删除后不可恢复。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="审计案例库"
    desc="近年财务、采购、工程、投资、合规等领域典型审计案例，含审计思路、发现过程、处理结果与经验启示（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <AiAdvice :advice="c12Advice('knowledge/case')" page-key="knowledge/case" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.field"
          size="small"
          placeholder="行业 / 领域"
          clearable
          :options="fieldOptions"
          style="width: 160px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年份"
          clearable
          :options="yearOptions"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.issueType"
          size="small"
          placeholder="问题类型"
          clearable
          :options="issueTypeOptions"
          style="width: 170px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="案例名称 / 问题类型 / 背景"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCases">导出 CSV</NButton>
      <NPopconfirm @positive-click="batchRemoveCases">
        <template #trigger>
          <NButton size="small" type="error" ghost :disabled="!checkedKeys.length">
            批量删除
            <template v-if="checkedKeys.length">（{{ checkedKeys.length }}）</template>
          </NButton>
        </template>
        确认删除选中的 {{ checkedKeys.length }} 个审计案例？仅删除当前演示内存数据，不可恢复。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新增案例</NButton>
    </template>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" @click="load">重试</NButton>
    </div>

    <PanelCard title="操作轨迹（当前会话，演示态刷新复位）" class="trace-panel">
      <NEmpty v-if="!traces.length" description="暂无操作轨迹" size="small" />
      <div v-for="(t, i) in traces" :key="i" class="trace-list">
        <div class="trace-item">
          <span class="trace-at">{{ t.at }}</span>
          <span class="trace-action">{{ t.action }}</span>
          <span class="trace-note">{{ t.note }}</span>
          <span class="trace-op">{{ t.operator }}</span>
        </div>
      </div>
    </PanelCard>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: AuditCase) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="(keys: Array<string | number>) => (checkedKeys = keys.map(String))"
        >
          <template #empty>
            <NEmpty description="暂无审计案例" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增案例</NButton>
              </template>
            </NEmpty>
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

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <template #footer>
          <div class="drawer-footer">
            <NButton @click="detail.show = false">关闭</NButton>
            <NButton type="primary" @click="openEdit(detail.item)">编辑案例</NButton>
            <NButton :type="detail.item.favorite ? 'warning' : 'default'" @click="toggleFavorite(detail.item)">
              {{ detail.item.favorite ? '取消收藏' : '收藏案例' }}
            </NButton>
            <NPopconfirm @positive-click="removeCase(detail.item)">
              <template #trigger>
                <NButton type="error">删除</NButton>
              </template>
              确认删除该案例？删除后不可恢复。
            </NPopconfirm>
          </div>
        </template>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <span class="mono">{{ detail.item.code }}</span>
            <NTag size="small" :bordered="false" type="info">{{ detail.item.field }}</NTag>
            <NTag size="small" :bordered="false">{{ detail.item.issueType }}</NTag>
            <span>涉及金额 {{ detail.item.amountWan }} 万元 · {{ detail.item.year }} 年</span>
          </div>
        </div>

        <div class="d-block">
          <label>案例背景</label>
          <p class="text">{{ detail.item.background }}</p>
        </div>
        <div class="d-block">
          <label>审计思路</label>
          <p class="text">{{ detail.item.approach }}</p>
        </div>
        <div class="d-block">
          <label>发现过程</label>
          <p class="text">{{ detail.item.discovery }}</p>
        </div>
        <div class="d-block">
          <label>处理结果</label>
          <p class="text">{{ detail.item.result }}</p>
        </div>
        <div class="d-block">
          <label>经验启示</label>
          <p class="text">{{ detail.item.lesson }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑案例弹窗 -->
    <NDrawer v-model:show="modal.show" :width="620" placement="right">
      <NDrawerContent :title="modal.id ? '编辑审计案例' : '新增审计案例'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              案例名称
              <i>*</i>
            </label>
            <NInput
              v-model:value="modal.form.name"
              size="small"
              maxlength="80"
              show-count
              placeholder="请输入案例名称"
            />
          </div>
          <div class="f-row">
            <label>领域</label>
            <NInput v-model:value="modal.form.field" size="small" placeholder="如：财务审计" />
          </div>
          <div class="f-row">
            <label>问题类型</label>
            <NInput v-model:value="modal.form.issueType" size="small" placeholder="如：资金审批控制" />
          </div>
          <div class="f-row">
            <label>金额(万元)</label>
            <NInputNumber
              v-model:value="modal.form.amountWan"
              size="small"
              :min="0"
              :max="99999999"
              :show-button="false"
              style="width: 100%"
            />
          </div>
          <div class="f-row">
            <label>年份</label>
            <NInputNumber
              v-model:value="modal.form.year"
              size="small"
              :min="2000"
              :max="2100"
              :show-button="false"
              style="width: 100%"
            />
          </div>
          <div class="f-row span2">
            <label>案例背景</label>
            <NInput v-model:value="modal.form.background" type="textarea" size="small" :rows="2" />
          </div>
          <div class="f-row span2">
            <label>审计思路</label>
            <NInput v-model:value="modal.form.approach" type="textarea" size="small" :rows="2" />
          </div>
          <div class="f-row span2">
            <label>发现过程</label>
            <NInput v-model:value="modal.form.discovery" type="textarea" size="small" :rows="2" />
          </div>
          <div class="f-row span2">
            <label>处理结果</label>
            <NInput v-model:value="modal.form.result" type="textarea" size="small" :rows="2" />
          </div>
          <div class="f-row span2">
            <label>经验启示</label>
            <NInput v-model:value="modal.form.lesson" type="textarea" size="small" :rows="2" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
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
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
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
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num),
.num {
  font-variant-numeric: tabular-nums;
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
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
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
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.text {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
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
.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}
.trace-panel {
  margin-top: 12px;
}
.trace-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-item {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.trace-at {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: var(--pv-muted);
}
.trace-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trace-note {
  flex: 1;
  min-width: 120px;
}
.trace-op {
  color: var(--pv-muted);
}
</style>

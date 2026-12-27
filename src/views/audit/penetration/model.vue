<script setup lang="ts">
// 20261225-chenweihua：FE-W20-03 模型穿透（穿透模型清单 + 运行命中结果 + 启停 / 新建模型）。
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
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { penCoreApi } from '../api/pen-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { MODEL_STATUS_MAP, TRACE_STATUS_MAP } from '../demo/ext/pen-core';
import type { PenModel, PenModelStatus, TraceStatus } from '../demo/ext/pen-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

// 类型适配：NInput 的 value 声明为 string，数字表单字段在视图层做等价收口；
// 显示与赋值行为和原 v-model 完全一致（NInput 运行时始终回传字符串）。
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'AuditPenModel' });

const loading = ref(false);
const err = ref('');
const all = ref<PenModel[]>([]);
const total = ref(0);
const selectedId = ref('');
const selected = ref<PenModel | null>(null);
const detailLoading = ref(false);
const runningId = ref('');
const togglingId = ref('');
const query = reactive({ status: null as PenModelStatus | null, keyword: '', pageNum: 1, pageSize: 8 });

const STATUS_OPTIONS = (Object.keys(MODEL_STATUS_MAP) as PenModelStatus[]).map(k => ({
  label: MODEL_STATUS_MAP[k],
  value: k
}));

const LEVEL_OPTIONS = ['集团', '板块', '子公司', '项目部'].map(v => ({ label: v, value: v }));

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return all.value.filter(m => {
    if (query.status && m.status !== query.status) return false;
    if (text && !m.name.toLowerCase().includes(text) && !m.code.toLowerCase().includes(text)) return false;
    return true;
  });
});

const rows = computed(() => filtered.value.slice((query.pageNum - 1) * query.pageSize, query.pageNum * query.pageSize));

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));

const kpi = computed(() => {
  const running = all.value.filter(m => m.status === 'RUNNING').length;
  const hits = all.value.reduce((s, m) => s + m.hitCount, 0);
  return { models: all.value.length, running, hits };
});

function statusTagType(s: PenModelStatus): 'success' | 'warning' | 'default' {
  if (s === 'RUNNING') return 'success';
  if (s === 'PAUSED') return 'warning';
  return 'default';
}

function hitTagType(s: TraceStatus): 'warning' | 'info' | 'success' | 'default' {
  if (s === 'PENDING') return 'warning';
  if (s === 'CHECKING') return 'info';
  if (s === 'RECTIFIED') return 'success';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await penCoreApi.model.page({
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    all.value = page.rows;
    total.value = page.total;
    if (!selectedId.value && rows.value.length) await selectModel(rows.value[0].id);
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

async function selectModel(id: string): Promise<void> {
  selectedId.value = id;
  detailLoading.value = true;
  try {
    selected.value = await penCoreApi.model.detail(id);
  } catch (e) {
    toastError(e);
  } finally {
    detailLoading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

async function runModel(m: PenModel): Promise<void> {
  runningId.value = m.id;
  try {
    await penCoreApi.model.run(m.id);
    toastOk(`模型「${m.name}」已运行，命中结果已刷新`);
    await load();
    await selectModel(m.id);
  } catch (e) {
    toastError(e);
  } finally {
    runningId.value = '';
  }
}

async function toggleStatus(m: PenModel): Promise<void> {
  const next: PenModelStatus = m.status === 'DISABLED' ? 'RUNNING' : 'DISABLED';
  togglingId.value = m.id;
  try {
    await penCoreApi.model.status(m.id, next);
    toastOk(next === 'RUNNING' ? '模型已启用' : '模型已停用');
    await load();
    if (selectedId.value === m.id) await selectModel(m.id);
  } catch (e) {
    toastError(e);
  } finally {
    togglingId.value = '';
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出当前筛选模型清单 CSV */
function exportModels(): void {
  const list = filtered.value;
  if (!list.length) {
    toastError('当前筛选结果为空，无可导出模型');
    return;
  }
  const lines = [
    ['模型编号', '模型名称', '覆盖层级', '规则数', '命中线索', '状态', '负责人', '更新时间', '说明']
      .map(csvCell)
      .join(','),
    ...list.map(m =>
      [
        m.code,
        m.name,
        m.coverageLevels.join('/'),
        m.ruleCount,
        m.hitCount,
        MODEL_STATUS_MAP[m.status],
        m.ownerName,
        m.updatedAt,
        m.description
      ]
        .map(csvCell)
        .join(',')
    )
  ];
  const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `穿透模型清单-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${list.length} 个穿透模型`);
}

/** 导出当前选中模型命中明细 CSV */
function exportHits(): void {
  const m = selected.value;
  if (!m || !m.hits.length) {
    toastError('当前模型暂无命中记录可导出');
    return;
  }
  const lines = [
    ['命中对象', '命中规则', '金额(万元)', '状态', '命中时间'].map(csvCell).join(','),
    ...m.hits.map(hit =>
      [hit.orgName, hit.rule, hit.amountWan, TRACE_STATUS_MAP[hit.status], hit.at].map(csvCell).join(',')
    )
  ];
  const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `模型命中明细-${m.code}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${m.hits.length} 条命中记录`);
}

// ---------------- 新增模型弹窗 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', coverageLevels: [] as string[], ruleCount: 0, ownerName: '', description: '' }
});

function openCreate(): void {
  modal.form = { name: '', coverageLevels: [], ruleCount: 0, ownerName: '', description: '' };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写模型名称');
    return;
  }
  if (!modal.form.coverageLevels.length) {
    toastError('请选择覆盖层级');
    return;
  }
  const ruleCount = Number(modal.form.ruleCount);
  if (!Number.isFinite(ruleCount) || ruleCount < 0 || !Number.isInteger(ruleCount)) {
    toastError('规则数须为不小于 0 的整数');
    return;
  }
  if (!modal.form.ownerName.trim()) {
    toastError('请填写模型负责人');
    return;
  }
  modal.saving = true;
  try {
    await penCoreApi.model.create({
      name: modal.form.name.trim(),
      coverageLevels: modal.form.coverageLevels,
      ruleCount,
      description: modal.form.description.trim(),
      ownerName: modal.form.ownerName.trim()
    });
    toastOk('模型已创建');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const drawer = reactive({ show: false, item: null as PenModel | null });

const drawerLoading = ref(false);

async function openDrawer(m: PenModel): Promise<void> {
  drawerLoading.value = true;
  try {
    drawer.item = await penCoreApi.model.detail(m.id);
    drawer.show = true;
  } catch (e) {
    toastError(e);
  } finally {
    drawerLoading.value = false;
  }
}

const modelColumns = [
  {
    title: '模型名称',
    key: 'name',
    minWidth: 200,
    render: (m: PenModel) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => selectModel(m.id) }, () => m.name),
        h('div', { class: 'sub-text' }, m.code)
      ])
  },
  {
    title: '覆盖层级',
    key: 'coverageLevels',
    width: 180,
    render: (m: PenModel) =>
      h(
        'div',
        { class: 'tags' },
        m.coverageLevels.map(lv => h(NTag, { size: 'tiny', bordered: false, type: 'info' }, () => lv))
      )
  },
  {
    title: '规则数',
    key: 'ruleCount',
    width: 80,
    align: 'right' as const,
    render: (m: PenModel) => h('span', { class: 'num' }, String(m.ruleCount))
  },
  {
    title: '命中线索',
    key: 'hitCount',
    width: 90,
    align: 'right' as const,
    render: (m: PenModel) => h('span', { class: 'num' }, String(m.hitCount))
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (m: PenModel) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(m.status) }, () => MODEL_STATUS_MAP[m.status])
  },
  { title: '负责人', key: 'ownerName', width: 100 },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    render: (m: PenModel) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => selectModel(m.id) }, () => '命中结果'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDrawer(m) }, () => '详情'),
        h(
          NPopconfirm,
          { onPositiveClick: () => runModel(m) },
          {
            trigger: () =>
              h(
                NButton,
                {
                  text: true,
                  type: 'success',
                  size: 'tiny',
                  disabled: m.status === 'DISABLED',
                  loading: runningId.value === m.id
                },
                () => '运行'
              ),
            default: () => `确认立即运行模型「${m.name}」？运行后命中结果将刷新。`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => toggleStatus(m) },
          {
            trigger: () =>
              h(
                NButton,
                {
                  text: true,
                  type: m.status === 'DISABLED' ? 'primary' : 'warning',
                  size: 'tiny',
                  loading: togglingId.value === m.id
                },
                () => (m.status === 'DISABLED' ? '启用' : '停用')
              ),
            default: () =>
              m.status === 'DISABLED'
                ? `确认启用模型「${m.name}」？启用后纳入周期扫描。`
                : `确认停用模型「${m.name}」？停用后不再产生新的命中。`
          }
        )
      ])
  }
];

function modelRowClass(m: PenModel): string {
  return selectedId.value === m.id ? 'on' : '';
}

onMounted(load);
</script>

<template>
  <AuditPage title="模型穿透" desc="穿透模型清单、覆盖层级与规则命中结果；支持模型运行、启停与新建模型配置">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          clearable
          class="f-status"
          placeholder="模型状态"
          :options="STATUS_OPTIONS"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          clearable
          class="f-keyword"
          placeholder="模型名称 / 编号"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
        <NButton size="small" ghost type="primary" @click="exportModels">导出 CSV</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增模型</NButton>
    </template>

    <NSpin :show="loading">
      <div class="kpi">
        <div class="stat-card">
          <span class="stat-num">{{ kpi.models }}</span>
          <span class="stat-label">模型总数</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.running }}</span>
          <span class="stat-label">运行中</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.hits }}</span>
          <span class="stat-label">累计命中线索</span>
        </div>
      </div>

      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div class="layout">
        <PanelCard title="穿透模型清单">
          <template #extra>
            <span class="pc-note">共 {{ filtered.length }} 条</span>
            <NButton size="tiny" ghost type="primary" @click="exportModels">导出 CSV</NButton>
          </template>
          <NDataTable
            class="dt"
            :columns="modelColumns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: PenModel) => r.id"
            :row-class-name="modelRowClass"
          >
            <template #empty>
              <NEmpty description="暂无穿透模型" size="small" />
            </template>
          </NDataTable>
          <div class="pager">
            <span class="pager-text">第 {{ query.pageNum }} / {{ pageCount }} 页 · 共 {{ filtered.length }} 条</span>
            <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
            <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="query.pageNum += 1">下一页</NButton>
          </div>
        </PanelCard>

        <PanelCard v-if="selected" :title="`命中结果：${selected.name}`">
          <template #extra>
            <span class="pc-note">规则 {{ selected.ruleCount }} 条 · 命中 {{ selected.hitCount }} 条</span>
            <NButton size="tiny" ghost type="primary" :disabled="!selected.hits.length" @click="exportHits">
              导出命中 CSV
            </NButton>
          </template>
          <NSpin :show="detailLoading">
            <div v-if="selected.hits.length" class="hit-list">
              <div v-for="hit in selected.hits" :key="hit.id" class="hit-row">
                <div class="hit-main">
                  <span class="hit-org">{{ hit.orgName }}</span>
                  <span class="hit-rule">{{ hit.rule }}</span>
                </div>
                <div class="hit-meta">
                  <span class="num">{{ hit.amountWan.toLocaleString() }} 万元</span>
                  <NTag size="tiny" :bordered="false" :type="hitTagType(hit.status)">
                    {{ TRACE_STATUS_MAP[hit.status] }}
                  </NTag>
                  <span class="hit-at">{{ hit.at }}</span>
                </div>
              </div>
            </div>
            <NEmpty v-else description="该模型暂无命中记录" size="small" />
          </NSpin>
        </PanelCard>
      </div>

      <NModal v-model:show="modal.show" preset="card" class="model-modal" title="新增穿透模型">
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              模型名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" maxlength="60" placeholder="如：资金流向穿透模型" />
          </div>
          <div class="f-row span2">
            <label>
              覆盖层级
              <i>*</i>
            </label>
            <NSelect
              v-model:value="modal.form.coverageLevels"
              size="small"
              multiple
              :options="LEVEL_OPTIONS"
              placeholder="选择穿透覆盖层级"
            />
          </div>
          <div class="f-row">
            <label>规则数</label>
            <NInput
              :value="inputText(modal.form.ruleCount)"
              size="small"
              placeholder="0"
              @update:value="(v: string) => setInputValue(modal.form, 'ruleCount', v)"
            />
          </div>
          <div class="f-row">
            <label>
              负责人
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.ownerName" size="small" placeholder="负责人姓名" />
          </div>
          <div class="f-row span2">
            <label>模型说明</label>
            <NInput
              v-model:value="modal.form.description"
              type="textarea"
              size="small"
              :rows="3"
              placeholder="模型判定口径与穿透范围"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">保存</NButton>
          </div>
        </template>
      </NModal>

      <NDrawer v-model:show="drawer.show" :width="560" placement="right">
        <NDrawerContent v-if="drawer.item" :title="drawer.item.name" closable>
          <NSpin :show="drawerLoading">
            <div class="d-grid">
              <div>
                <label>编号</label>
                {{ drawer.item.code }}
              </div>
              <div>
                <label>状态</label>
                {{ MODEL_STATUS_MAP[drawer.item.status] }}
              </div>
              <div>
                <label>负责人</label>
                {{ drawer.item.ownerName }}
              </div>
              <div>
                <label>规则数</label>
                {{ drawer.item.ruleCount }}
              </div>
              <div>
                <label>命中线索</label>
                {{ drawer.item.hitCount }}
              </div>
              <div>
                <label>更新时间</label>
                {{ drawer.item.updatedAt }}
              </div>
            </div>
            <div class="d-block">
              <label>覆盖层级</label>
              <div class="tags">
                <NTag v-for="lv in drawer.item.coverageLevels" :key="lv" size="tiny" :bordered="false" type="info">
                  {{ lv }}
                </NTag>
              </div>
            </div>
            <div class="d-block">
              <label>模型说明</label>
              <p>{{ drawer.item.description }}</p>
            </div>
            <div class="d-block">
              <label>命中记录</label>
              <div v-if="drawer.item.hits.length">
                <div v-for="hit in drawer.item.hits" :key="hit.id" class="clue-row">
                  <span>{{ hit.orgName }} · {{ hit.rule }}</span>
                  <span class="num">{{ hit.amountWan.toLocaleString() }} 万元</span>
                </div>
              </div>
              <NEmpty v-else description="暂无命中记录" size="small" />
            </div>
          </NSpin>
        </NDrawerContent>
      </NDrawer>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.kpi {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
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
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.f-status {
  width: 140px;
}
.f-keyword {
  width: 200px;
}
.pc-note {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.model-modal {
  width: 560px;
  max-width: calc(100vw - 32px);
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
.dt :deep(.n-data-table-tr.on .n-data-table-td) {
  background: var(--pv-primary-soft);
}
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.dt :deep(.tags) {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.num {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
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
.dt :deep(.ops) {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.hit-list {
  display: flex;
  flex-direction: column;
}
.hit-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.hit-row:last-child {
  border-bottom: 0;
}
.hit-main {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
  color: var(--pv-text);
}
.hit-rule {
  font-size: 12px;
  color: var(--pv-muted);
}
.hit-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.hit-at {
  color: var(--pv-muted);
}
.empty-inline {
  font-size: 12px;
  color: var(--pv-muted);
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 4px 0 12px;
  font-size: 12px;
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
  white-space: pre-wrap;
}
.clue-row {
  display: flex;
  justify-content: space-between;
  padding: 6px 0;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-text-2);
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

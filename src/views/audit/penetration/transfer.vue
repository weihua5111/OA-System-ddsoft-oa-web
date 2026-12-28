<script setup lang="ts">
// 20261225-chenweihua：FE-W20-06 线索移送（移送台账 + 新建移送 + 接收/反馈/办结状态流转）。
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
  NTag,
  NTimeline,
  NTimelineItem
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { penOpsApi } from '../api/pen-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { TRANSFER_STATUS_MAP } from '../demo/ext/pen-ops';
import type { PenTransfer, TransferStatus } from '../demo/ext/pen-ops';
import { DepthFormDrawer, DepthTrailTimeline, useDepthTrail } from '../demo/ext/depth-C09';
import AuditFilterBar from '../components/AuditFilterBar.vue';

// 类型适配：NInput 的 value 声明为 string，数字表单字段在视图层做等价收口；
// 显示与赋值行为和原 v-model 完全一致（NInput 运行时始终回传字符串）。
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'AuditPenTransfer' });

const loading = ref(false);
const err = ref('');
const all = ref<PenTransfer[]>([]);
const drawer = reactive({ show: false, item: null as PenTransfer | null });
const drawerLoading = ref(false);
const query = reactive({
  status: null as TransferStatus | null,
  toParty: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const STATUS_OPTIONS = (Object.keys(TRANSFER_STATUS_MAP) as TransferStatus[]).map(k => ({
  label: TRANSFER_STATUS_MAP[k],
  value: k
}));

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return all.value.filter(t => {
    if (query.status && t.status !== query.status) return false;
    if (query.toParty && t.toParty !== query.toParty) return false;
    if (
      text &&
      !t.summary.toLowerCase().includes(text) &&
      !t.code.toLowerCase().includes(text) &&
      !t.fromParty.toLowerCase().includes(text)
    )
      return false;
    return true;
  });
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const rows = computed(() => filtered.value.slice((query.pageNum - 1) * query.pageSize, query.pageNum * query.pageSize));

const toPartyOptions = computed(() => {
  const set = new Set(all.value.map(t => t.toParty));
  return [...set].map(v => ({ label: v, value: v }));
});

const kpi = computed(() => ({
  total: all.value.length,
  wait: all.value.filter(t => t.status === 'WAIT').length,
  active: all.value.filter(t => t.status === 'RECEIVED' || t.status === 'FEEDBACK').length,
  done: all.value.filter(t => t.status === 'DONE').length
}));

function statusTagType(s: TransferStatus): 'warning' | 'info' | 'success' | 'default' {
  if (s === 'WAIT') return 'warning';
  if (s === 'RECEIVED') return 'info';
  if (s === 'FEEDBACK') return 'success';
  return 'default';
}

function flowActionText(action: string): string {
  if (action === 'CREATE') return '登记移送';
  if (action === 'ACCEPT') return '接收线索';
  if (action === 'FEEDBACK') return '反馈意见';
  if (action === 'DONE') return '办结归档';
  return action;
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await penOpsApi.transfer.page({ pageNum: 1, pageSize: 500 });
    all.value = page.rows;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
}

function reset(): void {
  query.status = null;
  query.toParty = null;
  query.keyword = '';
  query.pageNum = 1;
}

const flowId = ref('');

async function flow(t: PenTransfer, action: 'ACCEPT' | 'FEEDBACK' | 'DONE'): Promise<void> {
  flowId.value = t.id;
  try {
    const res = await penOpsApi.transfer.flow(t.id, action);
    toastOk('线索状态已更新，流转记录已留痕');
    if (drawer.item?.id === t.id) drawer.item = res;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    flowId.value = '';
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出当前筛选移送台账 CSV */
function exportRows(): void {
  const list = filtered.value;
  if (!list.length) {
    toastError('当前筛选结果为空，无可导出移送线索');
    return;
  }
  const lines = [
    ['编号', '移送方', '接收方', '线索摘要', '金额(万元)', '状态', '经办人', '移送日期', '办理备注']
      .map(csvCell)
      .join(','),
    ...list.map(t =>
      [
        t.code,
        t.fromParty,
        t.toParty,
        t.summary,
        t.amountWan,
        TRANSFER_STATUS_MAP[t.status],
        t.ownerName,
        t.createdAt,
        t.note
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
  a.download = `线索移送台账-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${list.length} 条移送线索`);
}

const modal = reactive({ show: false, saving: false, form: { toParty: '', summary: '', amountWan: 0, note: '' } });

function openCreate(): void {
  modal.form = { toParty: '', summary: '', amountWan: 0, note: '' };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!modal.form.toParty.trim()) {
    toastError('请选择接收方');
    return;
  }
  if (!modal.form.summary.trim()) {
    toastError('请填写线索摘要');
    return;
  }
  const amountWan = Number(modal.form.amountWan);
  if (!Number.isFinite(amountWan) || amountWan < 0) {
    toastError('涉案金额须为不小于 0 的数字（万元）');
    return;
  }
  modal.saving = true;
  try {
    await penOpsApi.transfer.create({
      toParty: modal.form.toParty.trim(),
      summary: modal.form.summary.trim(),
      amountWan,
      note: modal.form.note.trim()
    });
    toastOk('移送线索已提交');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function openDrawer(t: PenTransfer): Promise<void> {
  drawerLoading.value = true;
  try {
    drawer.item = await penOpsApi.transfer.detail(t.id);
    drawer.show = true;
  } catch (e) {
    toastError(e);
  } finally {
    drawerLoading.value = false;
  }
}

const { trailMap, log: logTrail } = useDepthTrail();

const editModal = reactive({
  show: false,
  saving: false,
  id: '',
  model: { toParty: '', amountWan: 0, summary: '', note: '', status: 'WAIT' as TransferStatus }
});
const editFields = [
  { key: 'toParty', label: '接收方', required: true },
  { key: 'amountWan', label: '金额(万元)', type: 'number' as const, min: 0 },
  { key: 'summary', label: '线索摘要', type: 'textarea' as const, required: true },
  { key: 'note', label: '办理备注', type: 'textarea' as const },
  { key: 'status', label: '状态', type: 'select' as const, options: STATUS_OPTIONS }
];

function openEdit(t: PenTransfer): void {
  editModal.id = t.id;
  editModal.model = {
    toParty: t.toParty,
    amountWan: t.amountWan,
    summary: t.summary,
    note: t.note,
    status: t.status
  };
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  editModal.saving = true;
  try {
    await penOpsApi.transfer.update(editModal.id, { ...editModal.model });
    logTrail(editModal.id, '编辑移送线索', `更新「${editModal.model.summary.slice(0, 30)}」`);
    toastOk('移送线索已更新（演示内存态）');
    editModal.show = false;
    await load();
    if (drawer.item?.id === editModal.id) await openDrawer({ id: editModal.id } as PenTransfer);
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

async function removeTransfer(t: PenTransfer): Promise<void> {
  try {
    await penOpsApi.transfer.remove(t.id);
    logTrail(t.id, '删除移送线索', `删除 ${t.code}`);
    toastOk('移送线索已删除（演示内存态）');
    if (drawer.item?.id === t.id) drawer.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const transferColumns = [
  { title: '编号', key: 'code', width: 120, render: (t: PenTransfer) => h('span', { class: 'mono' }, t.code) },
  { title: '移送方', key: 'fromParty', width: 120 },
  { title: '接收方', key: 'toParty', width: 130 },
  {
    title: '线索摘要',
    key: 'summary',
    minWidth: 200,
    render: (t: PenTransfer) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDrawer(t) }, () => t.summary)
  },
  {
    title: '金额(万元)',
    key: 'amountWan',
    width: 110,
    align: 'right' as const,
    render: (t: PenTransfer) => h('span', { class: 'num' }, t.amountWan.toLocaleString())
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (t: PenTransfer) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(t.status) }, () => TRANSFER_STATUS_MAP[t.status])
  },
  { title: '日期', key: 'createdAt', width: 110 },
  {
    title: '操作',
    key: 'ops',
    width: 300,
    fixed: 'right' as const,
    render: (t: PenTransfer) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDrawer(t) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(t) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeTransfer(t) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除移送线索「${t.code}」？`
          }
        )
      ];
      if (t.status === 'WAIT') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => flow(t, 'ACCEPT') },
            {
              trigger: () =>
                h(NButton, { text: true, type: 'info', size: 'tiny', loading: flowId.value === t.id }, () => '接收'),
              default: () => `确认接收线索「${t.code}」？接收后进入办理中并记录留痕。`
            }
          )
        );
      } else if (t.status === 'RECEIVED') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => flow(t, 'FEEDBACK') },
            {
              trigger: () =>
                h(NButton, { text: true, type: 'warning', size: 'tiny', loading: flowId.value === t.id }, () => '反馈'),
              default: () => `确认反馈办理意见「${t.code}」？反馈内容将写入流转记录。`
            }
          )
        );
      } else if (t.status === 'FEEDBACK') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => flow(t, 'DONE') },
            {
              trigger: () =>
                h(NButton, { text: true, type: 'success', size: 'tiny', loading: flowId.value === t.id }, () => '办结'),
              default: () => `确认办结线索「${t.code}」？办结后不可再流转。`
            }
          )
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];

onMounted(load);
</script>

<template>
  <AuditPage title="线索移送" desc="穿透线索按职责移送纪检监察、风控合规、业务主管部门，接收 / 反馈 / 办结全程留痕">
    <PageAiAdvice page-key="penetration/transfer" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          clearable
          placeholder="状态"
          :options="STATUS_OPTIONS"
          class="f-status"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.toParty"
          size="small"
          clearable
          placeholder="接收方"
          :options="toPartyOptions"
          class="f-party"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          clearable
          placeholder="摘要 / 编号 / 移送方"
          class="f-keyword"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" secondary :disabled="loading || !filtered.length" @click="exportRows">导出台账</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建移送</NButton>
    </template>

    <NSpin :show="loading">
      <div class="kpi">
        <div class="stat-card">
          <span class="stat-num">{{ kpi.total }}</span>
          <span class="stat-label">移送线索</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.wait }}</span>
          <span class="stat-label">待接收</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.active }}</span>
          <span class="stat-label">办理中</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.done }}</span>
          <span class="stat-label">已办结</span>
        </div>
      </div>

      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <PanelCard title="移送台账" :extra="`共 ${filtered.length} 条`">
        <NDataTable
          class="dt"
          :columns="transferColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: PenTransfer) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无移送线索" size="small" />
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">第 {{ query.pageNum }} / {{ pageCount }} 页 · 共 {{ filtered.length }} 条</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), search())">上一页</NButton>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), search())">
            下一页
          </NButton>
        </div>
      </PanelCard>

      <NModal v-model:show="modal.show" preset="card" class="transfer-modal" title="新建线索移送">
        <div class="form-grid">
          <div class="f-row">
            <label>
              接收方
              <i>*</i>
            </label>
            <NSelect
              v-model:value="modal.form.toParty"
              size="small"
              :options="toPartyOptions"
              filterable
              placeholder="选择接收部门"
            />
          </div>
          <div class="f-row">
            <label>金额(万元)</label>
            <NInput
              :value="inputText(modal.form.amountWan)"
              size="small"
              placeholder="非负数字，如 1280.50"
              @update:value="(v: string) => setInputValue(modal.form, 'amountWan', v)"
            />
          </div>
          <div class="f-row span2">
            <label>
              线索摘要
              <i>*</i>
            </label>
            <NInput
              v-model:value="modal.form.summary"
              type="textarea"
              size="small"
              :rows="3"
              placeholder="线索事项、涉及对象与初步判断"
            />
          </div>
          <div class="f-row span2">
            <label>补充说明</label>
            <NInput
              v-model:value="modal.form.note"
              type="textarea"
              size="small"
              :rows="2"
              placeholder="核查方向或移送依据（可选）"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">提交移送</NButton>
          </div>
        </template>
      </NModal>

      <NDrawer v-model:show="drawer.show" :width="560" placement="right">
        <NDrawerContent
          v-if="drawer.item"
          :title="`${drawer.item.code} · ${TRANSFER_STATUS_MAP[drawer.item.status]}`"
          closable
        >
          <NSpin :show="drawerLoading">
            <div class="d-grid">
              <div>
                <label>移送方</label>
                {{ drawer.item.fromParty }}
              </div>
              <div>
                <label>接收方</label>
                {{ drawer.item.toParty }}
              </div>
              <div>
                <label>金额(万元)</label>
                {{ drawer.item.amountWan.toLocaleString() }}
              </div>
              <div>
                <label>经办人</label>
                {{ drawer.item.ownerName }}
              </div>
              <div>
                <label>移送日期</label>
                {{ drawer.item.createdAt }}
              </div>
              <div>
                <label>状态</label>
                {{ TRANSFER_STATUS_MAP[drawer.item.status] }}
              </div>
            </div>
            <div class="d-block">
              <label>线索摘要</label>
              <p>{{ drawer.item.summary }}</p>
            </div>
            <div class="d-block">
              <label>最新办理备注</label>
              <p>{{ drawer.item.note || '暂无备注' }}</p>
            </div>
            <div class="d-block">
              <label>流转留痕（{{ (drawer.item.flowLogs || []).length }}）</label>
              <NTimeline v-if="drawer.item.flowLogs && drawer.item.flowLogs.length">
                <NTimelineItem
                  v-for="(log, i) in drawer.item.flowLogs"
                  :key="`${log.at}-${i}`"
                  :type="log.status === 'DONE' ? 'success' : log.status === 'WAIT' ? 'default' : 'info'"
                >
                  <div class="flow-head">
                    <span class="flow-action">{{ flowActionText(log.action) }}</span>
                    <span class="flow-time">{{ log.at }}</span>
                  </div>
                  <div class="flow-meta">{{ log.operator }} · {{ TRANSFER_STATUS_MAP[log.status] }}</div>
                  <div class="flow-note">{{ log.note }}</div>
                </NTimelineItem>
              </NTimeline>
              <NEmpty v-else description="暂无流转记录" size="small" />
            </div>
            <div class="d-block">
              <label>维护留痕</label>
              <DepthTrailTimeline :items="trailMap.get(drawer.item.id) || []" />
            </div>
          </NSpin>
          <template #footer>
            <div class="drawer-footer">
              <NButton size="small" @click="drawer.show = false">关闭</NButton>
              <NButton size="small" type="primary" @click="openEdit(drawer.item)">编辑</NButton>
              <NPopconfirm @positive-click="removeTransfer(drawer.item)">
                <template #trigger>
                  <NButton size="small" type="error" ghost>删除</NButton>
                </template>
                确认删除该移送线索？
              </NPopconfirm>
            </div>
          </template>
        </NDrawerContent>
      </NDrawer>

      <DepthFormDrawer
        v-model:show="editModal.show"
        title="编辑移送线索"
        :fields="editFields"
        :model="editModal.model"
        :saving="editModal.saving"
        @submit="submitEdit"
      />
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
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.f-status {
  width: 130px;
}
.f-party {
  width: 170px;
}
.f-keyword {
  width: 220px;
}
.transfer-modal {
  width: 560px;
  max-width: calc(100vw - 32px);
}
.flow-title {
  margin: 16px 0 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.flow-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.flow-action {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.flow-time {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.flow-meta {
  margin: 2px 0;
  font-size: 11px;
  color: var(--pv-muted);
}
.flow-note {
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
  white-space: pre-wrap;
}
.flow-empty {
  padding: 12px 0;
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
.drawer-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>

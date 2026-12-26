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
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { penOpsApi } from '../api/pen-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { TRANSFER_STATUS_MAP } from '../demo/ext/pen-ops';
import type { PenTransfer, TransferStatus } from '../demo/ext/pen-ops';

defineOptions({ name: 'AuditPenTransfer' });

const loading = ref(false);
const err = ref('');
const all = ref<PenTransfer[]>([]);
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

async function flow(t: PenTransfer, action: 'ACCEPT' | 'FEEDBACK' | 'DONE'): Promise<void> {
  try {
    await penOpsApi.transfer.flow(t.id, action);
    toastOk('线索状态已更新');
    await load();
  } catch (e) {
    toastError(e);
  }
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
  modal.saving = true;
  try {
    await penOpsApi.transfer.create({
      toParty: modal.form.toParty.trim(),
      summary: modal.form.summary.trim(),
      amountWan: Number(modal.form.amountWan) || 0,
      note: modal.form.note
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

const drawer = reactive({ show: false, item: null as PenTransfer | null });

async function openDrawer(t: PenTransfer): Promise<void> {
  try {
    drawer.item = await penOpsApi.transfer.detail(t.id);
    drawer.show = true;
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
    width: 200,
    render: (t: PenTransfer) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDrawer(t) }, () => '详情')
      ];
      if (t.status === 'WAIT') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => flow(t, 'ACCEPT') },
            {
              trigger: () => h(NButton, { text: true, type: 'info', size: 'tiny' }, () => '接收'),
              default: () => `确认接收线索「${t.code}」？`
            }
          )
        );
      } else if (t.status === 'RECEIVED') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => flow(t, 'FEEDBACK') },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '反馈'),
              default: () => `确认反馈办理意见「${t.code}」？`
            }
          )
        );
      } else if (t.status === 'FEEDBACK') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => flow(t, 'DONE') },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '办结'),
              default: () => `确认办结线索「${t.code}」？`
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
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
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
        <div class="filters">
          <NSelect
            v-model:value="query.status"
            size="small"
            clearable
            placeholder="状态"
            :options="STATUS_OPTIONS"
            style="width: 130px"
            @update:value="search"
          />
          <NSelect
            v-model:value="query.toParty"
            size="small"
            clearable
            placeholder="接收方"
            :options="toPartyOptions"
            style="width: 170px"
            @update:value="search"
          />
          <NInput
            v-model:value="query.keyword"
            size="small"
            clearable
            placeholder="摘要 / 编号 / 移送方"
            style="width: 220px"
            @keyup.enter="search"
          />
          <NButton size="small" type="primary" @click="search">查询</NButton>
          <NButton size="small" @click="reset">重置</NButton>
        </div>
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

      <NModal v-model:show="modal.show" preset="card" :style="{ width: '560px' }" title="新建线索移送">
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
            <NInput v-model:value="modal.form.amountWan" size="small" placeholder="0" />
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
            <label>办理备注</label>
            <p>{{ drawer.item.note || '暂无备注' }}</p>
          </div>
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
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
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
</style>

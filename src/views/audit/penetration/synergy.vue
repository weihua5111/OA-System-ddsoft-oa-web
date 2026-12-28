<script setup lang="ts">
// 20261225-chenweihua：FE-W20-05 穿透协同（协同任务清单 + 会议/联合核查/督办记录 + 发起协同）。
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { penOpsApi } from '../api/pen-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { SYNERGY_STATUS_MAP } from '../demo/ext/pen-ops';
import type { PenSynergy, SynergyStatus } from '../demo/ext/pen-ops';
import { DepthFormDrawer, DepthTrailTimeline, useDepthTrail } from '../demo/ext/depth-C09';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditPenSynergy' });

const loading = ref(false);
const err = ref('');
const all = ref<PenSynergy[]>([]);
const query = reactive({ status: null as SynergyStatus | null, keyword: '', pageNum: 1, pageSize: 8 });

const STATUS_OPTIONS = (Object.keys(SYNERGY_STATUS_MAP) as SynergyStatus[]).map(k => ({
  label: SYNERGY_STATUS_MAP[k],
  value: k
}));

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return all.value.filter(s => {
    if (query.status && s.status !== query.status) return false;
    if (
      text &&
      !s.name.toLowerCase().includes(text) &&
      !s.code.toLowerCase().includes(text) &&
      !s.target.toLowerCase().includes(text)
    )
      return false;
    return true;
  });
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const rows = computed(() => filtered.value.slice((query.pageNum - 1) * query.pageSize, query.pageNum * query.pageSize));

const kpi = computed(() => ({
  total: all.value.length,
  doing: all.value.filter(s => s.status === 'DOING').length,
  done: all.value.filter(s => s.status === 'DONE').length,
  pending: all.value.filter(s => s.status === 'PENDING').length
}));

function statusTagType(s: SynergyStatus): 'warning' | 'success' | 'default' {
  if (s === 'DOING') return 'warning';
  if (s === 'DONE') return 'success';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await penOpsApi.synergy.page({ pageNum: 1, pageSize: 500 });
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
  query.keyword = '';
  query.pageNum = 1;
}

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', leadDept: '', coopDept: '', target: '', ownerName: '' }
});

function openCreate(): void {
  modal.form = { name: '', leadDept: '', coopDept: '', target: '', ownerName: '' };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写协同事项名称');
    return;
  }
  if (!modal.form.leadDept.trim()) {
    toastError('请填写牵头部门');
    return;
  }
  if (!modal.form.target.trim()) {
    toastError('请填写穿透对象');
    return;
  }
  if (!modal.form.ownerName.trim()) {
    toastError('请填写协同负责人');
    return;
  }
  modal.saving = true;
  try {
    await penOpsApi.synergy.create({
      name: modal.form.name.trim(),
      leadDept: modal.form.leadDept.trim(),
      coopDept: modal.form.coopDept.trim(),
      target: modal.form.target.trim(),
      ownerName: modal.form.ownerName.trim()
    });
    toastOk('协同任务已发起');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const drawer = reactive({ show: false, item: null as PenSynergy | null });
const drawerLoading = ref(false);

async function openDrawer(s: PenSynergy): Promise<void> {
  drawerLoading.value = true;
  try {
    drawer.item = await penOpsApi.synergy.detail(s.id);
    drawer.show = true;
  } catch (e) {
    toastError(e);
  } finally {
    drawerLoading.value = false;
  }
}

const { trailMap, log: logTrail } = useDepthTrail();

const SYN_FLOW: Record<SynergyStatus, SynergyStatus | null> = { PENDING: 'DOING', DOING: 'DONE', DONE: null };
const SYN_NEXT: Record<SynergyStatus, string> = { PENDING: '启动协同', DOING: '办结', DONE: '已办结' };

async function changeStatus(s: PenSynergy): Promise<void> {
  const next = SYN_FLOW[s.status];
  if (!next) {
    toastError('该协同任务已办结');
    return;
  }
  try {
    await penOpsApi.synergy.update(s.id, { status: next });
    logTrail(s.id, '状态流转', `${SYNERGY_STATUS_MAP[s.status]} → ${SYNERGY_STATUS_MAP[next]}`);
    toastOk(`已变更为「${SYNERGY_STATUS_MAP[next]}」`);
    await load();
    if (drawer.item?.id === s.id) await openDrawer({ id: s.id } as PenSynergy);
  } catch (e) {
    toastError(e);
  }
}

const editModal = reactive({
  show: false,
  saving: false,
  id: '',
  model: { name: '', leadDept: '', coopDept: '', target: '', ownerName: '', status: 'PENDING' as SynergyStatus }
});
const editFields = [
  { key: 'name', label: '协同事项', required: true },
  { key: 'leadDept', label: '牵头部门', required: true },
  { key: 'coopDept', label: '配合部门' },
  { key: 'target', label: '穿透对象', required: true },
  { key: 'ownerName', label: '负责人', required: true },
  { key: 'status', label: '状态', type: 'select' as const, options: STATUS_OPTIONS }
];

function openEdit(s: PenSynergy): void {
  editModal.id = s.id;
  editModal.model = {
    name: s.name,
    leadDept: s.leadDept,
    coopDept: s.coopDept,
    target: s.target,
    ownerName: s.ownerName,
    status: s.status
  };
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  editModal.saving = true;
  try {
    await penOpsApi.synergy.update(editModal.id, { ...editModal.model });
    logTrail(editModal.id, '编辑协同任务', `更新「${editModal.model.name}」`);
    toastOk('协同任务已更新（演示内存态）');
    editModal.show = false;
    await load();
    if (drawer.item?.id === editModal.id) await openDrawer({ id: editModal.id } as PenSynergy);
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

async function removeSynergy(s: PenSynergy): Promise<void> {
  try {
    await penOpsApi.synergy.remove(s.id);
    logTrail(s.id, '删除协同任务', `删除「${s.name}」`);
    toastOk('协同任务已删除（演示内存态）');
    if (drawer.item?.id === s.id) drawer.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const recModal = reactive({
  show: false,
  saving: false,
  id: '',
  index: -1,
  model: { type: '会议' as '会议' | '联合核查' | '督办', summary: '', operator: '' }
});
const recFields = [
  {
    key: 'type',
    label: '记录类型',
    type: 'select' as const,
    required: true,
    options: [
      { label: '会议', value: '会议' },
      { label: '联合核查', value: '联合核查' },
      { label: '督办', value: '督办' }
    ]
  },
  { key: 'operator', label: '记录人', required: true },
  { key: 'summary', label: '记录内容', type: 'textarea' as const, required: true }
];

function openRecCreate(s: PenSynergy): void {
  recModal.id = s.id;
  recModal.index = -1;
  recModal.model = { type: '会议', summary: '', operator: s.ownerName };
  recModal.show = true;
}

async function submitRec(): Promise<void> {
  recModal.saving = true;
  try {
    await penOpsApi.synergy.recordAdd(recModal.id, { ...recModal.model });
    logTrail(recModal.id, '新增协同记录', `【${recModal.model.type}】${recModal.model.summary}`);
    toastOk('协同记录已追加（演示内存态）');
    recModal.show = false;
    if (drawer.item?.id === recModal.id) await openDrawer({ id: recModal.id } as PenSynergy);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    recModal.saving = false;
  }
}

async function removeRec(s: PenSynergy, index: number): Promise<void> {
  try {
    await penOpsApi.synergy.recordRemove(s.id, index);
    logTrail(s.id, '删除协同记录', `移除第 ${index + 1} 条记录`);
    toastOk('协同记录已删除（演示内存态）');
    if (drawer.item?.id === s.id) await openDrawer({ id: s.id } as PenSynergy);
  } catch (e) {
    toastError(e);
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出当前筛选协同任务 CSV */
function exportRows(): void {
  const list = filtered.value;
  if (!list.length) {
    toastError('当前筛选结果为空，无可导出协同任务');
    return;
  }
  const lines = [
    ['编号', '协同事项', '牵头部门', '配合部门', '穿透对象', '状态', '负责人', '创建时间', '记录数']
      .map(csvCell)
      .join(','),
    ...list.map(s =>
      [
        s.code,
        s.name,
        s.leadDept,
        s.coopDept,
        s.target,
        SYNERGY_STATUS_MAP[s.status],
        s.ownerName,
        s.createdAt,
        s.records.length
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
  a.download = `穿透协同任务-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${list.length} 项协同任务`);
}

const synergyColumns = [
  {
    title: '协同事项',
    key: 'name',
    minWidth: 200,
    render: (s: PenSynergy) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDrawer(s) }, () => s.name),
        h('div', { class: 'sub-text' }, s.code)
      ])
  },
  { title: '牵头部门', key: 'leadDept', width: 120 },
  { title: '配合部门', key: 'coopDept', width: 160, ellipsis: { tooltip: true } },
  { title: '穿透对象', key: 'target', minWidth: 140 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (s: PenSynergy) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(s.status) }, () => SYNERGY_STATUS_MAP[s.status])
  },
  { title: '负责人', key: 'ownerName', width: 100 },
  {
    title: '操作',
    key: 'ops',
    width: 280,
    fixed: 'right' as const,
    render: (s: PenSynergy) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDrawer(s) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(s) }, () => '编辑'),
        h(
          NPopconfirm,
          { disabled: s.status === 'DONE', onPositiveClick: () => changeStatus(s) },
          {
            trigger: () =>
              h(
                NButton,
                { text: true, type: 'success', size: 'tiny', disabled: s.status === 'DONE' },
                () => SYN_NEXT[s.status]
              ),
            default: () => `确认将「${s.name}」流转至下一状态？`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeSynergy(s) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除协同任务「${s.name}」及其记录？`
          }
        )
      ])
  }
];

onMounted(load);
</script>

<template>
  <AuditPage title="穿透协同" desc="审计牵头与业务部门、风控部门联合开展穿透核查，会议 / 联合核查 / 督办记录全程留痕">
    <PageAiAdvice page-key="penetration/synergy" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          clearable
          class="f-status"
          placeholder="协同状态"
          :options="STATUS_OPTIONS"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          clearable
          class="f-keyword"
          placeholder="任务名称 / 编号 / 对象"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
        <NButton size="small" ghost type="primary" @click="exportRows">导出 CSV</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">发起协同</NButton>
    </template>

    <NSpin :show="loading">
      <div class="kpi">
        <div class="stat-card">
          <span class="stat-num">{{ kpi.total }}</span>
          <span class="stat-label">协同任务</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.doing }}</span>
          <span class="stat-label">协同中</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.done }}</span>
          <span class="stat-label">已办结</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.pending }}</span>
          <span class="stat-label">待启动</span>
        </div>
      </div>

      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <PanelCard title="协同任务列表">
        <template #extra>
          <span class="pc-note">共 {{ filtered.length }} 条</span>
          <NButton size="tiny" ghost type="primary" @click="exportRows">导出 CSV</NButton>
        </template>
        <NDataTable
          class="dt"
          :columns="synergyColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: PenSynergy) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无协同任务" size="small" />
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

      <NModal v-model:show="modal.show" preset="card" class="synergy-modal" title="发起穿透协同">
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              协同事项
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" maxlength="60" placeholder="如：分包专项联合核查" />
          </div>
          <div class="f-row">
            <label>
              牵头部门
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.leadDept" size="small" placeholder="如：审计部" />
          </div>
          <div class="f-row">
            <label>
              负责人
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.ownerName" size="small" placeholder="负责人姓名" />
          </div>
          <div class="f-row span2">
            <label>配合部门</label>
            <NInput v-model:value="modal.form.coopDept" size="small" placeholder="如：工程管理部、法务风控部" />
          </div>
          <div class="f-row span2">
            <label>
              穿透对象
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.target" size="small" placeholder="如：华东工程板块" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">发起</NButton>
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
                {{ SYNERGY_STATUS_MAP[drawer.item.status] }}
              </div>
              <div>
                <label>负责人</label>
                {{ drawer.item.ownerName }}
              </div>
              <div>
                <label>牵头部门</label>
                {{ drawer.item.leadDept }}
              </div>
              <div>
                <label>配合部门</label>
                {{ drawer.item.coopDept }}
              </div>
              <div>
                <label>创建时间</label>
                {{ drawer.item.createdAt }}
              </div>
            </div>
            <div class="d-block">
              <label>穿透对象</label>
              <p>{{ drawer.item.target }}</p>
            </div>
            <div class="d-block">
              <div class="block-head">
                <label>协同记录（子表维护）</label>
                <NButton size="tiny" type="primary" ghost @click="openRecCreate(drawer.item)">新增记录</NButton>
              </div>
              <div v-if="drawer.item.records.length" class="rec-list">
                <div v-for="(r, i) in drawer.item.records" :key="i" class="rec-row">
                  <div class="rec-head">
                    <NTag size="tiny" :bordered="false" type="info">{{ r.type }}</NTag>
                    <span class="rec-at">{{ r.at }}</span>
                    <span class="rec-op">{{ r.operator }}</span>
                    <NPopconfirm @positive-click="removeRec(drawer.item, i)">
                      <template #trigger>
                        <NButton text type="error" size="tiny">删除</NButton>
                      </template>
                      确认删除该条协同记录？
                    </NPopconfirm>
                  </div>
                  <p class="rec-note">{{ r.summary }}</p>
                </div>
              </div>
              <div v-else><NEmpty description="暂无协同记录，可点击右上角新增" size="small" /></div>
            </div>
            <div class="d-block">
              <label>维护留痕</label>
              <DepthTrailTimeline :items="trailMap.get(drawer.item.id) || []" />
            </div>
          </NSpin>
          <template #footer>
            <div class="drawer-footer">
              <NButton size="small" @click="drawer.show = false">关闭</NButton>
              <NButton size="small" type="primary" ghost @click="openRecCreate(drawer.item)">新增记录</NButton>
              <NButton
                size="small"
                type="success"
                ghost
                :disabled="drawer.item.status === 'DONE'"
                @click="changeStatus(drawer.item)"
              >
                {{ SYN_NEXT[drawer.item.status] }}
              </NButton>
              <NButton size="small" type="primary" @click="openEdit(drawer.item)">编辑</NButton>
              <NPopconfirm @positive-click="removeSynergy(drawer.item)">
                <template #trigger>
                  <NButton size="small" type="error" ghost>删除</NButton>
                </template>
                确认删除该协同任务？
              </NPopconfirm>
            </div>
          </template>
        </NDrawerContent>
      </NDrawer>

      <DepthFormDrawer
        v-model:show="editModal.show"
        title="编辑协同任务"
        :fields="editFields"
        :model="editModal.model"
        :saving="editModal.saving"
        @submit="submitEdit"
      />
      <DepthFormDrawer
        v-model:show="recModal.show"
        title="新增协同记录"
        :fields="recFields"
        :model="recModal.model"
        :saving="recModal.saving"
        @submit="submitRec"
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
.f-keyword {
  width: 220px;
}
.pc-note {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.synergy-modal {
  width: 560px;
  max-width: calc(100vw - 32px);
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
.rec-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.rec-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.rec-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.rec-at {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.rec-op {
  color: var(--pv-text-2);
}
.rec-note {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.block-head label {
  margin-bottom: 0;
}
.drawer-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>

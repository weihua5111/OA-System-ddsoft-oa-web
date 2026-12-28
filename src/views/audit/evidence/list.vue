<script setup lang="ts">
// 20261226：需求追溯 FE-W04-04（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-H07 审计证据库。
// 证据编号 / 名称 / 类型 / 所属项目 / 关联底稿 / 来源单位 / 收集人与日期 / 证明力 / 状态；
// 登记证据（弹窗模拟附件名）、编辑、退回、筛选分页、详情抽屉；点编号跳证据详情。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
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
import AiAdvice from '../components/AiAdvice.vue';
import { workpaperApi } from '../api/workpaper-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  EVIDENCE_LEVEL_MAP,
  EVIDENCE_STATUS_MAP,
  EVIDENCE_STATUS_OPTIONS,
  EVIDENCE_TYPE_MAP,
  EVIDENCE_TYPE_OPTIONS
} from '../demo/ext/workpaper-ext';
import { c04Advice } from '../demo/ext/depth-C04';
import type { Evidence, EvidenceLevel, EvidenceType, Workpaper } from '../demo/ext/workpaper-ext';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import { useGapAForm } from '../components/gap/gapA-kit';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditEvidenceList' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<Evidence[]>([]);
const total = ref(0);
const workpapers = ref<Workpaper[]>([]);

const query = reactive({
  type: null as string | null,
  projectId: null as string | null,
  status: null as string | null,
  level: null as string | null,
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

const projectOptions = computed(() => {
  const map = new Map<string, string>();
  workpapers.value.forEach(w => map.set(w.projectId, w.projectName));
  rows.value.forEach(e => map.set(e.projectId, e.projectName));
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

const levelOptions = [
  { label: '高', value: 'HIGH' },
  { label: '中', value: 'MEDIUM' },
  { label: '低', value: 'LOW' }
];

const stats = reactive({ total: 0, stored: 0, pending: 0, archived: 0 });

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, wpPage] = await Promise.all([
      workpaperApi.evidence.page({ ...query, projectId: query.projectId ?? undefined }),
      workpaperApi.workpaper.page({ pageNum: 1, pageSize: 500 })
    ]);
    rows.value = page.rows;
    total.value = page.total;
    workpapers.value = wpPage.rows;
    const all = await workpaperApi.evidence.page({ pageNum: 1, pageSize: 500 });
    stats.total = all.total;
    stats.stored = all.rows.filter(e => e.status === 'STORED').length;
    stats.pending = all.rows.filter(e => e.status === 'PENDING').length;
    stats.archived = all.rows.filter(e => e.status === 'ARCHIVED').length;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.type = null;
  query.projectId = null;
  query.status = null;
  query.level = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 登记证据 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    name: '',
    type: 'CONTRACT' as EvidenceType,
    projectId: 'PRJ-2026-01',
    workpaperId: '',
    sourceUnit: '',
    collector: '',
    level: 'MEDIUM' as EvidenceLevel,
    description: '',
    matter: ''
  }
});

function openRegister(): void {
  modal.form = {
    name: '',
    type: 'CONTRACT',
    projectId: projectOptions.value[0]?.value || '',
    workpaperId: '',
    sourceUnit: '',
    collector: '',
    level: 'MEDIUM',
    description: '',
    matter: ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写证据名称');
    return;
  }
  if (!modal.form.projectId) {
    toastError('请选择所属项目');
    return;
  }
  if (!modal.form.sourceUnit.trim()) {
    toastError('请填写来源单位');
    return;
  }
  if (!modal.form.collector.trim()) {
    toastError('请填写收集人');
    return;
  }
  modal.saving = true;
  try {
    await workpaperApi.evidence.create(modal.form);
    toastOk('证据已登记');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 详情 / 退回 ----------------

const detail = reactive({ show: false, item: null as Evidence | null });

async function openDetail(e: Evidence): Promise<void> {
  try {
    detail.item = await workpaperApi.evidence.get(e.id);
    detail.show = true;
  } catch (ex) {
    toastError(ex);
  }
}

const returnModal = reactive({ show: false, saving: false, id: '', opinion: '' });

function openReturn(e: Evidence): void {
  returnModal.id = e.id;
  returnModal.opinion = '';
  returnModal.show = true;
}

async function submitReturn(): Promise<void> {
  if (!returnModal.opinion.trim()) {
    toastError('请填写退回原因');
    return;
  }
  returnModal.saving = true;
  try {
    await workpaperApi.evidence.return(returnModal.id, returnModal.opinion.trim());
    toastOk('证据已退回，退回原因已留痕');
    returnModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    returnModal.saving = false;
  }
}

async function confirmStore(e: Evidence): Promise<void> {
  try {
    await workpaperApi.evidence.confirm(e.id);
    toastOk('已确认入库，入库状态已记录');
    await load();
  } catch (ex) {
    toastError(ex);
  }
}

// ---------------- 编辑证据说明（归档后锁定） ----------------

const editModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { description: '', matter: '', sourceMethod: '' }
});

function openEdit(e: Evidence): void {
  editModal.id = e.id;
  editModal.form = {
    description: e.description || '',
    matter: e.matter || '',
    sourceMethod: e.sourceMethod || ''
  };
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  if (!editModal.form.matter.trim()) {
    toastError('请填写证明事项');
    return;
  }
  editModal.saving = true;
  try {
    await workpaperApi.evidence.update(editModal.id, { ...editModal.form });
    toastOk('证据信息已更新');
    editModal.show = false;
    await load();
    if (detail.item?.id === editModal.id) {
      detail.item = await workpaperApi.evidence.get(editModal.id);
    }
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

// ---------------- 导出证据台账 CSV ----------------

const exporting = ref(false);

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function exportCsv(): Promise<void> {
  exporting.value = true;
  try {
    const page = await workpaperApi.evidence.page({
      ...query,
      projectId: query.projectId ?? undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的证据');
      return;
    }
    const header = [
      '证据编号',
      '证据名称',
      '类型',
      '所属项目',
      '关联底稿',
      '来源单位',
      '收集人',
      '收集日期',
      '证明力',
      '状态'
    ];
    const lines = [
      header.join(','),
      ...list.map(e =>
        [
          e.code,
          e.name,
          EVIDENCE_TYPE_MAP[e.type],
          e.projectName,
          e.workpaperId || '',
          e.sourceUnit,
          e.collector,
          e.collectDate,
          EVIDENCE_LEVEL_MAP[e.level],
          EVIDENCE_STATUS_MAP[e.status]
        ]
          .map(csvCell)
          .join(',')
      )
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `审计证据台账-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toastOk(`已导出 ${list.length} 份证据（CSV）`);
  } catch (e) {
    toastError(e);
  } finally {
    exporting.value = false;
  }
}

function statusTagType(s: Evidence['status']): 'default' | 'success' | 'warning' | 'info' | 'error' {
  if (s === 'STORED') return 'success';
  if (s === 'PENDING') return 'warning';
  if (s === 'ARCHIVED') return 'info';
  return 'error';
}

function levelTagType(l: EvidenceLevel): 'success' | 'warning' | 'default' {
  if (l === 'HIGH') return 'success';
  if (l === 'MEDIUM') return 'warning';
  return 'default';
}

const columns = [
  {
    title: '证据编号',
    key: 'code',
    width: 110,
    render: (e: Evidence) =>
      h('button', { class: 'link mono', onClick: () => router.push(`/audit/evidence/detail/${e.id}`) }, () => e.code)
  },
  {
    title: '证据名称',
    key: 'name',
    minWidth: 180,
    render: (e: Evidence) => h('div', { class: 'ellipsis', title: e.name }, e.name)
  },
  { title: '类型', key: 'type', width: 100, render: (e: Evidence) => EVIDENCE_TYPE_MAP[e.type] },
  {
    title: '所属项目',
    key: 'projectName',
    minWidth: 160,
    render: (e: Evidence) => h('div', { class: 'ellipsis', title: e.projectName }, e.projectName)
  },
  {
    title: '关联底稿',
    key: 'workpaperId',
    width: 110,
    render: (e: Evidence) => h('span', { class: 'mono' }, e.workpaperId || '-')
  },
  {
    title: '收集人 / 日期',
    key: 'collector',
    width: 120,
    render: (e: Evidence) => h('div', [e.collector, h('div', { class: 'sub' }, e.collectDate)])
  },
  {
    title: '证明力',
    key: 'level',
    width: 80,
    render: (e: Evidence) =>
      h(NTag, { size: 'small', bordered: false, type: levelTagType(e.level) }, () => EVIDENCE_LEVEL_MAP[e.level])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (e: Evidence) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(e.status) }, () => EVIDENCE_STATUS_MAP[e.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    render: (e: Evidence) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(e) }, () => '详情'),
        e.status !== 'ARCHIVED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(e) }, () => '编辑')
          : null,
        e.status === 'PENDING'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => confirmStore(e) },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '入库'),
                default: () => `确认证据「${e.name}」审核通过并入库？`
              }
            )
          : null,
        e.status !== 'ARCHIVED' && e.status !== 'RETURNED'
          ? h(NButton, { text: true, type: 'error', size: 'tiny', onClick: () => openReturn(e) }, () => '退回')
          : null
      ])
  }
];
// 20261227 L2-A：审计证据删除入口（演示内存态；既有登记/编辑/归还流程不变）
const {
  selectedId: gapASelectedId,
  rowOptions: gapAOptions,
  removeSelected: removeGapA
} = useGapAForm<Evidence>(rows, {
  label: '审计证据',
  idPrefix: 'EV-LIST',
  fields: [],
  optionLabel: row => `${row.code} ${row.name}`
});
</script>

<template>
  <AuditPage title="审计证据库" desc="审计证据台账：类型、来源、证明力、入库与归档状态">
    <AiAdvice :advice="c04Advice('evidence/list')" page-key="evidence/list" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="证据类型"
          clearable
          :options="EVIDENCE_TYPE_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.projectId"
          size="small"
          placeholder="所属项目"
          clearable
          :options="projectOptions"
          style="width: 240px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="EVIDENCE_STATUS_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="证明力"
          clearable
          :options="levelOptions"
          style="width: 100px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 名称 / 来源单位"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :loading="exporting" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openRegister">登记证据</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">证据总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.stored }}</span>
        <span class="stat-label">已入库</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.pending }}</span>
        <span class="stat-label">待整理</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.archived }}</span>
        <span class="stat-label">已归档</span>
      </div>
    </div>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <PanelCard title="证据清单" :extra="`共 ${total} 份证据`">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1180"
          :row-key="(e: Evidence) => e.id"
        >
          <template #empty>
            <NEmpty description="暂无审计证据" size="small" />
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
    </PanelCard>

    <!-- 登记证据 -->
    <NDrawer v-model:show="modal.show" :width="620" placement="right">
      <NDrawerContent title="登记证据" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              证据名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" />
          </div>
          <div class="f-row">
            <label>证据类型</label>
            <NSelect v-model:value="modal.form.type" size="small" :options="EVIDENCE_TYPE_OPTIONS" />
          </div>
          <div class="f-row">
            <label>
              所属项目
              <i>*</i>
            </label>
            <NSelect
              v-model:value="modal.form.projectId"
              size="small"
              :options="projectOptions"
              placeholder="请选择项目"
            />
          </div>
          <div class="f-row">
            <label>关联底稿</label>
            <NSelect
              v-model:value="modal.form.workpaperId"
              size="small"
              clearable
              :options="workpapers.map(w => ({ label: `${w.code} · ${w.name}`, value: w.id }))"
            />
          </div>
          <div class="f-row">
            <label>证明力</label>
            <NSelect v-model:value="modal.form.level" size="small" :options="levelOptions" />
          </div>
          <div class="f-row">
            <label>
              来源单位
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.sourceUnit" size="small" placeholder="如：财务部" />
          </div>
          <div class="f-row">
            <label>
              收集人
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.collector" size="small" />
          </div>
          <div class="f-row span2">
            <label>证明事项</label>
            <NInput v-model:value="modal.form.matter" type="textarea" :rows="2" />
          </div>
          <div class="f-row span2">
            <label>证据描述</label>
            <NInput v-model:value="modal.form.description" type="textarea" :rows="3" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存登记</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ EVIDENCE_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
            <span>{{ EVIDENCE_TYPE_MAP[detail.item.type] }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>所属项目</label>
            {{ detail.item.projectName }}
          </div>
          <div>
            <label>关联底稿</label>
            {{ detail.item.workpaperId || '-' }}
          </div>
          <div>
            <label>来源单位</label>
            {{ detail.item.sourceUnit }}
          </div>
          <div>
            <label>收集人</label>
            {{ detail.item.collector }}
          </div>
          <div>
            <label>收集日期</label>
            {{ detail.item.collectDate }}
          </div>
          <div>
            <label>证明力</label>
            {{ EVIDENCE_LEVEL_MAP[detail.item.level] }}
          </div>
        </div>
        <div class="d-block">
          <label>证明事项</label>
          <p>{{ detail.item.matter || '-' }}</p>
        </div>
        <div class="d-block">
          <label>证据描述</label>
          <p>{{ detail.item.description || '-' }}</p>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton v-if="detail.item.status !== 'ARCHIVED'" size="small" @click="openEdit(detail.item)">
              编辑说明
            </NButton>
            <NButton size="small" type="primary" @click="router.push(`/audit/evidence/detail/${detail.item.id}`)">
              查看完整详情
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 退回原因 -->
    <NDrawer v-model:show="returnModal.show" :width="520" placement="right">
      <NDrawerContent title="退回证据" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              退回原因
              <i>*</i>
            </label>
            <NInput
              v-model:value="returnModal.opinion"
              type="textarea"
              :rows="4"
              placeholder="材料缺失、相关性不足或需补充原件等"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="returnModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="returnModal.saving" @click="submitReturn">确认退回</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 编辑证据说明 -->
    <NModal v-model:show="editModal.show" preset="card" title="编辑证据说明" style="width: 560px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            证明事项
            <i>*</i>
          </label>
          <NInput
            v-model:value="editModal.form.matter"
            type="textarea"
            :rows="2"
            placeholder="该证据用于证明的审计事项"
          />
        </div>
        <div class="f-row span2">
          <label>证据描述</label>
          <NInput
            v-model:value="editModal.form.description"
            type="textarea"
            :rows="3"
            placeholder="证据内容、获取方式与关键信息"
          />
        </div>
        <div class="f-row span2">
          <label>收集方式</label>
          <NInput
            v-model:value="editModal.form.sourceMethod"
            size="small"
            placeholder="如：现场收集 / 部门提供 / 系统导出"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="editModal.saving" @click="submitEdit">保存</NButton>
        </div>
      </template>
    </NModal>
    <!-- 20261227 L2-A：证据删除（演示内存态，刷新复位） -->
    <GapAToolbar
      v-model:selected-id="gapASelectedId"
      label="审计证据"
      :options="gapAOptions"
      :show-create="false"
      :show-edit="false"
      delete-text="删除证据"
      confirm-text="确认删除选中的审计证据？删除后仅在当前页面内存移除，刷新页面后复位，不影响既有证据登记、编辑与归还记录。"
      @delete="removeGapA"
    />
  </AuditPage>
</template>

<style scoped>
.stats {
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
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.sub,
.dt :deep(.sub) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.ellipsis,
.dt :deep(.ellipsis) {
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.link,
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover,
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops,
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
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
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
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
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

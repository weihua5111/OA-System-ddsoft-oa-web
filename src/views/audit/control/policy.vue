<script setup lang="ts">
// 20261225-chenweihua：制度库（FE-W01-05）。有效/临期/过期统计 + 制度列表 + 到期提醒清单 + 条款详情 + 关联流程跳转；新增/编辑/废止/生效/删除。
// 数据流：GET /audit/v1/policy/**；演示态走本地内存库。临期 30 天内橙色标红，已过期红色。
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { DataTableColumns } from 'naive-ui';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C03';
import { processSodApi } from '../api/process-sod-api';
import { errText, toastError, toastOk } from '../feedback';
import type { OrgProcess, PolicyCmd, PolicyDetail, PolicyDoc, ProcessBrief } from '../types/process-sod';
import { c03Csv } from '../demo/ext/depth-C03';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const router = useRouter();

const CATEGORY_OPTIONS = [
  { value: 'PURCHASE', label: '采购' },
  { value: 'SALES', label: '销售' },
  { value: 'TREASURY', label: '资金' },
  { value: 'ASSET', label: '资产' },
  { value: 'HR', label: '人力' },
  { value: 'FINANCE', label: '财务' },
  { value: 'IT', label: '信息系统' },
  { value: 'COMPLIANCE', label: '合同合规' },
  { value: 'OTHER', label: '其他' }
];
const CATEGORY_MAP: Record<string, string> = Object.fromEntries(CATEGORY_OPTIONS.map(o => [o.value, o.label]));
const STATUS_OPTIONS = [
  { value: 'DRAFT', label: '待生效' },
  { value: 'EFFECTIVE', label: '现行' },
  { value: 'ABOLISHED', label: '已废止' },
  { value: 'EXPIRED', label: '已过期' }
];
const STATUS_MAP: Record<string, string> = Object.fromEntries(STATUS_OPTIONS.map(o => [o.value, o.label]));

const loading = ref(false);
const err = ref('');
const rows = ref<PolicyDoc[]>([]);
const total = ref(0);
const expiring = ref<PolicyDoc[]>([]);
const procOptions = ref<OrgProcess[]>([]);
const procCount = ref<Record<string, number>>({});
const activeTab = ref('all');

const query = reactive({
  keyword: '',
  category: null as string | null,
  status: null as string | null,
  pageNum: 1,
  pageSize: 20
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, exp] = await Promise.all([
      processSodApi.policy.page({
        keyword: query.keyword.trim() || undefined,
        category: query.category || undefined,
        status: query.status || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      processSodApi.policy.expiring(30)
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    expiring.value = exp || [];
    await fillProcessCount();
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

/** 按当前筛选导出制度台账全量 CSV */
async function exportPolicies(): Promise<void> {
  try {
    const page = await processSodApi.policy.page({
      keyword: query.keyword.trim() || undefined,
      category: query.category || undefined,
      status: query.status || undefined,
      pageNum: 1,
      pageSize: 1000
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的制度');
      return;
    }
    c03Csv(
      '内控制度台账',
      ['制度编码', '制度名称', '类别', '版本', '状态', '生效日期', '废止日期', '到期日期', '责任人', '备注'],
      list.map(p => [
        p.code,
        p.name,
        CATEGORY_MAP[p.category] || p.category,
        p.versionLabel || `V${p.versionNo}`,
        STATUS_MAP[p.status] || p.status,
        p.effectiveDate || '',
        p.abolishDate || '',
        p.expireDate || '',
        p.ownerName || '',
        p.remark || ''
      ])
    );
    toastOk(`已导出 ${list.length} 项制度（当前筛选全量）`);
  } catch (e) {
    toastError(e);
  }
}

async function fillProcessCount(): Promise<void> {
  const map: Record<string, number> = {};
  await Promise.all(
    rows.value.map(async p => {
      try {
        const links: ProcessBrief[] = await processSodApi.policy.processList(p.id);
        map[p.id] = links.length;
      } catch {
        map[p.id] = 0;
      }
    })
  );
  procCount.value = map;
}

async function loadOptions(): Promise<void> {
  try {
    procOptions.value = await processSodApi.process.options();
  } catch {
    procOptions.value = [];
  }
}

onMounted(async () => {
  await Promise.all([loadOptions(), load()]);
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.category = null;
  query.status = null;
  query.pageNum = 1;
  load();
}

const stats = computed(() => {
  const effective = rows.value.filter(p => p.status === 'EFFECTIVE').length;
  const expired = rows.value.filter(p => p.status === 'EXPIRED').length;
  return { effective, expiring: expiring.value.length, expired };
});

/** 临期/过期标识：已过期 red；30 天内到期 warning；否则 default */
function expireFlag(p: PolicyDoc): 'expired' | 'soon' | 'none' {
  if (p.status === 'EXPIRED') return 'expired';
  if (!p.expireDate) return 'none';
  const days = dayjs(p.expireDate).diff(dayjs().startOf('day'), 'day');
  if (days < 0) return 'expired';
  if (days <= 30) return 'soon';
  return 'none';
}

function flagTagType(p: PolicyDoc): 'error' | 'warning' | 'default' {
  const f = expireFlag(p);
  if (f === 'expired') return 'error';
  if (f === 'soon') return 'warning';
  return 'default';
}

function policyTagType(s: string): 'success' | 'error' | 'default' {
  if (s === 'EFFECTIVE') return 'success';
  if (s === 'EXPIRED') return 'error';
  return 'default';
}

function expireText(p: PolicyDoc): string {
  const f = expireFlag(p);
  if (f === 'none') return '正常';
  if (!p.expireDate) return '已过期';
  const days = dayjs(p.expireDate).diff(dayjs().startOf('day'), 'day');
  return days < 0 ? '已过期' : `${days} 天后到期`;
}

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    code: '',
    name: '',
    category: 'OTHER',
    versionNo: 1,
    versionLabel: 'V1.0',
    status: 'DRAFT',
    effectiveDate: null as string | null,
    expireDate: null as string | null,
    abolishDate: null as string | null,
    clauses: '',
    ownerName: '',
    processIds: [] as string[]
  }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = {
    code: '',
    name: '',
    category: 'OTHER',
    versionNo: 1,
    versionLabel: 'V1.0',
    status: 'DRAFT',
    effectiveDate: null,
    expireDate: null,
    abolishDate: null,
    clauses: '',
    ownerName: '',
    processIds: []
  };
  modal.show = true;
}

async function openEdit(p: PolicyDoc): Promise<void> {
  modal.mode = 'edit';
  modal.id = p.id;
  let processes: ProcessBrief[] = [];
  try {
    const d = await processSodApi.policy.detail(p.id);
    processes = d.processes;
  } catch {
    processes = [];
  }
  modal.form = {
    code: p.code,
    name: p.name,
    category: p.category,
    versionNo: p.versionNo,
    versionLabel: p.versionLabel || '',
    status: p.status,
    effectiveDate: p.effectiveDate || null,
    expireDate: p.expireDate || null,
    abolishDate: p.abolishDate || null,
    clauses: p.clauses || '',
    ownerName: p.ownerName || '',
    processIds: processes.map(x => x.id)
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写制度名称');
    return;
  }
  const versionNo = Number(f.versionNo);
  if (!Number.isInteger(versionNo) || versionNo <= 0) {
    toastError('版本号必须为大于 0 的整数');
    return;
  }
  if (f.effectiveDate && f.expireDate && f.expireDate < f.effectiveDate) {
    toastError('到期日不能早于生效日');
    return;
  }
  if (f.effectiveDate && f.abolishDate && f.abolishDate < f.effectiveDate) {
    toastError('废止日不能早于生效日');
    return;
  }
  const cmd: PolicyCmd = {
    code: f.code.trim(),
    name: f.name.trim(),
    category: f.category,
    versionNo: Number(f.versionNo) || 1,
    versionLabel: f.versionLabel,
    status: f.status,
    effectiveDate: f.effectiveDate,
    abolishDate: f.abolishDate,
    expireDate: f.expireDate,
    clauses: f.clauses,
    ownerName: f.ownerName.trim() || null,
    processIds: f.processIds
  };
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await processSodApi.policy.create(cmd);
      toastOk('制度已创建');
    } else {
      await processSodApi.policy.update(modal.id, cmd);
      toastOk('制度已保存');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function changeStatus(p: PolicyDoc, status: string): Promise<void> {
  try {
    await processSodApi.policy.changeStatus(p.id, status);
    toastOk(`已调整为「${STATUS_MAP[status]}」`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// r3：台账批量勾选状态（须在 remove 前声明；只删选中，被流程引用等守卫拒绝时逐条回报）
const checkedKeys = ref<string[]>([]);
const batchDeleting = ref(false);

async function remove(p: PolicyDoc): Promise<void> {
  try {
    await processSodApi.policy.remove(p.id);
    checkedKeys.value = checkedKeys.value.filter(k => k !== p.id);
    toastOk('已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function onCheck(keys: Array<string | number>): void {
  checkedKeys.value = keys.map(String);
}
async function batchRemove(): Promise<void> {
  const ids = [...checkedKeys.value];
  if (!ids.length || batchDeleting.value) return;
  batchDeleting.value = true;
  try {
    const results = await Promise.allSettled(ids.map(id => processSodApi.policy.remove(id)));
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) {
      toastError(`批量删除完成：${ids.length - failed} 条成功，${failed} 条被守卫拒绝（可能被流程或手册引用）`);
    } else {
      toastOk(`已删除选中的 ${ids.length} 项制度`);
    }
    checkedKeys.value = [];
    await load();
  } finally {
    batchDeleting.value = false;
  }
}

// ---------------- 详情 ----------------

const detailModal = reactive({ show: false, item: null as PolicyDoc | null, detail: null as PolicyDetail | null });

async function openDetail(p: PolicyDoc): Promise<void> {
  try {
    const d = await processSodApi.policy.detail(p.id);
    detailModal.item = p;
    detailModal.detail = d;
    detailModal.show = true;
  } catch (e) {
    toastError(e);
  }
}

function goProcess(): void {
  router.push('/audit/control/process');
}

const filteredRows = computed(() => {
  if (activeTab.value !== 'expiring') return rows.value;
  const ids = new Set(expiring.value.map(p => p.id));
  return rows.value.filter(p => ids.has(p.id) || p.status === 'EXPIRED');
});

const mainColumns: DataTableColumns<PolicyDoc> = [
  { type: 'selection', width: 40, fixed: 'left' },
  { title: '文号', key: 'code', width: 110, render: (p: PolicyDoc) => h('span', { class: 'mono' }, p.code) },
  {
    title: '制度名称',
    key: 'name',
    minWidth: 160,
    render: (p: PolicyDoc) => h('button', { class: 'link', onClick: () => openDetail(p) }, () => p.name)
  },
  { title: '类别', key: 'category', width: 90, render: (p: PolicyDoc) => CATEGORY_MAP[p.category] || p.category },
  { title: '版本', key: 'version', width: 80, render: (p: PolicyDoc) => p.versionLabel || `v${p.versionNo}` },
  { title: '生效日', key: 'effectiveDate', width: 100, render: (p: PolicyDoc) => p.effectiveDate || '-' },
  { title: '废止日', key: 'abolishDate', width: 100, render: (p: PolicyDoc) => p.abolishDate || '-' },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (p: PolicyDoc) =>
      h(NTag, { size: 'tiny', bordered: false, type: policyTagType(p.status) }, () => STATUS_MAP[p.status] || p.status)
  },
  {
    title: '到期提醒',
    key: 'expire',
    width: 100,
    render: (p: PolicyDoc) => h(NTag, { size: 'tiny', bordered: false, type: flagTagType(p) }, () => expireText(p))
  },
  { title: '关联流程', key: 'procCount', width: 90, render: (p: PolicyDoc) => procCount.value[p.id] ?? 0 },
  {
    title: '操作',
    key: 'ops',
    width: 190,
    render: (p: PolicyDoc) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(p) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(p) }, () => '编辑'),
        p.status === 'EFFECTIVE'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => changeStatus(p, 'ABOLISHED') },
              {
                trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '废止'),
                default: () => `确认废止制度「${p.name}」？废止后将不再作为现行控制依据，历史版本保留。`
              }
            )
          : null,
        p.status !== 'EFFECTIVE'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => changeStatus(p, 'EFFECTIVE') },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '生效'),
                default: () => `确认将制度「${p.name}」置为生效？生效后纳入控制与到期提醒范围。`
              }
            )
          : null,
        h(
          NPopconfirm,
          { onPositiveClick: () => remove(p) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除制度「${p.name}」？`
          }
        )
      ])
  }
];

const expiringColumns = [
  { title: '文号', key: 'code', width: 110, render: (p: PolicyDoc) => h('span', { class: 'mono' }, p.code) },
  {
    title: '制度名称',
    key: 'name',
    minWidth: 160,
    render: (p: PolicyDoc) => h('button', { class: 'link', onClick: () => openDetail(p) }, () => p.name)
  },
  { title: '责任人', key: 'ownerName', width: 110, render: (p: PolicyDoc) => p.ownerName || '-' },
  { title: '到期日', key: 'expireDate', width: 110, render: (p: PolicyDoc) => p.expireDate || '-' },
  {
    title: '提醒',
    key: 'expire',
    width: 110,
    render: (p: PolicyDoc) => h(NTag, { size: 'tiny', bordered: false, type: flagTagType(p) }, () => expireText(p))
  },
  {
    title: '备注',
    key: 'remark',
    minWidth: 160,
    render: (p: PolicyDoc) => h('span', { class: 'ellipsis' }, p.remark || '-')
  }
];
</script>

<template>
  <AuditPage title="制度库" desc="制度主数据：条款、版本、生效/废止、到期提醒与关联流程；临期 30 天内自动标红提醒">
    <PageAiAdvice page-key="control/policy" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="文号 / 名称 / 责任人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.category"
          size="small"
          placeholder="制度类别"
          clearable
          :options="CATEGORY_OPTIONS"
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
      <NButton size="small" @click="exportPolicies">导出</NButton>
      <NPopconfirm @positive-click="batchRemove">
        <template #trigger>
          <NButton size="small" type="error" :disabled="!checkedKeys.length" :loading="batchDeleting">
            批量删除
            <template v-if="checkedKeys.length">（{{ checkedKeys.length }}）</template>
          </NButton>
        </template>
        确认删除选中的 {{ checkedKeys.length }} 项制度？被流程或手册引用的制度将被守卫拒绝。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新增制度</NButton>
    </template>

    <div class="stats">
      <div class="stat">
        <div class="stat-label">现行有效</div>
        <div class="stat-value">{{ stats.effective }}</div>
      </div>
      <div class="stat warn">
        <div class="stat-label">30 天内到期</div>
        <div class="stat-value">{{ stats.expiring }}</div>
      </div>
      <div class="stat danger">
        <div class="stat-label">已过期</div>
        <div class="stat-value">{{ stats.expired }}</div>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NTabs v-model:value="activeTab" type="line" size="small">
      <NTabPane name="all" tab="全部制度">
        <div class="card">
          <NSpin :show="loading">
            <NDataTable
              class="dt"
              :columns="mainColumns"
              :data="filteredRows"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(p: PolicyDoc) => p.id"
              :checked-row-keys="checkedKeys"
              @update:checked-row-keys="onCheck"
            >
              <template #empty>
                <NEmpty description="暂无制度数据" size="small" />
              </template>
            </NDataTable>
          </NSpin>
        </div>
      </NTabPane>

      <NTabPane name="expiring" tab="到期提醒清单">
        <div class="card">
          <NSpin :show="loading">
            <NDataTable
              class="dt"
              :columns="expiringColumns"
              :data="filteredRows"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(p: PolicyDoc) => p.id"
            >
              <template #empty>
                <NEmpty description="暂无临期或已过期制度" size="small" />
              </template>
            </NDataTable>
          </NSpin>
        </div>
      </NTabPane>
    </NTabs>

    <!-- 详情 -->
    <NModal
      v-model:show="detailModal.show"
      preset="card"
      :title="detailModal.item ? `${detailModal.item.code} · ${detailModal.item.name}` : '制度详情'"
      style="width: 720px"
    >
      <template v-if="detailModal.item && detailModal.detail">
        <div class="d-meta">
          <NTag size="small" :bordered="false">
            {{ CATEGORY_MAP[detailModal.item.category] || detailModal.item.category }}
          </NTag>
          <NTag size="small" :bordered="false">
            {{ detailModal.item.versionLabel || `v${detailModal.item.versionNo}` }}
          </NTag>
          <NTag size="small" :bordered="false" :type="policyTagType(detailModal.item.status)">
            {{ STATUS_MAP[detailModal.item.status] || detailModal.item.status }}
          </NTag>
        </div>
        <div class="d-grid">
          <div>
            <label>生效日</label>
            {{ detailModal.item.effectiveDate || '-' }}
          </div>
          <div>
            <label>到期日</label>
            {{ detailModal.item.expireDate || '-' }}
          </div>
          <div>
            <label>废止日</label>
            {{ detailModal.item.abolishDate || '-' }}
          </div>
          <div>
            <label>责任人</label>
            {{ detailModal.item.ownerName || '-' }}
          </div>
        </div>
        <div class="d-block">
          <label>条款内容</label>
          <p>{{ detailModal.item.clauses || '-' }}</p>
        </div>
        <div class="d-block">
          <label>关联流程（{{ detailModal.detail.processes.length }}）</label>
          <div class="proc-links">
            <button v-for="pl in detailModal.detail.processes" :key="pl.id" class="link" @click="goProcess">
              {{ pl.code }} {{ pl.name }}
            </button>
            <NEmpty v-if="!detailModal.detail.processes.length" description="未关联流程" size="small" />
          </div>
        </div>
        <div class="d-block">
          <label>备注</label>
          <p>{{ detailModal.item.remark || '-' }}</p>
        </div>
      </template>
    </NModal>

    <!-- 新增 / 编辑 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.mode === 'create' ? '新增制度' : '编辑制度'"
      style="width: 760px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>制度文号</label>
          <NInput v-model:value="modal.form.code" size="small" placeholder="留空自动生成" />
        </div>
        <div class="f-row">
          <label>
            制度名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>类别</label>
          <NSelect v-model:value="modal.form.category" size="small" :options="CATEGORY_OPTIONS" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="modal.form.ownerName" size="small" placeholder="部门-姓名" />
        </div>
        <div class="f-row">
          <label>版本号</label>
          <NInput v-model:value="modal.form.versionNo as unknown as string" size="small" />
        </div>
        <div class="f-row">
          <label>版本标识</label>
          <NInput v-model:value="modal.form.versionLabel" size="small" placeholder="V1.0" />
        </div>
        <div class="f-row">
          <label>状态</label>
          <NSelect v-model:value="modal.form.status" size="small" :options="STATUS_OPTIONS" />
        </div>
        <div class="f-row">
          <label>关联流程</label>
          <NSelect
            v-model:value="modal.form.processIds"
            size="small"
            multiple
            :options="procOptions.map(p => ({ label: `${p.code} ${p.name}`, value: p.id }))"
          />
        </div>
        <div class="f-row">
          <label>生效日</label>
          <NDatePicker
            v-model:formatted-value="modal.form.effectiveDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            clearable
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>到期日</label>
          <NDatePicker
            v-model:formatted-value="modal.form.expireDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            clearable
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>废止日</label>
          <NDatePicker
            v-model:formatted-value="modal.form.abolishDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            clearable
            style="width: 100%"
          />
        </div>
        <div class="f-row span2">
          <label>条款内容</label>
          <NInput v-model:value="modal.form.clauses" type="textarea" size="small" :rows="4" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
}
.stat {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 140px;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.stat-value {
  font-size: 24px;
  font-weight: 600;
  margin-top: 4px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat.warn .stat-value {
  color: var(--pv-warning);
}
.stat.danger .stat-value {
  color: var(--pv-error);
}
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
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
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
.ellipsis,
.dt :deep(.ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 260px;
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.link,
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  cursor: pointer;
  text-align: left;
}
.link:hover,
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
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
}
.proc-links {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.muted {
  color: var(--pv-muted);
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
</style>

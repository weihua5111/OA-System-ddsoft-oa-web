<script setup lang="ts">
// 20261225-chenweihua：FE-W38-01 不相容岗位清单库。
// 年度版本 + 状态标签 + 发布 / 导出；左侧 13 个一级业务分组（条数徽标）；条目表（筛选 + 分页）；查看 / 编辑抽屉 + 变更申请。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import GapAFormModal from '../components/gap/GapAFormModal.vue';
import { gapAId, useGapAForm } from '../components/gap/gapA-kit';
import '../demo/ext/depth-advice-C03';
import { sodxApi } from '../api/sodx-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { catalogPublish, catalogVersion } from '../demo/ext/sodx-core';
import type { CatalogEntry, CatalogStatus, RiskLevel, SodGroup } from '../demo/ext/sodx-core';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'SodCatalog' });

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvCell(v: unknown): string {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const loading = ref(false);
const err = ref('');
const rows = ref<CatalogEntry[]>([]);
const total = ref(0);
const groups = ref<Array<SodGroup & { count: number }>>([]);
// 版本条与演示内存库共用同一数据源（api 层不含版本/发布接口，演示态页面直连 demo 写函数）
const version = reactive(catalogVersion());

const query = reactive({
  groupId: null as string | null,
  keyword: '',
  status: null as CatalogStatus | null,
  riskLevel: null as RiskLevel | null,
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

const STATUS_MAP: Record<CatalogStatus, string> = { DRAFT: '草稿', PUBLISHED: '已发布', ARCHIVED: '已归档' };
const RISK_MAP: Record<RiskLevel, string> = { HIGH: '高', MEDIUM: '中', LOW: '低' };
const STATUS_OPTIONS = [
  { label: '草稿', value: 'DRAFT' },
  { label: '已发布', value: 'PUBLISHED' },
  { label: '已归档', value: 'ARCHIVED' }
];
const RISK_OPTIONS = [
  { label: '高', value: 'HIGH' },
  { label: '中', value: 'MEDIUM' },
  { label: '低', value: 'LOW' }
];

const STATUS_TAG_TYPE: Record<CatalogStatus, 'default' | 'success' | 'warning'> = {
  DRAFT: 'warning',
  PUBLISHED: 'success',
  ARCHIVED: 'default'
};
const RISK_TAG_TYPE: Record<RiskLevel, 'error' | 'warning' | 'success'> = {
  HIGH: 'error',
  MEDIUM: 'warning',
  LOW: 'success'
};
function statusTagType(s: CatalogStatus): 'default' | 'success' | 'warning' {
  return STATUS_TAG_TYPE[s];
}
function riskTagType(r: RiskLevel): 'error' | 'warning' | 'success' {
  return RISK_TAG_TYPE[r];
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, groupList] = await Promise.all([sodxApi.catalog.page({ ...query }), sodxApi.catalog.groups()]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    groups.value = groupList;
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
  query.groupId = null;
  query.keyword = '';
  query.status = null;
  query.riskLevel = null;
  query.pageNum = 1;
  load();
}

function selectGroup(g: SodGroup): void {
  query.groupId = query.groupId === g.id ? null : g.id;
  search();
}

// ---------------- 详情 / 编辑抽屉 ----------------

const detail = reactive({
  show: false,
  mode: 'view' as 'view' | 'edit',
  item: null as CatalogEntry | null,
  saving: false,
  form: {
    bizItem: '',
    requirement: '',
    duty1: '',
    duty2: '',
    duty3: '',
    duty4: '',
    clauseRef: '',
    riskLevel: 'MEDIUM' as RiskLevel,
    remark: ''
  }
});

function openView(row: CatalogEntry): void {
  detail.mode = 'view';
  detail.item = row;
  detail.show = true;
}

function openEdit(row: CatalogEntry): void {
  detail.mode = 'edit';
  detail.item = row;
  detail.form = {
    bizItem: row.bizItem,
    requirement: row.requirement,
    duty1: row.duties[0] || '',
    duty2: row.duties[1] || '',
    duty3: row.duties[2] || '',
    duty4: row.duties[3] || '',
    clauseRef: row.clauseRef,
    riskLevel: row.riskLevel,
    remark: row.remark
  };
  detail.show = true;
}

async function submitEdit(): Promise<void> {
  if (!detail.item) return;
  if (!detail.form.bizItem.trim()) {
    toastError('请填写业务事项');
    return;
  }
  if (!detail.form.requirement.trim()) {
    toastError('请填写不相容职务要求');
    return;
  }
  const duties = [detail.form.duty1, detail.form.duty2, detail.form.duty3, detail.form.duty4]
    .map(d => d.trim())
    .filter(Boolean);
  if (duties.length < 2) {
    toastError('不相容职务至少填写两个职务（成对分离）');
    return;
  }
  detail.saving = true;
  try {
    await sodxApi.catalog.update(detail.item.id, {
      bizItem: detail.form.bizItem.trim(),
      requirement: detail.form.requirement.trim(),
      duties,
      clauseRef: detail.form.clauseRef.trim(),
      riskLevel: detail.form.riskLevel,
      remark: detail.form.remark.trim()
    });
    toastOk('条目已保存');
    detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    detail.saving = false;
  }
}

// ---------------- 变更申请 ----------------

const changeModal = reactive({ show: false, id: '', reason: '', saving: false });

function openChange(row: CatalogEntry): void {
  changeModal.id = row.id;
  changeModal.reason = '';
  changeModal.show = true;
}

async function submitChange(): Promise<void> {
  if (!changeModal.reason.trim()) {
    toastError('请填写变更原因');
    return;
  }
  changeModal.saving = true;
  try {
    await sodxApi.catalog.applyChange(changeModal.id, changeModal.reason);
    toastOk('变更申请已提交，条目回到草稿状态');
    changeModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    changeModal.saving = false;
  }
}

/** 发布清单版本：演示态写入内存库（草稿条目生效、版本时间刷新），并重新加载列表 */
async function publish(): Promise<void> {
  try {
    const v = catalogPublish();
    Object.assign(version, v);
    toastOk(`清单 ${v.versionNo} 已发布，条目快照已生成（${v.updatedAt}）`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

/** 导出当前筛选条件下的全量清单 CSV（不受分页限制） */
async function exportList(): Promise<void> {
  try {
    const page = await sodxApi.catalog.page({ ...query, pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下暂无数据可导出');
      return;
    }
    const groupName = (id: string): string => groups.value.find(g => g.id === id)?.name || '';
    const header = [
      '序号',
      '业务事项',
      '业务分组',
      '不相容职务要求',
      '不相容职务',
      '条文索引',
      '风险等级',
      '状态',
      '负责人',
      '最近更新',
      '备注'
    ];
    const lines = list.map(r =>
      [
        r.serial,
        r.bizItem,
        groupName(r.groupId),
        r.requirement,
        r.duties.join('；'),
        r.clauseRef,
        RISK_MAP[r.riskLevel],
        STATUS_MAP[r.status],
        r.owner,
        r.updatedAt,
        r.remark
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `不相容岗位清单-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${list.length} 条清单（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '序号', key: 'serial', width: 100, render: (r: CatalogEntry) => h('span', { class: 'mono' }, r.serial) },
  {
    title: '业务事项',
    key: 'bizItem',
    minWidth: 200,
    render: (r: CatalogEntry) =>
      h('div', [
        h('button', { class: 'link', type: 'button', onClick: () => openView(r) }, () => r.bizItem),
        h('div', { class: 'sub-text' }, groups.value.find(g => g.id === r.groupId)?.name || '')
      ])
  },
  {
    title: '不相容职务要求',
    key: 'requirement',
    minWidth: 200,
    render: (r: CatalogEntry) => h('span', { class: 'ellipsis' }, r.requirement)
  },
  {
    title: '不相容职务',
    key: 'duties',
    minWidth: 160,
    render: (r: CatalogEntry) =>
      h(
        'div',
        { class: 'duty-tags' },
        r.duties.map(d => h(NTag, { size: 'tiny', bordered: false, type: 'info' }, () => d))
      )
  },
  {
    title: '条文索引',
    key: 'clauseRef',
    width: 180,
    render: (r: CatalogEntry) => h('span', { class: ['ellipsis', 'clause'] }, r.clauseRef)
  },
  {
    title: '风险等级',
    key: 'riskLevel',
    width: 90,
    render: (r: CatalogEntry) =>
      h(NTag, { size: 'tiny', bordered: false, type: riskTagType(r.riskLevel) }, () => `${RISK_MAP[r.riskLevel]}风险`)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: CatalogEntry) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (r: CatalogEntry) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openView(r) }, () => '查看'),
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            disabled: r.status === 'PUBLISHED',
            onClick: () => openEdit(r)
          },
          () => '编辑'
        ),
        h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openChange(r) }, () => '变更申请')
      ])
  }
];
// 20261227 L2-A：不相容岗位清单登记/删除演示内存态（既有编辑与变更申请流程不变，不改契约与种子 ID）
const sodRiskOptions = [
  { label: '高', value: 'HIGH' },
  { label: '中', value: 'MEDIUM' },
  { label: '低', value: 'LOW' }
];
const sodStatusOptions = [
  { label: '草稿', value: 'DRAFT' },
  { label: '已发布', value: 'PUBLISHED' },
  { label: '已归档', value: 'ARCHIVED' }
];
const {
  selectedId: gapASelectedId,
  show: gapAShow,
  model: gapAModel,
  fields: gapAFields,
  rowOptions: gapAOptions,
  openCreate: openGapACreate,
  submit: submitGapA,
  removeSelected: removeGapA
} = useGapAForm<CatalogEntry>(rows, {
  label: '不相容岗位条目',
  idPrefix: 'SOD-CAT',
  fields: [
    { key: 'bizItem', label: '业务事项', required: true, span: true },
    { key: 'groupId', label: '岗位组编号' },
    { key: 'owner', label: '责任岗位' },
    { key: 'riskLevel', label: '风险等级', type: 'select', options: sodRiskOptions },
    { key: 'status', label: '状态', type: 'select', options: sodStatusOptions },
    { key: 'clauseRef', label: '制度依据' },
    { key: 'requirement', label: '不相容要求', type: 'textarea', span: true }
  ],
  optionLabel: row => `${row.serial} ${row.bizItem}`,
  build: values =>
    ({
      id: gapAId('SOD-CAT'),
      serial: `SOD-GAPA-${Date.now().toString(36).toUpperCase()}`,
      groupId: String(values.groupId ?? 'G-OTHER'),
      bizItem: String(values.bizItem ?? ''),
      requirement: String(values.requirement ?? ''),
      duties: [],
      clauseRef: String(values.clauseRef ?? ''),
      riskLevel: (values.riskLevel as RiskLevel) || 'MEDIUM',
      status: (values.status as CatalogStatus) || 'DRAFT',
      updatedAt: new Date().toLocaleString('zh-CN', { hour12: false }),
      owner: String(values.owner ?? ''),
      remark: '演示内存态新增条目，刷新复位。'
    }) as CatalogEntry
});
</script>

<template>
  <AuditPage
    title="不相容岗位清单库"
    desc="按 12 个一级业务列示不相容职务要求、职务对与制度条文索引；已发布条目修改需走变更申请，草稿与归档条目可直接编辑"
  >
    <PageAiAdvice page-key="sod/catalog" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="业务事项 / 要求 / 条文索引 / 负责人"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.riskLevel"
          size="small"
          placeholder="风险等级"
          clearable
          :options="RISK_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="exportList">导出清单（CSV）</NButton>
      <NPopconfirm @positive-click="publish">
        <template #trigger>
          <NButton size="small" type="primary">发布版本</NButton>
        </template>
        确认发布当前清单版本？发布后草稿条目将一并生效并生成版本快照。
      </NPopconfirm>
    </template>

    <div class="version-bar">
      <div class="version-main">
        <span class="version-year">{{ version.year }} 年度清单</span>
        <span class="mono">{{ version.versionNo }}</span>
        <NTag size="small" :bordered="false" :type="statusTagType(version.status)">
          {{ STATUS_MAP[version.status] }}
        </NTag>
      </div>
      <span class="version-sub">
        最近更新 {{ version.updatedAt }} · 共 {{ groups.reduce((s, g) => s + g.count, 0) }} 条条目
      </span>
    </div>

    <div class="layout">
      <aside class="group-panel">
        <div class="group-title">业务分组</div>
        <div
          v-for="g in groups"
          :key="g.id"
          class="group-item"
          :class="{ active: query.groupId === g.id }"
          @click="selectGroup(g)"
        >
          <span>{{ g.name }}</span>
          <span class="group-count">{{ g.count }}</span>
        </div>
        <NEmpty v-if="!groups.length" description="暂无业务分组" size="small" />
      </aside>

      <div class="main">
        <div v-if="err" class="err">加载失败：{{ err }}</div>

        <div class="card">
          <NSpin :show="loading">
            <NDataTable
              class="dt"
              :columns="columns"
              :data="rows"
              :bordered="false"
              size="small"
              :pagination="false"
              :scroll-x="1170"
              :row-key="(r: CatalogEntry) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无符合条件的条目" size="small" />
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
      </div>
    </div>

    <!-- 查看 / 编辑抽屉 -->
    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.item" :title="detail.mode === 'view' ? '条目查看' : '条目编辑'" closable>
        <template v-if="detail.mode === 'view'">
          <div class="d-head">
            <div class="d-name">{{ detail.item.bizItem }}</div>
            <div class="d-meta">
              <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
                {{ STATUS_MAP[detail.item.status] }}
              </NTag>
              <NTag size="small" :bordered="false" :type="riskTagType(detail.item.riskLevel)">
                {{ RISK_MAP[detail.item.riskLevel] }}风险
              </NTag>
              <span class="mono">{{ detail.item.serial }}</span>
            </div>
          </div>
          <div class="d-block">
            <label>不相容职务要求</label>
            <p>{{ detail.item.requirement }}</p>
          </div>
          <div class="d-block">
            <label>不相容职务</label>
            <div v-if="detail.item.duties.length" class="duty-tags">
              <NTag v-for="d in detail.item.duties" :key="d" size="small" :bordered="false" type="info">{{ d }}</NTag>
            </div>
            <NEmpty v-else description="暂无不相容职务" size="small" />
          </div>
          <div class="d-block">
            <label>文件条文索引</label>
            <p>{{ detail.item.clauseRef }}</p>
          </div>
          <div class="d-grid">
            <div>
              <label>负责人</label>
              {{ detail.item.owner }}
            </div>
            <div>
              <label>最近更新</label>
              {{ detail.item.updatedAt }}
            </div>
          </div>
          <div class="d-block">
            <label>备注</label>
            <p>{{ detail.item.remark || '-' }}</p>
          </div>
        </template>

        <template v-else>
          <div class="form-grid">
            <div class="f-row span2">
              <label>
                业务事项
                <i>*</i>
              </label>
              <NInput v-model:value="detail.form.bizItem" size="small" maxlength="80" />
            </div>
            <div class="f-row span2">
              <label>不相容职务要求</label>
              <NInput v-model:value="detail.form.requirement" type="textarea" size="small" :rows="3" />
            </div>
            <div class="f-row">
              <label>职务 1</label>
              <NInput v-model:value="detail.form.duty1" size="small" />
            </div>
            <div class="f-row">
              <label>职务 2</label>
              <NInput v-model:value="detail.form.duty2" size="small" />
            </div>
            <div class="f-row">
              <label>职务 3</label>
              <NInput v-model:value="detail.form.duty3" size="small" />
            </div>
            <div class="f-row">
              <label>职务 4</label>
              <NInput v-model:value="detail.form.duty4" size="small" />
            </div>
            <div class="f-row span2">
              <label>条文索引</label>
              <NInput v-model:value="detail.form.clauseRef" size="small" />
            </div>
            <div class="f-row">
              <label>风险等级</label>
              <NSelect v-model:value="detail.form.riskLevel" size="small" :options="RISK_OPTIONS" />
            </div>
            <div class="f-row span2">
              <label>备注</label>
              <NInput v-model:value="detail.form.remark" type="textarea" size="small" :rows="2" />
            </div>
          </div>
        </template>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">取消</NButton>
            <NButton
              v-if="detail.mode === 'edit'"
              size="small"
              type="primary"
              :loading="detail.saving"
              @click="submitEdit"
            >
              保存
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 变更申请 -->
    <NDrawer v-model:show="changeModal.show" :width="480" placement="right">
      <NDrawerContent title="提交变更申请" closable>
        <div class="d-block">
          <label>变更原因</label>
          <NInput
            v-model:value="changeModal.reason"
            type="textarea"
            size="small"
            :rows="4"
            placeholder="说明制度依据、业务变化或评审发现的问题"
          />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="changeModal.show = false">取消</NButton>
            <NPopconfirm @positive-click="submitChange">
              <template #trigger>
                <NButton size="small" type="primary" :loading="changeModal.saving">提交申请</NButton>
              </template>
              确认提交变更申请？提交后该条目将退回草稿状态，需重新发布。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
    <!-- 20261227 L2-A：清单登记/删除（演示内存态，刷新复位） -->
    <GapAToolbar
      v-model:selected-id="gapASelectedId"
      label="不相容岗位清单"
      :options="gapAOptions"
      :show-edit="false"
      create-text="新增清单条目"
      delete-text="删除条目"
      confirm-text="确认删除选中的不相容岗位清单条目？删除后仅在当前页面内存移除，刷新页面后复位，不影响既有演示数据与变更记录。"
      @create="openGapACreate"
      @delete="removeGapA"
    />
    <GapAFormModal
      v-model:show="gapAShow"
      title="新增不相容岗位清单条目"
      :fields="gapAFields"
      :model="gapAModel"
      submit-text="保存条目"
      @submit="submitGapA"
    />
  </AuditPage>
</template>

<style scoped>
.version-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.version-main {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  color: var(--pv-text);
}
.version-year {
  font-weight: 600;
}
.version-sub {
  font-size: 12px;
  color: var(--pv-muted);
}
.layout {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.group-panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 0;
  min-width: 0;
}
.group-title {
  padding: 0 16px 12px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.group-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 16px;
  font-size: 12px;
  color: var(--pv-text-2);
  cursor: pointer;
}
.group-item:hover {
  background: var(--pv-fill);
}
.group-item.active {
  color: var(--pv-primary);
  font-weight: 600;
}
.group-count {
  min-width: 22px;
  padding: 2px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  text-align: center;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-muted);
}
.group-item.active .group-count {
  background: var(--pv-primary-softer);
  color: var(--pv-primary);
}
.main {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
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
.dt :deep(.sub-text),
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.ellipsis),
.ellipsis {
  max-width: 240px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.clause),
.clause {
  max-width: 220px;
  font-size: 11px;
}
.dt :deep(.duty-tags),
.duty-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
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
.d-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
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
  margin-bottom: 6px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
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
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

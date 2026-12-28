<script setup lang="ts">
// 20261225-chenweihua：FE-W02-01 审计对象库。
// 左侧 7 类对象树（单位/部门/业务/项目/资金/资产/干部）+ 右侧列表；关键词搜索、状态筛选、
// 同步 HR、新增 / 编辑弹窗、删除（被计划引用时拒绝）；「查看画像」跳转对象详情。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import RiskBar from '../components/RiskBar.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { planningApi } from '../api/planning-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { OBJ_CATEGORY_MAP } from '../demo/ext/planning-ext';
import { c04Advice, downloadCsv } from '../demo/ext/depth-C04';
import type { AuditObject, ObjCategory, ObjStatus } from '../demo/ext/planning-ext';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditUniverseList' });

const router = useRouter();

const STATUS_MAP: Record<ObjStatus, string> = { ACTIVE: '在用', CRITICAL: '重点关注', INACTIVE: '停用' };
const GRADE_MAP: Record<string, string> = { A: '低风险', B: '中低风险', C: '中高风险', D: '高风险' };

function statusTagType(s: ObjStatus): 'success' | 'error' | 'default' {
  if (s === 'CRITICAL') return 'error';
  if (s === 'ACTIVE') return 'success';
  return 'default';
}

function gradeTagType(g: string): 'success' | 'info' | 'warning' | 'error' {
  if (g === 'D') return 'error';
  if (g === 'C') return 'warning';
  if (g === 'B') return 'info';
  return 'success';
}

const loading = ref(false);
const err = ref('');
const rows = ref<AuditObject[]>([]);
const total = ref(0);
const tree = ref<Array<{ category: ObjCategory; label: string; count: number }>>([]);
const query = reactive({
  category: null as string | null,
  keyword: '',
  status: null as string | null,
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

const statusOptions = [
  { label: '在用', value: 'ACTIVE' },
  { label: '重点关注', value: 'CRITICAL' },
  { label: '停用', value: 'INACTIVE' }
];
const categoryOptions = (Object.keys(OBJ_CATEGORY_MAP) as ObjCategory[]).map(c => ({
  label: OBJ_CATEGORY_MAP[c],
  value: c
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, treeRes] = await Promise.all([
      planningApi.object.page({
        category: query.category || undefined,
        keyword: query.keyword.trim(),
        status: query.status || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      planningApi.object.tree()
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    // 类型适配：接口返回 category 为 string，视图层按 ObjCategory 收口，运行时数据不变
    tree.value = treeRes.map(t => ({ ...t, category: t.category as ObjCategory }));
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

function selectCategory(cat: string | null): void {
  query.category = cat;
  query.pageNum = 1;
  load();
}

async function syncHr(): Promise<void> {
  try {
    const res = await planningApi.object.syncHr();
    toastOk(res.message);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    name: '',
    category: 'UNIT' as ObjCategory,
    ownerName: '',
    ownerDept: '',
    tags: '',
    required: false,
    status: 'ACTIVE' as ObjStatus,
    desc: ''
  }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = { name: '', category: 'UNIT', ownerName: '', ownerDept: '', tags: '', required: false, status: 'ACTIVE', desc: '' };
  modal.show = true;
}

function openEdit(row: AuditObject): void {
  modal.mode = 'edit';
  modal.id = row.id;
  modal.form = {
    name: row.name,
    category: row.category,
    ownerName: row.ownerName,
    ownerDept: row.ownerDept,
    tags: row.tags.join('，'),
    required: row.required,
    status: row.status,
    desc: row.desc
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写对象名称');
    return;
  }
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await planningApi.object.create(modal.form);
      toastOk('对象已创建');
    } else {
      await planningApi.object.update(modal.id, modal.form);
      toastOk('对象已保存');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function remove(row: AuditObject): Promise<void> {
  try {
    await planningApi.object.remove(row.id);
    toastOk('已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function goDetail(row: AuditObject): void {
  router.push(`/audit/universe/detail/${row.id}`);
}

async function exportCsv(): Promise<void> {
  try {
    const page = await planningApi.object.page({
      category: query.category || undefined,
      keyword: query.keyword.trim(),
      status: query.status || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的审计对象');
      return;
    }
    downloadCsv(
      '审计对象库导出.csv',
      ['对象编号', '对象名称', '类别', '责任人', '所属部门', '风险分', '风险等级', '状态', '是否必审', '上次审计', '标签'],
      list.map(o => [
        o.code,
        o.name,
        OBJ_CATEGORY_MAP[o.category],
        o.ownerName,
        o.ownerDept,
        o.riskScore,
        GRADE_MAP[o.grade],
        STATUS_MAP[o.status],
        o.required ? '是' : '否',
        o.lastAuditDate,
        o.tags.join('、')
      ])
    );
    toastOk(`已按当前筛选导出 ${list.length} 条审计对象（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (row: AuditObject) => h('span', { class: 'mono' }, row.code) },
  {
    title: '对象名称',
    key: 'name',
    minWidth: 200,
    render: (row: AuditObject) =>
      h('div', [
        h('button', { class: 'link', onClick: () => goDetail(row) }, () => row.name),
        h('div', { class: 'tag-row' }, [
          ...row.tags.map(t => h(NTag, { size: 'tiny', bordered: false, type: 'info' }, () => t)),
          row.required ? h(NTag, { size: 'tiny', bordered: false, type: 'warning' }, () => '必审') : null
        ])
      ])
  },
  { title: '类别', key: 'category', width: 90, render: (row: AuditObject) => OBJ_CATEGORY_MAP[row.category] },
  {
    title: '责任人 / 部门',
    key: 'owner',
    width: 130,
    render: (row: AuditObject) =>
      h('div', [h('div', () => row.ownerName), h('div', { class: 'sub-text' }, row.ownerDept)])
  },
  {
    title: '风险分',
    key: 'riskScore',
    width: 170,
    render: (row: AuditObject) =>
      h('div', { class: 'score-cell' }, [
        h(RiskBar, { value: row.riskScore, tip: `${GRADE_MAP[row.grade]} ${row.riskScore} 分` }),
        h(NTag, { size: 'tiny', bordered: false, type: gradeTagType(row.grade) }, () => GRADE_MAP[row.grade])
      ])
  },
  { title: '上次审计', key: 'lastAuditDate', width: 110, render: (row: AuditObject) => row.lastAuditDate || '-' },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: AuditObject) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(row.status) }, () => STATUS_MAP[row.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (row: AuditObject) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => goDetail(row) }, () => '查看画像'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(row) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => remove(row) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除对象「${row.name}」？被计划引用时将被拒绝。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="审计对象库"
    desc="纳入年度审计范围的单位、部门、业务、项目、资金、资产与干部等对象；风险分与等级由风险评估给出"
  >
    <AiAdvice :advice="c04Advice('universe/list')" page-key="universe/list" />
    <template #actions>
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="搜索名称 / 编号 / 责任人 / 标签"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="search"
        />
      </AuditFilterBar>
      <NPopconfirm @positive-click="syncHr">
        <template #trigger>
          <NButton size="small" :loading="loading">同步 HR</NButton>
        </template>
        确认从 HR 组织主数据同步审计对象与负责人信息？同步将按编号更新现有对象，不删除本地对象。
      </NPopconfirm>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增对象</NButton>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <div class="layout">
        <aside class="tree-panel">
          <div class="panel-title">对象类别</div>
          <div class="tree-list">
            <button class="tree-row" :class="{ active: !query.category }" @click="selectCategory(null)">
              <span class="tree-name">全部对象</span>
              <span class="tree-cnt">{{ total }}</span>
            </button>
            <button
              v-for="t in tree"
              :key="t.category"
              class="tree-row"
              :class="{ active: query.category === t.category }"
              @click="selectCategory(t.category)"
            >
              <span class="tree-name">{{ t.label }}</span>
              <span class="tree-cnt">{{ t.count }}</span>
            </button>
            <NEmpty v-if="!tree.length" description="暂无对象类别" size="small" />
          </div>
        </aside>

        <section class="list-panel">
          <NDataTable
            class="dt"
            :columns="columns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(row: AuditObject) => row.id"
          >
            <template #empty>
              <NEmpty description="暂无符合条件的审计对象" size="small" />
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
        </section>
      </div>
    </NSpin>

    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.mode === 'create' ? '新增审计对象' : '编辑审计对象'"
      style="width: 560px"
    >
      <div class="form">
        <div class="f-row">
          <label>
            对象名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="60" />
        </div>
        <div class="f-row">
          <label>对象类别</label>
          <NSelect v-model:value="modal.form.category" size="small" :options="categoryOptions" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="modal.form.ownerName" size="small" placeholder="如：陈志远" />
        </div>
        <div class="f-row">
          <label>所属部门</label>
          <NInput v-model:value="modal.form.ownerDept" size="small" placeholder="如：财务管理中心" />
        </div>
        <div class="f-row">
          <label>标签</label>
          <NInput v-model:value="modal.form.tags" size="small" placeholder="多个标签用逗号分隔" />
        </div>
        <div class="f-row">
          <label>是否必审</label>
          <NSelect
            :value="modal.form.required ? '1' : '0'"
            size="small"
            :options="[
              { label: '是，纳入必审清单', value: '1' },
              { label: '否', value: '0' }
            ]"
            @update:value="(v: string) => (modal.form.required = v === '1')"
          />
        </div>
        <div class="f-row">
          <label>对象状态</label>
          <NSelect v-model:value="modal.form.status" size="small" :options="statusOptions" />
        </div>
        <div class="f-row span2">
          <label>对象说明</label>
          <NInput v-model:value="modal.form.desc" type="textarea" size="small" :rows="3" />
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
.layout {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.tree-panel,
.list-panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.tree-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.tree-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 30px;
  padding-right: 8px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  transition:
    background 0.15s ease,
    color 0.15s ease;
}
.tree-row:hover {
  background: var(--pv-fill);
  color: var(--pv-text);
}
.tree-row.active {
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-weight: 600;
}
.tree-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.tree-cnt {
  flex: 0 0 auto;
  min-width: 20px;
  padding: 0 4px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  font-size: 11px;
  text-align: center;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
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
.sub-text,
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.tag-row,
.dt :deep(.tag-row) {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}
.score-cell,
.dt :deep(.score-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.score-cell :deep(.rb),
.dt :deep(.score-cell .rb) {
  min-width: 90px;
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
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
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
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

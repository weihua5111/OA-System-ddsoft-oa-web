<script setup lang="ts">
// 20261225-chenweihua：FE-W31-02 GRC 语言与定义。
// 术语词典列表（域 / 关键词 / 分页）+ 术语详情抽屉（关联风险 / 控制 / 指标口径）+ 新增术语弹窗。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { grcArchMainApi } from '../api/grc-arch-main-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { DomainKey, GrcTerm, TermStatus } from '../demo/ext/grc-arch-main';
import { DOMAIN_MAP, DOMAIN_OPTIONS, TERM_STATUS_MAP, TERM_STATUS_OPTIONS } from '../demo/ext/grc-arch-main';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGrcLang' });

const loading = ref(false);
const err = ref('');
const rows = ref<GrcTerm[]>([]);
const total = ref(0);

const query = reactive({
  domain: null as DomainKey | null,
  status: null as TermStatus | null,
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

function statusTagType(s: TermStatus): 'success' | 'warning' {
  return s === 'ACTIVE' ? 'success' : 'warning';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await grcArchMainApi.term.page({
      domain: query.domain || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.domain = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(load);

// ---------------- 详情抽屉 ----------------

const detailShow = ref(false);
const detail = ref<GrcTerm | null>(null);

async function openDetail(item: GrcTerm): Promise<void> {
  try {
    detail.value = await grcArchMainApi.term.detail(item.id);
    detailShow.value = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增术语 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { term: '', en: '', definition: '', domain: 'RISK' as DomainKey, aliases: '' }
});

function openCreate(): void {
  modal.form = { term: '', en: '', definition: '', domain: 'RISK', aliases: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  const aliases = modal.form.aliases
    .split(/[，,、]/)
    .map(s => s.trim())
    .filter(Boolean);
  if (!modal.form.term.trim()) {
    toastError('请填写术语名称');
    return;
  }
  if (!modal.form.definition.trim()) {
    toastError('请填写术语定义');
    return;
  }
  modal.saving = true;
  try {
    await grcArchMainApi.term.create({
      term: modal.form.term.trim(),
      en: modal.form.en.trim(),
      definition: modal.form.definition.trim(),
      domain: modal.form.domain,
      aliases
    });
    toastOk('术语已登记，待评审启用');
    modal.show = false;
    search();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 70, render: (item: GrcTerm) => h('span', { class: 'mono' }, item.code) },
  {
    title: '术语',
    key: 'term',
    minWidth: 160,
    render: (item: GrcTerm) =>
      h('div', {}, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(item) }, () => item.term),
        h('div', { class: 'sub-text', title: item.en }, item.en || '-')
      ])
  },
  {
    title: '定义',
    key: 'definition',
    minWidth: 220,
    render: (item: GrcTerm) => h('span', { class: 'ellipsis', title: item.definition }, item.definition)
  },
  {
    title: '所属域',
    key: 'domain',
    width: 100,
    render: (item: GrcTerm) => h(NTag, { size: 'small', bordered: false, type: 'info' }, () => DOMAIN_MAP[item.domain])
  },
  {
    title: '别名',
    key: 'aliases',
    minWidth: 140,
    render: (item: GrcTerm) =>
      item.aliases.length
        ? h('span', { class: 'alias-text' }, item.aliases.join('、'))
        : h('span', { class: 'empty-inline' }, '—')
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (item: GrcTerm) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(item.status) }, () => TERM_STATUS_MAP[item.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    render: (item: GrcTerm) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情')
  }
];
</script>

<template>
  <AuditPage title="GRC 语言与定义" desc="风险、内控、合规、审计与治理领域统一术语口径、别名与关联对象">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.domain"
          size="small"
          placeholder="所属域"
          clearable
          :options="DOMAIN_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="TERM_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="术语 / 英文 / 定义 / 别名"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增术语</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="card">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="960"
          :row-key="(r: GrcTerm) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无术语记录" size="small" />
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
      </div>
    </NSpin>

    <NDrawer v-model:show="detailShow" :width="600" placement="right">
      <NDrawerContent v-if="detail" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.term }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" type="info">{{ DOMAIN_MAP[detail.domain] }}</NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.status)">
              {{ TERM_STATUS_MAP[detail.status] }}
            </NTag>
            <span>编号 {{ detail.code }}</span>
            <span>{{ detail.updatedAt }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>英文表述</label>
          {{ detail.en || '—' }}
        </div>
        <div class="d-block">
          <label>定义</label>
          <p>{{ detail.definition }}</p>
        </div>
        <div class="d-block">
          <label>别名 / 俗称</label>
          <div v-if="detail.aliases.length" class="rel-chips">
            <NTag v-for="a in detail.aliases" :key="a" size="small" :bordered="false">{{ a }}</NTag>
          </div>
          <div v-else><NEmpty description="暂无别名" size="small" /></div>
        </div>
        <div class="d-block">
          <label>关联口径</label>
          <div v-if="detail.refs.length" class="rel-chips">
            <NTag v-for="r in detail.refs" :key="r.code" size="small" type="info" :bordered="false">
              {{ r.type }} · {{ r.name }}（{{ r.code }}）
            </NTag>
          </div>
          <div v-else><NEmpty description="暂无关联风险 / 控制 / 指标口径" size="small" /></div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="modal.show" preset="card" :style="{ width: '560px' }" title="新增术语">
      <div class="form-grid">
        <div class="f-row">
          <label>
            术语
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.term" size="small" maxlength="60" placeholder="如：关键风险" />
        </div>
        <div class="f-row">
          <label>英文</label>
          <NInput v-model:value="modal.form.en" size="small" placeholder="如：Key Risk" />
        </div>
        <div class="f-row">
          <label>
            所属域
            <i>*</i>
          </label>
          <NSelect v-model:value="modal.form.domain" size="small" :options="DOMAIN_OPTIONS" />
        </div>
        <div class="f-row">
          <label>别名</label>
          <NInput v-model:value="modal.form.aliases" size="small" placeholder="多个用顿号分隔" />
        </div>
        <div class="f-row span2">
          <label>
            定义
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.definition" type="textarea" size="small" :rows="4" />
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
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 220px;
}
.ellipsis {
  max-width: 300px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.alias-text {
  font-size: 12px;
  color: var(--pv-text-2);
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
.empty-inline {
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
.rel-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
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
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
</style>

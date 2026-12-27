<script setup lang="ts">
// 20261225-chenweihua：FE-W22-07 法规库。
// 法规列表（层级 / 效力状态 + 关键词筛选分页）；详情抽屉含条文目录、条文全文与关联审计事项；
// 引用计数（引用次数 +1，经 API 双态）；新增法规弹窗。数据出口：talentKnowledgeApi.law。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDatePicker, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { talentKnowledgeApi } from '../api/talent-knowledge-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { LAW_LEVEL_MAP, LAW_LEVEL_OPTIONS, LAW_STATUS_MAP } from '../demo/ext/talent-knowledge';
import type { Law, LawLevel, LawStatus } from '../demo/ext/talent-knowledge';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'KnowledgeLaw' });

const loading = ref(false);
const err = ref('');
const rows = ref<Law[]>([]);
const total = ref(0);

const query = reactive({
  level: null as LawLevel | null,
  status: null as LawStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const statusOptions = [
  { label: '现行有效', value: 'ACTIVE' },
  { label: '已修订', value: 'REVISED' },
  { label: '已废止', value: 'OBSOLETE' }
];

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function statusTagType(status: LawStatus): 'success' | 'warning' | 'default' {
  if (status === 'ACTIVE') return 'success';
  if (status === 'REVISED') return 'warning';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await talentKnowledgeApi.law.page({
      level: query.level,
      status: query.status,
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

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.level = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as Law | null });

async function openDetail(item: Law): Promise<void> {
  try {
    detail.item = await talentKnowledgeApi.law.get(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function cite(item: Law): Promise<void> {
  try {
    const count = await talentKnowledgeApi.law.cite(item.id);
    toastOk(`已引用，当前被引用 ${count} 次`);
    await load();
    if (detail.item?.id === item.id) detail.item.citeCount = count;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增法规 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', agency: '', level: 'INTERNAL' as LawLevel, publishDate: '', articleTitle: '', articleContent: '' }
});

function openCreate(): void {
  modal.form = { name: '', agency: '', level: 'INTERNAL', publishDate: '', articleTitle: '第一条', articleContent: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写法规名称');
    return;
  }
  if (!modal.form.publishDate) {
    toastError('请选择发布日期');
    return;
  }
  if (!modal.form.articleContent.trim()) {
    toastError('请填写条文内容，便于检索与引用');
    return;
  }
  modal.saving = true;
  try {
    await talentKnowledgeApi.law.create({
      name: modal.form.name,
      agency: modal.form.agency,
      level: modal.form.level,
      publishDate: modal.form.publishDate,
      articles: [
        { title: modal.form.articleTitle || '第一条', content: modal.form.articleContent || '条文内容待补充。' }
      ]
    });
    toastOk('法规已登记入库');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns: DataTableColumns<Law> = [
  {
    title: '法规名称',
    key: 'name',
    minWidth: 200,
    render: (r: Law) => h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name)
  },
  { title: '发布机关', key: 'agency', width: 180, render: (r: Law) => h('span', { class: 'ellipsis' }, r.agency) },
  { title: '层级', key: 'level', width: 110, render: (r: Law) => LAW_LEVEL_MAP[r.level] },
  {
    title: '发布日期',
    key: 'publishDate',
    width: 110,
    render: (r: Law) => h('span', { class: 'mono' }, r.publishDate)
  },
  {
    title: '效力状态',
    key: 'status',
    width: 100,
    render: (r: Law) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => LAW_STATUS_MAP[r.status])
  },
  {
    title: '引用次数',
    key: 'citeCount',
    width: 100,
    align: 'right',
    render: (r: Law) => h('span', { class: 'num' }, String(r.citeCount))
  },
  {
    title: '操作',
    key: 'ops',
    width: 140,
    render: (r: Law) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'info', size: 'tiny', onClick: () => cite(r) }, () => '引用')
      ])
  }
];
</script>

<template>
  <AuditPage title="法规库" desc="法律、行政法规、部门规章与内部制度的条文目录、效力状态及与审计事项的对照关系">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="法规层级"
          clearable
          :options="LAW_LEVEL_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="效力状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="法规名称 / 发布机关 / 审计事项"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增法规</NButton>
    </template>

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
          :row-key="(r: Law) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无法规记录" size="small" />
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
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false">{{ LAW_LEVEL_MAP[detail.item.level] }}</NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ LAW_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>{{ detail.item.agency }}</span>
            <span class="mono">发布于 {{ detail.item.publishDate }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>条文目录</label>
          <div v-if="detail.item.articles.length" class="toc">
            <div v-for="(art, i) in detail.item.articles" :key="i" class="toc-row">
              <span class="toc-title">{{ art.title }}</span>
            </div>
          </div>
          <NEmpty v-else description="暂无条文目录" size="small" />
        </div>

        <div class="d-block">
          <label>条文全文</label>
          <template v-if="detail.item.articles.length">
            <div v-for="(art, i) in detail.item.articles" :key="i" class="article">
              <div class="article-title">{{ art.title }}</div>
              <p class="text">{{ art.content }}</p>
            </div>
          </template>
          <NEmpty v-else description="暂无条文内容" size="small" />
        </div>

        <div class="d-block">
          <label>关联审计事项</label>
          <div v-if="detail.item.auditItems.length" class="chip-list">
            <NTag v-for="item in detail.item.auditItems" :key="item" size="small" :bordered="false" type="info">
              {{ item }}
            </NTag>
          </div>
          <div v-else><NEmpty description="暂无关联审计事项" size="small" /></div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增法规弹窗 -->
    <NDrawer v-model:show="modal.show" :width="560" placement="right">
      <NDrawerContent title="新增法规" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              法规名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" placeholder="请输入法规名称" />
          </div>
          <div class="f-row">
            <label>发布机关</label>
            <NInput v-model:value="modal.form.agency" size="small" placeholder="如：集团财务中心" />
          </div>
          <div class="f-row">
            <label>法规层级</label>
            <NSelect v-model:value="modal.form.level" size="small" :options="LAW_LEVEL_OPTIONS" />
          </div>
          <div class="f-row">
            <label>发布日期</label>
            <NDatePicker
              v-model:formatted-value="modal.form.publishDate"
              type="date"
              value-format="yyyy-MM-dd"
              size="small"
              clearable
              style="width: 100%"
            />
          </div>
          <div class="f-row">
            <label>条文标题</label>
            <NInput v-model:value="modal.form.articleTitle" size="small" placeholder="如：第一条" />
          </div>
          <div class="f-row span2">
            <label>条文内容</label>
            <NInput v-model:value="modal.form.articleContent" type="textarea" size="small" :rows="3" />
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
.dt :deep(.ellipsis),
.ellipsis {
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
.toc {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.toc-row {
  padding: 6px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text);
}
.article {
  margin-bottom: 12px;
}
.article-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 4px;
}
.text {
  margin: 0;
  color: var(--pv-text-2);
  line-height: 1.55;
  white-space: pre-wrap;
}
.chip-list {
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
.muted {
  font-size: 12px;
  color: var(--pv-muted);
}
</style>

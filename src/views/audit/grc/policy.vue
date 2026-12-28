<script setup lang="ts">
// 20261225-chenweihua：FE-W30-05 制度管理。
// 制度库列表（编号 / 制度名 / 归口部门 / 版本 / 发布日期 / 效力状态；部门 + 状态 + 关键词筛选 + 分页）+
// 详情抽屉（章节摘要 / 修订记录 / 关联流程）+ 新建制度弹窗 + 发布 / 废止操作。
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
import dayjs from 'dayjs';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcMainApi } from '../api/grc-core-main-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  C01TraceTimeline,
  addTrace,
  exportCsv,
  fileStamp,
  overlayList,
  overlayPage,
  overlayRemove,
  overlayUpsert,
  traceScope
} from '../demo/ext/depth-C01';
import type { C01Column } from '../demo/ext/depth-C01';
import type { Policy, PolicyChapter, PolicyRevision, PolicyStatus } from '../demo/ext/grc-core-main';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const todayText = (): string => dayjs().format('YYYY-MM-DD');

defineOptions({ name: 'AuditGrcPolicy' });

const STATUS_MAP: Record<PolicyStatus, string> = {
  EFFECTIVE: '现行有效',
  REVISED: '修订中',
  REPEALED: '已废止'
};
const STATUS_OPTIONS = (Object.keys(STATUS_MAP) as PolicyStatus[]).map(k => ({ label: STATUS_MAP[k], value: k }));
const statusTag = (s: PolicyStatus): 'success' | 'warning' | 'default' => {
  if (s === 'EFFECTIVE') return 'success';
  if (s === 'REVISED') return 'warning';
  return 'default';
};

const loading = ref(false);
const err = ref('');
const rows = ref<Policy[]>([]);
const total = ref(0);
const deptOptions = ref<string[]>([]);

const query = reactive({
  ownerDept: null as string | null,
  status: null as PolicyStatus | null,
  keyword: '',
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
const deptSelectOptions = computed(() => deptOptions.value.map(d => ({ label: d, value: d })));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, depts] = await Promise.all([
      grcMainApi.policy.page({
        ownerDept: query.ownerDept || undefined,
        status: query.status || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      grcMainApi.policy.deptOptions()
    ]);
    const mergedPage = overlayPage('c01-policy', page.rows || [], page.total || 0);
    rows.value = mergedPage.rows;
    total.value = mergedPage.total;
    deptOptions.value = depts || [];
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
  query.ownerDept = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as Policy | null });

const modal = reactive({
  show: false,
  saving: false,
  editId: '',
  form: { name: '', ownerDept: '', version: 'V1.0', chaptersText: '', processesText: '' }
});

async function openDetail(item: Policy): Promise<void> {
  try {
    const fetched = await grcMainApi.policy.detail(item.id);
    const [merged] = overlayList('c01-policy', [fetched]);
    detail.item = merged ?? fetched;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function publish(item: Policy): Promise<void> {
  try {
    await grcMainApi.policy.publish(item.id);
    addTrace(traceScope('grc-policy', item.id), '发布制度', `${item.code} ${item.name} → 现行有效`);
    toastOk('制度已发布为现行有效并留痕');
    if (detail.item?.id === item.id) await openDetail(item);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function repeal(item: Policy): Promise<void> {
  try {
    await grcMainApi.policy.repeal(item.id);
    addTrace(traceScope('grc-policy', item.id), '废止制度', `${item.code} ${item.name}`);
    toastOk('制度已废止并留痕');
    if (detail.item?.id === item.id) await openDetail(item);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 编辑 / 删除 / 导出 ----------------

function openEdit(item: Policy): void {
  modal.editId = item.id;
  modal.form = {
    name: item.name,
    ownerDept: item.ownerDept,
    version: item.version,
    chaptersText: item.chapters.map(c => `${c.title}：${c.summary}`).join('\n'),
    processesText: item.linkedProcesses.join('\n')
  };
  modal.show = true;
}

async function removePolicy(item: Policy): Promise<void> {
  overlayRemove('c01-policy', item.id);
  addTrace(traceScope('grc-policy', item.id), '删除制度', `${item.code} ${item.name}`);
  toastOk('制度已删除（演示内存态，刷新复位）');
  if (detail.item?.id === item.id) detail.show = false;
  await load();
}

const exportColumns: C01Column<Policy>[] = [
  { title: '编号', key: 'code' },
  { title: '制度名称', key: 'name' },
  { title: '归口部门', key: 'ownerDept' },
  { title: '版本', key: 'version' },
  { title: '发布日期', key: 'publishDate' },
  { title: '效力状态', key: 'status', format: p => STATUS_MAP[p.status] },
  { title: '章节数', key: 'chapters', format: p => String(p.chapters.length) },
  { title: '关联流程', key: 'linkedProcesses', format: p => p.linkedProcesses.join('、') }
];

async function exportPolicies(): Promise<void> {
  try {
    const page = await grcMainApi.policy.page({
      ownerDept: query.ownerDept || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const exportRows = overlayList('c01-policy', page.rows || []);
    const count = exportCsv(`制度台账-${fileStamp()}`, exportColumns, exportRows);
    addTrace(traceScope('grc-policy', '*'), '导出制度台账 CSV', `导出 ${count} 条`);
    toastOk(`已按当前筛选导出 ${count} 条制度（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

function persistDetail(): void {
  if (!detail.item) return;
  overlayUpsert('c01-policy', detail.item, true);
}

// ---------------- 章节子表 CRUD ----------------

const chapterModal = reactive({ show: false, editIndex: -1, form: { title: '', summary: '' } });

function openChapterCreate(): void {
  chapterModal.editIndex = -1;
  chapterModal.form = { title: '', summary: '' };
  chapterModal.show = true;
}

function openChapterEdit(index: number): void {
  const c = detail.item?.chapters[index];
  if (!c) return;
  chapterModal.editIndex = index;
  chapterModal.form = { title: c.title, summary: c.summary };
  chapterModal.show = true;
}

function submitChapter(): void {
  const item = detail.item;
  if (!item) return;
  if (!chapterModal.form.title.trim()) {
    toastError('请填写章节标题');
    return;
  }
  const chapter: PolicyChapter = { title: chapterModal.form.title.trim(), summary: chapterModal.form.summary.trim() };
  if (chapterModal.editIndex >= 0) {
    item.chapters[chapterModal.editIndex] = chapter;
    addTrace(traceScope('grc-policy', item.id), '编辑制度章节', chapter.title);
  } else {
    item.chapters.push(chapter);
    addTrace(traceScope('grc-policy', item.id), '新增制度章节', chapter.title);
  }
  persistDetail();
  chapterModal.show = false;
  toastOk('章节已保存并留痕');
}

function removeChapter(index: number): void {
  const item = detail.item;
  if (!item) return;
  const [removed] = item.chapters.splice(index, 1);
  persistDetail();
  addTrace(traceScope('grc-policy', item.id), '删除制度章节', removed?.title ?? '');
  toastOk('章节已删除');
}

// ---------------- 修订记录子表 ----------------

const revisionModal = reactive({ show: false, form: { version: '', note: '', editor: '' } });

function openRevisionCreate(): void {
  revisionModal.form = { version: detail.item?.version ?? 'V1.1', note: '', editor: '' };
  revisionModal.show = true;
}

function submitRevision(): void {
  const item = detail.item;
  if (!item) return;
  if (!revisionModal.form.version.trim()) {
    toastError('请填写修订版本号');
    return;
  }
  if (!revisionModal.form.note.trim()) {
    toastError('请填写修订说明');
    return;
  }
  if (!revisionModal.form.editor.trim()) {
    toastError('请填写修订人');
    return;
  }
  const revision: PolicyRevision = {
    date: todayText(),
    version: revisionModal.form.version.trim(),
    note: revisionModal.form.note.trim(),
    editor: revisionModal.form.editor.trim()
  };
  item.revisions.unshift(revision);
  item.version = revision.version;
  persistDetail();
  addTrace(traceScope('grc-policy', item.id), '登记制度修订', `${revision.version} ${revision.note}`);
  revisionModal.show = false;
  toastOk('修订记录已登记并留痕');
}

function removeRevision(index: number): void {
  const item = detail.item;
  if (!item) return;
  const [removed] = item.revisions.splice(index, 1);
  persistDetail();
  addTrace(traceScope('grc-policy', item.id), '删除修订记录', removed?.version ?? '');
  toastOk('修订记录已删除');
}

// ---------------- 关联流程维护 ----------------

const processInput = ref('');

function addProcess(): void {
  const item = detail.item;
  const name = processInput.value.trim();
  if (!item || !name) return;
  if (item.linkedProcesses.includes(name)) {
    toastError('该流程已关联，请勿重复添加');
    return;
  }
  item.linkedProcesses.push(name);
  persistDetail();
  addTrace(traceScope('grc-policy', item.id), '关联流程', name);
  processInput.value = '';
  toastOk('已关联流程');
}

function removeProcess(name: string): void {
  const item = detail.item;
  if (!item) return;
  item.linkedProcesses = item.linkedProcesses.filter(p => p !== name);
  persistDetail();
  addTrace(traceScope('grc-policy', item.id), '解除流程关联', name);
  toastOk('已解除关联');
}

// ---------------- 新建 / 编辑制度 ----------------

function openCreate(): void {
  modal.editId = '';
  modal.form = { name: '', ownerDept: '', version: 'V1.0', chaptersText: '', processesText: '' };
  modal.show = true;
}

function parseChapters(text: string): PolicyChapter[] {
  return text
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const idx = line.search(/[：:]/);
      if (idx > 0) return { title: line.slice(0, idx).trim(), summary: line.slice(idx + 1).trim() };
      return { title: line, summary: '' };
    });
}

function parseProcesses(text: string): string[] {
  return text
    .split(/[\n,，、]/)
    .map(s => s.trim())
    .filter(Boolean);
}

async function submitCreate(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写制度名称');
    return;
  }
  if (!f.ownerDept.trim()) {
    toastError('请填写归口部门');
    return;
  }
  modal.saving = true;
  try {
    if (modal.editId) {
      const origin = rows.value.find(p => p.id === modal.editId) ?? detail.item;
      if (!origin) throw new Error('制度不存在或已被删除');
      const updated: Policy = {
        ...origin,
        name: f.name.trim(),
        ownerDept: f.ownerDept.trim(),
        version: f.version.trim() || 'V1.0',
        chapters: parseChapters(f.chaptersText),
        linkedProcesses: parseProcesses(f.processesText)
      };
      overlayUpsert('c01-policy', updated, true);
      addTrace(traceScope('grc-policy', updated.id), '编辑制度', `${updated.code} ${updated.name}`);
      toastOk('制度已更新（演示内存态，刷新复位）');
      if (detail.item?.id === updated.id) detail.item = updated;
    } else {
      await grcMainApi.policy.create({
        name: f.name.trim(),
        ownerDept: f.ownerDept.trim(),
        version: f.version.trim() || 'V1.0',
        chapters: parseChapters(f.chaptersText),
        linkedProcesses: parseProcesses(f.processesText)
      });
      addTrace(traceScope('grc-policy', '*'), '新建制度', f.name.trim());
      toastOk('制度已新建');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (p: Policy) => h('span', { class: 'mono' }, p.code) },
  {
    title: '制度名称',
    key: 'name',
    minWidth: 180,
    render: (p: Policy) => h('button', { class: 'link', type: 'button', onClick: () => openDetail(p) }, () => p.name)
  },
  { title: '归口部门', key: 'ownerDept', width: 140 },
  { title: '版本', key: 'version', width: 90, render: (p: Policy) => h('span', { class: 'num' }, p.version) },
  {
    title: '发布日期',
    key: 'publishDate',
    width: 110,
    render: (p: Policy) => h('span', { class: 'muted' }, p.publishDate)
  },
  {
    title: '效力状态',
    key: 'status',
    width: 100,
    render: (p: Policy) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTag(p.status) }, () => STATUS_MAP[p.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 272,
    fixed: 'right' as const,
    render: (p: Policy) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(p) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(p) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => publish(p) },
          {
            trigger: () =>
              h(
                NButton,
                { text: true, type: 'success', size: 'tiny', disabled: p.status === 'EFFECTIVE' },
                () => '发布'
              ),
            default: () => `确认发布制度「${p.name}」？发布后状态变更为现行有效。`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => repeal(p) },
          {
            trigger: () =>
              h(
                NButton,
                { text: true, type: 'warning', size: 'tiny', disabled: p.status === 'REPEALED' },
                () => '废止'
              ),
            default: () => '确认废止该制度？废止后条款并入现行制度体系并留痕。'
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removePolicy(p) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除制度「${p.name}」？删除仅在当前演示会话生效。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="制度管理" desc="内控制度库：归口部门、版本效力、章节摘要、修订记录与关联流程，支持发布与废止管理">
    <PageAiAdvice page-key="grc/policy" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.ownerDept"
          size="small"
          placeholder="归口部门"
          clearable
          :options="deptSelectOptions"
          style="width: 170px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="效力状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 制度名 / 版本"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportPolicies">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建制度</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <PanelCard title="" :extra="rangeText">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1040"
          :row-key="(r: Policy) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的制度" size="small">
              <NButton size="tiny" type="primary" @click="openCreate">新建制度</NButton>
            </NEmpty>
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
      </PanelCard>
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTag(detail.item.status)">
              {{ STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.version }}</span>
            <span>发布 {{ detail.item.publishDate }}</span>
          </div>
        </div>
        <div class="d-block">
          <div class="d-label-row">
            <label>章节摘要（{{ detail.item.chapters.length }}）</label>
            <NButton size="tiny" type="primary" ghost @click="openChapterCreate">新增章节</NButton>
          </div>
          <div class="chapter-list">
            <div v-for="(c, i) in detail.item.chapters" :key="`${c.title}-${i}`" class="chapter-row">
              <div class="chapter-head">
                <div class="chapter-title">{{ c.title }}</div>
                <span class="row-ops">
                  <NButton text type="primary" size="tiny" @click="openChapterEdit(i)">编辑</NButton>
                  <NPopconfirm @positive-click="removeChapter(i)">
                    <template #trigger>
                      <NButton text type="error" size="tiny">删除</NButton>
                    </template>
                    确认删除该章节？
                  </NPopconfirm>
                </span>
              </div>
              <div class="muted">{{ c.summary || '—' }}</div>
            </div>
          </div>
          <NEmpty v-if="!detail.item.chapters.length" description="暂无章节摘要，可点击右上角新增" size="small">
            <NButton size="tiny" type="primary" @click="openChapterCreate">新增章节</NButton>
          </NEmpty>
        </div>
        <div class="d-block">
          <div class="d-label-row">
            <label>修订记录（{{ detail.item.revisions.length }}）</label>
            <NButton size="tiny" type="primary" ghost @click="openRevisionCreate">登记修订</NButton>
          </div>
          <div class="rev-list">
            <div v-for="(r, i) in detail.item.revisions" :key="`${r.date}-${r.version}-${i}`" class="rev-row">
              <span class="muted">{{ r.date }}</span>
              <span class="num">{{ r.version }}</span>
              <div class="rev-main">
                <div>{{ r.note }}</div>
                <div class="muted">修订人：{{ r.editor }}</div>
              </div>
              <NPopconfirm @positive-click="removeRevision(i)">
                <template #trigger>
                  <NButton text type="error" size="tiny">删除</NButton>
                </template>
                确认删除该修订记录？
              </NPopconfirm>
            </div>
          </div>
          <NEmpty v-if="!detail.item.revisions.length" description="暂无修订记录，可点击右上角登记" size="small" />
        </div>
        <div class="d-block">
          <label>关联流程（{{ detail.item.linkedProcesses.length }}）</label>
          <div class="chip-row">
            <NTag
              v-for="proc in detail.item.linkedProcesses"
              :key="proc"
              size="small"
              :bordered="false"
              type="info"
              closable
              @close="removeProcess(proc)"
            >
              {{ proc }}
            </NTag>
            <span class="proc-add">
              <NInput
                v-model:value="processInput"
                size="tiny"
                placeholder="输入流程名称后添加"
                style="width: 200px"
                @keyup.enter="addProcess"
              />
              <NButton size="tiny" type="primary" ghost @click="addProcess">关联</NButton>
            </span>
          </div>
        </div>
        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="detail.item.id" entity="grc-policy" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportPolicies">导出台账</NButton>
            <NButton size="small" @click="openEdit(detail.item)">编辑</NButton>
            <NPopconfirm @positive-click="publish(detail.item)">
              <template #trigger>
                <NButton size="small" type="success" :disabled="detail.item.status === 'EFFECTIVE'">发布</NButton>
              </template>
              确认发布该制度？
            </NPopconfirm>
            <NPopconfirm @positive-click="repeal(detail.item)">
              <template #trigger>
                <NButton size="small" type="warning" :disabled="detail.item.status === 'REPEALED'">废止</NButton>
              </template>
              确认废止该制度？
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建 / 编辑制度 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editId ? '编辑制度' : '新建制度'"
      style="width: 640px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            制度名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>归口部门</label>
          <NInput v-model:value="modal.form.ownerDept" size="small" placeholder="如：内控合规部" />
        </div>
        <div class="f-row">
          <label>版本</label>
          <NInput v-model:value="modal.form.version" size="small" placeholder="V1.0" />
        </div>
        <div class="f-row span2">
          <label>章节摘要</label>
          <NInput
            v-model:value="modal.form.chaptersText"
            type="textarea"
            :rows="4"
            size="small"
            placeholder="每行一条：章节标题：摘要"
          />
        </div>
        <div class="f-row span2">
          <label>关联流程</label>
          <NInput
            v-model:value="modal.form.processesText"
            type="textarea"
            :rows="2"
            size="small"
            placeholder="每行一个流程名称"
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

    <!-- 章节新增 / 编辑 -->
    <NModal
      v-model:show="chapterModal.show"
      preset="card"
      :title="chapterModal.editIndex >= 0 ? '编辑章节' : '新增章节'"
      style="width: 480px"
    >
      <div class="form-grid single">
        <div class="f-row span2">
          <label>
            章节标题
            <i>*</i>
          </label>
          <NInput v-model:value="chapterModal.form.title" size="small" maxlength="80" />
        </div>
        <div class="f-row span2">
          <label>章节摘要</label>
          <NInput v-model:value="chapterModal.form.summary" type="textarea" :rows="3" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="chapterModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitChapter">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 修订记录登记 -->
    <NModal v-model:show="revisionModal.show" preset="card" title="登记制度修订" style="width: 480px">
      <div class="form-grid single">
        <div class="f-row span2">
          <label>
            版本号
            <i>*</i>
          </label>
          <NInput v-model:value="revisionModal.form.version" size="small" placeholder="如 V1.1" />
        </div>
        <div class="f-row span2">
          <label>
            修订说明
            <i>*</i>
          </label>
          <NInput v-model:value="revisionModal.form.note" type="textarea" :rows="3" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            修订人
            <i>*</i>
          </label>
          <NInput v-model:value="revisionModal.form.editor" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="revisionModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitRevision">登记</NButton>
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
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.num {
  font-variant-numeric: tabular-nums;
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
.muted {
  color: var(--pv-muted);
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
.chapter-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.chapter-row {
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.chapter-title {
  font-size: 13px;
  color: var(--pv-text);
  margin-bottom: 2px;
}
.rev-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.rev-row {
  display: flex;
  gap: 10px;
  align-items: baseline;
  padding: 6px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.rev-main {
  flex: 1 1 auto;
  min-width: 0;
  color: var(--pv-text);
}
.chip-row {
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
.d-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.d-label-row label {
  margin: 0;
}
.chapter-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.row-ops {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.drawer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.proc-add {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
}
.form-grid.single {
  grid-template-columns: minmax(0, 1fr);
}
</style>

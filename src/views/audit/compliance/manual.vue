<script setup lang="ts">
// 20261226：需求追溯 FE-W15-05（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-W16-05 合规手册与制度库（制度层级、归口部门、版本、生效状态、适用范围与章节目录）。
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import PanelCard from '../components/PanelCard.vue';
import { complianceOpsApi } from '../api/compliance-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type {
  ComplianceManual,
  ManualChapter,
  ManualLevel,
  ManualQuery,
  ManualStatus
} from '../demo/ext/compliance-ops';
import {
  DepthEditModal,
  type DepthField,
  TraceDrawer,
  addTrace,
  complianceOpsState,
  traceKey,
  useC02Depth
} from '../demo/ext/depth-C02';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'ComplianceManual' });

const loading = ref(false);
const err = ref('');
const rows = ref<ComplianceManual[]>([]);
const total = ref(0);
const stats = reactive({ total: 0, effective: 0, revising: 0, repealed: 0 });

const query = reactive<ManualQuery & { keyword: string; pageNum: number; pageSize: number }>({
  level: undefined,
  status: undefined,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const LEVEL_MAP: Record<ManualLevel, string> = { BASIC: '基本制度', MEASURE: '管理办法', DETAIL: '操作细则' };
const LEVEL_OPTIONS = (Object.keys(LEVEL_MAP) as ManualLevel[]).map(v => ({ label: LEVEL_MAP[v], value: v }));

const STATUS_MAP: Record<ManualStatus, { label: string; type: 'success' | 'warning' | 'default' }> = {
  EFFECTIVE: { label: '现行有效', type: 'success' },
  REVISING: { label: '修订中', type: 'warning' },
  REPEALED: { label: '已废止', type: 'default' }
};
const STATUS_OPTIONS = (Object.keys(STATUS_MAP) as ManualStatus[]).map(v => ({ label: STATUS_MAP[v].label, value: v }));

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await complianceOpsApi.manual.page({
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

async function loadStats(): Promise<void> {
  try {
    const p = await complianceOpsApi.manual.page({ pageNum: 1, pageSize: 500 });
    stats.total = p.total;
    stats.effective = p.rows.filter(r => r.status === 'EFFECTIVE').length;
    stats.revising = p.rows.filter(r => r.status === 'REVISING').length;
    stats.repealed = p.rows.filter(r => r.status === 'REPEALED').length;
  } catch {
    /* 统计失败不阻断列表 */
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.level = undefined;
  query.status = undefined;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(async () => {
  await Promise.all([load(), loadStats()]);
});

// ---------------- 新增制度 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', level: 'MEASURE' as ManualLevel, ownerDept: '', scope: '' }
});

function openCreate(): void {
  modal.form = { name: '', level: 'MEASURE', ownerDept: '', scope: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写制度名称');
    return;
  }
  if (!modal.form.ownerDept.trim()) {
    toastError('请填写归口部门');
    return;
  }
  modal.saving = true;
  try {
    await complianceOpsApi.manual.create({ ...modal.form, chapters: [] });
    toastOk('制度已新增');
    modal.show = false;
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as ComplianceManual | null });

async function openDetail(row: ComplianceManual): Promise<void> {
  try {
    detail.item = await complianceOpsApi.manual.detail(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function revise(row: ComplianceManual): Promise<void> {
  try {
    await complianceOpsApi.manual.revise(row.id);
    toastOk('已发起修订，版本已升级');
    await Promise.all([load(), loadStats()]);
    if (detail.item && detail.item.id === row.id) await openDetail(row);
  } catch (e) {
    toastError(e);
  }
}

async function abolish(row: ComplianceManual): Promise<void> {
  try {
    await complianceOpsApi.manual.abolish(row.id);
    addTrace(traceKey('compliance-manual', row.id), '废止制度', `${row.name}（${row.version}）`);
    toastOk('制度已废止');
    await Promise.all([load(), loadStats()]);
    if (detail.item && detail.item.id === row.id) await openDetail(row);
  } catch (e) {
    toastError(e);
  }
}

async function reviseWithTrace(row: ComplianceManual): Promise<void> {
  await revise(row);
  addTrace(traceKey('compliance-manual', row.id), '发起修订', `${row.name} 版本升级`);
}

// ---------------- C02 深度：编辑/删除/导出/轨迹/章节维护 ----------------

const EXPORT_COLUMNS = [
  { title: '编号', key: 'code' },
  { title: '制度名称', key: 'name' },
  { title: '层级', format: (r: ComplianceManual) => LEVEL_MAP[r.level] },
  { title: '归口部门', key: 'ownerDept' },
  { title: '版本', key: 'version' },
  { title: '发布日期', key: 'publishDate' },
  { title: '状态', format: (r: ComplianceManual) => STATUS_MAP[r.status].label },
  { title: '适用范围', key: 'scope' },
  { title: '章节数', format: (r: ComplianceManual) => String(r.chapters.length) }
];

async function reloadAll(): Promise<void> {
  await Promise.all([load(), loadStats()]);
}

const {
  traceShow,
  traceRows,
  openTraces,
  remove: removeManual,
  exportCsvAll,
  exportWordAll,
  modalShow,
  editing,
  openEdit
} = useC02Depth<ComplianceManual>({
  entity: 'compliance-manual',
  label: '合规手册制度',
  stateList: complianceOpsState.manuals,
  baseName: '合规手册与制度台账',
  wordTitle: '合规手册与制度库台账',
  columns: EXPORT_COLUMNS,
  fetchAll: () =>
    complianceOpsApi.manual.page({
      level: query.level,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    }),
  reload: reloadAll
});

const editFields: DepthField[] = [
  { key: 'name', label: '制度名称', required: true, full: true },
  { key: 'level', label: '制度层级', type: 'select', required: true, options: LEVEL_OPTIONS },
  { key: 'ownerDept', label: '归口部门', required: true },
  { key: 'version', label: '版本号' },
  { key: 'publishDate', label: '发布日期', type: 'date' },
  { key: 'scope', label: '适用范围', type: 'textarea', full: true }
];

function saveManualEdit(form: Record<string, unknown>): void {
  const row = editing.value;
  if (!row) return;
  row.name = String(form.name || row.name);
  row.level = (form.level as ManualLevel) || row.level;
  row.ownerDept = String(form.ownerDept || '');
  row.version = String(form.version || row.version);
  row.publishDate = String(form.publishDate || row.publishDate);
  row.scope = String(form.scope || '');
  addTrace(traceKey('compliance-manual', row.id), '编辑制度信息', `更新「${row.name}」`);
  toastOk('制度信息已更新（演示内存态）');
  modalShow.value = false;
  reloadAll();
}

const newChapter = reactive({ title: '', items: '' });
const newItemMap = reactive<Record<number, string>>({});

function targetManual(): ComplianceManual | null {
  if (!detail.item) return null;
  return complianceOpsState.manuals.find(m => m.id === detail.item?.id) || null;
}

function addChapter(): void {
  const target = targetManual();
  if (!target) return;
  if (!newChapter.title.trim()) {
    toastError('请填写章节标题');
    return;
  }
  const items = newChapter.items
    .split('\n')
    .map(s => s.trim())
    .filter(Boolean);
  const chapter: ManualChapter = { title: newChapter.title.trim(), items };
  target.chapters.push(chapter);
  if (detail.item) detail.item.chapters = target.chapters;
  addTrace(traceKey('compliance-manual', target.id), '新增章节', chapter.title);
  newChapter.title = '';
  newChapter.items = '';
  toastOk('章节已新增（演示内存态）');
}

function removeChapter(idx: number): void {
  const target = targetManual();
  if (!target) return;
  const [removed] = target.chapters.splice(idx, 1);
  if (detail.item) detail.item.chapters = target.chapters;
  addTrace(traceKey('compliance-manual', target.id), '删除章节', removed?.title || String(idx));
  toastOk('章节已删除');
}

function addChapterItem(chapterIdx: number): void {
  const target = targetManual();
  if (!target) return;
  const text = (newItemMap[chapterIdx] || '').trim();
  if (!text) {
    toastError('请填写条款内容');
    return;
  }
  target.chapters[chapterIdx].items.push(text);
  if (detail.item) detail.item.chapters = target.chapters;
  newItemMap[chapterIdx] = '';
  addTrace(
    traceKey('compliance-manual', target.id),
    '新增章节条款',
    `${target.chapters[chapterIdx].title}：${text.slice(0, 30)}`
  );
}

function removeChapterItem(chapterIdx: number, itemIdx: number): void {
  const target = targetManual();
  if (!target) return;
  const [removed] = target.chapters[chapterIdx].items.splice(itemIdx, 1);
  if (detail.item) detail.item.chapters = target.chapters;
  addTrace(traceKey('compliance-manual', target.id), '删除章节条款', removed || '');
}

const columns = [
  { title: '编号', key: 'code', width: 120, render: (r: ComplianceManual) => h('span', { class: 'mono' }, r.code) },
  {
    title: '制度名称',
    key: 'name',
    minWidth: 180,
    render: (r: ComplianceManual) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name)
  },
  {
    title: '层级',
    key: 'level',
    width: 100,
    render: (r: ComplianceManual) => h(NTag, { size: 'tiny', bordered: false, type: 'info' }, () => LEVEL_MAP[r.level])
  },
  { title: '归口部门', key: 'ownerDept', width: 130, ellipsis: { tooltip: true } },
  { title: '版本', key: 'version', width: 80, render: (r: ComplianceManual) => h('span', { class: 'num' }, r.version) },
  {
    title: '发布日期',
    key: 'publishDate',
    width: 100,
    render: (r: ComplianceManual) => h('span', { class: 'num' }, r.publishDate)
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: ComplianceManual) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_MAP[r.status].type }, () => STATUS_MAP[r.status].label)
  },
  {
    title: '操作',
    key: 'ops',
    width: 330,
    fixed: 'right' as const,
    render: (r: ComplianceManual) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTraces(r.id) }, () => '轨迹')
      ];
      if (r.status !== 'REPEALED') {
        ops.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => reviseWithTrace(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '发起修订'),
              default: () => `确认对制度「${r.name}」发起修订？将生成新版本并保留原版本记录。`
            }
          )
        );
        ops.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => abolish(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '废止'),
              default: () => `确认废止制度「${r.name}」？废止后不可再发起修订。`
            }
          )
        );
      }
      ops.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => removeManual(r.id, r.code) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除制度「${r.name}」及其章节目录？仅影响演示内存数据。`
          }
        )
      );
      return h('div', { class: 'ops' }, ops);
    }
  }
];
</script>

<template>
  <AuditPage
    title="合规手册与制度库"
    desc="内部合规制度与手册的立改废台账：制度层级、归口部门、版本号、生效状态、适用范围与章节目录"
  >
    <PageAiAdvice page-key="compliance/manual" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="制度层级"
          clearable
          :options="LEVEL_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="生效状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 名称 / 归口部门 / 适用范围"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsvAll">导出 CSV</NButton>
      <NButton size="small" @click="exportWordAll">导出 Word</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增制度</NButton>
    </template>


    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">制度总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.effective }}</span>
        <span class="stat-label">现行有效</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.revising }}</span>
        <span class="stat-label">修订中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.repealed }}</span>
        <span class="stat-label">已废止</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NSpin :show="loading">
      <PanelCard title="制度清单">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ComplianceManual) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无制度文件，可新增制度并维护章节目录" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增制度</NButton>
              </template>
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

    <!-- 新增制度 -->
    <NModal v-model:show="modal.show" preset="card" title="新增制度" style="width: 640px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            制度名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>
            制度层级
            <i>*</i>
          </label>
          <NSelect v-model:value="modal.form.level" size="small" :options="LEVEL_OPTIONS" />
        </div>
        <div class="f-row">
          <label>
            归口部门
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.ownerDept" size="small" placeholder="部门" />
        </div>
        <div class="f-row span2">
          <label>适用范围</label>
          <NInput
            v-model:value="modal.form.scope"
            size="small"
            maxlength="200"
            placeholder="适用单位 / 岗位 / 人员范围"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="STATUS_MAP[detail.item.status].type">
              {{ STATUS_MAP[detail.item.status].label }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.version }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>制度层级</label>
            {{ LEVEL_MAP[detail.item.level] }}
          </div>
          <div>
            <label>归口部门</label>
            {{ detail.item.ownerDept }}
          </div>
          <div>
            <label>发布日期</label>
            {{ detail.item.publishDate }}
          </div>
        </div>

        <div class="d-block">
          <label>适用范围</label>
          <p>{{ detail.item.scope || '-' }}</p>
        </div>

        <div class="d-block">
          <label>章节目录（{{ detail.item.chapters.length }}）</label>
          <div v-if="detail.item.chapters.length" class="chapter-list">
            <div v-for="(c, ci) in detail.item.chapters" :key="ci" class="chapter">
              <div class="chapter-head">
                <div class="chapter-title">{{ c.title }}</div>
                <NPopconfirm @positive-click="removeChapter(ci)">
                  <template #trigger>
                    <NButton size="tiny" type="error" text>删除章节</NButton>
                  </template>
                  确认删除该章节及其条款？
                </NPopconfirm>
              </div>
              <ul class="chapter-items">
                <li v-for="(it, ii) in c.items" :key="ii" class="chapter-item">
                  <span>{{ it }}</span>
                  <NButton size="tiny" type="error" text @click="removeChapterItem(ci, ii)">删除</NButton>
                </li>
              </ul>
              <div class="chapter-add-item">
                <NInput
                  v-model:value="newItemMap[ci]"
                  size="tiny"
                  placeholder="新增条款，回车提交"
                  @keyup.enter="addChapterItem(ci)"
                />
                <NButton size="tiny" type="primary" @click="addChapterItem(ci)">添加</NButton>
              </div>
            </div>
          </div>
          <NEmpty v-else description="暂无章节目录，可在下方新增" size="small" />
        </div>

        <div class="chapter-add">
          <div class="sub-title">新增章节</div>
          <NInput v-model:value="newChapter.title" size="small" placeholder="章节标题，如：第三章 风险评估" />
          <NInput
            v-model:value="newChapter.items"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="条款内容，每行一条（可留空后再逐条添加）"
          />
          <NButton size="small" type="primary" block @click="addChapter">新增章节</NButton>
        </div>

        <div class="d-actions">
          <NButton size="small" @click="openEdit(detail.item)">编辑制度信息</NButton>
          <NButton size="small" @click="openTraces(detail.item.id)">操作轨迹</NButton>
          <NButton
            v-if="detail.item.status !== 'REPEALED'"
            size="small"
            type="warning"
            @click="reviseWithTrace(detail.item)"
          >
            发起修订
          </NButton>
          <NPopconfirm
            @positive-click="
              removeManual(detail.item.id, detail.item.code);
              detail.show = false;
            "
          >
            <template #trigger>
              <NButton size="small" type="error">删除制度</NButton>
            </template>
            确认删除该制度及其章节目录？仅影响演示内存数据。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <DepthEditModal
      v-model:show="modalShow"
      title="编辑制度信息"
      :fields="editFields"
      :row="editing"
      @save="saveManualEdit"
    />
    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="合规手册操作轨迹" />
  </AuditPage>
</template>

<style scoped>
.d-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.chapter-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.chapter-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.chapter-add-item {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}
.chapter-add {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 14px;
  padding: 12px;
  border: 1px dashed var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.sub-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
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
  margin-bottom: 12px;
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
  flex-wrap: wrap;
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
.chapter-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.chapter {
  padding: 12px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.chapter-title {
  color: var(--pv-text);
  font-weight: 600;
  margin-bottom: 6px;
}
.chapter-items {
  margin: 0;
  padding-left: 16px;
  color: var(--pv-text-2);
  line-height: 1.7;
}
</style>

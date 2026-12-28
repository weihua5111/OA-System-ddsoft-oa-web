<script setup lang="ts">
// 20261225-chenweihua：FE-W22-08 知识贡献激励。
// 贡献排行榜（人员 / 部门 / 贡献分 / 采纳数，纯 CSS 条）；贡献记录列表（类型 / 状态筛选分页）；
// 审核通过 / 驳回；登记贡献弹窗。数据出口：talentKnowledgeApi.contrib。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NEmpty,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { talentKnowledgeApi } from '../api/talent-knowledge-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c12Advice, downloadCsv, fileStamp, pushTrace } from '../demo/ext/depth-C12';
import type { DepthTrace } from '../demo/ext/depth-C12';
import { CONTRIB_STATUS_MAP, CONTRIB_TYPE_MAP, CONTRIB_TYPE_OPTIONS } from '../demo/ext/talent-knowledge';
import type { ContribRecord, ContribStatus, ContribType, LeaderboardRow } from '../demo/ext/talent-knowledge';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'KnowledgeContrib' });

const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const loading = ref(false);
const err = ref('');
const rows = ref<ContribRecord[]>([]);
const total = ref(0);
const leaderboard = ref<LeaderboardRow[]>([]);

const query = reactive({
  type: null as ContribType | null,
  status: null as ContribStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const statusOptions = [
  { label: '待审核', value: 'PENDING' },
  { label: '已通过', value: 'APPROVED' },
  { label: '已驳回', value: 'REJECTED' }
];

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const maxScore = computed(() => Math.max(1, ...leaderboard.value.map(r => r.score)));

function statusTagType(status: ContribStatus): 'warning' | 'success' | 'error' {
  if (status === 'APPROVED') return 'success';
  if (status === 'REJECTED') return 'error';
  return 'warning';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, board] = await Promise.all([
      talentKnowledgeApi.contrib.page({
        type: query.type,
        status: query.status,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      talentKnowledgeApi.contrib.leaderboard()
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    leaderboard.value = board || [];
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
  query.type = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 审核操作 ----------------

async function approve(item: ContribRecord): Promise<void> {
  try {
    await talentKnowledgeApi.contrib.approve(item.id);
    addTrace('审核通过贡献', `${item.code} · ${item.contributor} +${item.points} 分`);
    toastOk('已审核通过，积分计入排行榜');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function reject(item: ContribRecord): Promise<void> {
  try {
    await talentKnowledgeApi.contrib.reject(item.id);
    addTrace('驳回贡献', `${item.code} · ${item.contributor}`);
    toastOk('已驳回');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function revoke(item: ContribRecord): Promise<void> {
  try {
    await talentKnowledgeApi.contrib.revoke(item.id);
    addTrace('撤回审核通过', `${item.code} · ${item.contributor}`);
    toastOk('已撤回为待审核，排行榜积分同步重算');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function resubmit(item: ContribRecord): Promise<void> {
  try {
    await talentKnowledgeApi.contrib.resubmit(item.id);
    addTrace('驳回后重新提交', item.code);
    toastOk('已重新提交，等待审核');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function removeContrib(item: ContribRecord): Promise<void> {
  try {
    await talentKnowledgeApi.contrib.remove(item.id);
    addTrace('删除贡献记录', `${item.code} · ${item.title}`);
    toastOk('贡献记录已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportContribs(): Promise<void> {
  try {
    const page = await talentKnowledgeApi.contrib.page({ ...query, pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出记录');
      return;
    }
    downloadCsv(
      `知识贡献记录-${fileStamp()}.csv`,
      ['编号', '贡献人', '部门', '类型', '标题', '积分', '状态', '登记时间'],
      page.rows.map(c => [
        c.code,
        c.contributor,
        c.dept,
        CONTRIB_TYPE_MAP[c.type],
        c.title,
        c.points,
        CONTRIB_STATUS_MAP[c.status],
        c.createdAt
      ])
    );
    addTrace('导出贡献记录 CSV', `${page.rows.length} 条（按当前筛选全量）`);
    toastOk(`已导出 ${page.rows.length} 条贡献记录（CSV，含 BOM）`);
  } catch (e) {
    toastError(e);
  }
}

function exportBoard(): void {
  if (!leaderboard.value.length) {
    toastError('排行榜暂无数据');
    return;
  }
  downloadCsv(
    `贡献排行榜-${fileStamp()}.csv`,
    ['排名', '贡献人', '部门', '累计积分', '采纳项数'],
    leaderboard.value.map((r, i) => [i + 1, r.person, r.dept, r.score, r.adopted])
  );
  addTrace('导出贡献排行榜 CSV', `${leaderboard.value.length} 人`);
  toastOk('排行榜 CSV 已下载（含 BOM）');
}

// ---------------- 登记 / 编辑贡献 ----------------

const modal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { contributor: '', dept: '', type: 'METHOD' as ContribType, title: '', points: 10 }
});

function openRegister(): void {
  modal.id = '';
  modal.form = { contributor: '', dept: '', type: 'METHOD', title: '', points: 10 };
  modal.show = true;
}

function openEdit(item: ContribRecord): void {
  modal.id = item.id;
  modal.form = {
    contributor: item.contributor,
    dept: item.dept,
    type: item.type,
    title: item.title,
    points: item.points
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.title.trim()) {
    toastError('请填写贡献标题');
    return;
  }
  if (!modal.form.contributor.trim()) {
    toastError('请填写贡献人');
    return;
  }
  if (
    !Number.isInteger(Number(modal.form.points)) ||
    Number(modal.form.points) < 1 ||
    Number(modal.form.points) > 100
  ) {
    toastError('积分须为 1-100 的整数');
    return;
  }
  modal.saving = true;
  try {
    const cmd = { ...modal.form, points: Number(modal.form.points) };
    if (modal.id) {
      await talentKnowledgeApi.contrib.update(modal.id, cmd);
      addTrace('编辑贡献记录', modal.form.title);
      toastOk('贡献记录已更新');
    } else {
      await talentKnowledgeApi.contrib.register(cmd);
      addTrace('登记知识贡献', `${modal.form.contributor} · ${modal.form.title}`);
      toastOk('贡献已登记，等待审核（演示内存态，刷新复位）');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns: DataTableColumns<ContribRecord> = [
  { title: '编号', key: 'code', width: 120, render: (r: ContribRecord) => h('span', { class: 'mono' }, r.code) },
  { title: '贡献人', key: 'contributor', width: 100 },
  { title: '部门', key: 'dept', width: 120 },
  {
    title: '类型',
    key: 'type',
    width: 110,
    render: (r: ContribRecord) =>
      h(NTag, { size: 'tiny', bordered: false, type: 'info' }, () => CONTRIB_TYPE_MAP[r.type])
  },
  {
    title: '标题',
    key: 'title',
    minWidth: 200,
    render: (r: ContribRecord) => h('span', { class: 'ellipsis' }, r.title)
  },
  {
    title: '积分',
    key: 'points',
    width: 80,
    align: 'right',
    render: (r: ContribRecord) => h('span', { class: 'num' }, String(r.points))
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: ContribRecord) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => CONTRIB_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 300,
    render: (r: ContribRecord) => {
      const btns: ReturnType<typeof h>[] = [];
      if (r.status === 'PENDING') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => approve(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '通过'),
              default: () => `确认审核通过贡献「${r.title}」？通过后积分计入贡献人排行榜。`
            }
          )
        );
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => reject(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '驳回'),
              default: () => `确认驳回贡献「${r.title}」？`
            }
          )
        );
        btns.push(h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'));
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => removeContrib(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
              default: () => `确认删除贡献「${r.title}」？`
            }
          )
        );
      } else if (r.status === 'APPROVED') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => revoke(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '撤回审核'),
              default: () => '撤回后记录回到待审核，已计入的排行榜积分将同步移除，确认？'
            }
          )
        );
      } else {
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => resubmit(r) }, () => '重新提交')
        );
        btns.push(h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'));
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => removeContrib(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
              default: () => `确认删除已驳回贡献「${r.title}」？`
            }
          )
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];
</script>

<template>
  <AuditPage
    title="知识贡献激励"
    desc="审计案例、法规解读、模型与方法等知识贡献的排行榜、积分审核与采纳情况（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <AiAdvice :advice="c12Advice('knowledge/contrib')" page-key="knowledge/contrib" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="贡献类型"
          clearable
          :options="CONTRIB_TYPE_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="审核状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="标题 / 贡献人 / 部门"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportBoard">导出排行榜</NButton>
      <NButton size="small" @click="exportContribs">导出记录 CSV</NButton>
      <NButton size="small" type="primary" @click="openRegister">登记贡献</NButton>
    </template>

    <PanelCard title="操作轨迹（当前会话，演示态刷新复位）" class="trace-panel">
      <NEmpty v-if="!traces.length" description="暂无操作轨迹" size="small" />
      <div v-for="(t, i) in traces" :key="i" class="trace-list">
        <div class="trace-item">
          <span class="trace-at">{{ t.at }}</span>
          <span class="trace-action">{{ t.action }}</span>
          <span class="trace-note">{{ t.note }}</span>
          <span class="trace-op">{{ t.operator }}</span>
        </div>
      </div>
    </PanelCard>

    <PanelCard title="贡献排行榜" :extra="`共 ${leaderboard.length} 人参与贡献`">
      <NSpin :show="loading">
        <div v-if="leaderboard.length" class="board">
          <div v-for="(row, i) in leaderboard" :key="row.person" class="board-row">
            <span class="rank">{{ i + 1 }}</span>
            <div class="board-main">
              <div class="board-head">
                <span class="board-name">{{ row.person }}</span>
                <span class="board-dept">{{ row.dept }}</span>
              </div>
              <div class="bar">
                <div class="bar-fill" :style="{ width: `${Math.round((row.score / maxScore) * 100)}%` }"></div>
              </div>
            </div>
            <div class="board-meta">
              <span class="score">{{ row.score }} 分</span>
              <span class="adopt">采纳 {{ row.adopted }} 项</span>
            </div>
          </div>
        </div>
        <div v-else><NEmpty description="暂无贡献数据" size="small" /></div>
      </NSpin>
    </PanelCard>

    <PanelCard title="贡献记录" extra="已通过贡献计入个人积分">
      <div v-if="err" class="err">
        加载失败：{{ err }}
        <NButton size="tiny" type="primary" @click="load">重试</NButton>
      </div>

      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ContribRecord) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无贡献记录" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openRegister">登记贡献</NButton>
              </template>
            </NEmpty>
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

    <!-- 登记 / 编辑贡献弹窗 -->
    <NDrawer v-model:show="modal.show" :width="520" placement="right">
      <NDrawerContent :title="modal.id ? '编辑贡献记录' : '登记知识贡献'" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>
              贡献人
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.contributor" size="small" maxlength="30" placeholder="姓名" />
          </div>
          <div class="f-row">
            <label>部门</label>
            <NInput v-model:value="modal.form.dept" size="small" maxlength="50" placeholder="如：审计一部" />
          </div>
          <div class="f-row">
            <label>贡献类型</label>
            <NSelect v-model:value="modal.form.type" size="small" :options="CONTRIB_TYPE_OPTIONS" />
          </div>
          <div class="f-row">
            <label>积分</label>
            <NInputNumber
              v-model:value="modal.form.points"
              size="small"
              :min="1"
              :max="100"
              :show-button="false"
              style="width: 100%"
            />
          </div>
          <div class="f-row span2">
            <label>
              贡献标题
              <i>*</i>
            </label>
            <NInput
              v-model:value="modal.form.title"
              size="small"
              maxlength="100"
              show-count
              placeholder="案例 / 解读 / 模型 / 方法名称"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">
              {{ modal.id ? '保存修改' : '提交审核' }}
            </NButton>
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
  margin-bottom: 12px;
}
.board {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.board-row {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) 120px;
  align-items: center;
  gap: 12px;
}
.rank {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.board-main {
  min-width: 0;
}
.board-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 6px;
}
.board-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.board-dept {
  font-size: 11px;
  color: var(--pv-muted);
}
.bar {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.board-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}
.score {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.adopt {
  font-size: 11px;
  color: var(--pv-muted);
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
  max-width: 280px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.muted),
.muted {
  font-size: 12px;
  color: var(--pv-muted);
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
  margin-bottom: 12px;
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
.muted {
  font-size: 12px;
  color: var(--pv-muted);
}
.trace-panel {
  margin-bottom: 12px;
}
.trace-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-item {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.trace-at {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: var(--pv-muted);
}
.trace-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trace-note {
  flex: 1;
  min-width: 120px;
}
.trace-op {
  color: var(--pv-muted);
}
</style>

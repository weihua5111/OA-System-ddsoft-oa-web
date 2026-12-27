<script setup lang="ts">
// 20261225-chenweihua：FE-W16-04 举报（吹哨）管理（渠道、对象、事项分类、保密等级、核查状态；敏感字段脱敏）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { complianceOpsApi } from '../api/compliance-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { Whistle, WhistleChannel, WhistleQuery, WhistleSecrecy, WhistleStatus } from '../demo/ext/compliance-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'ComplianceWhistle' });

const router = useRouter();

const loading = ref(false);
const err = ref('');
const rows = ref<Whistle[]>([]);
const total = ref(0);
const stats = reactive({ total: 0, pending: 0, investigating: 0, filed: 0 });

const query = reactive<WhistleQuery & { keyword: string; pageNum: number; pageSize: number }>({
  channel: undefined,
  status: undefined,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const CHANNEL_MAP: Record<WhistleChannel, string> = {
  HOTLINE: '热线',
  EMAIL: '邮箱',
  MAILBOX: '信箱',
  ONLINE: '线上平台'
};
const CHANNEL_OPTIONS = (Object.keys(CHANNEL_MAP) as WhistleChannel[]).map(v => ({ label: CHANNEL_MAP[v], value: v }));

const STATUS_MAP: Record<WhistleStatus, { label: string; type: 'default' | 'info' | 'warning' | 'success' | 'error' }> =
  {
    PENDING: { label: '待受理', type: 'default' },
    ACCEPTED: { label: '已受理', type: 'info' },
    INVESTIGATING: { label: '核查中', type: 'warning' },
    FEEDBACK: { label: '已反馈', type: 'success' },
    FILED: { label: '已转立案', type: 'success' },
    REJECTED: { label: '不予受理', type: 'error' }
  };
const STATUS_OPTIONS = (Object.keys(STATUS_MAP) as WhistleStatus[]).map(v => ({
  label: STATUS_MAP[v].label,
  value: v
}));

const SECRECY_MAP: Record<WhistleSecrecy, string> = { PUBLIC: '公开', CONFIDENTIAL: '保密', SECRET: '机密' };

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
    const page = await complianceOpsApi.whistle.page({
      channel: query.channel,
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
    const p = await complianceOpsApi.whistle.page({ pageNum: 1, pageSize: 500 });
    stats.total = p.total;
    stats.pending = p.rows.filter(r => r.status === 'PENDING').length;
    stats.investigating = p.rows.filter(r => r.status === 'INVESTIGATING' || r.status === 'ACCEPTED').length;
    stats.filed = p.rows.filter(r => r.status === 'FILED').length;
  } catch {
    /* 统计失败不阻断列表 */
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.channel = undefined;
  query.status = undefined;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(async () => {
  await Promise.all([load(), loadStats()]);
});

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as Whistle | null });

async function openDetail(row: Whistle): Promise<void> {
  try {
    detail.item = await complianceOpsApi.whistle.detail(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 受理 / 不予受理 / 转案 ----------------

const acceptModal = reactive({ show: false, saving: false, currentId: '', dept: '' });
const rejectModal = reactive({ show: false, saving: false, currentId: '', note: '' });
const transferModal = reactive({ show: false, saving: false, currentId: '', summary: '' });

function openAccept(row: Whistle): void {
  acceptModal.currentId = row.id;
  acceptModal.dept = row.dept;
  acceptModal.show = true;
}

async function submitAccept(): Promise<void> {
  if (!acceptModal.dept.trim()) {
    toastError('请填写承办部门 / 联络人');
    return;
  }
  acceptModal.saving = true;
  try {
    await complianceOpsApi.whistle.accept(acceptModal.currentId, acceptModal.dept);
    toastOk('举报已受理');
    acceptModal.show = false;
    await Promise.all([load(), loadStats()]);
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  } finally {
    acceptModal.saving = false;
  }
}

function openReject(row: Whistle): void {
  rejectModal.currentId = row.id;
  rejectModal.note = '';
  rejectModal.show = true;
}

async function submitReject(): Promise<void> {
  if (!rejectModal.note.trim()) {
    toastError('请填写不予受理理由');
    return;
  }
  rejectModal.saving = true;
  try {
    await complianceOpsApi.whistle.reject(rejectModal.currentId, rejectModal.note);
    toastOk('已标记不予受理');
    rejectModal.show = false;
    await Promise.all([load(), loadStats()]);
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  } finally {
    rejectModal.saving = false;
  }
}

function openTransfer(row: Whistle): void {
  transferModal.currentId = row.id;
  transferModal.summary = '';
  transferModal.show = true;
}

async function submitTransfer(): Promise<void> {
  if (!transferModal.summary.trim()) {
    toastError('请填写转案摘要');
    return;
  }
  transferModal.saving = true;
  try {
    const caseCode = await complianceOpsApi.whistle.transfer(transferModal.currentId, transferModal.summary);
    toastOk(`已转立案：${caseCode}`);
    transferModal.show = false;
    await Promise.all([load(), loadStats()]);
    router.push('/audit/compliance/case');
  } catch (e) {
    toastError(e);
  } finally {
    transferModal.saving = false;
  }
}

function goCase(): void {
  router.push('/audit/compliance/case');
}

function secrecyType(secrecy: WhistleSecrecy): 'error' | 'warning' | 'default' {
  if (secrecy === 'SECRET') return 'error';
  if (secrecy === 'CONFIDENTIAL') return 'warning';
  return 'default';
}

const columns = [
  { title: '编号', key: 'code', width: 120, render: (r: Whistle) => h('span', { class: 'mono' }, r.code) },
  {
    title: '举报对象',
    key: 'targetObject',
    minWidth: 180,
    render: (r: Whistle) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.targetObject),
        h('div', { class: 'cell-sub' }, `举报人：${r.reporter}`)
      ])
  },
  { title: '事项分类', key: 'category', width: 140, ellipsis: { tooltip: true } },
  { title: '渠道', key: 'channel', width: 100, render: (r: Whistle) => CHANNEL_MAP[r.channel] },
  {
    title: '受理日期',
    key: 'acceptDate',
    width: 96,
    render: (r: Whistle) => h('span', { class: 'num' }, r.acceptDate)
  },
  {
    title: '保密等级',
    key: 'secrecy',
    width: 90,
    render: (r: Whistle) =>
      h(NTag, { size: 'tiny', bordered: false, type: secrecyType(r.secrecy) }, () => SECRECY_MAP[r.secrecy])
  },
  {
    title: '核查状态',
    key: 'status',
    width: 100,
    render: (r: Whistle) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_MAP[r.status].type }, () => STATUS_MAP[r.status].label)
  },
  {
    title: '操作',
    key: 'ops',
    width: 210,
    render: (r: Whistle) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
      ];
      if (r.status === 'PENDING') {
        ops.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openAccept(r) }, () => '受理'),
          h(NButton, { text: true, type: 'error', size: 'tiny', onClick: () => openReject(r) }, () => '不予受理')
        );
      }
      if (r.status !== 'FILED' && r.status !== 'REJECTED') {
        ops.push(
          h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openTransfer(r) }, () => '转案')
        );
      }
      return h('div', { class: 'ops' }, ops);
    }
  }
];
</script>

<template>
  <AuditPage
    title="举报（吹哨）管理"
    desc="内外部举报线索受理、保密核查与转案跟踪；举报人信息按匿名 / 代号脱敏展示，仅授权角色可见明细"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.channel"
          size="small"
          placeholder="举报渠道"
          clearable
          :options="CHANNEL_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="核查状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 对象 / 事项分类 / 承办部门"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">举报总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.pending }}</span>
        <span class="stat-label">待受理</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.investigating }}</span>
        <span class="stat-label">受理 / 核查中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.filed }}</span>
        <span class="stat-label">已转立案</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NSpin :show="loading">
      <PanelCard title="举报线索清单">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: Whistle) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无举报线索" size="small" />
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

    <!-- 受理 -->
    <NModal v-model:show="acceptModal.show" preset="card" title="受理举报" style="width: 560px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            承办部门
            <i>*</i>
          </label>
          <NInput v-model:value="acceptModal.dept" size="small" placeholder="承办部门 / 联络人" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="acceptModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="acceptModal.saving" @click="submitAccept">确认受理</NButton>
        </div>
      </template>
    </NModal>

    <!-- 不予受理 -->
    <NModal v-model:show="rejectModal.show" preset="card" title="不予受理" style="width: 560px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            不予受理理由
            <i>*</i>
          </label>
          <NInput v-model:value="rejectModal.note" type="textarea" size="small" :rows="3" maxlength="300" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="rejectModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="rejectModal.saving" @click="submitReject">确认</NButton>
        </div>
      </template>
    </NModal>

    <!-- 转案 -->
    <NModal v-model:show="transferModal.show" preset="card" title="转立案" style="width: 560px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>转案说明</label>
          <NInput
            v-model:value="transferModal.summary"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="300"
            placeholder="默认沿用举报事项摘要，可补充立案要点"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="transferModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="transferModal.saving" @click="submitTransfer">
            生成案件并跳转
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.targetObject }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="STATUS_MAP[detail.item.status].type">
              {{ STATUS_MAP[detail.item.status].label }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ CHANNEL_MAP[detail.item.channel] }}渠道</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>举报对象</label>
            {{ detail.item.targetObject }}
          </div>
          <div>
            <label>事项分类</label>
            {{ detail.item.category }}
          </div>
          <div>
            <label>举报人</label>
            {{ detail.item.reporter }}
          </div>
        </div>

        <div class="d-block">
          <label>举报事项</label>
          <p>{{ detail.item.matter }}</p>
        </div>

        <div class="d-grid">
          <div>
            <label>承办部门</label>
            {{ detail.item.dept }}
          </div>
          <div>
            <label>受理日期</label>
            {{ detail.item.acceptDate }}
          </div>
          <div>
            <label>保密等级</label>
            {{ SECRECY_MAP[detail.item.secrecy] }}
          </div>
        </div>

        <div class="d-block">
          <label>关联跳转</label>
          <div class="rel-links">
            <NButton v-if="detail.item.linkedCaseCode" text type="primary" size="tiny" @click="goCase">
              关联案件 {{ detail.item.linkedCaseCode }}
            </NButton>
            <NButton v-else text type="primary" size="tiny" @click="goCase">查看案件台账</NButton>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.cell-sub) {
  margin-top: 2px;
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
.rel-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>

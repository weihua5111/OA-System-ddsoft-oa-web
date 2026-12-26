<script setup lang="ts">
// 20261225-chenweihua：FE-W23-01 董事会审计包。
// 审计包列表（期次/会议日期/材料数/状态，状态与关键词筛选 + 分页）；详情抽屉展示材料清单与编制说明；
// 新建审计包弹窗；材料齐备后提交。数据出口：boardCoreApi.pack。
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
import { boardCoreApi } from '../api/board-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { PACK_STATUS_MAP, PACK_STATUS_OPTIONS } from '../demo/ext/board-core';
import type { AuditPack, PackStatus } from '../demo/ext/board-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';

defineOptions({ name: 'AuditBoardPack' });

const loading = ref(false);
const err = ref('');
const rows = ref<AuditPack[]>([]);
const total = ref(0);

const query = reactive({
  status: null as PackStatus | null,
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

function packTagType(status: PackStatus): 'default' | 'info' | 'success' | 'warning' {
  if (status === 'SUBMITTED') return 'success';
  if (status === 'PENDING') return 'info';
  return 'warning';
}

const columns = [
  { title: '期次', key: 'no', width: 110, render: (r: AuditPack) => h('span', { class: 'mono' }, r.no) },
  {
    title: '审计包名称',
    key: 'title',
    minWidth: 180,
    render: (r: AuditPack) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.title)
  },
  { title: '覆盖范围', key: 'scope', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '会议日期',
    key: 'meetingDate',
    width: 130,
    render: (r: AuditPack) => h('span', { class: 'num' }, r.meetingDate)
  },
  {
    title: '材料数',
    key: 'materialCount',
    width: 90,
    render: (r: AuditPack) => h('span', { class: 'num' }, String(r.materials.length))
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: AuditPack) =>
      h(NTag, { size: 'tiny', bordered: false, type: packTagType(r.status) }, () => PACK_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (r: AuditPack) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(
          NPopconfirm,
          { disabled: r.status === 'SUBMITTED', onPositiveClick: () => submitPack(r) },
          {
            trigger: () =>
              h(
                NButton,
                { text: true, type: 'success', size: 'tiny', disabled: r.status === 'SUBMITTED' },
                () => '提交'
              ),
            default: () => '确认提交该审计包？材料须全部就绪。'
          }
        )
      ])
  }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const p = await boardCoreApi.pack.page({
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = p.rows;
    total.value = p.total;
    if (!p.rows.length && p.total > 0 && query.pageNum > 1) {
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
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as AuditPack | null });

async function openDetail(item: AuditPack): Promise<void> {
  try {
    detail.item = await boardCoreApi.pack.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新建弹窗 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { title: '', meetingDate: '2027-01-31', scope: '', summary: '' }
});

function openCreate(): void {
  modal.form = { title: '', meetingDate: '2027-01-31', scope: '', summary: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.title.trim()) {
    toastError('请填写审计包名称');
    return;
  }
  modal.saving = true;
  try {
    await boardCoreApi.pack.create(modal.form);
    toastOk('审计包已创建，处于编制中');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function submitPack(item: AuditPack): Promise<void> {
  try {
    await boardCoreApi.pack.submit(item.id);
    toastOk('审计包已提交');
    await load();
  } catch (e) {
    toastError(e);
  }
}
</script>

<template>
  <AuditPage title="董事会审计包" desc="提交董事会审议的审计材料包：审计报告、问题清单、整改情况与风险提示的归集与流转">
    <PageAiAdvice page-key="board/pack" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="PACK_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="期次 / 名称 / 覆盖范围"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建审计包</NButton>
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
          :row-key="(r: AuditPack) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无审计包" size="small" />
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
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="packTagType(detail.item.status)">
              {{ PACK_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.no }}</span>
            <span>会议日期：{{ detail.item.meetingDate }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>覆盖范围</label>
            {{ detail.item.scope }}
          </div>
          <div>
            <label>编制日期</label>
            {{ detail.item.createdAt }}
          </div>
          <div>
            <label>提交时间</label>
            {{ detail.item.submittedAt || '尚未提交' }}
          </div>
        </div>

        <div class="d-block">
          <label>编制说明</label>
          <p>{{ detail.item.summary || '-' }}</p>
        </div>

        <div class="d-block">
          <label>材料清单（{{ detail.item.materials.length }}）</label>
          <div v-for="m in detail.item.materials" :key="m.kind + m.title" class="material-row">
            <div class="material-top">
              <span class="material-kind">{{ m.kind }}</span>
              <NTag size="tiny" :bordered="false" :type="m.ready ? 'success' : 'warning'">
                {{ m.ready ? '已就绪' : '待补充' }}
              </NTag>
            </div>
            <div class="material-title">{{ m.title }}</div>
            <div class="material-time">更新于 {{ m.updatedAt }}</div>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建审计包 -->
    <NModal v-model:show="modal.show" preset="card" title="新建审计包" :style="{ width: '560px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            审计包名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.title" size="small" maxlength="80" />
        </div>
        <div class="f-row">
          <label>会议日期</label>
          <NInput v-model:value="modal.form.meetingDate" size="small" placeholder="2027-01-31" />
        </div>
        <div class="f-row">
          <label>覆盖范围</label>
          <NInput v-model:value="modal.form.scope" size="small" placeholder="集团本部及二级单位" />
        </div>
        <div class="f-row span2">
          <label>编制说明</label>
          <NInput v-model:value="modal.form.summary" type="textarea" size="small" :rows="3" />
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
  flex-wrap: wrap;
  align-items: center;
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
.material-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.material-row:last-child {
  border-bottom: 0;
}
.material-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.material-kind {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.material-title {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-text);
}
.material-time {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
</style>

<script setup lang="ts">
// 20261225-chenweihua：FE-W31-13 GRC 文化活动。
// 活动列表（类型 / 状态 + 分页）+ 详情抽屉 + 登记活动弹窗 + 活动归档 / 发布操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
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
import AuditPage from '../components/AuditPage.vue';
import { grcArchExtendApi } from '../api/grc-arch-extend-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ActivityStatus, ActivityType, CultureActivity } from '../demo/ext/grc-arch-extend';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  ACTIVITY_STATUS_MAP,
  ACTIVITY_STATUS_OPTIONS,
  ACTIVITY_TYPE_MAP,
  ACTIVITY_TYPE_OPTIONS
} from '../demo/ext/grc-arch-extend';

defineOptions({ name: 'AuditGrcCultureActivity' });

const loading = ref(false);
const err = ref('');
const rows = ref<CultureActivity[]>([]);
const total = ref(0);

const query = reactive({
  type: null as ActivityType | null,
  status: null as ActivityStatus | null,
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

const typeTag: Record<ActivityType, 'info' | 'success' | 'warning' | 'default'> = {
  TRAINING: 'info',
  CONTEST: 'success',
  SEMINAR: 'warning',
  ESSAY: 'default'
};
const statusTag: Record<ActivityStatus, 'warning' | 'success' | 'default'> = {
  PLANNED: 'warning',
  HELD: 'success',
  ARCHIVED: 'default'
};

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await grcArchExtendApi.activity.page({
      type: query.type || undefined,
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
  query.type = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(load);

// ---------------- 详情抽屉 ----------------

const detailShow = ref(false);
const detail = ref<CultureActivity | null>(null);

async function openDetail(item: CultureActivity): Promise<void> {
  try {
    detail.value = await grcArchExtendApi.activity.detail(item.id);
    detailShow.value = true;
  } catch (e) {
    toastError(e);
  }
}

async function changeStatus(item: CultureActivity, status: ActivityStatus): Promise<void> {
  try {
    await grcArchExtendApi.activity.archive(item.id, status);
    toastOk(status === 'ARCHIVED' ? '活动已归档' : '活动已标记为已开展');
    await load();
    if (detail.value) detail.value = await grcArchExtendApi.activity.detail(detail.value.id);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 登记活动 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', type: 'TRAINING' as ActivityType, date: '', organizer: '', desc: '' }
});

function openCreate(): void {
  modal.form = {
    name: '',
    type: 'TRAINING',
    date: dayjs().format('YYYY-MM-DD'),
    organizer: '内控合规部',
    desc: ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写活动名称');
    return;
  }
  if (!modal.form.date) {
    toastError('请选择活动日期');
    return;
  }
  modal.saving = true;
  try {
    await grcArchExtendApi.activity.create({
      name: modal.form.name.trim(),
      type: modal.form.type,
      date: modal.form.date,
      organizer: modal.form.organizer.trim(),
      desc: modal.form.desc.trim()
    });
    toastOk('活动已登记');
    modal.show = false;
    search();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 90, render: (item: CultureActivity) => h('span', { class: 'mono' }, item.code) },
  {
    title: '活动名称',
    key: 'name',
    minWidth: 180,
    render: (item: CultureActivity) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(item) }, () => item.name)
  },
  {
    title: '类型',
    key: 'type',
    width: 100,
    render: (item: CultureActivity) =>
      h(NTag, { size: 'small', bordered: false, type: typeTag[item.type] }, () => ACTIVITY_TYPE_MAP[item.type])
  },
  { title: '时间', key: 'date', width: 110 },
  {
    title: '参与人数',
    key: 'participants',
    width: 90,
    render: (item: CultureActivity) => h('span', { class: 'num' }, item.participants || '—')
  },
  {
    title: '满意度',
    key: 'satisfaction',
    width: 90,
    render: (item: CultureActivity) =>
      item.satisfaction > 0
        ? h('span', { class: 'num' }, `${item.satisfaction}%`)
        : h('span', { class: 'empty-inline' }, '—')
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (item: CultureActivity) =>
      h(NTag, { size: 'small', bordered: false, type: statusTag[item.status] }, () => ACTIVITY_STATUS_MAP[item.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (item: CultureActivity) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情')
      ];
      if (item.status === 'PLANNED') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => changeStatus(item, 'HELD') },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '发布'),
              default: () => '确认发布该活动并标记为已开展？'
            }
          )
        );
      }
      if (item.status !== 'ARCHIVED') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => changeStatus(item, 'ARCHIVED') },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '归档'),
              default: () => '确认归档该活动？归档后不可再变更状态。'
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
  <AuditPage title="GRC 文化活动" desc="风险合规培训、竞赛、宣讲与征稿活动的组织、参与与满意度跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="活动类型"
          clearable
          :options="ACTIVITY_TYPE_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="ACTIVITY_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="活动名 / 组织方"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记活动</NButton>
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
          :row-key="(r: CultureActivity) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无文化活动" size="small" />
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

    <NDrawer v-model:show="detailShow" :width="560" placement="right">
      <NDrawerContent v-if="detail" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="typeTag[detail.type]">
              {{ ACTIVITY_TYPE_MAP[detail.type] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTag[detail.status]">
              {{ ACTIVITY_STATUS_MAP[detail.status] }}
            </NTag>
            <span>{{ detail.date }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>组织方</label>
            {{ detail.organizer }}
          </div>
          <div>
            <label>参与人数</label>
            {{ detail.participants || '—' }}
          </div>
          <div>
            <label>满意度</label>
            {{ detail.satisfaction > 0 ? `${detail.satisfaction}%` : '—' }}
          </div>
        </div>

        <div class="d-block">
          <label>活动说明</label>
          <p>{{ detail.desc || '—' }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="modal.show" preset="card" :style="{ width: '520px' }" title="登记文化活动">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            活动名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="80" />
        </div>
        <div class="f-row">
          <label>
            类型
            <i>*</i>
          </label>
          <NSelect v-model:value="modal.form.type" size="small" :options="ACTIVITY_TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>活动日期</label>
          <NDatePicker
            v-model:formatted-value="modal.form.date"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            clearable
            placeholder="请选择活动日期"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>组织方</label>
          <NInput v-model:value="modal.form.organizer" size="small" />
        </div>
        <div class="f-row span2">
          <label>活动说明</label>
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
.num {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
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
  line-height: 1.6;
  white-space: pre-wrap;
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

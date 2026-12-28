<script setup lang="ts">
// 20261225-chenweihua：FE-W30-04 授权体系。
// 授权事项清单（层级 / 审批人 / 金额上限 / 期限 / 状态；层级 + 状态 + 关键词筛选 + 分页）+
// 超授权预警记录 + 详情抽屉 + 新增授权弹窗 + 变更 / 收回操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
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
import type { Authority, AuthorityLevel, AuthorityOverrun, AuthorityStatus } from '../demo/ext/grc-core-main';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const todayStr = (): string => dayjs().format('YYYY-MM-DD');

defineOptions({ name: 'AuditGrcAuthority' });

const LEVEL_MAP: Record<AuthorityLevel, string> = {
  BOARD: '董事会',
  GM: '总经理',
  DEPT: '部门'
};
const LEVEL_OPTIONS = (Object.keys(LEVEL_MAP) as AuthorityLevel[]).map(k => ({ label: LEVEL_MAP[k], value: k }));
const STATUS_MAP: Record<AuthorityStatus, string> = {
  ACTIVE: '生效中',
  EXPIRED: '已过期',
  REVOKED: '已收回'
};
const STATUS_OPTIONS = (Object.keys(STATUS_MAP) as AuthorityStatus[]).map(k => ({ label: STATUS_MAP[k], value: k }));
const levelTag = (l: AuthorityLevel): 'primary' | 'warning' | 'info' => {
  if (l === 'BOARD') return 'primary';
  if (l === 'GM') return 'warning';
  return 'info';
};
const statusTag = (s: AuthorityStatus): 'success' | 'error' | 'default' => {
  if (s === 'ACTIVE') return 'success';
  if (s === 'REVOKED') return 'error';
  return 'default';
};

interface OverrunRow {
  date: string;
  item: string;
  amount: number;
  approver: string;
  reason: string;
  code?: string;
}

const loading = ref(false);
const err = ref('');
const rows = ref<Authority[]>([]);
const total = ref(0);
const overruns = ref<OverrunRow[]>([]);

const query = reactive({
  level: null as AuthorityLevel | null,
  status: null as AuthorityStatus | null,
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

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, over] = await Promise.all([
      grcMainApi.authority.page({
        level: query.level || undefined,
        status: query.status || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      grcMainApi.authority.overruns()
    ]);
    const mergedPage = overlayPage('c01-authority', page.rows || [], page.total || 0);
    rows.value = mergedPage.rows;
    total.value = mergedPage.total;
    overruns.value = (over || []) as OverrunRow[];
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

const detail = reactive({ show: false, item: null as Authority | null });

const modal = reactive({
  show: false,
  saving: false,
  editId: '',
  form: {
    item: '',
    level: 'DEPT' as AuthorityLevel,
    approver: '',
    amountLimit: 0,
    scope: '',
    startDate: '',
    endDate: ''
  }
});

async function openDetail(item: Authority): Promise<void> {
  try {
    const fetched = await grcMainApi.authority.detail(item.id);
    const [merged] = overlayList('c01-authority', [fetched]);
    detail.item = merged ?? fetched;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function revoke(item: Authority): Promise<void> {
  try {
    await grcMainApi.authority.revoke(item.id);
    addTrace(traceScope('grc-authority', item.id), '收回授权', `${item.code} ${item.item}`);
    toastOk('授权已收回并留痕');
    if (detail.item?.id === item.id) await openDetail(item);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 编辑 / 删除 / 导出 ----------------

function openEdit(item: Authority): void {
  modal.editId = item.id;
  modal.form = {
    item: item.item,
    level: item.level,
    approver: item.approver,
    amountLimit: item.amountLimit,
    scope: item.scope,
    startDate: item.startDate,
    endDate: item.endDate
  };
  modal.show = true;
}

async function removeAuthority(item: Authority): Promise<void> {
  overlayRemove('c01-authority', item.id);
  addTrace(traceScope('grc-authority', item.id), '删除授权事项', `${item.code} ${item.item}`);
  toastOk('授权事项已删除（演示内存态，刷新复位）');
  if (detail.item?.id === item.id) detail.show = false;
  await load();
}

const exportColumns: C01Column<Authority>[] = [
  { title: '编号', key: 'code' },
  { title: '授权事项', key: 'item' },
  { title: '授权层级', key: 'level', format: a => LEVEL_MAP[a.level] },
  { title: '审批人', key: 'approver' },
  { title: '金额上限(万元)', key: 'amountLimit' },
  { title: '授权范围', key: 'scope' },
  { title: '开始日期', key: 'startDate' },
  { title: '截止日期', key: 'endDate' },
  { title: '状态', key: 'status', format: a => STATUS_MAP[a.status] }
];

async function exportAuthorities(): Promise<void> {
  try {
    const page = await grcMainApi.authority.page({
      level: query.level || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const exportRows = overlayList('c01-authority', page.rows || []);
    const count = exportCsv(`授权体系台账-${fileStamp()}`, exportColumns, exportRows);
    addTrace(traceScope('grc-authority', '*'), '导出授权台账 CSV', `导出 ${count} 条`);
    toastOk(`已按当前筛选导出 ${count} 条授权（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

async function exportOverruns(): Promise<void> {
  const columns: C01Column<OverrunRow>[] = [
    { title: '日期', key: 'date' },
    { title: '授权事项', key: 'item' },
    { title: '超授权金额(万元)', key: 'amount' },
    { title: '审批人', key: 'approver' },
    { title: '原因', key: 'reason' }
  ];
  const count = exportCsv(`超授权预警记录-${fileStamp()}`, columns, overruns.value);
  toastOk(`已导出 ${count} 条预警记录（CSV）`);
}

// ---------------- 超授权记录子表维护 ----------------

const overrunModal = reactive({
  show: false,
  form: { date: todayStr(), item: '', amount: 0, approver: '', reason: '' }
});

function openOverrunCreate(): void {
  overrunModal.form = { date: todayStr(), item: detail.item?.item ?? '', amount: 0, approver: '', reason: '' };
  overrunModal.show = true;
}

function persistAuthority(): void {
  if (!detail.item) return;
  overlayUpsert('c01-authority', detail.item, true);
}

function submitOverrun(): void {
  const item = detail.item;
  if (!item) return;
  const f = overrunModal.form;
  if (!f.item.trim()) {
    toastError('请填写授权事项');
    return;
  }
  if (!Number.isFinite(Number(f.amount)) || Number(f.amount) <= 0) {
    toastError('超授权金额须为大于 0 的数字（万元）');
    return;
  }
  if (!f.approver.trim()) {
    toastError('请填写审批人');
    return;
  }
  if (!f.reason.trim()) {
    toastError('请填写超授权原因');
    return;
  }
  const record: AuthorityOverrun = {
    date: f.date,
    item: f.item.trim(),
    amount: Number(f.amount),
    approver: f.approver.trim(),
    reason: f.reason.trim()
  };
  item.overruns.unshift(record);
  persistAuthority();
  addTrace(
    traceScope('grc-authority', item.id),
    '登记超授权记录',
    `${record.date} ${record.item} 超 ${record.amount} 万元`
  );
  overrunModal.show = false;
  toastOk('预警记录已登记并留痕');
}

function removeOverrun(index: number): void {
  const item = detail.item;
  if (!item) return;
  const [removed] = item.overruns.splice(index, 1);
  persistAuthority();
  addTrace(traceScope('grc-authority', item.id), '删除超授权记录', removed?.item ?? '');
  toastOk('预警记录已删除');
}

// ---------------- 续期 ----------------

const renew = reactive({ show: false, saving: false, id: '', endDate: '' });

function openRenew(item: Authority): void {
  renew.id = item.id;
  renew.endDate = item.endDate;
  renew.show = true;
}

async function submitRenew(): Promise<void> {
  if (!renew.endDate) {
    toastError('请选择授权截止日期');
    return;
  }
  if (dayjs(renew.endDate).isBefore(dayjs(), 'day')) {
    toastError('续期截止日期不能早于今天');
    return;
  }
  renew.saving = true;
  try {
    await grcMainApi.authority.renew(renew.id, renew.endDate);
    addTrace(traceScope('grc-authority', renew.id), '授权续期', `新截止日期 ${renew.endDate}`);
    toastOk('授权已续期并留痕');
    renew.show = false;
    if (detail.item?.id === renew.id) await openDetail(detail.item);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    renew.saving = false;
  }
}

// ---------------- 新增 / 编辑授权 ----------------

function openCreate(): void {
  modal.editId = '';
  modal.form = {
    item: '',
    level: 'DEPT',
    approver: '',
    amountLimit: 0,
    scope: '',
    startDate: todayStr(),
    endDate: ''
  };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = modal.form;
  if (!f.item.trim()) {
    toastError('请填写授权事项');
    return;
  }
  if (!f.approver.trim()) {
    toastError('请填写审批人');
    return;
  }
  const amount = Number(f.amountLimit);
  if (!Number.isFinite(amount) || amount < 0) {
    toastError('金额上限须为不小于 0 的数字（万元）');
    return;
  }
  if (!f.startDate) {
    toastError('请选择授权开始日期');
    return;
  }
  if (!f.endDate) {
    toastError('请选择授权截止日期');
    return;
  }
  if (dayjs(f.endDate).isBefore(dayjs(f.startDate), 'day')) {
    toastError('授权截止日期不能早于开始日期');
    return;
  }
  modal.saving = true;
  try {
    if (modal.editId) {
      const origin = rows.value.find(a => a.id === modal.editId) ?? detail.item;
      if (!origin) throw new Error('授权事项不存在或已被删除');
      const updated: Authority = {
        ...origin,
        item: f.item.trim(),
        level: f.level,
        approver: f.approver.trim(),
        amountLimit: amount,
        scope: f.scope.trim(),
        startDate: f.startDate,
        endDate: f.endDate
      };
      overlayUpsert('c01-authority', updated, true);
      addTrace(traceScope('grc-authority', updated.id), '编辑授权事项', `${updated.code} ${updated.item}`);
      toastOk('授权已更新（演示内存态，刷新复位）');
      if (detail.item?.id === updated.id) detail.item = updated;
    } else {
      await grcMainApi.authority.create({ ...f, amountLimit: amount });
      addTrace(traceScope('grc-authority', '*'), '新增授权事项', `${f.item}（${LEVEL_MAP[f.level]}）`);
      toastOk('授权已新增');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const amountText = (v: number): string => (v > 0 ? `${v} 万元` : '不涉及金额');

const columns = [
  { title: '编号', key: 'code', width: 110, render: (a: Authority) => h('span', { class: 'mono' }, a.code) },
  {
    title: '授权事项',
    key: 'item',
    minWidth: 180,
    render: (a: Authority) => h('button', { class: 'link', type: 'button', onClick: () => openDetail(a) }, () => a.item)
  },
  {
    title: '授权层级',
    key: 'level',
    width: 100,
    render: (a: Authority) =>
      h(NTag, { size: 'tiny', bordered: false, type: levelTag(a.level) }, () => LEVEL_MAP[a.level])
  },
  { title: '审批人', key: 'approver', width: 110 },
  {
    title: '金额上限',
    key: 'amountLimit',
    width: 120,
    render: (a: Authority) => h('span', { class: 'num' }, amountText(a.amountLimit))
  },
  {
    title: '授权期限',
    key: 'dateRange',
    width: 150,
    render: (a: Authority) => h('span', { class: 'muted' }, `${a.startDate} 至 ${a.endDate}`)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (a: Authority) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTag(a.status) }, () => STATUS_MAP[a.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 270,
    fixed: 'right' as const,
    render: (a: Authority) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(a) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(a) }, () => '编辑'),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', disabled: a.status === 'REVOKED', onClick: () => openRenew(a) },
          () => '续期'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => revoke(a) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'warning', size: 'tiny', disabled: a.status === 'REVOKED' }, () => '收回'),
            default: () => '确认收回该授权事项？收回后不可恢复。'
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeAuthority(a) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除授权事项「${a.item}」？删除仅在当前演示会话生效。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="授权体系" desc="分级授权事项、审批人、金额上限与期限管理，超授权事项纳入预警跟踪">
    <PageAiAdvice page-key="grc/authority" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="授权层级"
          clearable
          :options="LEVEL_OPTIONS"
          style="width: 130px"
          @update:value="search"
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
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 事项 / 审批人 / 范围"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportAuthorities">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增授权</NButton>
    </template>

    <NSpin :show="loading">
      <PanelCard title="超授权预警记录">
        <template #extra>
          <span class="extra-tip">{{ overruns.length }} 条预警</span>
          <NButton size="tiny" @click="exportOverruns">导出预警 CSV</NButton>
        </template>
        <div v-if="overruns.length" class="overrun-list">
          <div v-for="(o, i) in overruns" :key="i" class="overrun-row">
            <NTag size="tiny" :bordered="false" type="error">预警</NTag>
            <span class="muted">{{ o.date }}</span>
            <span class="ov-item">{{ o.item }}</span>
            <span class="ov-amount">超授权 {{ o.amount }} 万元</span>
            <span class="muted">审批：{{ o.approver }}</span>
            <span class="ov-reason" :title="o.reason">{{ o.reason }}</span>
          </div>
        </div>
        <NEmpty v-else description="暂无超授权预警记录" size="small" />
      </PanelCard>

      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <PanelCard title="" :extra="rangeText">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1280"
          :row-key="(r: Authority) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的授权事项" size="small">
              <NButton size="tiny" type="primary" @click="openCreate">新增授权</NButton>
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
          <div class="d-name">{{ detail.item.item }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="levelTag(detail.item.level)">
              {{ LEVEL_MAP[detail.item.level] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTag(detail.item.status)">
              {{ STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>审批人</label>
            {{ detail.item.approver }}
          </div>
          <div>
            <label>金额上限</label>
            {{ amountText(detail.item.amountLimit) }}
          </div>
          <div>
            <label>授权期限</label>
            {{ detail.item.startDate }} 至 {{ detail.item.endDate }}
          </div>
        </div>
        <div class="d-block">
          <label>授权范围</label>
          <p>{{ detail.item.scope }}</p>
        </div>
        <div class="d-block">
          <div class="d-label-row">
            <label>超授权记录（{{ detail.item.overruns.length }}）</label>
            <NButton size="tiny" type="primary" ghost @click="openOverrunCreate">登记预警</NButton>
          </div>
          <div v-if="detail.item.overruns.length" class="ov-table">
            <div v-for="(o, i) in detail.item.overruns" :key="`${o.date}-${i}`" class="overrun-row ov-detail-row">
              <NTag size="tiny" :bordered="false" type="error">预警</NTag>
              <span class="muted">{{ o.date }}</span>
              <span class="ov-item">{{ o.item }}</span>
              <span class="ov-amount">超授权 {{ o.amount }} 万元</span>
              <span class="muted">审批：{{ o.approver }}</span>
              <span class="ov-reason" :title="o.reason">{{ o.reason }}</span>
              <NPopconfirm @positive-click="removeOverrun(i)">
                <template #trigger>
                  <NButton text type="error" size="tiny">删除</NButton>
                </template>
                确认删除该条预警记录？
              </NPopconfirm>
            </div>
          </div>
          <NEmpty v-else description="本授权事项无超授权记录，可点击右上角登记" size="small">
            <NButton size="tiny" type="primary" @click="openOverrunCreate">登记超授权预警</NButton>
          </NEmpty>
        </div>
        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="detail.item.id" entity="grc-authority" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportAuthorities">导出台账</NButton>
            <NButton size="small" @click="openEdit(detail.item)">编辑</NButton>
            <NButton size="small" :disabled="detail.item.status === 'REVOKED'" @click="openRenew(detail.item)">
              续期
            </NButton>
            <NPopconfirm @positive-click="revoke(detail.item)">
              <template #trigger>
                <NButton size="small" type="warning" :disabled="detail.item.status === 'REVOKED'">收回授权</NButton>
              </template>
              确认收回该授权事项？收回后不可恢复。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 续期 -->
    <NModal v-model:show="renew.show" preset="card" title="授权续期" style="width: 420px">
      <div class="form-block">
        <label>授权截止日期</label>
        <NDatePicker
          v-model:formatted-value="renew.endDate"
          type="date"
          value-format="yyyy-MM-dd"
          size="small"
          clearable
          placeholder="请选择续期截止日期"
          style="width: 100%"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="renew.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="renew.saving" @click="submitRenew">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新增 / 编辑授权 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editId ? '编辑授权事项' : '新增授权'"
      style="width: 640px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            授权事项
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.item" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>授权层级</label>
          <NSelect v-model:value="modal.form.level" size="small" :options="LEVEL_OPTIONS" />
        </div>
        <div class="f-row">
          <label>审批人</label>
          <NInput v-model:value="modal.form.approver" size="small" />
        </div>
        <div class="f-row">
          <label>金额上限(万元)</label>
          <NInputNumber
            v-model:value="modal.form.amountLimit"
            size="small"
            :min="0"
            :precision="2"
            placeholder="0 表示不涉及金额"
            style="width: 100%"
          />
        </div>
        <div class="f-row" />
        <div class="f-row span2">
          <label>授权范围</label>
          <NInput v-model:value="modal.form.scope" size="small" />
        </div>
        <div class="f-row">
          <label>开始日期</label>
          <NDatePicker
            v-model:formatted-value="modal.form.startDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            clearable
            placeholder="开始日期"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>截止日期</label>
          <NDatePicker
            v-model:formatted-value="modal.form.endDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            clearable
            placeholder="截止日期"
            style="width: 100%"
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

    <!-- 登记超授权预警 -->
    <NModal v-model:show="overrunModal.show" preset="card" title="登记超授权预警记录" style="width: 520px">
      <div class="form-block">
        <label>
          发生日期
          <i>*</i>
        </label>
        <NDatePicker
          v-model:formatted-value="overrunModal.form.date"
          type="date"
          value-format="yyyy-MM-dd"
          size="small"
          style="width: 100%"
        />
        <label>
          授权事项
          <i>*</i>
        </label>
        <NInput v-model:value="overrunModal.form.item" size="small" />
        <label>
          超授权金额（万元）
          <i>*</i>
        </label>
        <NInputNumber
          v-model:value="overrunModal.form.amount"
          size="small"
          :min="0"
          :precision="2"
          style="width: 100%"
        />
        <label>
          审批人
          <i>*</i>
        </label>
        <NInput v-model:value="overrunModal.form.approver" size="small" />
        <label>
          超授权原因
          <i>*</i>
        </label>
        <NInput v-model:value="overrunModal.form.reason" type="textarea" :rows="2" size="small" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="overrunModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitOverrun">登记</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.overrun-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.overrun-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.ov-item {
  min-width: 0;
  max-width: 240px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--pv-text);
}
.ov-amount {
  color: var(--pv-error);
  font-variant-numeric: tabular-nums;
}
.ov-reason {
  min-width: 0;
  flex: 1 1 200px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--pv-muted);
}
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
}
.ov-table {
  display: flex;
  flex-direction: column;
  gap: 8px;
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
.form-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
}
.form-block label {
  color: var(--pv-text-2);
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
.extra-tip {
  font-size: 12px;
  color: var(--pv-muted);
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
.drawer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.ov-detail-row {
  align-items: flex-start;
  padding: 6px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.form-block label i {
  color: var(--pv-error);
  font-style: normal;
  margin-left: 2px;
}
</style>

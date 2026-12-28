<script setup lang="ts">
// 20261225-chenweihua：FE-I07 问责管理台账。
// 统计卡 + 状态 / 问责方式 / 关键词筛选；分页台账；发起问责、审批、执行、申诉标记；详情抽屉。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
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
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { remediationApi } from '../api/remediation-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { ACC_METHOD_MAP, ACC_STATUS_MAP } from '../demo/ext/remediation-ext';
import type { AccMethod, AccStatus, Accountability } from '../demo/ext/remediation-ext';
import { batchRemoveByIds, c05Advice, downloadCsv, fileStamp } from '../demo/ext/depth-C05';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAccountabilityList' });

const aiAdvice = c05Advice('accountability/list');

const loading = ref(false);
const exporting = ref(false);
const err = ref('');
const rows = ref<Accountability[]>([]);
const checkedKeys = ref<string[]>([]);
const batchDeleting = ref(false);
const total = ref(0);
const stats = reactive({ total: 0, draft: 0, approved: 0, executed: 0, appealed: 0, closed: 0 });

const query = reactive({
  keyword: '',
  status: null as string | null,
  method: null as string | null,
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

const statusOptions = Object.entries(ACC_STATUS_MAP).map(([v, l]) => ({ label: l, value: v }));
const methodOptions = Object.entries(ACC_METHOD_MAP).map(([v, l]) => ({ label: l, value: v }));

function statusTagType(s: AccStatus): 'default' | 'info' | 'success' | 'warning' {
  if (s === 'EXECUTED') return 'success';
  if (s === 'APPROVED') return 'info';
  if (s === 'APPEALED') return 'warning';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, st] = await Promise.all([
      remediationApi.accountability.page({ ...query, pageNum: query.pageNum, pageSize: query.pageSize }),
      remediationApi.accountability.stats()
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    Object.assign(stats, st);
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
  query.keyword = '';
  query.status = null;
  query.method = null;
  query.pageNum = 1;
  load();
}

const detail = reactive({ show: false, item: null as Accountability | null });

// ---------------- 发起问责 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  editingId: '' as string,
  form: {
    refNo: '',
    person: '',
    position: '',
    unit: '',
    reason: '',
    basis: '',
    method: 'NOTICE' as AccMethod,
    amount: 0
  }
});

function openCreate(): void {
  createModal.editingId = '';
  createModal.form = {
    refNo: '',
    person: '',
    position: '',
    unit: '',
    reason: '',
    basis: '',
    method: 'NOTICE',
    amount: 0
  };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.person.trim()) {
    toastError('请填写被问责人');
    return;
  }
  if (!createModal.form.reason.trim()) {
    toastError('请填写问责事由');
    return;
  }
  if (createModal.form.amount === null || Number.isNaN(createModal.form.amount) || createModal.form.amount < 0) {
    toastError('涉及金额必须为不小于 0 的数字（万元）');
    return;
  }
  createModal.saving = true;
  try {
    if (createModal.editingId) {
      await remediationApi.accountability.update(createModal.editingId, createModal.form);
      toastOk('问责记录已更新');
    } else {
      await remediationApi.accountability.create(createModal.form);
      toastOk('问责记录已发起');
    }
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

function openEdit(item: Accountability): void {
  createModal.editingId = item.id;
  createModal.form = {
    refNo: item.refNo,
    person: item.person,
    position: item.position,
    unit: item.unit,
    reason: item.reason,
    basis: item.basis,
    method: item.method,
    amount: item.amount
  };
  createModal.show = true;
}

async function removeRow(item: Accountability): Promise<void> {
  try {
    await remediationApi.accountability.remove(item.id);
    toastOk(`问责记录 ${item.id} 已删除`);
    checkedKeys.value = checkedKeys.value.filter(k => k !== item.id);
    if (detail.item?.id === item.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// 批量删除：仅拟问责草稿（DRAFT）可删，审批后记录须保留留痕
async function batchRemove(): Promise<void> {
  const ids = [...checkedKeys.value];
  if (!ids.length) return;
  batchDeleting.value = true;
  try {
    const result = await batchRemoveByIds(ids, id => remediationApi.accountability.remove(id), errText);
    checkedKeys.value = [];
    await load();
    if (result.failed.length) {
      toastError(
        `成功删除 ${result.ok} 条；${result.failed.length} 条被守卫拦截：${result.failed.map(f => `${f.id}（${f.message}）`).join('；')}`
      );
    } else {
      toastOk(`已批量删除 ${result.ok} 条问责草稿`);
    }
  } finally {
    batchDeleting.value = false;
  }
}

async function closeRow(item: Accountability): Promise<void> {
  try {
    await remediationApi.accountability.close(item.id);
    toastOk(`问责记录 ${item.id} 已结案`);
    await load();
    syncDetail(item.id);
  } catch (e) {
    toastError(e);
  }
}

function syncDetail(id: string): void {
  const latest = rows.value.find(r => r.id === id);
  if (detail.item?.id === id && latest) detail.item = latest;
}

async function exportCsv(): Promise<void> {
  exporting.value = true;
  try {
    const page = await remediationApi.accountability.page({ ...query, pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的问责记录');
      return;
    }
    downloadCsv(
      `问责管理台账-${fileStamp()}.csv`,
      [
        '问责编号',
        '关联编号',
        '被问责人',
        '职务',
        '单位',
        '问责事由',
        '问责依据',
        '问责方式',
        '决定日期',
        '金额(万元)',
        '状态',
        '审批意见'
      ],
      list.map(a => [
        a.id,
        a.refNo,
        a.person,
        a.position,
        a.unit,
        a.reason,
        a.basis,
        ACC_METHOD_MAP[a.method],
        a.decisionDate,
        a.amount.toFixed(2),
        ACC_STATUS_MAP[a.status],
        a.approveOpinion || ''
      ])
    );
    toastOk(`已导出当前筛选全量 ${list.length} 条问责记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  } finally {
    exporting.value = false;
  }
}

// ---------------- 审批 / 执行 / 申诉 ----------------

function openDetail(item: Accountability): void {
  detail.item = item;
  detail.show = true;
}

const approveModal = reactive({ show: false, saving: false, id: '', opinion: '' });

function openApprove(item: Accountability): void {
  approveModal.id = item.id;
  approveModal.opinion = '';
  approveModal.show = true;
}

async function submitApprove(): Promise<void> {
  if (!approveModal.opinion.trim()) {
    toastError('请填写审批意见');
    return;
  }
  approveModal.saving = true;
  try {
    await remediationApi.accountability.approve(approveModal.id, approveModal.opinion);
    toastOk('问责记录已审批');
    approveModal.show = false;
    await load();
    syncDetail(approveModal.id);
  } catch (e) {
    toastError(e);
  } finally {
    approveModal.saving = false;
  }
}

async function execute(item: Accountability): Promise<void> {
  try {
    await remediationApi.accountability.execute(item.id);
    toastOk('问责决定已执行');
    await load();
    syncDetail(item.id);
  } catch (e) {
    toastError(e);
  }
}

async function appeal(item: Accountability): Promise<void> {
  try {
    await remediationApi.accountability.appeal(item.id);
    toastOk('已标记申诉');
    await load();
    syncDetail(item.id);
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { type: 'selection' as const },
  { title: '问责编号', key: 'id', width: 110, render: (item: Accountability) => h('span', { class: 'mono' }, item.id) },
  {
    title: '关联编号',
    key: 'refNo',
    width: 110,
    render: (item: Accountability) => h('span', { class: 'mono' }, item.refNo)
  },
  {
    title: '被问责人 / 职务',
    key: 'person',
    minWidth: 130,
    render: (item: Accountability) => h('div', [h('div', item.person), h('div', { class: 'sub-text' }, item.position)])
  },
  { title: '单位', key: 'unit', width: 120, ellipsis: { tooltip: true } },
  { title: '问责事由', key: 'reason', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '问责方式', key: 'method', width: 110, render: (item: Accountability) => ACC_METHOD_MAP[item.method] },
  {
    title: '决定日期',
    key: 'decisionDate',
    width: 110,
    render: (item: Accountability) => h('span', { class: 'mono' }, item.decisionDate)
  },
  {
    title: '金额(万元)',
    key: 'amount',
    width: 100,
    render: (item: Accountability) => h('span', { class: 'num' }, item.amount.toFixed(1))
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (item: Accountability) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(item.status) }, () => ACC_STATUS_MAP[item.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 300,
    fixed: 'right' as const,
    render: (item: Accountability) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情')
      ];
      if (item.status === 'DRAFT') {
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(item) }, () => '编辑')
        );
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openApprove(item) }, () => '审批')
        );
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => removeRow(item) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
              default: () => `确认删除拟问责记录「${item.id}」？仅拟稿状态可删除，删除后演示数据不可恢复。`
            }
          )
        );
      }
      if (item.status === 'APPROVED') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => execute(item) },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '执行'),
              default: () => `确认执行「${item.id}」问责决定？执行后状态更新为已执行并留痕。`
            }
          )
        );
      }
      if (item.status !== 'CLOSED' && item.status !== 'APPEALED') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => appeal(item) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '申诉'),
              default: () => '确认标记该问责记录为申诉状态？'
            }
          )
        );
      }
      if (item.status !== 'CLOSED' && item.status !== 'DRAFT') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => closeRow(item) },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '结案'),
              default: () => `确认结案「${item.id}」？结案后记录只读，不可再变更状态。`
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
  <AuditPage title="问责管理台账" desc="问题与案件关联人员的问责发起、审批、执行、申诉与结案跟踪">
    <AiAdvice v-if="aiAdvice" :advice="aiAdvice" page-key="accountability/list" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 被问责人 / 单位 / 事由"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="statusOptions"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.method"
          size="small"
          placeholder="问责方式"
          clearable
          :options="methodOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="exporting" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NPopconfirm :disabled="!checkedKeys.length" @positive-click="batchRemove">
        <template #trigger>
          <NButton size="small" type="error" :loading="batchDeleting" :disabled="!checkedKeys.length">
            批量删除{{ checkedKeys.length ? `（${checkedKeys.length}）` : '' }}
          </NButton>
        </template>
        确认删除选中的 {{ checkedKeys.length }} 条问责记录？仅拟问责草稿（DRAFT）可删，审批后记录须留痕不可删。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">发起问责</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">问责总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.draft }}</span>
        <span class="stat-label">拟问责</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.approved }}</span>
        <span class="stat-label">已审批</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.executed }}</span>
        <span class="stat-label">已执行</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.appealed }}</span>
        <span class="stat-label">已申诉</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.closed }}</span>
        <span class="stat-label">已结案</span>
      </div>
    </div>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" text @click="load">重试</NButton>
    </div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(item: Accountability) => item.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="(keys: Array<string | number>) => (checkedKeys = keys.map(String))"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的问责记录" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">发起问责</NButton>
                <NButton size="small" @click="reset">清空筛选</NButton>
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
    </div>

    <!-- 发起 / 编辑问责 -->
    <NModal
      v-model:show="createModal.show"
      preset="card"
      :title="createModal.editingId ? '编辑拟问责记录' : '发起问责'"
      :style="{ width: '680px' }"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>关联编号</label>
          <NInput v-model:value="createModal.form.refNo" size="small" placeholder="问题 / 案件编号" />
        </div>
        <div class="f-row">
          <label>问责方式</label>
          <NSelect v-model:value="createModal.form.method" size="small" :options="methodOptions" />
        </div>
        <div class="f-row">
          <label>
            被问责人
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.person" size="small" />
        </div>
        <div class="f-row">
          <label>职务</label>
          <NInput v-model:value="createModal.form.position" size="small" />
        </div>
        <div class="f-row span2">
          <label>所在单位</label>
          <NInput v-model:value="createModal.form.unit" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            问责事由
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.reason" type="textarea" size="small" :rows="3" />
        </div>
        <div class="f-row span2">
          <label>问责依据</label>
          <NInput v-model:value="createModal.form.basis" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row">
          <label>涉及金额(万元)</label>
          <NInputNumber
            v-model:value="createModal.form.amount"
            size="small"
            :min="0"
            :precision="2"
            placeholder="0.00"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">提交</NButton>
        </div>
      </template>
    </NModal>

    <!-- 审批意见 -->
    <NModal v-model:show="approveModal.show" preset="card" title="问责审批" :style="{ width: '520px' }">
      <div class="f-row block">
        <label>
          审批意见
          <i>*</i>
        </label>
        <NInput
          v-model:value="approveModal.opinion"
          type="textarea"
          size="small"
          :rows="3"
          placeholder="同意 / 不同意问责及理由"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="approveModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="approveModal.saving" @click="submitApprove">提交</NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.person }} · {{ detail.item.position }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ ACC_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.id }}</span>
            <span>{{ detail.item.unit }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>关联编号</label>
            {{ detail.item.refNo }}
          </div>
          <div>
            <label>问责方式</label>
            {{ ACC_METHOD_MAP[detail.item.method] }}
          </div>
          <div>
            <label>决定日期</label>
            {{ detail.item.decisionDate }}
          </div>
          <div>
            <label>涉及金额(万元)</label>
            {{ detail.item.amount.toFixed(1) }}
          </div>
        </div>
        <div class="d-block">
          <label>问责事由</label>
          <p>{{ detail.item.reason }}</p>
        </div>
        <div class="d-block">
          <label>问责依据</label>
          <p>{{ detail.item.basis }}</p>
        </div>
        <div v-if="detail.item.approveOpinion" class="d-block">
          <label>审批意见</label>
          <p>{{ detail.item.approveOpinion }}</p>
        </div>
        <div class="d-block">
          <label>处理轨迹（{{ detail.item.logs?.length || 0 }}）</label>
          <ol v-if="detail.item.logs && detail.item.logs.length" class="trail">
            <li v-for="(t, idx) in detail.item.logs" :key="`${t.date}-${idx}`" class="trail-item">
              <span class="trail-dot" />
              <div class="trail-body">
                <div class="trail-action">{{ t.action }}</div>
                <div class="trail-meta">
                  <span class="mono">{{ t.date }}</span>
                  <span>{{ t.operator }}</span>
                </div>
              </div>
            </li>
          </ol>
          <NEmpty v-else description="暂无处理轨迹" size="small" />
        </div>
        <template #footer>
          <div class="m-foot detail-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton v-if="detail.item.status === 'DRAFT'" size="small" type="primary" @click="openEdit(detail.item)">
              编辑
            </NButton>
            <NButton
              v-if="detail.item.status === 'DRAFT'"
              size="small"
              type="primary"
              @click="openApprove(detail.item)"
            >
              审批
            </NButton>
            <NButton v-if="detail.item.status === 'APPROVED'" size="small" type="success" @click="execute(detail.item)">
              执行
            </NButton>
            <NButton
              v-if="detail.item.status !== 'CLOSED' && detail.item.status !== 'APPEALED'"
              size="small"
              type="warning"
              @click="appeal(detail.item)"
            >
              申诉
            </NButton>
            <NButton
              v-if="detail.item.status !== 'CLOSED' && detail.item.status !== 'DRAFT'"
              size="small"
              type="success"
              @click="closeRow(detail.item)"
            >
              结案
            </NButton>
            <NButton v-if="detail.item.status === 'DRAFT'" size="small" type="error" @click="removeRow(detail.item)">
              删除
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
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
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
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
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row.block {
  grid-template-columns: 104px minmax(0, 1fr);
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
.detail-foot {
  flex-wrap: wrap;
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
  grid-template-columns: repeat(2, minmax(0, 1fr));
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
.trail {
  list-style: none;
  margin: 0;
  padding: 4px 0 4px 4px;
}
.trail-item {
  position: relative;
  display: flex;
  gap: 12px;
  padding: 0 0 14px 16px;
  border-left: 1px solid var(--pv-border-soft);
}
.trail-item:last-child {
  padding-bottom: 0;
  border-left-color: transparent;
}
.trail-dot {
  position: absolute;
  left: -5px;
  top: 3px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: rgb(var(--primary-color));
  box-shadow: 0 0 0 3px var(--pv-surface);
}
.trail-body {
  min-width: 0;
}
.trail-action {
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.55;
}
.trail-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
</style>

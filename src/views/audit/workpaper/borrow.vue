<script setup lang="ts">
// 20261225-chenweihua：FE-H06 底稿借阅与调阅。
// 借阅单号 / 底稿编号名称 / 借阅人部门 / 用途 / 方式 / 期限 / 审批状态；发起借阅、审批通过 / 驳回、归还登记、筛选分页、详情抽屉。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { workpaperApi } from '../api/workpaper-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  BORROW_METHOD_MAP,
  BORROW_PURPOSE_MAP,
  BORROW_STATUS_MAP,
  BORROW_STATUS_OPTIONS
} from '../demo/ext/workpaper-ext';
import { c04Advice, downloadCsv } from '../demo/ext/depth-C04';
import type { BorrowMethod, BorrowOrder, BorrowPurpose, Workpaper } from '../demo/ext/workpaper-ext';
import AuditFilterBar from '../components/AuditFilterBar.vue';

type BorrowOpinionMode = 'approve' | 'reject';

defineOptions({ name: 'AuditWorkpaperBorrow' });

const loading = ref(false);
const err = ref('');
const rows = ref<BorrowOrder[]>([]);
const total = ref(0);
const workpapers = ref<Workpaper[]>([]);

const query = reactive({
  status: null as string | null,
  purpose: null as string | null,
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

const stats = reactive({ total: 0, pending: 0, approved: 0, overdue: 0 });

const purposeOptions = Object.entries(BORROW_PURPOSE_MAP).map(([value, label]) => ({ label, value }));
const methodOptions = Object.entries(BORROW_METHOD_MAP).map(([value, label]) => ({ label, value }));
const workpaperOptions = computed(() => workpapers.value.map(w => ({ label: `${w.code} · ${w.name}`, value: w.id })));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, wpPage] = await Promise.all([
      workpaperApi.borrow.page({ ...query }),
      workpaperApi.workpaper.page({ pageNum: 1, pageSize: 500 })
    ]);
    rows.value = page.rows;
    total.value = page.total;
    workpapers.value = wpPage.rows;
    const all = await workpaperApi.borrow.page({ pageNum: 1, pageSize: 500 });
    stats.total = all.total;
    stats.pending = all.rows.filter(b => b.status === 'PENDING').length;
    stats.approved = all.rows.filter(b => b.status === 'APPROVED').length;
    stats.overdue = all.rows.filter(b => b.status === 'OVERDUE').length;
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
  query.purpose = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 发起借阅 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    workpaperId: '',
    borrower: '',
    dept: '',
    purpose: 'OTHER_PROJECT' as BorrowPurpose,
    method: 'ONLINE' as BorrowMethod,
    deadline: '',
    reason: ''
  }
});

function openApply(): void {
  modal.form = {
    workpaperId: '',
    borrower: '',
    dept: '',
    purpose: 'OTHER_PROJECT',
    method: 'ONLINE',
    deadline: '',
    reason: ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.workpaperId) {
    toastError('请选择借阅底稿');
    return;
  }
  if (!modal.form.borrower.trim()) {
    toastError('请填写借阅人');
    return;
  }
  if (!modal.form.dept.trim()) {
    toastError('请填写所属部门');
    return;
  }
  if (!modal.form.deadline) {
    toastError('请选择归还期限');
    return;
  }
  if (!modal.form.reason.trim()) {
    toastError('请填写用途说明');
    return;
  }
  modal.saving = true;
  try {
    await workpaperApi.borrow.apply(modal.form);
    toastOk('借阅申请已提交');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 详情 / 待审批单编辑 / 撤回 ----------------

const detail = reactive({ show: false, item: null as BorrowOrder | null });

const editModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: {
    borrower: '',
    dept: '',
    purpose: 'OTHER_PROJECT' as BorrowPurpose,
    method: 'ONLINE' as BorrowMethod,
    deadline: '',
    reason: ''
  }
});

function openEdit(b: BorrowOrder): void {
  editModal.id = b.id;
  editModal.form = {
    borrower: b.borrower,
    dept: b.dept === '-' ? '' : b.dept,
    purpose: b.purpose,
    method: b.method,
    deadline: b.deadline,
    reason: b.opinion && b.opinion !== '同意借阅。' ? b.opinion : ''
  };
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  if (!editModal.form.borrower.trim()) {
    toastError('请填写借阅人');
    return;
  }
  if (!editModal.form.dept.trim()) {
    toastError('请填写所属部门');
    return;
  }
  if (!editModal.form.deadline) {
    toastError('请选择归还期限');
    return;
  }
  if (!editModal.form.reason.trim()) {
    toastError('请填写用途说明');
    return;
  }
  editModal.saving = true;
  try {
    await workpaperApi.borrow.update(editModal.id, { ...editModal.form, borrower: editModal.form.borrower.trim() });
    toastOk('借阅申请已更新');
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

async function removeBorrow(b: BorrowOrder): Promise<void> {
  try {
    await workpaperApi.borrow.remove(b.id);
    toastOk('待审批借阅单已撤回删除');
    detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 审批 / 归还 ----------------

async function openDetail(b: BorrowOrder): Promise<void> {
  detail.item = b;
  detail.show = true;
}

const opinionModal = reactive<{ show: boolean; saving: boolean; id: string; mode: BorrowOpinionMode; opinion: string }>({
  show: false,
  saving: false,
  id: '',
  mode: 'approve',
  opinion: ''
});

function openOpinion(b: BorrowOrder, mode: BorrowOpinionMode): void {
  opinionModal.id = b.id;
  opinionModal.mode = mode;
  opinionModal.opinion = '';
  opinionModal.show = true;
}

async function submitOpinion(): Promise<void> {
  if (!opinionModal.opinion.trim()) {
    toastError(opinionModal.mode === 'reject' ? '请填写驳回意见' : '请填写批准意见');
    return;
  }
  opinionModal.saving = true;
  try {
    if (opinionModal.mode === 'approve') {
      await workpaperApi.borrow.approve(opinionModal.id, opinionModal.opinion.trim());
      toastOk('已批准借阅，审批意见已留痕');
    } else {
      await workpaperApi.borrow.reject(opinionModal.id, opinionModal.opinion.trim());
      toastOk('已驳回，驳回意见已留痕');
    }
    opinionModal.show = false;
    detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    opinionModal.saving = false;
  }
}

async function returnOrder(b: BorrowOrder): Promise<void> {
  try {
    await workpaperApi.borrow.return(b.id);
    toastOk('已登记归还，归还时间已记录');
    detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportCsv(): void {
  if (!rows.value.length) {
    toastError('当前没有可导出的借阅单');
    return;
  }
  downloadCsv(
    '底稿借阅导出.csv',
    ['借阅单号', '底稿编号', '底稿名称', '借阅人', '部门', '用途', '方式', '申请日期', '应还日期', '状态', '审批意见'],
    rows.value.map(b => [
      b.id,
      b.workpaperCode,
      b.workpaperName,
      b.borrower,
      b.dept,
      BORROW_PURPOSE_MAP[b.purpose],
      BORROW_METHOD_MAP[b.method],
      b.applyDate,
      b.deadline,
      BORROW_STATUS_MAP[b.status],
      b.opinion
    ])
  );
  toastOk(`已导出 ${rows.value.length} 条借阅记录（CSV）`);
}

function statusTagType(s: BorrowOrder['status']): 'default' | 'success' | 'error' | 'warning' | 'info' {
  if (s === 'APPROVED') return 'success';
  if (s === 'REJECTED') return 'error';
  if (s === 'RETURNED') return 'info';
  if (s === 'OVERDUE') return 'warning';
  return 'default';
}

const columns = [
  { title: '借阅单号', key: 'id', width: 110, render: (r: BorrowOrder) => h('span', { class: 'mono' }, r.id) },
  {
    title: '底稿编号 / 名称',
    key: 'workpaperCode',
    minWidth: 200,
    render: (r: BorrowOrder) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.workpaperCode),
        h('div', { class: 'sub' }, r.workpaperName)
      ])
  },
  {
    title: '借阅人 / 部门',
    key: 'borrower',
    width: 130,
    render: (r: BorrowOrder) =>
      h('div', { class: 'cell-stack' }, [h('div', {}, r.borrower), h('div', { class: 'sub' }, r.dept)])
  },
  { title: '用途', key: 'purpose', width: 110, render: (r: BorrowOrder) => BORROW_PURPOSE_MAP[r.purpose] },
  { title: '方式', key: 'method', width: 90, render: (r: BorrowOrder) => BORROW_METHOD_MAP[r.method] },
  {
    title: '借阅期限',
    key: 'deadline',
    width: 110,
    render: (r: BorrowOrder) => h('span', { class: 'mono' }, r.deadline)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: BorrowOrder) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => BORROW_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 290,
    render: (r: BorrowOrder) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
      ];
      if (r.status === 'PENDING') {
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
          h(
            NPopconfirm,
            { onPositiveClick: () => removeBorrow(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '撤回'),
              default: () => `确认撤回删除待审批借阅单「${r.id}」？已处理单据保留调阅轨迹。`
            }
          ),
          h(
            NButton,
            { text: true, type: 'success', size: 'tiny', onClick: () => openOpinion(r, 'approve') },
            () => '批准'
          ),
          h(NButton, { text: true, type: 'error', size: 'tiny', onClick: () => openOpinion(r, 'reject') }, () => '驳回')
        );
      }
      if (r.status === 'APPROVED' || r.status === 'OVERDUE') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => returnOrder(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'primary', size: 'tiny' }, () => '归还登记'),
              default: () => `确认底稿「${r.workpaperCode}」已归还并登记？`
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
  <AuditPage title="底稿借阅与调阅" desc="底稿借阅申请、审批、归还与逾期跟踪记录">
    <AiAdvice :advice="c04Advice('workpaper/borrow')" page-key="workpaper/borrow" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="审批状态"
          clearable
          :options="BORROW_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.purpose"
          size="small"
          placeholder="借阅用途"
          clearable
          :options="purposeOptions"
          style="width: 140px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="单号 / 底稿 / 借阅人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!rows.length" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openApply">发起借阅</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">借阅单总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.pending }}</span>
        <span class="stat-label">待审批</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.approved }}</span>
        <span class="stat-label">已批准</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.overdue }}</span>
        <span class="stat-label">逾期未还</span>
      </div>
    </div>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <PanelCard title="借阅清单" :extra="`共 ${total} 单`">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: BorrowOrder) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无借阅记录" size="small" />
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

    <!-- 发起借阅 -->
    <NDrawer v-model:show="modal.show" :width="620" placement="right">
      <NDrawerContent title="发起借阅" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              借阅底稿
              <i>*</i>
            </label>
            <NSelect
              v-model:value="modal.form.workpaperId"
              size="small"
              :options="workpaperOptions"
              placeholder="选择底稿"
            />
          </div>
          <div class="f-row">
            <label>
              借阅人
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.borrower" size="small" />
          </div>
          <div class="f-row">
            <label>所属部门<i>*</i></label>
            <NInput v-model:value="modal.form.dept" size="small" />
          </div>
          <div class="f-row">
            <label>借阅用途</label>
            <NSelect v-model:value="modal.form.purpose" size="small" :options="purposeOptions" />
          </div>
          <div class="f-row">
            <label>借阅方式</label>
            <NSelect v-model:value="modal.form.method" size="small" :options="methodOptions" />
          </div>
          <div class="f-row">
            <label>归还期限<i>*</i></label>
            <input v-model="modal.form.deadline" type="date" class="date-native" />
          </div>
          <div class="f-row span2">
            <label>用途说明<i>*</i></label>
            <NInput v-model:value="modal.form.reason" type="textarea" :rows="3" placeholder="请说明借阅用途与调阅范围" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">提交申请</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 编辑待审批借阅单 -->
    <NDrawer v-model:show="editModal.show" :width="620" placement="right">
      <NDrawerContent title="编辑借阅申请" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>
              借阅人
              <i>*</i>
            </label>
            <NInput v-model:value="editModal.form.borrower" size="small" />
          </div>
          <div class="f-row">
            <label>所属部门<i>*</i></label>
            <NInput v-model:value="editModal.form.dept" size="small" />
          </div>
          <div class="f-row">
            <label>借阅用途</label>
            <NSelect v-model:value="editModal.form.purpose" size="small" :options="purposeOptions" />
          </div>
          <div class="f-row">
            <label>借阅方式</label>
            <NSelect v-model:value="editModal.form.method" size="small" :options="methodOptions" />
          </div>
          <div class="f-row">
            <label>归还期限<i>*</i></label>
            <input v-model="editModal.form.deadline" type="date" class="date-native" />
          </div>
          <div class="f-row span2">
            <label>用途说明<i>*</i></label>
            <NInput v-model:value="editModal.form.reason" type="textarea" :rows="3" placeholder="请说明借阅用途与调阅范围" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="editModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="editModal.saving" @click="submitEdit">保存修改</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.workpaperName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ BORROW_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.id }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>借阅人</label>
            {{ detail.item.borrower }}
          </div>
          <div>
            <label>所属部门</label>
            {{ detail.item.dept }}
          </div>
          <div>
            <label>用途</label>
            {{ BORROW_PURPOSE_MAP[detail.item.purpose] }}
          </div>
          <div>
            <label>方式</label>
            {{ BORROW_METHOD_MAP[detail.item.method] }}
          </div>
          <div>
            <label>申请日期</label>
            {{ detail.item.applyDate }}
          </div>
          <div>
            <label>归还期限</label>
            {{ detail.item.deadline }}
          </div>
        </div>
        <div class="d-block">
          <label>审批 / 处理意见</label>
          <p>{{ detail.item.opinion || '-' }}</p>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <template v-if="detail.item.status === 'PENDING'">
              <NButton size="small" @click="openEdit(detail.item)">编辑</NButton>
              <NPopconfirm @positive-click="removeBorrow(detail.item)">
                <template #trigger>
                  <NButton size="small" type="error">撤回</NButton>
                </template>
                确认撤回删除该待审批借阅单？
              </NPopconfirm>
              <NButton size="small" type="error" @click="openOpinion(detail.item, 'reject')">驳回</NButton>
              <NButton size="small" type="success" @click="openOpinion(detail.item, 'approve')">批准</NButton>
            </template>
            <NPopconfirm
              v-if="detail.item.status === 'APPROVED' || detail.item.status === 'OVERDUE'"
              @positive-click="returnOrder(detail.item)"
            >
              <template #trigger>
                <NButton size="small" type="primary">登记归还</NButton>
              </template>
              确认登记该底稿已归还？归还后借阅单状态变为“已归还”。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 审批意见 -->
    <NDrawer v-model:show="opinionModal.show" :width="520" placement="right">
      <NDrawerContent :title="opinionModal.mode === 'approve' ? '批准借阅' : '驳回借阅'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              处理意见
              <i>*</i>
            </label>
            <NInput
              v-model:value="opinionModal.opinion"
              type="textarea"
              :rows="4"
              :placeholder="opinionModal.mode === 'approve' ? '请填写批准意见（留痕）' : '请填写驳回原因（留痕）'"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="opinionModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="opinionModal.saving" @click="submitOpinion">提交</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.date-native {
  width: 100%;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text);
  font-size: 12px;
  box-sizing: border-box;
}
.date-native:focus {
  outline: none;
  border-color: var(--pv-primary);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
  margin-left: 2px;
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub),
.sub {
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
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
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
</style>

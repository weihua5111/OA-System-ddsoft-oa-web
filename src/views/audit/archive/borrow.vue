<script setup lang="ts">
// 20261225-chenweihua：FE-W10-03 档案借阅与保管。
// 档案台账（密级 / 保管期限 / 库位 / 状态）+ 筛选分页 + 借阅申请 + 借阅审批（通过 / 驳回）+ 到期提醒 + 销毁鉴定。
// 数据出口：qaCoreApi.archive。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import GapBCrudHost from '../components/gap/gapB-CrudHost.vue';
import GapBConfirmButton from '../components/gap/gapB-ConfirmButton.vue';
import { type GapBField } from '../components/gap/gapB-kit';
import { qaCoreApi } from '../api/qa-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { ARCHIVE_STATUS_MAP, BORROW_STATUS_MAP, CLASSIFY_MAP } from '../demo/ext/qa-core';
import type { ArchiveItem, ArchiveStatus, BorrowRecord, Classify } from '../demo/ext/qa-core';
import { c05Advice, downloadCsv, fileStamp } from '../demo/ext/depth-C05';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditArchiveBorrow' });

// B 批：档案台账内存态编辑/删除宿主（列 render 先于下方定义，ref 提前声明）
const gapBHost = ref<InstanceType<typeof GapBCrudHost> | null>(null);

const router = useRouter();
const aiAdvice = c05Advice('archive/borrow');

const loading = ref(false);
const exporting = ref(false);
const err = ref('');
const rows = ref<ArchiveItem[]>([]);
const total = ref(0);
const query = reactive({
  classify: null as Classify | null,
  status: null as ArchiveStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const detail = reactive({ show: false, item: null as ArchiveItem | null, borrows: [] as BorrowRecord[] });
const applyModal = reactive({
  show: false,
  saving: false,
  archiveId: '',
  form: { borrower: '', dept: '', purpose: '', expectedReturn: '' }
});

function dateText(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// 真实当前日期；临期阈值为今天起 14 天
const TODAY = dateText(new Date());
const SOON_DATE = dateText(new Date(Date.now() + 14 * 24 * 3600 * 1000));

const approveModal = reactive({
  show: false,
  saving: false,
  id: '',
  decision: 'APPROVED' as 'APPROVED' | 'REJECTED',
  opinion: ''
});

const CLASSIFY_OPTIONS = (Object.keys(CLASSIFY_MAP) as Classify[]).map(k => ({ label: CLASSIFY_MAP[k], value: k }));
const STATUS_OPTIONS = (Object.keys(ARCHIVE_STATUS_MAP) as ArchiveStatus[]).map(k => ({
  label: ARCHIVE_STATUS_MAP[k],
  value: k
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await qaCoreApi.archive.page({
      classify: query.classify,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows;
    total.value = page.total;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

async function exportCsv(): Promise<void> {
  exporting.value = true;
  try {
    const page = await qaCoreApi.archive.page({
      classify: query.classify,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的档案');
      return;
    }
    downloadCsv(
      `档案借阅台账-${fileStamp()}.csv`,
      ['档案编号', '档案标题', '密级', '保管期限', '库位', '状态', '责任人'],
      list.map(a => [
        a.code,
        a.title,
        CLASSIFY_MAP[a.classify],
        a.retention,
        a.location,
        ARCHIVE_STATUS_MAP[a.status],
        a.owner
      ])
    );
    toastOk(`已导出当前筛选全量 ${list.length} 条档案（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  } finally {
    exporting.value = false;
  }
}

function resetFilter(): void {
  query.classify = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

async function openDetail(a: ArchiveItem): Promise<void> {
  try {
    detail.item = a;
    detail.borrows = await qaCoreApi.archive.borrows(a.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

function openApply(a: ArchiveItem): void {
  applyModal.archiveId = a.id;
  applyModal.form = { borrower: '', dept: '', purpose: '', expectedReturn: '' };
  applyModal.show = true;
}

async function submitApply(): Promise<void> {
  if (!applyModal.form.borrower.trim()) {
    toastError('请填写借阅人');
    return;
  }
  if (!applyModal.form.dept.trim()) {
    toastError('请填写所属部门');
    return;
  }
  if (!applyModal.form.purpose.trim()) {
    toastError('请填写借阅用途');
    return;
  }
  if (!applyModal.form.expectedReturn) {
    toastError('请选择应还日期');
    return;
  }
  if (applyModal.form.expectedReturn < TODAY) {
    toastError('应还日期不能早于今天');
    return;
  }
  applyModal.saving = true;
  try {
    await qaCoreApi.archive.apply({ archiveId: applyModal.archiveId, ...applyModal.form });
    toastOk('借阅申请已提交，待审批，申请信息已留痕');
    applyModal.show = false;
    await load();
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  } finally {
    applyModal.saving = false;
  }
}

function openApprove(b: BorrowRecord, decision: 'APPROVED' | 'REJECTED'): void {
  approveModal.id = b.id;
  approveModal.decision = decision;
  approveModal.opinion = decision === 'APPROVED' ? '同意借阅，按期归还。' : '';
  approveModal.show = true;
}

async function submitApprove(): Promise<void> {
  if (approveModal.decision === 'REJECTED' && !approveModal.opinion.trim()) {
    toastError('驳回时必须填写审批意见');
    return;
  }
  approveModal.saving = true;
  try {
    await qaCoreApi.archive.approve(approveModal.id, approveModal.decision, approveModal.opinion.trim());
    toastOk(approveModal.decision === 'APPROVED' ? '已批准借阅，审批意见已留痕' : '已驳回，驳回意见已留痕');
    approveModal.show = false;
    await load();
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  } finally {
    approveModal.saving = false;
  }
}

async function returnBook(b: BorrowRecord): Promise<void> {
  try {
    await qaCoreApi.archive.return(b.id);
    toastOk('已登记归还，归还记录已留痕');
    await load();
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  }
}

async function destroy(a: ArchiveItem): Promise<void> {
  try {
    await qaCoreApi.archive.destroy(a.id);
    toastOk('档案已鉴定销毁');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function classifyType(c: Classify): 'error' | 'warning' | 'info' | 'default' {
  if (c === 'CONFIDENTIAL') return 'error';
  if (c === 'SECRET') return 'warning';
  if (c === 'INTERNAL') return 'info';
  return 'default';
}

function archiveStatusType(s: ArchiveStatus): 'default' | 'warning' | 'info' {
  if (s === 'DESTROYED') return 'default';
  if (s === 'BORROWED') return 'warning';
  return 'info';
}

function dueTag(b: BorrowRecord): { text: string; type: 'warning' | 'error' | 'default' } | null {
  if (b.status === 'RETURNED') return null;
  if (b.expectedReturn < TODAY) return { text: '已超期', type: 'error' };
  if (b.expectedReturn <= SOON_DATE) return { text: '临期', type: 'warning' };
  return null;
}

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));

const columns = [
  { title: '编号', key: 'code', width: 110, render: (a: ArchiveItem) => h('span', { class: 'mono' }, a.code) },
  {
    title: '档案标题',
    key: 'title',
    minWidth: 180,
    render: (a: ArchiveItem) => h('span', { class: 'cell-main' }, a.title)
  },
  {
    title: '密级',
    key: 'classify',
    width: 90,
    render: (a: ArchiveItem) =>
      h(NTag, { size: 'tiny', bordered: false, type: classifyType(a.classify) }, () => CLASSIFY_MAP[a.classify])
  },
  { title: '保管期限', key: 'retention', width: 90 },
  { title: '库位', key: 'location', width: 110, render: (a: ArchiveItem) => h('span', { class: 'mono' }, a.location) },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (a: ArchiveItem) =>
      h(NTag, { size: 'tiny', bordered: false, type: archiveStatusType(a.status) }, () => ARCHIVE_STATUS_MAP[a.status])
  },
  { title: '责任人', key: 'owner', width: 110 },
  {
    title: '操作',
    key: 'ops',
    width: 268,
    render: (a: ArchiveItem) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(a) }, () => '详情'),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => gapBHost.value?.openEdit(a) },
          () => '编辑'
        ),
        a.status === 'IN_LIBRARY' || a.status === 'PENDING_BORROW'
          ? h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => openApply(a) }, () => '借阅申请')
          : null,
        a.status !== 'DESTROYED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => destroy(a) },
              {
                trigger: () =>
                  h(
                    NButton,
                    { text: true, type: 'error', size: 'tiny', disabled: a.classify === 'CONFIDENTIAL' },
                    () => '鉴定销毁'
                  ),
                default: () => '确认对该档案进行销毁鉴定？机密档案须经专项审批。'
              }
            )
          : null,
        h(GapBConfirmButton, {
          text: '删除记录',
          type: 'error',
          size: 'tiny',
          title: `确认从当前页面移除档案「${a.code}」？仅删除前端内存态展示，刷新复位；正式档案销毁须走鉴定销毁审批。`,
          onConfirm: () => gapBHost.value?.remove(a)
        })
      ])
  }
];

// B 批：档案元数据内存态编辑字段（借阅/销毁仍走既有合规流程）
const gapBFields: GapBField[] = [
  { key: 'code', label: '档案编号', required: true },
  { key: 'title', label: '档案标题', required: true, span: 2 },
  {
    key: 'classify',
    label: '密级',
    type: 'select',
    options: Object.entries(CLASSIFY_MAP).map(([value, label]) => ({ label: String(label), value }))
  },
  { key: 'retention', label: '保管期限' },
  { key: 'location', label: '库位' },
  { key: 'owner', label: '责任人' },
  {
    key: 'status',
    label: '状态',
    type: 'select',
    options: Object.entries(ARCHIVE_STATUS_MAP).map(([value, label]) => ({ label: String(label), value }))
  }
];

onMounted(load);
</script>

<template>
  <AuditPage title="档案借阅与保管" desc="审计档案台账、密级保管、借阅审批、到期提醒与销毁鉴定">
    <AiAdvice v-if="aiAdvice" :advice="aiAdvice" page-key="archive/borrow" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.classify"
          size="small"
          clearable
          placeholder="密级"
          :options="CLASSIFY_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          clearable
          placeholder="状态"
          :options="STATUS_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          clearable
          placeholder="编号 / 标题 / 责任人"
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="resetFilter">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="exporting" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" text @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <section class="panel">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="980"
          :row-key="(a: ArchiveItem) => a.id"
        >
          <template #empty>
            <NEmpty description="暂无匹配的档案" size="small">
              <template #extra>
                <NButton size="small" @click="resetFilter">清空筛选</NButton>
                <NButton size="small" type="primary" @click="router.push('/audit/archive/list')">前往档案建档</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">共 {{ total }} 条</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </section>
    </NSpin>

    <!-- 详情抽屉：借阅记录与审批 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" :title="detail.item.title" closable>
        <div class="d-meta">
          <span class="mono">{{ detail.item.code }}</span>
          <NTag size="tiny" :bordered="false" :type="classifyType(detail.item.classify)">
            {{ CLASSIFY_MAP[detail.item.classify] }}
          </NTag>
          <span>保管期限：{{ detail.item.retention }}</span>
          <span>库位：{{ detail.item.location }}</span>
        </div>

        <div class="d-block">
          <label>借阅记录（{{ detail.borrows.length }}）</label>
          <div v-if="detail.borrows.length" class="borrow-list">
            <div v-for="b in detail.borrows" :key="b.id" class="borrow-row">
              <div class="borrow-head">
                <span class="borrower">{{ b.borrower }} · {{ b.dept }}</span>
                <NTag
                  size="tiny"
                  :bordered="false"
                  :type="
                    b.status === 'APPROVED'
                      ? 'success'
                      : b.status === 'REJECTED'
                        ? 'error'
                        : b.status === 'RETURNED'
                          ? 'default'
                          : 'warning'
                  "
                >
                  {{ BORROW_STATUS_MAP[b.status] }}
                </NTag>
                <NTag v-if="dueTag(b)" size="tiny" :bordered="false" :type="dueTag(b)!.type">
                  {{ dueTag(b)!.text }}
                </NTag>
              </div>
              <div class="borrow-meta">
                用途：{{ b.purpose }} · 申请于 {{ b.applyAt }} · 应还 {{ b.expectedReturn }}
              </div>
              <div v-if="b.opinion" class="borrow-opinion">审批意见：{{ b.opinion }}</div>
              <div v-if="b.status === 'APPROVING'" class="borrow-ops">
                <NButton size="tiny" type="success" @click="openApprove(b, 'APPROVED')">批准</NButton>
                <NButton size="tiny" type="error" @click="openApprove(b, 'REJECTED')">驳回</NButton>
              </div>
              <div v-if="b.status === 'APPROVED'" class="borrow-ops">
                <NPopconfirm @positive-click="returnBook(b)">
                  <template #trigger>
                    <NButton size="tiny">登记归还</NButton>
                  </template>
                  确认该档案已实物归还并登记？
                </NPopconfirm>
              </div>
            </div>
          </div>
          <div v-else>
            <NEmpty description="暂无借阅记录" size="small">
              <template #extra>
                <NButton
                  v-if="detail.item.status === 'IN_LIBRARY' || detail.item.status === 'PENDING_BORROW'"
                  size="small"
                  type="primary"
                  @click="openApply(detail.item)"
                >
                  发起借阅申请
                </NButton>
              </template>
            </NEmpty>
          </div>
        </div>
        <template #footer>
          <div class="m-foot detail-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton
              v-if="detail.item.status === 'IN_LIBRARY' || detail.item.status === 'PENDING_BORROW'"
              size="small"
              type="success"
              @click="openApply(detail.item)"
            >
              借阅申请
            </NButton>
            <NPopconfirm v-if="detail.item.status !== 'DESTROYED'" @positive-click="destroy(detail.item)">
              <template #trigger>
                <NButton size="small" type="error" :disabled="detail.item.classify === 'CONFIDENTIAL'">
                  鉴定销毁
                </NButton>
              </template>
              确认对该档案进行销毁鉴定？机密档案须经专项审批。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 借阅申请 -->
    <NDrawer v-model:show="applyModal.show" :width="520" placement="right">
      <NDrawerContent title="借阅申请" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>
              借阅人
              <i>*</i>
            </label>
            <NInput v-model:value="applyModal.form.borrower" size="small" />
          </div>
          <div class="f-row">
            <label>
              所属部门
              <i>*</i>
            </label>
            <NInput v-model:value="applyModal.form.dept" size="small" />
          </div>
          <div class="f-row">
            <label>
              应还日期
              <i>*</i>
            </label>
            <NDatePicker
              v-model:formatted-value="applyModal.form.expectedReturn"
              type="date"
              size="small"
              value-format="yyyy-MM-dd"
              :min="TODAY"
              placeholder="选择应还日期"
              style="width: 100%"
            />
          </div>
          <div class="f-row span2">
            <label>
              借阅用途
              <i>*</i>
            </label>
            <NInput v-model:value="applyModal.form.purpose" type="textarea" size="small" :rows="3" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="applyModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="applyModal.saving" @click="submitApply">提交申请</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 借阅审批意见 -->
    <NDrawer v-model:show="approveModal.show" :width="460" placement="right">
      <NDrawerContent :title="approveModal.decision === 'APPROVED' ? '批准借阅' : '驳回借阅'" closable>
        <div class="f-row span2">
          <label>
            审批意见
            <i v-if="approveModal.decision === 'REJECTED'">*</i>
          </label>
          <NInput
            v-model:value="approveModal.opinion"
            type="textarea"
            size="small"
            :rows="4"
            :placeholder="approveModal.decision === 'REJECTED' ? '驳回必须填写具体原因' : '可填写借阅要求与归还提醒'"
          />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="approveModal.show = false">取消</NButton>
            <NButton
              size="small"
              :type="approveModal.decision === 'APPROVED' ? 'success' : 'error'"
              :loading="approveModal.saving"
              @click="submitApprove"
            >
              确认{{ approveModal.decision === 'APPROVED' ? '批准' : '驳回' }}
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- B 批：编辑 / 删除档案记录（内存态，刷新复位） -->
    <GapBCrudHost
      ref="gapBHost"
      v-model:rows="rows"
      :fields="gapBFields"
      id-prefix="ARC"
      title="档案记录"
      edit-title="编辑档案元数据（演示）"
    />
  </AuditPage>
</template>

<style scoped>
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
  margin-left: 2px;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.cell-main,
.dt :deep(.cell-main) {
  color: var(--pv-text);
}
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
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
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-block {
  margin-top: 16px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.borrow-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.borrow-row {
  padding: 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.borrow-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.borrower {
  font-weight: 600;
  color: var(--pv-text);
}
.borrow-meta {
  color: var(--pv-muted);
  line-height: 1.5;
}
.borrow-opinion {
  color: var(--pv-text-2);
  line-height: 1.5;
}
.borrow-ops {
  display: flex;
  gap: 8px;
}
.muted {
  font-size: 12px;
  color: var(--pv-muted);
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
.detail-foot {
  flex-wrap: wrap;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
</style>

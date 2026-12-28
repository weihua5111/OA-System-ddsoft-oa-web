<script setup lang="ts">
// 20261226：需求追溯 FE-W05-03（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-I05 整改督办与升级。
// 督办单号 / 关联问题 / 单位 / 责任人 / 升级级别 / 原因 / 期限 / 状态 / 响应；
// 发起督办、登记响应、级别升级、办结；筛选分页与详情抽屉。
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
import { remediationApi } from '../api/remediation-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { ESC_LEVEL_MAP, ESC_STATUS_MAP, escLevelTagType } from '../demo/ext/remediation-ext';
import type { EscLevel, Escalation, Issue } from '../demo/ext/remediation-ext';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { downloadCsv, fileStamp } from '../demo/ext/depth-C05';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditRemedyEscalation' });

const loading = ref(false);
const exporting = ref(false);
const err = ref('');
const rows = ref<Escalation[]>([]);
const total = ref(0);
const issues = ref<Issue[]>([]);

const query = reactive({
  keyword: '',
  status: null as string | null,
  level: null as string | null,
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

const statusOptions = Object.entries(ESC_STATUS_MAP).map(([v, l]) => ({ label: l, value: v }));
const levelOptions = Object.entries(ESC_LEVEL_MAP).map(([v, l]) => ({ label: l, value: v }));
const issueOptions = computed(() => issues.value.map(i => ({ label: `${i.id} · ${i.title}`, value: i.id })));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, all] = await Promise.all([
      remediationApi.escalation.page({ ...query, pageNum: query.pageNum, pageSize: query.pageSize }),
      remediationApi.issue.page({ pageNum: 1, pageSize: 500 })
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    issues.value = all.rows || [];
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
  query.level = null;
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉（提前声明，供编辑保存后刷新） ----------------

const detail = reactive({ show: false, item: null as Escalation | null });

async function refreshDetail(id: string): Promise<void> {
  try {
    detail.item = await remediationApi.escalation.get(id);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 发起 / 编辑督办 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  editingId: '' as string,
  form: { issueId: '', level: 'LEVEL1' as EscLevel, reason: '', deadline: '' as string | null }
});

function openCreate(): void {
  createModal.editingId = '';
  createModal.form = {
    issueId: '',
    level: 'LEVEL1',
    reason: '',
    deadline: dayjs().add(15, 'day').format('YYYY-MM-DD')
  };
  createModal.show = true;
}

function openEdit(item: Escalation): void {
  createModal.editingId = item.id;
  createModal.form = {
    issueId: item.issueId,
    level: item.level,
    reason: item.reason,
    deadline: item.deadline
  };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.reason.trim()) {
    toastError('请填写督办原因');
    return;
  }
  if (!createModal.form.deadline) {
    toastError('请选择督办期限');
    return;
  }
  if (!createModal.editingId && !createModal.form.issueId) {
    toastError('请选择关联问题');
    return;
  }
  createModal.saving = true;
  try {
    if (createModal.editingId) {
      await remediationApi.escalation.update(createModal.editingId, {
        level: createModal.form.level,
        reason: createModal.form.reason,
        deadline: createModal.form.deadline
      });
      toastOk('督办单已更新并留痕');
      if (detail.item?.id === createModal.editingId) await refreshDetail(createModal.editingId);
    } else {
      await remediationApi.escalation.create({ ...createModal.form, deadline: createModal.form.deadline });
      toastOk('督办单已发起');
    }
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 响应 / 升级 / 办结 ----------------

async function openDetail(item: Escalation): Promise<void> {
  detail.item = null;
  detail.show = true;
  await refreshDetail(item.id);
}

async function removeRow(item: Escalation): Promise<void> {
  try {
    await remediationApi.escalation.remove(item.id);
    toastOk(`督办单 ${item.id} 已撤销`);
    if (detail.item?.id === item.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportCsv(): Promise<void> {
  exporting.value = true;
  try {
    const page = await remediationApi.escalation.page({ ...query, pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的督办单');
      return;
    }
    downloadCsv(
      `整改督办清单-${fileStamp()}.csv`,
      ['督办单号', '关联问题', '被督办单位', '责任人', '升级级别', '督办原因', '发起日期', '期限', '状态', '响应说明'],
      list.map(e => [
        e.id,
        e.issueNo,
        e.unit,
        e.owner,
        ESC_LEVEL_MAP[e.level],
        e.reason,
        e.createdAt.slice(0, 10),
        e.deadline,
        ESC_STATUS_MAP[e.status],
        e.response || ''
      ])
    );
    toastOk(`已导出当前筛选全量 ${list.length} 条督办单（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  } finally {
    exporting.value = false;
  }
}

const respondModal = reactive({ show: false, saving: false, id: '', opinion: '' });

function openRespond(item: Escalation): void {
  respondModal.id = item.id;
  respondModal.opinion = '';
  respondModal.show = true;
}

async function submitRespond(): Promise<void> {
  if (!respondModal.opinion.trim()) {
    toastError('请填写响应说明');
    return;
  }
  respondModal.saving = true;
  try {
    await remediationApi.escalation.respond(respondModal.id, respondModal.opinion);
    toastOk('响应已登记');
    respondModal.show = false;
    await load();
    if (detail.item?.id === respondModal.id) await refreshDetail(respondModal.id);
  } catch (e) {
    toastError(e);
  } finally {
    respondModal.saving = false;
  }
}

const ESC_ORDER: EscLevel[] = ['LEVEL1', 'LEVEL2', 'LEVEL3', 'LEVEL4'];

const escalateModal = reactive({
  show: false,
  saving: false,
  id: '',
  currentLevel: 'LEVEL1' as EscLevel,
  level: 'LEVEL2' as EscLevel
});

function openEscalate(item: Escalation): void {
  escalateModal.id = item.id;
  escalateModal.currentLevel = item.level;
  const nextIdx = Math.min(ESC_ORDER.length - 1, ESC_ORDER.indexOf(item.level) + 1);
  escalateModal.level = ESC_ORDER[nextIdx];
  escalateModal.show = true;
}

async function submitEscalate(): Promise<void> {
  if (ESC_ORDER.indexOf(escalateModal.level) <= ESC_ORDER.indexOf(escalateModal.currentLevel)) {
    toastError('升级级别须高于当前级别');
    return;
  }
  escalateModal.saving = true;
  try {
    await remediationApi.escalation.escalate(escalateModal.id, escalateModal.level);
    toastOk('级别已升级');
    escalateModal.show = false;
    await load();
    if (detail.item?.id === escalateModal.id) await refreshDetail(escalateModal.id);
  } catch (e) {
    toastError(e);
  } finally {
    escalateModal.saving = false;
  }
}

function escStatusType(status: string): 'success' | 'error' | 'info' {
  if (status === 'CLOSED') return 'success';
  if (status === 'ESCALATED') return 'error';
  return 'info';
}

async function closeEscalation(item: Escalation): Promise<void> {
  try {
    await remediationApi.escalation.close(item.id);
    toastOk('督办单已办结');
    await load();
    if (detail.item?.id === item.id) await refreshDetail(item.id);
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '督办单号', key: 'id', width: 110, render: (item: Escalation) => h('span', { class: 'mono' }, item.id) },
  {
    title: '关联问题',
    key: 'issueNo',
    width: 108,
    render: (item: Escalation) => h('span', { class: 'mono' }, item.issueNo)
  },
  {
    title: '被督办单位',
    key: 'unit',
    minWidth: 140,
    render: (item: Escalation) => h('div', { class: 'ellipsis' }, item.unit)
  },
  { title: '责任人', key: 'owner', width: 80 },
  {
    title: '升级级别',
    key: 'level',
    width: 110,
    render: (item: Escalation) =>
      h(NTag, { size: 'tiny', bordered: false, type: escLevelTagType(item.level) }, () => ESC_LEVEL_MAP[item.level])
  },
  {
    title: '督办原因',
    key: 'reason',
    minWidth: 180,
    render: (item: Escalation) => h('div', { class: 'ellipsis', title: item.reason }, item.reason)
  },
  {
    title: '发起日期',
    key: 'createdAt',
    width: 110,
    render: (item: Escalation) => h('span', { class: 'mono' }, item.createdAt.slice(0, 10))
  },
  {
    title: '期限',
    key: 'deadline',
    width: 100,
    render: (item: Escalation) => h('span', { class: 'mono' }, item.deadline)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (item: Escalation) =>
      h(
        NTag,
        {
          size: 'tiny',
          bordered: false,
          type: escStatusType(item.status)
        },
        () => ESC_STATUS_MAP[item.status]
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 270,
    fixed: 'right' as const,
    render: (item: Escalation) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情')
      ];
      if (item.status === 'WAITING') {
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(item) }, () => '编辑')
        );
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openRespond(item) }, () => '登记响应')
        );
      }
      if (item.status !== 'CLOSED' && item.status !== 'ESCALATED') {
        btns.push(
          h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openEscalate(item) }, () => '升级')
        );
      }
      if (item.status !== 'CLOSED') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => closeEscalation(item) },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '办结'),
              default: () => '确认该督办事项办结归档？'
            }
          )
        );
      }
      if (item.status === 'WAITING') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => removeRow(item) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '撤销'),
              default: () => `确认撤销督办单 ${item.id}？仅待响应单据可撤销，撤销后演示数据不可恢复。`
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
  <AuditPage title="整改督办与升级" desc="问题整改催办、督办、约谈与问责移交的分级跟踪与响应登记">
    <PageAiAdvice page-key="remediation/escalation" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="单号 / 问题编号 / 单位 / 责任人"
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
          v-model:value="query.level"
          size="small"
          placeholder="升级级别"
          clearable
          :options="levelOptions"
          style="width: 140px"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="exporting" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">发起督办</NButton>
    </template>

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
          :row-key="(item: Escalation) => item.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的督办单" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">发起督办</NButton>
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

    <!-- 发起 / 编辑督办 -->
    <NModal
      v-model:show="createModal.show"
      preset="card"
      :title="createModal.editingId ? '编辑督办单' : '发起督办'"
      :style="{ width: '600px' }"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            关联问题
            <i v-if="!createModal.editingId">*</i>
          </label>
          <NSelect
            v-model:value="createModal.form.issueId"
            size="small"
            :options="issueOptions"
            :disabled="!!createModal.editingId"
            placeholder="选择问题编号"
          />
        </div>
        <div class="f-row">
          <label>升级级别</label>
          <NSelect v-model:value="createModal.form.level" size="small" :options="levelOptions" />
        </div>
        <div class="f-row">
          <label>
            督办期限
            <i>*</i>
          </label>
          <NDatePicker
            v-model:formatted-value="createModal.form.deadline"
            type="date"
            size="small"
            value-format="yyyy-MM-dd"
            placeholder="选择督办截止日期"
            style="width: 100%"
          />
        </div>
        <div class="f-row span2">
          <label>
            督办原因
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.reason" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">发起</NButton>
        </div>
      </template>
    </NModal>

    <!-- 登记响应 -->
    <NModal v-model:show="respondModal.show" preset="card" title="登记督办响应" :style="{ width: '520px' }">
      <div class="f-row block">
        <label>
          响应说明
          <i>*</i>
        </label>
        <NInput
          v-model:value="respondModal.opinion"
          type="textarea"
          size="small"
          :rows="3"
          placeholder="说明整改安排、当前进展与预计闭环时间"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="respondModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="respondModal.saving" @click="submitRespond">提交</NButton>
        </div>
      </template>
    </NModal>

    <!-- 级别升级 -->
    <NModal v-model:show="escalateModal.show" preset="card" title="督办升级" :style="{ width: '480px' }">
      <div class="f-row block">
        <label>升级级别</label>
        <NSelect v-model:value="escalateModal.level" size="small" :options="levelOptions" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="escalateModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="escalateModal.saving" @click="submitEscalate">
            确认升级
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.id }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="escLevelTagType(detail.item.level)">
              {{ ESC_LEVEL_MAP[detail.item.level] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="detail.item.status === 'CLOSED' ? 'success' : 'info'">
              {{ ESC_STATUS_MAP[detail.item.status] }}
            </NTag>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>关联问题</label>
            {{ detail.item.issueNo }}
          </div>
          <div>
            <label>被督办单位</label>
            {{ detail.item.unit }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.item.owner }}
          </div>
          <div>
            <label>发起日期</label>
            {{ detail.item.createdAt }}
          </div>
          <div>
            <label>督办期限</label>
            {{ detail.item.deadline }}
          </div>
          <div>
            <label>当前级别</label>
            {{ ESC_LEVEL_MAP[detail.item.level] }}
          </div>
        </div>
        <div class="d-block">
          <label>督办原因</label>
          <p>{{ detail.item.reason }}</p>
        </div>
        <div class="d-block">
          <label>响应说明</label>
          <p>{{ detail.item.response || '尚未响应' }}</p>
        </div>
        <div class="d-block">
          <label>处理轨迹</label>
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
            <NButton v-if="detail.item.status === 'WAITING'" size="small" type="primary" @click="openEdit(detail.item)">
              编辑
            </NButton>
            <NButton
              v-if="detail.item.status === 'WAITING'"
              size="small"
              type="primary"
              @click="openRespond(detail.item)"
            >
              登记响应
            </NButton>
            <NButton
              v-if="detail.item.status !== 'CLOSED' && detail.item.status !== 'ESCALATED'"
              size="small"
              type="warning"
              @click="openEscalate(detail.item)"
            >
              升级
            </NButton>
            <NButton
              v-if="detail.item.status !== 'CLOSED'"
              size="small"
              type="success"
              @click="closeEscalation(detail.item)"
            >
              办结
            </NButton>
            <NButton v-if="detail.item.status === 'WAITING'" size="small" type="error" @click="removeRow(detail.item)">
              撤销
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
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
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
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.ellipsis,
.dt :deep(.ellipsis) {
  max-width: 200px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ops,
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

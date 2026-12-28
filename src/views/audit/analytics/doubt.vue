<script setup lang="ts">
// 20261225-chenweihua：FE-W06-07 审计疑点列表。模型命中疑点的对象、金额、风险分数与命中明细；
// 派单、反馈、转问题、转线索、关闭；详情抽屉（DoubtCard 样式）；互链模型运行、问题库、线索库。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapBCrudHost from '../components/gap/gapB-CrudHost.vue';
import { type GapBField } from '../components/gap/gapB-kit';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { analyticsCoreApi } from '../api/analytics-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c08FilterDeleted, useC08Delete, useC08Traces } from '../demo/ext/depth-C08';
import { DOUBT_STATUS_MAP, DOUBT_STATUS_OPTIONS } from '../demo/ext/analytics-core';
import type { AuditDoubt, DoubtStatus } from '../demo/ext/analytics-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAnalyticsDoubt' });

// B 批：疑点内存态新增/编辑宿主（列 render 先于下方逻辑定义，ref 提前声明）
const gapBHost = ref<InstanceType<typeof GapBCrudHost> | null>(null);

const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<AuditDoubt[]>([]);
const total = ref(0);

const query = reactive({
  keyword: '',
  status: null as string | null,
  modelName: null as string | null,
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

const modelNameOptions = computed(() =>
  [...new Set(rows.value.map(r => r.modelName))].map(name => ({ label: name, value: name }))
);

const assigneeOptions = ['王建国', '陈晓梅', '李慧', '赵磊', '孙建华', '林峰'];

function statusTagType(status: DoubtStatus): 'success' | 'warning' | 'info' | 'default' {
  switch (status) {
    case 'TO_ISSUE':
    case 'TO_CLUE':
      return 'success';
    case 'DISPATCHED':
    case 'FEEDBACK':
      return 'info';
    case 'PENDING':
      return 'warning';
    default:
      return 'default';
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await analyticsCoreApi.doubt.page({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      modelName: query.modelName || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = c08FilterDeleted('analytics.doubt', page.rows || []);
    total.value = page.total;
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

function resetQuery(): void {
  query.keyword = '';
  query.status = null;
  query.modelName = null;
  search();
}

// ---------------- 派单 / 反馈 ----------------

const dispatchModal = reactive({ show: false, id: '', assignee: '', saving: false });
const feedbackModal = reactive({ show: false, id: '', note: '', saving: false });
/** 行级流转动作 loading */
const actingId = ref('');

function isClosed(r: AuditDoubt): boolean {
  return r.status === 'CLOSED';
}

function openDispatch(item: AuditDoubt): void {
  dispatchModal.id = item.id;
  dispatchModal.assignee = item.assignee || '';
  dispatchModal.show = true;
}

async function submitDispatch(): Promise<void> {
  if (!dispatchModal.assignee) {
    toastError('请选择承办人');
    return;
  }
  dispatchModal.saving = true;
  try {
    await analyticsCoreApi.doubt.dispatch(dispatchModal.id, dispatchModal.assignee);
    toastOk('疑点已派单，派单时间与承办人已留痕');
    dispatchModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    dispatchModal.saving = false;
  }
}

function openFeedback(item: AuditDoubt): void {
  feedbackModal.id = item.id;
  feedbackModal.note = item.feedbackNote || '';
  feedbackModal.show = true;
}

async function submitFeedback(): Promise<void> {
  if (!feedbackModal.note.trim()) {
    toastError('请填写反馈说明');
    return;
  }
  feedbackModal.saving = true;
  try {
    await analyticsCoreApi.doubt.feedback(feedbackModal.id, feedbackModal.note.trim());
    toastOk('反馈已提交，反馈内容与时间已留痕');
    feedbackModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    feedbackModal.saving = false;
  }
}

async function toIssue(item: AuditDoubt): Promise<void> {
  actingId.value = item.id;
  try {
    const code = await analyticsCoreApi.doubt.toIssue(item.id);
    toastOk(`已转问题库，生成问题编号 ${code}`);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    actingId.value = '';
  }
}

async function toClue(item: AuditDoubt): Promise<void> {
  actingId.value = item.id;
  try {
    const code = await analyticsCoreApi.doubt.toClue(item.id);
    toastOk(`已转线索库，生成线索编号 ${code}`);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    actingId.value = '';
  }
}

async function close(item: AuditDoubt): Promise<void> {
  actingId.value = item.id;
  try {
    await analyticsCoreApi.doubt.close(item.id);
    toastOk('疑点已关闭归档');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    actingId.value = '';
  }
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as AuditDoubt | null });
const { removingId, removeOne } = useC08Delete('analytics.doubt', load, {
  entityLabel: '疑点',
  closeDetail: () => {
    detail.show = false;
  }
});
const { traces: detailTraces, refresh: refreshTraces } = useC08Traces('analytics.doubt');
const hitDetailList = ref<string[]>([]);
const newHitDetail = ref('');

function addHitDetail(): void {
  const v = newHitDetail.value.trim();
  if (!v) {
    toastError('请填写命中明细内容');
    return;
  }
  hitDetailList.value.push(v);
  if (detail.item) detail.item.hitDetails = [...hitDetailList.value];
  newHitDetail.value = '';
  toastOk('命中明细已追加（演示内存态）');
}

function removeHitDetail(index: number): void {
  hitDetailList.value.splice(index, 1);
  if (detail.item) detail.item.hitDetails = [...hitDetailList.value];
}

async function openDetail(item: AuditDoubt): Promise<void> {
  try {
    detail.item = await analyticsCoreApi.doubt.detail(item.id);
    hitDetailList.value = [...(detail.item.hitDetails || [])];
    detail.show = true;
    refreshTraces(item.id);
  } catch (e) {
    toastError(e);
  }
}

function scoreClass(score: number): string {
  if (score >= 80) return 'score-high';
  if (score >= 60) return 'score-mid';
  return 'score-low';
}

const columns = [
  { title: '疑点编号', key: 'code', width: 110, render: (r: AuditDoubt) => h('span', { class: 'mono' }, r.code) },
  {
    title: '模型名称',
    key: 'modelName',
    minWidth: 140,
    render: (r: AuditDoubt) => h('span', { class: 'ellipsis', title: r.modelName }, r.modelName)
  },
  {
    title: '疑点对象',
    key: 'object',
    minWidth: 140,
    render: (r: AuditDoubt) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.object)
  },
  {
    title: '涉及金额(万元)',
    key: 'amount',
    width: 120,
    render: (r: AuditDoubt) => h('span', { class: 'num' }, r.amount)
  },
  {
    title: '风险分数',
    key: 'riskScore',
    width: 90,
    render: (r: AuditDoubt) =>
      h(
        'span',
        {
          class: ['score', scoreClass(r.riskScore)]
        },
        r.riskScore
      )
  },
  {
    title: '疑点原因',
    key: 'reason',
    minWidth: 200,
    render: (r: AuditDoubt) => h('span', { class: 'ellipsis', title: r.reason }, r.reason)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: AuditDoubt) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => DOUBT_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 326,
    fixed: 'right' as const,
    render: (r: AuditDoubt) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => gapBHost.value?.openEdit(r) },
          () => '编辑'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeOne(r.id, r.code) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'error', size: 'tiny', loading: removingId.value === r.id }, () => '删除'),
            default: () => `确认删除疑点「${r.code}」？演示内存态，刷新复位。`
          }
        ),
        h(
          NButton,
          { text: true, type: 'info', size: 'tiny', disabled: isClosed(r), onClick: () => openDispatch(r) },
          () => '派单'
        ),
        h(
          NButton,
          { text: true, type: 'info', size: 'tiny', disabled: isClosed(r), onClick: () => openFeedback(r) },
          () => '反馈'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => toIssue(r) },
          {
            trigger: () =>
              h(
                NButton,
                {
                  text: true,
                  type: 'warning',
                  size: 'tiny',
                  loading: actingId.value === r.id,
                  disabled: r.status === 'TO_ISSUE' || isClosed(r)
                },
                () => (r.status === 'TO_ISSUE' ? '已转问题' : '转问题')
              ),
            default: () => '确认将该疑点转入问题库？转换后可在问题库跟踪整改闭环。'
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => toClue(r) },
          {
            trigger: () =>
              h(
                NButton,
                {
                  text: true,
                  type: 'warning',
                  size: 'tiny',
                  loading: actingId.value === r.id,
                  disabled: r.status === 'TO_CLUE' || isClosed(r)
                },
                () => (r.status === 'TO_CLUE' ? '已转线索' : '转线索')
              ),
            default: () => '确认将该疑点转入线索库？转换后可在线索库跟踪核查。'
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => close(r) },
          {
            trigger: () =>
              h(
                NButton,
                { text: true, type: 'default', size: 'tiny', loading: actingId.value === r.id, disabled: isClosed(r) },
                () => (isClosed(r) ? '已关闭' : '关闭')
              ),
            default: () => '确认关闭该疑点？关闭后将不再参与派单与流转。'
          }
        )
      ])
  }
];

// B 批：疑点内存态新增/编辑字段（删除沿用既有二次确认，刷新复位）
const gapBFields: GapBField[] = [
  { key: 'code', label: '疑点编号', required: true },
  { key: 'modelName', label: '命中模型', required: true },
  { key: 'object', label: '疑点对象', required: true, span: 2 },
  { key: 'amount', label: '涉及金额(元)', type: 'number', min: 0 },
  { key: 'riskScore', label: '风险评分', type: 'number', min: 0, max: 100 },
  { key: 'assignee', label: '承办人' },
  { key: 'foundAt', label: '发现时间', placeholder: 'YYYY-MM-DD HH:mm' },
  { key: 'status', label: '状态', type: 'select', options: DOUBT_STATUS_OPTIONS },
  { key: 'reason', label: '疑点原因', type: 'textarea', span: 2, required: true }
];
</script>

<template>
  <AuditPage title="审计疑点列表" desc="模型命中的审计疑点台账：派单复核、反馈核实、转问题库或线索库、关闭归档">
    <PageAiAdvice page-key="analytics/doubt" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="对象 / 原因 / 编号 / 模型"
          clearable
          class="f-keyword"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.modelName"
          size="small"
          placeholder="模型"
          clearable
          class="f-select"
          :options="modelNameOptions"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          class="f-select"
          :options="DOUBT_STATUS_OPTIONS"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="resetQuery">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="gapBHost?.openCreate()">新增疑点</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <PanelCard title="疑点清单" extra="转问题 / 转线索后在对应台账跟踪闭环">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: AuditDoubt) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的疑点，疑点由模型运行命中后生成" size="small">
              <NButton size="small" type="primary" @click="router.push('/audit/analytics/run')">前往模型运行</NButton>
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

    <!-- 派单 -->
    <NDrawer v-model:show="dispatchModal.show" :width="440" placement="right">
      <NDrawerContent title="疑点派单" closable>
        <div class="f-row">
          <label>
            承办人
            <i>*</i>
          </label>
          <NSelect
            v-model:value="dispatchModal.assignee"
            size="small"
            :options="assigneeOptions.map(a => ({ label: a, value: a }))"
          />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="dispatchModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="dispatchModal.saving" @click="submitDispatch">
              确认派单
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 反馈 -->
    <NDrawer v-model:show="feedbackModal.show" :width="480" placement="right">
      <NDrawerContent title="疑点反馈" closable>
        <div class="f-row span2">
          <label>
            反馈说明
            <i>*</i>
          </label>
          <NInput v-model:value="feedbackModal.note" type="textarea" size="small" :rows="4" />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="feedbackModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="feedbackModal.saving" @click="submitFeedback">
              提交反馈
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 详情抽屉 DoubtCard -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="doubt-card">
          <div class="d-head">
            <div class="d-name">{{ detail.item.object }}</div>
            <div class="d-meta">
              <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
                {{ DOUBT_STATUS_MAP[detail.item.status] }}
              </NTag>
              <span>编号 {{ detail.item.code }}</span>
              <span>发现时间 {{ detail.item.foundAt }}</span>
            </div>
          </div>

          <div class="backtest-row">
            <div class="bt-item">
              <span class="bt-label">涉及金额(万元)</span>
              <span class="bt-value">{{ detail.item.amount }}</span>
            </div>
            <div class="bt-item">
              <span class="bt-label">风险分数</span>
              <span class="bt-value">{{ detail.item.riskScore }}</span>
            </div>
            <div class="bt-item">
              <span class="bt-label">承办人</span>
              <span class="bt-value">{{ detail.item.assignee || '未派单' }}</span>
            </div>
          </div>

          <div class="d-block">
            <label>命中模型</label>
            <p>{{ detail.item.modelName }}</p>
          </div>
          <div class="d-block">
            <label>疑点原因</label>
            <p>{{ detail.item.reason }}</p>
          </div>
          <div class="d-block">
            <div class="sub-head">
              <label>命中明细（{{ hitDetailList.length }}）</label>
            </div>
            <div class="chips">
              <NTag
                v-for="(hit, idx) in hitDetailList"
                :key="`${hit}-${idx}`"
                size="small"
                :bordered="false"
                type="info"
              >
                {{ hit }}
                <NButton text size="tiny" type="error" class="chip-del" @click="removeHitDetail(idx)">×</NButton>
              </NTag>
              <NEmpty v-if="!hitDetailList.length" description="暂无命中明细，可手工补充" size="small" />
            </div>
            <div class="hit-add">
              <NInput
                v-model:value="newHitDetail"
                size="small"
                placeholder="补充命中明细，如：凭证号 / 合同号 / 异常金额"
                @keyup.enter="addHitDetail"
              />
              <NButton size="small" type="primary" ghost @click="addHitDetail">追加</NButton>
            </div>
          </div>
          <div v-if="detail.item.dispatchedAt || detail.item.assignee" class="d-block">
            <label>派单留痕</label>
            <p>
              承办人：{{ detail.item.assignee || '未派单' }}
              <span v-if="detail.item.dispatchedAt">（派单时间 {{ detail.item.dispatchedAt }}）</span>
            </p>
          </div>
          <div v-if="detail.item.feedbackNote" class="d-block">
            <label>反馈说明{{ detail.item.feedbackAt ? `（${detail.item.feedbackAt}）` : '' }}</label>
            <p>{{ detail.item.feedbackNote }}</p>
          </div>
          <div v-if="detail.item.issueCode || detail.item.clueCode" class="d-block">
            <label>关联编号</label>
            <p v-if="detail.item.issueCode">问题库编号：{{ detail.item.issueCode }}</p>
            <p v-if="detail.item.clueCode">线索库编号：{{ detail.item.clueCode }}</p>
          </div>

          <div class="d-block">
            <div class="sub-head"><span>操作留痕</span></div>
            <div v-if="!detailTraces.length" class="trace-empty">暂无本会话操作留痕</div>
            <div v-for="t in detailTraces" :key="t.at + t.action" class="trace-row">
              <span class="trace-time">{{ t.at }}</span>
              <span class="trace-action">{{ t.action }}</span>
              <span class="trace-note">{{ t.note }}</span>
              <span class="trace-operator">{{ t.operator }}</span>
            </div>
          </div>

          <div class="link-row">
            <NButton text type="primary" size="tiny" @click="router.push('/audit/analytics/run')">模型运行记录</NButton>
            <NButton text type="primary" size="tiny" @click="router.push('/audit/issue/list')">问题库</NButton>
            <NButton text type="primary" size="tiny" @click="router.push('/audit/clue/list')">线索库</NButton>
          </div>
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton
              size="small"
              type="info"
              :disabled="!detail.item || isClosed(detail.item)"
              @click="detail.item && openDispatch(detail.item)"
            >
              派单
            </NButton>
            <NButton
              size="small"
              type="info"
              :disabled="!detail.item || isClosed(detail.item)"
              @click="detail.item && openFeedback(detail.item)"
            >
              反馈
            </NButton>
            <NPopconfirm @positive-click="detail.item && close(detail.item)">
              <template #trigger>
                <NButton size="small" :disabled="!detail.item || isClosed(detail.item)">关闭疑点</NButton>
              </template>
              确认关闭该疑点？关闭后不再参与流转。
            </NPopconfirm>
            <NPopconfirm @positive-click="detail.item && removeOne(detail.item.id, detail.item.code)">
              <template #trigger>
                <NButton size="small" type="error" ghost :disabled="!detail.item">删除</NButton>
              </template>
              确认删除该疑点？演示内存态，刷新复位。
            </NPopconfirm>
            <NButton size="small" @click="detail.show = false">关闭抽屉</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
    <!-- B 批：新增 / 编辑疑点（内存态） -->
    <GapBCrudHost
      ref="gapBHost"
      v-model:rows="rows"
      :fields="gapBFields"
      id-prefix="DOUBT"
      title="审计疑点"
      create-title="新增疑点（演示）"
      edit-title="编辑疑点（演示）"
    />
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
.f-keyword {
  width: 230px;
}
.f-select {
  width: 170px;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
  display: block;
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.score) {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.dt :deep(.score-high) {
  color: rgb(var(--error-color));
}
.dt :deep(.score-mid) {
  color: rgb(var(--warning-color));
}
.dt :deep(.score-low) {
  color: var(--pv-text-2);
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
.f-row span {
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
.doubt-card {
  min-width: 0;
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
.backtest-row {
  display: flex;
  gap: 24px;
  margin-bottom: 12px;
}
.bt-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.bt-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.bt-value {
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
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
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.link-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding-top: 8px;
  border-top: 1px solid var(--pv-border-soft);
}
</style>

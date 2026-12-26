<script setup lang="ts">
// 20261115-mavis：专家 / 评委工作台（待办、评审任务、在线打分、评审概览与报告签署、回避提示）。
// 依赖：demo/procurement-portal.ts（expertTodos / expertAssignments / evaluationOverview / expertBidOptions）、
//       demo/procurement.ts（submitScore / reportEvaluation / 状态字典）、demo/identity.ts（身份与权限）。
// 被依赖：路由 /procurement/workbench/expert。
// 约束：投标人一律匿名编号，不出现供应商名称；打分与报告只走数据层动作函数；权限判定只用 can。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NInputNumber, NSelect, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { evaluationOverview, expertAssignments, expertBidOptions, expertTodos } from '../../demo/procurement-portal';
import type { ExpertAssignment } from '../../demo/procurement-portal';
import { evaluationStatusLabel, reportEvaluation, submitScore } from '../../demo/procurement';
import { ROLE_LABEL, can, currentIdentity, identitiesOf } from '../../demo/identity';
import { pushToast } from '../../demo/store';
import PqSiteShell from '../components/PqSiteShell.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';

defineOptions({ name: 'PqSiteWorkbenchExpert' });

type TagType = 'default' | 'info' | 'success' | 'warning' | 'error';

const router = useRouter();

const role = computed(() => currentIdentity.value);
const isGuest = computed(() => role.value === 'guest');
const allowed = computed(() => can(role.value, 'viewExpert'));
const partyId = computed(() => identitiesOf(role.value)[0]?.partyId ?? '');

const todos = computed(() => expertTodos(partyId.value).filter(t => t.status === 'open'));
const assignments = computed(() => expertAssignments(partyId.value));
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => assignments.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function fmtDate(value?: string): string {
  return value ? value.slice(0, 10) : '—';
}

function statusTag(status: string): TagType {
  if (status === 'reported') return 'success';
  if (status === 'scored') return 'info';
  if (status === 'reviewing') return 'warning';
  return 'default';
}

function go(link: string): void {
  router.push(link);
}

// 打分弹窗
const showScore = ref(false);
const scoreTarget = ref<ExpertAssignment | null>(null);
const scoreForm = ref({ bidId: '', price: 80, tech: 80, commercial: 80, delivery: 80 });

const bidOptions = computed(() => {
  const target = scoreTarget.value;
  if (!target) return [];
  return expertBidOptions(target.evaluationId);
});

function openScore(row: ExpertAssignment): void {
  scoreTarget.value = row;
  const options = expertBidOptions(row.evaluationId);
  scoreForm.value = {
    bidId: options.length ? options[0].value : '',
    price: 80,
    tech: 80,
    commercial: 80,
    delivery: 80
  };
  showScore.value = true;
}

function doScore(): void {
  const target = scoreTarget.value;
  if (!target) return;
  if (!scoreForm.value.bidId) {
    pushToast('warning', '请选择投标人');
    return;
  }
  try {
    submitScore(target.evaluationId, {
      expertId: partyId.value,
      bidId: scoreForm.value.bidId,
      price: scoreForm.value.price,
      tech: scoreForm.value.tech,
      commercial: scoreForm.value.commercial,
      delivery: scoreForm.value.delivery
    });
    showScore.value = false;
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

// 概览抽屉
const showOverview = ref(false);
const overviewId = ref('');
const overview = computed(() => evaluationOverview(overviewId.value, partyId.value));

function openOverview(row: ExpertAssignment): void {
  overviewId.value = row.evaluationId;
  showOverview.value = true;
}

function doSign(): void {
  if (!overviewId.value) return;
  try {
    reportEvaluation(overviewId.value);
  } catch {
    // 数据层已通过 pushToast 提示拦截原因并写入审计留痕，页面不再重复提示
  }
}

// 表格
const columns = computed<DataTableColumns<ExpertAssignment>>(() => [
  { title: '项目', key: 'projectName', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '标段', key: 'lotTitle', minWidth: 132, ellipsis: { tooltip: true } },
  { title: '评标办法', key: 'method', minWidth: 132, ellipsis: { tooltip: true } },
  { title: '身份', key: 'role', width: 90 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row =>
      h(
        NTag,
        { size: 'small', type: statusTag(row.status), bordered: false },
        () => evaluationStatusLabel[row.status as keyof typeof evaluationStatusLabel] || row.status
      )
  },
  { title: '打分进度', key: 'scored', width: 100, render: row => `${row.scored} / ${row.totalBids}` },
  {
    title: '回避提示',
    key: 'avoidHint',
    minWidth: 132,
    render: row =>
      row.avoidHint
        ? h(NTag, { size: 'small', type: 'warning', bordered: false }, () => '需回避')
        : h('span', { class: 'muted' }, '—')
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: row =>
      h('div', { class: 'row-actions' }, [
        h(NButton, { size: 'tiny', tertiary: true, onClick: () => openOverview(row) }, () => '概览'),
        h(
          NButton,
          {
            size: 'tiny',
            type: 'primary',
            tertiary: true,
            disabled: Boolean(row.avoidHint),
            onClick: () => openScore(row)
          },
          () => '打分'
        )
      ])
  }
]);

const modalStyle = { width: '560px' };
</script>

<template>
  <PqSiteShell>
    <div class="page">
      <section v-if="isGuest" class="panel guest">
        <h1>专家工作台</h1>
        <p class="desc">评标专家与评委登录后可查看评审任务、在线打分并签署评审报告。</p>
        <div class="guest-actions">
          <NButton type="primary" @click="go('/procurement/login')">登录</NButton>
          <NButton quaternary @click="go('/procurement')">回到首页</NButton>
        </div>
      </section>

      <section v-else-if="!allowed" class="panel guest">
        <h1>专家工作台</h1>
        <p class="desc">当前身份（{{ ROLE_LABEL[role] }}）没有评审权限，请切换到专家或评委身份。</p>
        <div class="guest-actions">
          <NButton type="primary" @click="go('/procurement/workbench')">返回工作台</NButton>
        </div>
      </section>

      <template v-else>
        <header class="head">
          <h1>专家工作台</h1>
          <p>评审任务按标段排列，投标人以匿名编号展示；命中回避关联的标段不可打分</p>
        </header>

        <section class="panel">
          <div class="panel-head">
            <h2>我的待办</h2>
            <span class="count">{{ todos.length }} 项</span>
          </div>
          <div v-if="todos.length" class="todo-list">
            <div v-for="t in todos" :key="t.id" class="todo">
              <div class="todo-main">
                <span class="todo-title">{{ t.title }}</span>
                <span class="todo-meta">截止 {{ fmtDate(t.dueAt) }}</span>
              </div>
              <NButton size="small" type="primary" tertiary @click="go(t.link)">去处理</NButton>
            </div>
          </div>
          <NEmpty v-else description="没有待处理的评审事项" class="empty" />
        </section>

        <section class="panel">
          <div class="panel-head">
            <h2>评审任务</h2>
            <span class="count">{{ assignments.length }} 个标段</span>
          </div>
          <NDataTable
            :ref="setTable"
            :columns="columns"
            :data="assignments"
            :row-key="(row: ExpertAssignment) => row.evaluationId"
            :bordered="false"
            size="small"
            :max-height="560"
            :scroll-x="1000"
            :pagination="pagination"
          >
            <template #empty>
              <NEmpty description="暂无评审任务" />
            </template>
          </NDataTable>
        </section>
      </template>
    </div>

    <NModal
      :show="showScore"
      preset="card"
      title="评审打分"
      :style="modalStyle"
      @update:show="(v: boolean) => (showScore = v)"
    >
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="投标人">
          <NSelect
            :value="scoreForm.bidId"
            :options="bidOptions"
            placeholder="选择投标人（匿名编号）"
            @update:value="(v: string) => (scoreForm.bidId = v)"
          />
        </NFormItem>
        <NFormItem label="技术分">
          <NInputNumber
            :value="scoreForm.tech"
            :min="0"
            :max="100"
            @update:value="(v: number | null) => (scoreForm.tech = v ?? 0)"
          />
        </NFormItem>
        <NFormItem label="商务分">
          <NInputNumber
            :value="scoreForm.commercial"
            :min="0"
            :max="100"
            @update:value="(v: number | null) => (scoreForm.commercial = v ?? 0)"
          />
        </NFormItem>
        <NFormItem label="价格分">
          <NInputNumber
            :value="scoreForm.price"
            :min="0"
            :max="100"
            @update:value="(v: number | null) => (scoreForm.price = v ?? 0)"
          />
        </NFormItem>
        <NFormItem label="交期分">
          <NInputNumber
            :value="scoreForm.delivery"
            :min="0"
            :max="100"
            @update:value="(v: number | null) => (scoreForm.delivery = v ?? 0)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showScore = false">取消</NButton>
          <NButton type="primary" @click="doScore">提交打分</NButton>
        </NSpace>
      </template>
    </NModal>

    <NDrawer :show="showOverview" :width="560" title="评审概览" @update:show="(v: boolean) => (showOverview = v)">
      <template v-if="overview">
        <NDescriptions :column="1" label-placement="left" bordered size="small">
          <NDescriptionsItem label="评标办法">{{ overview.method }}</NDescriptionsItem>
          <NDescriptionsItem label="评分权重">{{ overview.weightsLabel }}</NDescriptionsItem>
          <NDescriptionsItem label="投标人数量">{{ overview.bidCount }} 家</NDescriptionsItem>
          <NDescriptionsItem label="已收评分">{{ overview.scoredCount }} 条</NDescriptionsItem>
        </NDescriptions>
        <div class="sec-title">我的打分</div>
        <div v-if="overview.myScores.length" class="score-list">
          <div v-for="s in overview.myScores" :key="s.bidLabel" class="score-row">
            <span>{{ s.bidLabel }}</span>
            <span class="score-total">{{ s.total.toFixed(2) }} 分</span>
          </div>
        </div>
        <NEmpty v-else description="尚未打分" class="empty" />
        <div class="sec-title">评审报告</div>
        <div class="report">{{ overview.report || '尚未出具评审报告' }}</div>
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton type="primary" :disabled="!overview || Boolean(overview.report)" @click="doSign">
            签署评审报告
          </NButton>
        </NSpace>
      </template>
    </NDrawer>
  </PqSiteShell>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* 20261115-chenweihua：页头标题与说明改一行显示（基线对齐），窄屏放不下时整段换行 */
.head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.head h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
}
.head p {
  margin: 0;
  font-size: 13px;
  color: var(--pv-muted);
}
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.guest h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
}
.desc {
  margin: 4px 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.guest-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}
.panel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 10px;
  margin-bottom: 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-head h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.count {
  font-size: 12px;
  color: var(--pv-muted);
}
.todo-list {
  display: flex;
  flex-direction: column;
}
.todo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.todo:last-child {
  border-bottom: 0;
}
.todo-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.todo-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.todo-meta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-faint);
}
.row-actions {
  display: flex;
  gap: 2px;
}
.muted {
  color: var(--pv-faint);
}
.sec-title {
  margin: 16px 0 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.score-list {
  display: flex;
  flex-direction: column;
}
.score-row {
  display: flex;
  justify-content: space-between;
  padding: 8px 4px;
  font-size: 13px;
  color: var(--pv-text-2);
  border-bottom: 1px solid var(--pv-border-soft);
}
.score-row:last-child {
  border-bottom: 0;
}
.score-total {
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.report {
  padding: 10px 12px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--pv-text-2);
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.empty {
  padding: 24px 0;
}
</style>

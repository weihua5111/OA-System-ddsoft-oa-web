<script setup lang="ts">
/**
 * OKR KR 详情（O6）
 *
 * 20261106-chenweihua：接线真实契约，七处纠正
 * 1. 🔴 取数按 id 单查（`fetchKeyResultById` / `fetchCheckinHistory` / `fetchChainByKr` /
 *    `fetchBlockersByKr` / `fetchScoreByKr`）。旧写法把全部 KR、全部打卡、全部阻塞、全部评分
 *    拉回前端再 filter —— 数据量一涨，详情页就是全仓最慢的一页，且口径与列表页不一致。
 * 2. 🔴 无 id 提示后回列表，不再兜底到「列表第一条」。接了真接口，兜底展示的是**另一条 KR** 的数据。
 * 3. 🔴 只读判据换成后端真实的那一条：`assertCycleWritable` 只拦 `cycle.status === 'archived'`。
 *    旧的 `kr.status === 'DONE' && kr.cycleId === 'c2'` 是 mock 时代写死的常量，
 *    真环境里既锁不住已归档周期，又会把没归档的 KR 误锁。
 * 4. 字段名与入参对齐后端：`cycleWeek`（不是 week）、`progressDesc`（不是 progressNote）、
 *    `adjustReason`（不是 finalReason）；`finalizeScore` 是 (id, finalScore, adjustReason) 三参。
 *    旧代码传的 `finalAchievement` 后端没有这一列。
 * 5. 阻塞从只读列表换成 `KrBlockerPanel`：后端 6 个阻塞写接口此前在前端**零调用方**，整个能力不可达。
 * 6. 表单下沉 `KrFormDrawer`、头部下沉 `KrDetailHeader`，与列表页共用同一套校验与展示口径。
 * 7. 🔴 打卡周次走 `clampedCycleWeek`：后端对超出 `[1, weekCount]` 的周次直接报「打卡周次超出周期范围」。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  closeBlocker,
  createBlocker,
  createCheckin,
  createPlan,
  escalateBlocker,
  fetchBlockersByKr,
  fetchChainByKr,
  fetchCheckinHistory,
  fetchCycleById,
  fetchKeyResultById,
  fetchLinkSuggestion,
  fetchObjectiveById,
  fetchPlansByKr,
  fetchScoreByKr,
  finalizeScore,
  linkTask,
  markBlockerResolving,
  removeBlocker,
  removeKeyResult,
  resolveBlocker,
  saveSuggestedScore,
  updateKeyResult,
  updatePlan,
  withdrawBlockerEscalation
} from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import type { RelatePickedItem } from '@/components/relate-picker/modules';
import type { Task } from '@/types/api/collab-task';
import TaskFormDrawer from '@/views/collab-task/components/TaskFormDrawer.vue';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import CheckinForm from '@/views/okr/components/CheckinForm.vue';
import KrBlockerPanel from '@/views/okr/components/KrBlockerPanel.vue';
import KrDetailHeader from '@/views/okr/components/KrDetailHeader.vue';
import KrFormDrawer from '@/views/okr/components/KrFormDrawer.vue';
import KrTaskPanel from '@/views/okr/components/KrTaskPanel.vue';
import OkrRelationPanel from '@/views/okr/components/OkrRelationPanel.vue';
import OkrReportPanel from '@/views/okr/components/OkrReportPanel.vue';
import OkrAttachList from '@/views/okr/components/OkrAttachList.vue';
import PlanFormModal from '@/views/okr/components/PlanFormModal.vue';
import { planStatusMeta } from '@/views/okr/utils/planTree';
import ScoreFinalize from '@/views/okr/components/ScoreFinalize.vue';
import { clampedCycleWeek } from '@/views/okr/utils/cycle';
import { PLACEHOLDER, formatConfidence, formatDate, formatMetricValue } from '@/views/okr/utils/format';
import { notifyError, notifyWarn } from '@/views/okr/utils/notify';
import { RELATE_ALL_TYPES } from '@/views/okr/utils/relateTarget';
import type {
  ApiResult,
  OkrBlocker,
  OkrBlockerActionPayload,
  OkrBlockerInput,
  OkrChainTask,
  OkrCheckin,
  OkrCheckinInput,
  OkrCycle,
  OkrKeyResult,
  OkrKeyResultCmd,
  OkrLinkSuggestion,
  OkrObjective,
  OkrPlan,
  OkrPlanCmd,
  OkrPlanTreeTask,
  OkrScore
} from '@/types/api/okr';

const route = useRoute();
const router = useRouter();
const store = useOkrStore();

const kr = ref<OkrKeyResult | null>(null);
const objective = ref<OkrObjective | null>(null);
const cycle = ref<OkrCycle | null>(null);
const checkins = ref<OkrCheckin[]>([]);
const tasks = ref<OkrChainTask[]>([]);
/**
 * 本 KR 的计划（含每条计划下的支撑任务与派生状态）。
 * 数据源是 `/okr/plan/list/{krId}` 而不是整棵 `/okr/plan/tree`：本页只关心一个 KR，
 * 拉整棵树等于为了几行数据把全周期的目标/KR/计划/任务都取一遍。
 */
const plans = ref<OkrPlan[]>([]);
const suggestion = ref<OkrLinkSuggestion | null>(null);
const blockers = ref<OkrBlocker[]>([]);
const score = ref<OkrScore | null>(null);

const loading = ref(true);
const submitting = ref(false);
const showEdit = ref(false);
const pendingBlockerId = ref<string | null>(null);
const error = ref('');
const checkinAnchor = ref<HTMLElement | null>(null);

/** 「新建任务」抽屉的显隐；关联入口已并入「关联业务对象」面板，见 OkrRelationPanel */
const showTaskForm = ref(false);

/**
 * 阻塞面板的实例引用。
 * 20261110-chenweihua：「+ 登记阻塞」按钮上移到了卡片标题行，但登记表单的字段、校验与提交
 * 仍留在面板内部，所以这里只借它 expose 出来的 `openCreate` 一个动作，不把表单逻辑搬到页面。
 */
const blockerPanelRef = ref<InstanceType<typeof KrBlockerPanel> | null>(null);

const queryId = computed(() => {
  const raw = route.query.id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  return typeof id === 'string' ? id : '';
});

/**
 * 区块级失败清单（形如「阻塞项：无权限访问」），页面顶部一条提示带过。
 * 20261110-chenweihua（审计 B10）：见 {@link grab}。
 */
const sectionErrors = ref<string[]>([]);

/**
 * 上下文接口（所属目标、所属周期）取不到只降级显示，不该让整页报错：
 * KR 本身已经拿到，目标只用于面包屑，周期只用于周次文案与只读判据。
 * 这两条**不进** sectionErrors —— 它们本来就是设计好的降级，报出来只是噪音。
 */
async function quiet<T>(task: Promise<ApiResult<T>>): Promise<T | null> {
  try {
    return (await task).data;
  } catch {
    return null;
  }
}

/**
 * 单个区块的取数：失败只影响自己那一块。
 *
 * 20261110-chenweihua（审计 B10）：旧写法八条并发里只有目标/周期包了 `quiet()`，
 * 其余六条直接抛进 `load()` 的 catch，于是「阻塞项接口 403」会把**已经取到的 KR 详情**
 * 一起变成整页错误态 —— 一个区块的权限/故障注销了整页，用户既看不到 KR，
 * 也看不到其余七个正常区块。现在每条独立捕获：拿不到就留各自的空态，
 * 同时把原因如实记进 {@link sectionErrors}，不做静默兜底（v3.1 §5.4 要求显式抛错）。
 */
async function grab<T>(name: string, task: Promise<ApiResult<T>>): Promise<T | null> {
  try {
    const res = await task;
    return res.data ?? null;
  } catch (e) {
    sectionErrors.value.push(`${name}：${e instanceof Error ? e.message : '加载失败'}`);
    return null;
  }
}

async function loadRelations(target: OkrKeyResult): Promise<void> {
  sectionErrors.value = [];
  const [objectiveRes, cycleRes, checkinRes, chainRes, suggestionRes, blockerRes, scoreRes, planRes] =
    await Promise.all([
      quiet(fetchObjectiveById(target.objectiveId)),
      quiet(fetchCycleById(target.cycleId)),
      grab('进展时间线', fetchCheckinHistory(target.id)),
      grab('关联任务', fetchChainByKr(target.id)),
      grab('关联建议', fetchLinkSuggestion(target.id)),
      grab('阻塞项', fetchBlockersByKr(target.id)),
      grab('评分', fetchScoreByKr(target.id)),
      grab('支撑计划', fetchPlansByKr(target.id))
    ]);
  objective.value = objectiveRes;
  cycle.value = cycleRes;
  /**
   * 时间线倒序：主序是**打卡日期**，同一天再按落库时间倒序
   * （20261110-chenweihua 审计 B5）。
   * 旧主序用 cycleWeek，但日卡的 cycleWeek 恒为占位 0（后端 DAY_CYCLE_WEEK），
   * 结果所有日卡被整体压到周卡之后：既不是时间倒序，每行还都写着「第 0 周」。
   * 换成日期主序后周卡/日卡自然混排，`checkinDate` 是 YYYY-MM-DD，字典序即时间序。
   * `grab` 失败给的是 null，这里统一按空集合处理，各区块落到各自的空态。
   */
  checkins.value = (checkinRes ?? []).sort(
    (a, b) => b.checkinDate.localeCompare(a.checkinDate) || b.createTime.localeCompare(a.createTime)
  );
  tasks.value = chainRes?.tasks ?? [];
  plans.value = planRes ?? [];
  suggestion.value = suggestionRes;
  blockers.value = blockerRes ?? [];
  score.value = scoreRes;
}

async function load(): Promise<void> {
  const id = queryId.value;
  if (!id) {
    notifyWarn('未指定 KR，已返回关键结果列表');
    await router.replace('/okr/key-result');
    return;
  }
  loading.value = true;
  error.value = '';
  try {
    const res = await fetchKeyResultById(id);
    kr.value = res.data ?? null;
    if (!kr.value) {
      error.value = 'KR 不存在或已删除';
      return;
    }
    await loadRelations(kr.value);
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'KR 加载失败';
    kr.value = null;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
// 本页与列表页的任一写操作后重取（store.notifyWritten 里已 bump）
watch(() => store.version, load);

/* ---------- 展示派生 ---------- */

/** 提交打卡用的周次，与头部展示同源 */
const weekInfo = computed(() => (cycle.value === null ? null : clampedCycleWeek(cycle.value)));

const cycleWeek = computed(() => weekInfo.value?.cycleWeek ?? 1);

/** 后端唯一的写保护：所属周期已归档（scoring 状态照样能打卡，不自创规则） */
const readOnly = computed(() => cycle.value?.status === 'archived');

const latestCheckin = computed(() => checkins.value[0] ?? null);

/** 编辑抽屉里的「所属目标」只读展示用；后端 update 不覆盖 objectiveId，故不给下拉 */
const editObjectiveOptions = computed(() => (objective.value === null ? [] : [objective.value]));

/* ---------- 写操作 ---------- */

/** 写操作的唯一出口：串行化提交，成功走 notifyWritten（弹提示 + bump 版本触发重取） */
async function runWrite(task: () => Promise<unknown>, message: string): Promise<boolean> {
  if (submitting.value) return false;
  submitting.value = true;
  try {
    await task();
    store.notifyWritten(message);
    return true;
  } catch (err) {
    notifyError(err);
    return false;
  } finally {
    submitting.value = false;
  }
}

async function submitEdit(payload: OkrKeyResultCmd): Promise<void> {
  const ok = await runWrite(() => updateKeyResult(payload), 'KR 已更新');
  if (ok) showEdit.value = false;
}

async function dropKr(): Promise<void> {
  const target = kr.value;
  if (!target) return;
  const ok = await runWrite(() => removeKeyResult(target.id), 'KR 已删除');
  if (ok) await router.replace('/okr/key-result');
}

async function handleCheckin(payload: OkrCheckinInput): Promise<void> {
  await runWrite(() => createCheckin(payload), '打卡已提交');
}

async function handleFinalize(payload: { scoreId: string; finalScore: number; adjustReason: string }): Promise<void> {
  const ok = await runWrite(
    () => finalizeScore(payload.scoreId, payload.finalScore, payload.adjustReason || undefined),
    '评分已定稿'
  );
  if (ok && kr.value) score.value = (await fetchScoreByKr(kr.value.id)).data ?? null;
}

/**
 * 未评分的 KR 没有 fe_okr_score 行，而 finalize 只能改已存在的行 ——
 * 先让引擎把建议分落库，评分卡才有可定稿的对象。
 */
async function adoptSuggestion(): Promise<void> {
  const target = kr.value;
  if (!target) return;
  const ok = await runWrite(() => saveSuggestedScore(target.id), '引擎建议分已落库');
  if (ok) score.value = (await fetchScoreByKr(target.id)).data ?? null;
}

async function handleBlockerCreate(input: OkrBlockerInput): Promise<void> {
  await runWrite(() => createBlocker(input), '阻塞已登记');
}

/** 六个阻塞写动作表驱动派发：新增动作只加一行，不在模板里堆分支 */
const blockerRunners: Record<
  OkrBlockerActionPayload['action'],
  { run: (payload: OkrBlockerActionPayload) => Promise<unknown>; message: string }
> = {
  resolving: { run: p => markBlockerResolving(p.id), message: '阻塞已标记处理中' },
  resolve: { run: p => resolveBlocker(p.id, p.value ?? ''), message: '阻塞已解决' },
  escalate: { run: p => escalateBlocker(p.id, p.value ?? ''), message: '阻塞已升级' },
  withdraw: { run: p => withdrawBlockerEscalation(p.id), message: '升级已撤回' },
  close: { run: p => closeBlocker(p.id, p.value ?? ''), message: '阻塞已关闭' },
  remove: { run: p => removeBlocker(p.id), message: '阻塞已删除' }
};

async function handleBlockerAction(payload: OkrBlockerActionPayload): Promise<void> {
  const runner = blockerRunners[payload.action];
  pendingBlockerId.value = payload.id;
  try {
    await runWrite(() => runner.run(payload), runner.message);
  } finally {
    pendingBlockerId.value = null;
  }
}

function goObjective(): void {
  const target = kr.value;
  if (!target) return;
  router.push({ path: '/okr/objective/detail', query: { id: target.objectiveId } });
}

/** 「去更新指标值」落在本页的打卡表单上，不做跳转 —— 打卡是 KR 当前值唯一的写入口 */
function goCheckinForm(): void {
  checkinAnchor.value?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/* ---------- 关联任务 / 新建任务 ---------- */

/**
 * 「关联业务对象」面板里勾中的任务，仍然写老的 `fe_okr_task_link`。
 *
 * 20261110-chenweihua：为什么任务不进通用关联表 —— `linkType` / `milestoneFlag` / `sortOrder`
 * 是 KR 拆解口径的业务列，链路视图、里程碑达成率、`/okr/link/profile` 的统计全部读这张表；
 * 并进 `fe_okr_relation` 会让上面这些统计静默失去数据。所以八类入口只是**界面合并**，
 * 存储仍按语义分流，用户不需要知道背后是两张表。
 *
 * 不给 linkType，走后端默认的 support：milestone 的语义是「这条任务就是这个 KR 的里程碑」，
 * 那该由 KR 分解任务去写，手工关联顺手写成里程碑会让分解率统计虚高。
 *
 * 🔴 逐条并发提交并各自吞错：选择器是多选，一次勾 5 条里有 1 条重复关联时，
 * 若整批 reject，剩下的 4 条其实已经落库、页面却不刷新，用户看到「失败」会再点一次
 * 造成更多重复。这里成功几条就刷几条，并把第一条真实错误原样提示。
 */
async function handleLinkTasks(items: RelatePickedItem[]): Promise<void> {
  const target = kr.value;
  if (!target || !items.length || submitting.value) return;
  submitting.value = true;
  const failures: unknown[] = [];
  await Promise.all(
    items.map(item =>
      linkTask({ keyResultId: target.id, taskId: item.id }).catch((reason: unknown) => {
        failures.push(reason);
      })
    )
  );
  const linked = items.length - failures.length;
  if (linked) store.notifyWritten(`已关联 ${linked} 个任务${failures.length ? `，${failures.length} 个未成功` : ''}`);
  if (failures.length) notifyError(failures[0]);
  submitting.value = false;
}

/**
 * 在本页新建的任务自动关联本 KR —— 用户在这张卡片上点的「新建」，
 * 建完还要回列表找任务、再回来关联，等于这个入口白做了一半。
 * TaskFormDrawer 保存成功后自己会关弹框，这里只补「关联」这一步。
 * 关联失败不回滚任务：任务已落库且有独立价值，只如实提示即可。
 */
async function handleTaskCreated(task: Task): Promise<void> {
  const target = kr.value;
  if (!target || !task.id) return;
  await runWrite(() => linkTask({ keyResultId: target.id, taskId: task.id }), '任务已创建并关联到本 KR');
}

/** 触发阻塞面板内的登记弹框（面板带 v-if，KR 未就绪时 ref 为空，?. 直接不响应） */
function openBlockerCreate(): void {
  blockerPanelRef.value?.openCreate();
}

/* ---------- 支撑计划（五级结构第四层） ---------- */

/** 计划弹框的显隐；本页只能建本 KR 的计划，所以弹框里的「所属 KR」是单选不可换 */
const showPlanForm = ref(false);

/**
 * 弹框当前的编辑对象：null = 新建。
 * 20261110-chenweihua：计划级附件要能事后补/改，所以这一层必须有编辑入口 ——
 * 之前只有「新建计划」，附件只能在创建那一刻传，传漏了就得删了重建（任务会一起没）。
 */
const editingPlan = ref<OkrPlan | null>(null);

/** PlanFormModal 的 krOptions：本 KR 一条，编辑态它也只读展示，不用于换挂 */
const planKrOptions = computed(() => (kr.value === null ? [] : [{ label: kr.value.title, value: kr.value.id }]));

/**
 * 打卡表单的「支撑计划 / 支撑任务」下拉：把计划列表拍平成两级。
 *
 * 取数放在页面而不是 CheckinForm 内部 —— 同一份表单挂在详情页也挂在打卡页，
 * 组件自己发请求会让「渲染一个表单」变成「发一次请求」，调用方失去控制权。
 */
const checkinPlanOptions = computed(() =>
  plans.value.map(plan => ({
    label: plan.title,
    value: plan.planId,
    tasks: plan.tasks.map(task => ({ label: task.title, value: task.taskId }))
  }))
);

/** 任务标签的色调：逾期红、已完成绿、其余默认（与 /okr/gantt 合并表的状态口径同源） */
function taskTone(task: OkrPlanTreeTask): 'default' | 'success' | 'error' {
  if (task.overdue) return 'error';
  if (task.finished) return 'success';
  return 'default';
}

function openPlanCreate(): void {
  editingPlan.value = null;
  showPlanForm.value = true;
}

/** 编辑计划：把这一条计划交给同一个弹框预填（含附件回显） */
function openPlanEdit(plan: OkrPlan): void {
  editingPlan.value = plan;
  showPlanForm.value = true;
}

/**
 * 提交计划：带 `id` 走更新，否则新建。
 * 新建时任务在弹框里一起填（后端同事务建计划 + 拆解任务 + 写关联），所以只发一次 createPlan；
 * 更新时后端 `update` 不碰任务（任务的增删在下方任务标签里走协同任务域），这里也不回传 tasks。
 */
async function submitPlan(cmd: OkrPlanCmd): Promise<void> {
  const isUpdate = Boolean(cmd.id);
  if (await runWrite(() => (isUpdate ? updatePlan(cmd) : createPlan(cmd)), isUpdate ? '计划已更新' : '计划已创建')) {
    showPlanForm.value = false;
    editingPlan.value = null;
  }
}
</script>

<template>
  <div class="okr-page">
    <SectionCard :loading="loading">
      <p v-if="error" class="okr-page__error">{{ error }}</p>
      <!--
        区块级降级提示（20261110-chenweihua 审计 B10）：KR 已经取到，只是某个下游接口失败时，
        这里点名是哪一块失败、为什么失败，而不是把整页拖进错误态。
        措辞刻意保留原因，不做「静默显示为空」——v3.1 §5.4 要求异常可见。
      -->
      <p v-if="sectionErrors.length" class="okr-page__partial">
        部分区块加载失败，其余内容不受影响：{{ sectionErrors.join('；') }}
      </p>
      <KrDetailHeader
        v-if="kr"
        :kr="kr"
        :objective="objective"
        :cycle="cycle"
        :latest-checkin="latestCheckin"
        :task-count="tasks.length"
        :read-only="readOnly"
        :submitting="submitting"
        @edit="showEdit = true"
        @remove="dropKr"
        @goObjective="goObjective"
        @back="router.back()"
      />
      <EmptyState v-else-if="!loading && !error" description="未选择 KR" />
    </SectionCard>

    <!--
      支撑计划（五级结构「周期 → 目标 → KR → 计划 → 任务」的第四层）。
      20261110-chenweihua：状态由后端按该计划下任务的完成情况派生，库里没有状态列，
      所以这里只读、不给「改计划状态」的入口 —— 给了也写不下去，只会做出一个假按钮。
      新建计划必须同时带至少一条支撑任务（前后端同一口径），故入口直接开弹框而不是先建空计划。
    -->
    <SectionCard title="支撑计划" :subtitle="`共 ${plans.length} 条，状态由计划下任务派生`">
      <template #extra>
        <NButton size="small" type="primary" :disabled="readOnly || !kr" @click="openPlanCreate">新建计划</NButton>
      </template>
      <ul v-if="plans.length" class="okr-plan-list">
        <li v-for="plan in plans" :key="plan.planId" class="okr-plan-list__item">
          <div class="okr-plan-list__head">
            <span class="okr-plan-list__title">{{ plan.title }}</span>
            <NTag size="small" :type="planStatusMeta(plan.status).tone">
              {{ planStatusMeta(plan.status).label }}
            </NTag>
            <span class="okr-plan-list__meta">
              {{ plan.startDate || PLACEHOLDER }} ~ {{ plan.endDate || PLACEHOLDER }} ·
              {{ plan.ownerName || PLACEHOLDER }}
            </span>
            <!-- 20261110-chenweihua：计划级的说明/时间/附件都在这个弹框里改（状态仍由任务派生，不给改） -->
            <NButton size="tiny" quaternary type="primary" :disabled="readOnly" @click="openPlanEdit(plan)">
              编辑
            </NButton>
          </div>
          <p v-if="plan.description" class="okr-plan-list__desc">{{ plan.description }}</p>
          <!-- 20261110-chenweihua：四级附件 —— 计划级附件点开走站内统一预览；附件的增改在计划弹框里做 -->
          <OkrAttachList :json="plan.attachJson" />
          <div class="okr-plan-list__tasks">
            <NTag v-for="task in plan.tasks" :key="task.taskId" size="small" :bordered="false" :type="taskTone(task)">
              {{ task.title }}
            </NTag>
            <span v-if="!plan.tasks.length" class="okr-plan-list__meta">该计划下暂无支撑任务</span>
          </div>
        </li>
      </ul>
      <EmptyState v-else description="还没有计划，新建计划时至少带一条支撑任务" size="small" />
    </SectionCard>

    <SectionCard title="关联任务" subtitle="🔴 任务进度为只读快照，任务完成不会自动写入 KR 指标">
      <!--
 20261110-chenweihua：关联/新建任务的入口提到标题行右上角，和卡片标题贴在一起；
           在这里新建的任务保存后自动挂到本 KR，不用再去任务列表找一趟。
       「关联任务」按钮已并入下方的「关联业务对象」卡片（八类一个入口，任务在面板里分流回本卡片这张表），
       所以这里只留「新建任务」。
-->
      <template #extra>
        <NButton size="small" type="primary" :disabled="readOnly || !kr" @click="showTaskForm = true">新建任务</NButton>
      </template>
      <KrTaskPanel
        v-if="kr"
        :tasks="tasks"
        :kr="kr"
        :suggestion="suggestion"
        :loading="loading"
        :on-update-metric="goCheckinForm"
      />
    </SectionCard>

    <!-- 20261110-chenweihua：八类业务对象的统一关联卡片；勾中的任务由 handleLinkTasks 写回上面的老表 -->
    <OkrRelationPanel
      v-if="kr"
      source-type="key_result"
      :source-id="kr.id"
      :modules="RELATE_ALL_TYPES"
      @link-tasks="handleLinkTasks"
    />

    <!--
      20261110-chenweihua：KR 侧的日报/周报/月报。与下面的进展时间线是两条独立记录链：
      打卡写指标数值并回写 KR 当前值，这里只有 KPTP 叙述正文、一个数都不写，同一周两样都能有。
      关联对象排除自己（后端本来就拒绝自关联，在选择器里先不给选到）。
    -->
    <OkrReportPanel v-if="kr" source-type="key_result" :source-id="kr.id" :exclude-ids="[kr.id]" />

    <div class="okr-page__grid">
      <SectionCard title="进展时间线" subtitle="按打卡日期倒序，周卡/日卡混排">
        <ul v-if="checkins.length" class="okr-timeline">
          <li v-for="item in checkins" :key="item.id" class="okr-timeline__item">
            <div class="okr-timeline__head">
              <span class="okr-timeline__week">
                {{ item.granularity === 'day' ? '日卡' : `第 ${item.cycleWeek} 周` }}
              </span>
              <span>{{ formatDate(item.checkinDate) }}</span>
              <em v-if="item.blockerFlag === '1'" class="okr-timeline__blocker">本次登记阻塞</em>
            </div>
            <p class="okr-timeline__value">
              上报 {{ formatMetricValue(item.currentValue, kr?.unit) }} · 信心度
              {{ formatConfidence(item.confidence) }}
            </p>
            <p class="okr-timeline__note">{{ item.progressDesc || PLACEHOLDER }}</p>
            <span class="okr-timeline__reporter">填报人 {{ item.ownerName || PLACEHOLDER }}</span>
          </li>
        </ul>
        <EmptyState v-else description="暂无打卡记录" size="small" />
      </SectionCard>

      <SectionCard title="提交本周打卡" subtitle="🔴 KR 当前值只能由打卡写入">
        <div ref="checkinAnchor">
          <CheckinForm
            v-if="kr"
            :key-result-id="kr.id"
            :cycle-week="cycleWeek"
            :last-value="latestCheckin?.currentValue ?? null"
            :plan-options="checkinPlanOptions"
            :disabled="readOnly || submitting"
            @submit="handleCheckin"
          />
          <EmptyState v-else description="暂无可打卡的 KR" size="small" />
        </div>
      </SectionCard>
    </div>

    <div class="okr-page__grid">
      <SectionCard title="阻塞项" subtitle="阻塞解决不等于 KR 达成，仍需更新指标值">
        <!-- 20261110-chenweihua：登记入口与卡片标题同行靠右，替代原先埋在面板里那一行的按钮 -->
        <template #extra>
          <NButton size="small" type="primary" :disabled="readOnly || !kr" @click="openBlockerCreate">
            + 登记阻塞
          </NButton>
        </template>
        <KrBlockerPanel
          v-if="kr"
          ref="blockerPanelRef"
          :blockers="blockers"
          :key-result-id="kr.id"
          :read-only="readOnly"
          :loading="loading"
          :pending-id="pendingBlockerId"
          @create="handleBlockerCreate"
          @action="handleBlockerAction"
        />
      </SectionCard>

      <SectionCard title="评分" subtitle="两阶段：引擎给建议分，人工给最终分并填理由">
        <ScoreFinalize v-if="kr" :score="score" :read-only="readOnly" @finalize="handleFinalize" />
        <NButton
          v-if="kr && !score && !readOnly"
          size="small"
          :loading="submitting"
          class="okr-page__adopt"
          @click="adoptSuggestion"
        >
          落库引擎建议分
        </NButton>
      </SectionCard>
    </div>

    <KrFormDrawer
      :show="showEdit"
      title="编辑 KR"
      :submitting="submitting"
      :kr="kr"
      :attachable-objectives="editObjectiveOptions"
      @update:show="showEdit = $event"
      @submit="submitEdit"
    />

    <!-- 与日历页左上角「新建任务」同一个抽屉；保存后由 handleTaskCreated 补上本 KR 的关联 -->
    <TaskFormDrawer :show="showTaskForm" :task="null" @update:show="showTaskForm = $event" @saved="handleTaskCreated" />

    <!--
      新建 / 编辑计划：与 /okr/gantt 上那张表用同一个弹框（同一份字段与校验口径）。
      krOptions / defaultKrId 都锁在本 KR 上 —— 从详情页建计划不可能建到别的 KR 去；
      editingPlan 非空即编辑态，弹框按它预填时间、说明与附件。
    -->
    <PlanFormModal
      :show="showPlanForm"
      :title="editingPlan ? '编辑计划' : '新建计划'"
      :submitting="submitting"
      :kr-options="planKrOptions"
      :default-kr-id="kr?.id ?? ''"
      :plan="editingPlan"
      @update:show="showPlanForm = $event"
      @submit="submitPlan"
    />
  </div>
</template>

<style scoped>
.okr-page {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  /* 20261107-chenweihua:四周间距交给布局层 page-host（p-16px）统一注入，
     详情页根元素不再叠加 24px，避免内容区内外两层留白 */
  padding: 0;
  font-family: var(--okr-font-family);
  min-height: 100%;
}

.okr-page__grid {
  display: grid;
  grid-template-columns: 3fr 2fr;
  gap: var(--okr-space-gap);
  /* 20261107-chenweihua:同一行左右两列卡片等高（进展时间线/提交打卡、阻塞项/评分），
     stretch 比 start 更符合「一张卡片的底部不该比旁边短一截」的阅读预期 */
  align-items: stretch;
}

.okr-page__error {
  margin: 0 0 var(--okr-space-field);
  font-size: 12px;
  color: var(--okr-danger);
}

/* 区块级失败（审计 B10）：主内容还在，只是某个下游挂了 ⇒ 用警示色，不占用整页错误的红色 */
.okr-page__partial {
  margin: 0 0 var(--okr-space-field);
  padding: 6px 10px;
  font-size: 12px;
  line-height: 18px;
  color: var(--okr-text-secondary);
  background: var(--okr-warning-subtle);
  border: 1px solid var(--okr-warning);
  border-radius: var(--okr-radius-control);
}

.okr-page__adopt {
  margin-top: var(--okr-space-field);
}

/* 支撑计划列表：一条计划一行，计划下挂支撑任务的标签 */
.okr-plan-list {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  margin: 0;
  padding: 0;
  list-style: none;
}

.okr-plan-list__item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-bottom: var(--okr-space-field);
  border-bottom: 1px solid var(--okr-border);
}

.okr-plan-list__item:last-child {
  padding-bottom: 0;
  border-bottom: none;
}

.okr-plan-list__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.okr-plan-list__title {
  font-size: 14px;
  font-weight: 600;
  color: var(--okr-text-primary);
}

.okr-plan-list__meta,
.okr-plan-list__desc {
  margin: 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-plan-list__tasks {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.okr-timeline {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  margin: 0;
  padding: 0 0 0 var(--okr-space-gap);
  list-style: none;
  border-left: 1px solid var(--okr-border);
}

.okr-timeline__item {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.okr-timeline__item::before {
  content: '';
  position: absolute;
  left: calc(-1 * var(--okr-space-gap) - 4px);
  top: 6px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--okr-primary);
}

.okr-timeline__head {
  display: flex;
  align-items: center;
  gap: var(--okr-space-field);
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-timeline__week {
  font-weight: 600;
  color: var(--okr-text);
}

.okr-timeline__blocker {
  font-style: normal;
  color: var(--okr-warning);
}

.okr-timeline__value {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--okr-text-secondary);
  font-variant-numeric: tabular-nums;
}

.okr-timeline__note {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--okr-text-secondary);
}

.okr-timeline__reporter {
  font-size: 11px;
  color: var(--okr-text-tertiary);
}
</style>

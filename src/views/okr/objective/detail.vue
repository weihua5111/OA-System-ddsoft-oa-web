<script setup lang="ts">
/**
 * OKR 目标详情（O4）
 *
 * 20261106-chenweihua：接线真实接口，四处纠正：
 * 1. 🔴 取数改按 id 单查（`fetchObjectiveById` + `fetchKeyResultsByObjective`）。
 *    旧写法先把**全部周期**的目标与 KR 拉回前端再 find，
 *    数据量涨上去之后详情页就是全仓最慢的一页，而且筛选口径与列表页不一致。
 * 2. 🔴 无 id / id 查不到 → 提示后回列表，不再「兜底到第一个有 KR 的目标」并改写 URL。
 *    那是 mock 时代为了首屏不空的取巧：接了真接口，兜底出来的详情**是另一条目标的数据**，
 *    用户分享的链接会看到与作者不同的内容，比空白页更糟。
 * 3. 目标实体没有 objectiveLevel：层级是服务端按 parentId 算出的数字 `level`，
 *    类型列是 `objectiveType`（与 KR 同一套 committed/aspirational 码）。
 * 4. 状态兜底码统一小写（后端枚举是小写，旧代码写 'DRAFT' 会命中不到色表）。
 *
 * 20261110-chenweihua：内容改成 tab 分组（概览 / 关键结果 / 打卡记录 / 阻塞 / 关联 / 复盘），
 * 一个目标的相关东西在一页内看完，且每个 tab 的取数**只在切过去时发一次**；
 * 同时把「新建 KR / 登记阻塞 / 写复盘 / 去打卡」的入口下沉到各 tab 卡片右上角，
 * 不用再为了建一条阻塞跳回 KR 详情页。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  closeBlocker,
  createBlocker,
  createKeyResult,
  createKeyResultWithPlan,
  escalateBlocker,
  fetchBlockersByKr,
  fetchCheckinHistory,
  fetchCycleById,
  fetchKeyResultsByObjective,
  fetchObjectiveById,
  fetchObjectiveTrend,
  fetchReviewsByCycle,
  markBlockerResolving,
  removeBlocker,
  resolveBlocker,
  saveReviewDraft,
  submitReview,
  withdrawBlockerEscalation
} from '@/service/api/okr';
import { useAuthStore } from '@/store/modules/auth';
import { useOkrStore } from '@/store/modules/okr';
import KrBlockerPanel from '@/views/okr/components/KrBlockerPanel.vue';
import KrFormDrawer from '@/views/okr/components/KrFormDrawer.vue';
import OkrObjectiveTrendChart from '@/views/okr/components/OkrObjectiveTrendChart.vue';
import OkrQuadCard from '@/views/okr/components/OkrQuadCard.vue';
import OkrReportPanel from '@/views/okr/components/OkrReportPanel.vue';
import OkrReviewForm from '@/views/okr/components/OkrReviewForm.vue';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import ProgressRing from '@/views/okr/components/ProgressRing.vue';
import KrTable from '@/views/okr/components/KrTable.vue';
import OkrRelationPanel from '@/views/okr/components/OkrRelationPanel.vue';
import OkrAttachList from '@/views/okr/components/OkrAttachList.vue';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import { useOkrUserOptions } from '@/views/okr/composables/useOkrUserOptions';
import { calcObjectiveScore, scoreLevelOf } from '@/views/okr/utils/score';
import { parsePeople, peopleNames } from '@/views/okr/utils/people';
import { TOP_PARENT_ID } from '@/views/okr/utils/tree';
import {
  PLACEHOLDER,
  formatConfidence,
  formatDate,
  formatMetricValue,
  formatValueRange,
  formatWeight,
  scoreLevelColor
} from '@/views/okr/utils/format';
import { notifyError, notifyWarn } from '@/views/okr/utils/notify';
import { OKR_RELATE_MODULES } from '@/views/okr/utils/relateTarget';
import {
  CYCLE_STATUS_LABEL,
  KR_TYPE_LABEL,
  METRIC_TYPE_LABEL,
  OBJECTIVE_VISIBILITY_DEFAULT,
  OBJECTIVE_VISIBILITY_LABEL,
  REVIEW_STATUS_LABEL
} from '@/types/api/okr';
import type {
  OkrBlocker,
  OkrBlockerActionPayload,
  OkrBlockerInput,
  OkrCheckin,
  OkrCycle,
  OkrKeyResult,
  OkrKeyResultCmd,
  OkrObjective,
  OkrReview,
  OkrReviewInput,
  OkrWeeklyProgressRow
} from '@/types/api/okr';

const route = useRoute();
const router = useRouter();
const store = useOkrStore();
const authStore = useAuthStore();

const objective = ref<OkrObjective | null>(null);
const krs = ref<OkrKeyResult[]>([]);
/** 上级目标（面包屑用）；顶层或父不可见时为 null */
const parent = ref<OkrObjective | null>(null);
const loading = ref(true);
const krLoading = ref(false);
const error = ref('');

/** 20261107-chenweihua：本目标下的「新建 KR」弹框 */
const showKrForm = ref(false);
const krSubmitting = ref(false);

const queryId = computed(() => {
  const raw = route.query.id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  return typeof id === 'string' ? id : '';
});

/** 顶层判定：后端顶层的 parentId 是 '0'，不是 null 也不是空串 */
function isTop(parentId: string | null | undefined): boolean {
  return !parentId || parentId === TOP_PARENT_ID;
}

/**
 * 20261110-chenweihua：详情页 tab 化 —— 把与「这一个目标」相关的所有东西收在同一页。
 *
 * 🔴 取数一律**按 tab 懒加载**：打开详情页只发目标 + KR + 周期三个请求，
 * 打卡/阻塞/复盘各自切过去才取。旧写法把这些卡片全平铺在同一屏，
 * 首屏要并发七八个请求，其中打卡日历和复盘列表平时根本不看的，纯浪费。
 * 写操作后（`store.version` bump 触发 `load()`）只重取**当前可见**的那个 tab。
 */
type DetailTab = 'overview' | 'cycle' | 'kr' | 'checkin' | 'report' | 'blocker' | 'relate' | 'review';

const activeTab = ref<DetailTab>('overview');
/** 已取过数的 tab；切回来不重复请求 */
const loadedTabs = ref<DetailTab[]>([]);
/** 当前 tab 的聚合数据是否在取 */
const tabLoading = ref(false);

/** 所属周期：概览要显示起止/周次/状态，故随目标一起取（不是懒加载） */
const cycle = ref<OkrCycle | null>(null);

/**
 * 打卡记录（本目标全部 KR 的卡合并）。
 * 🔴 后端 `/okr/checkin/page` 不支持按 objectiveId 过滤（条件只有 cycleId/keyResultId/ownerId），
 * 但 `/checkin/history/{keyResultId}` 支持 —— 按 KR 并发取再合并，比按周期取回全周期再筛更省：
 * 一个周期全部门的打卡量是本页相关量的数十倍。
 */
const checkins = ref<Array<OkrCheckin & { krTitle: string; krUnit: string | null }>>([]);

/** 阻塞同样只能按 KR 取（后端只有 `list/{keyResultId}`），故 tab 内用选择器切换 KR */
const blockerKrId = ref('');
const blockers = ref<OkrBlocker[]>([]);
const pendingBlockerId = ref<string | null>(null);
/** 只借面板 expose 的 `openCreate`：登记字段与校验都留在面板内部 */
const blockerPanelRef = ref<InstanceType<typeof KrBlockerPanel> | null>(null);

/** 复盘：后端列表只按周期过滤，目标维度在前端按 `objectiveId` 筛 */
const reviews = ref<OkrReview[]>([]);
/** 目标在其所属周期内的逐周进度（「周期」tab 首次切过去才取） */
const weeklyTrend = ref<OkrWeeklyProgressRow[]>([]);
const showReviewForm = ref(false);
const reviewSubmitting = ref(false);
const reviewInitial = ref<OkrReviewInput | null>(null);
/** 复盘表单的负责人下拉 */
const users = useOkrUserOptions();
/** composable 返回的是嵌套 ref，模板里拿不到自动解包，在脚本层转一层 */
const userOptions = computed(() => users.options.value);

/** KR 下拉选项（阻塞 tab 用） */
const krOptions = computed(() => krs.value.map(kr => ({ label: kr.title, value: kr.id })));

const cycleStatusText = computed(() => (cycle.value ? CYCLE_STATUS_LABEL[cycle.value.status] : PLACEHOLDER));
const cycleRangeText = computed(() =>
  cycle.value ? `${cycle.value.startDate} ~ ${cycle.value.endDate}` : PLACEHOLDER
);
const cycleWeekText = computed(() => (cycle.value ? `共 ${cycle.value.weekCount} 周` : PLACEHOLDER));

/**
 * 周期 tab 的副标题：一条曲线孤立地摆在页面中间，读者无从判断它属于哪个周期、这个周期一共几周，
 * 所以把概览里那组周期事实同样带过来——用的全是本页已有的字段，不为此多打一次接口。
 */
const cycleTrendSubtitle = computed(() =>
  cycle.value ? `${cycle.value.cycleName} · ${cycleRangeText.value} · ${cycleWeekText.value}` : '所属周期未取到'
);

/**
 * 🔴 画不出线的两种情况合成一个判断：后端在「目标不可见 / 该目标下一条 KR 都没有」时返回空数组；
 * KR 有、但一条周卡都没打过时返回的全是 null 点。后者画出来是一张只有零柱子的空网格，
 * 不如直接说「还没打卡」。`[].every()` 恒为 true，正好把空数组也一起覆盖。
 */
const trendEmpty = computed(() => weeklyTrend.value.every(row => row.progress === null));

async function loadCheckins(): Promise<void> {
  const list = krs.value;
  if (list.length === 0) {
    checkins.value = [];
    return;
  }
  tabLoading.value = true;
  try {
    const results = await Promise.all(list.map(kr => fetchCheckinHistory(kr.id)));
    checkins.value = results
      .flatMap((res, index) =>
        (res.data ?? []).map(record => ({ ...record, krTitle: list[index].title, krUnit: list[index].unit }))
      )
      .sort((a, b) => b.checkinDate.localeCompare(a.checkinDate));
  } catch (e) {
    notifyError(e);
  } finally {
    tabLoading.value = false;
  }
}

async function loadBlockers(keyResultId: string): Promise<void> {
  if (!keyResultId) {
    blockers.value = [];
    return;
  }
  tabLoading.value = true;
  try {
    blockers.value = (await fetchBlockersByKr(keyResultId)).data ?? [];
  } catch (e) {
    notifyError(e);
  } finally {
    tabLoading.value = false;
  }
}

async function loadReviews(): Promise<void> {
  const obj = objective.value;
  if (!obj) return;
  tabLoading.value = true;
  try {
    const all = (await fetchReviewsByCycle(obj.cycleId)).data ?? [];
    // objective_id 可空：周期级复盘不属于任何目标，这里只留明确挂到本目标的
    reviews.value = all.filter(item => item.objectiveId === obj.id);
  } catch (e) {
    notifyError(e);
  } finally {
    tabLoading.value = false;
  }
}

/**
 * 目标在其所属周期内的逐周进度（`GET /okr/stat/objectiveTrend`）。
 * 后端按周重放的就是本页顶部「当前进度」那套加权算法，所以这里不换算、不补点，
 * 🔴 也不按 `weekCount` 把未来周补成空点——补出来那段平线是没有依据的假数据。
 */
async function loadTrend(): Promise<void> {
  const obj = objective.value;
  if (!obj) return;
  tabLoading.value = true;
  try {
    weeklyTrend.value = (await fetchObjectiveTrend(obj.id)).data ?? [];
  } catch (e) {
    notifyError(e);
  } finally {
    tabLoading.value = false;
  }
}

/**
 * 按 tab 分派取数；概览/关键结果/关联三块的数据随主体一起到，无需单独取。
 *
 * 20261110-chenweihua：'report' 也不在这里 —— 汇报面板自带取数（切过去才挂载，挂载即请求），
 * 目标页与 KR 页共用同一个组件，把请求编排搬到父页只会多一层没人看的转发。
 */
async function loadTab(tab: DetailTab): Promise<void> {
  if (tab === 'checkin') await loadCheckins();
  else if (tab === 'blocker') await loadBlockers(blockerKrId.value);
  else if (tab === 'review') await loadReviews();
  else if (tab === 'cycle') await loadTrend();
}

function setTab(value: DetailTab | string): void {
  const tab = value as DetailTab;
  activeTab.value = tab;
  if (loadedTabs.value.includes(tab)) return;
  loadedTabs.value = [...loadedTabs.value, tab];
  loadTab(tab);
}

/** 阻塞 tab 切换 KR：切了就用新的 KR 重取，不能沿用上一个 KR 的缓存 */
function selectBlockerKr(value: string | number | null | undefined): void {
  blockerKrId.value = value === null || value === undefined ? '' : String(value);
  if (activeTab.value === 'blocker') loadBlockers(blockerKrId.value);
}

async function handleBlockerCreate(input: OkrBlockerInput): Promise<void> {
  try {
    await createBlocker(input);
    store.notifyWritten('阻塞已登记');
  } catch (e) {
    notifyError(e);
  }
}

/** 六个阻塞写动作用表驱动派发，与 KR 详情页同一口径 */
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
    await runner.run(payload);
    store.notifyWritten(runner.message);
  } catch (e) {
    notifyError(e);
  } finally {
    pendingBlockerId.value = null;
  }
}

/** 在本目标下直接起一篇复盘：周期与目标都预填，表单里只剩写内容 */
function openWriteReview(): void {
  const obj = objective.value;
  if (!obj) return;
  users.load();
  reviewInitial.value = { cycleId: obj.cycleId, objectiveId: obj.id, title: '' };
  showReviewForm.value = true;
}

async function onSaveReview(payload: OkrReviewInput): Promise<void> {
  reviewSubmitting.value = true;
  try {
    await saveReviewDraft(payload);
    showReviewForm.value = false;
    store.notifyWritten('复盘草稿已保存');
  } catch (e) {
    notifyError(e);
  } finally {
    reviewSubmitting.value = false;
  }
}

async function onSubmitReview(payload: OkrReviewInput): Promise<void> {
  reviewSubmitting.value = true;
  try {
    await submitReview(payload);
    showReviewForm.value = false;
    store.notifyWritten('复盘已提交（未进入学习库，需在复盘页点「分享到学习库」）');
  } catch (e) {
    notifyError(e);
  } finally {
    reviewSubmitting.value = false;
  }
}

async function load(): Promise<void> {
  const id = queryId.value;
  if (!id) {
    notifyWarn('未指定目标，已返回目标列表');
    await router.replace('/okr/objective');
    return;
  }
  loading.value = true;
  error.value = '';
  try {
    const res = await fetchObjectiveById(id);
    objective.value = res.data ?? null;
    if (!objective.value) {
      error.value = '目标不存在或已删除';
      return;
    }
    krLoading.value = true;
    // 20261110-chenweihua：周期与 KR 并行取 —— 概览 tab 要显示周期起止，串行等于白等一个 RTT
    const [krRes, cycleRes] = await Promise.all([
      fetchKeyResultsByObjective(id),
      fetchCycleById(objective.value.cycleId)
    ]);
    krs.value = krRes.data ?? [];
    cycle.value = cycleRes.data ?? null;
    // 阻塞只能按 KR 取；默认选中第一条，KR 变动后保证选中项始终有效
    if (!krs.value.some(kr => kr.id === blockerKrId.value)) {
      blockerKrId.value = krs.value[0]?.id ?? '';
    }
    // 父目标单独取一次：只为面包屑，取不到（无权限/已删）不影响本页主体
    if (isTop(objective.value.parentId)) {
      parent.value = null;
    } else {
      parent.value = (await fetchObjectiveById(objective.value.parentId)).data ?? null;
    }
    // 写操作后只重取当前可见 tab，其余 tab 等切过去再取
    loadedTabs.value = [activeTab.value];
    await loadTab(activeTab.value);
  } catch (e) {
    error.value = e instanceof Error ? e.message : '目标加载失败';
    objective.value = null;
  } finally {
    loading.value = false;
    krLoading.value = false;
  }
}

onMounted(load);
// 列表页/详情页任一写操作后重取（store.notifyWritten 里已 bump）
watch(() => store.version, load);

/** 加权汇总分（0-1）；null = 该目标下没有可评分的 KR */
const score = computed(() => calcObjectiveScore(krs.value));

const scorePercent = computed(() => (score.value === null ? 0 : score.value * 100));

const scoreText = computed(() => (score.value === null ? PLACEHOLDER : `${Math.round(score.value * 100)}%`));

const scoreColor = computed(() => scoreLevelColor(scoreLevelOf(score.value)));

function goKr(kr: OkrKeyResult): void {
  router.push({ path: '/okr/key-result/detail', query: { id: kr.id } });
}

function goParent(): void {
  if (parent.value) router.push({ path: '/okr/objective/detail', query: { id: parent.value.id } });
}

/** 枚举列在后端可为 null，缺失时显示占位符而不是 undefined */
function metricLabel(kr: OkrKeyResult): string {
  return kr.metricType ? METRIC_TYPE_LABEL[kr.metricType] : PLACEHOLDER;
}

function krTypeLabel(kr: OkrKeyResult): string {
  return kr.krType ? KR_TYPE_LABEL[kr.krType] : PLACEHOLDER;
}

/** 参与人 / 抄送人名单（只读展示） */
const participantList = computed(() => parsePeople(objective.value?.participantJson));
const ccList = computed(() => parsePeople(objective.value?.ccJson));
const participantNames = computed(() => peopleNames(participantList.value));
const ccNames = computed(() => peopleNames(ccList.value));

/**
 * 谁能新建本目标的 KR：负责人或参与人。
 *
 * 🔴 前端隐藏入口只是体验层，真正的闸门在 `KeyResultApplicationService.create`：
 * 直接调接口同样会被拒。两边共用「负责人 ∪ 参与人」这一口径。
 */
const canCreateKr = computed(() => {
  const obj = objective.value;
  if (!obj) return false;
  const currentUserId = String(authStore.userInfo.user?.userId ?? '');
  if (!currentUserId) return false;
  if (currentUserId === obj.ownerId) return true;
  return participantList.value.some(person => person.id === currentUserId);
});

/** 可挂载 KR 的目标：只允许挂到本目标；已放弃的目标不再接受新 KR */
const attachableObjectives = computed(() => {
  const obj = objective.value;
  if (!obj || obj.status === 'abandoned') return [];
  return [obj];
});

function openCreateKr(): void {
  showKrForm.value = true;
}

async function submitCreateKr(payload: OkrKeyResultCmd): Promise<void> {
  krSubmitting.value = true;
  try {
    // 新建必带计划：走 createWithPlans，后端在同一事务里建 KR → 计划 → 支撑任务，
    // 半途报错整体回滚，不会留下「有计划没 KR」或「有 KR 没计划」的半成品。
    if (payload.plans?.length) await createKeyResultWithPlan(payload);
    else await createKeyResult(payload);
    showKrForm.value = false;
    // notifyWritten 会 bump store.version，本页 watch 随之重取 KR 列表
    store.notifyWritten('KR 已创建');
  } catch (e) {
    notifyError(e);
  } finally {
    krSubmitting.value = false;
  }
}

/** 目标类型列可为 null（后端未填），缺失时不显示该徽章，见模板上的 v-if */
const objectiveTypeLabel = computed(() => {
  const type = objective.value?.objectiveType;
  return type ? KR_TYPE_LABEL[type] : PLACEHOLDER;
});

/**
 * 可见性档位徽章（20261110，需求 8）。
 * 缺列时按默认档显示 —— 与后端「未声明的档位走既有数据权限口径」同形，
 * 详情页不会因此给出比后端更宽或更窄的承诺（真正拦住越权的是后端）。
 */
const visibilityLabel = computed(
  () => OBJECTIVE_VISIBILITY_LABEL[objective.value?.visibility ?? OBJECTIVE_VISIBILITY_DEFAULT]
);

/**
 * 指定成员的人数。
 * 🔴 只能给人数：协作人表只存 user_id，详情页拿不到姓名，
 * 把 19 位雪花 id 铺在页面上既读不出信息也容易被当成工号。
 */
const specifiedCount = computed(() => objective.value?.collaboratorIds?.length ?? 0);
</script>

<template>
  <div class="okr-page">
    <p v-if="error" class="okr-page__error">{{ error }}</p>

    <SectionCard :loading="loading">
      <template v-if="objective">
        <!--
          20261113-chenweihua：头部第一行为「上级目标链接 + 目标标题 + 徽章」。
          原本上级目标链接独占一行、徽章又独占一行，头部白占三行；
          现在三者同一行依次左排，窄屏放不下时徽章整段折到第二行。
        -->
        <div class="okr-detail__head-row">
          <nav class="okr-detail__crumb" aria-label="上级目标">
            <NButton v-if="parent" text size="tiny" type="primary" @click="goParent">
              {{ parent.title }}
            </NButton>
            <span v-else-if="!isTop(objective.parentId)" class="okr-detail__crumb-muted">上级目标不可见</span>
            <span v-else class="okr-detail__crumb-muted">顶层目标</span>
          </nav>
          <h1 class="okr-detail__title">{{ objective.title }}</h1>
          <!-- 徽章行从 __main 移到标题同一行的后面（与 KR 详情页头部一致） -->
          <div class="okr-detail__badges">
            <StatusBadge :status="objective.status" />
            <span class="okr-detail__tag">第 {{ objective.level }} 级</span>
            <span v-if="objective.objectiveType" class="okr-detail__tag">
              {{ objectiveTypeLabel }}
            </span>
            <span class="okr-detail__tag">权重 {{ formatWeight(objective.weight) }}</span>
            <!-- 可见性由负责人/创建人在表单里设置，这里只做呈现；越权的拦截在后端 -->
            <span class="okr-detail__tag">可见性 {{ visibilityLabel }}</span>
            <span v-if="objective.projectNo" class="okr-detail__tag">项目 {{ objective.projectNo }}</span>
          </div>
        </div>

        <div class="okr-detail__head">
          <div class="okr-detail__main">
            <p v-if="objective.description" class="okr-detail__desc">{{ objective.description }}</p>
            <!-- 20261110-chenweihua：附件点击走全站统一预览弹窗（Office/PDF 在线预览），不再是裸链接 -->
            <OkrAttachList class="okr-detail__attach" :json="objective.attachJson" />
            <p class="okr-detail__meta">
              负责人 {{ objective.ownerName || PLACEHOLDER }} · 目标编号 {{ objective.objectiveNo || PLACEHOLDER }} ·
              创建 {{ formatDate(objective.createTime) }} · 更新 {{ formatDate(objective.updateTime) }}
            </p>
            <!-- 20261107-chenweihua：参与人可新建 KR，抄送人仅通知 -->
            <p v-if="participantList.length || ccList.length" class="okr-detail__meta">
              <template v-if="participantList.length">参与人 {{ participantNames }}</template>
              <template v-if="participantList.length && ccList.length">&nbsp;·&nbsp;</template>
              <template v-if="ccList.length">抄送人 {{ ccNames }}</template>
            </p>
            <!-- 20261110-chenweihua：「指定成员可见」只有档位没有名单等于只有作者可见，这里点明实际人数 -->
            <p v-if="objective.visibility === 'specified'" class="okr-detail__meta">
              指定成员 {{ specifiedCount > 0 ? `${specifiedCount} 人` : '未设置（当前只有你可见）' }}
            </p>
            <NAlert v-if="objective.abandonReason" type="warning" :bordered="false">
              放弃原因：{{ objective.abandonReason }}
            </NAlert>
          </div>
          <div class="okr-detail__side">
            <!--
              20261113-chenweihua：按钮行与环形进度图上下对调（原先环在上、按钮在下）。
              __side 是 flex-direction:column，顺序完全由 DOM 决定，只挪块、不动样式；
              操作入口前置后，进页面第一眼就是「新建 KR / 去打卡 / 关系图谱」，
              汇总分环属于读数信息，放到下方不影响首屏取用。
            -->
            <NSpace>
              <!-- 20261107-chenweihua：只给负责人/参与人显示；只挂到本目标 -->
              <NButton v-if="canCreateKr" size="small" type="primary" @click="openCreateKr">新建 KR</NButton>
              <NButton
                size="small"
                @click="router.push({ path: '/okr/checkin', query: { objectiveId: objective.id } })"
              >
                去打卡
              </NButton>
              <!-- 20261110-chenweihua：OKR 关系图谱入口，对所有能看详情的人可见 -->
              <NButton size="small" @click="router.push({ path: '/okr/graph', query: { id: objective.id } })">
                关系图谱
              </NButton>
            </NSpace>
            <ProgressRing
              :value="scorePercent"
              :size="96"
              :value-text="scoreText"
              :color="scoreColor"
              label="加权汇总分"
            />
          </div>
        </div>
      </template>
      <EmptyState v-else-if="!loading" description="目标不存在或已删除" />
    </SectionCard>

    <!--
      20261110-chenweihua：内容按 tab 分组，pane 用 naive 默认的 `if` 指令 —— 只有当前 tab 会挂载，
      未打开的 tab 连组件都不实例化，与上面的懒加载取数是同一套口径。
    -->
    <NTabs v-if="objective" :value="activeTab" type="line" size="small" @update:value="setTab">
      <NTabPane name="overview" tab="概览">
        <div class="okr-detail__tab">
          <SectionCard title="所属周期" subtitle="打卡周次、评分窗口都以这个周期为准">
            <dl class="okr-detail__facts">
              <div class="okr-detail__fact">
                <dt>周期名称</dt>
                <dd>{{ cycle?.cycleName || PLACEHOLDER }}</dd>
              </div>
              <div class="okr-detail__fact">
                <dt>周期状态</dt>
                <dd>{{ cycleStatusText }}</dd>
              </div>
              <div class="okr-detail__fact">
                <dt>起止</dt>
                <dd>{{ cycleRangeText }}</dd>
              </div>
              <div class="okr-detail__fact">
                <dt>周次</dt>
                <dd>{{ cycleWeekText }}</dd>
              </div>
              <div class="okr-detail__fact">
                <dt>目标编号</dt>
                <dd>{{ objective.objectiveNo || PLACEHOLDER }}</dd>
              </div>
              <div class="okr-detail__fact">
                <dt>本目标权重</dt>
                <dd>{{ formatWeight(objective.weight) }}</dd>
              </div>
            </dl>
            <template #extra>
              <NButton size="small" @click="router.push({ path: '/okr/cycle' })">周期管理</NButton>
            </template>
          </SectionCard>

          <SectionCard title="KR 指标口径" subtitle="对照检查指标是否可衡量（承诺型必须达成，挑战型允许不达成）">
            <div v-if="krs.length" class="okr-detail__metrics">
              <div v-for="kr in krs" :key="kr.id" class="okr-detail__metric" @click="goKr(kr)">
                <span class="okr-detail__metric-title">{{ kr.title }}</span>
                <span class="okr-detail__metric-meta">
                  {{ metricLabel(kr) }} · {{ krTypeLabel(kr) }} · 权重 {{ formatWeight(kr.weight) }}
                </span>
                <span class="okr-detail__metric-range">
                  {{ formatValueRange(kr.startValue, kr.targetValue, kr.unit) }} · 当前
                  {{ formatMetricValue(kr.currentValue, kr.unit) }}
                </span>
              </div>
            </div>
            <EmptyState v-else description="该目标下暂无 KR" />
          </SectionCard>
        </div>
      </NTabPane>

      <NTabPane name="cycle" tab="周期">
        <SectionCard
          title="周期内逐周进度"
          :subtitle="cycleTrendSubtitle"
          :loading="tabLoading && activeTab === 'cycle'"
        >
          <OkrObjectiveTrendChart v-if="!trendEmpty" :rows="weeklyTrend" />
          <EmptyState v-else description="还没有可画的周卡：打过一次卡，这里就会连出曲线" />
          <p class="okr-detail__trend-note">
            每个点由后端按「截至该周的最后一条周卡」重放本页顶部那套加权算法得到，末点与「当前进度」同源；
            缺卡的周沿用上周读数，曲线断开的地方是该周之前完全没有周卡（无从计算），不是进度归零。
          </p>
        </SectionCard>
      </NTabPane>

      <NTabPane name="kr" tab="关键结果">
        <SectionCard
          title="关键结果（KR）"
          subtitle="汇总分 = Σ(KR 得分 × KR 权重)，前端计算不落库"
          :loading="krLoading"
        >
          <KrTable v-if="krs.length" :rows="krs" :on-row-click="goKr" />
          <EmptyState v-else description="该目标下暂无 KR" />
          <template #extra>
            <NSpace align="center" :size="8">
              <!-- 20261107-chenweihua：只给负责人/参与人显示；只挂到本目标 -->
              <NButton v-if="canCreateKr" size="small" type="primary" @click="openCreateKr">新建 KR</NButton>
              <NButton size="small" @click="router.push('/okr/key-result')">查看全部 KR</NButton>
            </NSpace>
          </template>
        </SectionCard>
      </NTabPane>

      <NTabPane name="checkin" tab="打卡记录">
        <SectionCard
          title="打卡记录"
          subtitle="本目标下全部 KR 的周卡与日卡，按打卡日期倒序"
          :loading="tabLoading && activeTab === 'checkin'"
        >
          <div v-if="checkins.length" class="okr-detail__feed">
            <article v-for="row in checkins" :key="row.id" class="okr-detail__feed-item">
              <header class="okr-detail__feed-head">
                <span class="okr-detail__feed-date">{{ row.checkinDate }}</span>
                <span class="okr-detail__tag">{{ row.granularity === 'day' ? '日卡' : '周卡' }}</span>
                <span class="okr-detail__feed-kr">{{ row.krTitle }}</span>
                <span class="okr-detail__feed-value">{{ formatMetricValue(row.currentValue, row.krUnit) }}</span>
                <span class="okr-detail__tag">{{ formatConfidence(row.confidence) }}</span>
                <span v-if="row.blockerFlag === '1'" class="okr-detail__tag">带阻塞</span>
              </header>
              <p v-if="row.progressDesc" class="okr-detail__feed-desc">{{ row.progressDesc }}</p>
            </article>
          </div>
          <EmptyState v-else description="本目标下还没有打卡记录" />
          <template #extra>
            <NButton size="small" type="primary" @click="router.push('/okr/checkin')">去打卡</NButton>
          </template>
        </SectionCard>
      </NTabPane>

      <NTabPane name="report" tab="汇报">
        <!--
          20261110-chenweihua：日报/周报/月报挂在**目标本身**上（sourceType=objective），
          与打卡互不覆盖：打卡写指标数值，这里只有 KPTP 叙述正文。
          面板自己按 objective.id 取数，切到本 tab 才挂载，所以不需要父页参与请求编排。
        -->
        <OkrReportPanel source-type="objective" :source-id="objective.id" :exclude-ids="[objective.id]" />
      </NTabPane>

      <NTabPane name="blocker" tab="阻塞">
        <SectionCard
          title="阻塞项"
          subtitle="阻塞挂在 KR 上；切换 KR 查看各自的阻塞，登记前先选中要挂的那条"
          :loading="tabLoading && activeTab === 'blocker'"
        >
          <template #extra>
            <NSpace align="center" :size="8">
              <NSelect
                :value="blockerKrId"
                :options="krOptions"
                size="small"
                class="okr-detail__kr-select"
                placeholder="选择 KR"
                @update:value="selectBlockerKr"
              />
              <NButton size="small" type="primary" :disabled="!blockerKrId" @click="blockerPanelRef?.openCreate()">
                + 登记阻塞
              </NButton>
            </NSpace>
          </template>
          <!-- KR 换了就重建面板：面板内部按 keyResultId 提交，残留上一个 KR 的草稿会挂错对象 -->
          <KrBlockerPanel
            v-if="blockerKrId"
            :key="blockerKrId"
            ref="blockerPanelRef"
            :blockers="blockers"
            :key-result-id="blockerKrId"
            :pending-id="pendingBlockerId"
            @create="handleBlockerCreate"
            @action="handleBlockerAction"
          />
          <EmptyState v-else description="该目标下暂无 KR，先建 KR 才能登记阻塞" />
        </SectionCard>
      </NTabPane>

      <NTabPane name="relate" tab="关联">
        <!-- 20261110-chenweihua：目标侧的通用关联，不给 task（fe_okr_task_link 只有 keyResultId，任务挂不到目标上） -->
        <OkrRelationPanel
          source-type="objective"
          :source-id="objective.id"
          :modules="OKR_RELATE_MODULES"
          :exclude-ids="[objective.id]"
        />
      </NTabPane>

      <NTabPane name="review" tab="复盘">
        <SectionCard
          title="目标复盘（KPTP）"
          subtitle="做成了什么 / 没做成什么 / 学到了什么 / 下季怎么改"
          :loading="tabLoading && activeTab === 'review'"
        >
          <div v-if="reviews.length" class="okr-detail__reviews">
            <article v-for="item in reviews" :key="item.id" class="okr-detail__review">
              <header class="okr-detail__review-head">
                <span class="okr-detail__review-title">{{ item.title }}</span>
                <span class="okr-detail__tag">{{ REVIEW_STATUS_LABEL[item.status] }}</span>
                <span class="okr-detail__tag">{{ item.ownerName || PLACEHOLDER }}</span>
                <span class="okr-detail__review-time">{{ formatDate(item.updateTime) }}</span>
              </header>
              <OkrQuadCard :review="item" />
            </article>
          </div>
          <EmptyState v-else description="本目标还没有复盘" />
          <template #extra>
            <NSpace align="center" :size="8">
              <NButton size="small" type="primary" @click="openWriteReview">写复盘</NButton>
              <NButton size="small" @click="router.push('/okr/review')">复盘列表</NButton>
            </NSpace>
          </template>
        </SectionCard>
      </NTabPane>
    </NTabs>

    <!-- 本目标的新建 KR：所属目标固定为本目标，表单内不再给切换入口 -->
    <KrFormDrawer
      :show="showKrForm"
      title="新建 KR"
      :submitting="krSubmitting"
      :attachable-objectives="attachableObjectives"
      @update:show="showKrForm = $event"
      @submit="submitCreateKr"
    />
    <!-- 20261110-chenweihua：在本目标下直接写复盘；目标候选只有本目标，页面内即「这个目标的复盘」 -->
    <OkrReviewForm
      :show="showReviewForm"
      :initial="reviewInitial"
      :objectives="objective ? [objective] : []"
      :user-options="userOptions"
      :cycle-id="objective?.cycleId ?? ''"
      :cycle-name="cycle?.cycleName ?? ''"
      :submitting="reviewSubmitting"
      @update:show="showReviewForm = $event"
      @save-draft="onSaveReview"
      @submit="onSubmitReview"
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

.okr-page__error {
  margin: 0;
  font-size: 12px;
  color: var(--okr-danger);
}

/* 第一行容器：标题 + 徽章贴左，上级目标链接顶到行末 */
.okr-detail__head-row {
  display: flex;
  /* 这一行现在有胶囊徽章，用 center 比 baseline 更贴合（baseline 会让胶囊底边压过标题基线） */
  align-items: center;
  /* 窄屏放不下时：徽章整段折到第二行，上级目标链接跟着换行 */
  flex-wrap: wrap;
  gap: 4px var(--okr-space-gap);
  margin-bottom: var(--okr-space-field);
}

.okr-detail__crumb {
  display: flex;
  align-items: center;
  /* 行距已交给 __head-row 的 margin-bottom，这里再留一份会变成双倍间距 */
  margin-bottom: 0;
  /* 20261113-chenweihua：链接改排在标题前面（行首），不再需要 margin-left:auto 顶到行末 */
  flex: 0 0 auto;
}

.okr-detail__crumb-muted {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-detail__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--okr-space-section);
}

.okr-detail__main {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  min-width: 0;
}

.okr-detail__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--okr-space-field);
  /* 徽章总宽不参与压缩，压缩只发生在标题文字换行上 */
  flex: 0 0 auto;
}

.okr-detail__tag {
  padding: 2px 8px;
  border-radius: var(--okr-radius-badge);
  background: var(--okr-surface-muted);
  font-size: 12px;
  color: var(--okr-text-secondary);
}

.okr-detail__title {
  /*
   * 20261113-chenweihua：标题位于 __head-row 行首，flex:0 1 auto = 不 grow（徽章紧贴
   * 标题尾部而不是被推到行末）、可收缩（标题过长自己折行）。
   * 行距由 __head-row 的 margin-bottom 统一控制，这里不再单独加下边距。
   */
  margin: 0;
  flex: 0 1 auto;
  min-width: 0;
  font-size: var(--okr-font-page-title-size);
  line-height: var(--okr-font-page-title-line);
  font-weight: var(--okr-font-page-title-weight);
  color: var(--okr-text);
}

.okr-detail__desc {
  margin: 0;
  max-width: 760px;
  font-size: 13px;
  line-height: 22px;
  color: var(--okr-text-secondary);
}

.okr-detail__meta {
  margin: 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

/* 附件一排由 OkrAttachList 渲染，这里只保留它与描述/元信息之间的间距 */
.okr-detail__attach {
  margin: 0 0 10px;
}

.okr-detail__side {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--okr-space-field);
  flex-shrink: 0;
}

.okr-detail__metrics {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: var(--okr-space-gap);
}

.okr-detail__metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px var(--okr-space-gap);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-control);
  cursor: pointer;
  transition: border-color 0.2s ease;
}

.okr-detail__metric:hover {
  border-color: var(--okr-border-strong);
}

.okr-detail__metric-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--okr-text);
}

.okr-detail__metric-meta {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-detail__metric-range {
  font-size: 12px;
  color: var(--okr-text-secondary);
  font-variant-numeric: tabular-nums;
}

/* ===== 20261110-chenweihua：tab 内容区 ===== */

/* tab 里同一屏叠两张卡片，间距与页外卡片一致 */
.okr-detail__tab {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
}

/* 逐周进度曲线下的口径说明：小字淡色，只作脚注不与图抢注意力 */
.okr-detail__trend-note {
  margin: var(--okr-space-field) 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--okr-text-tertiary);
}

/* 周期事实项：窄屏自动减列，不用额外的断点 */
.okr-detail__facts {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: var(--okr-space-field) var(--okr-space-gap);
  margin: 0;
}

.okr-detail__fact {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.okr-detail__fact dt {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-detail__fact dd {
  margin: 0;
  font-size: 13px;
  color: var(--okr-text);
}

/* 打卡流：一行一条，头部横排、描述另起 */
.okr-detail__feed {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
}

.okr-detail__feed-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px var(--okr-space-gap);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-control);
}

.okr-detail__feed-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--okr-space-inline);
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-detail__feed-date {
  font-variant-numeric: tabular-nums;
  color: var(--okr-text-secondary);
}

.okr-detail__feed-kr {
  font-size: 13px;
  color: var(--okr-text);
}

.okr-detail__feed-value {
  font-variant-numeric: tabular-nums;
  color: var(--okr-text-secondary);
}

.okr-detail__feed-desc {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--okr-text-secondary);
  white-space: pre-wrap;
}

/* 阻塞 tab 的 KR 选择器：给足宽度让标题看得清，窄屏可换行 */
.okr-detail__kr-select {
  width: min(280px, 60vw);
}

.okr-detail__reviews {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-section);
}

.okr-detail__review {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
}

.okr-detail__review-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--okr-space-inline);
}

.okr-detail__review-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--okr-text);
}

.okr-detail__review-time {
  font-size: 12px;
  color: var(--okr-text-tertiary);
  font-variant-numeric: tabular-nums;
}
</style>

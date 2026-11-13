<script setup lang="ts">
/**
 * OKR 复盘沉淀（O9）
 *
 * 20261106-chenweihua：接线真实复盘接口，六处口径纠正——
 * 1. 🔴 字段改名：`keepContent/improveContent/learnContent` 在后端实体里不存在，
 *    真实列是 `good_points / bad_points / learnings / next_actions`（契约 §4.8 F17）。
 *    旧页面读的三个键全是 undefined，四象限因此永远显示「（空）」，
 *    而「下季怎么改」那一维在旧表单里根本没有输入框。
 * 2. 🔴 写接口换真实端点：旧页面调的 `createReview` 不存在（整页编译不过）。
 *    现在是 draft / submit / share / remove 四个，草稿与提交分开，
 *    后端只在 submit 校验四维齐全。
 * 3. 🔴 删掉假数据源：`teamNameMap`（写死 3 个团队名）、周期名映射 `{c1:'2026 Q3'…}`、
 *    以及关键词→标签的 `LIBRARY_TAGS`/`TAG_RULES` 自制分类器。
 *    经验库改用后端真实能力：`GET /okr/review/library/search`，按维度检索、跨周期召回。
 * 4. 状态码改后端小写值（`draft|submitted`、`completed|abandoned`）。旧代码比对
 *    `'DONE'`/`'ABANDONED'` 恒为 false ⇒ 「关闭目标」永远 0，已放弃的目标也排除不掉；
 *    卡头还硬写 `StatusBadge status="DONE"`，把每篇复盘都标成「已完成」。
 * 5. 🔴 删「超额目标」统计卡：`ProgressCalculator.calcPercent` 把进度夹在 0-100，
 *    后端不存在「超额」这个可观测状态，留着就是界面承诺了数据里没有的东西。
 *    达成度也不再前端现算，直接读 `kr.progress`。
 * 6. 关联目标改回可空（`objective_id` 无 NOT NULL 约束），周期级复盘由此有了入口。
 *
 * 已提交的复盘不提供「编辑」：后端 `saveDraft` 明确拒绝已提交记录，
 * 而 `/review/submit` 重复提交会按 body 里的 `isShared`（前端不传即为 null→'0'）覆盖，
 * 静默把已分享的复盘撤出学习库。宁可少一个入口，也不做一个会丢数据的按钮。
 */
import { computed, onMounted, ref, watch, watchEffect } from 'vue';
import { useRouter } from 'vue-router';
import {
  fetchCycles,
  fetchKeyResults,
  fetchObjectives,
  fetchReviews,
  fetchReviewsByCycle,
  removeReview,
  saveReviewDraft,
  shareReview,
  submitReview
} from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import OkrExtremeCard from '@/views/okr/components/OkrExtremeCard.vue';
import OkrLibraryPanel from '@/views/okr/components/OkrLibraryPanel.vue';
import OkrQuadCard from '@/views/okr/components/OkrQuadCard.vue';
import OkrReviewForm from '@/views/okr/components/OkrReviewForm.vue';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import PageHeader from '@/views/okr/components/PageHeader.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { useOkrUserOptions } from '@/views/okr/composables/useOkrUserOptions';
import { calcWeightedProgress, krProgressPercent } from '@/views/okr/utils/score';
import { PLACEHOLDER, ellipsis, formatDateTime } from '@/views/okr/utils/format';
import { notifyError, notifySuccess, notifyWarn } from '@/views/okr/utils/notify';
import { REVIEW_STATUS_LABEL } from '@/types/api/okr';
import type { OkrCycle, OkrKeyResult, OkrReview, OkrReviewInput } from '@/types/api/okr';

const router = useRouter();
const store = useOkrStore();

// 🔴 复盘/目标/KR 都按 store.query 过滤（当前周期 + 部门 + 关键词），页面不再自己筛 cycleId：
// 服务端过滤与其余 12 个页面同一口径，本地再 filter 一次只会造成「筛选条变了但列表没变」
const { data: reviews, loading, error } = useOkrPage(fetchReviews);
const { data: objectives } = useOkrPage(fetchObjectives);
const { data: krs } = useOkrPage(fetchKeyResults);
// 周期取全量：本页要按起止日期找「上一周期」，带上 cycleId 就永远只剩当前周期
const { data: cycles } = useOkrPage(() => fetchCycles());

const users = useOkrUserOptions();
onMounted(users.load);
watchEffect(() => {
  if (users.failed.value) notifyError(new Error('负责人列表加载失败，请检查权限或稍后重试'));
});

const tab = ref<'current' | 'library'>('current');

/** NTabs 抛出的 value 比这里的两个字面量宽，收回来避免模板类型报错 */
function setTab(value: string | number): void {
  tab.value = value === 'library' ? 'library' : 'current';
}

/* ---------- 字典 ---------- */

const currentCycle = computed<OkrCycle | null>(() => (cycles.value ?? []).find(c => c.id === store.cycleId) ?? null);

const cycleNameById = computed(() => {
  const map = new Map<string, string>();
  (cycles.value ?? []).forEach(c => map.set(c.id, c.cycleName));
  return map;
});

/*
  20261113-chenweihua：页头说明文本。
  单行页头通过 PageHeader 的 description 属性传入，文案在脚本里拼好，
  模板里不再保留 <p> + 三元判断，避免为了排版把逻辑写进模板。
*/
const headerDesc = computed(() =>
  `${currentCycle.value ? currentCycle.value.cycleName : '当前周期未确定'} · 四维复盘提交并分享后可跨周期检索`
);

const objectiveTitleById = computed(() => {
  const map = new Map<string, string>();
  (objectives.value ?? []).forEach(o => map.set(o.id, o.title));
  return map;
});

function cycleNameOf(cycleId: string): string {
  return cycleNameById.value.get(cycleId) ?? cycleId;
}

/** 关联目标为空是合法状态（周期级复盘），此时给明确文案而不是把 id 当标题显示 */
function objectiveLabel(review: OkrReview): string {
  if (!review.objectiveId) return '周期级复盘（不挂在单个目标上）';
  return objectiveTitleById.value.get(review.objectiveId) ?? `目标 ${review.objectiveId}`;
}

/* ---------- 本季复盘 ---------- */

const currentReviews = computed(() => reviews.value ?? []);
const submittedCount = computed(() => currentReviews.value.filter(r => r.status === 'submitted').length);
const draftCount = computed(() => currentReviews.value.filter(r => r.status === 'draft').length);
const sharedCount = computed(() => currentReviews.value.filter(r => r.isShared === '1').length);

/** 周期平均完成率：每条 KR 的 progress 由后端算好，这里只做加权聚合 */
const avgProgress = computed(() => calcWeightedProgress(krs.value ?? []));

function progressOf(kr: OkrKeyResult): number {
  return krProgressPercent(kr);
}

/** 最大亮点 / 最大遗憾：遗憾只在还没收口的 KR 里找，已完成与已放弃的不算遗憾 */
const highlight = computed<OkrKeyResult | null>(() => {
  const list = krs.value ?? [];
  return list.length ? list.slice().sort((a, b) => progressOf(b) - progressOf(a))[0] : null;
});
const regret = computed<OkrKeyResult | null>(() => {
  const open = (krs.value ?? []).filter(kr => kr.status !== 'completed' && kr.status !== 'abandoned');
  return open.length ? open.slice().sort((a, b) => progressOf(a) - progressOf(b))[0] : null;
});

/* ---------- 新建 / 编辑 ---------- */

const showWrite = ref(false);
const submitting = ref(false);
/** 表单初值：带 id 是编辑草稿，不带 id 是新建或「沿用上季」 */
const formInitial = ref<OkrReviewInput | null>(null);

function reviewToInput(review: OkrReview): OkrReviewInput {
  return {
    id: review.id,
    cycleId: review.cycleId,
    objectiveId: review.objectiveId ?? undefined,
    deptId: review.deptId ?? undefined,
    ownerId: review.ownerId ?? undefined,
    title: review.title,
    summary: review.summary ?? undefined,
    goodPoints: review.goodPoints ?? undefined,
    badPoints: review.badPoints ?? undefined,
    learnings: review.learnings ?? undefined,
    nextActions: review.nextActions ?? undefined
  };
}

/** 复盘必须落在一个具体周期上：`cycle_id` 是 NOT NULL，周期没解析出来就先别开弹窗 */
function requireCycle(): boolean {
  if (store.cycleId) return true;
  notifyWarn('当前周期尚未确定，请先在周期管理里设定当前周期');
  return false;
}

function openCreate(): void {
  if (!requireCycle()) return;
  formInitial.value = null;
  showWrite.value = true;
}

function openEdit(review: OkrReview): void {
  formInitial.value = reviewToInput(review);
  showWrite.value = true;
}

async function onSaveDraft(payload: OkrReviewInput): Promise<void> {
  submitting.value = true;
  try {
    await saveReviewDraft(payload);
    showWrite.value = false;
    store.notifyWritten('复盘草稿已保存');
  } catch (err) {
    notifyError(err);
  } finally {
    submitting.value = false;
  }
}

async function onSubmitReview(payload: OkrReviewInput): Promise<void> {
  submitting.value = true;
  try {
    await submitReview(payload);
    showWrite.value = false;
    // 提交默认不入学习库：共享是显式决策，不该由提交动作顺带完成
    store.notifyWritten('复盘已提交（未进入学习库，需在卡片点「分享到学习库」）');
  } catch (err) {
    notifyError(err);
  } finally {
    submitting.value = false;
  }
}

/* ---------- 单条操作 ---------- */

const acting = ref('');

async function runAction(id: string, action: () => Promise<unknown>, message: string): Promise<void> {
  if (acting.value) return;
  acting.value = id;
  try {
    await action();
    store.notifyWritten(message);
  } catch (err) {
    notifyError(err);
  } finally {
    acting.value = '';
  }
}

async function toggleShare(review: OkrReview): Promise<void> {
  const next = review.isShared !== '1';
  await runAction(
    review.id,
    () => shareReview(review.id, next),
    next ? `「${review.title}」已分享到学习库` : `「${review.title}」已从学习库撤下`
  );
}

async function dropReview(review: OkrReview): Promise<void> {
  await runAction(review.id, () => removeReview(review.id), `复盘「${review.title}」已删除`);
}

/* ---------- 上一周期（沿用上季） ---------- */

/** 上一周期 = 结束日期早于当前周期开始日期的那些里最晚的一个 */
const prevCycle = computed<OkrCycle | null>(() => {
  const cur = currentCycle.value;
  if (!cur) return null;
  const earlier = (cycles.value ?? []).filter(c => c.id !== cur.id && c.endDate < cur.startDate);
  return earlier.length ? earlier.slice().sort((a, b) => b.endDate.localeCompare(a.endDate))[0] : null;
});

/** 只取已提交的：草稿是没想清楚的东西，不该成为下一季的参考 */
const prevReviews = ref<OkrReview[]>([]);
const prevLoading = ref(false);
const prevError = ref('');

async function loadPrevReviews(): Promise<void> {
  const cycle = prevCycle.value;
  if (!cycle) {
    prevReviews.value = [];
    prevError.value = '';
    return;
  }
  prevLoading.value = true;
  prevError.value = '';
  try {
    const res = await fetchReviewsByCycle(cycle.id);
    prevReviews.value = (res.data ?? []).filter(r => r.status === 'submitted');
  } catch (err) {
    prevReviews.value = [];
    prevError.value = err instanceof Error ? err.message : '上一周期复盘加载失败';
  } finally {
    prevLoading.value = false;
  }
}
watch(prevCycle, loadPrevReviews);

/**
 * 「沿用上季」只带文本四维，不带标题/负责人，更不带任何指标数值。
 * 标题留空是刻意的：本季要复盘什么得由人重新决策，复制一个同名标题只会得到两条分不清的记录。
 */
function carryIntoDraft(review: OkrReview): void {
  if (!requireCycle()) return;
  formInitial.value = {
    cycleId: store.cycleId,
    title: '',
    summary: review.summary ?? undefined,
    goodPoints: review.goodPoints ?? undefined,
    badPoints: review.badPoints ?? undefined,
    learnings: review.learnings ?? undefined,
    nextActions: review.nextActions ?? undefined
  };
  showWrite.value = true;
  notifySuccess(`已带入「${cycleNameOf(review.cycleId)}」的四维内容，标题与负责人需重新确认`);
}

/* ---------- 展示辅助 ---------- */

/** 上一周期列表只预览「不足 / 改进」两维，其余维度在卡片与学习库里看全文 */
type ReviewDimensionKey = 'goodPoints' | 'badPoints' | 'learnings' | 'nextActions';

function dimensionText(review: OkrReview, key: ReviewDimensionKey): string {
  return review[key]?.trim() ?? '';
}
</script>

<template>
  <div class="okr-page">
    <!-- 20261113-chenweihua：页头改用统一组件的单行模式，标题、说明、操作区排在同一行 -->
    <PageHeader title="复盘沉淀" :description="headerDesc" inline>
      <NSpace align="center">
        <NButton size="small" type="primary" @click="router.push('/okr/objective')">去执行</NButton>
        <NButton size="small" @click="openCreate">+ 新建复盘</NButton>
      </NSpace>
    </PageHeader>

    <NAlert v-if="error" type="error" title="复盘加载失败">{{ error }}</NAlert>

    <section class="okr-page__stats">
      <StatCard label="本季复盘" :value="String(currentReviews.length)" hint="随周期/部门筛选口径变化" />
      <StatCard label="已提交" :value="String(submittedCount)" hint="提交后不可退回草稿" />
      <StatCard label="草稿" :value="String(draftCount)" hint="四维齐全才能提交" />
      <StatCard label="已入学习库" :value="String(sharedCount)" hint="仅已提交且显式分享的复盘" />
    </section>

    <NTabs :value="tab" type="line" size="small" @update:value="setTab">
      <NTabPane name="current" tab="本季复盘">
        <SectionCard title="周期复览" subtitle="达成度直接读后端算好的 KR progress，前端不再推算">
          <div class="okr-page__overview">
            <StatCard
              label="平均完成率"
              :value="avgProgress === null ? PLACEHOLDER : `${avgProgress}%`"
              hint="按 KR 权重加权"
            />
            <StatCard label="目标总数" :value="String((objectives ?? []).length)" />
            <StatCard label="KR 总数" :value="String((krs ?? []).length)" />
            <OkrExtremeCard
              class="okr-page__overview-extremes"
              :highlight="highlight"
              :regret="regret"
              :highlight-percent="highlight ? progressOf(highlight) : null"
              :regret-percent="regret ? progressOf(regret) : null"
            />
          </div>
        </SectionCard>

        <SectionCard
          v-if="prevCycle"
          :title="`上一周期复盘（${prevCycle.cycleName}）`"
          subtitle="只作参考：带入的是四维文本，标题与负责人需重新确认，指标一律不带"
          :loading="prevLoading"
        >
          <NAlert v-if="prevError" type="error" title="上一周期复盘加载失败">{{ prevError }}</NAlert>
          <ul v-else-if="prevReviews.length" class="okr-page__prev">
            <li v-for="item in prevReviews" :key="item.id" class="okr-page__prev-item">
              <p class="okr-page__prev-title">{{ item.title }}</p>
              <p class="okr-page__prev-text">
                不足：{{ ellipsis(dimensionText(item, 'badPoints') || PLACEHOLDER, 90) }}
              </p>
              <p class="okr-page__prev-text">
                改进：{{ ellipsis(dimensionText(item, 'nextActions') || PLACEHOLDER, 90) }}
              </p>
              <NButton size="tiny" type="primary" ghost @click="carryIntoDraft(item)">沿用到本季</NButton>
            </li>
          </ul>
          <EmptyState v-else description="上一周期没有已提交的复盘，本季可直接开始复盘" size="small" />
        </SectionCard>

        <SectionCard
          v-for="review in currentReviews"
          :key="review.id"
          :title="review.title"
          :subtitle="`${objectiveLabel(review)} · ${review.ownerName || PLACEHOLDER} · 更新于 ${formatDateTime(review.updateTime)}`"
          :loading="loading"
        >
          <template #extra>
            <NSpace align="center" :size="8">
              <NTag size="small" :bordered="false">{{ REVIEW_STATUS_LABEL[review.status] ?? review.status }}</NTag>
              <NTag v-if="review.isShared === '1'" size="small" type="success" :bordered="false">已入学习库</NTag>
            </NSpace>
          </template>
          <OkrQuadCard :review="review" />
          <template #footer>
            <NSpace align="center" :size="8">
              <OkrTitleLink
                v-if="review.objectiveId"
                :id="review.objectiveId"
                label="关联目标详情"
                link-class="okr-page__tag-link"
              />
              <NButton v-if="review.status === 'draft'" size="tiny" @click="openEdit(review)">编辑</NButton>
              <NButton v-else size="tiny" :loading="acting === review.id" @click="toggleShare(review)">
                {{ review.isShared === '1' ? '从学习库撤下' : '分享到学习库' }}
              </NButton>
              <span class="okr-page__hint">
                {{
                  review.status === 'draft'
                    ? '草稿四维不全也能保存，提交时才校验四个维度。'
                    : '已提交的内容不提供编辑入口：后端会拒绝把已提交复盘改回草稿。'
                }}
              </span>
              <NPopconfirm @positive-click="dropReview(review)">
                <template #trigger>
                  <NButton size="tiny" type="error" ghost :loading="acting === review.id">删除</NButton>
                </template>
                <template v-if="review.isShared === '1'">
                  这篇复盘已共享到学习库，其他团队可能正在引用它。删除为逻辑删除，确认继续？
                </template>
                <template v-else>删除后不再出现在复盘列表与学习库召回中。确认删除「{{ review.title }}」？</template>
              </NPopconfirm>
            </NSpace>
          </template>
        </SectionCard>
        <EmptyState v-if="!currentReviews.length && !loading" description="本周期还没有复盘" />
      </NTabPane>

      <NTabPane name="library" tab="学习库">
        <OkrLibraryPanel :cycles="cycles ?? []" :objectives="objectives ?? []" :active="tab === 'library'" />
      </NTabPane>
    </NTabs>

    <OkrReviewForm
      :show="showWrite"
      :submitting="submitting"
      :objectives="objectives ?? []"
      :user-options="users.options.value"
      :initial="formInitial"
      :cycle-id="store.cycleId"
      :cycle-name="currentCycle?.cycleName ?? store.cycleId"
      @update:show="showWrite = $event"
      @save-draft="onSaveDraft"
      @submit="onSubmitReview"
    />
  </div>
</template>

<style scoped src="./styles/index.css"></style>

<script setup lang="ts">
// 20261114-chenweihua：记分卡评估流程面板（评分 → 复核 → 发布），含评分人/复核人/发布时间与意见及流转留痕。
// 依赖：demo/performance（数据层动作与字典）。被依赖：scorecard.vue。
// 约束：所有写操作走数据层动作函数（失败不关弹窗）；复核人 ≠ 评分人由数据层拦截，组件只做表单收集。
import { computed, reactive, ref, watch } from 'vue';
import type { ScorecardDimension, ScorecardView } from '../demo/performance';
import {
  SCORECARD_DIMENSIONS,
  dimensionLabel,
  gradeLabel,
  partnerNameOf,
  publishScorecard,
  scorecardStatusLabel,
  submitReview,
  submitScoring
} from '../demo/performance';
// 20261226-chenweihua：建议口径说明收成标签后问号悬停提示
import PvHelpTip from './PvHelpTip.vue';

const props = defineProps<{ view: ScorecardView | null }>();

function zeroScores(): Record<ScorecardDimension, number> {
  return SCORECARD_DIMENSIONS.reduce((acc, d) => ({ ...acc, [d]: 0 }), {} as Record<ScorecardDimension, number>);
}

const scoreShow = ref(false);
const scoreForm = reactive({
  scores: zeroScores(),
  weights: zeroScores(),
  opinion: ''
});

const reviewShow = ref(false);
const reviewForm = reactive({ reviewer: '', opinion: '', approved: true });

const publishShow = ref(false);
const publishForm = reactive({ publisher: '', opinion: '' });

/** 打开评分弹窗：用当前记分卡的权重与得分预填，权重以百分比展示 */
function openScore(): void {
  const card = props.view?.card;
  if (!card) return;
  SCORECARD_DIMENSIONS.forEach(d => {
    scoreForm.scores[d] = card.scores[d] ?? 0;
    scoreForm.weights[d] = Number(((card.weights[d] ?? 0) * 100).toFixed(2));
  });
  scoreForm.opinion = card.scoreOpinion;
  scoreShow.value = true;
}

async function confirmScore(): Promise<void> {
  const card = props.view?.card;
  if (!card) return;
  const weights = SCORECARD_DIMENSIONS.reduce(
    (acc, d) => ({ ...acc, [d]: (scoreForm.weights[d] ?? 0) / 100 }),
    {} as Record<ScorecardDimension, number>
  );
  const ok = await submitScoring(card.id, { scores: { ...scoreForm.scores }, weights, opinion: scoreForm.opinion });
  if (ok) scoreShow.value = false;
}

function openReview(): void {
  reviewForm.reviewer = '';
  reviewForm.opinion = '';
  reviewForm.approved = true;
  reviewShow.value = true;
}

async function confirmReview(): Promise<void> {
  const card = props.view?.card;
  if (!card) return;
  const ok = await submitReview(card.id, {
    reviewer: reviewForm.reviewer,
    opinion: reviewForm.opinion,
    approved: reviewForm.approved
  });
  if (ok) reviewShow.value = false;
}

function openPublish(): void {
  publishForm.publisher = '';
  publishForm.opinion = '';
  publishShow.value = true;
}

async function confirmPublish(): Promise<void> {
  const card = props.view?.card;
  if (!card) return;
  const ok = await publishScorecard(card.id, {
    publisher: publishForm.publisher,
    opinion: publishForm.opinion
  });
  if (ok) publishShow.value = false;
}

/** 流程步：评分中=0，待复核=1，已发布=3（全部完成） */
const stepCurrent = computed(() => {
  const status = props.view?.card.status;
  if (status === 'published') return 3;
  if (status === 'reviewing') return 1;
  return 0;
});

/** 已复核但尚未发布：单独标出来，避免与「还没复核」混为一谈 */
const reviewedPendingPublish = computed(
  () => props.view?.card.status === 'reviewing' && Boolean(props.view?.card.reviewedAt)
);

const canScore = computed(() => props.view?.card.status === 'scoring');
const canReview = computed(() => props.view?.card.status === 'reviewing' && !props.view?.card.reviewedAt);
const canPublish = computed(() => reviewedPendingPublish.value);

/** 切换记分卡时清掉未提交的表单，避免把上一条的输入带到下一条 */
watch(
  () => props.view?.card.id,
  () => {
    scoreShow.value = false;
    reviewShow.value = false;
    publishShow.value = false;
  }
);
</script>

<template>
  <div class="rv-panel">
    <NEmpty v-if="!view" description="请选择左侧记分卡查看评估流程" size="small" />

    <template v-else>
      <div class="rv-head">
        <div class="rv-title">
          <strong>{{ partnerNameOf(view.card.partnerId) }}</strong>
          <span class="rv-period">{{ view.card.period }}（上期 {{ view.card.prevPeriod }}）</span>
          <span class="rv-status">{{ scorecardStatusLabel[view.card.status] }}</span>
          <span v-if="reviewedPendingPublish" class="rv-flag">已复核待发布</span>
        </div>
        <div class="rv-actions">
          <NButton v-if="canScore" type="primary" size="small" @click="openScore">提交评分</NButton>
          <NButton v-if="canReview" type="primary" size="small" @click="openReview">提交复核</NButton>
          <NButton v-if="canPublish" type="primary" size="small" @click="openPublish">发布记分卡</NButton>
        </div>
      </div>

      <NSteps :current="stepCurrent" size="small" class="rv-steps">
        <NStep title="评分" :description="view.card.scorer || '待评分'" />
        <NStep title="复核" :description="view.card.reviewer || '待复核'" />
        <NStep title="发布" :description="view.card.publisher || '待发布'" />
      </NSteps>

      <div class="rv-grid">
        <div class="rv-col">
          <div class="rv-block">
            <span class="rv-label">评分</span>
            <span class="rv-value">{{ view.card.scorer || '—' }}</span>
            <span class="rv-time">{{ view.card.scoredAt || '—' }}</span>
            <p class="rv-opinion">{{ view.card.scoreOpinion || '（无评分意见）' }}</p>
          </div>
          <div class="rv-block">
            <span class="rv-label">复核</span>
            <span class="rv-value">{{ view.card.reviewer || '—' }}</span>
            <span class="rv-time">{{ view.card.reviewedAt || '—' }}</span>
            <p class="rv-opinion">{{ view.card.reviewOpinion || '（无复核意见）' }}</p>
          </div>
          <div class="rv-block">
            <span class="rv-label">发布</span>
            <span class="rv-value">{{ view.card.publisher || '—' }}</span>
            <span class="rv-time">{{ view.card.publishedAt || '—' }}</span>
            <p class="rv-opinion">{{ view.card.publishOpinion || '（无发布意见）' }}</p>
          </div>
        </div>

        <div class="rv-col">
          <div class="rv-score-line">
            <span>
              加权总分
              <strong>{{ view.scored ? view.total.toFixed(1) : '—' }}</strong>
            </span>
            <span>
              等级
              <strong>{{ view.scored ? gradeLabel[view.grade] : '—' }}</strong>
            </span>
            <span>
              环比
              <strong>{{ view.trend.delta > 0 ? '+' : '' }}{{ view.trend.delta }}</strong>
            </span>
          </div>
          <div class="rv-suggest" :class="`sug-${view.suggestion.type}`">
            <!-- 20261226-chenweihua：静态口径由建议块底部文字收成「分层调整建议」后问号悬停提示，不再占版面 -->
            <span class="rv-suggest-head">
              <strong>分层调整建议：</strong>
              <PvHelpTip>建议不自动生效，分层调整仍在分层治理页走二次确认。</PvHelpTip>
            </span>
            {{ view.suggestion.text }}
          </div>
          <div class="rv-block rv-logs">
            <span class="rv-label">流转留痕</span>
            <NTimeline v-if="view.card.logs.length">
              <NTimelineItem
                v-for="(log, i) in view.card.logs"
                :key="i"
                :title="`${log.action} · ${log.actor}`"
                :time="log.at"
              >
                {{ log.opinion || '（无意见）' }}
              </NTimelineItem>
            </NTimeline>
            <p v-else class="rv-opinion">暂无留痕</p>
          </div>
        </div>
      </div>

      <NModal
        :show="scoreShow"
        preset="card"
        class="rv-modal"
        title="提交评分"
        @update:show="(v: boolean) => (scoreShow = v)"
      >
        <NForm label-placement="left" label-width="72" size="small">
          <div class="rv-form-grid">
            <NFormItem v-for="d in SCORECARD_DIMENSIONS" :key="`s${d}`" :label="dimensionLabel[d]">
              <NInputNumber
                :value="scoreForm.scores[d]"
                :min="0"
                :max="100"
                :step="1"
                @update:value="(v: number | null) => (scoreForm.scores[d] = v ?? 0)"
              />
            </NFormItem>
          </div>
          <div class="rv-form-grid">
            <NFormItem v-for="d in SCORECARD_DIMENSIONS" :key="`w${d}`" :label="`${dimensionLabel[d]}权重`">
              <NInputNumber
                :value="scoreForm.weights[d]"
                :min="0"
                :max="100"
                :step="1"
                @update:value="(v: number | null) => (scoreForm.weights[d] = v ?? 0)"
              />
            </NFormItem>
          </div>
          <NFormItem label="评分意见">
            <NInput
              :value="scoreForm.opinion"
              type="textarea"
              :rows="2"
              placeholder="评分依据与扣分说明"
              @update:value="(v: string | null) => (scoreForm.opinion = v ?? '')"
            />
          </NFormItem>
        </NForm>
        <template #footer>
          <NSpace justify="end">
            <NButton @click="scoreShow = false">取消</NButton>
            <NButton type="primary" @click="confirmScore">提交评分</NButton>
          </NSpace>
        </template>
      </NModal>

      <NModal
        :show="reviewShow"
        preset="card"
        class="rv-modal"
        title="提交复核"
        @update:show="(v: boolean) => (reviewShow = v)"
      >
        <NForm label-placement="left" label-width="72" size="small">
          <NFormItem label="复核人">
            <NInput
              :value="reviewForm.reviewer"
              placeholder="请填写复核人（不得与评分人相同）"
              @update:value="(v: string | null) => (reviewForm.reviewer = v ?? '')"
            />
          </NFormItem>
          <NFormItem label="复核意见">
            <NInput
              :value="reviewForm.opinion"
              type="textarea"
              :rows="2"
              placeholder="复核结论与整改要求"
              @update:value="(v: string | null) => (reviewForm.opinion = v ?? '')"
            />
          </NFormItem>
          <NFormItem label="复核结论">
            <NRadioGroup :value="reviewForm.approved" @update:value="(v: boolean) => (reviewForm.approved = v)">
              <NRadio :value="true">复核通过</NRadio>
              <NRadio :value="false">复核打回</NRadio>
            </NRadioGroup>
          </NFormItem>
        </NForm>
        <template #footer>
          <NSpace justify="end">
            <NButton @click="reviewShow = false">取消</NButton>
            <NButton type="primary" @click="confirmReview">提交复核</NButton>
          </NSpace>
        </template>
      </NModal>

      <NModal
        :show="publishShow"
        preset="card"
        class="rv-modal"
        title="发布记分卡"
        @update:show="(v: boolean) => (publishShow = v)"
      >
        <NForm label-placement="left" label-width="72" size="small">
          <NFormItem label="发布人">
            <NInput
              :value="publishForm.publisher"
              placeholder="请填写发布人"
              @update:value="(v: string | null) => (publishForm.publisher = v ?? '')"
            />
          </NFormItem>
          <NFormItem label="发布意见">
            <NInput
              :value="publishForm.opinion"
              type="textarea"
              :rows="2"
              placeholder="发布结论，如绩效等级与后续安排"
              @update:value="(v: string | null) => (publishForm.opinion = v ?? '')"
            />
          </NFormItem>
        </NForm>
        <template #footer>
          <NSpace justify="end">
            <NButton @click="publishShow = false">取消</NButton>
            <NButton type="primary" @click="confirmPublish">确认发布</NButton>
          </NSpace>
        </template>
      </NModal>
    </template>
  </div>
</template>

<style scoped>
.rv-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rv-head {
  display: flex;
  gap: 12px;
  align-items: center;
}
.rv-title {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  font-size: 14px;
  color: var(--pv-text);
}
.rv-period {
  font-size: 12px;
  color: var(--pv-muted);
}
.rv-status,
.rv-flag {
  padding: 1px 7px;
  font-size: 12px;
  border: 1px solid var(--pv-border);
  border-radius: 4px;
  color: var(--pv-text-2);
}
.rv-flag {
  color: var(--pv-warning);
  border-color: color-mix(in srgb, var(--pv-warning) 40%, transparent);
}
.rv-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}
.rv-steps {
  margin-bottom: 2px;
}
.rv-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 12px;
}
.rv-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.rv-block {
  padding: 10px 12px;
  background: var(--pv-fill);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.rv-label {
  display: inline-block;
  min-width: 40px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.rv-value {
  font-size: 13px;
  color: var(--pv-text);
}
.rv-time {
  margin-left: 8px;
  font-size: 12px;
  color: var(--pv-faint);
  font-variant-numeric: tabular-nums;
}
.rv-opinion {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.rv-score-line {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  font-size: 13px;
  color: var(--pv-text-2);
}
.rv-score-line strong {
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.rv-suggest {
  padding: 10px 12px;
  font-size: 12px;
  line-height: 1.6;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.rv-suggest.sug-relax {
  color: var(--pv-success);
  border-color: color-mix(in srgb, var(--pv-success) 30%, transparent);
}
.rv-suggest.sug-tighten {
  color: var(--pv-error);
  border-color: color-mix(in srgb, var(--pv-error) 30%, transparent);
}
.rv-suggest.sug-keep {
  color: var(--pv-text-2);
}
/* 20261226-chenweihua：建议标题与问号提示同一行，替代原整块说明文字 */
.rv-suggest-head {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.rv-logs {
  flex: 1;
}
.rv-form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 0 12px;
}
.rv-modal {
  width: 720px;
}
</style>

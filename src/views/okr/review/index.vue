<script setup lang="ts">
/**
 * OKR 复盘沉淀（O9）
 *
 * 20261010-chenweihua:
 * - 四象限（Keep / Improve / Learn / 下季怎么改）是复盘的固定骨架，
 *   四块等高卡靠 grid 实现，不引任何图表/布局库；
 * - 「复制上季」（团队决策 #5）在本页生成本地预填草稿卡，不调接口；
 * - 经验库（Tab2）从所有周期的 learnContent 派生 —— 跨周期可检索的学习库
 *   本质就是复盘「学到了什么」的聚合，单独建表会与复盘内容双写失配。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { fetchKeyResults, fetchObjectives, fetchReviews } from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { calcAchievement, calcProgress } from '@/views/okr/utils/score';
import { ellipsis, formatDate } from '@/views/okr/utils/format';
import { OKR_SEMANTIC } from '@/views/okr/tokens';
import type { OkrKeyResult, OkrObjective, OkrReview } from '@/types/api/okr';

const router = useRouter();
const store = useOkrStore();

const { data: reviews } = useOkrPage(fetchReviews);
const { data: objectives } = useOkrPage(fetchObjectives);
const { data: krs } = useOkrPage(fetchKeyResults);

const tab = ref<'current' | 'library'>('current');

/** 团队名（objectives 里带 teamId，mock 有 teamName 辅助但页面统一走 teamId→名称映射） */
const teamNameMap: Record<string, string> = { t1: '产品团队', t2: '技术团队', t3: '设计团队' };

/** 当前周期复盘 */
const currentReviews = computed(() => (reviews.value ?? []).filter(r => r.cycleId === store.cycleId));

/** 上一周期复盘（复制上季的来源） */
const previousReviews = computed(() => (reviews.value ?? []).filter(r => r.cycleId !== store.cycleId));

/** 🔴 团队决策 #5：点击「复制上季」在本地生成一份预填草稿卡，不落库 */
const draft = ref<OkrReview | null>(null);

function copyPrevious(review: OkrReview): void {
  draft.value = {
    id: `local-review-${review.id}`,
    cycleId: store.cycleId,
    objectiveId: review.objectiveId,
    keepContent: review.keepContent,
    improveContent: review.improveContent,
    learnContent: review.learnContent,
    authorName: '当前用户',
    createTime: new Date().toISOString(),
    updateTime: new Date().toISOString()
  };
}

function discardDraft(): void {
  draft.value = null;
}

/** 目标 ID → 目标标题 */
function objectiveTitle(objectiveId: string): string {
  return (objectives.value ?? []).find(o => o.id === objectiveId)?.title ?? objectiveId;
}

function percent(kr: OkrKeyResult): number {
  return (
    calcProgress({
      start: kr.startValue,
      target: kr.targetValue,
      current: kr.currentValue,
      direction: kr.direction
    }) * 100
  );
}

/* ---------- 周期复览 ---------- */

const cycleKrs = computed(() => (krs.value ?? []).filter(kr => kr.cycleId === store.cycleId));
const avgRate = computed(() => {
  if (!cycleKrs.value.length) return 0;
  return cycleKrs.value.reduce((sum, kr) => sum + percent(kr), 0) / cycleKrs.value.length;
});
const exceededCount = computed(
  () => cycleKrs.value.filter(kr => calcAchievement(percent(kr) / 100) === 'EXCEEDED').length
);
const closedCount = computed(
  () => (objectives.value ?? []).filter(o => o.cycleId === store.cycleId && o.status === 'DONE').length
);
/** 最大亮点：得分最高的 KR */
const highlight = computed(() =>
  cycleKrs.value.length ? cycleKrs.value.slice().sort((a, b) => percent(b) - percent(a))[0] : null
);
/** 最大遗憾：达成度最低且未完成的 KR */
const regret = computed(() => {
  const unfinished = cycleKrs.value.filter(kr => kr.status !== 'DONE');
  return unfinished.length ? unfinished.slice().sort((a, b) => percent(a) - percent(b))[0] : null;
});

/* ---------- 经验库 ---------- */

const libraryKeyword = ref('');
const libraryTag = ref<string>('全部');

/** 经验标签池（与 PRD §7 一致；来源是 learnContent 的关键词归类） */
const LIBRARY_TAGS = ['目标设定', '外部依赖', '数据治理', '流程规范', '技术债', '协作沟通', '度量体系'];

/** 关键词 → 标签的粗映射：命中即打标，避免为演示数据另建标签表 */
const TAG_RULES: Record<string, string[]> = {
  目标设定: ['目标值', '挑战值', '承诺值', '设定'],
  外部依赖: ['依赖', '上游', '资源', '外部团队', '协调'],
  数据治理: ['埋点', '口径', '数据', '归因'],
  流程规范: ['机制', '流程', '规范', '评审'],
  技术债: ['流水线', '分层', '自动化', '技术债'],
  协作沟通: ['协同', '沟通', '返工', '跨团队'],
  度量体系: ['度量', '指标', '监控', '告警']
};

interface LibraryItem {
  id: string;
  summary: string;
  source: string;
  tags: string[];
  citedCount: number;
}

/** 把所有周期的 learnContent 拆成经验条目 */
const library = computed<LibraryItem[]>(() => {
  const cycleNames: Record<string, string> = { c1: '2026 Q3', c2: '2026 Q2', c3: '2026 Q4' };
  return (reviews.value ?? []).flatMap(review => {
    const content = review.learnContent ?? '';
    const items = content
      .split(/[；;]/)
      .map(part => part.replace(/^[①-⑨\d]+[.、]?\s*/, '').trim())
      .filter(part => part.length > 6);
    return items.map((text, index) => {
      const tags = LIBRARY_TAGS.filter(tag => (TAG_RULES[tag] ?? []).some(word => text.includes(word)));
      return {
        id: `${review.id}-learn-${index}`,
        summary: ellipsis(text, 80),
        source: `${cycleNames[review.cycleId] ?? review.cycleId} · ${objectiveTitle(review.objectiveId)}`,
        tags,
        // 被引用次数无真实数据，按条目序号给一个稳定的演示值
        citedCount: index + 1
      };
    });
  });
});

const filteredLibrary = computed(() => {
  const keyword = libraryKeyword.value.trim();
  return library.value.filter(item => {
    if (libraryTag.value !== '全部' && !item.tags.includes(libraryTag.value)) return false;
    if (!keyword) return true;
    return item.summary.includes(keyword) || item.source.includes(keyword);
  });
});

/** 团队名（复盘挂目标，目标挂团队） */
function teamOfObjective(objectiveId: string): string {
  const objective = (objectives.value ?? []).find((o: OkrObjective) => o.id === objectiveId);
  return objective ? (teamNameMap[objective.teamId] ?? objective.teamId) : '--';
}
</script>

<template>
  <div class="okr-page">
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">复盘沉淀</h1>
        <p class="okr-page__desc">季度复盘与跨周期经验共享 · 当前周期共 {{ currentReviews.length }} 篇复盘</p>
      </div>
      <NSpace>
        <NButton size="small" type="primary" @click="router.push('/okr/objective')">去执行</NButton>
        <NButton size="small">+ 新建复盘</NButton>
      </NSpace>
    </header>

    <NTabs v-model:value="tab" type="line" size="small">
      <NTabPane name="current" tab="本季复盘">
        <SectionCard title="周期复览" subtitle="目标总数 / 平均完成率 / 超额目标 / 关闭目标 / 最大亮点与遗憾">
          <div class="okr-page__overview">
            <StatCard
              label="目标总数"
              :value="String((objectives ?? []).filter(o => o.cycleId === store.cycleId).length)"
            />
            <StatCard label="平均完成率" :value="`${avgRate.toFixed(1)}%`" />
            <StatCard label="超额目标" :value="String(exceededCount)" :accent="OKR_SEMANTIC.success" />
            <StatCard label="关闭目标" :value="String(closedCount)" />
            <div class="okr-page__hl">
              <p class="okr-page__hl-tag okr-page__hl-tag--best">最大亮点</p>
              <OkrTitleLink
                v-if="highlight"
                :id="highlight.id"
                :label="ellipsis(highlight.title, 40)"
                type="kr"
                link-class="okr-page__hl-text"
              />
              <p v-else class="okr-page__hl-text">暂无数据</p>
              <p v-if="highlight" class="okr-page__hl-meta">达成 {{ percent(highlight).toFixed(1) }}%</p>
            </div>
            <div class="okr-page__hl">
              <p class="okr-page__hl-tag okr-page__hl-tag--worst">最大遗憾</p>
              <OkrTitleLink
                v-if="regret"
                :id="regret.id"
                :label="ellipsis(regret.title, 40)"
                type="kr"
                link-class="okr-page__hl-text"
              />
              <p v-else class="okr-page__hl-text">暂无数据</p>
              <p v-if="regret" class="okr-page__hl-meta">仅达成 {{ percent(regret).toFixed(1) }}%</p>
            </div>
          </div>
        </SectionCard>

        <SectionCard v-if="draft" title="草稿（复制上季生成）" subtitle="演示态：内容已按上季复盘预填，未落库">
          <template #extra>
            <NButton size="tiny" @click="discardDraft">放弃草稿</NButton>
          </template>
          <div class="okr-page__quad">
            <div class="okr-page__quad-item okr-page__quad-item--keep">
              <p class="okr-page__quad-title">做成了什么</p>
              <p class="okr-page__quad-text">{{ draft.keepContent || '（空）' }}</p>
            </div>
            <div class="okr-page__quad-item okr-page__quad-item--improve">
              <p class="okr-page__quad-title">没做成什么</p>
              <p class="okr-page__quad-text">{{ draft.improveContent || '（空）' }}</p>
            </div>
            <div class="okr-page__quad-item okr-page__quad-item--learn">
              <p class="okr-page__quad-title">学到了什么</p>
              <p class="okr-page__quad-text">{{ draft.learnContent || '（空）' }}</p>
            </div>
            <div class="okr-page__quad-item okr-page__quad-item--next">
              <p class="okr-page__quad-title">下季怎么改</p>
              <NInput type="textarea" :rows="3" placeholder="根据上季经验，本季要改的具体动作" />
            </div>
          </div>
        </SectionCard>

        <SectionCard
          v-for="review in currentReviews"
          :key="review.id"
          :title="objectiveTitle(review.objectiveId)"
          :subtitle="`${teamOfObjective(review.objectiveId)} · ${review.authorName} · 更新于 ${formatDate(review.updateTime)}`"
        >
          <template #extra>
            <NSpace align="center">
              <!-- 卡片 title 是纯字符串，此处补一个可点入口指向该目标详情 -->
              <OkrTitleLink
                :id="review.objectiveId"
                :label="`${objectiveTitle(review.objectiveId)} · 详情`"
                link-class="okr-page__card-title-link"
              />
              <StatusBadge status="DONE" size="tiny" />
            </NSpace>
          </template>
          <div class="okr-page__quad">
            <div class="okr-page__quad-item okr-page__quad-item--keep">
              <p class="okr-page__quad-title">做成了什么</p>
              <p class="okr-page__quad-text">{{ review.keepContent || '（未填写）' }}</p>
            </div>
            <div class="okr-page__quad-item okr-page__quad-item--improve">
              <p class="okr-page__quad-title">没做成什么</p>
              <p class="okr-page__quad-text">{{ review.improveContent || '（未填写）' }}</p>
            </div>
            <div class="okr-page__quad-item okr-page__quad-item--learn">
              <p class="okr-page__quad-title">学到了什么</p>
              <p class="okr-page__quad-text">{{ review.learnContent || '（未填写）' }}</p>
            </div>
            <div class="okr-page__quad-item okr-page__quad-item--next">
              <p class="okr-page__quad-title">下季怎么改</p>
              <p class="okr-page__quad-text">（待填写）</p>
            </div>
          </div>
          <template #footer>
            <NSpace align="center" :size="8">
              <OkrTitleLink
                :id="review.objectiveId"
                :label="objectiveTitle(review.objectiveId)"
                link-class="okr-page__tag-link"
              />
              <NButton
                v-for="prev in previousReviews"
                :key="prev.id"
                size="tiny"
                text
                type="primary"
                @click="copyPrevious(prev)"
              >
                复制上季复盘
              </NButton>
              <span class="okr-page__hint">复制后在本地生成预填草稿，不写库</span>
            </NSpace>
          </template>
        </SectionCard>
      </NTabPane>

      <NTabPane name="library" tab="经验库">
        <SectionCard title="跨周期经验库" subtitle="来源于各周期复盘的「学到了什么」，支持关键词与标签检索">
          <template #extra>
            <NSpace :size="8">
              <NInput
                v-model:value="libraryKeyword"
                size="small"
                placeholder="搜索经验"
                clearable
                class="okr-page__lib-search"
              />
              <NSelect
                v-model:value="libraryTag"
                size="small"
                class="okr-page__lib-tag"
                :options="['全部', ...LIBRARY_TAGS].map(t => ({ label: t, value: t }))"
              />
            </NSpace>
          </template>
          <ul v-if="filteredLibrary.length" class="okr-page__lib">
            <li v-for="item in filteredLibrary" :key="item.id" class="okr-page__lib-item">
              <p class="okr-page__lib-summary">{{ item.summary }}</p>
              <p class="okr-page__lib-source">{{ item.source }} · 被引用 {{ item.citedCount }} 次</p>
              <NSpace :size="4">
                <NTag v-for="tag in item.tags" :key="tag" size="tiny" :bordered="false">{{ tag }}</NTag>
              </NSpace>
            </li>
          </ul>
          <NEmpty v-else description="没有匹配的经验条目" size="small" />
        </SectionCard>
      </NTabPane>
    </NTabs>
  </div>
</template>

<style scoped>
.okr-page {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  padding: var(--okr-space-page);
  font-family: var(--okr-font-family);
  background: var(--okr-bg);
  min-height: 100%;
}

.okr-page__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--okr-space-gap);
}

.okr-page__title {
  margin: 0;
  font-size: var(--okr-font-page-title-size);
  line-height: var(--okr-font-page-title-line);
  font-weight: var(--okr-font-page-title-weight);
  color: var(--okr-text);
}

.okr-page__desc {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--okr-text-tertiary);
}

.okr-page__overview {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--okr-space-gap);
}

.okr-page__hl {
  padding: var(--okr-space-gap);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-card);
  background: var(--okr-surface);
}

.okr-page__hl-tag {
  margin: 0;
  font-size: 12px;
  font-weight: 500;
}

.okr-page__hl-tag--best {
  color: var(--okr-success);
}

.okr-page__hl-tag--worst {
  color: var(--okr-warning);
}

.okr-page__hl-text {
  margin: 4px 0;
  font-size: 14px;
  color: var(--okr-text);
}

.okr-page__hl-meta {
  margin: 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-page__quad {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--okr-space-field);
}

.okr-page__quad-item {
  padding: 12px var(--okr-space-gap);
  border-radius: var(--okr-radius-control);
  min-height: 88px;
}

.okr-page__quad-item--keep {
  background: var(--okr-success-subtle);
}

.okr-page__quad-item--improve {
  background: var(--okr-danger-subtle);
}

.okr-page__quad-item--learn {
  background: var(--okr-primary-subtle);
}

.okr-page__quad-item--next {
  background: var(--okr-warning-subtle);
}

.okr-page__quad-title {
  margin: 0 0 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--okr-text);
}

.okr-page__quad-text {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--okr-text-secondary);
  white-space: pre-line;
}

.okr-page__hint {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-page__lib-search {
  width: 200px;
}

.okr-page__lib-tag {
  width: 140px;
}

.okr-page__lib {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  margin: 0;
  padding: 0;
  list-style: none;
}

.okr-page__lib-item {
  padding: 12px var(--okr-space-gap);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-control);
}

.okr-page__lib-summary {
  margin: 0 0 4px;
  font-size: 13px;
  line-height: 20px;
  color: var(--okr-text);
}

.okr-page__lib-source {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

/* OKR 标题跳转链接的排版微调（20261010-chenweihua） */
.okr-page__card-title-link {
  font-size: 12px;
  white-space: nowrap;
}
.okr-page__tag-link {
  font-size: 12px;
  padding: 0 6px;
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-control);
}
</style>

<script setup lang="ts">
/**
 * OKR · 跨周期学习库面板（复盘页 Tab2）
 *
 * 20261106-chenweihua：从 review/index.vue 抽出来，两个理由——
 * 1. 复盘页接线真实接口后到了 548 行，超规范里「新增 .vue ≤500 行」的硬门禁；
 *    学习库是独立数据源 + 独立筛选态，抽出去最自然，页面只留挂载点。
 * 2. 数据源换成后端真实检索：`GET /okr/review/library/search`。
 *    旧版是前端拿所有周期的 learnContent 拆句 + 一张写死的关键词→标签映射表
 *    （`LIBRARY_TAGS`/`TAG_RULES`）自己打标 —— 后端既没有标签表也没有那套分词，
 *    所谓「按标签筛选」筛的是前端现编的分类，点任何一个标签出来的都是猜的结果。
 *
 * 维度白名单与后端 `ReviewApplicationService.SEARCHABLE_DIMENSIONS` 逐字一致；
 * 非法维度后端不报错而是退化为全维度检索，所以这里根本不暴露非法值。
 */
import { computed, ref, watch } from 'vue';
import { searchReviewLibrary } from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import { PLACEHOLDER, ellipsis } from '@/views/okr/utils/format';
import type { OkrCycle, OkrObjective, OkrReview } from '@/types/api/okr';

const props = defineProps<{
  /** 全量周期：学习库跨周期召回，来源行要用真实周期名而不是 id */
  cycles: OkrCycle[];
  /** 目标字典：标题可点进详情，且来源行要显示目标名 */
  objectives: OkrObjective[];
  /** 当前 Tab 是否可见：不可见时不发请求，也不随写操作重取 */
  active: boolean;
}>();

const store = useOkrStore();

const DIMENSIONS = [
  { label: '全部维度', value: '' },
  { label: '标题', value: 'title' },
  { label: '做得好', value: 'goodPoints' },
  { label: '不足', value: 'badPoints' },
  { label: '学到的', value: 'learnings' },
  { label: '下季度改进', value: 'nextActions' }
];

/** 上限 50：后端把 limit 夹到 200，学习库是「翻着找参考」的地方，一次拉满也读不完 */
const LIBRARY_LIMIT = 50;

type ReviewDimensionKey = 'goodPoints' | 'badPoints' | 'learnings' | 'nextActions';

const DIMENSION_ROWS: { key: ReviewDimensionKey; label: string }[] = [
  { key: 'goodPoints', label: '做得好' },
  { key: 'badPoints', label: '不足' },
  { key: 'learnings', label: '学到的' },
  { key: 'nextActions', label: '下季度改进' }
];

const items = ref<OkrReview[]>([]);
const loading = ref(false);
const failed = ref('');
const keyword = ref('');
const dimension = ref('');

const cycleNameById = computed(() => {
  const map = new Map<string, string>();
  props.cycles.forEach(c => map.set(c.id, c.cycleName));
  return map;
});
const objectiveById = computed(() => {
  const map = new Map<string, string>();
  props.objectives.forEach(o => map.set(o.id, o.title));
  return map;
});

async function load(): Promise<void> {
  loading.value = true;
  failed.value = '';
  try {
    const res = await searchReviewLibrary(
      keyword.value.trim() || undefined,
      dimension.value || undefined,
      LIBRARY_LIMIT
    );
    items.value = res.data ?? [];
  } catch (err) {
    items.value = [];
    failed.value = err instanceof Error ? err.message : '学习库加载失败';
  } finally {
    loading.value = false;
  }
}

function setDimension(value: string | number): void {
  dimension.value = String(value);
}

function dimensionText(review: OkrReview, key: ReviewDimensionKey): string {
  return review[key]?.trim() ?? '';
}

function sourceOf(review: OkrReview): string {
  const objective = review.objectiveId ? (objectiveById.value.get(review.objectiveId) ?? '') : '';
  const cycle = cycleNameById.value.get(review.cycleId) ?? review.cycleId;
  // 🔴 负责人缺失就显示统一的空值记号，不编「未填负责人」这种界面自造的说法
  return [cycle, objective, review.ownerName || PLACEHOLDER].filter(Boolean).join(' · ');
}

/**
 * 切到本 Tab 时才第一次取数（NTabs 默认 if-show，面板随 Tab 激活才挂载）；
 * 此后写操作（提交/分享/删除）bump store.version，面板重新挂载或版本号变化时重取。
 */
watch(
  () => [props.active, store.version] as const,
  async () => {
    if (props.active) await load();
  },
  { immediate: true }
);
</script>

<template>
  <SectionCard
    title="跨周期学习库"
    subtitle="召回的是各周期「已提交且已分享」的复盘；选「全部维度」时概览文本也参与命中"
    :loading="loading"
  >
    <template #extra>
      <NSpace :size="8">
        <NInput
          :value="keyword"
          size="small"
          placeholder="关键词，如「跨部门」「排期」"
          clearable
          class="okr-library__search"
          @update:value="keyword = $event"
          @keyup.enter="load"
        />
        <NSelect
          :value="dimension"
          size="small"
          class="okr-library__dim"
          :options="DIMENSIONS"
          @update:value="setDimension"
        />
        <NButton size="small" type="primary" :loading="loading" @click="load">检索</NButton>
      </NSpace>
    </template>

    <NAlert v-if="failed" type="error" title="学习库加载失败">{{ failed }}</NAlert>
    <ul v-else-if="items.length" class="okr-library__list">
      <li v-for="item in items" :key="item.id" class="okr-library__item">
        <p class="okr-library__title">
          <OkrTitleLink
            v-if="item.objectiveId"
            :id="item.objectiveId"
            :label="item.title"
            link-class="okr-library__link"
          />
          <span v-else>{{ item.title }}</span>
        </p>
        <p class="okr-library__source">{{ sourceOf(item) }}</p>
        <p v-if="item.summary" class="okr-library__summary">{{ item.summary }}</p>
        <div class="okr-library__dims">
          <p v-for="row in DIMENSION_ROWS" :key="row.key" class="okr-library__dim-row">
            <span class="okr-library__dim-label">{{ row.label }}</span>
            <span class="okr-library__dim-text">{{ ellipsis(dimensionText(item, row.key), 120) || PLACEHOLDER }}</span>
          </p>
        </div>
      </li>
    </ul>
    <EmptyState v-else description="学习库暂无命中：复盘要先提交，再在卡片上点「分享到学习库」" size="small" />
  </SectionCard>
</template>

<style scoped>
.okr-library__search {
  width: 200px;
}

.okr-library__dim {
  width: 130px;
}

.okr-library__list {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  margin: 0;
  padding: 0;
  list-style: none;
}

.okr-library__item {
  padding: 12px var(--okr-space-gap);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-control);
}

.okr-library__title {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 600;
  color: var(--okr-text);
}

.okr-library__link {
  font-size: 14px;
  font-weight: 600;
}

.okr-library__source {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-library__summary {
  margin: 0 0 6px;
  font-size: 13px;
  line-height: 20px;
  color: var(--okr-text-secondary);
}

.okr-library__dims {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.okr-library__dim-row {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--okr-text-secondary);
}

.okr-library__dim-label {
  margin-right: 6px;
  color: var(--okr-text-tertiary);
}

.okr-library__dim-text {
  white-space: pre-line;
}
</style>

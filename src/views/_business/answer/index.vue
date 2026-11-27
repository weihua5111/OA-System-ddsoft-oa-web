<script setup lang="ts">
// 20261126-chenweihua：问答广场——最新/热门/悬赏/未回答四页签 + 分类/标签/关键词筛选 + 卡片列表 + 积分侧栏
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { SearchOutline } from '@vicons/ionicons5';
import type { CategoryVO, PointsAccountVO, QuestionVO, TagVO } from '@/types/api/answer';
import {
  fetchCategoryList,
  fetchHotTags,
  fetchLikeQuestion,
  fetchPointsAccount,
  fetchQuestionList,
  fetchUnlikeQuestion
} from './demo/source';
import QuestionCard from './components/QuestionCard.vue';
import PointsSidePanel from './components/PointsSidePanel.vue';
import AnswerDemoBar from './demo/AnswerDemoBar.vue';
import { demoMode } from './demo/mode';

defineOptions({ name: 'AnswerSquare' });

const router = useRouter();

/* ==================== 列表状态 ==================== */

const list = ref<QuestionVO[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const tab = ref('latest');
const categoryId = ref<string | null>(null);
const tagId = ref<string | null>(null);
/** 已生效的搜索词（回车才生效）；searchInput 是输入框实时值 */
const keyword = ref('');
const searchInput = ref('');
const loading = ref(false);

/* ==================== 元数据与积分 ==================== */

const categories = ref<CategoryVO[]>([]);
const hotTags = ref<TagVO[]>([]);
const pointsAccount = ref<PointsAccountVO | null>(null);
const pointsLoading = ref(false);

const categoryOptions = computed(() => categories.value.map(c => ({ label: c.name, value: c.id })));
const tagOptions = computed(() => hotTags.value.map(t => ({ label: t.name, value: t.id })));

/** 竞态守卫：快速切换页签/筛选时，只认最后一次请求的结果 */
let loadSeq = 0;

async function loadList() {
  loadSeq += 1;
  const seq = loadSeq;
  loading.value = true;
  const { data, error } = await fetchQuestionList({
    tab: tab.value,
    categoryId: categoryId.value ?? undefined,
    tagId: tagId.value ?? undefined,
    keyword: keyword.value || undefined,
    pageNum: pageNum.value,
    pageSize: pageSize.value
  });
  if (seq !== loadSeq) return;
  loading.value = false;
  if (error) {
    // 错误提示由统一 request 全局弹出，这里只清空展示空态，不吞错也不造假数据
    list.value = [];
    total.value = 0;
    return;
  }
  list.value = data.rows;
  total.value = data.total;
}

async function loadMeta() {
  const [cats, tags] = await Promise.all([fetchCategoryList(), fetchHotTags()]);
  // 失败清空而非保留上一模式数据：关闭演示后不静默展示演示元数据
  categories.value = cats.error ? [] : cats.data;
  hotTags.value = tags.error ? [] : tags.data;
}

async function loadPoints() {
  pointsLoading.value = true;
  const { data, error } = await fetchPointsAccount();
  pointsLoading.value = false;
  pointsAccount.value = error ? null : data;
}

onMounted(() => {
  loadList();
  loadMeta();
  loadPoints();
});

/** 页签/筛选变化 → 回到第一页重载 */
watch([tab, categoryId, tagId, keyword], () => {
  pageNum.value = 1;
  loadList();
});

/** 演示开关切换 → 当前页立即按新数据源重载 */
watch(demoMode, () => {
  pageNum.value = 1;
  loadList();
  loadMeta();
  loadPoints();
});

function onSearch() {
  keyword.value = searchInput.value.trim();
}

function onPageChange(page: number) {
  pageNum.value = page;
  loadList();
}

/* ==================== 点赞：乐观更新 + 失败回滚 ==================== */

/** 在途点赞去重（同一问题连点只发一次请求） */
const pendingLikes = new Set<string>();

async function onLike(id: string) {
  const question = list.value.find(item => item.id === id);
  if (!question || pendingLikes.has(id)) return;
  pendingLikes.add(id);

  const prevLiked = question.isLiked;
  const prevCount = question.likeCount;
  question.isLiked = !prevLiked;
  question.likeCount = prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1;

  const { error } = prevLiked ? await fetchUnlikeQuestion(id) : await fetchLikeQuestion(id);
  if (error) {
    question.isLiked = prevLiked;
    question.likeCount = prevCount;
  }
  pendingLikes.delete(id);
}

/* ==================== 跳转 ==================== */

function onOpen(id: string) {
  router.push({ name: 'answer_detail', params: { id } });
}
</script>

<template>
  <div class="answer-square">
    <AnswerDemoBar title="问答广场" />
    <div class="square-main">
      <NTabs v-model:value="tab" type="line" animated>
        <NTabPane name="latest" tab="最新" />
        <NTabPane name="hot" tab="热门" />
        <NTabPane name="bounty" tab="悬赏" />
        <NTabPane name="unanswered" tab="未回答" />
      </NTabs>

      <div class="filter-row">
        <NSelect
          v-model:value="categoryId"
          :options="categoryOptions"
          clearable
          placeholder="全部分类"
          class="filter-select"
        />
        <NSelect
          v-model:value="tagId"
          :options="tagOptions"
          clearable
          filterable
          placeholder="全部标签"
          class="filter-select"
        />
        <NInput
          v-model:value="searchInput"
          clearable
          placeholder="搜索问题，回车确认"
          class="filter-search"
          @keyup.enter="onSearch"
          @clear="onSearch"
        >
          <template #prefix>
            <NIcon :component="SearchOutline" />
          </template>
        </NInput>
      </div>

      <NSpin :show="loading">
        <div class="q-list">
          <NEmpty v-if="!loading && !list.length" class="q-empty" description="暂无问题，来提第一个问" />
          <QuestionCard
            v-for="question in list"
            :key="question.id"
            :question="question"
            @like="onLike"
            @open="onOpen"
          />
        </div>
      </NSpin>

      <div v-if="total > 0" class="pager">
        <NPagination :page="pageNum" :page-size="pageSize" :item-count="total" @update:page="onPageChange" />
      </div>
    </div>

    <aside class="square-side">
      <PointsSidePanel :account="pointsAccount" :loading="pointsLoading" />
    </aside>
  </div>
</template>

<style scoped>
.answer-square {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 16px;
  padding: 16px;
}
.answer-square :deep(.answer-demo-bar) {
  flex: 0 0 100%;
  margin-bottom: 0;
}
.square-main {
  flex: 1 1 auto;
  min-width: 0;
}
.square-side {
  flex: 0 0 280px;
  position: sticky;
  top: 16px;
}
.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 12px 0;
}
.filter-select {
  width: 180px;
}
.filter-search {
  flex: 1 1 220px;
  min-width: 200px;
}
.q-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 240px;
}
.q-empty {
  margin: 60px 0;
}
.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
@media (max-width: 900px) {
  .answer-square {
    flex-direction: column;
  }
  .square-side {
    position: static;
    flex: none;
    width: 100%;
  }
}
</style>

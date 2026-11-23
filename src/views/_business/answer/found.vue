<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NButton, NCard, NEmpty, NGi, NGrid, NIcon, NModal, NTag, useMessage } from 'naive-ui';
import {
  AddCircleOutline,
  ChatboxEllipsesOutline,
  ChatboxOutline,
  EyeOutline,
  FlameOutline,
  HeartOutline,
  HelpCircleOutline,
  StarOutline,
  TimeOutline,
  TrophyOutline
} from '@vicons/ionicons5';
import { type QuestionVO, fetchQuestionList } from '@/service/api/community/answer';
import PublishQuestion from '../market/market/answer/PublishQuestion.vue';

const router = useRouter();
const message = useMessage();

const showPublishModal = ref(false);
const activeCategory = ref('all');

const hotLoading = ref(false);
const newLoading = ref(false);
const rankLoading = ref(false);

const hotQuestions = ref<QuestionVO[]>([]);
const newQuestions = ref<QuestionVO[]>([]);
const leaderboard = ref<QuestionVO[]>([]);

const hotTags = ref([
  { name: 'Java' },
  { name: 'Vue' },
  { name: 'Spring' },
  { name: 'MySQL' },
  { name: '分布式' },
  { name: '微服务' },
  { name: '前端' },
  { name: '后端' },
  { name: 'Redis' },
  { name: 'Docker' }
]);

const categoryList = ref([
  { id: 'all', name: '全部' },
  { id: 'frontend', name: '前端开发' },
  { id: 'backend', name: '后端开发' },
  { id: 'database', name: '数据库' },
  { id: 'devops', name: '运维部署' },
  { id: 'architecture', name: '架构设计' }
]);

onMounted(async () => {
  await Promise.all([loadHotQuestions(), loadNewQuestions(), loadLeaderboard()]);
});

async function loadHotQuestions() {
  hotLoading.value = true;
  try {
    const res = await fetchQuestionList({
      pageNo: 1,
      pageSize: 10,
      category: activeCategory.value === 'all' ? undefined : activeCategory.value
    });
    hotQuestions.value = (res?.records || []).slice().sort((a, b) => (b.likeCount || 0) - (a.likeCount || 0));
  } catch {
    message.error('加载热门问题失败');
  } finally {
    hotLoading.value = false;
  }
}

async function loadNewQuestions() {
  newLoading.value = true;
  try {
    const res = await fetchQuestionList({
      pageNo: 1,
      pageSize: 10,
      category: activeCategory.value === 'all' ? undefined : activeCategory.value
    });
    newQuestions.value = (res?.records || [])
      .slice()
      .sort((a, b) => (b.createTime || '').localeCompare(a.createTime || ''));
  } catch {
    message.error('加载最新问题失败');
  } finally {
    newLoading.value = false;
  }
}

async function loadLeaderboard() {
  rankLoading.value = true;
  try {
    const res = await fetchQuestionList({ pageNo: 1, pageSize: 50 });
    leaderboard.value = (res?.records || [])
      .filter(q => (q.rewardPoints || 0) > 0)
      .sort((a, b) => (b.rewardPoints || 0) - (a.rewardPoints || 0))
      .slice(0, 10);
  } catch {
    leaderboard.value = [];
  } finally {
    rankLoading.value = false;
  }
}

function handleCategoryChange(categoryId: string) {
  activeCategory.value = categoryId;
  loadHotQuestions();
  loadNewQuestions();
}

function handleTagSearch(tag: string) {
  router.push({ path: '/answer', query: { tag } });
}

function goToDetail(id: number | string) {
  router.push(`/answer/question/detail/${id}`);
}

function goToPublish() {
  showPublishModal.value = true;
}

function goToMyAnswers() {
  router.push('/answer/my/answers');
}

function goToSquare() {
  router.push('/answer');
}

function getRankClass(index: number) {
  if (index === 0) return 'rank-gold';
  if (index === 1) return 'rank-silver';
  if (index === 2) return 'rank-bronze';
  return '';
}

function formatDate(date?: string) {
  if (!date) return '';
  return date.split('T')[0];
}

function handlePublishSuccess() {
  showPublishModal.value = false;
  loadHotQuestions();
  loadNewQuestions();
  loadLeaderboard();
}
</script>

<template>
  <div class="found-container">
    <NCard class="category-nav-card" :bordered="false">
      <div class="category-nav">
        <div
          v-for="item in categoryList"
          :key="item.id"
          class="category-item"
          :class="[{ active: activeCategory === item.id }]"
          role="button"
          tabindex="0"
          @click="handleCategoryChange(item.id)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <span>{{ item.name }}</span>
        </div>
      </div>
    </NCard>

    <NGrid :cols="4" :x-gap="24" :y-gap="24">
      <NGi :span="3">
        <!-- 热门问题 -->
        <NCard class="content-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#ff6b6b" aria-hidden="true"><FireOutline /></NIcon>
              <span class="card-title">热门问题</span>
            </div>
          </template>

          <div v-loading="hotLoading" class="question-list">
            <NEmpty v-if="!hotLoading && hotQuestions.length === 0" description="暂无热门问题" />

            <div v-else class="list-container">
              <div
                v-for="(item, index) in hotQuestions"
                :key="item.id"
                class="question-item"
                role="button"
                tabindex="0"
                @click="goToDetail(item.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="question-rank" :class="getRankClass(index)">
                  {{ index + 1 }}
                </div>
                <div class="question-info">
                  <div class="question-title">{{ item.title }}</div>
                  <div class="question-meta">
                    <span class="author">{{ item.userName }}</span>
                    <span class="separator">·</span>
                    <span class="answers">{{ item.answerCount || 0 }} 回答</span>
                    <span class="separator">·</span>
                    <span class="likes">{{ item.likeCount || 0 }} 点赞</span>
                  </div>
                </div>
                <NTag v-if="(item.rewardPoints || 0) > 0" type="warning" size="small">
                  {{ item.rewardPoints }} 积分
                </NTag>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 最新问题 -->
        <NCard class="content-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#1890ff" aria-hidden="true"><TimeOutline /></NIcon>
              <span class="card-title">最新问题</span>
            </div>
          </template>

          <div v-loading="newLoading" class="question-list">
            <NEmpty v-if="!newLoading && newQuestions.length === 0" description="暂无最新问题" />

            <div v-else class="list-container">
              <NCard
                v-for="item in newQuestions"
                :key="item.id"
                class="question-card"
                hoverable
                @click="goToDetail(item.id)"
              >
                <div class="question-header">
                  <NAvatar :src="item.userAvatar" size="small" />
                  <span class="username">{{ item.userName }}</span>
                  <span class="time">{{ formatDate(item.createTime) }}</span>
                  <NTag v-if="item.category" size="small" type="info">{{ item.category }}</NTag>
                </div>
                <h3 class="question-title">{{ item.title }}</h3>
                <div class="question-content">{{ item.content }}</div>
                <div class="question-footer">
                  <span class="stat">
                    <NIcon aria-hidden="true"><ChatboxEllipsesOutline /></NIcon>
                    {{ item.answerCount || 0 }}
                  </span>
                  <span class="stat">
                    <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                    {{ item.viewCount || 0 }}
                  </span>
                  <span class="stat">
                    <NIcon aria-hidden="true"><HeartOutline /></NIcon>
                    {{ item.likeCount || 0 }}
                  </span>
                  <NTag v-if="(item.rewardPoints || 0) > 0" type="warning" size="small">
                    悬赏 {{ item.rewardPoints }}
                  </NTag>
                </div>
              </NCard>
            </div>
          </div>
        </NCard>
      </NGi>

      <NGi :span="1">
        <!-- 悬赏排行榜 -->
        <NCard class="sidebar-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#faad14" aria-hidden="true"><TrophyOutline /></NIcon>
              <span class="card-title">悬赏排行榜</span>
            </div>
          </template>

          <div v-loading="rankLoading" class="leaderboard-list">
            <NEmpty v-if="!rankLoading && leaderboard.length === 0" description="暂无数据" size="small" />

            <div v-else class="list-container">
              <div
                v-for="(item, index) in leaderboard"
                :key="item.id"
                class="leaderboard-item"
                role="button"
                tabindex="0"
                @click="goToDetail(item.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="rank" :class="getRankClass(index)">{{ index + 1 }}</div>
                <div class="user-info">
                  <NAvatar :src="item.userAvatar" size="small" />
                  <span class="username">{{ item.userName }}</span>
                </div>
                <div class="reward">
                  <NIcon color="#faad14" aria-hidden="true"><StarOutline /></NIcon>
                  {{ item.rewardPoints || 0 }}
                </div>
              </div>
            </div>
          </div>
        </NCard>

        <NCard class="sidebar-card" :bordered="false" title="热门标签" style="margin-top: 16px">
          <div class="tag-list">
            <NTag
              v-for="tag in hotTags"
              :key="tag.name"
              :bordered="false"
              class="hot-tag"
              @click="handleTagSearch(tag.name)"
            >
              {{ tag.name }}
            </NTag>
          </div>
        </NCard>

        <NCard class="sidebar-card" :bordered="false" title="快捷入口" style="margin-top: 16px">
          <div class="quick-actions">
            <NButton quaternary block @click="goToPublish">
              <template #icon>
                <NIcon aria-hidden="true"><AddCircleOutline /></NIcon>
              </template>
              发布问题
            </NButton>
            <NButton quaternary block @click="goToMyAnswers">
              <template #icon>
                <NIcon aria-hidden="true"><ChatboxOutline /></NIcon>
              </template>
              我的回答
            </NButton>
            <NButton quaternary block @click="goToSquare">
              <template #icon>
                <NIcon aria-hidden="true"><HelpCircleOutline /></NIcon>
              </template>
              问答广场
            </NButton>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 发布问题弹窗 -->
    <NModal
      v-model:show="showPublishModal"
      preset="card"
      title="发布问题"
      style="width: 900px; max-width: 95vw"
      :mask-closable="false"
    >
      <PublishQuestion @success="handlePublishSuccess" />
    </NModal>
  </div>
</template>

<style scoped>
.found-container {
  padding: 20px;
  max-width: 1400px;
  margin: 0 auto;
  min-height: calc(100vh - 120px);
}

.category-nav-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.category-nav {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 8px;
}

.category-item {
  display: flex;
  align-items: center;
  padding: 8px 16px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  color: var(--text-2);
  white-space: nowrap;
}

.category-item:hover {
  background: var(--fill-3);
}

.category-item.active {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}

.category-item span {
  font-size: 13px;
}

.content-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
}

.question-list {
  min-height: 200px;
}

.list-container {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.question-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.3s;
}

.question-item:hover {
  background: var(--hover-bg-color);
}

.question-rank {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-size: 12px;
  font-weight: 600;
  background: var(--fill-3);
  color: var(--text-2);
}

.rank-gold {
  background: linear-gradient(135deg, #ffd700, #ffb347);
  color: #fff;
}
.rank-silver {
  background: linear-gradient(135deg, #c0c0c0, #a8a8a8);
  color: #fff;
}
.rank-bronze {
  background: linear-gradient(135deg, #cd7f32, #b87333);
  color: #fff;
}

.question-info {
  flex: 1;
  min-width: 0;
}

.question-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  margin: 0 0 4px 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.question-meta {
  font-size: 12px;
  color: var(--text-3);
}

.question-meta .separator {
  margin: 0 6px;
}

.question-card {
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.question-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.question-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.username {
  font-size: 13px;
  color: var(--text-1);
}

.time {
  font-size: 12px;
  color: var(--text-3);
  flex: 1;
}

.question-card .question-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 8px 0;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.question-content {
  font-size: 14px;
  color: var(--text-2);
  line-height: 1.6;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  margin-bottom: 12px;
}

.question-footer {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 13px;
  color: var(--text-3);
}

.stat {
  display: flex;
  align-items: center;
  gap: 4px;
}

.sidebar-card {
  border-radius: 12px;
  margin-bottom: 16px;
}

.leaderboard-list {
  min-height: 200px;
}

.leaderboard-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.3s;
}

.leaderboard-item:hover {
  background: var(--hover-bg-color);
}

.leaderboard-item .rank {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
  background: var(--fill-3);
  color: var(--text-2);
}

.leaderboard-item .user-info {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.leaderboard-item .username {
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.leaderboard-item .reward {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  color: #faad14;
  font-weight: 500;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.hot-tag {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.hot-tag:hover {
  transform: scale(1.05);
}

.quick-actions {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
</style>

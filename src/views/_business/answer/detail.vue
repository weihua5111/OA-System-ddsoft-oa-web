<script setup lang="ts">
// 20261126-chenweihua：问答详情页——问题区（消毒正文/附件/操作行）+ 回答区（编辑器/采纳/点赞/删除）+ 问题评论 + 邀请弹窗。
// onMounted 并行拉 detail + answers 第一页（评论区组件自挂载并行拉评论）。
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { AttachOutline, Heart, HeartOutline, Star, StarOutline } from '@vicons/ionicons5';
import { useAuthStore } from '@/store/modules/auth';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import type { AnswerVO, QuestionDetailVO } from '@/types/api/answer';
import {
  fetchAcceptAnswer,
  fetchAnswerList,
  fetchCloseQuestion,
  fetchCollectQuestion,
  fetchDeleteAnswer,
  fetchDeleteQuestion,
  fetchLikeAnswer,
  fetchLikeQuestion,
  fetchQuestionDetail,
  fetchUncollectQuestion,
  fetchUnlikeAnswer,
  fetchUnlikeQuestion
} from './demo/source';
import AnswerItem from './components/AnswerItem.vue';
import AnswerEditor from './components/AnswerEditor.vue';
import { safeHref } from './components/safe-href';
import CommentSection from './components/CommentSection.vue';
import InviteModal from './components/InviteModal.vue';
import AnswerDemoBar from './demo/AnswerDemoBar.vue';
import { demoMode } from './demo/mode';

defineOptions({ name: 'AnswerDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const authStore = useAuthStore();

/** ID 恒 string（19 位雪花过 Number 丢精度） */
const questionId = computed(() => String(route.params.id || ''));

/* ==================== 问题详情 ==================== */

const question = ref<QuestionDetailVO | null>(null);
const questionLoading = ref(false);
const loadFailed = ref(false);

/* ==================== 权限口径 ==================== */

const currentUserId = computed(() => authStore.userInfo.user?.userId?.toString() ?? '');
// 后端管理端点统一取 LoginHelper.isSuperAdmin()，前端仅认 superadmin，避免租户管理员看到入口却 403
const isAdmin = computed(() => {
  const roles = authStore.userInfo.roles ?? [];
  return roles.includes('superadmin');
});
/** 提问者本人：采纳按钮只有提问者可见（后端同校验，管理员不例外） */
const isAsker = computed(() => Boolean(currentUserId.value) && question.value?.authorId === currentUserId.value);
/** 编辑/关闭/删除：作者或管理员 */
const canManage = computed(() => isAsker.value || isAdmin.value);
/** closed 为终态：编辑/关闭入口隐藏（后端同拒绝） */
const closed = computed(() => question.value?.status === 'closed');

const statusTag = computed(() => {
  switch (question.value?.status) {
    case 'resolved':
      return { type: 'success' as const, label: '已解决' };
    case 'closed':
      return { type: 'default' as const, label: '已关闭' };
    default:
      return { type: 'info' as const, label: '待解决' };
  }
});

const bountyTag = computed(() => {
  const q = question.value;
  if (!q || q.bountyPoints <= 0) return null;
  switch (q.bountyStatus) {
    case 'active':
      return { type: 'warning' as const, label: `悬赏 ${q.bountyPoints} 积分` };
    case 'settled':
      return { type: 'success' as const, label: `悬赏 ${q.bountyPoints} 已结算` };
    case 'refunded':
      return { type: 'default' as const, label: `悬赏 ${q.bountyPoints} 已退还` };
    default:
      return null;
  }
});

const avatarChar = computed(() => {
  const name = (question.value?.authorName || '').trim();
  return Array.from(name)[0] || '问';
});

const likeIcon = computed(() => (question.value?.isLiked ? Heart : HeartOutline));
const collectIcon = computed(() => (question.value?.isCollected ? Star : StarOutline));

async function loadQuestion() {
  questionLoading.value = true;
  const { data, error } = await fetchQuestionDetail(questionId.value);
  questionLoading.value = false;
  if (error) {
    loadFailed.value = true;
    return;
  }
  loadFailed.value = false;
  question.value = data;
}

/* ==================== 回答列表（采纳置顶由后端保证，前端不重排） ==================== */

const ANSWER_PAGE_SIZE = 10;
const answers = ref<AnswerVO[]>([]);
const answersTotal = ref(0);
const answersLoading = ref(false);
const loadingMore = ref(false);
const hasMoreAnswers = computed(() => answers.value.length < answersTotal.value);
const hasAccepted = computed(() => Boolean(question.value?.acceptedAnswerId));
/** 采纳仅提问者可见；closed 终态不可再采纳 */
const canAccept = computed(() => isAsker.value && question.value?.status !== 'closed');

let answerSeq = 0;

async function loadAnswersFirstPage() {
  answerSeq += 1;
  const seq = answerSeq;
  answersLoading.value = true;
  const { data, error } = await fetchAnswerList(questionId.value, 1, ANSWER_PAGE_SIZE);
  answersLoading.value = false;
  if (seq !== answerSeq || error) return;
  answers.value = data.rows;
  answersTotal.value = data.total;
}

/** 采纳/删除/发布后重载：保留已加载条数，避免把用户折叠回第一页 */
async function reloadAnswers() {
  answerSeq += 1;
  const seq = answerSeq;
  const size = Math.max(ANSWER_PAGE_SIZE, answers.value.length);
  const { data, error } = await fetchAnswerList(questionId.value, 1, size);
  if (seq !== answerSeq || error) return;
  answers.value = data.rows;
  answersTotal.value = data.total;
}

async function loadMoreAnswers() {
  if (loadingMore.value) return;
  loadingMore.value = true;
  const pageNum = Math.floor(answers.value.length / ANSWER_PAGE_SIZE) + 1;
  const { data, error } = await fetchAnswerList(questionId.value, pageNum, ANSWER_PAGE_SIZE);
  loadingMore.value = false;
  if (error) return;
  answers.value = [...answers.value, ...data.rows];
  answersTotal.value = data.total;
}

/** 问题状态/计数与回答列表都可能变化（采纳转移积分、删采纳回 open），一并刷新 */
async function refreshAll() {
  await Promise.all([loadQuestion(), reloadAnswers()]);
}

onMounted(() => {
  // 并行：详情 + 回答第一页；问题评论区组件挂载即自拉评论，三路并发
  loadQuestion();
  loadAnswersFirstPage();
});

/** 演示开关切换 → 清掉上一模式残留后按新数据源重载（评论区靠 key 重挂） */
watch(demoMode, () => {
  question.value = null;
  loadFailed.value = false;
  answers.value = [];
  answersTotal.value = 0;
  loadQuestion();
  loadAnswersFirstPage();
});

/* ==================== 问题操作：点赞/收藏（乐观更新，失败回滚） ==================== */

let likePending = false;
let collectPending = false;

async function toggleLike() {
  const q = question.value;
  if (!q || likePending) return;
  likePending = true;
  const prevLiked = q.isLiked;
  const prevCount = q.likeCount;
  q.isLiked = !prevLiked;
  q.likeCount = prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1;
  const { error } = prevLiked ? await fetchUnlikeQuestion(q.id) : await fetchLikeQuestion(q.id);
  if (error) {
    q.isLiked = prevLiked;
    q.likeCount = prevCount;
  }
  likePending = false;
}

async function toggleCollect() {
  const q = question.value;
  if (!q || collectPending) return;
  collectPending = true;
  const prev = q.isCollected;
  const prevCount = q.collectCount;
  q.isCollected = !prev;
  q.collectCount = prev ? Math.max(0, prevCount - 1) : prevCount + 1;
  const { error } = prev ? await fetchUncollectQuestion(q.id) : await fetchCollectQuestion(q.id);
  if (error) {
    q.isCollected = prev;
    q.collectCount = prevCount;
  }
  collectPending = false;
}

/* ==================== 问题操作：编辑/关闭/删除/邀请 ==================== */

function goEdit() {
  router.push({ name: 'answer_ask', query: { id: questionId.value } });
}

async function onClose() {
  const { error } = await fetchCloseQuestion(questionId.value);
  if (error) return;
  message.success('问题已关闭');
  await refreshAll();
}

async function onDeleteQuestion() {
  const { error } = await fetchDeleteQuestion(questionId.value);
  if (error) return;
  message.success('问题已删除');
  router.replace({ name: 'answer' });
}

const inviteShow = ref(false);

/* ==================== 回答操作：点赞/采纳/删除 ==================== */

const pendingAnswerLikes = new Set<string>();

async function onAnswerLike(id: string) {
  const answer = answers.value.find(a => a.id === id);
  if (!answer || pendingAnswerLikes.has(id)) return;
  pendingAnswerLikes.add(id);
  const prevLiked = answer.isLiked;
  const prevCount = answer.likeCount;
  answer.isLiked = !prevLiked;
  answer.likeCount = prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1;
  const { error } = prevLiked ? await fetchUnlikeAnswer(id) : await fetchLikeAnswer(id);
  if (error) {
    answer.isLiked = prevLiked;
    answer.likeCount = prevCount;
  }
  pendingAnswerLikes.delete(id);
}

async function onAccept(id: string) {
  const { error } = await fetchAcceptAnswer(questionId.value, id);
  if (error) return;
  message.success('已采纳该回答');
  await refreshAll();
}

function canDeleteAnswer(answer: AnswerVO): boolean {
  return (Boolean(currentUserId.value) && answer.authorId === currentUserId.value) || isAdmin.value;
}

async function onAnswerDelete(id: string) {
  const { error } = await fetchDeleteAnswer(id);
  if (error) return;
  message.success('回答已删除');
  await refreshAll();
}
</script>

<template>
  <div class="detail-page">
    <AnswerDemoBar title="问题详情" />
    <div class="detail-head">
      <NButton quaternary size="small" @click="router.back()">返回</NButton>
    </div>

    <!-- ==================== 问题区 ==================== -->
    <NSpin :show="questionLoading">
      <NCard v-if="question" size="small" class="question-card">
        <div class="q-title-row">
          <NTag size="small" :type="statusTag.type" :bordered="false">{{ statusTag.label }}</NTag>
          <NTag v-if="bountyTag" size="small" :type="bountyTag.type" :bordered="false">{{ bountyTag.label }}</NTag>
          <NTag v-if="question.isTop === '1'" size="small" type="info" :bordered="false">置顶</NTag>
          <h1 class="q-title">{{ question.title }}</h1>
        </div>
        <div class="q-meta">
          <NAvatar :size="24" round>{{ avatarChar }}</NAvatar>
          <span class="q-author">{{ question.authorName || '匿名用户' }}</span>
          <span class="q-time">{{ question.createTime }}</span>
          <NTag v-if="question.categoryName" size="small" type="primary" :bordered="false">
            {{ question.categoryName }}
          </NTag>
          <NTag v-for="tag in question.tags" :key="tag" size="small" :bordered="false">{{ tag }}</NTag>
          <span class="q-views">{{ question.viewCount }} 浏览</span>
        </div>
        <div v-if="question.bountyStatus === 'active' && question.bountyDeadline" class="q-deadline">
          悬赏截止：{{ question.bountyDeadline }}
        </div>

        <!-- 🔴 XSS 红线：DOMPurify 白名单消毒后渲染（sanitizeRichTextHtml），禁止裸 v-html -->
        <div class="q-content" v-html="sanitizeRichTextHtml(question.content)"></div>

        <div v-if="question.attachments.length" class="att-list">
          <div v-for="att in question.attachments" :key="att.id || att.fileHref" class="att-row">
            <NIcon :component="AttachOutline" />
            <!-- 协议白名单守卫（safeHref）：非法协议（javascript: 等）不渲染链接，降级纯文本文件名 -->
            <a
              v-if="safeHref(att.fileHref)"
              :href="safeHref(att.fileHref)"
              target="_blank"
              rel="noopener noreferrer"
              class="att-name"
            >
              {{ att.fileName }}
            </a>
            <span v-else class="att-name">{{ att.fileName }}</span>
          </div>
        </div>

        <div class="q-actions">
          <NButton
            size="small"
            :type="question.isLiked ? 'primary' : 'default'"
            :secondary="question.isLiked"
            @click="toggleLike"
          >
            <template #icon>
              <NIcon :component="likeIcon" />
            </template>
            {{ question.likeCount }}
          </NButton>
          <NButton
            size="small"
            :type="question.isCollected ? 'warning' : 'default'"
            :secondary="question.isCollected"
            @click="toggleCollect"
          >
            <template #icon>
              <NIcon :component="collectIcon" />
            </template>
            {{ question.collectCount }}
          </NButton>
          <NButton v-if="question.status === 'open'" size="small" @click="inviteShow = true">邀请回答</NButton>
          <div class="actions-right">
            <NButton v-if="canManage && !closed" size="small" quaternary @click="goEdit">编辑</NButton>
            <NPopconfirm v-if="canManage && !closed" @positive-click="onClose">
              <template #trigger>
                <NButton size="small" quaternary type="warning">关闭</NButton>
              </template>
              关闭后不可再回答；进行中的悬赏将自动退还。确定关闭？
            </NPopconfirm>
            <NPopconfirm v-if="canManage" @positive-click="onDeleteQuestion">
              <template #trigger>
                <NButton size="small" quaternary type="error">删除</NButton>
              </template>
              删除问题会连带删除全部回答与评论，不可恢复。确定删除？
            </NPopconfirm>
          </div>
        </div>

        <NDivider class="q-divider" />
        <div class="q-comment-title">问题评论</div>
        <CommentSection
          :key="demoMode ? 'demo' : 'real'"
          target-type="question"
          :target-id="questionId"
          :disabled="closed"
        />
      </NCard>
      <NEmpty v-else-if="loadFailed && !questionLoading" description="问题不存在或已被删除" class="q-empty" />
    </NSpin>

    <!-- ==================== 回答区 ==================== -->
    <section v-if="question" class="answers-section">
      <h2 class="answers-title">{{ answersTotal }} 个回答</h2>
      <NSpin :show="answersLoading">
        <div v-if="answers.length" class="answers-list">
          <AnswerItem
            v-for="answer in answers"
            :key="answer.id"
            :answer="answer"
            :can-accept="canAccept"
            :has-accepted="hasAccepted"
            :can-delete="canDeleteAnswer(answer)"
            @like="onAnswerLike"
            @accept="onAccept"
            @delete="onAnswerDelete"
          />
        </div>
        <NEmpty v-else-if="!answersLoading" description="还没有回答，来写第一个回答吧" size="small" />
      </NSpin>
      <div v-if="hasMoreAnswers" class="answers-more">
        <NButton :loading="loadingMore" @click="loadMoreAnswers">加载更多回答</NButton>
      </div>

      <AnswerEditor v-if="question.status !== 'closed'" :question-id="questionId" @published="refreshAll" />
      <NAlert v-else type="warning" :bordered="false" class="closed-alert">问题已关闭，不能再回答</NAlert>
    </section>

    <InviteModal v-model:show="inviteShow" :question-id="questionId" />
  </div>
</template>

<style scoped>
.detail-page {
  max-width: 960px;
  margin: 0 auto;
  padding: 16px;
}
.detail-head {
  margin-bottom: 8px;
}
.q-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.q-title {
  margin: 0;
  font-size: 20px;
  line-height: 1.4;
  word-break: break-word;
}
.q-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
  font-size: 13px;
}
.q-author {
  font-weight: 600;
}
.q-time,
.q-views {
  font-size: 12px;
  opacity: 0.55;
}
.q-deadline {
  margin-top: 8px;
  font-size: 12px;
  color: #f0a020;
}
.q-content {
  margin-top: 12px;
  font-size: 14px;
  line-height: 1.7;
  word-break: break-word;
}
.q-content :deep(img) {
  max-width: 100%;
}
.q-content :deep(pre) {
  overflow-x: auto;
  padding: 8px;
  border-radius: 4px;
  background: rgba(128, 128, 128, 0.12);
}
.att-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 12px;
}
.att-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}
.att-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: inherit;
}
a.att-name:hover {
  text-decoration: underline;
}
.q-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 14px;
}
.actions-right {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}
.q-divider {
  margin: 14px 0 10px;
}
.q-comment-title {
  font-size: 13px;
  font-weight: 600;
}
.q-empty {
  padding: 48px 0;
}
.answers-section {
  margin-top: 16px;
}
.answers-title {
  margin: 0 0 10px;
  font-size: 16px;
}
.answers-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.answers-more {
  margin-top: 12px;
  text-align: center;
}
.closed-alert {
  margin-top: 12px;
}
</style>

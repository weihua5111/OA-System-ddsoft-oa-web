<script setup lang="ts">
// 20261127-chenweihua：问答详情——问题区 + 采纳横幅 + 回答流 + 评论 + 邀请；右侧作者/相关问题。
// 依赖：demo/source、AnswerItem/AnswerEditor/CommentSection/InviteModal、UserSelector、utils/time、styles/answer.css。
// 约束：采纳仅提问者可见；closed 为终态；正文一律 DOMPurify 消毒后渲染。
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { AttachOutline, CheckmarkCircle, CopyOutline, Heart, HeartOutline, Star, StarOutline } from '@vicons/ionicons5';
import { useAuthStore } from '@/store/modules/auth';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import type { AnswerVO, QuestionBriefVO, QuestionDetailVO } from '@/types/api/answer';
import {
  fetchAcceptAnswer,
  fetchAnswerList,
  fetchCloseQuestion,
  fetchCollectQuestion,
  fetchDeleteAnswer,
  fetchDeleteQuestion,
  fetchInvite,
  fetchLikeAnswer,
  fetchLikeQuestion,
  fetchQuestionDetail,
  fetchSimilarQuestions,
  fetchUncollectQuestion,
  fetchUnlikeAnswer,
  fetchUnlikeQuestion
} from './demo/source';
import AnswerItem from './components/AnswerItem.vue';
import AnswerEditor from './components/AnswerEditor.vue';
import { safeHref } from './components/safe-href';
import CommentSection from './components/CommentSection.vue';
import InviteModal from './components/InviteModal.vue';
import { demoMode } from './demo/mode';
import { bountyCountdown, formatCount, relativeTime } from './utils/time';
import './styles/answer.css';

defineOptions({ name: 'AnswerDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const authStore = useAuthStore();

/** ID 恒 string（19 位雪花过 Number 丢精度） */
const questionId = computed(() => String(route.params.id || ''));

/* 问题详情 */

const question = ref<QuestionDetailVO | null>(null);
const questionLoading = ref(false);
const loadFailed = ref(false);

/* 权限口径 */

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
/** closed 为终态：编辑/关闭/编辑入口隐藏（后端同拒绝） */
const closed = computed(() => question.value?.status === 'closed');

const statusMeta = computed(() => {
  switch (question.value?.status) {
    case 'resolved':
      return { cls: 'answer-status--resolved', label: '已解决' };
    case 'closed':
      return { cls: 'answer-status--closed', label: '已关闭' };
    default:
      return { cls: 'answer-status--open', label: '待解决' };
  }
});

const bountyText = computed(() => {
  const q = question.value;
  if (!q || q.bountyPoints <= 0) return '';
  if (q.bountyStatus === 'active') {
    const left = bountyCountdown(q.bountyDeadline);
    return `悬赏 ${q.bountyPoints} 积分${left ? ` · ${left}` : ''}`;
  }
  if (q.bountyStatus === 'settled') return `悬赏 ${q.bountyPoints} 积分已结算`;
  if (q.bountyStatus === 'refunded') return `悬赏 ${q.bountyPoints} 积分已退还`;
  return '';
});

const avatarChar = computed(() => {
  const name = (question.value?.authorName || '').trim();
  return Array.from(name)[0] || '问';
});

const likeIcon = computed(() => (question.value?.isLiked ? Heart : HeartOutline));
const collectIcon = computed(() => (question.value?.isCollected ? Star : StarOutline));

const inviteShow = ref(false);

/*
  邀请回答（20261127-chenweihua）：真实态走系统统一用户选择器 UserSelector（ref.show() 打开、confirm 回传用户对象），
  一次最多 20 人；演示态没有用户接口，仍用 InviteModal 里的固定候选人保证离线可操作。
*/
const MAX_INVITEES = 20;
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

function openInvite() {
  if (demoMode.value) {
    inviteShow.value = true;
    return;
  }
  userSelectorRef.value?.show([]);
}

async function onInviteConfirm(users: Array<{ id: string | number }>) {
  // ID 一律 String 化，19 位雪花 ID 过 Number 会丢精度
  const ids = users.map(item => String(item.id)).filter(Boolean);
  if (!ids.length) return;
  const { error } = await fetchInvite(questionId.value, ids.slice(0, MAX_INVITEES));
  if (error) return; // 错误提示由统一 request 全局弹出
  message.success('已通知受邀人');
}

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
  loadRelated();
}

/* 相关问题 */

const related = ref<QuestionBriefVO[]>([]);
let relatedSeq = 0;

async function loadRelated() {
  const title = question.value?.title;
  if (!title) {
    related.value = [];
    return;
  }
  relatedSeq += 1;
  const seq = relatedSeq;
  const { data, error } = await fetchSimilarQuestions(title);
  if (seq !== relatedSeq || error) return;
  related.value = data.filter(item => item.id !== questionId.value).slice(0, 5);
}

function openRelated(id: string) {
  router.push({ name: 'answer_detail', params: { id } });
}

/* 回答列表（采纳置顶由后端保证，前端不重排） */

const ANSWER_PAGE_SIZE = 10;
const answers = ref<AnswerVO[]>([]);
const answersTotal = ref(0);
const answersLoading = ref(false);
const loadingMore = ref(false);
const hasMoreAnswers = computed(() => answers.value.length < answersTotal.value);
const hasAccepted = computed(() => Boolean(question.value?.acceptedAnswerId));
const acceptedAnswer = computed(() => answers.value.find(a => a.id === question.value?.acceptedAnswerId) ?? null);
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
  answers.value = [...answers.value, ...data.rows.filter(row => !answers.value.some(a => a.id === row.id))];
  answersTotal.value = data.total;
}

/** 问题状态/计数与回答列表都可能变化（采纳转移积分、删采纳回 open），一并刷新 */
async function refreshAll() {
  await Promise.all([loadQuestion(), reloadAnswers()]);
}

function scrollToAccepted() {
  const id = question.value?.acceptedAnswerId;
  if (!id) return;
  document.getElementById(`answer-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const target = acceptedAnswer.value;
  if (!target) message.info('采纳回答不在当前已加载列表内，请加载更多回答');
}

onMounted(() => {
  // 并行：详情 + 回答第一页；问题评论区组件挂载即自拉评论，三路并发
  loadQuestion();
  loadAnswersFirstPage();
});

/** 详情页内跳转到另一题（相关问题）时复用组件，必须按 id 重载 */
watch(questionId, () => {
  question.value = null;
  loadFailed.value = false;
  related.value = [];
  answers.value = [];
  answersTotal.value = 0;
  inviteShow.value = false;
  loadQuestion();
  loadAnswersFirstPage();
});

/** 演示开关切换 → 清掉上一模式残留后按新数据源重载（评论区靠 key 重挂） */
watch(demoMode, () => {
  question.value = null;
  loadFailed.value = false;
  related.value = [];
  answers.value = [];
  answersTotal.value = 0;
  loadQuestion();
  loadAnswersFirstPage();
});

/* 问题操作：点赞/收藏（乐观更新，失败回滚） */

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

/* 问题操作：编辑/关闭/删除/邀请/分享 */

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

async function onShare() {
  try {
    await navigator.clipboard.writeText(window.location.href);
    message.success('链接已复制');
  } catch {
    message.warning('复制失败，请手动复制地址栏链接');
  }
}

/* 回答操作：点赞/采纳/删除 */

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
  <div class="answer-module detail-page">
    <div class="detail-head">
      <NButton quaternary size="small" @click="router.back()">← 返回</NButton>
      <NButton v-if="question" quaternary size="small" @click="onShare">
        <template #icon>
          <NIcon :component="CopyOutline" />
        </template>
        复制链接
      </NButton>
    </div>

    <div class="answer-layout detail-layout">
      <main class="detail-main">
        <!-- 问题区 -->
        <NSpin :show="questionLoading">
          <div v-if="question" class="answer-surface question-card">
            <div class="q-title-row">
              <span class="answer-status" :class="statusMeta.cls">
                <span class="answer-dot" />
                {{ statusMeta.label }}
              </span>
              <span v-if="question.isTop === '1'" class="answer-chip answer-chip--primary">置顶</span>
              <span v-if="bountyText" class="answer-chip answer-chip--warning">{{ bountyText }}</span>
              <h1 class="q-title">{{ question.title }}</h1>
            </div>

            <div class="q-meta">
              <span class="answer-avatar">{{ avatarChar }}</span>
              <span class="q-author">{{ question.authorName || '匿名用户' }}</span>
              <span class="answer-meta">· 提问于 {{ relativeTime(question.createTime) }}</span>
              <span v-if="question.categoryName" class="answer-chip answer-chip--primary q-category">
                {{ question.categoryName }}
              </span>
              <span v-for="tag in question.tags" :key="tag" class="answer-chip">{{ tag }}</span>
              <span class="answer-meta q-views">{{ formatCount(question.viewCount) }} 浏览</span>
            </div>

            <!-- XSS 红线：DOMPurify 白名单消毒后渲染（sanitizeRichTextHtml），禁止裸 v-html -->
            <div class="answer-rich q-content" v-html="sanitizeRichTextHtml(question.content)"></div>

            <div v-if="question.attachments.length" class="answer-attachment att-list">
              <div v-for="att in question.attachments" :key="att.id || att.fileHref" class="answer-attachment__item">
                <NIcon :component="AttachOutline" :size="14" />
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
              <button type="button" class="q-action" :class="{ 'q-action--on': question.isLiked }" @click="toggleLike">
                <NIcon :component="likeIcon" :size="15" />
                {{ question.likeCount }}
              </button>
              <button
                type="button"
                class="q-action"
                :class="{ 'q-action--star': question.isCollected }"
                @click="toggleCollect"
              >
                <NIcon :component="collectIcon" :size="15" />
                {{ question.collectCount }}
              </button>
              <NButton v-if="question.status === 'open'" size="small" @click="openInvite">邀请回答</NButton>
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

            <div class="q-divider"></div>
            <div class="q-comment-title">问题评论</div>
            <CommentSection
              :key="demoMode ? 'demo' : 'real'"
              target-type="question"
              :target-id="questionId"
              :disabled="closed"
            />
          </div>

          <div v-else-if="questionLoading" class="answer-card q-skeleton">
            <NSkeleton text class="skel-lg" />
            <NSkeleton text :repeat="4" />
            <NSkeleton text class="skel-sm" />
          </div>

          <div v-else-if="loadFailed" class="answer-empty">
            <span>问题不存在或已被删除</span>
            <NButton size="small" @click="router.replace({ name: 'answer' })">返回问答广场</NButton>
          </div>
        </NSpin>

        <!-- 回答区 -->
        <section v-if="question" class="answers-section">
          <div class="answers-head">
            <h2 class="answers-title">{{ answersTotal }} 个回答</h2>
            <span v-if="acceptedAnswer" class="answer-meta">已解决 · 提问者已采纳</span>
          </div>

          <div v-if="acceptedAnswer" class="answer-banner answer-banner--accepted accepted-banner">
            <NIcon :component="CheckmarkCircle" :size="18" />
            <span class="accepted-text">
              提问者已采纳
              <b>{{ acceptedAnswer.authorName || '匿名用户' }}</b>
              的回答
            </span>
            <NButton text size="tiny" @click="scrollToAccepted">查看采纳</NButton>
          </div>

          <NSpin :show="answersLoading">
            <div v-if="answers.length" class="answers-list">
              <AnswerItem
                v-for="answer in answers"
                :key="answer.id"
                :answer="answer"
                :can-accept="canAccept"
                :has-accepted="hasAccepted"
                :can-delete="canDeleteAnswer(answer)"
                :comments-disabled="closed"
                @like="onAnswerLike"
                @accept="onAccept"
                @delete="onAnswerDelete"
              />
            </div>
            <div v-else-if="!answersLoading" class="answer-empty answers-empty">
              <span>还没有回答，来写第一个回答吧</span>
            </div>
          </NSpin>

          <div v-if="hasMoreAnswers" class="answers-more">
            <NButton quaternary :loading="loadingMore" @click="loadMoreAnswers">加载更多回答</NButton>
          </div>

          <AnswerEditor v-if="question.status !== 'closed'" :question-id="questionId" @published="refreshAll" />
          <div v-else class="answer-banner answer-banner--muted closed-alert">
            <span>问题已关闭，不能再回答；历史回答与评论保持只读。</span>
          </div>
        </section>
      </main>

      <aside v-if="question" class="answer-aside detail-side">
        <div class="answer-panel">
          <div class="answer-panel__title">关于提问者</div>
          <div class="author-box">
            <span class="answer-avatar author-avatar">{{ avatarChar }}</span>
            <div class="author-info">
              <div class="author-name">{{ question.authorName || '匿名用户' }}</div>
              <div class="answer-meta">{{ relativeTime(question.createTime) }} 提问</div>
            </div>
          </div>
          <div class="author-stats">
            <div class="author-stat">
              <span class="author-stat-value">{{ formatCount(question.viewCount) }}</span>
              <span class="author-stat-label">浏览</span>
            </div>
            <div class="author-stat">
              <span class="author-stat-value">{{ formatCount(question.answerCount) }}</span>
              <span class="author-stat-label">回答</span>
            </div>
            <div class="author-stat">
              <span class="author-stat-value">{{ formatCount(question.collectCount) }}</span>
              <span class="author-stat-label">收藏</span>
            </div>
          </div>
        </div>

        <div v-if="related.length" class="answer-panel">
          <div class="answer-panel__title">相关问题</div>
          <div class="related-list">
            <button
              v-for="item in related"
              :key="item.id"
              type="button"
              class="related-item"
              @click="openRelated(item.id)"
            >
              <span class="related-title">{{ item.title }}</span>
              <span class="answer-meta">{{ item.answerCount }} 回答</span>
            </button>
          </div>
        </div>
      </aside>
    </div>

    <!-- 真实态用系统统一用户选择器；演示态才用 InviteModal 的本地候选人 -->
    <UserSelector v-if="!demoMode" ref="userSelectorRef" :limit="MAX_INVITEES" @confirm="onInviteConfirm" />
    <InviteModal v-if="demoMode" v-model:show="inviteShow" :question-id="questionId" />
  </div>
</template>

<style scoped>
/* 20261127-chenweihua：不再限宽居中，铺满内容区（main）只留 16px 内边距，与提问页一致 */
.detail-page {
  padding: 16px;
}
.detail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.detail-main {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.question-card {
  padding: 20px 22px;
}
.q-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.q-title {
  width: 100%;
  margin: 4px 0 0;
  font-size: 21px;
  font-weight: 700;
  line-height: 1.45;
  color: var(--text-1);
  word-break: break-word;
}
.q-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--text-2);
}
.q-author {
  font-weight: 600;
  color: var(--text-1);
}
.q-category {
  margin-left: 4px;
}
.q-views {
  margin-left: auto;
}
.q-content {
  margin-top: 16px;
}
.att-list {
  margin-top: 14px;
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
  gap: 8px;
  margin-top: 18px;
}
.q-action {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid var(--line-color);
  border-radius: 999px;
  background: transparent;
  font-size: 12px;
  color: var(--text-2);
  cursor: pointer;
  font-variant-numeric: tabular-nums;
}
.q-action:hover {
  color: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color) / 0.4);
}
.q-action--on {
  color: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color) / 0.45);
  background: rgb(var(--primary-color) / 0.08);
}
.q-action--star {
  color: var(--answer-warning);
  border-color: color-mix(in srgb, var(--answer-warning) 45%, transparent);
  background: color-mix(in srgb, var(--answer-warning) 8%, transparent);
}
.actions-right {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}
.q-divider {
  height: 1px;
  margin: 18px 0 12px;
  background: var(--divider-soft);
}
.q-comment-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.q-skeleton {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.q-skeleton .skel-lg {
  width: 55%;
}
.q-skeleton .skel-sm {
  width: 30%;
}
.q-skeleton:hover {
  transform: none;
  box-shadow: none;
  border-color: var(--line-color);
}
.answers-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.answers-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.answers-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: var(--text-1);
}
.accepted-banner {
  align-items: center;
}
.accepted-text {
  flex: 1 1 auto;
}
.answers-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.answers-empty {
  min-height: 150px;
}
.answers-more {
  text-align: center;
}
.closed-alert {
  margin-top: 4px;
}
.author-box {
  display: flex;
  align-items: center;
  gap: 10px;
}
.author-avatar {
  width: 38px;
  height: 38px;
  font-size: 15px;
}
.author-info {
  min-width: 0;
}
.author-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}
.author-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 14px;
}
.author-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8px 0;
  border-radius: calc(var(--app-radius) - 2px);
  background: var(--fill-2);
}
.author-stat-value {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.author-stat-label {
  font-size: 11px;
  color: var(--text-3);
}
.related-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.related-item {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  text-align: left;
  cursor: pointer;
}
/* 20261127-chenweihua：右侧「N 回答」不参与收缩也不换行，标题过长只压缩左侧标题 */
.related-item .answer-meta {
  flex: 0 0 auto;
  white-space: nowrap;
}
.related-item:hover {
  background: var(--fill-2);
}
.related-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  color: var(--text-1);
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
@media (max-width: 1100px) {
  .detail-side {
    position: static;
  }
}
</style>

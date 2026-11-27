<script setup lang="ts">
// 20261127-chenweihua：我的问答——个人概览 + 待处理邀请提醒 + 五页签（提问/回答/收藏/邀请/流水）。
// 依赖：demo/source、QuestionCard、PointsSidePanel、utils/time、styles/answer.css。
// 约束：我的回答走 fetchMyAnswers（AnswerVO 异构，questionTitle 仅此端点回填），单独渲染。
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useAuthStore } from '@/store/modules/auth';
import type { AnswerVO, InviteVO, PointsAccountVO, PointsRecordVO, QuestionVO } from '@/types/api/answer';
import {
  fetchLikeQuestion,
  fetchMyAnswers,
  fetchMyInvites,
  fetchMyQuestions,
  fetchMyStats,
  fetchPointsAccount,
  fetchPointsRecords,
  fetchUnlikeQuestion
} from './demo/source';
import type { MyStats } from './demo/source';
import QuestionCard from './components/QuestionCard.vue';
import PointsSidePanel from './components/PointsSidePanel.vue';
import { demoMode } from './demo/mode';
import { formatCount, relativeTime } from './utils/time';
import './styles/answer.css';

defineOptions({ name: 'AnswerMy' });

const router = useRouter();
const authStore = useAuthStore();

/* 页签与分页状态 */

type MyTab = 'question' | 'answer' | 'collect' | 'invite' | 'points';

const PAGE_SIZE = 10;

const activeTab = ref<MyTab>('question');
const pageNum = ref(1);
const loading = ref(false);

const questions = ref<QuestionVO[]>([]);
const questionsTotal = ref(0);
const answers = ref<AnswerVO[]>([]);
const answersTotal = ref(0);
const invites = ref<InviteVO[]>([]);
const invitesTotal = ref(0);
const records = ref<PointsRecordVO[]>([]);
const recordsTotal = ref(0);

/** 竞态守卫：快速切换页签/翻页时，只认最后一次请求的结果 */
let loadSeq = 0;

async function loadCurrent() {
  loadSeq += 1;
  const seq = loadSeq;
  const tab = activeTab.value;
  loading.value = true;
  if (tab === 'question' || tab === 'collect') {
    const { data, error } = await fetchMyQuestions(tab, pageNum.value, PAGE_SIZE);
    if (seq !== loadSeq) return;
    questions.value = error ? [] : data.rows;
    questionsTotal.value = error ? 0 : data.total;
  } else if (tab === 'answer') {
    const { data, error } = await fetchMyAnswers(pageNum.value, PAGE_SIZE);
    if (seq !== loadSeq) return;
    answers.value = error ? [] : data.rows;
    answersTotal.value = error ? 0 : data.total;
  } else if (tab === 'invite') {
    const { data, error } = await fetchMyInvites(pageNum.value, PAGE_SIZE);
    if (seq !== loadSeq) return;
    invites.value = error ? [] : data.rows;
    invitesTotal.value = error ? 0 : data.total;
  } else {
    // 旧积分端点是 IPage 形状（records/total），不是 answer 模块的 rows 口径
    const { data, error } = await fetchPointsRecords(pageNum.value, PAGE_SIZE);
    if (seq !== loadSeq) return;
    records.value = error ? [] : data.records;
    recordsTotal.value = error ? 0 : data.total;
  }
  // 错误提示由统一 request 全局弹出，这里只清空展示空态，不吞错也不造假数据
  loading.value = false;
}

const isCardTab = computed(
  () => activeTab.value === 'question' || activeTab.value === 'answer' || activeTab.value === 'collect'
);
const cardTotal = computed(() => {
  if (activeTab.value === 'answer') return answersTotal.value;
  return questionsTotal.value;
});

const invitePagination = computed(() => ({ page: pageNum.value, pageSize: PAGE_SIZE, itemCount: invitesTotal.value }));
const pointsPagination = computed(() => ({ page: pageNum.value, pageSize: PAGE_SIZE, itemCount: recordsTotal.value }));

watch(activeTab, () => {
  pageNum.value = 1;
  loadCurrent();
});

/** 演示开关切换 → 当前页立即按新数据源重载 */
watch(demoMode, () => {
  pageNum.value = 1;
  loadCurrent();
  loadPoints();
  loadStats();
});

function onPageChange(page: number) {
  pageNum.value = page;
  loadCurrent();
}

/* 个人概览 */

const user = computed(() => authStore.userInfo.user);
const userName = computed(() => user.value?.nickName || '我');
const avatarChar = computed(() => Array.from(userName.value.trim())[0] || '我');

const stats = ref<MyStats | null>(null);

const statItems = computed(() => {
  const s = stats.value;
  if (!s) return [];
  return [
    { key: 'question', label: '我的提问', value: s.question, tab: 'question' as MyTab },
    { key: 'answer', label: '我的回答', value: s.answer, tab: 'answer' as MyTab },
    { key: 'collect', label: '我的收藏', value: s.collect, tab: 'collect' as MyTab },
    { key: 'invite', label: '待回答邀请', value: s.pendingInvite, tab: 'invite' as MyTab }
  ].filter((item): item is { key: string; label: string; value: number; tab: MyTab } => item.value !== null);
});

async function loadStats() {
  const { data, error } = await fetchMyStats();
  stats.value = error ? null : data;
}

/* 积分侧栏 */

const pointsAccount = ref<PointsAccountVO | null>(null);
const pointsLoading = ref(false);

async function loadPoints() {
  pointsLoading.value = true;
  const { data, error } = await fetchPointsAccount();
  pointsLoading.value = false;
  pointsAccount.value = error ? null : data;
}

onMounted(() => {
  loadCurrent();
  loadPoints();
  loadStats();
});

/* 点赞：乐观更新 + 失败回滚（与广场同口径） */

const pendingLikes = new Set<string>();

async function onLike(id: string) {
  const question = questions.value.find(item => item.id === id);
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

/* 跳转 */

function goDetail(id: string) {
  router.push({ name: 'answer_detail', params: { id } });
}

function goAsk() {
  router.push('/answer/ask');
}

function goSquare() {
  router.push('/answer');
}

function jumpTab(tab: MyTab) {
  activeTab.value = tab;
}

/* 我的回答：正文摘要（纯文本插值，不渲染 HTML，无 XSS 面） */

function excerpt(content: string): string {
  const text = content
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > 120 ? `${text.slice(0, 120)}…` : text;
}

/* 我的邀请表格列 */

const inviteColumns: DataTableColumns<InviteVO> = [
  {
    title: '问题标题',
    key: 'questionTitle',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: row =>
      h(
        NButton,
        { text: true, type: 'primary', onClick: () => goDetail(row.questionId) },
        () => row.questionTitle || '无标题问题'
      )
  },
  {
    title: '邀请人',
    key: 'inviterName',
    width: 140,
    ellipsis: { tooltip: true },
    render: row => row.inviterName || '匿名用户'
  },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: row => {
      if (row.status === 'pending') {
        return h(
          NButton,
          { size: 'small', type: 'primary', secondary: true, onClick: () => goDetail(row.questionId) },
          () => '去回答'
        );
      }
      if (row.status === 'answered') {
        return h(NTag, { size: 'small', type: 'success', bordered: false }, () => '已回答');
      }
      return h(NTag, { size: 'small', bordered: false }, () => row.status);
    }
  },
  { title: '邀请时间', key: 'createTime', width: 170 }
];

/* 积分流水表格列 */

const pointsColumns: DataTableColumns<PointsRecordVO> = [
  { title: '时间', key: 'createTime', width: 170 },
  {
    title: '类型',
    key: 'bizTypeName',
    width: 140,
    ellipsis: { tooltip: true },
    render: row => row.bizTypeName || row.bizType
  },
  {
    title: '变动',
    key: 'delta',
    width: 100,
    render: row => {
      // delta 正为入账、负为出账/冻结；颜色引用模块语义变量，亮暗主题自动适配
      let color: string | undefined;
      if (row.delta > 0) color = 'var(--answer-success)';
      else if (row.delta < 0) color = 'var(--answer-danger)';
      const text = row.delta > 0 ? `+${row.delta}` : String(row.delta);
      return h('span', { style: { color, fontWeight: 600, fontVariantNumeric: 'tabular-nums' } }, text);
    }
  },
  { title: '余额', key: 'afterPoints', width: 100 },
  {
    title: '备注',
    key: 'remark',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: row => row.remark || '--'
  }
];
</script>

<template>
  <div class="answer-module answer-my">
    <div class="answer-layout my-layout">
      <main class="my-main">
        <section class="answer-hero my-hero">
          <div class="my-profile">
            <span class="answer-avatar my-avatar">{{ avatarChar }}</span>
            <div>
              <div class="answer-hero__eyebrow">My Space</div>
              <h1 class="my-name">{{ userName }}</h1>
              <p class="answer-hero__desc">提问、回答与收藏都汇总在这里，积分随采纳与悬赏变化。</p>
            </div>
          </div>
          <div v-if="statItems.length" class="my-stats">
            <button
              v-for="item in statItems"
              :key="item.key"
              type="button"
              class="my-stat"
              :class="{ 'my-stat--on': activeTab === item.tab }"
              @click="jumpTab(item.tab)"
            >
              <span class="answer-stat__value">{{ formatCount(item.value) }}</span>
              <span class="answer-stat__label">{{ item.label }}</span>
            </button>
          </div>
        </section>

        <div v-if="stats?.pendingInvite" class="answer-banner answer-banner--bounty pending-banner">
          <span class="pending-text">
            你有
            <b>{{ stats.pendingInvite }}</b>
            个待回答邀请，回答后对方会收到进展通知。
          </span>
          <NButton size="tiny" type="warning" secondary @click="jumpTab('invite')">去处理</NButton>
        </div>

        <div class="answer-surface my-panel">
          <NTabs v-model:value="activeTab" type="line" animated>
            <NTabPane name="question" tab="我的提问" />
            <NTabPane name="answer" tab="我的回答" />
            <NTabPane name="collect" tab="我的收藏" />
            <NTabPane name="invite" tab="我的邀请" />
            <NTabPane name="points" tab="积分流水" />
          </NTabs>

          <NSpin :show="loading">
            <!-- 我的提问 / 我的收藏：复用广场 QuestionCard -->
            <div v-if="activeTab === 'question' || activeTab === 'collect'" class="card-list">
              <div v-if="!loading && !questions.length" class="answer-empty list-empty">
                <span>{{ activeTab === 'question' ? '还没有提过问题' : '还没有收藏问题' }}</span>
                <NButton v-if="activeTab === 'question'" type="primary" size="small" @click="goAsk">去提问</NButton>
                <NButton v-else size="small" @click="goSquare">去广场逛逛</NButton>
              </div>
              <QuestionCard
                v-for="question in questions"
                :key="question.id"
                :question="question"
                @like="onLike"
                @open="goDetail"
              />
            </div>

            <!-- 我的回答：AnswerVO 异构行（questionTitle 仅此端点回填），单独渲染 -->
            <div v-else-if="activeTab === 'answer'" class="card-list">
              <div v-if="!loading && !answers.length" class="answer-empty list-empty">
                <span>还没有回答过问题</span>
                <NButton size="small" @click="goSquare">去广场看看</NButton>
              </div>
              <article v-for="answer in answers" :key="answer.id" class="answer-card a-card">
                <div class="a-head">
                  <span v-if="answer.isAccepted" class="answer-chip answer-chip--success">已采纳</span>
                  <button type="button" class="a-title" @click="goDetail(answer.questionId)">
                    {{ answer.questionTitle || '无标题问题' }}
                  </button>
                </div>
                <p class="a-excerpt">{{ excerpt(answer.content) }}</p>
                <div class="a-foot">
                  <span class="answer-meta">{{ formatCount(answer.likeCount) }} 赞</span>
                  <span class="answer-meta">· {{ relativeTime(answer.createTime) }}</span>
                </div>
              </article>
            </div>

            <!-- 我的邀请：pending 去回答 / answered 已回答 -->
            <NDataTable
              v-else-if="activeTab === 'invite'"
              remote
              :columns="inviteColumns"
              :data="invites"
              :pagination="invitePagination"
              :row-key="(row: InviteVO) => row.id"
              class="my-table"
              @update:page="onPageChange"
            />

            <!-- 积分流水：时间/类型/变动/余额/备注 -->
            <NDataTable
              v-else
              remote
              :columns="pointsColumns"
              :data="records"
              :pagination="pointsPagination"
              :row-key="(row: PointsRecordVO) => row.id"
              class="my-table"
              @update:page="onPageChange"
            />
          </NSpin>

          <div v-if="isCardTab && cardTotal > 0" class="pager">
            <NPagination :page="pageNum" :page-size="PAGE_SIZE" :item-count="cardTotal" @update:page="onPageChange" />
          </div>
        </div>
      </main>

      <aside class="answer-aside my-side">
        <PointsSidePanel :account="pointsAccount" :loading="pointsLoading" />
      </aside>
    </div>
  </div>
</template>

<style scoped>
.answer-my {
  padding: 16px;
}
.my-main {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
/* 2026-11-27 chenweihua：说明区收紧内边距（与 /answer 首页一致） */
.my-hero {
  padding: 12px;
}
.my-profile {
  display: flex;
  align-items: center;
  gap: 14px;
}
.my-avatar {
  width: 46px;
  height: 46px;
  font-size: 18px;
}
.my-name {
  margin: 2px 0 2px;
  font-size: 20px;
  font-weight: 700;
  color: var(--text-1);
}
.my-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
  gap: 10px;
  margin-top: 18px;
}
.my-stat {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 10px 12px;
  border: 1px solid transparent;
  border-radius: calc(var(--app-radius) - 2px);
  background: rgb(var(--primary-color) / 0.06);
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;
}
.my-stat:hover {
  border-color: rgb(var(--primary-color) / 0.35);
}
.my-stat--on {
  border-color: rgb(var(--primary-color) / 0.45);
  background: rgb(var(--primary-color) / 0.11);
}
.pending-banner {
  align-items: center;
}
.pending-text {
  flex: 1 1 auto;
}
.my-panel {
  padding: 8px 16px 16px;
}
.card-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 220px;
  margin-top: 12px;
}
.list-empty {
  margin-top: 12px;
}
.my-table {
  margin-top: 12px;
  min-height: 240px;
}
.a-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.a-title {
  flex: 1 1 auto;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.5;
  text-align: left;
  color: var(--text-1);
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.a-title:hover {
  color: rgb(var(--primary-color));
}
.a-excerpt {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.65;
  color: var(--text-2);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.a-foot {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
}
.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
@media (max-width: 720px) {
  .my-profile {
    align-items: flex-start;
  }
}
</style>

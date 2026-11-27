<script setup lang="ts">
// 20261126-chenweihua：我的问答页——我的提问/回答/收藏/邀请/积分流水五页签 + 积分侧栏。
// 🔴 我的回答走 fetchMyAnswers（AnswerVO 含 questionTitle，与 question/collect 的 QuestionVO 异构），单独渲染。
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { AnswerVO, InviteVO, PointsAccountVO, PointsRecordVO, QuestionVO } from '@/types/api/answer';
import {
  fetchLikeQuestion,
  fetchMyAnswers,
  fetchMyInvites,
  fetchMyQuestions,
  fetchPointsAccount,
  fetchPointsRecords,
  fetchUnlikeQuestion
} from './demo/source';
import QuestionCard from './components/QuestionCard.vue';
import PointsSidePanel from './components/PointsSidePanel.vue';
import AnswerDemoBar from './demo/AnswerDemoBar.vue';
import { demoMode } from './demo/mode';

defineOptions({ name: 'AnswerMy' });

const router = useRouter();

/* ==================== 页签与分页状态 ==================== */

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
    // 🔴 旧积分端点是 IPage 形状（records/total），不是 answer 模块的 rows 口径
    const { data, error } = await fetchPointsRecords(pageNum.value, PAGE_SIZE);
    if (seq !== loadSeq) return;
    records.value = error ? [] : data.records;
    recordsTotal.value = error ? 0 : data.total;
  }
  // 错误提示由统一 request 全局弹出，这里只清空展示空态，不吞错也不造假数据
  loading.value = false;
}

/** 卡片页签（提问/回答/收藏）用外置分页；表格页签用 NDataTable 自带分页 */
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
});

function onPageChange(page: number) {
  pageNum.value = page;
  loadCurrent();
}

/* ==================== 积分侧栏 ==================== */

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
});

/* ==================== 点赞：乐观更新 + 失败回滚（与广场同口径） ==================== */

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

/* ==================== 跳转 ==================== */

function goDetail(id: string) {
  router.push({ name: 'answer_detail', params: { id } });
}

/* ==================== 我的回答：正文摘要（纯文本插值，不渲染 HTML，无 XSS 面） ==================== */

function excerpt(content: string): string {
  const text = content
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > 120 ? `${text.slice(0, 120)}…` : text;
}

/* ==================== 我的邀请表格列 ==================== */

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

/* ==================== 积分流水表格列 ==================== */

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
      // delta 正为入账（绿）、负为出账/冻结（红），0 不变色
      let color: string | undefined;
      if (row.delta > 0) color = '#18a058';
      else if (row.delta < 0) color = '#d03050';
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
  <div class="answer-my">
    <AnswerDemoBar title="我的问答" />
    <div class="my-main">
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
          <NEmpty
            v-if="!loading && !questions.length"
            class="list-empty"
            :description="activeTab === 'question' ? '还没有提过问题' : '还没有收藏问题'"
          />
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
          <NEmpty v-if="!loading && !answers.length" class="list-empty" description="还没有回答过问题" />
          <article v-for="answer in answers" :key="answer.id" class="a-card">
            <div class="a-head">
              <NTag v-if="answer.isAccepted" size="small" type="success" :bordered="false">已采纳</NTag>
              <button type="button" class="a-title" @click="goDetail(answer.questionId)">
                {{ answer.questionTitle || '无标题问题' }}
              </button>
            </div>
            <p class="a-excerpt">{{ excerpt(answer.content) }}</p>
            <div class="a-foot">
              <span class="a-stat">{{ answer.likeCount }} 赞</span>
              <span class="a-time">{{ answer.createTime }}</span>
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

    <aside class="my-side">
      <PointsSidePanel :account="pointsAccount" :loading="pointsLoading" />
    </aside>
  </div>
</template>

<style scoped>
.answer-my {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 16px;
  padding: 16px;
}
.answer-my :deep(.answer-demo-bar) {
  flex: 0 0 100%;
  margin-bottom: 0;
}
.my-main {
  flex: 1 1 auto;
  min-width: 0;
}
.my-side {
  flex: 0 0 280px;
  position: sticky;
  top: 16px;
}
.card-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 240px;
  margin-top: 12px;
}
.list-empty {
  margin: 60px 0;
}
.my-table {
  margin-top: 12px;
  min-height: 240px;
}
.a-card {
  padding: 14px 16px;
  border: 1px solid rgba(128, 128, 128, 0.2);
  border-radius: 8px;
  transition:
    border-color 0.15s,
    background 0.15s;
}
.a-card:hover {
  border-color: rgba(128, 128, 128, 0.4);
  background: rgba(128, 128, 128, 0.04);
}
.a-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.a-title {
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.5;
  text-align: left;
  color: inherit;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1 1 auto;
  min-width: 0;
}
.a-title:hover {
  color: var(--primary-color, #18a058);
}
.a-excerpt {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.6;
  opacity: 0.75;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.a-foot {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 10px;
  font-size: 13px;
}
.a-stat {
  opacity: 0.7;
  font-variant-numeric: tabular-nums;
}
.a-time {
  font-size: 12px;
  opacity: 0.55;
}
.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
@media (max-width: 900px) {
  .answer-my {
    flex-direction: column;
  }
  .my-side {
    position: static;
    flex: none;
    width: 100%;
  }
}
</style>

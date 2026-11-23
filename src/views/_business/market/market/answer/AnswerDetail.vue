<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NGi,
  NGrid,
  NH1,
  NIcon,
  NModal,
  NRadioButton,
  NRadioGroup,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  DocumentTextOutline,
  EyeOutline,
  FlagOutline,
  PersonOutline,
  RocketOutline,
  StarOutline
} from '@vicons/ionicons5';
import { useAuthStore } from '@/store/modules/auth';
import { getLocale } from '@/utils/format';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import AnswerCard from './AnswerCard.vue';
import AnswerForm from './components/AnswerForm.vue';
import ExpertList from './ExpertList.vue';
import PublishQuestion from './PublishQuestion.vue';

// 问题详情接口
interface QuestionDetail {
  id: string;
  title: string;
  content: string;
  categoryName?: string;
  tags?: string[];
  userName: string;
  userAvatar?: string;
  userId: string;
  isExpert?: boolean;
  createTime: string;
  readCount?: number;
  answerCount?: number;
  followCount?: number;
  rewardPoints?: number;
  rewardDistributed?: boolean;
}

// 回答接口
interface AnswerItem {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  isExpert?: boolean;
  content: string;
  likeCount: number;
  dislikeCount: number;
  accepted: boolean;
  createTime: string;
}

// 专家信息接口
interface ExpertInfo {
  id: string;
  userName: string;
  userPhoto?: string;
  answerCount: number;
  acceptedRate: number;
}

const route = useRoute();
const router = useRouter();
const message = useMessage();
const authStore = useAuthStore();

const questionId = computed(() => route.params.id as string);

// 状态
const question = ref<QuestionDetail>({
  id: '',
  title: 'Flowable流程变量如何跨节点传递？',
  content: `<p>在使用 Flowable 设计流程时，我需要在某些节点之间传递流程变量。请问有什么好的实现方式？</p>
    <p>具体场景：</p>
    <ul>
      <li>节点A计算得出的结果需要在节点B、C中使用</li>
      <li>需要保证变量在不同节点间的可见性</li>
    </ul>
    <p>我尝试过使用 ExecutionListener，但有时候变量会丢失。请问有什么最佳实践？</p>`,
  categoryName: 'IT技术',
  tags: ['Flowable', 'BPMN', 'Java', '工作流'],
  userName: '张三',
  userAvatar: '',
  userId: 'user_1',
  isExpert: false,
  createTime: '2026-03-28 14:30:00',
  readCount: 1256,
  answerCount: 3,
  followCount: 45,
  rewardPoints: 50,
  rewardDistributed: false
});

const answers = ref<AnswerItem[]>([
  {
    id: 'a1',
    userId: 'user_2',
    userName: '王工',
    userAvatar: '',
    isExpert: true,
    content: `<p>可以使用 Flowable 的 ExecutionListener 来实现流程变量跨节点传递。在每个节点结束事件中设置变量，下一个节点开始时即可获取。</p>
      <p>具体实现方式：</p>
      <pre><code class="language-java">
@Component
public class VariableTransferListener implements ExecutionListener {
    @Override
    public void notify(DelegateExecution execution) {
        // 在节点结束时设置变量
        execution.setVariable("result", computeResult());
    }
}
      </code></pre>
      <p>另外，确保变量的作用域正确设置很重要。</p>`,
    likeCount: 25,
    dislikeCount: 0,
    accepted: true,
    createTime: '2026-03-29 10:30:00'
  },
  {
    id: 'a2',
    userId: 'user_3',
    userName: '李老师',
    userAvatar: '',
    isExpert: true,
    content: `<p>另外也可以使用流程变量的作用域（execution vs local）来控制变量共享范围。</p>
      <p>关键点：</p>
      <ul>
        <li><code>setVariable()</code> - 在流程实例级别共享</li>
        <li><code>setVariableLocal()</code> - 仅在当前节点可见</li>
      </ul>`,
    likeCount: 12,
    dislikeCount: 1,
    accepted: false,
    createTime: '2026-03-30 09:15:00'
  }
]);

const sortType = ref('default');
const isFollowing = ref(false);
const isFollowingUser = ref(false);
const likedAnswers = ref<Set<string>>(new Set());
const dislikedAnswers = ref<Set<string>>(new Set());

// 发布问题弹窗
const showPublishModal = ref(false);

// 相关问题
const relatedQuestions = ref([
  { id: 'q1', title: 'Flowable 流程变量作用域详解', answerCount: 15 },
  { id: 'q2', title: 'Flowable 与 Activiti 的区别', answerCount: 8 },
  { id: 'q3', title: 'BPMN2.0 规范中的变量传递机制', answerCount: 6 },
  { id: 'q4', title: 'Flowable 异步执行器配置', answerCount: 4 }
]);

// 回答达人
const topAnswerers = ref([
  { id: 'u1', userName: '王工', userPhoto: '', answerCount: 256, acceptedRate: 95 },
  { id: 'u2', userName: '架构师老王', userPhoto: '', answerCount: 189, acceptedRate: 92 },
  { id: 'u3', userName: '数据分析师', userPhoto: '', answerCount: 145, acceptedRate: 88 },
  { id: 'u4', userName: '产品经理小李', userPhoto: '', answerCount: 120, acceptedRate: 85 },
  { id: 'u5', userName: '运营专家', userPhoto: '', answerCount: 98, acceptedRate: 90 }
]);

// 计算属性
const isOwner = computed(() => {
  return authStore.user?.userId === question.value.userId;
});

const hasAcceptedAnswer = computed(() => {
  return answers.value.some(a => a.accepted);
});

const sortedAnswers = computed(() => {
  const list = [...answers.value];

  // 采纳答案置顶
  list.sort((a, b) => {
    if (a.accepted && !b.accepted) return -1;
    if (!a.accepted && b.accepted) return 1;

    if (sortType.value === 'likes') {
      const aLikes = likedAnswers.value.has(a.id) ? a.likeCount + 1 : a.likeCount;
      const bLikes = likedAnswers.value.has(b.id) ? b.likeCount + 1 : b.likeCount;
      return bLikes - aLikes;
    }

    if (sortType.value === 'time') {
      return new Date(b.createTime).getTime() - new Date(a.createTime).getTime();
    }

    return 0;
  });

  return list;
});

// 初始化
onMounted(() => {
  loadQuestionDetail();
  loadAnswers();
});

// 加载问题详情
const loadQuestionDetail = async () => {
  try {
    // 实际加载逻辑
  } catch (error) {
    console.error('加载问题详情失败', error);
  }
};

// 加载回答列表
const loadAnswers = async () => {
  try {
    // 实际加载逻辑
  } catch (error) {
    console.error('加载回答列表失败', error);
  }
};

// 格式化时间
const formatTime = (time: string) => {
  if (!time) return '';
  const date = new Date(time);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) {
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours === 0) {
      const minutes = Math.floor(diff / (1000 * 60));
      return minutes <= 0 ? '刚刚' : `${minutes}分钟前`;
    }
    return `${hours}小时前`;
  }
  if (days === 1) return '昨天';
  if (days < 7) return `${days}天前`;
  return date.toLocaleDateString(getLocale());
};

// 获取头像文字
const getAvatarText = (name?: string) => {
  if (!name) return '?';
  return name.substring(0, 1).toUpperCase();
};

// 移除标签
const handleTagClose = (tag: string) => {
  question.value.tags = question.value.tags.filter((t: string) => t !== tag);
};

// 关注问题
const handleFollow = () => {
  isFollowing.value = !isFollowing.value;
  message.success(isFollowing.value ? '已关注该问题' : '已取消关注');
};

// 关注用户
const handleFollowUser = () => {
  isFollowingUser.value = !isFollowingUser.value;
  message.success(isFollowingUser.value ? `已关注 ${question.value.userName}` : '已取消关注');
};

// 分享
const handleShare = () => {
  const url = window.location.href;
  navigator.clipboard.writeText(url).then(() => {
    message.success('链接已复制到剪贴板');
  });
};

// 举报
const handleReport = () => {
  message.info('举报功能开发中');
};

// 点赞回答
const handleLike = ({ id, liked }: { id: string; liked: boolean }) => {
  if (liked) {
    likedAnswers.value.add(id);
    dislikedAnswers.value.delete(id);
  } else {
    likedAnswers.value.delete(id);
  }
  likedAnswers.value = new Set(likedAnswers.value);
  dislikedAnswers.value = new Set(dislikedAnswers.value);
};

// 踩回答
const handleDislike = ({ id, disliked }: { id: string; disliked: boolean }) => {
  if (disliked) {
    dislikedAnswers.value.add(id);
    likedAnswers.value.delete(id);
  } else {
    dislikedAnswers.value.delete(id);
  }
  likedAnswers.value = new Set(likedAnswers.value);
  dislikedAnswers.value = new Set(dislikedAnswers.value);
};

// 采纳回答
const handleAccept = ({ id }: { id: string }) => {
  message.success('已采纳该回答');
  question.value.rewardDistributed = true;
};

// 收藏回答
const handleFavorite = ({ id, favorited }: { id: string; favorited: boolean }) => {
  message.success(favorited ? '已收藏' : '已取消收藏');
};

// 分享回答
const handleShareAnswer = ({ id }: { id: string }) => {
  handleShare();
};

// 提交回答
const handleSubmitAnswer = (content: string) => {
  const newAnswer = {
    id: `a${Date.now()}`,
    userId: authStore.user?.userId || 'current',
    userName: authStore.user?.username || '当前用户',
    userAvatar: authStore.user?.avatar || '',
    isExpert: false,
    content,
    likeCount: 0,
    dislikeCount: 0,
    accepted: false,
    createTime: new Date().toISOString()
  };

  answers.value.unshift(newAnswer);
  message.success('回答提交成功');
};

// 跳转相关问题
const goToQuestion = (id: string) => {
  router.push(`/market/answer/detail/${id}`);
};

// 跳转我的提问
const goToMyQuestions = () => {
  router.push('/market/answer/my');
};

// 跳转我的回答
const goToMyAnswers = () => {
  router.push('/market/answer/my-answer');
};

// 跳转发布问题（打开弹窗）
const goToPublish = () => {
  showPublishModal.value = true;
};

// 发布成功后刷新
const handlePublishSuccess = () => {
  showPublishModal.value = false;
};
</script>

<template>
  <div class="answer-detail-container">
    <NGrid :cols="3" :x-gap="24">
      <!-- 主内容区 -->
      <NGi :span="2">
        <!-- 问题区域 -->
        <div class="question-section">
          <NCard :bordered="false">
            <!-- 问题标题 -->
            <div class="question-header">
              <NH1 class="question-title">{{ question.title }}</NH1>
              <div class="question-actions">
                <NButton
                  quaternary
                  :type="isFollowing ? 'primary' : 'default'"
                  :aria-label="$t('common.ariaLabel.share')"
                  @click="handleFollow"
                >
                  <template #icon>
                    <NIcon aria-hidden="true">
                      <Star v-if="isFollowing" />
                      <StarOutline v-else />
                    </NIcon>
                  </template>
                  {{ isFollowing ? '已关注' : '关注问题' }}
                </NButton>
                <NButton quaternary :aria-label="$t('common.ariaLabel.share')" @click="handleShare">
                  <template #icon>
                    <NIcon aria-hidden="true"><Icon icon="ion:-share-social-outline" aria-hidden="true" /></NIcon>
                  </template>
                  分享
                </NButton>
                <NButton quaternary @click="handleReport">
                  <template #icon>
                    <NIcon aria-hidden="true">
                      <NIcon aria-hidden="true"><FlagOutline /></NIcon>
                    </NIcon>
                  </template>
                  举报
                </NButton>
              </div>
            </div>

            <!-- 提问者信息 -->
            <div class="author-info">
              <NAvatar size="large" round :src="question.userAvatar">
                {{ getAvatarText(question.userName) }}
              </NAvatar>
              <div class="author-detail">
                <div class="author-name-row">
                  <span class="author-name">{{ question.userName }}</span>
                  <NTag v-if="question.isExpert" type="warning" size="small">
                    <template #icon>
                      <NIcon size="12" aria-hidden="true"><Icon icon="ion:-ribbon-outline" aria-hidden="true" /></NIcon>
                    </template>
                    问答达人
                  </NTag>
                </div>
                <span class="author-time">发布于 {{ formatTime(question.createTime) }}</span>
              </div>
              <NButton v-if="!isOwner" type="primary" size="small" @click="handleFollowUser">
                {{ isFollowingUser ? '已关注' : '+ 关注' }}
              </NButton>
            </div>

            <!-- 标签 -->
            <div v-if="question.tags && question.tags.length" class="tags">
              <NTag v-if="question.categoryName" type="info" size="small">
                {{ question.categoryName }}
              </NTag>
              <NTag v-for="tag in question.tags" :key="tag" size="small" closable @close="handleTagClose(tag)">
                {{ tag }}
              </NTag>
            </div>

            <!-- 问题内容 -->
            <div class="question-content" v-html="sanitizeRichTextHtml(question.content)"></div>

            <!-- 问题统计 -->
            <div class="question-stats">
              <div class="stats-item">
                <NIcon size="18" color="#667eea" aria-hidden="true">
                  <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                </NIcon>
                <span>{{ question.readCount || 0 }} 次阅读</span>
              </div>
              <div class="stats-item">
                <NIcon size="18" color="#667eea" aria-hidden="true">
                  <Icon icon="ion:-chatbox-ellipses-outline" aria-hidden="true" />
                </NIcon>
                <span>{{ question.answerCount || 0 }} 个回答</span>
              </div>
              <div class="stats-item">
                <NIcon size="18" color="#667eea" aria-hidden="true">
                  <NIcon aria-hidden="true"><PersonOutline /></NIcon>
                </NIcon>
                <span>{{ question.followCount || 0 }} 人关注</span>
              </div>
            </div>

            <!-- 悬赏信息 -->
            <div v-if="question.rewardPoints && question.rewardPoints > 0" class="reward-info">
              <NIcon size="18" color="#f0a020" aria-hidden="true">
                <NIcon aria-hidden="true"><StarOutline /></NIcon>
              </NIcon>
              <span>悬赏 {{ question.rewardPoints }} 积分</span>
              <NTag v-if="!question.rewardDistributed" type="warning" size="small">待采纳</NTag>
            </div>
          </NCard>
        </div>

        <!-- 回答区域 -->
        <div class="answer-section">
          <!-- 回答排序 -->
          <div class="answer-header">
            <NCard :bordered="false">
              <div class="answer-count">
                <span class="count-label">共</span>
                <span class="count-value">{{ sortedAnswers.length }}</span>
                <span class="count-label">个回答</span>
              </div>
              <div class="sort-options">
                <span class="sort-label">排序：</span>
                <NRadioGroup v-model:value="sortType" name="answerSort">
                  <NRadioButton value="default">默认排序</NRadioButton>
                  <NRadioButton value="likes">按点赞数</NRadioButton>
                  <NRadioButton value="time">按时间</NRadioButton>
                </NRadioGroup>
              </div>
            </NCard>
          </div>

          <!-- 回答列表 -->
          <div class="answer-list">
            <AnswerCard
              v-for="answer in sortedAnswers"
              :key="answer.id"
              :answer="answer"
              :show-accept-button="isOwner && !hasAcceptedAnswer"
              @like="handleLike"
              @dislike="handleDislike"
              @accept="handleAccept"
              @favorite="handleFavorite"
              @share="handleShareAnswer"
            />
          </div>

          <!-- 回答输入 -->
          <div class="answer-input-section">
            <AnswerForm :question-id="questionId" @submit="handleSubmitAnswer" />
          </div>
        </div>
      </NGi>

      <!-- 侧边栏 -->
      <NGi :span="1">
        <!-- 相关问题 -->
        <NCard class="sidebar-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="18" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
              </NIcon>
              <span>相关问题</span>
            </div>
          </template>
          <div class="related-list">
            <div
              v-for="item in relatedQuestions"
              :key="item.id"
              class="related-item"
              role="button"
              tabindex="0"
              @click="goToQuestion(item.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="related-title">{{ item.title }}</span>
              <span class="related-meta">{{ item.answerCount }} 回答</span>
            </div>
          </div>
        </NCard>

        <!-- 回答达人 -->
        <NCard class="sidebar-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="18" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><StarOutline /></NIcon>
              </NIcon>
              <span>回答达人</span>
            </div>
          </template>
          <ExpertList :experts="topAnswerers" :max-count="5" compact />
        </NCard>

        <!-- 快捷入口 -->
        <NCard class="sidebar-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="18" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><RocketOutline /></NIcon>
              </NIcon>
              <span>快捷入口</span>
            </div>
          </template>
          <div class="quick-actions">
            <NButton block @click="goToMyQuestions">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
                </NIcon>
              </template>
              我的提问
            </NButton>
            <NButton block @click="goToMyAnswers">
              <template #icon>
                <NIcon aria-hidden="true"><Icon icon="ion:-chatbox-outline" aria-hidden="true" /></NIcon>
              </template>
              我的回答
            </NButton>
            <NButton type="primary" block @click="goToPublish">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><AddOutline /></NIcon>
                </NIcon>
              </template>
              发布问题
            </NButton>
          </div>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<!-- 发布问题弹窗 -->
<n-modal
  v-model:show="showPublishModal"
  preset="card"
  title="发布问题"
  style="width: 900px; max-width: 95vw"
  :mask-closable="false"
>
  <PublishQuestion @success="handlePublishSuccess" />
</n-modal>

<style scoped>
.answer-detail-container {
  min-height: calc(100vh - 120px);
  padding: 24px;
}

.question-section {
  margin-bottom: 24px;
}

.question-section :deep(.n-card) {
  border-radius: 12px;
}

.question-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 20px;
}

.question-title {
  font-size: 24px;
  font-weight: 700;
  color: var(--text-1);
  margin: 0;
  flex: 1;
  line-height: 1.4;
}

.question-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

.author-info {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
}

.author-detail {
  flex: 1;
}

.author-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.author-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.author-time {
  font-size: 13px;
  color: var(--text-3);
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 20px;
}

.question-content {
  font-size: 15px;
  color: var(--text-1);
  line-height: 1.8;
  margin-bottom: 20px;
}

.question-content :deep(p) {
  margin: 0 0 12px;
}

.question-content :deep(ul) {
  margin: 0 0 12px;
  padding-left: 24px;
}

.question-content :deep(pre) {
  background: var(--hover-bg-color);
  padding: 12px;
  border-radius: 6px;
  overflow-x: auto;
  margin: 12px 0;
}

.question-content :deep(code) {
  font-family: 'Monaco', 'Courier New', monospace;
  font-size: 13px;
}

.question-stats {
  display: flex;
  gap: 24px;
  padding: 16px 0;
  border-top: 1px solid var(--line-color);
  border-bottom: 1px solid var(--line-color);
  margin-bottom: 16px;
}

.stats-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-2);
}

.reward-info {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: linear-gradient(135deg, rgba(240, 160, 32, 0.1) 0%, rgba(240, 160, 32, 0.05) 100%);
  border-radius: 8px;
  font-size: 14px;
  color: #f0a020;
}

.answer-section {
  margin-bottom: 24px;
}

.answer-header :deep(.n-card) {
  border-radius: 12px;
  margin-bottom: 16px;
}

.answer-count {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin-bottom: 12px;
}

.count-label {
  font-size: 14px;
  color: var(--text-2);
}

.count-value {
  font-size: 24px;
  font-weight: 700;
  color: #667eea;
}

.sort-options {
  display: flex;
  align-items: center;
  gap: 12px;
}

.sort-label {
  font-size: 14px;
  color: var(--text-2);
}

.answer-input-section {
  margin-top: 24px;
}

.sidebar-card {
  border-radius: 12px;
  margin-bottom: 16px;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.related-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.related-item {
  padding: 8px 0;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.related-item:last-child {
  border-bottom: none;
}

.related-item:hover {
  padding-left: 8px;
}

.related-title {
  display: block;
  font-size: 14px;
  color: var(--text-1);
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.related-meta {
  font-size: 12px;
  color: var(--text-3);
}

.quick-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>

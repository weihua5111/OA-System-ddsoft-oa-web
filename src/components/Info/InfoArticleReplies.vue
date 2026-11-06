<script setup lang="ts">
/**
 * 信息平台 - 文章评论区（两级回复）
 * 依赖 / 被依赖 / 约束：
 * 依赖：/fe/info-c/reply/*（分页、发布、删除、点赞、审核、置顶、加精、采纳）。
 * 被依赖：views/info/news/detail.vue（信息详情页）。
 * 约束：审核结论一律下发 '1'/'2'（后端原样写 info_article_reply.audit_status，门户口径判的是 '1'，
 * 传 'approved' 会出现「审核通过但评论仍不显示」）；采纳仅文章作者或管理员可操作，
 * 前端只负责隐藏入口，真正的越权拦截在后端 Service。
 * 失败口径：所有请求都过 settleRequest() —— 本仓的 createFlatRequest 对「业务失败」是 re-throw、
 * 对「传输失败」才返回 error，只读一条会让后端的拒绝答复弹成「操作成功」（详见 utils/info.ts）。
 */
import { computed, ref, watch } from 'vue';
import { NAvatar, NButton, NEmpty, NIcon, NInput, NPopover, NSpin, NTag, useMessage } from 'naive-ui';
import {
  deleteInfoReply,
  fetchInfoReplyPage,
  saveInfoReply,
  saveInfoReplyAccept,
  saveInfoReplyAudit,
  saveInfoReplyElite,
  saveInfoReplyLike,
  saveInfoReplyTop
} from '@/service/api/info/reply';
import type { InfoReply } from '@/service/api/info/types';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import { formatTime, requestErrorText, resolveMediaUrl, settleRequest } from '@/utils/info';

const props = withDefaults(defineProps<Props>(), {
  closed: false,
  authorId: ''
});

const emit = defineEmits<{
  /** 评论总数变化（详情页要同步标题上的「N 条评论」） */
  (e: 'count', value: number): void;
}>();

/** 组件入参 */
interface Props {
  /** 文章ID */
  articleId: string;
  /** 是否已关闭评论（文章 comment_switch=1 时关闭） */
  closed?: boolean;
  /** 文章作者ID，用于判断能否采纳回复 */
  authorId?: string;
}

defineOptions({ name: 'InfoArticleReplies' });

const message = useMessage();
const auth = useAuth();
const authStore = useAuthStore();

const replyList = ref<InfoReply[]>([]);
const replyTotal = ref(0);
const pageNo = ref(1);
const pageSize = 20;
const loading = ref(false);

/** 发表/回复输入态 */
const content = ref('');
const placeholder = ref('友善评论，理性发言');
const parentReplyId = ref('');
const parentReplyName = ref('');
const submitting = ref(false);

/** 管理员才能置顶/加精/审核；采纳限作者本人或管理员（后端同样校验，这里只是不收口就露出入口） */
const canModerate = computed(() => auth.hasRole(['admin', 'superadmin']));
// userId 未加载完成时是 undefined，必须和 authorId 同时非空才比对，否则空串相等会把入口暴露给所有人
const canAccept = computed(() => {
  if (canModerate.value) return true;
  const currentUserId = String(authStore.userInfo.user?.userId ?? '');
  return Boolean(currentUserId) && currentUserId === String(props.authorId ?? '');
});

/** 加载更多按钮的显示条件：已取到的条数少于总数 */
const hasMore = computed(() => replyList.value.length > 0 && replyList.value.length < replyTotal.value);

async function loadReplies(append = false) {
  if (!props.articleId) return;
  loading.value = true;
  try {
    const result = await settleRequest(() => fetchInfoReplyPage(props.articleId, pageNo.value, pageSize));
    if (!result.ok) {
      message.error(requestErrorText(result.error, '评论加载失败'));
      return;
    }
    const list = result.data?.list ?? [];
    replyList.value = append ? [...replyList.value, ...list] : list;
    replyTotal.value = Number(result.data?.total ?? 0);
    emit('count', replyTotal.value);
  } finally {
    loading.value = false;
  }
}

/** 文章切换（KeepAlive 下同一组件实例复用）时重置分页并重新拉取 */
watch(
  () => props.articleId,
  () => {
    pageNo.value = 1;
    replyList.value = [];
    replyTotal.value = 0;
    loadReplies();
  },
  { immediate: true }
);

function loadMore() {
  if (loading.value || !hasMore.value) return;
  pageNo.value += 1;
  loadReplies(true);
}

/** 开始回复某条（一级或二级都作为该一级的子回复） */
function startReply(item: InfoReply, parent?: InfoReply) {
  parentReplyId.value = String(parent?.id ?? item.id);
  parentReplyName.value = item.userName || '这位用户';
  placeholder.value = `回复 ${parentReplyName.value}：`;
}

function cancelReplyTarget() {
  parentReplyId.value = '';
  parentReplyName.value = '';
  placeholder.value = '友善评论，理性发言';
}

/** 发表评论 / 回复 */
async function submitReply() {
  const text = content.value.trim();
  if (!text) {
    message.warning('请输入内容');
    return;
  }
  submitting.value = true;
  try {
    const result = await settleRequest(() =>
      saveInfoReply({
        articleId: props.articleId,
        replyId: parentReplyId.value || undefined,
        content: text
      })
    );
    if (!result.ok) {
      message.error(requestErrorText(result.error, '发表失败'));
      return;
    }
    message.success('已发表');
    content.value = '';
    cancelReplyTarget();
    pageNo.value = 1;
    await loadReplies();
  } finally {
    submitting.value = false;
  }
}

/** 删除回复（本人或管理员，级联删子回复；后端鉴权，失败时把原因如实展示） */
async function handleDelete(item: InfoReply) {
  const result = await settleRequest(() => deleteInfoReply(item.id));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '删除失败'));
    return;
  }
  message.success('已删除');
  pageNo.value = 1;
  await loadReplies();
}

/** 点赞/取消点赞：后端返回 1=已赞 0=已取消（Long 序列化成字符串，先转数值再判） */
async function handleLike(item: InfoReply) {
  const result = await settleRequest(() => saveInfoReplyLike(item.id));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '操作失败'));
    return;
  }
  const liked = Number(result.data) === 1;
  item.isZan = liked ? '1' : '0';
  item.likeNum = Math.max(0, Number(item.likeNum ?? 0) + (liked ? 1 : -1));
}

/** 审核回复（1通过 2拒绝） */
async function handleAudit(item: InfoReply, status: '1' | '2') {
  const result = await settleRequest(() => saveInfoReplyAudit({ id: item.id, auditStatus: status }));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '审核失败'));
    return;
  }
  item.auditStatus = status;
  message.success(status === '1' ? '已通过' : '已拒绝');
}

/** 置顶/取消置顶 */
async function handleTop(item: InfoReply) {
  const flag = item.topFlag === '1' ? '0' : '1';
  const result = await settleRequest(() => saveInfoReplyTop(item.id, flag));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '操作失败'));
    return;
  }
  item.topFlag = flag;
  message.success(flag === '1' ? '已置顶' : '已取消置顶');
}

/** 加精/取消加精 */
async function handleElite(item: InfoReply) {
  const flag = item.eliteFlag === '1' ? '0' : '1';
  const result = await settleRequest(() => saveInfoReplyElite(item.id, flag));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '操作失败'));
    return;
  }
  item.eliteFlag = flag;
  message.success(flag === '1' ? '已加精' : '已取消加精');
}

/** 采纳/取消采纳最佳回复 */
async function handleAccept(item: InfoReply) {
  const flag = item.isAcception === '1' ? '0' : '1';
  const result = await settleRequest(() => saveInfoReplyAccept(item.id, flag));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '操作失败'));
    return;
  }
  item.isAcception = flag;
  message.success(flag === '1' ? '已采纳' : '已取消采纳');
}
</script>

<template>
  <div class="reply-section">
    <div class="reply-title">评论（{{ replyTotal }}）</div>

    <div v-if="closed" class="reply-closed">该文章已关闭评论</div>

    <div v-else class="reply-input">
      <NInput v-model:value="content" type="textarea" :placeholder="placeholder" :rows="3" maxlength="500" show-count />
      <div class="reply-input-actions">
        <span v-if="parentReplyId" class="reply-target">回复 {{ parentReplyName }}</span>
        <NButton v-if="parentReplyId" size="small" quaternary @click="cancelReplyTarget">取消</NButton>
        <NButton type="primary" size="small" :loading="submitting" @click="submitReply">发表评论</NButton>
      </div>
    </div>

    <NSpin :show="loading && replyList.length === 0">
      <NEmpty v-if="!replyList.length && !loading" description="暂无评论" />
      <div v-else class="reply-list">
        <div v-for="item in replyList" :key="item.id" class="reply-item">
          <NAvatar class="reply-avatar" :size="32" round :src="resolveMediaUrl(item.userPhoto)">
            {{ (item.userName || '').charAt(0) }}
          </NAvatar>
          <div class="reply-main">
            <div class="reply-head">
              <NTag v-if="item.topFlag === '1'" type="warning" size="tiny">置顶</NTag>
              <NTag v-if="item.eliteFlag === '1'" type="success" size="tiny">精华</NTag>
              <NTag v-if="item.isAcception === '1'" type="info" size="tiny">已采纳</NTag>
              <span v-if="item.userName" class="reply-name">{{ item.userName }}</span>
              <span class="reply-time">{{ formatTime(item.createTime) }}</span>
              <div class="reply-actions">
                <span
                  class="reply-action"
                  :class="{ 'reply-action-on': item.isZan === '1' }"
                  role="button"
                  tabindex="0"
                  @click="handleLike(item)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NIcon aria-hidden="true">
                    <i :class="item.isZan === '1' ? 'i-ant-design-like-filled' : 'i-ant-design-like-outlined'" />
                  </NIcon>
                  {{ item.likeNum ?? 0 }}
                </span>
                <span class="reply-action" role="button" tabindex="0" @click="startReply(item)">回复</span>
                <span
                  class="reply-action reply-action-danger"
                  role="button"
                  tabindex="0"
                  @click="handleDelete(item)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  删除
                </span>
                <NPopover v-if="canModerate || canAccept" trigger="click" placement="bottom-end">
                  <template #trigger>
                    <span class="reply-action">管理</span>
                  </template>
                  <div class="reply-manage-pop">
                    <NButton v-if="canAccept" size="tiny" quaternary block @click="handleAccept(item)">
                      {{ item.isAcception === '1' ? '取消采纳' : '采纳为最佳' }}
                    </NButton>
                    <template v-if="canModerate">
                      <NButton size="tiny" quaternary block @click="handleTop(item)">
                        {{ item.topFlag === '1' ? '取消置顶' : '置顶' }}
                      </NButton>
                      <NButton size="tiny" quaternary block @click="handleElite(item)">
                        {{ item.eliteFlag === '1' ? '取消加精' : '加精' }}
                      </NButton>
                      <NButton size="tiny" quaternary block @click="handleAudit(item, '1')">通过审核</NButton>
                      <NButton size="tiny" quaternary block type="error" @click="handleAudit(item, '2')">
                        拒绝审核
                      </NButton>
                    </template>
                  </div>
                </NPopover>
              </div>
            </div>
            <div class="reply-content">{{ item.content }}</div>

            <!-- 二级回复 -->
            <div v-if="item.replyChildren?.length" class="sub-reply-list">
              <div v-for="sub in item.replyChildren" :key="sub.id" class="sub-reply-item">
                <span v-if="sub.userName" class="sub-reply-name">{{ sub.userName }}</span>
                ：
                <span class="sub-reply-content">{{ sub.content }}</span>
                <span class="sub-reply-time">{{ formatTime(sub.createTime) }}</span>
                <span
                  class="sub-reply-action"
                  :class="{ 'reply-action-on': sub.isZan === '1' }"
                  role="button"
                  tabindex="0"
                  @click="handleLike(sub)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NIcon aria-hidden="true">
                    <i :class="sub.isZan === '1' ? 'i-ant-design-like-filled' : 'i-ant-design-like-outlined'" />
                  </NIcon>
                  {{ sub.likeNum ?? 0 }}
                </span>
                <span class="sub-reply-action" role="button" tabindex="0" @click="startReply(sub, item)">回复</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div v-if="hasMore" class="load-more">
        <NButton :loading="loading" @click="loadMore">加载更多评论</NButton>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.reply-section {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

.reply-title {
  margin-bottom: 12px;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.reply-closed {
  padding: 16px 0;
  font-size: 13px;
  color: #999;
}

.reply-input-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}

.reply-target {
  margin-right: auto;
  font-size: 13px;
  color: #1890ff;
}

.reply-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 16px;
}

.reply-item {
  display: flex;
  gap: 10px;
}

.reply-avatar {
  flex-shrink: 0;
  background: #007aff;
}

.reply-main {
  flex: 1;
  min-width: 0;
}

.reply-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.reply-name {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.reply-time {
  font-size: 12px;
  color: #999;
}

.reply-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: auto;
}

.reply-action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #666;
  cursor: pointer;
}

.reply-action:hover {
  color: #1890ff;
}

.reply-action-on {
  color: #1890ff;
}

.reply-action-danger:hover {
  color: #ff4d4f;
}

.reply-content {
  margin-top: 6px;
  font-size: 14px;
  line-height: 1.7;
  color: #333;
  word-break: break-all;
}

.reply-manage-pop {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 120px;
}

.sub-reply-list {
  margin-top: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  background: #fafafa;
}

.sub-reply-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 4px 0;
  font-size: 13px;
}

.sub-reply-name {
  color: #1890ff;
}

.sub-reply-content {
  color: #333;
  word-break: break-all;
}

.sub-reply-time {
  font-size: 12px;
  color: #999;
}

.sub-reply-action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #666;
  cursor: pointer;
}

.sub-reply-action:hover,
.sub-reply-action-on {
  color: #1890ff;
}

.load-more {
  margin-top: 16px;
  text-align: center;
}
</style>

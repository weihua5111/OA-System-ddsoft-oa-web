<script setup lang="ts">
// 20261127-chenweihua：单条回答——采纳标记/相对时间/消毒正文/附件/点赞/评论/采纳与删除。
// 依赖：sanitizeHtml、safeHref、CommentSection、utils/time。被依赖：detail 回答列表。
// 约束：采纳仅提问者可见（canAccept 由父级判定）；更换采纳二次确认明示积分转移。
import { computed, ref } from 'vue';
import { AttachOutline, ChatboxOutline, CheckmarkCircle, Heart, HeartOutline } from '@vicons/ionicons5';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import type { AnswerVO } from '@/types/api/answer';
import { formatCount, relativeTime } from '../utils/time';
import CommentSection from './CommentSection.vue';
import { safeHref } from './safe-href';

const props = defineProps<{
  answer: AnswerVO;
  /** 采纳按钮可见：当前用户是提问者且问题未关闭（父级判定） */
  canAccept: boolean;
  /** 问题已有采纳回答：按钮文案变「更换采纳」并强化确认提示 */
  hasAccepted: boolean;
  /** 删除可见：回答作者或管理员（父级判定） */
  canDelete: boolean;
  /** 问题已关闭：其下回答评论一并冻结（父级判定） */
  commentsDisabled?: boolean;
}>();

const emit = defineEmits<{
  (e: 'like', id: string): void;
  (e: 'accept', id: string): void;
  (e: 'delete', id: string): void;
}>();

defineOptions({ name: 'AnswerItem' });

const avatarChar = computed(() => {
  const name = (props.answer.authorName || '').trim();
  return Array.from(name)[0] || '答';
});

const likeIcon = computed(() => (props.answer.isLiked ? Heart : HeartOutline));

const showComments = ref(false);

const acceptConfirmText = computed(() =>
  props.hasAccepted
    ? '更换采纳后，悬赏积分将转移给新采纳回答者，原采纳回答者的积分将被扣回。确定更换？'
    : '确定采纳该回答？若问题设有悬赏，积分将结算给该回答者。'
);
</script>

<template>
  <article
    :id="`answer-${answer.id}`"
    class="answer-card answer-item"
    :class="{ 'answer-item--accepted': answer.isAccepted }"
  >
    <div class="answer-head">
      <span class="answer-avatar answer-avatar--lg">{{ avatarChar }}</span>
      <span class="answer-author">{{ answer.authorName || '匿名用户' }}</span>
      <span class="answer-meta">· {{ relativeTime(answer.createTime) }}</span>
      <span v-if="answer.isAccepted" class="answer-chip answer-chip--success answer-chip--accepted">
        <NIcon :component="CheckmarkCircle" :size="13" />
        已采纳
      </span>
    </div>

    <!-- XSS 红线：DOMPurify 白名单消毒后渲染（sanitizeRichTextHtml），禁止裸 v-html -->
    <div class="answer-rich answer-content" v-html="sanitizeRichTextHtml(answer.content)"></div>

    <div v-if="answer.attachments.length" class="answer-attachment att-list">
      <div v-for="att in answer.attachments" :key="att.id || att.fileHref" class="answer-attachment__item">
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

    <div class="answer-foot">
      <button
        type="button"
        class="foot-action"
        :class="{ 'foot-action--on': answer.isLiked }"
        @click="emit('like', answer.id)"
      >
        <NIcon :component="likeIcon" :size="15" />
        {{ formatCount(answer.likeCount) }}
      </button>
      <button type="button" class="foot-action" @click="showComments = !showComments">
        <NIcon :component="ChatboxOutline" :size="15" />
        {{ showComments ? '收起评论' : '评论' }}
      </button>
      <div class="foot-right">
        <NPopconfirm v-if="canAccept && !answer.isAccepted" @positive-click="emit('accept', answer.id)">
          <template #trigger>
            <NButton size="small" type="success" secondary>
              {{ hasAccepted ? '更换采纳' : '采纳' }}
            </NButton>
          </template>
          {{ acceptConfirmText }}
        </NPopconfirm>
        <NPopconfirm v-if="canDelete" @positive-click="emit('delete', answer.id)">
          <template #trigger>
            <NButton size="small" text type="error">删除</NButton>
          </template>
          确定删除这条回答？删除后不可恢复。
        </NPopconfirm>
      </div>
    </div>

    <CommentSection v-if="showComments" target-type="answer" :target-id="answer.id" :disabled="commentsDisabled" />
  </article>
</template>

<style scoped>
.answer-item {
  scroll-margin-top: 16px;
}
.answer-item--accepted {
  border-color: color-mix(in srgb, var(--answer-success) 45%, transparent);
  box-shadow: inset 3px 0 0 var(--answer-success);
}
.answer-item--accepted:hover {
  border-color: color-mix(in srgb, var(--answer-success) 60%, transparent);
}
.answer-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
}
.answer-avatar--lg {
  width: 30px;
  height: 30px;
  font-size: 13px;
}
.answer-author {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.answer-chip--accepted {
  margin-left: auto;
}
.answer-content {
  margin-top: 12px;
}
.att-list {
  margin-top: 12px;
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
.answer-foot {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 14px;
}
.foot-action {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  font-size: 12px;
  color: var(--text-3);
  cursor: pointer;
  font-variant-numeric: tabular-nums;
  transition:
    color 0.15s,
    background 0.15s;
}
.foot-action:hover {
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.07);
}
.foot-action--on {
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.08);
}
.foot-right {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}
</style>

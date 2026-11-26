<script setup lang="ts">
// 20261126-chenweihua：单条回答——采纳绿标/作者/消毒正文/附件/点赞/评论展开/采纳与删除。
// 采纳仅提问者可见（canAccept 由父级判定）；更换采纳二次确认文案明示积分转移。
import { computed, ref } from 'vue';
import { AttachOutline, ChatboxOutline, CheckmarkCircle, Heart, HeartOutline } from '@vicons/ionicons5';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import type { AnswerVO } from '@/types/api/answer';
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
  <article class="answer-item" :class="{ 'is-accepted': answer.isAccepted }">
    <div class="answer-head">
      <NAvatar :size="28" round>{{ avatarChar }}</NAvatar>
      <span class="answer-author">{{ answer.authorName || '匿名用户' }}</span>
      <span class="answer-time">{{ answer.createTime }}</span>
      <NTag v-if="answer.isAccepted" size="small" type="success" :bordered="false">
        <template #icon>
          <NIcon :component="CheckmarkCircle" />
        </template>
        已采纳
      </NTag>
    </div>

    <!-- 🔴 XSS 红线：DOMPurify 白名单消毒后渲染（sanitizeRichTextHtml），禁止裸 v-html -->
    <div class="answer-content" v-html="sanitizeRichTextHtml(answer.content)"></div>

    <div v-if="answer.attachments.length" class="att-list">
      <div v-for="att in answer.attachments" :key="att.id || att.fileHref" class="att-row">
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

    <div class="answer-foot">
      <NButton
        size="small"
        :type="answer.isLiked ? 'primary' : 'default'"
        :secondary="answer.isLiked"
        @click="emit('like', answer.id)"
      >
        <template #icon>
          <NIcon :component="likeIcon" />
        </template>
        {{ answer.likeCount }}
      </NButton>
      <NButton size="small" quaternary @click="showComments = !showComments">
        <template #icon>
          <NIcon :component="ChatboxOutline" />
        </template>
        {{ showComments ? '收起评论' : '评论' }}
      </NButton>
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

    <CommentSection v-if="showComments" target-type="answer" :target-id="answer.id" />
  </article>
</template>

<style scoped>
.answer-item {
  padding: 14px 16px;
  border: 1px solid rgba(128, 128, 128, 0.2);
  border-radius: 8px;
}
.answer-item.is-accepted {
  border-color: rgba(24, 160, 88, 0.5);
  background: rgba(24, 160, 88, 0.04);
}
.answer-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.answer-author {
  font-size: 13px;
  font-weight: 600;
}
.answer-time {
  font-size: 12px;
  opacity: 0.55;
}
.answer-content {
  margin-top: 10px;
  font-size: 14px;
  line-height: 1.7;
  word-break: break-word;
}
.answer-content :deep(img) {
  max-width: 100%;
}
.answer-content :deep(pre) {
  overflow-x: auto;
  padding: 8px;
  border-radius: 4px;
  background: rgba(128, 128, 128, 0.12);
}
.att-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 10px;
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
.answer-foot {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
}
.foot-right {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}
</style>

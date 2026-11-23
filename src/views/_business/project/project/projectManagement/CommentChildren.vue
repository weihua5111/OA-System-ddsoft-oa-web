<script setup lang="ts">
/**
 * 评论子组件
 * 从 Vue 2 + Ant Design Vue 迁移到 Vue 3 + Naive UI + TypeScript
 */
import { computed } from 'vue';
import { NAvatar, NButton, NIcon, NThing } from 'naive-ui';
import { ThumbsUpOutline } from '@vicons/ionicons5';
import type { ProjectComment } from './types';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
const props = defineProps<{
  data: ProjectComment;
  parent?: ProjectComment;
}>();

const emit = defineEmits<{
  (e: 'reply', comment: ProjectComment): void;
  (e: 'like', comment: ProjectComment): void;
}>();

// API基础路径
const baseImgUrl = '/api';

// 回复
function handleReply() {
  emit('reply', props.data);
}

// 点赞
function handleLike() {
  emit('like', props.data);
}

// 格式化时间
function formatDate(dateStr?: string): string {
  if (!dateStr) return '';
  return dateStr;
}
</script>

<template>
  <div class="comment-children">
    <!-- NComment 在 naive-ui 2.45 不存在，改用 NThing 还原头像+作者+内容+点赞/回复的评论样式 -->
    <NThing :title="data.userName" :description="formatDate(data.createDate)">
      <template #avatar>
        <NAvatar :src="baseImgUrl + data.userImage" :size="32" round />
      </template>
      <template #action>
        <span
          class="action-btn"
          role="button"
          tabindex="0"
          @click="handleLike"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <NIcon :component="ThumbsUpOutline" :style="{ color: data.like ? '#1890ff' : '#999' }" aria-hidden="true" />
          {{ data.likeCount || 0 }}
        </span>
        <span
          class="action-btn"
          role="button"
          tabindex="0"
          @click="handleReply"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          回复
        </span>
      </template>

      <template #default>
        <!-- 被回复的父评论 -->
        <div v-if="parent" class="reply-to">
          <span>@{{ parent.userName }}：</span>
          <span v-html="sanitizeRichTextHtml(parent.comment)"></span>
        </div>

        <div class="comment-content" v-html="sanitizeRichTextHtml(data.comment)"></div>

        <!-- 递归子评论（必须放在 #default 插槽内，否则 NThing 已有具名默认插槽时会丢弃这些子节点） -->
        <div v-if="data.children && data.children.length > 0" class="children-list">
          <CommentChildren
            v-for="child in data.children"
            :key="child.id"
            :data="child"
            :parent="data"
            @reply="c => emit('reply', c)"
            @like="c => emit('like', c)"
          />
        </div>
      </template>
    </NThing>
  </div>
</template>

<style scoped>
.comment-children {
  margin-top: 12px;
  padding-left: 16px;
  border-left: 2px solid var(--line-color);
}

.reply-to {
  background: var(--hover-bg-color);
  padding: 8px 12px;
  border-radius: 4px;
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--text-2);
}

.reply-to span:first-child {
  color: rgb(var(--primary-color));
}

.comment-content {
  margin: 8px 0;
  line-height: 1.6;
}

.children-list {
  margin-top: 12px;
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-right: 12px;
  cursor: pointer;
  color: var(--text-2);
  font-size: 13px;
}

.action-btn:hover {
  color: rgb(var(--primary-color));
}
</style>

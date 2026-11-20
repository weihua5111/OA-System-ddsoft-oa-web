<!--
  20261006-chenweihua
  CommentViewer — 评论互动
  评论列表 + 点赞 + 回复 + 发布输入
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 评论互动：列表+点赞+回复+发布
 * 数据默认本地演示，支持 config.comments 注入
 */
import { computed, ref } from 'vue';
import PanelHeader, { type MoreAction } from '../shared/PanelHeader.vue';
import Avatar from '../shared/Avatar.vue';
import { resolveBizList } from '../../../core/data/bizData';

interface Reply {
  id: number;
  author: string;
  avatar?: string;
  content: string;
  replyTo: string;
}

interface Comment {
  id: number;
  author: string;
  avatar?: string;
  content: string;
  time: string;
  likes: number;
  isLiked: boolean;
  replies: Reply[];
}

interface CommentConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  comments?: Comment[];
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: CommentConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 400, height: 500 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const defaultComments: Comment[] = [
  {
    id: 1,
    author: '王建国',
    content: '这个方案很有创意，期待最终效果！',
    time: '10分钟前',
    likes: 24,
    isLiked: false,
    replies: [{ id: 11, author: '李明', content: '同意，确实很不错', replyTo: '王建国' }]
  },
  {
    id: 2,
    author: '张晓华',
    content: '建议增加用户调研环节，数据支撑更充分。',
    time: '30分钟前',
    likes: 18,
    isLiked: true,
    replies: []
  },
  {
    id: 3,
    author: '陈思远',
    content: '时间节点需要再确认一下，当前排期有些紧张。',
    time: '1小时前',
    likes: 12,
    isLiked: false,
    replies: []
  }
];

const title = computed(() => props.config?.title || '评论互动');
const comments = computed(() => resolveBizList<Comment>(props.config, 'comments', { mock: defaultComments }));
// 2026-10-10 chenweihua：同workGroup，默认不显示「评论」入口（开关必须能关掉按钮）
const more = computed<MoreAction>(() => props.config?.builtinMore || { enabled: false, text: '评论' });

const showInput = ref(false);
const commentText = ref('');

const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#ffffff'
}));

function toggleLike(comment: Comment) {
  comment.isLiked = !comment.isLiked;
  comment.likes += comment.isLiked ? 1 : -1;
}
function handleReply(_comment: Comment) {
  // placeholder
}
function submitComment() {
  if (!commentText.value.trim()) return;
  commentText.value = '';
  showInput.value = false;
}
function handleMoreClick(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="cm" :style="rootStyle">
    <!-- 2026-10-10 chenweihua：补 show-title —— 此前漏传导致 PanelHeader 用默认 true，「开启标题」开关在这些组件上完全失效 -->
    <PanelHeader :title="title" :show-title="config.showBuiltinTitle !== false" :more="more" @more="handleMoreClick" />
    <div class="cm__body">
      <!-- 发布输入 -->
      <div v-if="showInput" class="cm__editor">
        <textarea v-model="commentText" rows="2" placeholder="写下你的评论..." class="cm__textarea" />
        <div class="cm__editor-actions">
          <button type="button" class="cm__btn" @click="showInput = false">取消</button>
          <button type="button" class="cm__btn cm__btn--primary" @click="submitComment">发布</button>
        </div>
      </div>
      <button v-else type="button" class="cm__write" @click="showInput = true">✍️ 写下你的评论...</button>

      <!-- 评论列表 -->
      <div v-for="comment in comments" :key="comment.id" class="cm__item">
        <Avatar :name="comment.author" :src="comment.avatar" size="md" />
        <div class="cm__body-inner">
          <div class="cm__head">
            <span class="cm__author">{{ comment.author }}</span>
            <span class="cm__time">{{ comment.time }}</span>
          </div>
          <div class="cm__content">{{ comment.content }}</div>
          <div class="cm__actions">
            <span class="cm__action" @click="toggleLike(comment)">
              {{ comment.isLiked ? '★' : '☆' }} {{ comment.likes }}
            </span>
            <span class="cm__action" @click="handleReply(comment)">💬 回复</span>
          </div>
          <div v-if="comment.replies.length" class="cm__replies">
            <div v-for="reply in comment.replies" :key="reply.id" class="cm__reply">
              <Avatar :name="reply.author" :src="reply.avatar" size="sm" />
              <div class="cm__reply-body">
                <span class="cm__reply-author">{{ reply.author }}</span>
                <span class="cm__reply-sep">回复</span>
                <span class="cm__reply-to">{{ reply.replyTo }}:</span>
                <span class="cm__reply-content">{{ reply.content }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cm {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.cm__body {
  flex: 1;
  padding: 12px 16px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.cm__editor {
  padding: 12px;
  background: #f9fafb;
  border-radius: 8px;
}
.cm__textarea {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 13px;
  resize: vertical;
  outline: none;
  box-sizing: border-box;
}
.cm__editor-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}
.cm__btn {
  padding: 6px 14px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  cursor: pointer;
}
.cm__btn--primary {
  background: #4a33b8;
  color: #fff;
  border-color: #4a33b8;
}
.cm__write {
  display: block;
  width: 100%;
  padding: 10px;
  border: 1px dashed #d1d5db;
  border-radius: 8px;
  background: var(--fill-2, rgb(247, 248, 250));
  font-size: 13px;
  color: #6b7280;
  cursor: pointer;
  text-align: left;
}
.cm__item {
  display: flex;
  gap: 10px;
}
.cm__body-inner {
  flex: 1;
}
.cm__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.cm__author {
  font-size: 14px;
  font-weight: 500;
  color: #253346;
}
.cm__time {
  font-size: 12px;
  color: #9ca3af;
}
.cm__content {
  font-size: 14px;
  color: #4b5563;
  line-height: 1.6;
  margin-bottom: 6px;
}
.cm__actions {
  display: flex;
  gap: 16px;
}
.cm__action {
  font-size: 12px;
  color: #6b7280;
  cursor: pointer;
  transition: color 0.15s;
}
.cm__action:hover {
  color: #2563eb;
}
.cm__replies {
  margin-top: 10px;
  padding-left: 10px;
  border-left: 2px solid var(--line-color, rgba(0, 0, 0, 0.08));
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.cm__reply {
  display: flex;
  gap: 8px;
}
.cm__reply-body {
  font-size: 13px;
  line-height: 1.5;
}
.cm__reply-author {
  color: #2563eb;
}
.cm__reply-sep {
  color: #9ca3af;
  margin: 0 4px;
}
.cm__reply-to {
  color: #722ed1;
}
.cm__reply-content {
  color: #4b5563;
}
</style>

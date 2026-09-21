<script setup lang="ts">
/**
 * 左栏评论：当前页钉、正文、回复、解决、删除。
 * 20260919-chenweihua
 */

import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useDocumentStore, useViewportStore } from '../../stores';
import { commentReplies, commentRoots } from '../../core/comment/pins';
import { activeCommentId, focusComment } from '../../core/comment/focus';

defineOptions({ name: 'StudioCommentPanel' });

const document = useDocumentStore();
const viewport = useViewportStore();
const { version } = storeToRefs(document);
const hideResolved = ref(false);
const replyDraft = ref('');

const pins = computed(() => {
  void version.value;
  return document.currentPage?.comments ?? [];
});

const roots = computed(() => {
  const list = commentRoots(pins.value);
  return hideResolved.value ? list.filter(pin => !pin.resolved) : list;
});

const active = computed(() => pins.value.find(pin => pin.id === activeCommentId.value) ?? null);
const replies = computed(() => (active.value ? commentReplies(pins.value, active.value.id) : []));

function open(id: string) {
  focusComment(id);
  const pin = pins.value.find(item => item.id === id);
  if (!pin) return;
  viewport.centerOn(pin.x, pin.y);
  replyDraft.value = '';
}

function onBody(event: Event) {
  const pin = active.value;
  if (!pin) return;
  document.updateCommentContent(pin.id, (event.target as HTMLTextAreaElement).value);
}

function onReply() {
  const pin = active.value;
  if (!pin) return;
  if (!document.replyComment(pin.id, replyDraft.value)) return;
  replyDraft.value = '';
}

function onDelete() {
  const pin = active.value;
  if (!pin) return;
  document.removeComment(pin.id);
  focusComment(null);
}
</script>

<template>
  <div class="studio-comments">
    <label class="studio-comments__filter">
      <input v-model="hideResolved" type="checkbox" />
      隐藏已解决
    </label>
    <p v-if="roots.length === 0" class="studio-panel__empty">当前页没有评论。用评论工具点画布，或右键「添加评论」。</p>
    <button
      v-for="pin in roots"
      :key="pin.id"
      type="button"
      class="studio-comments__item"
      :class="{ 'is-active': pin.id === activeCommentId, 'is-resolved': pin.resolved }"
      @click="open(pin.id)"
    >
      <span class="studio-comments__dot" :style="{ background: pin.resolved ? '#94a3b8' : pin.authorColor }" />
      <span class="studio-comments__preview">{{ pin.content || '空评论' }}</span>
    </button>

    <section v-if="active && !active.parentId" class="studio-comments__detail">
      <p class="studio-comments__meta">{{ active.authorName }}</p>
      <textarea class="studio-comments__body" :value="active.content" rows="3" placeholder="写评论" @change="onBody" />
      <ul v-if="replies.length" class="studio-comments__replies">
        <li v-for="reply in replies" :key="reply.id">
          <strong>{{ reply.authorName }}</strong>
          {{ reply.content }}
        </li>
      </ul>
      <textarea v-model="replyDraft" class="studio-comments__body" rows="2" placeholder="回复" />
      <div class="studio-comments__actions">
        <button type="button" class="studio-chip" @click="onReply">回复</button>
        <button type="button" class="studio-chip" @click="document.setCommentResolved(active.id, !active.resolved)">
          {{ active.resolved ? '重新打开' : '解决' }}
        </button>
        <button type="button" class="studio-chip" @click="onDelete">删除</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.studio-comments {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.studio-comments__filter {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: var(--st-font-size-xs);
  color: var(--st-text-3);
}

.studio-comments__item {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  padding: 8px;
  text-align: left;
  cursor: pointer;
  background: var(--st-bg);
  border: 1px solid var(--st-border);
  border-radius: 8px;
}

.studio-comments__item.is-active {
  border-color: var(--st-accent);
}

.studio-comments__item.is-resolved {
  opacity: 0.65;
}

.studio-comments__dot {
  flex: 0 0 auto;
  width: 8px;
  height: 8px;
  border-radius: 999px;
}

.studio-comments__preview {
  overflow: hidden;
  font-size: var(--st-font-size-xs);
  color: var(--st-text);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.studio-comments__detail {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 4px;
}

.studio-comments__meta {
  margin: 0;
  font-size: var(--st-font-size-xs);
  color: var(--st-text-3);
}

.studio-comments__body {
  width: 100%;
  padding: 6px 8px;
  font: inherit;
  font-size: var(--st-font-size-xs);
  color: var(--st-text);
  background: var(--st-bg);
  border: 1px solid var(--st-border);
  border-radius: 6px;
  resize: vertical;
}

.studio-comments__replies {
  margin: 0;
  padding-left: 16px;
  font-size: var(--st-font-size-xs);
  color: var(--st-text);
}

.studio-comments__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
</style>

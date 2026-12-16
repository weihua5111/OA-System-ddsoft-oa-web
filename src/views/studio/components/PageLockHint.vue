<script setup lang="ts">
/**
 * 本页被自己锁定时的画布顶部横幅：说明为什么改不动，并就地给「解锁」。
 *
 * 与 CollabLockHint 的分工：那条是「别人占着这页」（连接态、可抢占），这条是
 * 「我给自己这页上了锁」（文档态、点了就解）。两者可能同时成立，各说各的原因，
 * 叠在一起显示也不误导。
 * 只提示不遮挡：锁定拦的是写入（stores/document 的 runUndoable / applyPageEdit 早退），
 * 浏览、切页、改名、排序照常，所以横幅不吞画布事件。
 * 20261216-chenweihua
 */

import { computed } from 'vue';
import { confirmStudioDanger } from '../core/confirmDanger';
import { useDocumentStore } from '../stores/document';

defineOptions({ name: 'StudioPageLockHint' });

const document = useDocumentStore();

/**
 * 锁定态判定：直接查 doc，不套一层 page computed。
 * markStruct 只把 doc 换成浅拷贝的新对象，页面实例仍是同一个引用，中间层重算后
 * Vue 判定「值没变」就不会向下通知，visible 会一直停在 false —— 锁了页横幅不出现。
 * （stores/document 的 orderedComponents 注释里记过同一个坑。）20261216-chenweihua
 */
const visible = computed(() => {
  const doc = document.doc;
  if (!doc) return false;
  return doc.pages.find(item => item.id === doc.currentPageId)?.locked === true;
});

/** 解锁走二次确认：锁的存在意义就是「别误改」，一键就解掉等于没锁 */
function unlock() {
  const doc = document.doc;
  if (!doc) return;
  const page = doc.pages.find(item => item.id === doc.currentPageId);
  if (!page) return;
  confirmStudioDanger({
    title: '解锁页面',
    content: `确定解除「${page.name}」的锁定？解锁后本页恢复可编辑。`,
    positiveText: '解锁'
  }).then(ok => {
    if (ok) document.setPageAccessFlags(page.id, { locked: false });
  });
}
</script>

<template>
  <p v-if="visible" class="studio-canvas__notice is-collab-lock" role="status">
    <span class="i-lucide-lock" />
    <span>本页已锁定，内容不可编辑</span>
    <button class="studio-text-btn" type="button" @click="unlock">解锁</button>
  </p>
</template>

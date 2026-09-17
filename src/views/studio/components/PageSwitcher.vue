<script setup lang="ts">
/**
 * 20260917-chenweihua
 * 顶栏页面切换下拉（U2）：列表切页 + 「+ 新建页面」。
 *
 * 依赖：composables/usePageActions.ts
 * 被依赖：components/Toolbar.vue
 * 约束：
 *   1. 不直接调 document.setCurrentPage —— 必须走 usePageActions.switchPage（会清选中）；
 *   2. 新建页走 createAndSwitchPage（HTTP → addPage → 切页），本组件只负责 UI；
 *   3. 下拉点击外部 / Escape 关闭，与 Toolbar 图形菜单同一套路。
 */

import { onBeforeUnmount, onMounted, ref } from 'vue';
import { usePageActions } from '../composables/usePageActions';

defineOptions({ name: 'StudioPageSwitcher' });

const { pages, currentPageId, currentPageName, creating, errorText, switchPage, createAndSwitchPage } =
  usePageActions();

const open = ref(false);
const rootRef = ref<HTMLElement | null>(null);

function pickPage(pageId: string) {
  switchPage(pageId);
  open.value = false;
}

async function onCreate() {
  const ok = await createAndSwitchPage();
  if (ok) open.value = false;
}

function onOutsideMouseDown(event: MouseEvent) {
  if (rootRef.value && !rootRef.value.contains(event.target as Node)) {
    open.value = false;
  }
}

function onWindowKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') open.value = false;
}

onMounted(() => {
  document.addEventListener('mousedown', onOutsideMouseDown);
  window.addEventListener('keydown', onWindowKeyDown);
});

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onOutsideMouseDown);
  window.removeEventListener('keydown', onWindowKeyDown);
});
</script>

<template>
  <div ref="rootRef" class="studio-page-switcher">
    <button
      type="button"
      class="studio-page-switcher__trigger"
      :title="`当前页面：${currentPageName}`"
      @click="open = !open"
    >
      <span class="studio-page-switcher__name">{{ currentPageName }}</span>
      <span class="studio-page-switcher__caret i-lucide-chevron-down" />
    </button>

    <div v-if="open" class="studio-page-switcher__menu" @mousedown.stop>
      <button
        v-for="page in pages"
        :key="page.id"
        type="button"
        class="studio-page-switcher__item"
        :class="{ 'is-active': page.id === currentPageId }"
        @click="pickPage(page.id)"
      >
        <span class="studio-page-switcher__item-name">{{ page.name }}</span>
        <span v-if="page.id === currentPageId" class="i-lucide-check" />
      </button>

      <div class="studio-page-switcher__sep" />

      <button
        type="button"
        class="studio-page-switcher__item studio-page-switcher__create"
        :disabled="creating"
        @click="onCreate"
      >
        <span class="i-lucide-plus" />
        <span>{{ creating ? '新建中…' : '新建页面' }}</span>
      </button>

      <p v-if="errorText" class="studio-page-switcher__error">{{ errorText }}</p>
    </div>
  </div>
</template>

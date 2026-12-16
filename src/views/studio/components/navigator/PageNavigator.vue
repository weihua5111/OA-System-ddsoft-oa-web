<script setup lang="ts">
/**
 * 20260918-chenweihua
 * 结构导航器 · 页面 Tab（文档 17 N2 P1/P2/P4/P5）。
 *
 * 依赖：usePageActions、PageActionMenu、promptText
 * 被依赖：StructureNavigator
 * 20261216-chenweihua：页行右键菜单（复制 / 重命名 / 隐藏·显示 / 锁定·解锁 / 访问口令）
 *   + 隐藏灰显、锁定与口令角标。菜单只回抛动作 id，业务动作全在 usePageActions。
 */

import { computed, nextTick, ref } from 'vue';
import type { PageActionId, PageListItem } from '../../composables/usePageActions';
import { usePageActions } from '../../composables/usePageActions';
import { confirmStudioDanger } from '../../core/confirmDanger';
import { promptStudioText } from '../../core/promptText';
import PageActionMenu from './PageActionMenu.vue';

defineOptions({ name: 'StudioPageNavigator' });

const {
  pages,
  currentPageId,
  creating,
  errorText,
  switchPage,
  createAndSwitchPage,
  duplicatePage,
  renamePage,
  reorderPages,
  deletePage,
  setPageHidden,
  setPageLocked,
  setPagePassword,
  clearPagePassword
} = usePageActions();

const editingId = ref<string | null>(null);
const editName = ref('');
const editInput = ref<HTMLInputElement | null>(null);
const search = ref('');
const searchOpen = ref(false);
const actionMenu = ref<InstanceType<typeof PageActionMenu> | null>(null);

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return pages.value;
  return pages.value.filter(p => p.name.toLowerCase().includes(q));
});

function onCreate() {
  if (creating.value) return;
  createAndSwitchPage().catch(() => undefined);
}

function startRename(id: string, name: string) {
  editingId.value = id;
  editName.value = name;
  nextTick(() => {
    editInput.value?.focus();
  });
}

function commitRename() {
  const id = editingId.value;
  if (!id) return;
  editingId.value = null;
  renamePage(id, editName.value).catch(() => undefined);
}

function move(id: string, delta: -1 | 1) {
  const ids = pages.value.map(p => p.id);
  const index = ids.indexOf(id);
  const next = index + delta;
  if (index < 0 || next < 0 || next >= ids.length) return;
  const copy = [...ids];
  const [item] = copy.splice(index, 1);
  copy.splice(next, 0, item);
  reorderPages(copy).catch(() => undefined);
}

function onDelete(id: string) {
  if (pages.value.length <= 1) return;
  const page = pages.value.find(p => p.id === id);
  const name = page?.name ?? '页面';
  confirmStudioDanger({
    title: '删除页面',
    content: `确定将「${name}」移入回收站？可在回收站恢复。`
  }).then(ok => {
    if (!ok) return;
    deletePage(id).catch(() => undefined);
  });
}

function toggleSearch() {
  searchOpen.value = !searchOpen.value;
  if (!searchOpen.value) search.value = '';
}

function onContextmenu(event: MouseEvent, page: PageListItem) {
  if (editingId.value === page.id) return;
  actionMenu.value?.openAt(event, page);
}

/** 设/改访问口令：两次输满才落；空串不当「清除」处理，清除走独立菜单项 */
function askPagePassword(page: PageListItem) {
  promptStudioText({
    title: page.hasPassword ? `修改「${page.name}」的访问密码` : `设置「${page.name}」的访问密码`,
    placeholder: '输入访问密码',
    confirmPlaceholder: '再次输入以确认',
    secret: true,
    // 换行由 .studio-prompt__tip 的 white-space: pre-line 呈现（20261216-chenweihua）。
    // 第二段是必须说透的边界：口令只在前端校验，预览包本身仍含页内容，不是加密边界。
    // 不写出来，用户会以为设了密码内容就安全了。
    tip: '预览 / 运行时进入本页需先输入该密码。密码只保存摘要，无法找回，请自行记录。\n注意：口令只是前端「防误看」，不是真加密 —— 预览包本身仍含页内容，懂技术的人依旧能从网络响应里拿到数据。敏感内容请勿依赖此功能。'
  }).then(result => {
    if (result.mismatch) {
      errorText.value = '两次输入的密码不一致，请重试';
      return;
    }
    if (result.value === null) return;
    if (!result.value) {
      errorText.value = '访问密码不能为空，可在右键菜单中选择「清除访问密码」';
      return;
    }
    errorText.value = '';
    setPagePassword(page.id, result.value);
    // 落完再提醒一次：弹窗里的说明会被划走，设置成功的这一刻才是「以为已经保护好了」的心理节点。
    // 走 window.$message（全局消息），不占用面板内那行 errorText —— 它只表达失败，且会被别处清空。
    window.$message?.warning('口令已设置：仅前端防误看，不是真加密');
  });
}

function onAction(id: PageActionId, pageId: string) {
  const page = pages.value.find(item => item.id === pageId);
  if (!page) return;
  errorText.value = '';
  if (id === 'duplicate') {
    duplicatePage(pageId).catch(() => undefined);
    return;
  }
  if (id === 'rename') {
    startRename(pageId, page.name);
    return;
  }
  if (id === 'toggle-hidden') {
    setPageHidden(pageId, !page.hidden);
    return;
  }
  if (id === 'toggle-locked') {
    setPageLocked(pageId, !page.locked);
    return;
  }
  if (id === 'set-password') {
    askPagePassword(page);
    return;
  }
  confirmStudioDanger({
    title: '清除访问密码',
    content: `确定清除「${page.name}」的访问密码？清除后预览 / 运行可直接进入。`
  }).then(ok => {
    if (ok) clearPagePassword(pageId);
  });
}

defineExpose({ onCreate, toggleSearch, creating });
</script>

<template>
  <div class="studio-nav__sub">
    <div v-if="searchOpen" class="studio-nav__search">
      <input
        v-model="search"
        type="search"
        class="studio-nav__search-input"
        placeholder="搜索页面"
        aria-label="搜索页面"
      />
    </div>
    <ul class="studio-nav__list" role="list">
      <li
        v-for="(page, index) in filtered"
        :key="page.id"
        class="studio-nav__row"
        :class="{ 'is-active': page.id === currentPageId, 'is-muted': page.hidden }"
        title="右键查看更多操作"
        @click="switchPage(page.id)"
        @dblclick.stop="startRename(page.id, page.name)"
        @contextmenu="onContextmenu($event, page)"
      >
        <span class="studio-nav__row-index">{{ index + 1 }}</span>
        <input
          v-if="editingId === page.id"
          ref="editInput"
          v-model="editName"
          class="studio-nav__rename"
          @click.stop
          @keydown.enter.prevent="commitRename"
          @keydown.esc.prevent="editingId = null"
          @blur="commitRename"
        />
        <span v-else class="studio-nav__row-name">{{ page.name }}</span>
        <span v-if="page.hidden" class="studio-nav__row-flag i-lucide-eye-off" title="已隐藏：预览 / 运行不可进入" />
        <span v-if="page.locked" class="studio-nav__row-flag i-lucide-lock" title="已锁定：本页不可编辑" />
        <span v-if="page.hasPassword" class="studio-nav__row-flag i-lucide-key-round" title="进入需访问密码" />
        <span v-if="page.id === currentPageId" class="studio-nav__dot" />
        <div class="studio-nav__row-ops" @click.stop>
          <button type="button" class="studio-icon-btn" title="上移" @click="move(page.id, -1)">
            <span class="i-lucide-chevron-up" />
          </button>
          <button type="button" class="studio-icon-btn" title="下移" @click="move(page.id, 1)">
            <span class="i-lucide-chevron-down" />
          </button>
          <button
            type="button"
            class="studio-icon-btn"
            title="删除页面"
            :disabled="pages.length <= 1"
            @click="onDelete(page.id)"
          >
            <span class="i-lucide-trash-2" />
          </button>
        </div>
      </li>
      <li v-if="filtered.length === 0" class="studio-panel__empty">暂无页面</li>
    </ul>
    <p v-if="errorText" class="studio-panel__empty" role="alert">{{ errorText }}</p>
    <PageActionMenu ref="actionMenu" @command="onAction" />
  </div>
</template>

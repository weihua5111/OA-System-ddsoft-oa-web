<script setup lang="ts">
// 20261127-chenweihua：PM 子系统顶栏（全局搜索 + 面包屑 + 主题/明暗图标钮 + 用户头像）。
// 依赖：主系统 UserAvatar 与 theme store（与主系统共用主题状态）。
// 被依赖：pm-shell.vue。只上抛 openTheme，主题抽屉的开关权仍归外壳。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { pmSearchApi } from '@/service/api/pm';
import { useThemeStore } from '@/store/modules/theme';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import type { PmSearchHit } from '@/types/api/pm';
import UserAvatar from '@/layouts/modules/global-header/components/user-avatar.vue';
import SidebarCollapseToggle from '@/components/common/sidebar-collapse-toggle.vue';
import {
  CHANGE_STATUS_LABEL,
  ISSUE_STATUS_LABEL,
  MILESTONE_STATUS_LABEL,
  PROJECT_STATUS_LABEL,
  RISK_STATUS_LABEL,
  TASK_CATEGORY_LABEL,
  WORKLOG_STATUS_LABEL
} from '@/views/pm/index/components/pmData';

defineProps<{ title: string }>();
const emit = defineEmits<{ (e: 'openTheme'): void }>();
/** 20261228-chenweihua：与 PmSidebar 共享收起状态，按钮内联放在顶栏面包屑左侧 */
const sideCollapsed = useSidebarCollapsed('pm');
const modalStyle = { width: '560px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到

const themeStore = useThemeStore();
const router = useRouter();

/* 全局搜索（Ctrl/⌘+K） */
const HIT_META: Record<string, { label: string; tab: string }> = {
  project: { label: '项目', tab: 'overview' },
  task: { label: '任务', tab: 'tasks' },
  risk: { label: '风险', tab: 'risks' },
  issue: { label: '问题', tab: 'issues' },
  change: { label: '变更', tab: 'changes' },
  document: { label: '文档', tab: 'docs' },
  doc: { label: '文档', tab: 'docs' },
  worklog: { label: '工时', tab: 'worklogs' },
  milestone: { label: '里程碑', tab: 'milestones' }
};

const searchShow = ref(false);
const keyword = ref('');
const searching = ref(false);
const searchFailed = ref(false);

/**
 * 20261128-chenweihua：标题高亮由服务端转义后返回（PmSearchApplicationService.highlight），
 * 兜底路径必须自行转义——直接把原文塞进 v-html 等于给标题开了 XSS 入口。
 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function titleHtmlOf(hit: PmSearchHit): string {
  return hit.titleHtml || escapeHtml(hit.title);
}
const hits = ref<PmSearchHit[]>([]);
const total = ref(0);
// 用的是 window.setTimeout，返回值是 number（NodeJS.Timeout 是 node 环境的重载）
let searchTimer: number | undefined;

async function runSearch() {
  const kw = keyword.value.trim();
  if (!kw) {
    hits.value = [];
    total.value = 0;
    searchFailed.value = false;
    return;
  }
  searching.value = true;
  searchFailed.value = false;
  try {
    const data = await pmSearchApi.search(kw, { pageNum: 1, pageSize: 20 });
    hits.value = data?.rows || [];
    total.value = Number(data?.total ?? 0);
  } catch {
    searchFailed.value = true;
    hits.value = [];
    total.value = 0;
  } finally {
    searching.value = false;
  }
}

watch(keyword, () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(runSearch, 220);
});

function openSearch() {
  searchShow.value = true;
}

function closeSearch() {
  searchShow.value = false;
}

function hitRoute(hit: PmSearchHit): string | null {
  const meta = HIT_META[hit.type];
  if (!meta) return null;
  if (hit.type === 'project') return `/pm/projects/detail/${hit.id}?tab=overview`;
  return hit.projectId ? `/pm/projects/detail/${hit.projectId}?tab=${meta.tab}` : null;
}

/** 后端 subtitle 形如「编号 · 状态枚举」，状态按类型翻成中文，禁止枚举直出 */
const STATUS_LABEL: Record<string, Record<string, string>> = {
  project: PROJECT_STATUS_LABEL,
  task: TASK_CATEGORY_LABEL,
  risk: RISK_STATUS_LABEL,
  issue: ISSUE_STATUS_LABEL,
  change: CHANGE_STATUS_LABEL,
  worklog: WORKLOG_STATUS_LABEL,
  milestone: MILESTONE_STATUS_LABEL
};

function hitSubtitle(hit: PmSearchHit): string {
  const s = hit.subtitle || '';
  const idx = s.lastIndexOf(' · ');
  if (idx < 0) return s;
  const status = s.slice(idx + 3);
  const label = STATUS_LABEL[hit.type]?.[status];
  return label ? `${s.slice(0, idx + 3)}${label}` : s;
}

function openHit(hit: PmSearchHit) {
  const target = hitRoute(hit);
  if (!target) return;
  searchShow.value = false;
  keyword.value = '';
  hits.value = [];
  router.push(target);
}

function onKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    searchShow.value = true;
  }
}

const resultText = computed(() => {
  if (!keyword.value.trim()) return '输入关键字搜索项目、任务、风险、问题与文档';
  if (searching.value) return '搜索中…';
  return `共匹配 ${total.value} 条，最多展示 20 条`;
});

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  window.clearTimeout(searchTimer);
});
</script>

<template>
  <header class="pm-top">
    <SidebarCollapseToggle
      inline
      :collapsed="sideCollapsed"
      label="项目管理导航"
      @toggle="sideCollapsed = !sideCollapsed"
    />
    <div class="crumb">
      <span class="crumb-root">项目管理</span>
      <span class="crumb-sep">/</span>
      <span class="crumb-cur">{{ title }}</span>
    </div>

    <button type="button" class="search-trigger" title="全局搜索（Ctrl/⌘ + K）" @click="openSearch">
      <svg
        viewBox="0 0 24 24"
        width="15"
        height="15"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <span class="search-text">搜索项目 / 任务 / 风险…</span>
      <kbd class="search-kbd">Ctrl K</kbd>
    </button>

    <div class="actions">
      <button class="icon-btn" title="主题设置（与主系统共用）" @click="emit('openTheme')">
        <svg
          viewBox="0 0 24 24"
          width="17"
          height="17"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path
            d="M12 22a10 10 0 1 1 10-10c0 2-2 3-4 3h-2a2 2 0 0 0-2 2c0 1 1 1 1 2s-1 3-3 3M7.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2M12 7.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2M16.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2"
          />
        </svg>
      </button>
      <button
        class="icon-btn"
        :title="themeStore.darkMode ? '切换浅色' : '切换深色'"
        @click="themeStore.toggleThemeScheme()"
      >
        <svg
          viewBox="0 0 24 24"
          width="17"
          height="17"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path
            v-if="themeStore.darkMode"
            d="M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
          />
          <path v-else d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79" />
        </svg>
      </button>

      <!-- 回主系统走头像下拉（与 /crm、/crms 顶栏一致），不再单放「返回」按钮 -->
      <div class="avatar">
        <UserAvatar />
      </div>
    </div>

    <NModal
      v-model:show="searchShow"
      preset="card"
      :style="modalStyle"
      title="全局搜索"
      :bordered="false"
      class="search-modal"
      @after-leave="keyword = ''"
    >
      <NInput
        v-model:value="keyword"
        placeholder="输入项目、任务、风险、问题或文档关键字"
        clearable
        size="large"
        autofocus
        @keyup.esc="closeSearch"
      >
        <template #prefix>
          <NIcon :size="16">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </NIcon>
        </template>
      </NInput>
      <div class="search-hint">{{ resultText }}</div>

      <NSpin :show="searching" size="small">
        <NAlert v-if="searchFailed" type="error" title="搜索失败，请稍后重试" />
        <NEmpty v-else-if="!hits.length && keyword.trim() && !searching" description="未找到匹配结果，试试其他关键字" />
        <ul v-else class="hit-list">
          <li v-for="hit in hits" :key="`${hit.type}-${hit.id}`">
            <button type="button" class="hit" @click="openHit(hit)">
              <span class="hit-type">{{ HIT_META[hit.type]?.label || hit.type }}</span>
              <span class="hit-body">
                <!-- 服务端已转义关键词高亮，前端再过一次白名单（标题可能来自导入数据） -->
                <span class="hit-title" v-html="sanitizeRichTextHtml(titleHtmlOf(hit))" />
                <span v-if="hit.subtitle" class="hit-sub">{{ hitSubtitle(hit) }}</span>
              </span>
              <span class="hit-enter">打开</span>
            </button>
          </li>
        </ul>
      </NSpin>
    </NModal>
  </header>
</template>

<style>
/* 弹层被 teleport 到 body，宽度规则放全局块；类名已带模块前缀避免外泄 */
.search-modal {
  width: 620px;
  max-width: calc(100vw - 32px);
}
</style>

<style scoped>
.pm-top {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 52px;
  padding: 0 16px;
  background: var(--pv-surface);
  border-bottom: 1px solid var(--pv-border-soft);
}

.crumb {
  display: flex;
  flex: 0 1 auto;
  /* 20261228-chenweihua：顶栏左侧新增收起按钮后，面包屑用 auto 间距吸收剩余空间，让搜索框与右侧操作区仍靠右 */
  margin-right: auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  color: var(--pv-muted);
  white-space: nowrap;
}

.crumb-root,
.crumb-sep {
  flex: 0 0 auto;
}

.crumb-cur {
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  color: var(--pv-text);
  text-overflow: ellipsis;
}

.search-trigger {
  display: flex;
  flex: 1 1 220px;
  align-items: center;
  gap: 8px;
  max-width: 320px;
  height: 32px;
  /* 20261228-chenweihua：剩余空间已由 .crumb 的 margin-right:auto 吸收，此处不能再留 auto，否则两个 auto 会平分空隙把搜索框顶偏 */
  padding: 0 8px 0 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
  color: var(--pv-muted);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background-color 0.15s,
    color 0.15s;
}

.search-trigger:hover {
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
  color: var(--pv-text-2);
}

.search-text {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.search-kbd {
  flex: 0 0 auto;
  padding: 1px 5px;
  border: 1px solid var(--pv-border);
  border-radius: 4px;
  background: var(--pv-surface);
  color: var(--pv-muted);
  font-family: inherit;
  font-size: 10px;
  line-height: 16px;
}

.search-hint {
  margin: 10px 0 6px;
  font-size: 12px;
  color: var(--pv-muted);
}

.hit-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 380px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

.hit {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.hit:hover {
  background: var(--pv-fill);
}

.hit-type {
  flex: 0 0 auto;
  min-width: 42px;
  padding: 2px 0;
  border-radius: 4px;
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-size: 11px;
  text-align: center;
}

.hit-body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
}

.hit-title {
  overflow: hidden;
  color: var(--pv-text);
  font-size: 13px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.hit-sub {
  overflow: hidden;
  color: var(--pv-muted);
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.hit-enter {
  flex: 0 0 auto;
  color: var(--pv-muted);
  font-size: 12px;
}

.actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
}

@media (max-width: 900px) {
  .search-trigger {
    flex: 0 0 32px;
    width: 32px;
    padding: 0;
    justify-content: center;
    max-width: none;
  }

  .search-text,
  .search-kbd {
    display: none;
  }
}

.icon-btn {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
  color: var(--pv-text-2);
  cursor: pointer;
  transition:
    border-color 0.15s,
    background-color 0.15s,
    color 0.15s;
}

.icon-btn:hover {
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
}

.avatar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  margin-left: 2px;
}
</style>

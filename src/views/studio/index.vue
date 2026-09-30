<script setup lang="ts">
/**
 * 20260916-chenweihua
 * Studio 首页：项目列表（新建 / 收藏 / 搜索 / 删除）。
 * 20260918-chenweihua: 对外口径统一称「项目」（非「文档」）；一张卡片 = 一个项目。
 * 打开编辑器：`/studio/editor/:projectId`，该实例内全部画布/页面均属此项目。
 *
 * 依赖：./repository（数据读写）、./core/message（失败文案收敛）、./route.ts（路径常量）、
 *       ./stores/prefs.ts（主题）、./styles/studio.css
 * 被依赖：无（由 customRoutes 的 studio_home 挂载，路径即 /studio）
 *
 * 约束：
 *   1. 排序交给后端：仓储实现固定按 update_time 倒序，前端不再二次排序 ——
 *      两边各排一次会在翻页时出现「顺序看起来对、但和总数对不上」的错觉。
 *   2. 搜索走服务端模糊匹配（后端 like project_name），因此必须防抖，
 *      否则每敲一个字符就是一次请求。
 *   3. 失败必须显示出来。后端表未建 / 未登录 / 网络异常时若只留一张空白页，
 *      现场无法区分「没有项目」与「接口挂了」—— 这两种情况的处置完全不同。
 */

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { toMessage } from './core/message';
import {
  LOCAL_DRAFT_BANNER,
  enterLocalDraftMode,
  isLocalDraftMode,
  isRetriableBackendError,
  studioStorageMode
} from './core/localDraftMode';
import { localDraftSyncState, startLocalDraftAutoSync } from './core/localDraftSync';
import { studioRepository } from './repository';
import type { StudioProjectRecord } from './repository';
import { STUDIO_TITLE, studioEditorPath } from './route';
import PreferenceConflictBanner from './components/PreferenceConflictBanner.vue';
import { usePrefsStore } from './stores';
import './styles/studio.css';

defineOptions({ name: 'StudioHome' });

const router = useRouter();
const prefs = usePrefsStore();
const { resolvedTheme } = storeToRefs(prefs);

/** 每页条数。取 24：常见桌面宽度下一屏能放 4×3 卡片，翻页次数最少 */
const PAGE_SIZE = 24;
/** 搜索防抖。300ms 是「输入停顿」与「响应及时」的常见折中 */
const SEARCH_DEBOUNCE_MS = 300;

// ============================================================
// 列表状态
// ============================================================

const records = ref<StudioProjectRecord[]>([]);
const total = ref(0);
const pageNum = ref(1);
const loading = ref(false);
/** 失败原因直接展示给用户，不吞进控制台 */
const errorText = ref('');
/** 当前列表页各项目的页面数（台账 1.1.4）；键为 projectId */
const pageCountByProject = ref<Record<string, number>>({});

const keyword = ref('');
const starredOnly = ref(false);

/** 正在新建：显示内联表单。用内联而不是弹窗，省掉一层遮罩与焦点管理 */
const creating = ref(false);
const newName = ref('');
const submitting = ref(false);

/** 待确认删除的项目 id。二次确认做在卡片内，避免依赖全局弹窗组件 */
const pendingDeleteId = ref('');

let searchTimer: ReturnType<typeof setTimeout> | null = null;

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)));
const isEmpty = computed(() => !loading.value && !errorText.value && records.value.length === 0);
/** 是否处于筛选态，用于区分「一个项目都没有」与「筛选后为空」两种空列表文案 */
const filtered = computed(() => Boolean(keyword.value.trim() || starredOnly.value));
/** 本地草稿模式横幅（P1-T27-08） */
const localDraftMode = computed(() => studioStorageMode.value === 'local');
/** 本地草稿上推进度（同步中 / 成功 / 失败）；idle 不占位 20260929-chenweihua */
const syncStatus = computed(() => localDraftSyncState.value.status);
const syncText = computed(() => localDraftSyncState.value.text);
/**
 * 同步状态行配色：进行中沿用草稿横幅的琥珀底（此时确实还在本地），
 * 成功必须换成绿色 —— 用琥珀底报「已切回在线模式」会被当成又一次警告。
 * 20260929-chenweihua
 */
const syncClass = computed(() => {
  if (syncStatus.value === 'success') return 'studio-home__sync-ok';
  return syncStatus.value === 'error' ? 'studio-home__error' : 'studio-home__local-draft';
});

// ============================================================
// 数据
// ============================================================

async function load(options?: { allowLocalFallback?: boolean }) {
  loading.value = true;
  errorText.value = '';
  try {
    const result = await studioRepository.listProjects({
      pageNum: pageNum.value,
      pageSize: PAGE_SIZE,
      // 空字符串会被后端当作有效过滤值，因此必须传 undefined 而不是 ''
      projectName: keyword.value.trim() || undefined,
      // 融合口径：不再按类型筛选。projectType 后端仍保留该列，但前端不暴露筛选入口
      starred: starredOnly.value ? '1' : undefined
    });
    records.value = result.rows;
    total.value = result.total;
    // 页数并行拉：列表不带冗余字段，避免拖慢 listProjects；失败单项记 0 不挡列表
    const countEntries = await Promise.all(
      result.rows.map(async row => {
        try {
          const n = await studioRepository.countProjectPages(row.id);
          return [row.id, n] as const;
        } catch {
          return [row.id, 0] as const;
        }
      })
    );
    pageCountByProject.value = Object.fromEntries(countEntries);
    // 删掉本页最后一条后页码可能越界，回退一页重查，避免停在空白页
    if (records.value.length === 0 && pageNum.value > 1) {
      pageNum.value -= 1;
      await load({ allowLocalFallback: false });
    }
  } catch (error) {
    if (options?.allowLocalFallback !== false && !isLocalDraftMode() && isRetriableBackendError(error)) {
      enterLocalDraftMode();
      loading.value = false;
      await load({ allowLocalFallback: false });
      return;
    }
    records.value = [];
    total.value = 0;
    pageCountByProject.value = {};
    errorText.value = toMessage(error, '加载项目列表失败');
  } finally {
    loading.value = false;
  }
}

/** 条件变化一律回到第一页：停在第 3 页换筛选条件，结果大概率是空的 */
function reloadFromFirstPage() {
  pageNum.value = 1;
  pendingDeleteId.value = '';
  load();
}

/** 搜索输入防抖。用「每次输入重置计时器」的写法，停顿满 300ms 才发请求 */
function handleKeywordInput() {
  if (searchTimer !== null) clearTimeout(searchTimer);
  searchTimer = setTimeout(reloadFromFirstPage, SEARCH_DEBOUNCE_MS);
}

/** 「只看收藏」开关。写成方法而不是模板内联多语句，便于后续加埋点或校验 */
function toggleStarredOnly() {
  starredOnly.value = !starredOnly.value;
  reloadFromFirstPage();
}

function openProject(record: StudioProjectRecord) {
  router.push(studioEditorPath(record.id));
}

// ============================================================
// 新建
// ============================================================

function openCreateForm() {
  creating.value = true;
  newName.value = `未命名项目 ${new Date().toLocaleDateString()}`;
}

function cancelCreate() {
  creating.value = false;
  submitting.value = false;
}

async function submitCreate() {
  const name = newName.value.trim();
  if (!name || submitting.value) return;
  submitting.value = true;
  errorText.value = '';
  try {
    // 融合口径：设计 / 原型 / 白板是同一个工具，新建不再让用户选类型。
    // 后端 projectType 列仍必填，统一以 design 落库（仅作「起始倾向」，不做能力限制）。
    const newId = await studioRepository.createProject({ projectName: name, projectType: 'design' });
    creating.value = false;
    // 直接进入编辑器：新建之后必然要继续编辑，让用户再点一次卡片是多余的一步
    router.push(studioEditorPath(newId));
  } catch (error) {
    if (!isLocalDraftMode() && isRetriableBackendError(error)) {
      enterLocalDraftMode();
      try {
        const newId = await studioRepository.createProject({ projectName: name, projectType: 'design' });
        creating.value = false;
        router.push(studioEditorPath(newId));
        return;
      } catch (localError) {
        errorText.value = toMessage(localError, '新建项目失败');
        return;
      }
    }
    errorText.value = toMessage(error, '新建项目失败');
  } finally {
    submitting.value = false;
  }
}

// ============================================================
// 收藏 / 删除
// ============================================================

async function toggleStar(record: StudioProjectRecord) {
  const next = record.starred === '1' ? '0' : '1';
  // 先本地翻转让点击立刻有反馈；失败时再翻回来，不留一个「看起来成功」的假状态
  record.starred = next;
  try {
    await studioRepository.toggleProjectStar(record.id, next);
    // 只看收藏时取消收藏，这条就不该继续留在列表里
    if (starredOnly.value) reloadFromFirstPage();
  } catch (error) {
    record.starred = next === '1' ? '0' : '1';
    errorText.value = toMessage(error, '更新收藏状态失败');
  }
}

async function confirmDelete(record: StudioProjectRecord) {
  if (pendingDeleteId.value !== record.id) {
    // 第一次点击只是把按钮换成确认态，避免误删
    pendingDeleteId.value = record.id;
    return;
  }
  pendingDeleteId.value = '';
  errorText.value = '';
  try {
    await studioRepository.deleteProjects([record.id]);
    // 删完重新拉列表而不是本地 splice：后端会顺带清理页面快照与版本，
    // 本地移除只能改「总数-1」，拿不到其余变化，容易和下次刷新对不上
    load();
  } catch (error) {
    errorText.value = toMessage(error, '删除项目失败');
  }
}

function goPrevPage() {
  if (pageNum.value <= 1) return;
  pageNum.value -= 1;
  load();
}

function goNextPage() {
  if (pageNum.value >= pageCount.value) return;
  pageNum.value += 1;
  load();
}

// ============================================================
// 生命周期
// ============================================================

/**
 * 本地草稿上推（20260929-chenweihua）：
 * 后端恢复后自动把本地库整体推到服务器，推完切回在线模式，这里重新拉一次列表
 * —— 服务器上那份是全新项目（新 id），不重拉就还是本地旧数据，用户会以为没同步成功。
 */
watch(
  () => localDraftSyncState.value.status,
  status => {
    if (status === 'success') load();
  }
);

onMounted(() => {
  startLocalDraftAutoSync();
  load();
  // 20260930-性能优化：首页空闲时预热编辑器 chunk，点击项目进入编辑器时免首屏加载。
  // 仅 import 编辑器入口（拉取其静态依赖），不触发其内部 defineAsyncComponent 的浮层/白板引擎，
  // 因此与 editor/index.vue 的按需懒加载互不冲突。纯后台预热，不影响首页渲染与功能。
  const ric = window.requestIdleCallback;
  // 后台预热不可因 chunk 缺失而报未捕获 rejection，显式 catch 兜底
  if (typeof ric === 'function') {
    ric(
      () => {
        import('@/views/studio/editor/index.vue').catch(() => undefined);
      },
      { timeout: 3000 }
    );
  } else {
    setTimeout(() => {
      import('@/views/studio/editor/index.vue').catch(() => undefined);
    }, 2000);
  }
});

onBeforeUnmount(() => {
  if (searchTimer !== null) clearTimeout(searchTimer);
});
</script>

<template>
  <div class="studio-home" :data-theme="resolvedTheme">
    <header class="studio-home__bar">
      <div class="studio-home__brand">
        <span class="studio-home__logo i-lucide-pen-tool" />
        <span class="studio-home__title">{{ STUDIO_TITLE }}</span>
      </div>

      <div class="studio-home__filters">
        <label class="studio-home__search">
          <span class="i-lucide-search" />
          <input v-model="keyword" type="search" placeholder="搜索项目名称" @input="handleKeywordInput" />
        </label>

        <button class="studio-text-btn" :class="{ 'is-active': starredOnly }" type="button" @click="toggleStarredOnly">
          只看收藏
        </button>
      </div>

      <button v-if="!creating" class="studio-text-btn is-primary" type="button" @click="openCreateForm">
        <span class="i-lucide-plus" />
        新建项目
      </button>
    </header>

    <form v-if="creating" class="studio-home__create" @submit.prevent="submitCreate">
      <input v-model="newName" class="studio-home__create-name" type="text" placeholder="项目名称" />
      <button class="studio-text-btn is-primary" type="submit" :disabled="submitting || !newName.trim()">
        {{ submitting ? '创建中…' : '创建' }}
      </button>
      <button class="studio-text-btn" type="button" @click="cancelCreate">取消</button>
    </form>

    <p v-if="localDraftMode" class="studio-home__local-draft" role="status">
      <span class="i-lucide-hard-drive" />
      {{ LOCAL_DRAFT_BANNER }}
    </p>

    <!-- 本地草稿上推进度：同步中 / 成功 / 失败都在这里回话（20260929-chenweihua） -->
    <p v-if="syncStatus !== 'idle'" :class="syncClass" role="status">
      <span :class="syncStatus === 'syncing' ? 'studio-spin i-lucide-loader-circle' : 'i-lucide-refresh-cw'" />
      {{ syncText }}
    </p>

    <!-- 偏好同步冲突：本机未同步值与后台不同，交用户选择（20260930-chenweihua 文档 35 §8.1） -->
    <PreferenceConflictBanner />

    <p v-if="errorText" class="studio-home__error">
      <span class="i-lucide-triangle-alert" />
      {{ errorText }}
    </p>

    <div class="studio-home__list">
      <p v-if="loading" class="studio-home__hint">加载中…</p>

      <p v-else-if="isEmpty" class="studio-home__hint">
        {{ filtered ? '没有符合条件的项目' : '还没有项目，点右上角新建一个' }}
      </p>

      <ul v-else class="studio-home__grid">
        <li v-for="record in records" :key="record.id" class="studio-card">
          <button class="studio-card__cover" type="button" @click="openProject(record)">
            <img v-if="record.coverUrl" :src="record.coverUrl" :alt="record.projectName" />
            <span v-else class="studio-card__cover-empty i-lucide-layout-template" />
          </button>

          <div class="studio-card__meta">
            <button class="studio-card__name" type="button" :title="record.projectName" @click="openProject(record)">
              {{ record.projectName }}
            </button>
            <span class="studio-card__pages">{{ pageCountByProject[record.id] ?? 0 }} 页</span>
          </div>

          <div class="studio-card__foot">
            <span class="studio-card__time">{{ record.updateTime }}</span>

            <button
              class="studio-icon-btn"
              :class="{ 'is-active': record.starred === '1' }"
              type="button"
              :title="record.starred === '1' ? '取消收藏' : '收藏'"
              @click="toggleStar(record)"
            >
              <span class="i-lucide-star" />
            </button>

            <button
              class="studio-icon-btn"
              :class="{ 'is-danger': pendingDeleteId === record.id }"
              type="button"
              :title="pendingDeleteId === record.id ? '再点一次确认删除' : '删除'"
              @click="confirmDelete(record)"
            >
              <span :class="pendingDeleteId === record.id ? 'i-lucide-check' : 'i-lucide-trash-2'" />
            </button>
          </div>
        </li>
      </ul>
    </div>

    <footer class="studio-home__pager">
      <span>共 {{ total }} 个项目 · 按最近更新排序</span>
      <span class="studio-home__pager-actions">
        <button class="studio-text-btn" type="button" :disabled="pageNum <= 1" @click="goPrevPage">上一页</button>
        <span class="studio-home__pager-index">{{ pageNum }} / {{ pageCount }}</span>
        <button class="studio-text-btn" type="button" :disabled="pageNum >= pageCount" @click="goNextPage">
          下一页
        </button>
      </span>
    </footer>
  </div>
</template>

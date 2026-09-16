<script setup lang="ts">
/**
 * 20260916-chenweihua
 * Studio 首页：文档列表（新建 / 收藏 / 搜索 / 删除）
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
 *      现场无法区分「没有文档」与「接口挂了」—— 这两种情况的处置完全不同。
 */

import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { toMessage } from './core/message';
import { studioRepository } from './repository';
import type { StudioProjectRecord, StudioProjectType } from './repository';
import { STUDIO_TITLE, studioEditorPath } from './route';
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

const TYPE_OPTIONS: { value: StudioProjectType | ''; label: string }[] = [
  { value: '', label: '全部类型' },
  { value: 'design', label: '设计' },
  { value: 'proto', label: '原型' },
  { value: 'whiteboard', label: '白板' }
];

const TYPE_LABELS: Record<StudioProjectType, string> = {
  design: '设计',
  proto: '原型',
  whiteboard: '白板'
};

// ============================================================
// 列表状态
// ============================================================

const records = ref<StudioProjectRecord[]>([]);
const total = ref(0);
const pageNum = ref(1);
const loading = ref(false);
/** 失败原因直接展示给用户，不吞进控制台 */
const errorText = ref('');

const keyword = ref('');
const typeFilter = ref<StudioProjectType | ''>('');
const starredOnly = ref(false);

/** 正在新建：显示内联表单。用内联而不是弹窗，省掉一层遮罩与焦点管理 */
const creating = ref(false);
const newName = ref('');
const newType = ref<StudioProjectType>('design');
const submitting = ref(false);

/** 待确认删除的项目 id。二次确认做在卡片内，避免依赖全局弹窗组件 */
const pendingDeleteId = ref('');

let searchTimer: ReturnType<typeof setTimeout> | null = null;

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)));
const isEmpty = computed(() => !loading.value && !errorText.value && records.value.length === 0);
/** 是否处于筛选态，用于区分「一个文档都没有」与「筛选后为空」两种空列表文案 */
const filtered = computed(() => Boolean(keyword.value.trim() || typeFilter.value || starredOnly.value));

// ============================================================
// 数据
// ============================================================

async function load() {
  loading.value = true;
  errorText.value = '';
  try {
    const result = await studioRepository.listProjects({
      pageNum: pageNum.value,
      pageSize: PAGE_SIZE,
      // 空字符串会被后端当作有效过滤值，因此必须传 undefined 而不是 ''
      projectName: keyword.value.trim() || undefined,
      projectType: typeFilter.value || undefined,
      starred: starredOnly.value ? '1' : undefined
    });
    records.value = result.rows;
    total.value = result.total;
    // 删掉本页最后一条后页码可能越界，回退一页重查，避免停在空白页
    if (records.value.length === 0 && pageNum.value > 1) {
      pageNum.value -= 1;
      await load();
    }
  } catch (error) {
    records.value = [];
    total.value = 0;
    errorText.value = toMessage(error, '加载文档列表失败');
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
  newType.value = 'design';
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
    const newId = await studioRepository.createProject({ projectName: name, projectType: newType.value });
    creating.value = false;
    // 直接进入编辑器：新建之后必然要继续编辑，让用户再点一次卡片是多余的一步
    router.push(studioEditorPath(newId));
  } catch (error) {
    errorText.value = toMessage(error, '新建文档失败');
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
    errorText.value = toMessage(error, '删除文档失败');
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

onMounted(load);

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
          <input v-model="keyword" type="search" placeholder="搜索文档名称" @input="handleKeywordInput" />
        </label>

        <select v-model="typeFilter" class="studio-home__select" @change="reloadFromFirstPage">
          <option v-for="option in TYPE_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>

        <button class="studio-text-btn" :class="{ 'is-active': starredOnly }" type="button" @click="toggleStarredOnly">
          只看收藏
        </button>
      </div>

      <button v-if="!creating" class="studio-text-btn is-primary" type="button" @click="openCreateForm">
        <span class="i-lucide-plus" />
        新建文档
      </button>
    </header>

    <form v-if="creating" class="studio-home__create" @submit.prevent="submitCreate">
      <input v-model="newName" class="studio-home__create-name" type="text" placeholder="文档名称" />
      <select v-model="newType" class="studio-home__select">
        <option v-for="option in TYPE_OPTIONS.slice(1)" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
      <button class="studio-text-btn is-primary" type="submit" :disabled="submitting || !newName.trim()">
        {{ submitting ? '创建中…' : '创建' }}
      </button>
      <button class="studio-text-btn" type="button" @click="cancelCreate">取消</button>
    </form>

    <p v-if="errorText" class="studio-home__error">
      <span class="i-lucide-triangle-alert" />
      {{ errorText }}
    </p>

    <div class="studio-home__list">
      <p v-if="loading" class="studio-home__hint">加载中…</p>

      <p v-else-if="isEmpty" class="studio-home__hint">
        {{ filtered ? '没有符合条件的文档' : '还没有文档，点右上角新建一个' }}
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
            <span class="studio-card__type">{{ TYPE_LABELS[record.projectType] ?? record.projectType }}</span>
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
      <span>共 {{ total }} 个文档 · 按最近更新排序</span>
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

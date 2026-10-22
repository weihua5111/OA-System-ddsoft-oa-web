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
 *   4. 收藏 / 删除是一秒钟的事，成败都用提示条回话（顶部横幅在列表滚下去时看不见）。
 *      20261002-chenweihua
 */

import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { toMessage } from './core/message';
import { notify } from './core/toast';
import { coverArtFor } from './core/coverArt';
import { studioRepository } from './repository';
import type { StudioProjectRecord } from './repository';
import { STUDIO_TITLE, studioEditorPath } from './route';
import ConfirmDialog from './components/ConfirmDialog.vue';
import ToastHost from './components/ToastHost.vue';
import { usePrefsStore } from './stores';
// 20261022-chenweihua：列表页此前完全没有订阅深浅色来源，
// systemDark 恒为初始值 false ⇒ 即使 OA 后台已是暗色，Studio 列表页也恒为白底。
// 这里接入宿主应用主题跟随（auto 时跟随 OA 当前外观），理由见 useHostTheme.ts。
import { useHostTheme } from './composables/useHostTheme';
import './styles/studio.css';

defineOptions({ name: 'StudioHome' });

const router = useRouter();
const prefs = usePrefsStore();
const { resolvedTheme } = storeToRefs(prefs);
// 20261022-chenweihua：跟随 OA 应用的深浅色（Studio 自身偏好为 auto 时生效）
useHostTheme();

/** 每页条数。取 24：常见桌面宽度下一屏能放 4×3 卡片，翻页次数最少 */
const PAGE_SIZE = 24;
/** 搜索防抖。300ms 是「输入停顿」与「响应及时」的常见折中 */
const SEARCH_DEBOUNCE_MS = 300;
/** 骨架屏张数。铺满常见桌面首屏即可 —— 铺满整页反而让等待显得更长 */
const SKELETON_COUNT = 8;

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
const starredOnly = ref(false);

/** 正在新建：显示内联表单。用内联而不是弹窗，省掉一层遮罩与焦点管理 */
const creating = ref(false);
const newName = ref('');
const submitting = ref(false);

/** 待确认删除的项目；为空表示确认框没开 */
const deleteTarget = ref<StudioProjectRecord | null>(null);
/** 删除请求进行中：确认框按钮转「处理中」，避免连点发出多次删除 */
const deleting = ref(false);

let searchTimer: ReturnType<typeof setTimeout> | null = null;

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)));
const isEmpty = computed(() => !loading.value && !errorText.value && records.value.length === 0);
/** 是否处于筛选态，用于区分「一个项目都没有」与「筛选后为空」两种空列表文案 */
const filtered = computed(() => Boolean(keyword.value.trim() || starredOnly.value));
/**
 * 给屏幕阅读器的状态播报。
 * 不给列表区挂 aria-live：一页 24 张卡片会被逐条念出来，噪音盖过信息本身。
 * 这里只播报状态这一件事。
 */
const statusText = computed(() => {
  if (loading.value) return '正在加载项目列表';
  if (errorText.value) return `加载失败：${errorText.value}`;
  if (filtered.value && records.value.length === 0) return '没有符合条件的项目';
  return `已加载 ${total.value} 个项目`;
});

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
      // 融合口径：不再按类型筛选。projectType 后端仍保留该列，但前端不暴露筛选入口
      starred: starredOnly.value ? '1' : undefined
    });
    records.value = result.rows;
    total.value = result.total;
    // 页数随列表一起回来（20261002-chenweihua）：原先这里对每行再发一次 pageCount，
    // 一页 24 张卡就是 25 个请求；后端改成一次 GROUP BY 后这里一次都不用发
    // 删掉本页最后一条后页码可能越界，回退一页重查，避免停在空白页
    if (records.value.length === 0 && pageNum.value > 1) {
      pageNum.value -= 1;
      await load();
    }
  } catch (error) {
    // 失败如实报错，不再降级本地仓储（20261002）：后端挂掉时列表区显示错误，
    // 与「确实没有项目」区分开 —— 这两种情况的处置完全不同。
    records.value = [];
    total.value = 0;
    errorText.value = toMessage(error, '加载项目列表失败');
  } finally {
    loading.value = false;
  }
}

/** 条件变化一律回到第一页：停在第 3 页换筛选条件，结果大概率是空的 */
function reloadFromFirstPage() {
  pageNum.value = 1;
  deleteTarget.value = null;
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

/** 清空全部筛选条件。空态里直接给这个出口，省得用户自己逐个条件退出去 */
function resetFilters() {
  keyword.value = '';
  starredOnly.value = false;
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
    const newId = await studioRepository.createProject({
      projectName: name,
      projectType: 'design'
    });
    creating.value = false;
    // 直接进入编辑器：新建之后必然要继续编辑，让用户再点一次卡片是多余的一步
    router.push(studioEditorPath(newId));
  } catch (error) {
    // 后端不可达时如实报错，不落本地（20261002）—— 否则会凭空多出一条重名项目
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
    notify(next === '1' ? '已收藏' : '已取消收藏');
    // 只看收藏时取消收藏，这条就不该继续留在列表里
    if (starredOnly.value) reloadFromFirstPage();
  } catch (error) {
    record.starred = next === '1' ? '0' : '1';
    notify(toMessage(error, '更新收藏状态失败'), 'error');
  }
}

/**
 * 打开删除确认框。
 *
 * 20261002-chenweihua: 原先确认做在卡片按钮里（第一次点击把图标换成勾），
 * 但那个状态只体现在图标和 tooltip 上，点的人看到的还是「点了没反应」，
 * 于是把二次确认改成明确的弹窗。（这一条是用户 20261002 反馈的原话：
 * 「项目删除不了，同时（要）弹出确认框」）
 */
function openDeleteConfirm(record: StudioProjectRecord) {
  errorText.value = '';
  deleteTarget.value = record;
}

function closeDeleteConfirm() {
  deleteTarget.value = null;
}

/** 确认框里的「删除」：删成功后重新拉列表，失败如实提示并保留这条记录 */
async function confirmDelete() {
  const target = deleteTarget.value;
  if (!target || deleting.value) return;
  deleting.value = true;
  try {
    await studioRepository.deleteProjects([target.id]);
    // 先关确认框再提示：提示条与遮罩不在同一层，留着遮罩会把它压住
    deleteTarget.value = null;
    notify(`已删除「${target.projectName}」`);
    // 删完重新拉列表而不是本地 splice：后端会顺带清理页面快照与版本，
    // 本地移除只能改「总数-1」，拿不到其余变化，容易和下次刷新对不上
    await load();
  } catch (error) {
    deleteTarget.value = null;
    notify(toMessage(error, '删除项目失败'), 'error');
  } finally {
    deleting.value = false;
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

onMounted(() => {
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

    <!-- 20261009-chenweihua：偏好同步已改为强制后台优先，不再弹窗让用户选择 -->
    <p v-if="errorText" class="studio-home__error">
      <span class="i-lucide-triangle-alert" />
      {{ errorText }}
    </p>

    <!-- 状态播报只播报状态本身；列表区不挂 aria-live，否则 24 张卡片名会被逐条念出来 -->
    <p class="studio-sr-only" role="status" aria-live="polite">
      {{ statusText }}
    </p>

    <div class="studio-home__list">
      <!--
      三态互斥：骨架 / 空 / 有数据。骨架屏原先没有，加载中只留一行「加载中…」，
      首屏除那行字以外全是空的；编辑器那边早有 .studio-canvas__skeleton，
      这里沿用同一套呼吸动效。骨架是纯装饰，状态播报交给上面的 sr-only。
    -->
      <ul v-if="loading" class="studio-home__grid" aria-hidden="true">
        <li v-for="n in SKELETON_COUNT" :key="`skeleton-${n}`" class="studio-card studio-card--skeleton">
          <span class="studio-card__cover" />
          <div class="studio-card__meta">
            <span class="studio-skeleton-line is-long" />
          </div>
          <div class="studio-card__foot">
            <span class="studio-skeleton-line is-mid" />
          </div>
        </li>
      </ul>

      <!--
      空态直接给出口按钮。原先只有一句「点右上角新建一个」让人自己找按钮，
      筛选后为空更是只剩一句冷冰冰的话。
    -->
      <div v-else-if="isEmpty" class="studio-home__empty">
        <p class="studio-home__empty-title">
          {{ filtered ? '没有符合条件的项目' : '还没有项目' }}
        </p>
        <p class="studio-home__empty-sub">
          {{ filtered ? '换个关键词，或先清掉筛选条件' : '新建一个项目开始设计' }}
        </p>
        <button v-if="filtered" class="studio-text-btn" type="button" @click="resetFilters">清空筛选</button>
        <button v-else class="studio-text-btn is-primary" type="button" @click="openCreateForm">
          <span class="i-lucide-plus" />
          新建项目
        </button>
      </div>

      <ul v-else class="studio-home__grid">
        <li v-for="record in records" :key="record.id" class="studio-card">
          <!--
          封面与标题合成一个按钮：原先整张卡只有这两块可点，时间、页数、卡片留白
          全是死区，点了没反应很容易被当成卡了。收藏/删除留在 footer，是独立操作。
          button 内只有 img/span，没有嵌套交互元素。
        -->
          <button
            class="studio-card__body"
            type="button"
            :aria-label="`打开项目「${record.projectName}」`"
            @click="openProject(record)"
          >
            <span class="studio-card__cover">
              <!--
              coverUrl 有值就用真封面 —— 编辑器显式保存成功后会把画布渲成图上传并落库
              （core/coverCapture.ts + useDocumentSession.persistProjectCover）；
              尚未生成过封面的项目按 id 取一张固定占位图，避免一排卡片全是空的
            -->
              <img :src="record.coverUrl || coverArtFor(record.id)" alt="" />
            </span>
            <span class="studio-card__meta">
              <span class="studio-card__name">{{ record.projectName }}</span>
              <span class="studio-card__pages">{{ record.pageCount }} 页</span>
            </span>
          </button>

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

            <!-- 删除是危险动作：hover 时转红，和收藏区分开，不靠读 title 才知道会删东西 -->
            <button
              class="studio-icon-btn studio-icon-btn--danger"
              type="button"
              :title="`删除「${record.projectName}」`"
              @click="openDeleteConfirm(record)"
            >
              <span class="i-lucide-trash-2" />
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

    <!-- 删除确认：改成弹窗，不再用卡片内「再点一次」的隐式确认 -->
    <ConfirmDialog
      :open="deleteTarget !== null"
      title="删除项目"
      :message="`将删除「${deleteTarget?.projectName ?? ''}」及其全部画布、页面与版本，删除后无法在界面恢复。`"
      confirm-text="删除"
      danger
      :pending="deleting"
      @confirm="confirmDelete"
      @cancel="closeDeleteConfirm"
    />

    <ToastHost />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { NPagination, NSpin } from 'naive-ui';
import { fileManagerSearchAll } from '@/service/api/filemanager';
import DocCard from './components/DocCard.vue';
import FolderDetail from './components/FolderDetail.vue';
import TopNavBar from './components/TopNavBar.vue';
import { isFolderItem, toDocItem } from './doc-mapper';
import type { DocItem } from './mock/docs';
import { docList, examDocs, hotDocs, officeDocs, premiumDocs } from './mock/docs';

const route = useRoute();
const id = computed(() => String(route.params.id || ''));

/**
 * 20261112-chenweihua：路由 id 为纯数字时是「文件夹详情」。
 * 顶部菜单二级项点进来带的是文件管理器文件夹 ID（雪花 ID 为纯数字字符串），
 * 而分类页的 id 是中文分类名，两者天然可区分，不用新增路由。
 */
const folderId = computed(() => (/^\d+$/.test(id.value) ? id.value : ''));
/** 菜单名称由顶部菜单通过 query 带过来，作为文件夹详情侧栏标题 */
const folderName = computed(() => String(route.query.name || ''));

const tabMap: Record<string, string[]> = {
  中考专题: ['最新真题', '复习资料', '教案讲义'],
  高考专题: ['最新真题', '复习资料', '教案讲义'],
  师生必备: ['试卷习题', '教辅材料', '教案讲义'],
  资格考试: ['司法考试', '教师资格', '英语水平'],
  法律合同: ['租赁合同', '借条收据', '买卖合同'],
  考试真题: ['考试真题', '高考中考', '考研考公', '资格考试'],
  职场办公: ['职场办公', '活动方案', '分析报告', '人事行政'],
  行业资料: ['全部', '标准规范', '报告模板'],
  all: ['综合搜索']
};

const tabs = computed(() => tabMap[id.value] ?? ['全部']);
const activeTab = ref(tabs.value[0]);

const pool = computed(() => {
  if (['考试真题', '高考中考', '考研考公', '资格考试'].includes(id.value)) return examDocs;
  if (['职场办公', '活动方案', '分析报告', '人事行政'].includes(id.value)) return officeDocs;
  if (['行业资料'].includes(id.value)) return premiumDocs;
  if (['中考专题', '高考专题', '师生必备'].includes(id.value)) return [...examDocs, ...hotDocs];
  return docList;
});

const pageTitle = computed(() => id.value);
const sortBy = ref<'new' | 'hot'>('new');

// ==================== 顶栏搜索（真实接口） ====================

/**
 * 20261114-chenweihua：顶栏搜索落点 = /help-docs/category/all?q=关键词。
 *
 * <p>此前这个分支和别的分类一样只渲染 mock 文档，q 从头到尾没被读过 —— 搜什么都是同一批假数据。
 * 现在改走文件管理器的全局搜索接口（后端已按 userId 做权限过滤），结果、总数、分页全部真实。
 * 其余分类 id 的展示逻辑不动。</p>
 */
const keyword = computed(() => String(route.query.q ?? '').trim());
const isSearch = computed(() => id.value === 'all');
/** 每页 28 条：与结果网格 lg 断点下的 7 列正好凑 4 行 */
const SEARCH_PAGE_SIZE = 28;
const searchDocs = ref<DocItem[]>([]);
const searchTotal = ref(0);
const searchPage = ref(1);
const searchLoading = ref(false);
/** 请求序号：连续改关键词/翻页时丢弃过期响应，避免旧结果盖掉新结果 */
let searchSeq = 0;

async function loadSearch() {
  searchSeq += 1;
  const seq = searchSeq;
  if (!keyword.value) {
    searchDocs.value = [];
    searchTotal.value = 0;
    searchLoading.value = false;
    return;
  }
  searchLoading.value = true;
  try {
    // request 是 flat 封装：业务数据在 res.data，失败不抛异常而是给 res.error
    const res = await fileManagerSearchAll(keyword.value, searchPage.value, SEARCH_PAGE_SIZE);
    if (seq !== searchSeq) return;
    if (res.error) throw res.error;
    // 文件夹不是文档，搜索结果里直接剔除（卡片只能跳文件详情）
    searchDocs.value = (res.data?.list ?? []).filter(item => !isFolderItem(item)).map(toDocItem);
    searchTotal.value = Number(res.data?.total ?? 0) || 0;
  } catch {
    if (seq !== searchSeq) return;
    searchDocs.value = [];
    searchTotal.value = 0;
  } finally {
    if (seq === searchSeq) searchLoading.value = false;
  }
}

/** 翻页：页码由分页器给，直接拉对应页（不放进 watch，避免与关键词重置重复请求） */
function handlePageChange(page: number) {
  searchPage.value = page;
  loadSearch();
}

// 关键词变化（含首次进入、组件被复用时切路由）都回到第 1 页重新搜
watch(
  [isSearch, keyword],
  () => {
    if (!isSearch.value) return;
    searchPage.value = 1;
    loadSearch();
  },
  { immediate: true }
);
</script>

<template>
  <!-- 全屏独立页：页面根接管滚动（详见 index.vue 同类注释），吸顶顶栏才会贴住视口上沿 -->
  <div class="h-full min-h-0 flex flex-col overflow-y-auto bg-[var(--hd-bg)]">
    <TopNavBar />
    <!-- 文件夹详情：左侧菜单名称 + 文件列表，右侧文件详情 -->
    <main v-if="folderId" class="mx-auto max-w-[1440px] min-h-0 w-full flex-1 overflow-hidden px-6 py-5">
      <FolderDetail :folder-id="folderId" :menu-name="folderName" />
    </main>
    <!-- 顶栏搜索结果：真实接口数据 + 真实分页；卡片点击自带新窗口打开详情 -->
    <main v-else-if="isSearch" class="mx-auto max-w-[1440px] w-full flex-1 px-6 py-5">
      <div class="mb-4 flex flex-wrap items-baseline gap-3">
        <h1 class="text-[22px] text-[var(--hd-text-1)] font-bold">{{ keyword ? `搜索：${keyword}` : '综合搜索' }}</h1>
        <span class="text-[13px] text-[var(--hd-text-3)]">共 {{ searchTotal }} 份相关文档</span>
      </div>

      <!-- min-h 兜住加载态高度，避免转圈时页面塌陷 -->
      <NSpin :show="searchLoading" content-class="min-h-[240px]">
        <div v-if="searchDocs.length" class="grid grid-cols-2 gap-3 lg:grid-cols-7 md:grid-cols-4 sm:grid-cols-3">
          <DocCard v-for="d in searchDocs" :key="d.id" :doc="d" />
        </div>
        <div
          v-else-if="!searchLoading"
          class="rounded-lg bg-[var(--hd-surface)] py-16 text-center text-[13px] text-[var(--hd-text-3)]"
        >
          {{ keyword ? '没有找到匹配的文档，换个关键词试试' : '请在顶部输入关键词后搜索' }}
        </div>
      </NSpin>

      <div v-if="searchTotal > SEARCH_PAGE_SIZE" class="mt-8 flex justify-center">
        <NPagination
          :page="searchPage"
          :page-size="SEARCH_PAGE_SIZE"
          :item-count="searchTotal"
          @update:page="handlePageChange"
        />
      </div>
    </main>
    <main v-else class="mx-auto max-w-[1440px] w-full flex-1 px-6 py-5">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-baseline gap-3">
          <h1 class="text-[22px] text-[var(--hd-text-1)] font-bold">{{ pageTitle }}</h1>
          <span class="text-[13px] text-[var(--hd-text-3)]">共 {{ pool.length }} 份相关文档</span>
        </div>
        <div class="flex items-center gap-5">
          <div class="flex items-center gap-4">
            <span
              v-for="t in tabs"
              :key="t"
              class="cursor-pointer text-[14px] transition-colors"
              :class="
                t === activeTab ? 'text-[#1e6fff] font-bold' : 'text-[var(--hd-text-3)] hover:text-[var(--hd-text-2)]'
              "
              @click="activeTab = t"
            >
              {{ t }}
            </span>
          </div>
          <div
            class="flex items-center gap-2 border-l border-[var(--hd-border)] pl-4 text-[13px] text-[var(--hd-text-3)]"
          >
            <span>排序：</span>
            <span
              class="cursor-pointer"
              :class="sortBy === 'new' ? 'text-[#1e6fff] font-medium' : 'hover:text-[#1e6fff]'"
              @click="sortBy = 'new'"
            >
              最新
            </span>
            <span
              class="cursor-pointer"
              :class="sortBy === 'hot' ? 'text-[#1e6fff] font-medium' : 'hover:text-[#1e6fff]'"
              @click="sortBy = 'hot'"
            >
              最热
            </span>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3 lg:grid-cols-7 md:grid-cols-4 sm:grid-cols-3">
        <DocCard v-for="d in pool" :key="d.id" :doc="d" />
      </div>

      <div class="mt-8 flex justify-center gap-2">
        <button
          v-for="p in [1, 2, 3, 4, 5]"
          :key="p"
          class="h-8 w-8 flex items-center justify-center rounded text-[13px]"
          :class="
            p === 1
              ? 'bg-[#1e6fff] text-white'
              : 'bg-[var(--hd-surface)] text-[var(--hd-text-2)] hover:bg-[var(--hd-fill)]'
          "
        >
          {{ p }}
        </button>
      </div>
    </main>
  </div>
</template>

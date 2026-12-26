<script setup lang="ts">
/**
 * 20261115-chenweihua：帮文库【我的记录】页（顶栏「记录」按钮进入）。
 *
 * <p>两个 tab：
 * - 阅读记录：后端 /admin/file_record/reading —— type=1 全量、按最近阅读时间倒序，
 *   读过即记录（与文件管理器侧栏「最近使用」的满 3 次口径不同）；
 * - 收藏记录：后端 /admin/file_record/favorite —— type=3、按收藏时间倒序。</p>
 *
 * <p>阅读上报在 DocDetail 打开文档时自动完成；收藏/取消收藏在 DocDetail 的收藏按钮。
 * 本页只负责展示，列表行用 fileId 当文件 id（记录主键 id 不是文件 id，别混用），
 * 卡片复用全站 DocCard（点击新窗口打开文档详情，封面与搜索/分类页同口径）。</p>
 */
import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NPagination, NSpin } from 'naive-ui';
import { fileFavoritePage, fileReadingPage } from '@/service/api/filemanager';
import type { FileListItem } from '@/types/api/filemanager';
import type { DocItem } from './mock/docs';
import { toDocItem } from './doc-mapper';
import TopNavBar from './components/TopNavBar.vue';
import DocCard from './components/DocCard.vue';

const router = useRouter();

type TabKey = 'reading' | 'favorite';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'reading', label: '阅读记录' },
  { key: 'favorite', label: '收藏记录' }
];

/** 与分类页搜索结果同一网格规格，28 条/页正好 4 行（lg 7 列） */
const PAGE_SIZE = 28;

const activeTab = ref<TabKey>('reading');

/** 单个 tab 的列表状态：两个 tab 各自独立缓存，来回切换不重复请求 */
interface TabState {
  docs: DocItem[];
  total: number;
  page: number;
  loading: boolean;
  /** 是否已成功加载过（首次进入才自动拉，之后靠刷新按钮/翻页更新） */
  loaded: boolean;
  /** 加载失败标记：空态区显示「重试」而不是误导性的「还没有记录」 */
  failed: boolean;
}

function emptyState(): TabState {
  return { docs: [], total: 0, page: 1, loading: false, loaded: false, failed: false };
}

const states = reactive<Record<TabKey, TabState>>({
  reading: emptyState(),
  favorite: emptyState()
});

const state = computed(() => states[activeTab.value]);

/**
 * 请求序号按 tab 隔离：快速切换 tab / 连续翻页时，旧请求可能后返回，
 * 只认本 tab 最新一次请求的结果，避免旧数据覆盖新数据。
 */
const seqMap: Record<TabKey, number> = { reading: 0, favorite: 0 };

/** 记录行 → DocCard 的 DocItem：id 必须取 fileId；封面归一化交给 toDocItem */
function toRecordDoc(row: Record<string, any>): DocItem {
  return toDocItem({
    id: String(row.fileId ?? ''),
    fileName: row.fileName,
    fileType: row.fileType,
    coverUrl: row.coverUrl
  } as unknown as FileListItem);
}

async function loadTab(tab: TabKey) {
  const s = states[tab];
  seqMap[tab] += 1;
  const seq = seqMap[tab];
  s.loading = true;
  s.failed = false;
  try {
    const fetcher = tab === 'reading' ? fileReadingPage : fileFavoritePage;
    const res = await fetcher(s.page, PAGE_SIZE);
    if (seq !== seqMap[tab]) return;
    // flat 封装：业务失败不抛异常，必须显式判 error
    if (res.error) throw res.error;
    const payload = res.data ?? { list: [], total: 0 };
    // 全局 Number→String 序列化：total 可能是字符串，统一转数字
    s.total = Number(payload.total ?? 0) || 0;
    s.docs = (payload.list ?? []).filter(row => row.fileId !== null && row.fileId !== undefined).map(toRecordDoc);
    s.loaded = true;
  } catch {
    if (seq !== seqMap[tab]) return;
    s.docs = [];
    s.total = 0;
    s.failed = true;
  } finally {
    if (seq === seqMap[tab]) s.loading = false;
  }
}

/** 切 tab：没加载过才拉数据，加载过的直接用缓存（要最新数据点刷新） */
function switchTab(tab: TabKey) {
  if (activeTab.value === tab) return;
  activeTab.value = tab;
  if (!states[tab].loaded && !states[tab].loading) loadTab(tab);
}

/** 翻页：只影响当前 tab */
function handlePageChange(page: number) {
  state.value.page = page;
  loadTab(activeTab.value);
}

/** 刷新当前 tab（阅读/收藏都可能在别的窗口里新增，给一个手动同步入口） */
function refresh() {
  loadTab(activeTab.value);
}

/** 空态引导：回文库首页 */
function goHome() {
  router.push('/help-docs');
}

// 首屏加载阅读记录
loadTab('reading');
</script>

<template>
  <div class="h-full min-h-0 flex flex-col overflow-y-auto bg-[var(--hd-bg)]">
    <TopNavBar />

    <main class="mx-auto max-w-[1440px] w-full flex-1 px-6 py-5">
      <!-- tab 栏：下划线风格，右侧总数 + 刷新 -->
      <div class="mb-4 flex items-center gap-6 border-b border-[var(--hd-border)]">
        <button
          v-for="tab in TABS"
          :key="tab.key"
          class="cursor-pointer border-b-2 bg-transparent pb-2.5 text-[14px] transition-colors -mb-px"
          :class="
            activeTab === tab.key
              ? 'border-[#1e6fff] text-[#1e6fff] font-bold'
              : 'border-transparent text-[var(--hd-text-2)] hover:text-[#1e6fff]'
          "
          @click="switchTab(tab.key)"
        >
          {{ tab.label }}
        </button>
        <div class="flex-1"></div>
        <span v-if="state.loaded && !state.failed" class="text-[12px] text-[var(--hd-text-3)]">
          共 {{ state.total }} 条
        </span>
        <button
          class="mb-1.5 h-7 flex cursor-pointer items-center gap-1 rounded-full border-none bg-transparent px-2.5 text-[12px] text-[var(--hd-text-2)] transition-colors hover:bg-[var(--hd-fill)] hover:text-[#1e6fff]"
          title="刷新当前列表"
          @click="refresh"
        >
          <SvgIcon icon="lucide:refresh-cw" class="text-[13px]" />
          刷新
        </button>
      </div>

      <NSpin :show="state.loading">
        <div class="min-h-[320px]">
          <!-- 列表：与分类页搜索结果同一网格，卡片点击新窗口打开文档 -->
          <div v-if="state.docs.length" class="grid grid-cols-2 gap-3 lg:grid-cols-7 md:grid-cols-4 sm:grid-cols-3">
            <DocCard v-for="doc in state.docs" :key="doc.id" :doc="doc" />
          </div>

          <!-- 空态 / 失败态 -->
          <div v-else-if="!state.loading" class="py-20 text-center text-[13px] text-[var(--hd-text-4)]">
            <template v-if="state.failed">
              <div>记录加载失败</div>
              <button
                class="mt-3 h-8 cursor-pointer rounded-full border-none bg-[#1e6fff] px-5 text-[13px] text-white transition-colors hover:bg-[#1a5ce0]"
                @click="refresh"
              >
                重试
              </button>
            </template>
            <template v-else>
              <div>{{ activeTab === 'reading' ? '还没有阅读记录' : '还没有收藏记录' }}</div>
              <div class="mt-1 text-[12px]">
                {{
                  activeTab === 'reading' ? '打开任意文档即会自动记录阅读' : '在文档详情页点「收藏」，即可在这里找到它'
                }}
              </div>
              <button
                class="mt-3 h-8 cursor-pointer rounded-full border-none bg-[#1e6fff] px-5 text-[13px] text-white transition-colors hover:bg-[#1a5ce0]"
                @click="goHome"
              >
                去文库逛逛
              </button>
            </template>
          </div>
        </div>
      </NSpin>

      <!-- 分页：条数少时不显示，避免空占一行 -->
      <div v-if="state.total > PAGE_SIZE" class="mt-5 flex justify-center">
        <NPagination
          :page="state.page"
          :page-size="PAGE_SIZE"
          :item-count="state.total"
          @update:page="handlePageChange"
        />
      </div>
    </main>
  </div>
</template>

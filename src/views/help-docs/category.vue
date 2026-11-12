<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import DocCard from './components/DocCard.vue';
import FolderDetail from './components/FolderDetail.vue';
import TopNavBar from './components/TopNavBar.vue';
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
</script>

<template>
  <!-- 全屏独立页：页面根接管滚动（详见 index.vue 同类注释），吸顶顶栏才会贴住视口上沿 -->
  <div class="h-full min-h-0 flex flex-col overflow-y-auto bg-[#f5f6f8]">
    <TopNavBar />
    <!-- 文件夹详情：左侧菜单名称 + 文件列表，右侧文件详情 -->
    <main v-if="folderId" class="mx-auto max-w-[1440px] min-h-0 w-full flex-1 overflow-hidden px-6 py-5">
      <FolderDetail :folder-id="folderId" :menu-name="folderName" />
    </main>
    <main v-else class="mx-auto max-w-[1440px] w-full flex-1 px-6 py-5">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-baseline gap-3">
          <h1 class="text-[22px] text-[#1f2329] font-bold">{{ pageTitle }}</h1>
          <span class="text-[13px] text-[#8a8f99]">共 {{ pool.length }} 份相关文档</span>
        </div>
        <div class="flex items-center gap-5">
          <div class="flex items-center gap-4">
            <span
              v-for="t in tabs"
              :key="t"
              class="cursor-pointer text-[14px] transition-colors"
              :class="t === activeTab ? 'text-[#1e6fff] font-bold' : 'text-[#8a8f99] hover:text-[#4e5969]'"
              @click="activeTab = t"
            >
              {{ t }}
            </span>
          </div>
          <div class="flex items-center gap-2 border-l border-[#ebedf0] pl-4 text-[13px] text-[#8a8f99]">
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
          :class="p === 1 ? 'bg-[#1e6fff] text-white' : 'bg-white text-[#4e5969] hover:bg-[#f0f1f3]'"
        >
          {{ p }}
        </button>
      </div>
    </main>
  </div>
</template>

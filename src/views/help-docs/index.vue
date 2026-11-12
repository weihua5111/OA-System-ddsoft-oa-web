<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import type { FileListItem } from '@/types/api/filemanager';
import SectionBlock from './components/SectionBlock.vue';
import DocTypeIcon from './components/DocTypeIcon.vue';
import TopNavBar from './components/TopNavBar.vue';
import type { DocItem } from './mock/docs';
import { getFolderFiles, isFolderItem, toDocItem } from './doc-mapper';
import { useHelpDocsConfig } from './useHelpDocsConfig';

const { config, loadHelpDocsConfig } = useHelpDocsConfig();
const router = useRouter();

/** 单个文件夹一次取多少文件（文件夹内容通常很小，一次拉全再前端分页，避免来回请求） */
const FOLDER_FETCH_SIZE = 200;
/** 常用文档：前 7 个出大卡，其余出文字列表 */
const BIG_COUNT = 7;
/** 热门文档：7 列 × 2 行 = 14 个/页 */
const HOT_PAGE_SIZE = 14;

/** 拉文件夹里的文件（过滤掉子文件夹：点文件夹没有详情可看） */
async function fetchFolderFiles(folderId: string): Promise<DocItem[]> {
  try {
    const res = await getFolderFiles(folderId, 1, FOLDER_FETCH_SIZE);
    return ((res?.list ?? []) as FileListItem[]).filter(item => !isFolderItem(item)).map(toDocItem);
  } catch {
    return [];
  }
}

// ==================== 常用文档 ====================
const commonFiles = ref<DocItem[]>([]);
const commonLoading = ref(false);
const commonBig = computed(() => commonFiles.value.slice(0, BIG_COUNT));
const commonLinks = computed(() => commonFiles.value.slice(BIG_COUNT));

async function loadCommon(folderId?: string) {
  commonFiles.value = [];
  if (!folderId) return;
  commonLoading.value = true;
  commonFiles.value = await fetchFolderFiles(folderId);
  commonLoading.value = false;
}

// ==================== 热门文档（多文件夹 → tab + 分页） ====================
/** tab 名称即文件夹名称 */
const hotTabs = computed(() => (config.value.hotFolders ?? []).map(folder => folder.name));
const hotTab = ref('');
const hotFiles = ref<DocItem[]>([]);
const hotPage = ref(1);
const hotPageCount = computed(() => Math.max(1, Math.ceil(hotFiles.value.length / HOT_PAGE_SIZE)));
const hotPageDocs = computed(() =>
  hotFiles.value.slice((hotPage.value - 1) * HOT_PAGE_SIZE, hotPage.value * HOT_PAGE_SIZE)
);

async function loadHot(tabName: string) {
  hotPage.value = 1;
  hotFiles.value = [];
  const folder = (config.value.hotFolders ?? []).find(item => item.name === tabName);
  if (!folder) return;
  hotFiles.value = await fetchFolderFiles(folder.id);
}

function openDoc(id: string | number) {
  if (!id) return;
  router.push(`/help-docs/doc/${id}`);
}

onMounted(async () => {
  await loadHelpDocsConfig();
  loadCommon(config.value.commonFolder?.id);
  hotTab.value = hotTabs.value[0] ?? '';
});

// 文库配置保存后共享配置会变，这里跟着刷新，不用整页重载
watch(
  () => config.value.commonFolder?.id,
  id => loadCommon(id)
);
watch(
  () => (config.value.hotFolders ?? []).map(folder => folder.id).join(','),
  () => {
    const first = hotTabs.value[0] ?? '';
    // tab 名称没变时 watch(hotTab) 不会触发，这里要主动重载，避免配了新文件夹却看不到内容
    if (first === hotTab.value) loadHot(first);
    else hotTab.value = first;
  }
);
watch(hotTab, name => loadHot(name));
</script>

<template>
  <!--
    全屏独立页（layout.blank）：外层 .page-host 是 h-full + overflow:hidden 的容器，
    页面根必须自己接管滚动（h-full + overflow-y-auto），吸顶顶栏才会在滚动时贴住视口上沿。
    不要用 min-h-screen 让 document 滚动 —— 那会被 .page-host 裁掉，出现「滚不动/露空白带」。
  -->
  <div class="h-full min-h-0 flex flex-col overflow-y-auto bg-[#f5f6f8]">
    <TopNavBar />
    <main class="mx-auto max-w-[1440px] w-full flex-1 px-6 py-5">
      <!-- 常用文档：文库配置里选中的文件夹，展示其中的全部文件 -->
      <section class="mb-6">
        <div class="rounded-lg bg-white p-4">
          <div v-if="commonBig.length" class="grid grid-cols-2 mb-5 gap-3 lg:grid-cols-7 md:grid-cols-4 sm:grid-cols-3">
            <div v-for="d in commonBig" :key="d.id" class="group cursor-pointer" @click="openDoc(d.id)">
              <div class="aspect-[3/4] overflow-hidden rounded bg-[#f5f6f8]">
                <div class="p-2 space-y-1.5">
                  <div class="h-[4px] w-full rounded-sm bg-gray-200"></div>
                  <div class="h-[4px] w-10/12 rounded-sm bg-gray-200"></div>
                  <div class="h-[4px] w-full rounded-sm bg-gray-200"></div>
                  <div class="h-[4px] w-9/12 rounded-sm bg-gray-200"></div>
                  <div class="h-[4px] w-full rounded-sm bg-gray-200"></div>
                  <div class="h-[4px] w-11/12 rounded-sm bg-gray-200"></div>
                </div>
              </div>
              <div class="group-hover:text-brand line-clamp-2 mt-2 text-[13px] text-[#1f2329] leading-snug">
                {{ d.title }}
              </div>
            </div>
          </div>

          <div v-if="commonLinks.length" class="grid grid-cols-1 gap-x-8 gap-y-2.5 md:grid-cols-3">
            <div
              v-for="d in commonLinks"
              :key="d.id"
              class="hover:text-brand flex cursor-pointer items-center gap-2 text-[13px] text-[#4e5969]"
              @click="openDoc(d.id)"
            >
              <DocTypeIcon :type="d.type" :size="16" />
              <span class="text-ellipsis">{{ d.title }}</span>
            </div>
          </div>

          <div v-if="!commonBig.length && !commonLoading" class="py-10 text-center text-[13px] text-[#8a8f99]">
            还没有常用文档，请在「文库配置」里选择一个文件夹
          </div>
        </div>
      </section>

      <!-- 热门文档：选中的每个文件夹一个 tab，内容按两行一页分页 -->
      <SectionBlock
        v-if="hotTabs.length"
        title="热门文档"
        :tabs="hotTabs"
        :active-tab="hotTab"
        :docs="hotPageDocs"
        :page="hotPage"
        :page-count="hotPageCount"
        @update:active-tab="hotTab = $event"
        @update:page="hotPage = $event"
      />
      <div v-else class="rounded-lg bg-white py-12 text-center text-[13px] text-[#8a8f99]">
        还没有热门文档，请在「文库配置」里添加文件夹
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import SectionBlock from './components/SectionBlock.vue';
import DocCard from './components/DocCard.vue';
import DocTypeIcon from './components/DocTypeIcon.vue';
import TopNavBar from './components/TopNavBar.vue';
import type { DocItem } from './mock/docs';
import { getFolderFilesDeep, toDocItem } from './doc-mapper';
import { useHelpDocsConfig } from './useHelpDocsConfig';

const { config, loadHelpDocsConfig } = useHelpDocsConfig();
const router = useRouter();

/** 单个文件夹一次最多展示多少文档（递归采集内部还有上限，这里只做首页兜底） */
const FOLDER_FETCH_SIZE = 200;
/** 常用文档：前 7 个出大卡，其余出文字列表 */
const BIG_COUNT = 7;
/** 热门文档：7 列 × 2 行 = 14 个/页 */
const HOT_PAGE_SIZE = 14;

/**
 * 拉文件夹里的文档（含所有子文件夹，递归由 doc-mapper 统一处理）。
 * 20261114-chenweihua：文库目录是多层结构（文库文件夹 → 栏目 → 子栏目 → 文档），
 * 只取直属文件时选了上层文件夹会得到空列表，所以首页统一走递归取数。
 */
async function fetchFolderFiles(folderId: string): Promise<DocItem[]> {
  try {
    const list = await getFolderFilesDeep(folderId);
    return list.slice(0, FOLDER_FETCH_SIZE).map(toDocItem);
  } catch {
    return [];
  }
}

// ==================== 常用文档 ====================
const commonFiles = ref<DocItem[]>([]);
const commonLoading = ref(false);
const commonBig = computed(() => commonFiles.value.slice(0, BIG_COUNT));
const commonLinks = computed(() => commonFiles.value.slice(BIG_COUNT));

/**
 * 请求序号：配置里的文件夹被连续改动时，先发的请求可能后返回。
 * 用它丢弃过期响应，避免旧文件夹的文件覆盖掉新文件夹的内容。
 */
let commonSeq = 0;

async function loadCommon(folderId?: string) {
  commonSeq += 1;
  const seq = commonSeq;
  commonFiles.value = [];
  if (!folderId) {
    commonLoading.value = false;
    return;
  }
  commonLoading.value = true;
  const list = await fetchFolderFiles(folderId);
  if (seq !== commonSeq) return;
  commonFiles.value = list;
  commonLoading.value = false;
}

// ==================== 热门文档（多文件夹 → tab + 分页） ====================
/**
 * tab 的 value 用文件夹ID、label 用名称。
 * 不能用名称做标识：重名文件夹（如两个「新建文件夹」）会串到同一个 tab 上。
 */
const hotFolders = computed(() => config.value.hotFolders ?? []);
const hotTabs = computed(() => hotFolders.value.map(folder => ({ label: folder.name, value: folder.id })));
const activeHotId = ref('');
const hotFiles = ref<DocItem[]>([]);
const hotPage = ref(1);
const hotPageCount = computed(() => Math.max(1, Math.ceil(hotFiles.value.length / HOT_PAGE_SIZE)));
const hotPageDocs = computed(() =>
  hotFiles.value.slice((hotPage.value - 1) * HOT_PAGE_SIZE, hotPage.value * HOT_PAGE_SIZE)
);

/** 热门文档同样需要丢弃过期响应：快速切 tab 时旧文件夹的结果不能覆盖新 tab 的内容 */
let hotSeq = 0;

async function loadHot(folderId: string) {
  hotSeq += 1;
  const seq = hotSeq;
  hotPage.value = 1;
  hotFiles.value = [];
  if (!folderId) return;
  const list = await fetchFolderFiles(folderId);
  if (seq !== hotSeq) return;
  hotFiles.value = list;
}

/**
 * 20261114-chenweihua：文件在新浏览器窗口打开，不覆盖当前文库首页。
 * 用 router.resolve 生成带 base 的绝对地址，避免部署在子路径时 window.open 打错地址；
 * noopener 防止新页面通过 window.opener 反向操作本页。
 */
function openDoc(id: string | number) {
  if (!id) return;
  const href = router.resolve(`/help-docs/doc/${id}`).href;
  window.open(href, '_blank', 'noopener');
}

// 配置由共享模块加载，两个 watch 用 immediate 驱动首屏加载；
// 不要在这里再手动调 loadCommon/loadHot —— 否则配置到位时 watcher 会再触发一次，白白多发一个请求。
onMounted(() => {
  loadHelpDocsConfig();
});

watch(
  () => config.value.commonFolder?.id ?? '',
  id => loadCommon(id),
  { immediate: true }
);

watch(
  () => hotFolders.value.map(folder => folder.id).join(','),
  () => {
    const ids = hotFolders.value.map(folder => folder.id);
    // 当前选中的文件夹还在就原地重载（配置里的内容可能刚改过）；否则切到第一个，由下面的 watch 加载
    if (activeHotId.value && ids.includes(activeHotId.value)) loadHot(activeHotId.value);
    else activeHotId.value = ids[0] ?? '';
  },
  { immediate: true }
);

watch(activeHotId, id => loadHot(id));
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
        <!-- 20261114-chenweihua：容器底色与下方「热门文档」section 的页面灰底一致，白卡片浮在上面 -->
        <div class="rounded-lg bg-[#f5f6f8] p-4">
          <!-- 大卡直接复用 DocCard（与热门文档同一套卡片，避免两处缩略图各写一遍而走样） -->
          <div v-if="commonBig.length" class="grid grid-cols-2 mb-5 gap-3 lg:grid-cols-7 md:grid-cols-4 sm:grid-cols-3">
            <DocCard v-for="d in commonBig" :key="d.id" :doc="d" />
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
        :active-tab="activeHotId"
        :docs="hotPageDocs"
        :page="hotPage"
        :page-count="hotPageCount"
        @update:active-tab="activeHotId = $event"
        @update:page="hotPage = $event"
      />
      <div v-else class="rounded-lg bg-white py-12 text-center text-[13px] text-[#8a8f99]">
        还没有热门文档，请在「文库配置」里添加文件夹
      </div>
    </main>
  </div>
</template>

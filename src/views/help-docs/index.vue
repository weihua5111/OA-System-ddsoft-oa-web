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
const activeHotId = ref('');

/**
 * 20261114-chenweihua：按文件夹缓存文档列表。
 * tab 上的「(N)」和切过去看到的卡片读的是同一份数据 —— 不用为数量单独打接口，切回已看过的 tab 也不重复请求。
 */
const hotDocsMap = ref<Record<string, DocItem[]>>({});
/** 正在请求中的文件夹，避免「后台预加载」和「点 tab」同时拉同一份数据 */
const hotLoading = new Set<string>();

const hotFiles = computed(() => (activeHotId.value ? (hotDocsMap.value[activeHotId.value] ?? []) : []));
/** tab 文案形如「文库文件夹(5)」；还没加载完的文件夹先只显示名称，加载完自动补上数字 */
const hotTabs = computed(() =>
  hotFolders.value.map(folder => {
    const count = hotDocsMap.value[folder.id]?.length;
    return { label: count === undefined ? folder.name : `${folder.name}(${count})`, value: folder.id };
  })
);
const hotPage = ref(1);
const hotPageCount = computed(() => Math.max(1, Math.ceil(hotFiles.value.length / HOT_PAGE_SIZE)));
const hotPageDocs = computed(() =>
  hotFiles.value.slice((hotPage.value - 1) * HOT_PAGE_SIZE, hotPage.value * HOT_PAGE_SIZE)
);

/** 拉一次文件夹文档并写入缓存；已缓存或正在拉直接返回，天然去重 */
async function ensureHotLoaded(folderId: string) {
  if (!folderId || hotDocsMap.value[folderId] || hotLoading.has(folderId)) return;
  hotLoading.add(folderId);
  try {
    const list = await fetchFolderFiles(folderId);
    hotDocsMap.value = { ...hotDocsMap.value, [folderId]: list };
  } finally {
    hotLoading.delete(folderId);
  }
}

/** 串行预加载全部热门文件夹：并发跑深度递归会瞬间打出几十个请求，把接口拖慢；加载完一个 tab 就刷新一个数字 */
async function preloadHots(folders: typeof hotFolders.value) {
  const snapshot = folders.map(folder => folder.id).join(',');
  for (const folder of folders) {
    // 等待期间配置又变了，这一轮立即作废
    if (snapshot !== hotFolders.value.map(item => item.id).join(',')) return;
    try {
      // eslint-disable-next-line no-await-in-loop -- 有意串行，避免并发请求打爆接口
      await ensureHotLoaded(folder.id);
    } catch {
      // 单个文件夹失败不影响其他 tab；用户点它时会重新拉
    }
  }
}

/** 热门文档右上角「更多」：进当前 tab 对应文件夹的完整列表页 */
function openActiveFolderPage() {
  const folder = hotFolders.value.find(item => item.id === activeHotId.value);
  if (!folder) return;
  router.push({ path: `/help-docs/category/${folder.id}`, query: { name: folder.name } });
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
// 不要在这里再手动调 loadCommon/ensureHotLoaded —— 否则配置到位时 watcher 会再触发一次，白白多发一个请求。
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
    // 换了文件夹/调了顺序：旧缓存一律作废，否则 tab 上的数字会和内容对不上
    hotDocsMap.value = {};
    hotLoading.clear();
    hotPage.value = 1;
    const folders = [...hotFolders.value];
    activeHotId.value = folders[0]?.id ?? '';
    preloadHots(folders).catch(() => {
      // 预加载整体失败静默：各 tab 仍可在点击时单独重试
    });
  },
  { immediate: true }
);

// 切 tab：回到第一页；还没轮到预加载的文件夹，点了立刻优先拉
watch(activeHotId, id => {
  hotPage.value = 1;
  ensureHotLoaded(id).catch(() => {
    // 失败静默：下次切回该 tab 会重试
  });
});
</script>

<template>
  <!--
    全屏独立页（layout.blank）：外层 .page-host 是 h-full + overflow:hidden 的容器，
    页面根必须自己接管滚动（h-full + overflow-y-auto），吸顶顶栏才会在滚动时贴住视口上沿。
    不要用 min-h-screen 让 document 滚动 —— 那会被 .page-host 裁掉，出现「滚不动/露空白带」。
  -->
  <div class="h-full min-h-0 flex flex-col overflow-y-auto bg-[var(--hd-bg)]">
    <TopNavBar />
    <!-- 20261115-chenweihua：内容区四周留白收紧为 12px（px-3 py-3），给文档卡片让出更多可视宽度 -->
    <main class="mx-auto max-w-[1440px] w-full flex-1 px-3 py-3">
      <!-- 常用文档：文库配置里选中的文件夹，展示其中的全部文件 -->
      <section class="mb-6">
        <!-- 20261115-chenweihua：白底 + 8px 圆角的卡片式容器（bg-[var(--hd-surface)] rounded-lg），浅下边框与下方「热门文档」分区；内边距仅底部 8px（pb-2） -->
        <div class="border-b border-[var(--hd-border)] rounded-lg bg-[var(--hd-surface)] pb-2">
          <!-- 大卡直接复用 DocCard（与热门文档同一套卡片，避免两处缩略图各写一遍而走样） -->
          <!-- 20261115-chenweihua：大卡网格四周留 12px 内边距（p-3），卡片不贴白色容器边缘 -->
          <div
            v-if="commonBig.length"
            class="grid grid-cols-2 mb-5 gap-3 p-3 lg:grid-cols-7 md:grid-cols-4 sm:grid-cols-3"
          >
            <DocCard v-for="d in commonBig" :key="d.id" :doc="d" />
          </div>

          <!-- 20261115-chenweihua：文字链接列表左右 12px、底部 8px 内边距（px-3 pb-2），与大卡区对齐 -->
          <div v-if="commonLinks.length" class="grid grid-cols-1 gap-x-8 gap-y-2.5 px-3 pb-2 md:grid-cols-3">
            <div
              v-for="d in commonLinks"
              :key="d.id"
              class="hover:text-brand flex cursor-pointer items-center gap-2 text-[13px] text-[var(--hd-text-2)]"
              @click="openDoc(d.id)"
            >
              <DocTypeIcon :type="d.type" :size="16" />
              <span class="text-ellipsis">{{ d.title }}</span>
            </div>
          </div>

          <div v-if="!commonBig.length && !commonLoading" class="py-10 text-center text-[13px] text-[var(--hd-text-3)]">
            还没有常用文档，请在「文库配置」里选择一个文件夹
          </div>
        </div>
      </section>

      <!-- 热门文档：选中的每个文件夹一个 tab（带文件数），内容按两行一页分页 -->
      <SectionBlock
        v-if="hotTabs.length"
        title="热门文档"
        :tabs="hotTabs"
        :active-tab="activeHotId"
        :docs="hotPageDocs"
        :page="hotPage"
        :page-count="hotPageCount"
        :more="Boolean(activeHotId)"
        @update:active-tab="activeHotId = $event"
        @update:page="hotPage = $event"
        @more="openActiveFolderPage"
      />
      <div v-else class="rounded-lg bg-[var(--hd-surface)] py-12 text-center text-[13px] text-[var(--hd-text-3)]">
        还没有热门文档，请在「文库配置」里添加文件夹
      </div>
    </main>
  </div>
</template>

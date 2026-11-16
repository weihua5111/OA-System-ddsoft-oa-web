<script setup lang="ts">
/**
 * 20261112-chenweihua：帮文库「文件详情」内容区。
 *
 * <p>来源从 mock 文档改成文件管理器的真实文件：按 fileId 拉详情。
 * 20261114-chenweihua：详情区不再只给一张「点在线预览」的占位卡 ——
 * 图片、PDF、Office（docx/xlsx/pptx）都在这里直接内嵌预览；
 * 引擎判定以后端 /fe/file/office/route 为准（与 OaEditorPage 同一口径），
 * 内嵌引擎都不可用时才退回占位卡 + 右上角「在线预览」走全站级联链。</p>
 *
 * <p>PDF 不用 iframe 直接嵌文件地址：后端响应带 X-Frame-Options: DENY，
 * 由 NativePdfView 统一处理（浏览器内建阅读器 + pdf.js 兜底）。</p>
 */
import { computed, defineAsyncComponent, onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NSpin } from 'naive-ui';
import {
  fileAccessRecord,
  fileContentBlob,
  fileFavoriteAdd,
  fileFavoriteCheck,
  fileFavoriteRemove
} from '@/service/api/filemanager';
import { fetchOfficeRoute } from '@/service/api/office/mini';
import { formatSize } from '@/utils/format-size';
import type { FileListItem } from '@/types/api/filemanager';
import { openFilePreview } from '@/components/file-viewer';
import NativePdfView from '@/components/file-viewer/NativePdfView.vue';
import OaOfficePreview from '@/components/file-viewer/OaOfficePreview.vue';
import OnlyOfficePreview from '@/components/file-viewer/OnlyOfficePreview.vue';
import {
  isOnlyOfficePreviewable,
  syncOnlyOfficeStatusFromBackend
} from '@/components/file-viewer/onlyoffice-availability';
import { isBrowserNativePdf, isMindMapFile } from '@/components/file-viewer/resolve-file-url';
import { getFileDetail, toDocType } from '../doc-mapper';
import DocTypeIcon from './DocTypeIcon.vue';

const props = defineProps<{
  /** 文件管理器文件 ID */
  fileId: string;
}>();

/**
 * 20261116-chenweihua：思维导图内嵌引擎（与「在线预览」弹窗同一渲染通道）。
 *
 * <p>按需异步加载：simple-mind-map 内核体积不小，而详情页大多数文件不是导图，
 * 用 defineAsyncComponent 保证只有真打开导图文件时才下载这段 chunk，
 * 与 CascadeFilePreviewModal 的接法一致，不拖累详情页首屏。</p>
 */
const MindMapPreview = defineAsyncComponent(() => import('@/components/file-viewer/MindMapPreview.vue'));

/** 详情区可用的内嵌引擎：none 表示都不可用，显示占位卡 */
type InlineEngine = 'none' | 'oa-office' | 'onlyoffice';

/** 只有这三种类型会去问 Office 引擎路由；其余类型不白问一次接口 */
const INLINE_OFFICE_EXTS = new Set(['docx', 'xlsx', 'pptx']);
/**
 * 20261114-chenweihua：内嵌预览高度改为「吃满内容卡片减去底部信息行」的剩余空间。
 *
 * <p>原来用视口算式 calc(100vh - 210px)：算式里的顶栏、页面留白、标题条只要有一处对不上
 * （缩放、devtools 占位、窗口变矮），预览就会比卡片可用空间高出一截，卡片被迫出内层滚动条，
 * 编辑器的头/尾就被裁到卡片外面。现在高度交给 flex 分配（预览区 flex-1 + 信息行 shrink-0），
 * 任何视口下编辑器都完整落在白色卡片里。</p>
 */
const INLINE_PREVIEW_HEIGHT = '100%';

const loading = ref(false);
const file = ref<FileListItem | null>(null);
/** 图片内嵌预览用的 blob: 地址 */
const objectUrl = ref('');
/** 当前承载 Office 的引擎（随文件切换重算） */
const inlineEngine = ref<InlineEngine>('none');
/** 最后一个内嵌引擎给出的失败原因（展示在占位卡里，避免只看到一句笼统的“不支持”） */
const failureText = ref('');
/** 20261115-chenweihua：当前文件的收藏状态（顶栏「记录-收藏记录」的数据来源） */
const favorited = ref(false);
/** 收藏/取消收藏请求进行中：禁用按钮防连点产生重复请求 */
const favSaving = ref(false);
/**
 * 请求序号：文件夹详情里快速点不同文件时，旧请求可能后返回。
 * 用它丢弃过期响应，避免「旧文件内容覆盖新文件」以及旧 blob 地址泄漏。
 */
let requestSeq = 0;
/**
 * 本次文件已经试过并失败的内嵌引擎。
 *
 * <p>20261114-chenweihua：oa-office 的 available 只代表「配置开启」，
 * 静态产物没起/桥接脚本缺失要等组件预检才知道。以前一次失败就直接退占位卡，
 * 明明 OnlyOffice 还能用也不试；现在按级联链继续换下一个引擎，每个引擎只试一次。</p>
 */
const triedInlineEngines = new Set<InlineEngine>();

const fileType = computed(() => String(file.value?.fileType ?? ''));
const isImage = computed(() => fileType.value === 'image');
const iconType = computed(() => toDocType(fileType.value));
const ext = computed(() => {
  const name = file.value?.fileName ?? '';
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
});
const isPdf = computed(() => isBrowserNativePdf(file.value?.fileName ?? ''));
const isOffice = computed(() => INLINE_OFFICE_EXTS.has(ext.value));
/** 20261116-chenweihua：思维导图（.xmind/.smm/.mind/.mm）—— 判定复用全站唯一入口，避免两处清单漂移 */
const isMindMap = computed(() => isMindMapFile(file.value?.fileName ?? ''));
/** 导图渲染失败标记：置位后退回占位卡，用户仍可点右上角「在线预览」走全站级联链 */
const mindMapFailed = ref(false);
/**
 * 20261116-chenweihua：导图是否已具备内嵌渲染条件。
 * 字节走与图片同一条带鉴权的 blob 通道（fileHref 历史口径拿不到真实字节，见 fileContentBlob 注释），
 * blob 地址就绪且未失败才挂载引擎，否则显示占位卡。
 */
const showMindMap = computed(() => isMindMap.value && Boolean(objectUrl.value) && !mindMapFailed.value);
/**
 * 20261114-chenweihua：内嵌阅读器（PDF / Office）时预览区四边贴满白色卡片（边距 0）。
 *
 * <p>这类引擎自带工具栏与页面留白，外面再套 24px padding 等于白白吃掉两圈可视面积，
 * 文档正文被挤小。图片与「不支持内嵌」占位卡是纯内容，仍保留卡片留白才好看。</p>
 */
const fullBleed = computed(() => isPdf.value || inlineEngine.value !== 'none' || showMindMap.value);

/** 释放 blob 地址，避免反复切换文件时内存泄漏 */
function releaseObjectUrl() {
  if (objectUrl.value) URL.revokeObjectURL(objectUrl.value);
  objectUrl.value = '';
}

/**
 * 20261114-chenweihua：决定详情区内嵌哪个 Office 引擎。
 *
 * <p>判定顺序与 OaEditorPage 一致：先问后端路由（引擎选择的唯一权威），
 * 答复 oa-office 且可用 → 直接用；否则再试 OnlyOffice（先刷引擎状态，再按
 * view 模式确认类型归它管）。都不行就让位给占位卡，用户仍可点「在线预览」。</p>
 *
 * <p>路由或状态接口异常时不能卡住详情页：一律按不可用处理，交给占位卡。</p>
 */
async function decideInlineEngine(seq: number) {
  inlineEngine.value = 'none';
  // 换文件时清空上一份文件的重试记录与失败原因
  triedInlineEngines.clear();
  failureText.value = '';
  if (!file.value || isImage.value || isPdf.value || !isOffice.value) return;
  try {
    const decision = (await fetchOfficeRoute({ fileId: String(file.value.id ?? ''), mode: 'view' })).data;
    if (seq !== requestSeq) return;
    if (decision?.engine === 'oa-office' && decision.available) {
      inlineEngine.value = 'oa-office';
      return;
    }
    let available = false;
    try {
      available = await syncOnlyOfficeStatusFromBackend();
    } catch {
      available = false;
    }
    if (seq !== requestSeq) return;
    if (available && isOnlyOfficePreviewable(file.value.fileName ?? '')) inlineEngine.value = 'onlyoffice';
  } catch {
    // 接口异常保持占位卡，不影响右上角「在线预览」入口
  }
}

/**
 * 内嵌引擎启动失败：按级联链换下一个引擎，全部试过才退回占位卡。
 *
 * <p>20261114-chenweihua：oa-office 的 available 只表示「配置已开启」，
 * 真正能不能跑要等组件里的静态资源预检。当前环境就出现过配置可用、但
 * /oa-office 静态产物没起（代理 500）的情况，旧逻辑一次失败就直接显示
 * 「暂不支持内嵌预览」，连还能用的 OnlyOffice 都不试。现在两个引擎各试一次。</p>
 */
async function handleInlineEngineError(reason?: string) {
  const failed = inlineEngine.value;
  if (failed !== 'none') triedInlineEngines.add(failed);
  if (reason) failureText.value = reason;
  inlineEngine.value = 'none';

  // 先试 oa-office（自包含静态页，无需后端探活）
  if (!triedInlineEngines.has('oa-office')) {
    triedInlineEngines.add('oa-office');
    inlineEngine.value = 'oa-office';
    return;
  }
  // 再试 OnlyOffice：先刷引擎状态，再确认该类型归它管
  if (!triedInlineEngines.has('onlyoffice') && file.value) {
    triedInlineEngines.add('onlyoffice');
    let available = false;
    try {
      available = await syncOnlyOfficeStatusFromBackend();
    } catch {
      available = false;
    }
    if (available && isOnlyOfficePreviewable(file.value.fileName ?? '')) {
      inlineEngine.value = 'onlyoffice';
      return;
    }
  }
  inlineEngine.value = 'none';
}

async function load(id: string) {
  // 先递增再取值：本次请求的序号即当前最新序号，任何后续请求都会把它顶掉
  requestSeq += 1;
  const seq = requestSeq;
  releaseObjectUrl();
  file.value = null;
  inlineEngine.value = 'none';
  // 20261116-chenweihua：换文件时清掉上一份导图的失败标记，避免新导图被旧失败连带拒渲染
  mindMapFailed.value = false;
  favorited.value = false;
  if (!id) {
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    const detail = await getFileDetail(id);
    if (seq !== requestSeq) return;
    file.value = (detail ?? null) as FileListItem | null;
    if (file.value) {
      // 20261115-chenweihua：打开文档即上报阅读记录（记录页「阅读记录」tab 的数据来源）。
      // 即发即忘：上报失败不影响详情展示；后端按 用户+文件 去重并刷新最近阅读时间。
      fileAccessRecord(id).catch(() => {});
      // 收藏状态单独查，不阻塞预览
      loadFavoriteState(id, seq);
    }
    // 20261114-chenweihua：Office 引擎判定不等它返回，先让内容区出结果
    decideInlineEngine(seq);
    // 20261116-chenweihua：图片与思维导图自己拉字节转 blob: 地址（导图引擎只认 url，
    // 且 fileHref 历史口径拿不到真实字节）；其它类型由各自的内嵌组件/统一预览取字节。
    // loading 覆盖到字节就绪为止，导图不会先闪一下「暂不支持内嵌预览」占位卡。
    if (!file.value || (!isImage.value && !isMindMap.value)) return;
    const res: any = await fileContentBlob(id);
    if (seq !== requestSeq) return;
    const blob = res instanceof Blob ? res : res?.data;
    if (blob instanceof Blob && blob.size > 0) objectUrl.value = URL.createObjectURL(blob);
    // 导图字节取不到（无下载权/物理丢失）：占位卡上给出真实原因，而不是笼统的「不支持」
    else if (isMindMap.value) failureText.value = '文件内容获取失败';
  } catch {
    if (seq === requestSeq) file.value = null;
  } finally {
    if (seq === requestSeq) loading.value = false;
  }
}

/**
 * 20261115-chenweihua：查当前文件的收藏状态。
 * 用单文件 check 接口而不是拉全量收藏 ID 列表；seq 守卫防止切文件后旧响应覆盖新状态。
 * 查询失败按「未收藏」处理，不影响详情页。
 */
async function loadFavoriteState(id: string, seq: number) {
  try {
    const res = await fileFavoriteCheck(id);
    if (seq !== requestSeq || res.error) return;
    favorited.value = Boolean(res.data);
  } catch {
    // 保持未收藏态
  }
}

/**
 * 20261115-chenweihua：收藏 / 取消收藏。
 * flat 封装业务失败不抛异常，必须判 res.error；成功后才翻转本地状态并提示。
 * 请求期间用户可能已切到别的文件（seq 变化），此时服务端操作仍有效，
 * 但不能把结果写到新文件的按钮状态上。
 */
async function toggleFavorite() {
  if (!file.value || favSaving.value) return;
  const id = String(file.value.id ?? '');
  if (!id) return;
  const seq = requestSeq;
  favSaving.value = true;
  try {
    const res = favorited.value ? await fileFavoriteRemove(id) : await fileFavoriteAdd(id);
    if (res.error) throw res.error;
    if (seq !== requestSeq) return;
    favorited.value = !favorited.value;
    window.$message?.success(favorited.value ? '已收藏，可在顶栏「记录」中查看' : '已取消收藏');
  } catch {
    window.$message?.error('收藏操作失败，请稍后重试');
  } finally {
    if (seq === requestSeq) favSaving.value = false;
  }
}

/**
 * 20261116-chenweihua：导图内嵌渲染失败（非标准结构/解析异常）。
 * 置失败标记退回占位卡并展示真实原因；导图是纯前端渲染，没有下一个内嵌引擎可换，
 * 不进 Office 级联链（那些引擎本来就不认导图格式），「在线预览」入口保持可用。
 */
function handleMindMapError(reason?: string) {
  mindMapFailed.value = true;
  failureText.value = reason || '导图解析失败';
}

/** 全站统一预览（引擎级联 + 下载兜底都在里面） */
function handlePreview() {
  if (!file.value) return;
  openFilePreview({
    fileId: file.value.id,
    fileName: file.value.fileName,
    fileHref: file.value.fileHref,
    fileSize: file.value.fileSize
  });
}

watch(() => props.fileId, load, { immediate: true });

onBeforeUnmount(() => {
  // 递增序号让在途请求作废，防止组件卸载后还去 createObjectURL
  requestSeq += 1;
  releaseObjectUrl();
});
</script>

<template>
  <div class="h-full min-h-0 flex flex-col">
    <div class="mb-3 flex shrink-0 items-center gap-3 rounded-lg bg-[var(--hd-surface)] px-5 py-3">
      <DocTypeIcon :type="iconType" :size="22" />
      <h1 class="truncate text-[16px] text-[var(--hd-text-1)] font-bold">{{ file?.fileName || '文件详情' }}</h1>
      <div class="flex-1"></div>
      <!-- 20261115-chenweihua：收藏按钮 —— 已收藏显示琥珀色「已收藏」，点击即取消 -->
      <NButton
        v-if="file"
        size="small"
        ghost
        :type="favorited ? 'warning' : 'default'"
        :loading="favSaving"
        @click="toggleFavorite"
      >
        <SvgIcon icon="lucide:star" class="mr-1 text-[14px]" />
        {{ favorited ? '已收藏' : '收藏' }}
      </NButton>
      <NButton v-if="file" size="small" type="primary" ghost @click="handlePreview">在线预览</NButton>
    </div>

    <!--
      20261114-chenweihua：卡片自身纵向 flex 且不滚动 —— 预览区吃满剩余高度、信息行钉在底部。
      内嵌编辑器高度 100% 正好等于预览区，头尾都不会被裁到卡片外面。
    -->
    <div
      class="min-h-0 flex flex-col flex-1 overflow-hidden rounded-lg bg-[var(--hd-surface)]"
      :class="fullBleed ? '' : 'px-6 py-6'"
    >
      <NSpin :show="loading" class="h-full" content-class="h-full">
        <!-- 贴满模式下不留间隙，预览区上下左右都是 0 边距；信息行自己带留白 -->
        <div v-if="file" class="h-full flex flex-col" :class="fullBleed ? '' : 'gap-4'">
          <!-- 预览区：图片/占位卡可能比区域高，滚动条出在这一层；引擎组件内部自带滚动，不会撑高这里 -->
          <div class="min-h-0 w-full flex-1 overflow-y-auto">
            <img
              v-if="isImage && objectUrl"
              :src="objectUrl"
              :alt="file.fileName"
              class="mx-auto block max-w-full rounded"
            />
            <!-- PDF：统一走 NativePdfView（浏览器阅读器 + pdf.js 兜底，不被 X-Frame-Options 挡） -->
            <NativePdfView
              v-else-if="isPdf"
              class="w-full"
              :src="file.fileHref || ''"
              :file-name="file.fileName"
              :height="INLINE_PREVIEW_HEIGHT"
            />
            <!--
              20261116-chenweihua：思维导图（.smm/.xmind/.mind/.mm）直接内嵌导图阅读器，
              与「在线预览」弹窗同一引擎（simple-mind-map 只读态，可缩放/拖拽/演示），
              不再需要点按钮才能看。key 按文件重建实例，避免切文件时残留上一份画布状态。
            -->
            <MindMapPreview
              v-else-if="showMindMap"
              :key="`mm-${file.id}`"
              class="w-full"
              :url="objectUrl"
              :file-name="file.fileName"
              :height="INLINE_PREVIEW_HEIGHT"
              @error="handleMindMapError"
            />
            <!-- Office：引擎由后端路由决定，直接内嵌在详情区内，不再需要手动点预览 -->
            <OaOfficePreview
              v-else-if="inlineEngine === 'oa-office'"
              :key="`oa-${file.id}`"
              class="w-full"
              :file-id="file.id"
              :file-name="file.fileName"
              mode="view"
              :height="INLINE_PREVIEW_HEIGHT"
              @error="handleInlineEngineError"
            />
            <OnlyOfficePreview
              v-else-if="inlineEngine === 'onlyoffice'"
              :key="`oo-${file.id}`"
              class="w-full"
              :file-id="file.id"
              :file-name="file.fileName"
              mode="view"
              :height="INLINE_PREVIEW_HEIGHT"
              @error="handleInlineEngineError"
            />
            <div
              v-else
              class="mx-auto max-w-[520px] w-full rounded-lg bg-[var(--hd-placeholder)] px-6 py-10 text-center"
            >
              <DocTypeIcon :type="iconType" :size="40" class="mx-auto" />
              <div class="mt-3 text-[14px] text-[var(--hd-text-1)]">{{ file.fileName }}</div>
              <div class="mt-1 text-[12px] text-[var(--hd-text-3)]">
                {{ isImage ? '图片预览加载失败' : '暂不支持内嵌预览，可点击右上角「在线预览」' }}
              </div>
              <!-- 展示最后一个引擎给出的真实原因，避免只看到笼统的“不支持”而猜不到是环境问题 -->
              <div v-if="!isImage && failureText" class="mt-1 text-[11px] text-[var(--hd-text-4)]">
                原因：{{ failureText }}
              </div>
            </div>
          </div>

          <!-- 信息行固定在卡片底部，不参与预览区的高度分配 -->
          <div
            class="flex shrink-0 flex-wrap justify-center gap-x-5 gap-y-1 text-[12px] text-[var(--hd-text-3)]"
            :class="fullBleed ? 'px-6 py-2' : ''"
          >
            <span>大小：{{ formatSize(file.fileSize) }}</span>
            <span>修改时间：{{ file.updateTime || file.createTime || '-' }}</span>
          </div>
        </div>
        <div v-else-if="!loading" class="py-16 text-center text-[13px] text-[var(--hd-text-3)]">未找到该文件</div>
      </NSpin>
    </div>
  </div>
</template>

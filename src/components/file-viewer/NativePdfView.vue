<script setup lang="ts">
/**
 * 20261110-chenweihua：PDF 的浏览器自带阅读器视图 —— 全站唯一的一份「iframe 吃 blob 地址」实现。
 *
 * <p><b>它的定位是兜底，不是首选</b>：统一预览弹窗里 PDF 的首选通道是 Flyfish 的 pdf.js
 * （CascadeFilePreviewModal → DeptFileViewer），只有 pdf.js 接不了（后台关掉 Flyfish）
 * 或渲染失败、kkFileView 也没接住时，才轮到本组件。</p>
 *
 * <p><b>为什么浏览器内建阅读器不能当首选</b>：这条路完全依赖宿主的 PDF 插件 —— Chromium 系
 * 嵌入式 webview（IDE 内置浏览器等）不带该插件时，iframe 拿到 blob 地址不报错、不下载、
 * 什么都不画，表现就是「DevTools 里 blob 明明有内容，预览区一片空白」。pdf.js 是纯 JS 解析，
 * 字节到位就必然出画面，所以换它打头。宿主真有插件时（Chrome / Edge）浏览器内建阅读器由
 * pdfium 直接渲染，白送原生滚动、缩放、搜索、打印，才作为兜底继续用。</p>
 *
 * <p><b>为什么喂给 iframe 的地址只能是 blob</b>：后端每个响应都带 X-Frame-Options: DENY
 * （实测 /workflow/2026-11/xxx.pdf 即如此；前端 nginx 给静态资源的 SAMEORIGIN 也救不了接口响应），
 * iframe / object 直接嵌文件地址，浏览器判为拒绝嵌入 → 一片空白。
 * blob: 地址由当前文档自己创建，属同源自有数据，不受 XFO 约束，内建阅读器照常渲染。</p>
 *
 * <p><b>字节从哪来</b>：复用 URL→File 预取池（flyfish-prefetch）。业务入口点击文件时通常已经
 * 就这份文件发起过预取，这里 take 到的就是现成的 File，几乎零等待；池里没有就 start 一份再 await。
 * 鉴权头、超时、中断、LRU 全沿用池子，这里不重复实现 fetch。
 * 每份 blob 在换文件、重新载入、组件卸载时必定 revoke，不会累积整份文件的内存。</p>
 *
 * <p>用法：任何要「就地显示一个 PDF」的地方都用本组件，别再自己写 iframe 嵌文件地址。
 * 预览弹层（CascadeFilePreviewModal）与流程表单里的内嵌 PDF 都走这一份实现。
 * 宿主没带 PDF 插件时本组件自动换成 pdf.js 引擎渲染，调用方不用管档位；
 * 只有「引擎已经被调用方判过失败」的场合（弹层级联）才需要传 :engine-fallback="false"。</p>
 */
import { computed, defineAsyncComponent, onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NSpin } from 'naive-ui';
import { cancelFlyfishPrefetch, startFlyfishPrefetch, takeFlyfishPrefetch } from './flyfish-prefetch';
import { fileNameFromPath, hasBrowserPdfViewer, isFlyfishPreviewable } from './resolve-file-url';

const props = withDefaults(
  defineProps<{
    /** 文件地址（存储相对路径或 http(s) 均可，池子内部按鉴权地址归一化） */
    src: string;
    /** 展示名（含 .pdf）：参与预取池的缓存键，缺省从地址末段推断 */
    fileName?: string;
    /** 视图高度：默认撑满父容器，页面内嵌可传固定值（如 '700px'） */
    height?: string;
    /**
     * 20261110-chenweihua：宿主已经判过 pdf.js 的成败时传 false，本组件不再挂引擎。
     *
     * <p>统一预览弹窗是级联的：Flyfish 渲染失败（flyfishFailed）才会落到浏览器这一档，
     * 这里再挂一次引擎就是原地重试 —— 白下一遍字节、又失败一遍。
     * 内嵌页面（流程表单等）没有这层信息，保持默认 true，宿主没插件时自动换 pdf.js。</p>
     */
    engineFallback?: boolean;
  }>(),
  { fileName: '', height: '100%', engineFallback: true }
);

/**
 * 20261110-chenweihua：宿主没有内建 PDF 插件时的兜底渲染 —— 系统里的 pdf.js 引擎
 * （Flyfish preset-office，与统一预览弹窗的 PDF 首选通道是同一个组件）。
 *
 * <p>用 defineAsyncComponent 而不是静态 import：引擎 chunk 有 3MB 多，只有真落到
 * 「宿主没插件」这一档才需要 —— Chrome / Edge 用户一个字节都不多下。</p>
 */
const FlyfishPdfView = defineAsyncComponent(() => import('./DeptFileViewer.vue'));

/**
 * 本组件用哪一档渲染（挂载时一次判定，页面生命周期内不变）：
 * 宿主带 PDF 插件 → iframe 吃 blob 地址，由浏览器进程解析，快且自带搜索/打印；
 * 没带插件（嵌入式 webview 常见）→ 换成 pdf.js 引擎，字节到位就必然出画面，
 * 不再是「DevTools 里 blob 明明有内容，这里却一片空白」。
 */
const useIframeViewer = hasBrowserPdfViewer();

/** 阅读器可用的 blob 地址；为空表示还没取到字节 */
const objectUrl = ref('');
/** 字节都没取到（未登录 / 网络失败 / 空文件） */
const failed = ref(false);
/** pdf.js 档位渲染失败（引擎已尽力，宿主该给下载入口了），与上面的 failed 各管一档 */
const engineFailed = ref(false);
/** 载入世代号：换文件、重载入、卸载后，上一份下载回来时不再写状态、不再造 blob */
let gen = 0;
/** 当前在途（或已取到）的预取键，换文件与卸载时据此撤销，省掉无用的带宽 */
let current: { url: string; name: string } | null = null;

/** 与预取池一致的缓存键：池子按「地址 + 文件名」去重，两边算法必须一致才能命中点击时的预取 */
function prefetchName(): string {
  return props.fileName || fileNameFromPath(props.src) || 'preview.pdf';
}

/**
 * pdf.js 兜底档到底能不能上：宿主没提前判死（engineFallback）+ Flyfish 通道开着 + .pdf 在 preset-office 清单里。
 *
 * <p>后台把通道关掉（VITE_FILE_VIEWER_ENABLED=N）时别硬挂引擎 —— 挂了也渲染不出来，
 * 不如直接把「请下载后本地打开」这句实话讲清楚，免得又是一个静默空白。</p>
 */
const canPdfJs = computed(() => props.engineFallback && isFlyfishPreviewable(prefetchName()));

function revokeObjectUrl(): void {
  if (!objectUrl.value) return;
  URL.revokeObjectURL(objectUrl.value);
  objectUrl.value = '';
}

/** 换一档渲染 / 换文件 / 点重新载入：把两档的失败态一起清掉，否则失败一次就永久卡在失败文案上 */
async function load(): Promise<void> {
  gen += 1;
  const my = gen;
  revokeObjectUrl();
  failed.value = false;
  engineFailed.value = false;

  // pdf.js 档位：字节由引擎自己从预取池取，这里再拉一遍纯属重复（池子里已有的那份它照样命中）
  if (!useIframeViewer) {
    current = null;
    return;
  }

  const url = props.src;
  if (!url) {
    current = null;
    return;
  }

  const name = prefetchName();
  if (current && (current.url !== url || current.name !== name)) {
    cancelFlyfishPrefetch(current.url, current.name);
  }
  current = { url, name };

  startFlyfishPrefetch(url, name);
  const file = await takeFlyfishPrefetch(url, name);
  // 这一份已经不作数了（换文件 / 关闭 / 卸载），blob 不建、状态不写
  if (my !== gen) return;
  if (!file || file.size === 0) {
    failed.value = true;
    return;
  }
  objectUrl.value = URL.createObjectURL(file);
}

// immediate：挂载即开始取字节；换文件（地址或名字变了）自动重来，旧的 blob 立刻释放
watch([() => props.src, () => props.fileName], load, { immediate: true });

onBeforeUnmount(() => {
  // 作废在途载入，并撤掉还没消费完的预取（用户都走了，字节没必要再拉完）
  gen += 1;
  if (current) cancelFlyfishPrefetch(current.url, current.name);
  current = null;
  revokeObjectUrl();
});
</script>

<template>
  <div class="native-pdf" :style="{ height }">
    <!-- 档位一：宿主带 PDF 插件 —— iframe 吃 blob 地址 -->
    <iframe v-if="useIframeViewer && objectUrl" :src="objectUrl" class="native-pdf__frame" title="PDF 预览" />
    <div v-else-if="useIframeViewer && failed" class="native-pdf__failed">
      <slot>
        <p class="native-pdf__tip">PDF 载入失败，文件可能已删除或没有访问权限</p>
        <NButton type="primary" size="small" @click="load">重新载入</NButton>
      </slot>
    </div>
    <div v-else-if="useIframeViewer && src" class="native-pdf__loading">
      <NSpin size="large" />
    </div>
    <!--
      档位二：宿主没有 PDF 插件 —— 换成系统里的 pdf.js 引擎（字节到位就必然出画面）。
      autoFallback 保持默认 true：失败只往外抛，由下面这一块统一给文案与下载入口，
      不出现引擎自己的「预览失败 + 改用其它预览」按钮 —— 这里没有第四档可换。
    -->
    <FlyfishPdfView
      v-else-if="src && canPdfJs && !engineFailed"
      :url="src"
      :file-name="fileName"
      :height="height"
      @error="engineFailed = true"
      @unsupported="engineFailed = true"
    />
    <!-- 两档都上不了（宿主无插件 + 预览通道被关），或 pdf.js 真渲染失败：说清去向，不留静默空白 -->
    <div v-else-if="src" class="native-pdf__failed">
      <slot>
        <p class="native-pdf__tip">
          {{ canPdfJs ? 'PDF 预览失败，文件可能已损坏或没有访问权限' : '当前环境无法在线预览 PDF，请下载后在本地打开' }}
        </p>
        <NButton v-if="canPdfJs" type="primary" size="small" @click="load">重新载入</NButton>
      </slot>
    </div>
  </div>
</template>

<style scoped>
/*
 * 【为什么不用 max-height】PDF 是要滚动看的，给它 100% 高让内建查看器自己出滚动条；
 * 边框去掉，深色主题下阅读器自身的灰底与弹底色一致，不需要再补背景。
 */
.native-pdf {
  width: 100%;
  min-height: 0;
  /* 调用方给圆角时能裁掉阅读器的方角边框 */
  overflow: hidden;
}

.native-pdf__frame {
  display: block;
  width: 100%;
  height: 100%;
  min-height: 0;
  border: 0;
}

.native-pdf__failed,
.native-pdf__loading {
  display: flex;
  width: 100%;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  text-align: center;
  color: var(--n-text-color-3, #999);
}

.native-pdf__tip {
  margin: 0;
  font-size: 14px;
}
</style>

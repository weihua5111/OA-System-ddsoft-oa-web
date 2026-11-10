<script setup lang="ts">
/**
 * 20261110-chenweihua：PDF 浏览器自带阅读器 —— 全站唯一的一份 PDF 渲染实现。
 *
 * <p><b>为什么只用浏览器内建阅读器</b>：系统里的 pdf.js 通道（open-file-viewer、Flyfish）
 * 对扫描件和大文件会报「PDF Preview Failed」，而 Chrome/Edge 自带的 pdfium 阅读器对这些
 * 文件都能直出，还白送原生滚动、缩放、搜索、打印，且不额外加载任何解析脚本。</p>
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
 * 预览弹层（CascadeFilePreviewModal）与流程表单里的内嵌 PDF 都走这一份实现。</p>
 */
import { onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NSpin } from 'naive-ui';
import { cancelFlyfishPrefetch, startFlyfishPrefetch, takeFlyfishPrefetch } from './flyfish-prefetch';
import { fileNameFromPath, hasBrowserPdfViewer } from './resolve-file-url';

const props = withDefaults(
  defineProps<{
    /** 文件地址（存储相对路径或 http(s) 均可，池子内部按鉴权地址归一化） */
    src: string;
    /** 展示名（含 .pdf）：参与预取池的缓存键，缺省从地址末段推断 */
    fileName?: string;
    /** 视图高度：默认撑满父容器，页面内嵌可传固定值（如 '700px'） */
    height?: string;
  }>(),
  { fileName: '', height: '100%' }
);

/** 阅读器可用的 blob 地址；为空表示还没取到字节 */
const objectUrl = ref('');
/** 字节都没取到（未登录 / 网络失败 / 空文件） */
const failed = ref(false);
/**
 * 失败原因：默认那句「文件可能已删除或没有访问权限」只覆盖取字节失败。
 * 宿主没有内建 PDF 插件时（嵌入式 webview 常见）是另一回事，混在一起说会把人往
 * 权限方向带偏，所以这里带上具体原因给默认插槽用。
 */
const failReason = ref('');
/** 载入世代号：换文件、重载入、卸载后，上一份下载回来时不再写状态、不再造 blob */
let gen = 0;
/** 当前在途（或已取到）的预取键，换文件与卸载时据此撤销，省掉无用的带宽 */
let current: { url: string; name: string } | null = null;

/** 与预取池一致的缓存键：池子按「地址 + 文件名」去重，两边算法必须一致才能命中点击时的预取 */
function prefetchName(): string {
  return props.fileName || fileNameFromPath(props.src) || 'preview.pdf';
}

function revokeObjectUrl(): void {
  if (!objectUrl.value) return;
  URL.revokeObjectURL(objectUrl.value);
  objectUrl.value = '';
}

/** 取这份 PDF 的字节，转成浏览器阅读器可用的 blob 地址 */
async function load(): Promise<void> {
  gen += 1;
  const my = gen;
  revokeObjectUrl();
  failed.value = false;
  failReason.value = '';

  // 宿主压根没有内建 PDF 阅读器：iframe 喂 blob 地址不报错、不下载、什么都不画，
  // 表现就是「DevTools 里 blob 明明有内容，这里却一片空白」。与其留白，直接给原因 + 下载入口。
  // 统一预览弹窗里的 PDF 不会走到这条分支 —— CascadeFilePreviewModal 已按同一判定
  // 整链降级到 Flyfish 的 pdf.js 通道；本组件被页面直接内嵌（流程表单等）时才靠这里兜底。
  if (props.src && !hasBrowserPdfViewer()) {
    failed.value = true;
    failReason.value = '当前浏览器没有内建 PDF 阅读器，请下载到本地查看或换 Chrome / Edge 打开';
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
    <iframe v-if="objectUrl" :src="objectUrl" class="native-pdf__frame" title="PDF 预览" />
    <div v-else-if="failed" class="native-pdf__failed">
      <slot>
        <p class="native-pdf__tip">{{ failReason || 'PDF 载入失败，文件可能已删除或没有访问权限' }}</p>
        <NButton type="primary" size="small" @click="load">重新载入</NButton>
      </slot>
    </div>
    <div v-else-if="src" class="native-pdf__loading">
      <NSpin size="large" />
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

<script setup lang="ts">
/**
 * 信息平台 - 信息详情页（收敛后的唯一详情实现，替代旧 views/info/article/detail）
 * 设计：左侧工具栏（阅读/点赞/收藏/分享/全屏）+ 大标题 + 发布信息行 + 封面或视频 + 正文 + 附件 + 评论区
 * 依赖：/fe/info-c/article/{detail,share}/*、/fe/info-c/interact/{like,collect,read}/{id}、
 *       InfoArticleReplies（评论区的 /fe/info-c/reply/*）
 * 约束：
 * - 后端全局 Jackson 把数字序列化成字符串，计数与点赞返回值取回后必须 Number() 再用；
 * - 正文是后端下发的富文本，渲染前先过 sanitizeRichTextHtml，不能直接 v-html；
 * - 工具栏只保留后端真有对应能力的项，翻译/AI 概括没有接口支撑，不放进来当摆设。
 */
import { computed, onActivated, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NEmpty, NIcon, NSpin, NTag, useMessage } from 'naive-ui';
import { fetchInfoArticleDetail, saveInfoArticleShare } from '@/service/api/info/article';
import { saveInfoCollect, saveInfoLike, saveInfoRead } from '@/service/api/info/interaction';
import type { InfoArticle } from '@/service/api/info/types';
import { formatTime, resolveMediaUrl } from '@/utils/info';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import InfoArticleReplies from '@/components/Info/InfoArticleReplies.vue';

// 组件名与路由名保持一致：KeepAlive 的 include 按路由名收集，名字对不上就缓存不到，
// 每次切回这个标签页都要重新拉一遍接口（表现为「点开很慢」）
// eslint-disable-next-line vue/component-definition-name-casing -- 刻意用路由名（info_news_detail），不能用 PascalCase
defineOptions({ name: 'info_news_detail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

const newsId = computed(() => String(route.params.id || ''));

/** 文章数据（null 表示没取到，用来区分「加载中」和「文章不存在」） */
const article = ref<InfoArticle | null>(null);
const loading = ref(true);

/** 互动状态 */
const liked = ref(false);
const collected = ref(false);
const likeCount = ref(0);
const readCount = ref(0);
const commentCount = ref(0);

/** 后端数字下发成字符串，统一转数值，空值按 0 计 */
function toCount(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isNaN(n) ? 0 : n;
}

/** 视频地址（视频文章取 onlineVideo / videoUrl） */
const videoSrc = computed(() => resolveMediaUrl(article.value?.onlineVideo || article.value?.videoUrl || ''));
const isVideo = computed(() => Boolean(article.value?.videoType) || Boolean(videoSrc.value));

/** 评论区是否关闭：口径是 info_article.comment_switch（0开 1关），不是封面类型 */
const commentClosed = computed(() => article.value?.commentSwitch === '1');

/** 附件列表（info_article.files 存 JSON 数组：[{name,url,size,type}]） */
interface AttachItem {
  name?: string;
  fileName?: string;
  url?: string;
  fileUrl?: string;
}
const attachList = computed<AttachItem[]>(() => {
  const raw = article.value?.files;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    // files 不是合法 JSON 时按「没有附件」处理，正文本身仍然要能看
    return [];
  }
});

function openAttach(item: AttachItem) {
  const url = resolveMediaUrl(item.url || item.fileUrl || '');
  if (!url) {
    message.warning('该附件没有可访问的地址');
    return;
  }
  window.open(url, '_blank');
}

/**
 * 上报阅读：详情每打开一次记一条 info_article_read 流水。
 * 只在真正「打开文章」时调用，点赞/收藏后的状态刷新不再重复计数。
 */
async function reportRead() {
  try {
    const { data } = await saveInfoRead(newsId.value);
    if (data === true) {
      readCount.value += 1;
    }
  } catch {
    // 阅读上报失败不该打扰用户，也不影响正文展示
  }
}

/** 取详情并回填互动状态；options.reportRead=false 时只刷新状态，不再累计阅读量 */
async function loadDetail(options: { reportRead?: boolean } = {}) {
  if (!newsId.value) {
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    const { data, error } = await fetchInfoArticleDetail(newsId.value);
    if (error || !data?.id) {
      article.value = null;
      return;
    }
    article.value = data;
    likeCount.value = toCount(data.likeCount);
    readCount.value = toCount(data.readCount);
    commentCount.value = toCount(data.commentCount);
    liked.value = data.likeFlag === '1';
    collected.value = data.collectionFlag === '1';
    if (options.reportRead !== false) {
      await reportRead();
    }
  } catch {
    article.value = null;
    message.error('文章加载失败');
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadDetail();
});

// 路由参数变化时重新拉取：详情页路径带 :id，同一个 tab 内跳到另一篇文章时
// 组件实例会被复用，onMounted 不会再触发，不监听就会一直显示上一篇的内容
watch(newsId, () => {
  loadDetail();
});

// KeepAlive 缓存实例被切回时刷新一次：点赞/收藏状态与阅读数可能已在别处变化。
// 用激活计数跳过首次（首次由 onMounted 负责），避免同一轮挂载发两次请求。
let activateCount = 0;
onActivated(() => {
  activateCount += 1;
  if (activateCount > 1) {
    loadDetail();
  }
});

/**
 * 点赞/收藏：后端返回的是切换后的状态标志（1已赞/已收藏，0已取消），不是总数，
 * 因此拿它更新布尔态，再重新取一次详情把计数刷新成后端口径。
 */
async function toggleInteraction(kind: 'like' | 'collect') {
  const request = kind === 'like' ? saveInfoLike : saveInfoCollect;
  try {
    const { data, error } = await request(newsId.value);
    if (error) {
      message.error(error.message || '操作失败');
      return;
    }
    const on = Number(data) === 1;
    if (kind === 'like') {
      liked.value = on;
    } else {
      collected.value = on;
    }
    await loadDetail({ reportRead: false });
  } catch {
    message.error('操作失败');
  }
}

/** 分享：先让后端 share_count +1，再走系统分享面板，不支持的浏览器退回复制链接 */
async function handleShare() {
  const url = window.location.href;
  try {
    await saveInfoArticleShare(newsId.value);
  } catch {
    // 计数失败不影响把链接给出去
  }
  if (window.navigator.share) {
    window.navigator.share({ title: article.value?.articleTitle || '', url }).catch(() => {});
    return;
  }
  try {
    await window.navigator.clipboard.writeText(url);
    message.success('链接已复制');
  } catch {
    message.warning(`请手动复制链接：${url}`);
  }
}

/** 全屏：走浏览器原生 Fullscreen API；用户按 Esc 退出也要同步按钮状态，所以监听 fullscreenchange */
const isFullscreen = ref(false);

function syncFullscreenState() {
  isFullscreen.value = Boolean(document.fullscreenElement);
}

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    message.warning('当前浏览器不允许进入全屏');
    return;
  }
  syncFullscreenState();
}

onMounted(() => {
  document.addEventListener('fullscreenchange', syncFullscreenState);
});
onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', syncFullscreenState);
});
</script>

<template>
  <div class="info-news-detail">
    <!-- 顶部标题栏 -->
    <div class="detail-header">
      <div class="header-left">
        <span class="breadcrumb">{{ article?.columnName || '信息' }}</span>
        <span v-if="article?.className" class="breadcrumb">/ {{ article.className }}</span>
        <NTag v-if="article?.topFlag === '1'" type="error" size="small">置顶</NTag>
        <NTag v-if="article?.eliteFlag === '1'" type="warning" size="small">精华</NTag>
      </div>
      <div class="header-center">
        <h1 class="header-title">{{ article?.articleTitle || '' }}</h1>
      </div>
      <div class="header-right">
        <NButton text class="header-btn" title="重新加载" @click="loadDetail()">
          <NIcon size="18"><i class="i-ant-reload-outlined" /></NIcon>
        </NButton>
        <NButton text class="header-btn" title="关闭" @click="router.back()">
          <NIcon size="20"><i class="i-ant-close-outlined" /></NIcon>
        </NButton>
      </div>
    </div>

    <NSpin :show="loading" content-style="width: 100%">
      <div class="detail-body">
        <!-- 左侧工具栏：只放后端真有对应能力的项 -->
        <div class="left-tools">
          <div class="tool-item">
            <div class="tool-icon">
              <NIcon size="18"><i class="i-ant-eye-outlined" /></NIcon>
            </div>
            <span class="tool-label">{{ readCount }}</span>
          </div>

          <div class="tool-item" role="button" tabindex="0" @click="toggleInteraction('like')">
            <div class="tool-icon" :class="{ active: liked }">
              <NIcon size="18">
                <i :class="liked ? 'i-ant-like-filled' : 'i-ant-like-outlined'" />
              </NIcon>
            </div>
            <span class="tool-label" :class="{ active: liked }">{{ likeCount }}</span>
          </div>

          <div class="tool-item" role="button" tabindex="0" @click="toggleInteraction('collect')">
            <div class="tool-icon" :class="{ active: collected }">
              <NIcon size="18">
                <i :class="collected ? 'i-ant-star-filled' : 'i-ant-star-outlined'" />
              </NIcon>
            </div>
            <span class="tool-label" :class="{ active: collected }">{{ collected ? '已收藏' : '收藏' }}</span>
          </div>

          <div class="tool-item" role="button" tabindex="0" @click="handleShare">
            <div class="tool-icon">
              <NIcon size="18"><i class="i-ant-share-alt-outlined" /></NIcon>
            </div>
            <span class="tool-label">分享</span>
          </div>

          <div class="tool-item" role="button" tabindex="0" @click="toggleFullscreen">
            <div class="tool-icon" :class="{ active: isFullscreen }">
              <NIcon size="18">
                <i :class="isFullscreen ? 'i-ant-fullscreen-exit-outlined' : 'i-ant-fullscreen-outlined'" />
              </NIcon>
            </div>
            <span class="tool-label">{{ isFullscreen ? '退出' : '全屏' }}</span>
          </div>
        </div>

        <!-- 中间内容 -->
        <div class="content-area">
          <NEmpty v-if="!article && !loading" description="文章不存在或已被删除" />

          <div v-else class="content-inner">
            <!--
              发布信息口径与信息列表一致：
              发布人=user_name、发布人部门=后端 join sys_dept 得到的 deptName、发布时间=createTime。
              缺哪个就不显示哪个，不用「未知/--」这类占位词顶掉真实数据。
            -->
            <div v-if="article?.userName || article?.deptName || article?.createTime" class="article-info-row">
              <span v-if="article?.userName" class="info-cell">
                <i class="i-ant-user-outlined info-icon" />
                发布人：{{ article.userName }}
              </span>
              <span v-if="article?.deptName" class="info-cell">
                <i class="i-ant-team-outlined info-icon" />
                发布人部门：{{ article.deptName }}
              </span>
              <span v-if="article?.createTime" class="info-cell">
                <i class="i-ant-calendar-outlined info-icon" />
                发布时间：{{ formatTime(article.createTime) }}
              </span>
            </div>

            <div v-if="isVideo && videoSrc" class="article-video">
              <video :src="videoSrc" controls />
            </div>

            <div v-else-if="article?.image" class="article-cover">
              <img :src="resolveMediaUrl(article.image)" alt="cover" />
            </div>

            <div class="article-content" v-html="sanitizeRichTextHtml(article?.articleContent)" />

            <!-- 附件下载区 -->
            <div v-if="attachList.length" class="attach-section">
              <div class="attach-title">附件（{{ attachList.length }}）</div>
              <div class="attach-list">
                <div
                  v-for="(item, i) in attachList"
                  :key="i"
                  class="attach-item"
                  role="button"
                  tabindex="0"
                  @click="openAttach(item)"
                >
                  <NIcon class="attach-icon"><i class="i-ant-paper-clip-outlined" /></NIcon>
                  <span class="attach-name">{{ item.name || item.fileName || '未命名文件' }}</span>
                </div>
              </div>
            </div>

            <!-- 评论区（两级回复，含发布/删除/点赞/审核/置顶/加精/采纳） -->
            <InfoArticleReplies
              :article-id="newsId"
              :closed="commentClosed"
              :author-id="article?.userId"
              @count="commentCount = $event"
            />
          </div>
        </div>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.info-news-detail {
  min-height: 100%;
  padding: 0;
}

.detail-header {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  padding: 16px 24px;
  background: #fff;
  border-bottom: 1px solid #e8e8e8;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.header-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.header-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.header-title {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
  color: #333;
}

.header-btn {
  color: #666;
}

.breadcrumb {
  font-size: 14px;
  color: #666;
}

/*
 * 根节点被全局规则 `.page-host > div` 变成了 flex column，本块作为它的子项一旦写 margin: 0 auto，
 * 交叉轴就会从 stretch 退回按内容收缩，正文区只剩几百像素宽 —— 所以这里显式占满整行。
 */
.detail-body {
  display: flex;
  gap: 24px;
  box-sizing: border-box;
  width: 100%;
  /* 左右不留白，让正文区与顶部标题栏同宽 */
  padding: 24px 0;
}

.left-tools {
  display: flex;
  flex-direction: column;
  gap: 20px;
  flex-shrink: 0;
  padding-left: 24px;
}

.tool-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

.tool-icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
  border: 1px solid #eee;
  transition: all 0.2s;
}

.tool-icon:hover {
  color: #1890ff;
  border-color: #1890ff;
}

.tool-icon.active {
  color: #faad14;
  border-color: #faad14;
  background: #fffbe6;
}

.tool-label {
  font-size: 12px;
  color: #666;
}

.tool-label.active {
  color: #faad14;
}

.content-area {
  flex: 1;
  min-width: 0;
  background: #fff;
  border-radius: 8px;
  padding: 24px;
}

.content-inner {
  max-width: 100%;
  margin: 0 auto;
}

/* 发布信息行：紧跟标题栏下方、正文/封面之上，居中浅灰 */
.article-info-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px 24px;
  padding-bottom: 16px;
  margin-bottom: 16px;
  border-bottom: 1px solid #f0f0f0;
  font-size: 13px;
  color: #888;
}

.info-cell {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.info-icon {
  font-size: 14px;
  color: #bbb;
}

.article-cover {
  margin: 24px 0;
  border-radius: 8px;
  overflow: hidden;
}

.article-cover img {
  width: 100%;
  display: block;
}

.article-video {
  margin: 24px 0;
  border-radius: 8px;
  overflow: hidden;
  background: #000;
}

.article-video video {
  width: 100%;
  max-height: 480px;
  display: block;
}

.article-content {
  font-size: 15px;
  line-height: 1.8;
  color: #333;
}

.article-content p {
  text-indent: 2em;
  margin-bottom: 16px;
}

.attach-section {
  margin-top: 24px;
  padding: 16px;
  border-radius: 8px;
  background: #fafafa;
}

.attach-title {
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.attach-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.attach-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #1890ff;
  cursor: pointer;
}

.attach-item:hover {
  text-decoration: underline;
}

.attach-icon {
  font-size: 14px;
}
</style>

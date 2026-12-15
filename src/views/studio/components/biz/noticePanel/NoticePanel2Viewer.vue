<!--
  20261006-chenweihua
  NoticePanel2Viewer — 公告中心
  轮播公告 + 折叠公告列表（重要标记/附件）
  20261214-chenweihua: 去掉标题栏右侧的「全部/重要/普通」筛选条（用户要求不要）。
  20261214-chenweihua: 顶部轮播可绑定后台轮播图（图片背景 + 链接跳转），列表可绑定信息栏目（真实文章）；
                      帧数为 0 时整块轮播不渲染，idx 越界统一走 cur 兜底。
  20261214-chenweihua: 公告行绑定真实文章后点击改为在新窗口打开文章详情（不再在卡片内折叠展开），
                      行尾箭头随之显示 ↗；无 url 的演示数据仍走折叠。
  20261214-chenweihua: 详情地址改由 itemHref 统一给出 —— url 是后补字段，此前同步进文档的公告没有它，
                      只认 url 会让这批存量条目点开仍是折叠；改按 id 类型兜底（雪花串=真实文章）后即可直接跳详情。
  20261214-chenweihua: 轮播底部指示点（div.nop2__dots）整条移除，帧标题 div.nop2__banner-title 改为通栏贴帧底的黑色半透明细条（字号字重同列表标题）。
  20261214-chenweihua: 公告行尾的折叠箭头 span.nop2__fold-arrow（↗ / ▾）整条移除，行内只剩徽标 + 标题 + 日期。
  20261006-chenweihua: 接入统一标题栏契约（showBuiltinTitle/builtinMore）；补 banner 图标、轮播左右箭头、附件下载日志
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 公告中心：轮播 + 折叠列表
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
// 20261214-chenweihua：轮播帧可配置跳转链接，外链统一走协议白名单
import { resolveSafeUrl, safeOpenUrl } from '@/utils/safeUrl';
// 20261215-chenweihua：发布时间取自后端 ISO 串，统一走 formatCellTime（映射侧不动，避免改变已保存配置的数据结构）
import { formatCellTime } from '@/utils/format';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';
import { resolveBizList } from '../../../core/data/bizData';

interface TopNotice {
  id: number;
  title: string;
  time: string;
  type: string;
  color1: string;
  color2: string;
  /**
   * 20261214-chenweihua：设置面板绑定后台轮播图后写入图片地址。
   * 有值 → 该帧渲染图片背景（渐变兜底不再使用），图标/徽章/标题/时间按需隐藏；
   * 无值 → 维持原来的渐变文案帧。
   */
  image?: string;
  /** 点击跳转地址（轮播明细 linkUrl），为空则整帧不可点 */
  url?: string;
  /** 打开方式：'new' 新窗口，其余当前窗口 */
  openMode?: string;
}
interface Notice {
  /**
   * 20261214-chenweihua：改为 number | string。
   * 后台文章 id 是雪花 ID（字符串，Number() 会丢精度），写进 config 后这里的折叠展开
   * 靠 id 全等比对，必须保持字符串原样，不能强转数字。
   */
  id: number | string;
  title: string;
  content: string;
  dept: string;
  time: string;
  publishTime: string;
  type: string;
  isImportant: boolean;
  attachments?: string[];
  /**
   * 20261214-chenweihua：设置面板绑定信息栏目后写入的文章地址。
   * 有值 → 点击整行在新窗口打开文章详情（不再在卡片内折叠展开）；
   * 无值 → 交给 itemHref 判定：真实文章（字符串 id）兜出详情页地址，演示数据走卡片内折叠。
   */
  url?: string;
}
interface NoticePanel2Config {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  topNotices?: TopNotice[];
  notices?: Notice[];
  autoPlayMs?: number;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: NoticePanel2Config;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 440 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const defaultBanners: TopNotice[] = [
  {
    id: 1,
    title: '关于2024年度战略目标的通知',
    time: '2024-04-15',
    type: '公司要闻',
    color1: '#667eea',
    color2: '#764ba2'
  },
  { id: 2, title: '系统维护升级公告', time: '2024-04-14', type: '系统通知', color1: '#f093fb', color2: '#f5576c' },
  { id: 3, title: '五一假期安排通知', time: '2024-04-13', type: '行政公告', color1: '#4facfe', color2: '#00f2fe' }
];
const defaultNotices: Notice[] = [
  {
    id: 1,
    title: '关于2024年度战略目标的通知',
    content:
      '根据公司董事会决议，现将2024年度战略目标发布如下：一、营收目标：同比增长30%；二、市场份额：提升5个百分点；三、客户满意度：达到95%以上。',
    dept: '董事会办公室',
    time: '2024-04-15',
    publishTime: '2024-04-15 09:00',
    type: '公司要闻',
    isImportant: true,
    attachments: ['2024年度战略目标.pdf', '战略规划书.docx']
  },
  {
    id: 2,
    title: 'OA系统升级维护通知',
    content:
      '为提升系统性能，我司将于本周日凌晨2:00-6:00进行系统升级维护，届时系统将暂停服务，请各部门提前做好工作安排。',
    dept: 'IT信息部',
    time: '2024-04-14',
    publishTime: '2024-04-14 15:00',
    type: '系统通知',
    isImportant: false
  },
  {
    id: 3,
    title: '五一劳动节放假安排',
    content:
      '根据国家法定节假日规定，2024年五一劳动节放假安排如下：5月1日至5月5日放假调休，共5天。4月28日（星期日）、5月11日（星期六）上班。',
    dept: '行政部',
    time: '2024-04-13',
    publishTime: '2024-04-13 10:00',
    type: '行政公告',
    isImportant: true,
    attachments: ['假期值班表.xlsx']
  },
  {
    id: 4,
    title: '财务报销制度调整通知',
    content:
      '为规范财务报销流程，提高工作效率，现对部分报销制度进行调整，主要涉及差旅费标准、招待费标准等，请各部门知悉。',
    dept: '财务部',
    time: '2024-04-12',
    publishTime: '2024-04-12 14:00',
    type: '制度通知',
    isImportant: false
  }
];

const idx = ref(0);
const openId = ref<number | string | null>(1);
const downloadLogs = ref<string[]>([]);

const banners = computed(() => resolveBizList<TopNotice>(props.config, 'topNotices', { mock: defaultBanners }));
/**
 * 20261214-chenweihua：当前帧统一从这里取，不再在模板里直接 banners[idx]。
 * 设置面板改绑轮播图 / 清空栏目会实时改写 config，帧数可能变少，
 * 越界时（idx >= length）直接取会抛 undefined 读属性，画布整块白掉。
 */
const cur = computed<TopNotice | null>(() => banners.value[idx.value] ?? banners.value[0] ?? null);
const notices = computed(() => resolveBizList<Notice>(props.config, 'notices', { mock: defaultNotices }));
const autoPlayMs = computed(() => props.config?.autoPlayMs ?? 6000);
const title = computed(() => props.config?.title || '公告中心');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#fff'
}));

function slide(delta: number) {
  const len = banners.value.length;
  if (!len) return;
  idx.value = (idx.value + delta + len) % len;
}

/**
 * 20261214-chenweihua：绑定后台轮播图的帧走图片背景，未绑定的帧维持渐变。
 * 图片上压一层半透明黑，保证白色文案（徽章/标题/时间）在任何底图上都可读。
 */
function slideStyle(b: TopNotice) {
  if (b.image) {
    // 地址里的引号/反斜杠会被 url("...") 截断，先剔除，防止整条 background 被改写
    const src = b.image.replace(/["\\]/g, '');
    return {
      background: `linear-gradient(rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.35)), url("${src}") center / cover no-repeat`
    };
  }
  return { background: `linear-gradient(135deg, ${b.color1} 0%, ${b.color2} 100%)` };
}

/**
 * 点击轮播帧：与工作台 / 服务大厅横幅同一口径 ——
 * 链接来自后台轮播配置，javascript:/data: 载荷点击即执行，跳转前统一过协议白名单，
 * 不在白名单（resolveSafeUrl 返回空串）时静默忽略。
 */
function openSlide(b: TopNotice) {
  if (!b.url) return;
  if (b.openMode === 'new') {
    safeOpenUrl(b.url);
    return;
  }
  const safe = resolveSafeUrl(b.url);
  if (safe) window.location.href = safe;
}

let timer: ReturnType<typeof setInterval> | null = null;
onMounted(() => {
  timer = setInterval(() => {
    // 清空轮播（config.topNotices = []）后帧数为 0，取模会得 NaN，这里直接跳过
    if (!banners.value.length) return;
    idx.value = (idx.value + 1) % banners.value.length;
  }, autoPlayMs.value);
});
onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});

function toggle(id: number | string) {
  openId.value = openId.value === id ? null : id;
}

/**
 * 20261214-chenweihua：公告行的跳转地址，空串表示「不可跳，点击走卡片内折叠」。
 * url 是后补的字段，此前同步进文档的条目没有它，只认 url 会让这批存量条目继续被展开；
 * 而真实文章 id 在 config 里是雪花字符串、内置演示数据的 id 是 1~4 的数字，
 * 用类型就能把两者分开，存量文档不用重新同步一次才能跳详情。
 */
function itemHref(notice: Notice): string {
  if (notice.url) return notice.url;
  return typeof notice.id === 'string' ? `/info/news/detail/${notice.id}?_full=1` : '';
}

/**
 * 20261214-chenweihua：点击公告行 —— 真实文章一律新窗口打开详情页，不再在卡片内折叠正文；
 * 跳转与轮播帧同一协议白名单（javascript:/data: 载荷点击即执行，必须先过 resolveSafeUrl）。
 * 只有内置演示数据（无地址）保留折叠，否则未绑定后台数据的画布卡片点开是空白。
 */
function onItemClick(notice: Notice) {
  const href = itemHref(notice);
  if (href) {
    safeOpenUrl(href);
    return;
  }
  toggle(notice.id);
}
function handleDownload(file: string) {
  const log = `已下载 ${file}（${new Date().toLocaleTimeString('zh-CN', { hour12: false })}）`;
  downloadLogs.value = [log, ...downloadLogs.value].slice(0, 3);
}
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="nop2" :style="rootStyle">
    <div class="nop2__header">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
    </div>
    <div class="nop2__body">
      <!--
        20261214-chenweihua：轮播帧改为可绑定后台轮播图（设置面板写回 config.topNotices）。
        帧数为 0（清空轮播图 / 该轮播无图片）时整块不渲染，与工作台卡片同一处理；
        只剩 1 帧时左右箭头没有意义，一并隐藏；指示点按用户要求整条移除（切帧只留箭头与自动轮播）。
      -->
      <div v-if="cur" class="nop2__carousel">
        <button
          v-if="banners.length > 1"
          class="nop2__arrow nop2__arrow--prev"
          type="button"
          aria-label="上一张"
          @click="slide(-1)"
        >
          ‹
        </button>
        <button
          v-if="banners.length > 1"
          class="nop2__arrow nop2__arrow--next"
          type="button"
          aria-label="下一张"
          @click="slide(1)"
        >
          ›
        </button>
        <div
          class="nop2__slide"
          :class="{ 'nop2__slide--link': !!cur.url }"
          :style="slideStyle(cur)"
          :role="cur.url ? 'button' : undefined"
          :tabindex="cur.url ? 0 : undefined"
          @click="openSlide(cur)"
          @keydown.enter="openSlide(cur)"
        >
          <!-- 图片帧不再叠内置喇叭图标，渐变帧维持原样 -->
          <i v-if="!cur.image" class="nop2__banner-icon i-lucide-megaphone" />
          <span v-if="cur.type" class="nop2__badge">{{ cur.type }}</span>
          <div v-if="cur.title" class="nop2__banner-title">{{ cur.title }}</div>
          <div v-if="cur.time" class="nop2__banner-time">{{ cur.time }}</div>
        </div>
      </div>
      <div class="nop2__list">
        <div
          v-for="notice in notices"
          :key="notice.id"
          class="nop2__item"
          :class="{ 'nop2__item--open': openId === notice.id }"
        >
          <button class="nop2__item-header" type="button" @click="onItemClick(notice)">
            <span v-if="notice.isImportant" class="nop2__important">重要</span>
            <span class="nop2__item-title">{{ notice.title }}</span>
            <span class="nop2__item-time">{{ notice.time }}</span>
          </button>
          <div v-if="openId === notice.id" class="nop2__detail">
            <div class="nop2__detail-row">
              <span class="nop2__label">发布部门:</span>
              {{ notice.dept }}
            </div>
            <div class="nop2__detail-row">
              <span class="nop2__label">发布时间:</span>
              {{ formatCellTime(notice.publishTime) }}
            </div>
            <div class="nop2__text">{{ notice.content }}</div>
            <div v-if="notice.attachments && notice.attachments.length > 0" class="nop2__files">
              <span class="nop2__label">附件:</span>
              <button
                v-for="(file, fi) in notice.attachments"
                :key="fi"
                class="nop2__file"
                type="button"
                @click="handleDownload(file)"
              >
                <i class="i-lucide-paperclip" />
                {{ file }}
              </button>
            </div>
          </div>
        </div>
        <div v-if="notices.length === 0" class="nop2__empty">暂无公告</div>
      </div>
      <div v-if="downloadLogs.length" class="nop2__logs">
        <div v-for="(log, li) in downloadLogs" :key="li" class="nop2__log">{{ log }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.nop2 {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
/*
 * 20261214-chenweihua：这里原先右侧并排了「全部/重要/普通」筛选条（.nop2__seg 一组样式），
 * 按用户要求整条删除。头部现在只剩 PanelHeader 一个子元素：父级 .nop2 是 flex 列、
 * 交叉轴默认 stretch，标题栏自身就会占满整行，所以外层不再需要 flex + :deep 撑宽，
 * 只保留底色。
 */
.nop2__header {
  background: rgb(var(--container-bg-color, 255 255 255));
}
.nop2__body {
  flex: 1;
  padding: 12px 16px;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.nop2__carousel {
  position: relative;
  margin-bottom: 16px;
}
.nop2__slide {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  height: 140px;
  /*
   * 20261214-chenweihua：下内边距归零。标题是一条通栏深色底，按用户要求要贴到帧的下边缘，
   * 贴底距离完全由这条下内边距决定；左右 20px 必须保留 —— 通栏条是用等值负外边距撑出去的，
   * 改这里会连带把条挤出帧外。
   */
  padding: 20px 20px 0;
  border-radius: 8px;
  color: #fff;
  overflow: hidden;
}
.nop2__banner-icon {
  position: absolute;
  top: 12px;
  right: 16px;
  width: 36px;
  height: 36px;
  opacity: 0.35;
}
/* 20261214-chenweihua：绑定后台轮播图且配了链接的帧才可点，光标提示要跟着链接走 */
.nop2__slide--link {
  cursor: pointer;
}
.nop2__badge {
  display: inline-flex;
  padding: 4px 12px;
  background: rgba(255, 255, 255, 0.2);
  font-size: 12px;
  border-radius: 4px;
  margin-bottom: 12px;
}
/*
 * 20261214-chenweihua：标题由「垂直居中」改为贴帧底 + 通栏黑色半透明底。
 * · 贴底：.nop2__slide 是 flex 列，auto 外边距的分配优先级高于 justify-content: center，
 *   标题拿到全部剩余空间后整体沉到底部，再配帧的 0 下内边距正好贴住帧的下边缘。
 * · 通栏：.nop2__slide 是 align-items: flex-start，只写 align-self: stretch 最多铺到内容盒
 *   （左右各有 20px 内边距），故再用等值负外边距撑到帧的左右边缘，并用同值内边距把文字
 *   推回原来的左起点；色块的下圆角不用管，.nop2__slide 的 overflow: hidden + 8px 圆角会裁掉。
 * · 深色底：绑定后台轮播图后标题压在任意图片上，浅色底图会让白字糊成一片，
 *   垫一层深色比加深整帧遮罩划算 —— 遮罩会把整张图一起压暗。
 * · 字号字重与下方列表行的 span.nop2__item-title 取同一档（14px / 500）并同样单行省略，
 *   整帧 140px，再用 18px 粗体加 12px 纵向内边距，色块会吃掉近三分之一高度。
 * · 左右内边距 13px 让文字与下方列表标题在同一条竖线上：色块用负外边距铺到帧边缘，
 *   而轮播帧与列表行的左缘都停在 body 的 16px 内边距上，列表标题再往里是
 *   1px 行边框 + 12px 行内边距 = 13px，色块内照抄这个值即可。
 */
.nop2__banner-title {
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: auto;
  align-self: stretch;
  margin-right: -20px;
  margin-left: -20px;
  padding: 3px 13px;
  background: rgba(0, 0, 0, 0.45);
}
.nop2__banner-time {
  font-size: 12px;
  opacity: 0.8;
  margin-top: 8px;
  /* 帧的下内边距已归零给标题让位；内置演示帧还有这一行排在标题之后，
     补 6px 下边距避免日期直接粘在帧的下边缘（绑定后台轮播图时 time 为空，不受影响） */
  padding-bottom: 6px;
}
.nop2__arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 2;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.25);
  color: #fff;
  font-size: 16px;
  cursor: pointer;
  transition: background 0.15s;
}
.nop2__arrow:hover {
  background: rgba(0, 0, 0, 0.45);
}
.nop2__arrow--prev {
  left: 8px;
}
.nop2__arrow--next {
  right: 8px;
}
.nop2__list {
  flex: 1;
  overflow-y: auto;
}
.nop2__item {
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  margin-bottom: 8px;
  overflow: hidden;
}
.nop2__item--open {
  border-color: #409eff;
}
.nop2__item-header {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 12px;
  border: none;
  background: rgb(var(--container-bg-color, 255 255 255));
  cursor: pointer;
  text-align: left;
}
.nop2__item-header:hover {
  background: var(--fill-2, rgb(247, 248, 250));
}
.nop2__important {
  padding: 1px 6px;
  border-radius: 3px;
  background: #f5222d;
  color: #fff;
  font-size: 11px;
  flex-shrink: 0;
}
.nop2__item-title {
  flex: 1;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nop2__item-time {
  font-size: 12px;
  color: #999;
  flex-shrink: 0;
}
.nop2__detail {
  padding: 12px;
  background: #f9fafb;
  border-top: 1px solid #eef0f3;
}
.nop2__detail-row {
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 8px;
}
.nop2__label {
  color: #666;
  margin-right: 8px;
}
.nop2__text {
  font-size: 13px;
  color: #666;
  line-height: 1.6;
  margin-bottom: 12px;
}
.nop2__files {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 13px;
  align-items: center;
}
.nop2__file {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: none;
  color: #1890ff;
  cursor: pointer;
  font-size: 13px;
}
.nop2__file i {
  width: 13px;
  height: 13px;
}
.nop2__file:hover {
  text-decoration: underline;
}
.nop2__empty {
  padding: 32px;
  text-align: center;
  color: var(--text-4, rgb(187, 187, 187));
}
.nop2__logs {
  padding-top: 8px;
  border-top: 1px dashed var(--line-color, rgba(0, 0, 0, 0.08));
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  line-height: 1.8;
  flex-shrink: 0;
}
.nop2__log::before {
  content: '· ';
}
</style>

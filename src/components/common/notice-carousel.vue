<script setup lang="ts">
/**
 * 20261108-chenweihua：信息栏目轮播（可复用）
 * 从 /wecom/workbench 公告卡顶部轮播抽出来，DOM 结构与类名（sh-carousel*）保持一致，
 * 便于两个页面表现完全统一。组件只认轮播图 id：
 *   - 未传 id / 该轮播没有图片明细 / 接口异常 → 帧列表为空，整块不渲染，不留空白占位；
 *   - 只有一帧时箭头与指示点无意义，一并隐藏；
 *   - 图片铺满（cover + center），配了跳转链接的帧才可点，按 openMode 决定当前窗口还是新窗口；
 *   - 多帧时每 4 秒自动轮播，鼠标移入组件内暂停、移出恢复。
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Icon } from '@iconify/vue';
import { fetchCarouselById } from '@/service/api/carousel';
import { resolveSafeUrl, safeOpenUrl } from '@/utils/safeUrl';

/** 单帧展示模型（只保留渲染需要的字段） */
interface Slide {
  /** 图片地址（已归一化，必有值：无地址的明细在取数时已过滤） */
  img: string;
  /** 跳转链接，为空则图片不可点 */
  link?: string;
  /** 打开方式：'new' 新窗口，其余当前窗口 */
  openMode?: string;
  /** 图片说明，仅当明细勾选「显示说明」且有文字时才有值 */
  text?: string;
}

const props = withDefaults(
  defineProps<{
    /** 轮播图 id（来自轮播图管理/工作台设置绑定的信息栏目轮播） */
    carouselId?: string | number | null;
    /** 轮播视口圆角，默认 14px（工作台口径），调用方可传入页面圆角变量 */
    radius?: string;
  }>(),
  { carouselId: null, radius: '14px' }
);

/** 轮播帧列表（空数组 = 整块不渲染） */
const slides = ref<Slide[]>([]);
/** 当前帧索引 */
const index = ref(0);
/** 自动播放定时器句柄 */
let timer: ReturnType<typeof setInterval> | null = null;
/** 自动播放间隔（毫秒），与工作台一致 */
const INTERVAL = 4000;

/** 统一补全图片地址：绝对地址原样，其余补根路径（与工作台 normalizeImg 同口径） */
function normalizeImg(url: string): string {
  if (!url) return '';
  if (/^https?:\/\//.test(url)) return url;
  return url.startsWith('/') ? url : `/${url}`;
}

/** 加载轮播明细：只保留有图片地址的帧，顺序沿用后端（已按 sortOrder 排好） */
async function loadSlides() {
  const id = props.carouselId;
  if (!id) {
    slides.value = [];
    stopAutoPlay();
    return;
  }
  try {
    const detail = await fetchCarouselById(id);
    slides.value = (detail?.images || [])
      .filter(img => img?.imageUrl)
      .map(img => ({
        img: normalizeImg(img.imageUrl ?? ''),
        link: img.linkUrl || undefined,
        openMode: img.openMode,
        text: img.showDescription && img.description ? img.description : undefined
      }));
    index.value = 0;
    startAutoPlay();
  } catch (error) {
    // 轮播拿不到数据时静默隐藏，不影响宿主页面其余内容
    console.error('加载轮播图失败，轮播不显示', error);
    slides.value = [];
    stopAutoPlay();
  }
}

/** 跳转到第 i 帧（首尾循环；空列表直接短路，避免取模得到 NaN） */
function go(i: number) {
  const len = slides.value.length;
  if (!len) return;
  index.value = ((i % len) + len) % len;
}

/** 上一张 / 下一张 */
function prev() {
  go(index.value - 1);
}
function next() {
  go(index.value + 1);
}

/** 启动自动播放（单帧或空列表不需要定时器） */
function startAutoPlay() {
  stopAutoPlay();
  if (slides.value.length < 2) return;
  timer = setInterval(() => next(), INTERVAL);
}

/** 停止自动播放（鼠标移入或组件卸载时调用） */
function stopAutoPlay() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

/** 点击帧跳转：配了链接才跳，new=新窗口，其余=当前窗口（与工作台/轮播预览同一口径） */
function openSlide(slide: Slide) {
  if (!slide.link) return;
  // 20261112-chenweihua：link 来自后台轮播配置，javascript:/data: 载荷点击即执行，跳转前统一过协议白名单
  if (slide.openMode === 'new') {
    if (!safeOpenUrl(slide.link)) console.warn('链接不安全，已拦截', slide.link);
  } else {
    const safe = resolveSafeUrl(slide.link);
    if (safe) window.location.href = safe;
    else console.warn('链接不安全，已拦截', slide.link);
  }
}

// 宿主异步拿到 id 后（如先读用户配置）再加载，id 变化时重新取数
watch(() => props.carouselId, loadSlides);

onMounted(loadSlides);
onBeforeUnmount(stopAutoPlay);
</script>

<template>
  <!-- 无帧（未绑定/无图片/接口失败）时整块不渲染，避免留下空占位 -->
  <div v-if="slides.length" class="sh-carousel" @mouseenter="stopAutoPlay" @mouseleave="startAutoPlay">
    <div class="sh-carousel-viewport" :style="{ borderRadius: radius }">
      <div class="sh-carousel-track" :style="{ transform: `translateX(-${index * 100}%)` }">
        <!-- 背景图地址必须用引号包住：文件名可能带括号（如 image (4).png），裸 url() 会被 CSS 解析器丢弃 -->
        <div
          v-for="slide in slides"
          :key="slide.img"
          class="sh-carousel-slide"
          :class="{ 'is-link': slide.link }"
          :style="{ backgroundImage: `url('${slide.img}')` }"
          :role="slide.link ? 'button' : undefined"
          :tabindex="slide.link ? 0 : undefined"
          @click="openSlide(slide)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div v-if="slide.text" class="sh-carousel-slide-text">
            <p class="sh-carousel-slide-sub">{{ slide.text }}</p>
          </div>
        </div>
      </div>
      <!-- 只有多帧时才需要箭头与指示点 -->
      <button v-if="slides.length > 1" class="sh-carousel-arrow sh-carousel-prev" title="上一张" @click.stop="prev">
        <Icon icon="mdi:chevron-left" :width="18" aria-hidden="true" />
      </button>
      <button v-if="slides.length > 1" class="sh-carousel-arrow sh-carousel-next" title="下一张" @click.stop="next">
        <Icon icon="mdi:chevron-right" :width="18" aria-hidden="true" />
      </button>
      <div v-if="slides.length > 1" class="sh-carousel-dots">
        <span
          v-for="(s, i) in slides"
          :key="s.img"
          class="sh-carousel-dot"
          :class="{ active: i === index }"
          role="button"
          tabindex="0"
          @click="go(i)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        ></span>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 以下样式整体搬迁自 /wecom/workbench 公告卡轮播，保证两个页面观感一致 */
.sh-carousel {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
/* 视口：裁剪 + 圆角（由 radius 属性注入，使图片贴合并跟随宿主卡片圆角） */
.sh-carousel-viewport {
  position: relative;
  overflow: hidden;
  height: 150px;
}
/* 轨道：横向滑动切换 */
.sh-carousel-track {
  display: flex;
  height: 100%;
  transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}
/* 单帧：占满视口宽度，背景图铺满（cover）并居中；背景图地址由模板动态注入 */
.sh-carousel-slide {
  position: relative;
  flex: 0 0 100%;
  height: 100%;
  display: flex;
  align-items: flex-end;
  overflow: hidden;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}
/* 只有配了跳转链接的帧才给出可点光标 */
.sh-carousel-slide.is-link {
  cursor: pointer;
}
/* 图片说明：底部压一层渐变保证白字可读 */
.sh-carousel-slide-text {
  position: relative;
  z-index: 2;
  width: 100%;
  padding: 24px 18px 12px;
  color: #fff;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.45));
}
.sh-carousel-slide-sub {
  font-size: 12px;
  line-height: 1.6;
  margin: 0;
  opacity: 0.92;
}
/* 左右箭头：悬停视口才显示 */
.sh-carousel-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.28);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transition:
    opacity 0.2s,
    background 0.2s;
  z-index: 3;
}
.sh-carousel-viewport:hover .sh-carousel-arrow {
  opacity: 1;
}
.sh-carousel-arrow:hover {
  background: rgba(255, 255, 255, 0.5);
}
.sh-carousel-prev {
  left: 8px;
}
.sh-carousel-next {
  right: 8px;
}
/* 底部指示点 */
.sh-carousel-dots {
  position: absolute;
  bottom: 10px;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  gap: 6px;
  z-index: 3;
}
.sh-carousel-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #d7dbe4;
  cursor: pointer;
  transition:
    width 0.2s,
    background-color 0.2s;
}
.sh-carousel-dot.active {
  width: 18px;
  background: rgb(var(--primary-color));
}
</style>

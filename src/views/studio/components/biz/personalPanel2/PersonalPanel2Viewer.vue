<!--
  20261217-chenweihua
  PersonalPanel2Viewer — 「个人面板2」素材：整块面板主题色底（或满铺配图）+ 上部问候文案 + 下部四张统计卡
  · 与【个人面板】的关系：同一批登记点里并列的第二个变体，配色字段（bannerColorMode / bannerColor）
    与【工作台设置-纯色横幅】继续同名，差别只在这里把主题色当「淡色底」用 —— 低比例混白，
    并且底色铺满整块面板（一路延伸到下方统计卡区域），不再只染横幅那一条；个人面板是深色底 + 白字。
  · 观感对齐设计稿：上部左侧两行文案（主标题 26px/800 + 副标题 13px 灰），两行下一道主题色弧线色带；
    下部四张白底卡片（彩色圆角图标块 + 灰色小标签 + 大号数值带单位）浮在渐变底上自然形成层次。
  · 配图：走统一上传通道（core/specific/imageUpload），文档里存相对 fileHref，渲染时才补代理前缀。
    图层挂在组件根上（不是横幅里），inset:0 + object-fit:cover 上下左右铺满整个面板，等于把图当面板背景；
    问候文字与统计卡压在图上层，图不会盖住任何文案。没配图时才画 CSS 弧形色带兜住版式，两者互斥不叠影。
  · 纯色（无配图）时的光影动效：面板上叠两层 —— 缓慢游移的白色柔光（.is-plain::before）
    + 每隔几秒掠过一道的高光斜带（.is-plain::after），把「一块死色」救成有朝向的浅空间。
    两层都只跑 transform / opacity（合成层内完成，不触发重排重绘），且只在 is-plain 下存在，
    传了配图就整层不渲染；系统开了「减少动态效果」时动画全停，只剩静态渐变底色。
  · 文案：主标题内容不做配置项，固定渲染「{时段问候}，{当前登录用户} 👋」（称呼取不到就只剩问候语），
    颜色可由 titleColor 覆盖（配图当背景时改成白色保证可读），留空用默认深蓝灰；
    这个颜色同时作用于副标题那一行，两行同色便于整体压住配图；
    subtitleText 留空回落「日期 · 天气」。数据源与【个人面板】同源（useFlowTaskCounts / utils/weather），
    任何取数失败都静默，不能打断画布拖拽。
  · 统计卡：默认四槽就是审批页「待我办理 / 我已办理 / 我的申请 / 抄送给我」，图标与色调固定在 SLOT_ICONS，
    文案取 config.stats（标签 / 数值 / 单位 / 跳转地址都可改）；
    value 留空时回落该槽对应的真实角标数（同一次 GET /workflow/task/counts，不额外发请求）；
    url 留空该卡只是展示，填了则预览 / 运行态点击新窗口打开（编辑态整块不接指针，节点照常拖拽 / 选中）。
  · 外观：外层不画卡片外壳 —— 节点的 studio-node__body 已套用右侧【样式】面板给的
    背景 / 圆角 / 描边 / 阴影，这里再画一层会「套两层圆角 + 改背景无效」（20261216 约定）。
    横幅底色与统计卡白底属于内容本身，保留；横幅也不再自画圆角（它铺满面板上缘，再圆一次就是套两层），
    四张统计卡与卡片内图标小块的圆角属于内容造型，保留。
-->
<script setup lang="ts">
/**
 * 20261217-chenweihua
 * PersonalPanel2Viewer — 个人面板2（浅色横幅 + 四张统计卡）
 */
import { computed, onMounted, ref } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import { $t } from '@/locales';
import { useFlowTaskCounts } from '@/views/wecom/composables/use-flow-task-counts';
import { type WeatherMeta, fetchWeatherMeta, formatToday } from '@/views/wecom/utils/weather';
import { resolveStudioMediaUrl } from '../../../core/specific/imageUpload';
import type { PersonalPanel2Config } from '../../../types/business';

interface Props {
  config: PersonalPanel2Config;
  /** 仅预览 / 运行态为 true：这时点击统计卡才会跳转（编辑态整块不接指针，节点照常拖拽 / 选中） */
  interactive?: boolean;
}

const props = withDefaults(defineProps<Props>(), { interactive: false });

const authStore = useAuthStore();
const { flowTabCounts, todoOriginCounts, loadFlowTabCounts } = useFlowTaskCounts();

/** 称呼：与个人面板 / 工作台同源（昵称 → 用户名），后端没有就只剩问候语 */
const userName = computed(() => authStore.userInfo?.user?.nickName || authStore.userInfo?.user?.userName || '');

/** 时段问候：分段与文案键值照搬工作台 greetWord（凌晨/早晨/上午/中午/下午/晚上） */
const greetWord = computed(() => {
  const h = new Date().getHours();
  if (h < 6) return $t('wecom.greetDawn');
  if (h < 9) return $t('wecom.greetMorning');
  if (h < 12) return $t('wecom.greetForenoon');
  if (h < 14) return $t('wecom.greetNoon');
  if (h < 18) return $t('wecom.greetAfternoon');
  return $t('wecom.greetEvening');
});

/**
 * 四个槽位的真实回落数，按 SLOT_ICONS 顺序对应审批页前 4 个 tab 的角标：
 * todoCount / doneCount / myApplyCount / ccCount，全部来自同一次 GET /workflow/task/counts
 * （useFlowTaskCounts 已带 5s 在途去重，这里不会多发请求）。
 * 抄送那格用 ccCount（总条数）而不是 ccUnreadCount —— 后者是审批页角标口径（读后即减），
 * 共用取数的 useFlowTaskCounts 只暴露了 ccCount，不为这块面板去改他人在用的 composable。
 */
const liveCounts = computed(() => [
  flowTabCounts.value.todo,
  flowTabCounts.value.read,
  todoOriginCounts.value.created,
  flowTabCounts.value.notify
]);

/** 日期（短格式「12月17日 · 周日」），首帧即有值，无需等接口 */
const todayText = ref(formatToday());
/** 天气 + 定位：utils/weather 内部已兜住超时 / 定位失败（一律 null），null 即副标题只剩日期 */
const weatherMeta = ref<WeatherMeta | null>(null);

/** #hex → "r g b"（供覆盖 --primary-color）；非 hex 返回空串，与个人面板 hexToRgbTriple 同规则 */
function hexToRgbTriple(color: string | undefined): string {
  const m = (color || '').trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return '';
  let hex = m[1];
  if (hex.length === 3)
    hex = hex
      .split('')
      .map(c => c + c)
      .join('');
  const n = Number.parseInt(hex, 16);
  // n 为 6 位 hex 非负整数（≤0xFFFFFF），整除取模与位移掩码逐位等价，避开 no-bitwise
  return `${Math.floor(n / 65536) % 256} ${Math.floor(n / 256) % 256} ${n % 256}`;
}

/**
 * 面板配色：指定颜色模式才覆盖 --primary-color，否则沿用系统主题色。
 * 变量挂在根节点（不是横幅）—— 无配图时的整块面板底色、漂移柔光、弧形色带都从 --primary-color
 * 派生，自定义色只改这一处就全部跟随；颜色为空 / 非法时回退主题色，避免 rgb() 解析失败没底色。
 */
const bannerStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {};
  if (props.config.bannerColorMode === 'custom') {
    const triple = hexToRgbTriple(props.config.bannerColor);
    if (triple) style['--primary-color'] = triple;
  }
  return style;
});

/** 配图渲染地址：文档存相对 fileHref，这里补代理前缀；未上传即空串，模板据此回落到 CSS 色带 */
const artSrc = computed(() => resolveStudioMediaUrl(props.config.bannerImage ?? ''));

/** 主标题：固定自动生成「{时段问候}，{当前登录用户} 👋」，称呼缺失就只剩问候语 */
const greetingText = computed(() => `${greetWord.value}${userName.value ? `，${userName.value}` : ''} 👋`);

/**
 * 主标题颜色：只认带 # 的 #rgb / #rrggbb（取色器落的就是这种格式，手改文档塞进来的脏值一律忽略）。
 * 未配 / 非法时返回空串，下面 titleStyle 即为 undefined，模板不产出 style 属性，
 * 颜色回落 .banner-title 里写死的深蓝灰 —— 比在这里重复一遍默认色更好维护。
 */
const titleColor = computed(() => {
  const raw = (props.config.titleColor ?? '').trim();
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw) ? raw : '';
});

/** 横幅文字样式：配了合法颜色就同时下发主标题与副标题两行（内联优先，盖掉各自的默认色） */
const titleStyle = computed(() => (titleColor.value ? { color: titleColor.value } : undefined));

/** 副标题：自定义优先，留空回落「日期 · 天气」（天气取不到就只剩日期） */
const subtitleText = computed(() => {
  const text = (props.config.subtitleText ?? '').trim();
  if (text) return text;
  const meta = weatherMeta.value;
  return meta ? `${todayText.value} · ${meta.weather} ${meta.temp}°` : todayText.value;
});

/**
 * 四张卡的图标与色调按槽位固定（默认对应审批页待我办理 / 我已办理 / 我的申请 / 抄送给我，
 * 不做成配置项以免设置面板膨胀）；
 * 图标名全部取自 core/specific/icons.ts 已收录的 lucide 名，保证 UnoCSS 一定生成了对应类。
 */
const SLOT_ICONS = [
  { icon: 'i-lucide-inbox', tone: 'blue' },
  { icon: 'i-lucide-check-check', tone: 'green' },
  { icon: 'i-lucide-file-text', tone: 'orange' },
  { icon: 'i-lucide-mail', tone: 'cyan' }
] as const;

/** 固定四槽位渲染：config.stats 缺项按空串处理，value 留空时回落该槽对应的真实计数，url 原样透传 */
const statCards = computed(() => {
  const src = props.config.stats ?? [];
  const live = liveCounts.value;
  return SLOT_ICONS.map((slot, i) => {
    const item = src[i];
    const value = (item?.value ?? '').trim();
    return {
      ...slot,
      label: (item?.label ?? '').trim(),
      unit: (item?.unit ?? '').trim(),
      url: (item?.url ?? '').trim(),
      value: value || String(live[i] ?? 0)
    };
  });
});

/**
 * 点击统计卡 → 新浏览器窗口打开配置的地址（与工作台统计卡、「动态数据」素材同口径）。
 * 站内路径由 window.open 按当前文档基址解析，完整 http(s) 地址原样打开，两种写法都能填。
 */
function openStatCard(url: string) {
  if (!props.interactive || !url) return;
  window.open(url, '_blank', 'noopener,noreferrer');
}

onMounted(() => {
  loadFlowTabCounts();
  fetchWeatherMeta().then(meta => {
    weatherMeta.value = meta;
  });
});
</script>

<template>
  <div
    class="personal-panel2-viewer"
    :class="{ 'personal-panel2-viewer--interactive': interactive, 'is-plain': !artSrc }"
    :style="bannerStyle"
  >
    <div class="banner">
      <div class="banner-text">
        <h2 class="banner-title" :style="titleStyle">{{ greetingText }}</h2>
        <p class="banner-subtitle" :style="titleStyle">{{ subtitleText }}</p>
      </div>
      <!-- 没配图时才画 CSS 弧形色带兜住横幅底部（有图就交给图，两者互斥不叠影） -->
      <span v-if="!artSrc" class="banner-wave"></span>
    </div>
    <!--
      20261217-chenweihua：配图挂在组件根上而不是横幅里 —— 横幅只有 ~104px 高且 overflow:hidden，
      挂在里面永远铺不到整块面板。挂根上后 inset:0 上下左右铺满整个面板，
      统计卡白底与问候文字都在图上层（.cards / .banner-text 给了更高 z-index）。
    -->
    <img v-if="artSrc" class="panel-art" :src="artSrc" alt="" draggable="false" />
    <div class="cards">
      <div
        v-for="(card, i) in statCards"
        :key="i"
        class="card"
        :class="{ 'is-link': Boolean(card.url) }"
        @click="openStatCard(card.url)"
      >
        <span class="card-icon" :class="`is-${card.tone}`">
          <i :class="card.icon" />
        </span>
        <div class="card-body">
          <span class="card-label">{{ card.label }}</span>
          <span class="card-value">
            {{ card.value }}
            <em v-if="card.unit">{{ card.unit }}</em>
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 根容器铺满节点盒：横幅定高在上，统计卡吃掉剩余高度在下 */
.personal-panel2-viewer {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  /*
   * 统计卡与面板下缘留一道间距（与卡间 gap 同宽，视觉上像「卡片四周的留白」被底部补齐）。
   * 放在根节点而不是 .cards 上：.panel-art 的 inset:0 解析基准是根节点的 padding box，
   * 包含这块 padding，所以加了它配图依旧上下左右铺满，不会跟着缩一圈。
   */
  padding-bottom: 12px;
  /* 配图现在按根节点定位并铺满根高度，这里自己裁住，不依赖外层节点盒是否 overflow:hidden */
  overflow: hidden;
  /*
   * 入场动画挂在根节点上（原先在 .banner 上）：带 transform 的动画会让元素成为层叠上下文，
   * 横幅一旦成了层叠上下文，里面的 .banner-text 就再也压不住根层的配图（问候文字会被图盖住）。
   * 挪到根上既保留「整块淡入 + 上移」的观感，又不影响横幅 / 配图 / 统计卡三者的上下关系。
   */
  animation: pp2FadeIn 0.5s ease-out both;
  /* 编辑态整块不接指针（节点仍可拖拽 / 选中），预览态由 --interactive 打开 */
  pointer-events: none;
}

.personal-panel2-viewer--interactive {
  pointer-events: auto;
}

/*
 * 横幅只负责版式（定高、内距、裁住底部溢出的弧线色带）：底色移到整块面板上（见 .is-plain），
 * 不再是一块「色块贴在白面板上」；圆角也不自画，统一交给节点【样式】（studio-node__body）。
 * 有配图时这里本来就透明，图直接盖在面板底色之上。
 */
.banner {
  position: relative;
  box-sizing: border-box;
  flex: 0 0 auto;
  min-height: 104px;
  padding: 20px 26px;
  overflow: hidden;
  -webkit-font-smoothing: antialiased;
}

/*
 * 无配图（只用颜色）时的面板底：主题色低比例混白，从横幅一路铺到下方统计卡区域，
 * 四张白卡浮在渐变上自然就有层次；右上角再压一团更浓的主题色收边，避免整块是一片死色。
 * 低比例（6%→28%）保证深色文案在任何主题色下都够对比度。
 */
.personal-panel2-viewer.is-plain {
  background:
    radial-gradient(
      100% 80% at 100% -20%,
      color-mix(in srgb, rgb(var(--primary-color)) 34%, #fff) 0%,
      rgb(255 255 255 / 0%) 60%
    ),
    linear-gradient(
      168deg,
      color-mix(in srgb, rgb(var(--primary-color)) 6%, #fff) 0%,
      color-mix(in srgb, rgb(var(--primary-color)) 15%, #fff) 55%,
      color-mix(in srgb, rgb(var(--primary-color)) 28%, #fff) 100%
    );
}

/* 漂移柔光：两团白色高光缓慢游移。只动 transform / 合成层内跑，不触发重排与背景重绘 */
.personal-panel2-viewer.is-plain::before {
  content: '';
  position: absolute;
  inset: -22%;
  z-index: 0;
  background:
    radial-gradient(38% 44% at 24% 22%, rgb(255 255 255 / 72%) 0%, rgb(255 255 255 / 0%) 72%),
    radial-gradient(30% 36% at 76% 70%, rgb(255 255 255 / 40%) 0%, rgb(255 255 255 / 0%) 72%);
  animation: pp2Drift 16s ease-in-out infinite alternate;
  pointer-events: none;
}

/*
 * 高光扫过：一道窄斜带从左掠到右，前 45% 周期停在面板左侧外（opacity 0）不动，
 * 只在后半程掠过一下，所以是「偶尔亮一下」而不是持续闪。层级 0，永远在文案与卡片之下。
 */
.personal-panel2-viewer.is-plain::after {
  content: '';
  position: absolute;
  top: -25%;
  bottom: -25%;
  left: -42%;
  z-index: 0;
  width: 30%;
  background: linear-gradient(105deg, rgb(255 255 255 / 0%) 0%, rgb(255 255 255 / 55%) 50%, rgb(255 255 255 / 0%) 100%);
  filter: blur(9px);
  animation: pp2Sheen 9s ease-in-out infinite;
  pointer-events: none;
}

@keyframes pp2FadeIn {
  from {
    opacity: 0;
    transform: translateY(-6px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 柔光游移（alternate 往返，16s 一轮，慢到几乎只是「在呼吸」） */
@keyframes pp2Drift {
  from {
    transform: translate3d(-2.5%, -1.5%, 0) scale(1);
  }

  to {
    transform: translate3d(3%, 2.5%, 0) scale(1.07);
  }
}

/* 高光带掠过：480% = 自身宽度的 4.8 倍（面板宽的 ~1.44 倍），刚好从左侧外扫到右侧外 */
@keyframes pp2Sheen {
  0%,
  45% {
    transform: translate3d(0, 0, 0);
    opacity: 0;
  }

  62% {
    opacity: 1;
  }

  100% {
    transform: translate3d(480%, 0, 0);
    opacity: 0;
  }
}

/* 系统开了「减少动态效果」就只留静态渐变底色，光影层停在中位不参与动效 */
@media (prefers-reduced-motion: reduce) {
  .personal-panel2-viewer,
  .personal-panel2-viewer.is-plain::before,
  .personal-panel2-viewer.is-plain::after {
    animation: none;
  }
}

.banner-text {
  position: relative;
  z-index: 2;
  min-width: 0;
}

.banner-title {
  margin: 0 0 8px;
  font-size: 26px;
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: 0.4px;
  /* 默认深色；配了 config.titleColor 时由内联 style 覆盖，副标题同一份 style 一起生效 */
  color: #16263c;
}

.banner-subtitle {
  margin: 0;
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0.2px;
  /* 默认比主标题浅一档；配了 config.titleColor 时跟主标题同色 */
  color: #5c6b80;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/*
 * 上传配图：整块面板铺满（上下左右都到边），定位基准是组件根节点，所以 100% 就是整个面板的尺寸。
 * object-fit: cover 按短边填满、超出部分等比裁掉 —— 既不变形也不留白；
 * 不做左缘渐隐（原来的 mask fade 会让图在左侧「没铺到边」，正是要去掉的效果）。
 * 层级 1：盖住横幅底色（传图后横幅配色自然被图当背景压住），但仍被 .banner-text（2）
 * 和 .cards（2）压在下面，问候文字与四张统计卡始终清晰可读。
 */
.panel-art {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
}

/* 无配图时的兜底装饰：横幅底部一道主题色弧形色带（对应设计稿里的水面/草坪带） */
.banner-wave {
  position: absolute;
  left: -8%;
  right: -8%;
  bottom: -34px;
  z-index: 0;
  height: 48px;
  border-radius: 50% 50% 0 0 / 100% 100% 0 0;
  background: linear-gradient(
    180deg,
    color-mix(in srgb, rgb(var(--primary-color)) 42%, #fff) 0%,
    color-mix(in srgb, rgb(var(--primary-color)) 20%, #fff) 100%
  );
  pointer-events: none;
}

.cards {
  position: relative;
  z-index: 2;
  display: grid;
  flex: 1;
  min-height: 0;
  /*
   * 四张卡与面板左右缘留间距（下缘间距挂在根节点）。只加在 .cards 上而不是根节点上，
   * 横幅才能保持贴边不受影响；显式 border-box 让 padding 吃进 grid 的可用宽度，
   * 四列 minmax(0, 1fr) 会等比缩窄而不是把卡片挤出面板（配图仍由 .panel-art 铺满四边）。
   */
  box-sizing: border-box;
  padding: 0 12px;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.card {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 14px 16px;
  background: #fff;
  border: 1px solid rgb(20 40 80 / 6%);
  border-radius: 14px;
  box-shadow: 0 2px 10px -4px rgb(20 40 80 / 12%);
}

/* 配了跳转地址的卡：预览态可点，hover 抬升给出可点击反馈（没配地址的卡保持纯展示） */
.card.is-link {
  cursor: pointer;
  transition:
    transform 0.2s,
    box-shadow 0.2s;
}

.card.is-link:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 20px -8px rgb(20 40 80 / 24%);
}

.card-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  font-size: 20px;
  color: #fff;
}

.is-blue {
  background: linear-gradient(135deg, #4b9bff, #2f7cf6);
}

.is-green {
  background: linear-gradient(135deg, #4fd58f, #22bd74);
}

.is-orange {
  background: linear-gradient(135deg, #ffc06a, #ff9c3f);
}

.is-cyan {
  background: linear-gradient(135deg, #5ac8fa, #2f9ff5);
}

.card-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.card-label {
  overflow: hidden;
  font-size: 12px;
  color: #8a94a6;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-value {
  font-size: 22px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.4px;
  color: #1b2740;
  font-variant-numeric: tabular-nums;
  font-feature-settings: 'tnum';
}

/* 单位跟在数值右下角，不参与加粗 */
.card-value em {
  margin-left: 3px;
  font-size: 12px;
  font-weight: 500;
  font-style: normal;
  color: #8a94a6;
}
</style>

<!--
  20261217-chenweihua
  PersonalPanel2Viewer — 「个人面板2」素材：上部浅色横幅（右侧可上传配图 + 问候主标题 + 可配副标题）+ 下部四张统计卡
  · 与【个人面板】的关系：同一批登记点里并列的第二个变体，配色字段（bannerColorMode / bannerColor）
    与【工作台设置-纯色横幅】继续同名，差别只在这里把主题色当「淡色底」用 —— 低比例混白，
    保证横幅上的深色文案在任何主题色下都够对比度；个人面板是深色底 + 白字。
  · 观感对齐设计稿：横幅左侧两行文案（主标题 26px/800 + 副标题 13px 灰），右侧满高配图，
    横幅底部一道主题色弧线色带；下方四张白底卡片（彩色圆角图标块 + 灰色小标签 + 大号数值带单位）。
  · 配图：走统一上传通道（core/specific/imageUpload），文档里存相对 fileHref，渲染时才补代理前缀。
    上传后左侧渐隐融入底色，不硬切边；没配图时改画 CSS 弧形色带兜住版式，两者互斥不叠影。
  · 文案：主标题不做配置项，固定渲染「{时段问候}，{当前登录用户} 👋」（称呼取不到就只剩问候语）；
    subtitleText 留空回落「日期 · 天气」。数据源与【个人面板】完全一致
    （useFlowTaskCounts / fetchUnreadMessageCount / utils/weather），任何取数失败都静默，不能打断画布拖拽。
  · 统计卡：四槽位的图标与色调固定在 SLOT_ICONS（观感即设计稿），文案取 config.stats；
    value 留空时按槽位回落真实数据（待办 / 未读家校消息），没有接力的槽位显示占位符；
    url 留空该卡只是展示，填了则预览 / 运行态点击新窗口打开（编辑态整块不接指针，节点照常拖拽 / 选中）。
  · 外观：外层不画卡片外壳 —— 节点的 studio-node__body 已套用右侧【样式】面板给的
    背景 / 圆角 / 描边 / 阴影，这里再画一层会「套两层圆角 + 改背景无效」（20261216 约定）。
    横幅底色与统计卡白底属于内容本身，保留。
-->
<script setup lang="ts">
/**
 * 20261217-chenweihua
 * PersonalPanel2Viewer — 个人面板2（浅色横幅 + 四张统计卡）
 */
import { computed, onMounted, ref } from 'vue';
import { fetchUnreadMessageCount } from '@/service/api/notification';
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
const { flowTabCounts, loadFlowTabCounts } = useFlowTaskCounts();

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

/** 待办数 = 真实「待我办理」，与个人面板 pendingCount 同口径 */
const pendingCount = computed(() => flowTabCounts.value.todo);

/** 日期（短格式「12月17日 · 周日」），首帧即有值，无需等接口 */
const todayText = ref(formatToday());
/** 天气 + 定位：utils/weather 内部已兜住超时 / 定位失败（一律 null），null 即副标题只剩日期 */
const weatherMeta = ref<WeatherMeta | null>(null);
/** 未读消息数：取真实未读数，接口失败留 0 */
const messageCount = ref(0);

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
 * 横幅配色：指定颜色模式才覆盖 --primary-color，否则沿用系统主题色。
 * 底色、描边、投影、弧形色带都从 --primary-color 派生，所以改一处全跟随；
 * 颜色为空 / 非法时回退主题色，避免 rgb() 解析失败导致横幅没底色。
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

/** 副标题：自定义优先，留空回落「日期 · 天气」（天气取不到就只剩日期） */
const subtitleText = computed(() => {
  const text = (props.config.subtitleText ?? '').trim();
  if (text) return text;
  const meta = weatherMeta.value;
  return meta ? `${todayText.value} · ${meta.weather} ${meta.temp}°` : todayText.value;
});

/**
 * 四张卡的图标与色调按槽位固定（设计稿就是这四格，不做成配置项以免设置面板膨胀）；
 * 图标名全部取自 core/specific/icons.ts 已收录的 lucide 名，保证 UnoCSS 一定生成了对应类。
 */
const SLOT_ICONS = [
  { icon: 'i-lucide-users', tone: 'blue' },
  { icon: 'i-lucide-calendar-check', tone: 'green' },
  { icon: 'i-lucide-clipboard-check', tone: 'orange' },
  { icon: 'i-lucide-message-circle', tone: 'cyan' }
] as const;

/** 固定四槽位渲染：config.stats 缺项按空串处理，value 留空时后两槽回落真实待办数 / 未读数，url 原样透传 */
const statCards = computed(() => {
  const src = props.config.stats ?? [];
  // null = 该槽位全站没有对应接口，只能显示配置值或占位符
  const live: (number | null)[] = [null, null, pendingCount.value, messageCount.value];
  return SLOT_ICONS.map((slot, i) => {
    const item = src[i];
    const value = (item?.value ?? '').trim();
    const fallback = live[i];
    return {
      ...slot,
      label: (item?.label ?? '').trim(),
      unit: (item?.unit ?? '').trim(),
      url: (item?.url ?? '').trim(),
      value: value || (fallback == null ? '—' : String(fallback))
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
  fetchUnreadMessageCount()
    .then(({ data }) => {
      messageCount.value = Number(data) || 0;
    })
    .catch(() => {
      /* 静默：编排页面上任何取数失败都不该打断拖拽 */
    });
});
</script>

<template>
  <div class="personal-panel2-viewer" :class="{ 'personal-panel2-viewer--interactive': interactive }">
    <div class="banner" :style="bannerStyle">
      <div class="banner-text">
        <h2 class="banner-title">{{ greetingText }}</h2>
        <p class="banner-subtitle">{{ subtitleText }}</p>
      </div>
      <!-- 配图右侧满高贴边，左缘渐隐融入底色；没配图时用 CSS 弧形色带补住横幅底部 -->
      <img v-if="artSrc" class="banner-art" :src="artSrc" alt="" draggable="false" />
      <span v-else class="banner-wave"></span>
    </div>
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
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  /* 编辑态整块不接指针（节点仍可拖拽 / 选中），预览态由 --interactive 打开 */
  pointer-events: none;
}

.personal-panel2-viewer--interactive {
  pointer-events: auto;
}

.banner {
  position: relative;
  box-sizing: border-box;
  flex: 0 0 auto;
  min-height: 104px;
  padding: 20px 26px;
  overflow: hidden;
  border-radius: 14px;
  /* 左上柔光 + 主题色低比例混白：深色文案在任何主题色下都留足对比度 */
  background:
    radial-gradient(90% 130% at 10% -10%, rgb(255 255 255 / 85%) 0%, rgb(255 255 255 / 0%) 62%),
    linear-gradient(
      135deg,
      color-mix(in srgb, rgb(var(--primary-color)) 9%, #fff) 0%,
      color-mix(in srgb, rgb(var(--primary-color)) 20%, #fff) 100%
    );
  box-shadow:
    0 1px 3px rgb(15 30 60 / 6%),
    inset 0 0 0 1px color-mix(in srgb, rgb(var(--primary-color)) 12%, #fff);
  -webkit-font-smoothing: antialiased;
  animation: pp2FadeIn 0.5s ease-out both;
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
  color: #16263c;
}

.banner-subtitle {
  margin: 0;
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0.2px;
  color: #5c6b80;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 上传配图：贴右满高，宽度自适应但最多占掉 58%，超出部分等比缩放不裁切 */
.banner-art {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 1;
  width: auto;
  max-width: 58%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
  /* 左缘渐隐，避免插画硬边切断横幅底色 */
  -webkit-mask-image: linear-gradient(to right, transparent 0, #000 26%);
  mask-image: linear-gradient(to right, transparent 0, #000 26%);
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
  display: grid;
  flex: 1;
  min-height: 0;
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

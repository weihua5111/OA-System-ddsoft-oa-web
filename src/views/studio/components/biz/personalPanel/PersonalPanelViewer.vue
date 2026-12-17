<!--
  20261215-chenweihua
  PersonalPanelViewer — 「个人面板」素材，渲染成工作台 /wecom/workbench 顶部那条问候横幅
  · 观感：称呼 / 问候语 / 今日待办胶囊 / 日期天气玻璃胶囊 / 待办·会议·消息三格统计，
    连同柔光、角标、光斑、入场动效逐条照搬 wecom-workbench.vue 的 .banner* / .stat-*
    （模板 1149-1195，样式 2148-2440）；工作台横幅改版时按行号回查同步。
  · 配色：与【工作台设置-纯色横幅】同一套字段（bannerColorMode / bannerColor）。
    横幅底色是「主题色 + color-mix」派生的渐变（--primary-color / --mix-base 均全局可用），
    指定颜色时只在本元素覆盖 --primary-color，底色、角标、投影会一起跟随，和工作台 bannerStyle 一致。
  · 数据：待办取 useFlowTaskCounts（GET /workflow/task/counts，store 级 5s TTL + 在途去重，
    和画布上的「动态数据」共用一份请求）；消息取 fetchUnreadMessageCount 的真实未读数；
    日期天气取 utils/weather（localStorage 缓存），取不到就不渲染对应胶囊；
    会议数全站没有接口，沿用工作台的占位值 3。
  · 外观：外层不画卡片外壳 —— 节点的 studio-node__body 已经套用右侧【样式】面板给的
    背景 / 圆角 / 描边 / 阴影，这里再画一层会「套两层圆角 + 改背景无效」。
    横幅本体的渐变底色属于内容本身（就是这条横幅要展示的东西），保留。
-->
<script setup lang="ts">
/**
 * 20261215-chenweihua
 * PersonalPanelViewer — 个人面板（工作台问候横幅）
 */
import { computed, onMounted, ref } from 'vue';
import { fetchUnreadMessageCount } from '@/service/api/notification';
import { useAuthStore } from '@/store/modules/auth';
import { $t } from '@/locales';
import WecomIcon from '@/views/wecom/components/WecomIcon.vue';
import { useFlowTaskCounts } from '@/views/wecom/composables/use-flow-task-counts';
import { type WeatherMeta, fetchWeatherMeta, formatToday } from '@/views/wecom/utils/weather';
import type { PersonalPanelConfig } from '../../../types/business';

interface Props {
  config: PersonalPanelConfig;
  /** viewer 统一契约：横幅本身没有点击行为，仅用于和其余 viewer 保持同一入参 */
  // eslint-disable-next-line vue/no-unused-properties -- BusinessContainerViewer 统一透传，不声明会作为 attr 落到根元素 DOM
  interactive?: boolean;
}

const props = withDefaults(defineProps<Props>(), { interactive: false });

const authStore = useAuthStore();
const { flowTabCounts, loadFlowTabCounts } = useFlowTaskCounts();

/** 称呼：与工作台同源（昵称 → 用户名），后端没有就留空，横幅只剩问候语 */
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

/** 待办数 = 真实「待我办理」，与工作台 pendingCount 同口径；为 0 时隐藏「今日待办 N」胶囊 */
const pendingCount = computed(() => flowTabCounts.value.todo);

/** 日期（短格式「12月14日 · 周日」），首帧即有值，无需等接口 */
const todayText = ref(formatToday());
/** 天气 + 定位：工作台是 requestIdleCallback 异步取，这里同样静默失败（null 即隐藏两枚胶囊） */
const weatherMeta = ref<WeatherMeta | null>(null);
/** 未读消息数：工作台横幅写死 5，这里取真实未读数，接口失败留 0 */
const messageCount = ref(0);

/** #hex → "r g b"（供覆盖 --primary-color）；非 hex 返回空串，与工作台 hexToRgbTriple 同规则 */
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
 * 横幅配色：指定颜色模式才覆盖 --primary-color，否则沿用系统主题色渐变。
 * 颜色为空 / 非法时回退主题色，避免出现 `rgb()` 解析失败导致整条横幅没底色。
 */
const bannerStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {};
  if (props.config.bannerColorMode === 'custom') {
    const triple = hexToRgbTriple(props.config.bannerColor);
    if (triple) style['--primary-color'] = triple;
  }
  return style;
});

onMounted(() => {
  loadFlowTabCounts();
  // fetchWeatherMeta 内部已兜住超时 / 定位失败（一律返回 null），这里只管落值：null 即隐藏天气胶囊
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
  <div class="personal-panel-viewer">
    <div class="banner" :style="bannerStyle">
      <div class="banner-left">
        <h2 class="banner-title">
          <span class="banner-title-main">{{ greetWord }}</span>
          <span class="banner-title-name">{{ userName }}</span>
          <span class="banner-title-end">{{ $t('wecom.welcomeBack') }}</span>
          <span v-if="pendingCount > 0" class="banner-subtitle-inline">
            {{ $t('wecom.todayTodos', { n: pendingCount }) }}
          </span>
        </h2>
        <div class="banner-meta">
          <span class="banner-badge">
            <WecomIcon name="calendar" :size="11" color="rgba(255,255,255,0.9)" />
            <span>{{ todayText }}</span>
          </span>
          <template v-if="weatherMeta">
            <span class="banner-badge">
              <WecomIcon :name="weatherMeta.icon" :size="11" color="rgba(255,255,255,0.9)" />
              <span>{{ weatherMeta.weather }} {{ weatherMeta.temp }}°</span>
            </span>
            <span class="banner-badge">
              <WecomIcon name="pin" :size="11" color="rgba(255,255,255,0.9)" />
              <span>{{ weatherMeta.place }}</span>
            </span>
          </template>
        </div>
      </div>
      <div class="banner-stats">
        <div class="stat-item">
          <span class="stat-num">{{ pendingCount }}</span>
          <span class="stat-label">{{ $t('wecom.statTodo') }}</span>
        </div>
        <div class="stat-divider"></div>
        <!-- 会议数全站暂无接口，沿用工作台横幅的占位值 -->
        <div class="stat-item">
          <span class="stat-num">3</span>
          <span class="stat-label">{{ $t('wecom.statMeeting') }}</span>
        </div>
        <div class="stat-divider"></div>
        <div class="stat-item">
          <span class="stat-num">{{ messageCount }}</span>
          <span class="stat-label">{{ $t('wecom.statMessage') }}</span>
        </div>
      </div>
      <div class="banner-overlay-right"></div>
    </div>
  </div>
</template>

<style scoped>
/* 根容器铺满节点盒，横幅本身撑满可用空间 */
.personal-panel-viewer {
  display: flex;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
}

/* ===== 以下 .banner* / .stat-* 与工作台 wecom-workbench.vue :2148-2440 同规则 ===== */
.banner {
  position: relative;
  box-sizing: border-box;
  flex: 1;
  min-width: 0;
  padding: 24px 30px;
  overflow: hidden;
  color: #fff;
  /* 第一部分：右上柔光（光源方向）；去掉黑色混色，避免右下角/底部发黑 */
  background:
    radial-gradient(120% 92% at 88% -18%, rgba(255, 255, 255, 0.2) 0%, rgba(255, 255, 255, 0) 56%),
    linear-gradient(
      135deg,
      color-mix(in srgb, rgb(var(--primary-color)) 80%, var(--mix-base)) 0%,
      rgb(var(--primary-color)) 55%,
      color-mix(in srgb, rgb(var(--primary-color)) 85%, var(--mix-base)) 100%
    );
  /* 横幅铺满节点盒，不再自带圆角 —— 圆角统一由右侧【样式】面板给节点盒，节点盒 overflow:hidden 会裁住这里 */
  display: flex;
  align-items: center;
  justify-content: space-between;
  /* 分层阴影：近距轮廓 + 远距扩散 + 顶部内高光边 */
  box-shadow:
    0 1px 2px color-mix(in srgb, rgb(var(--primary-color)) 32%, var(--mix-base)),
    0 10px 26px -8px color-mix(in srgb, rgb(var(--primary-color)) 34%, transparent),
    inset 0 1px 0 rgb(255 255 255 / 18%);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  animation: bannerFadeIn 0.6s ease-out both;
}

/* 左上角装饰角标（横竖两道短杠，交替呼吸） */
.banner::before,
.banner::after {
  content: '';
  position: absolute;
  top: 14px;
  left: 14px;
  border-radius: 4px;
  pointer-events: none;
  background: rgb(255 255 255 / 70%);
  opacity: 0.25;
  animation: cornerPulse 3s ease-in-out infinite;
}

.banner::before {
  width: 36px;
  height: 3px;
}

.banner::after {
  width: 3px;
  height: 36px;
  animation-delay: 0.5s;
}

@keyframes bannerFadeIn {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes cornerPulse {
  0%,
  100% {
    opacity: 0.15;
  }

  50% {
    opacity: 0.35;
  }
}

.banner-left {
  position: relative;
  z-index: 1;
  min-width: 0;
}

.banner-title {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin: 0 0 10px;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: 0.3px;
  text-shadow: 0 1px 2px rgb(0 0 0 / 10%);
}

/* 问候语 */
.banner-title-main {
  color: rgb(255 255 255 / 90%);
  font-weight: 600;
}

.banner-title-name {
  position: relative;
  color: #fff;
  font-weight: 800;
  text-shadow: 0 1px 3px rgb(0 0 0 / 16%);
  animation: nameGlow 3s ease-in-out infinite;
}

@keyframes nameGlow {
  0%,
  100% {
    text-shadow: 0 1px 3px rgb(0 0 0 / 16%);
  }

  50% {
    text-shadow:
      0 1px 8px rgb(255 255 255 / 35%),
      0 1px 3px rgb(0 0 0 / 20%);
  }
}

.banner-title-end {
  color: rgb(255 255 255 / 90%);
  font-weight: 600;
}

.banner-subtitle-inline {
  display: inline-flex;
  gap: 2px;
  align-items: center;
  margin: 0;
  padding: 3px 10px;
  background: rgb(255 255 255 / 10%);
  border: 1px solid rgb(255 255 255 / 16%);
  border-radius: 20px;
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0.2px;
  color: rgb(255 255 255 / 88%);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}

.banner-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-top: 14px;
}

/* 玻璃态徽章 */
.banner-badge {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  padding: 3px 9px;
  background: rgb(255 255 255 / 14%);
  border: 1px solid rgb(255 255 255 / 20%);
  border-radius: 20px;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.2px;
  color: rgb(255 255 255 / 92%);
  white-space: nowrap;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  transition: background 0.2s;
}

.banner-badge:hover {
  background: rgb(255 255 255 / 22%);
}

.banner-stats {
  position: relative;
  z-index: 1;
  display: flex;
  flex-shrink: 0;
  gap: 0;
  align-items: center;
}

.banner-overlay-right {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 120px;
  background: linear-gradient(to left, rgb(255 255 255 / 15%), rgb(255 255 255 / 0%));
  pointer-events: none;
}

/* 半透明白色装饰圆（漂浮 + 呼吸） */
.banner-overlay-right::before,
.banner-overlay-right::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  background: rgb(255 255 255 / 18%);
  pointer-events: none;
  animation: bannerOrbFloat 9s ease-in-out infinite;
}

.banner-overlay-right::before {
  top: -28px;
  right: 18px;
  width: 90px;
  height: 90px;
}

.banner-overlay-right::after {
  right: 60px;
  bottom: -22px;
  width: 56px;
  height: 56px;
  background: rgb(255 255 255 / 14%);
  animation-delay: 3s;
}

@keyframes bannerOrbFloat {
  0%,
  100% {
    opacity: 0.85;
    transform: translate(0, 0) scale(1);
  }

  50% {
    opacity: 1;
    transform: translate(-8px, 6px) scale(1.08);
  }
}

.stat-item {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: center;
  padding: 8px 18px;
  /* 数字背景发光卡片 */
  background: rgb(255 255 255 / 20%);
  border: 1px solid rgb(255 255 255 / 0%);
  border-radius: 10px;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  transition:
    background 0.2s,
    transform 0.2s;
}

.stat-item:hover {
  background: rgb(255 255 255 / 14%);
  transform: translateY(-2px);
}

.stat-num {
  font-size: 24px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.5px;
  text-shadow: 0 2px 4px rgb(0 0 0 / 15%);
  font-variant-numeric: tabular-nums;
  font-feature-settings: 'tnum';
  animation: statCountUp 1.2s cubic-bezier(0.16, 1, 0.3, 1) both;
}

.stat-item:nth-child(1) .stat-num {
  animation-delay: 0.4s;
}

.stat-item:nth-child(3) .stat-num {
  animation-delay: 0.6s;
}

.stat-item:nth-child(5) .stat-num {
  animation-delay: 0.8s;
}

@keyframes statCountUp {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.7);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.stat-label {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.5px;
  color: rgb(255 255 255 / 90%);
}

/* 分隔线使用竖线，两端渐隐 */
.stat-divider {
  flex-shrink: 0;
  width: 1px;
  height: 32px;
  margin: 0 4px;
  background: linear-gradient(
    180deg,
    rgb(255 255 255 / 0%) 0%,
    rgb(255 255 255 / 35%) 30%,
    rgb(255 255 255 / 35%) 70%,
    rgb(255 255 255 / 0%) 100%
  );
}
</style>

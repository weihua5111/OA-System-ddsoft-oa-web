<!--
  20261006-chenweihua
  WeatherViewer — 天气预报
  当前天气 + 湿度/风速/空气质量 + 未来预报 + 生活提示
-->
<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 接入 PanelHeader 标题契约（title/showBuiltinTitle/builtinMore + more 事件分发）
 */
import { computed } from 'vue';
import PanelHeader, { type MoreAction } from '../shared/PanelHeader.vue';
import { resolveBizList } from '../../../core/data/bizData';

interface WeatherConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  location?: string;
  current?: {
    temp: number;
    desc: string;
    feel: number;
    humidity: number;
    wind: number;
    air: string;
    sky?: 'sun' | 'cloud' | 'rain';
  };
  forecast?: Array<{
    date: string;
    high: number;
    low: number;
    sky: 'sun' | 'cloud' | 'rain';
  }>;
  tips?: string;
}

const props = withDefaults(
  defineProps<{
    config: WeatherConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 400, height: 520 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}

const defaultCurrent = {
  temp: 24,
  desc: '多云转晴',
  feel: 26,
  humidity: 45,
  wind: 12,
  air: '良',
  sky: 'sun' as const
};

const defaultForecast = [
  { date: '今天', high: 26, low: 18, sky: 'sun' as const },
  { date: '明天', high: 24, low: 17, sky: 'cloud' as const },
  { date: '周三', high: 20, low: 15, sky: 'rain' as const },
  { date: '周四', high: 22, low: 16, sky: 'cloud' as const },
  { date: '周五', high: 25, low: 18, sky: 'sun' as const }
];

const title = computed(() => props.config?.title || '天气预报');
const location = computed(() => props.config?.location || '北京市');
const current = computed(() => ({ ...defaultCurrent, ...props.config?.current }));
const forecast = computed(() => resolveBizList(props.config, 'forecast', { mock: defaultForecast }));
const tips = computed(() => props.config?.tips || '今日天气晴朗，适合户外活动');

const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`
}));
</script>

<template>
  <div class="wt" :style="rootStyle">
    <div class="wt__header">
      <PanelHeader
        :title="title"
        :show-title="props.config?.showBuiltinTitle"
        :more="props.config?.builtinMore"
        @more="handleMore"
      />
      <span class="wt__location">{{ location }}</span>
    </div>
    <div class="wt__body">
      <!-- 当前天气 -->
      <div class="wt__current">
        <div class="wt__main">
          <div class="wt__icon">
            <svg
              v-if="current.sky === 'sun' || !current.sky"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <circle cx="12" cy="12" r="5" />
              <line x1="12" y1="1" x2="12" y2="3" />
              <line x1="12" y1="21" x2="12" y2="23" />
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
              <line x1="1" y1="12" x2="3" y2="12" />
              <line x1="21" y1="12" x2="23" y2="12" />
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>
            <svg
              v-else-if="current.sky === 'cloud'"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" />
            </svg>
            <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="16" y1="13" x2="16" y2="21" />
              <line x1="8" y1="13" x2="8" y2="21" />
              <line x1="12" y1="15" x2="12" y2="23" />
              <path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25" />
            </svg>
          </div>
          <div class="wt__temp">
            <span class="wt__temp-value">{{ current.temp }}</span>
            <span class="wt__temp-unit">°C</span>
          </div>
        </div>
        <div class="wt__desc">{{ current.desc }}</div>
        <div class="wt__feel">体感温度 {{ current.feel }}°</div>
      </div>

      <!-- 详情 -->
      <div class="wt__details">
        <div class="wt__detail">
          <div class="wt__detail-value">{{ current.humidity }}%</div>
          <div class="wt__detail-label">湿度</div>
        </div>
        <div class="wt__detail">
          <div class="wt__detail-value">{{ current.wind }} km/h</div>
          <div class="wt__detail-label">风速</div>
        </div>
        <div class="wt__detail">
          <div class="wt__detail-value">{{ current.air }}</div>
          <div class="wt__detail-label">空气质量</div>
        </div>
      </div>

      <!-- 未来预报 -->
      <div class="wt__forecast">
        <div class="wt__forecast-title">未来预报</div>
        <div class="wt__forecast-list">
          <div v-for="day in forecast" :key="day.date" class="wt__forecast-item">
            <div class="wt__forecast-day">{{ day.date }}</div>
            <div class="wt__forecast-icon">
              <svg v-if="day.sky === 'sun'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" />
                <line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" />
                <line x1="21" y1="12" x2="23" y2="12" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
              </svg>
              <svg
                v-else-if="day.sky === 'cloud'"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
              >
                <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" />
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="16" y1="13" x2="16" y2="21" />
                <line x1="8" y1="13" x2="8" y2="21" />
                <line x1="12" y1="15" x2="12" y2="23" />
                <path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25" />
              </svg>
            </div>
            <div class="wt__forecast-temp">
              <span class="wt__high">{{ day.high }}°</span>
              <span class="wt__low">{{ day.low }}°</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 提示 -->
      <div class="wt__tips">💡 {{ tips }}</div>
    </div>
  </div>
</template>

<style scoped>
.wt {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  font-size: 14px;
}
.wt__header {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  background: rgba(255, 255, 255, 0.1);
  gap: 12px;
}
.wt__header :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.wt__location {
  font-size: 12px;
  opacity: 0.85;
}
.wt__body {
  flex: 1;
  padding: 16px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.wt__current {
  text-align: center;
}
.wt__main {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
}
.wt__icon svg {
  width: 56px;
  height: 56px;
  color: #ffd54f;
}
.wt__temp {
  display: flex;
  align-items: flex-start;
}
.wt__temp-value {
  font-size: 64px;
  font-weight: 200;
  line-height: 1;
}
.wt__temp-unit {
  font-size: 22px;
  margin-top: 6px;
  opacity: 0.9;
}
.wt__desc {
  font-size: 18px;
  opacity: 0.95;
  margin-top: 6px;
}
.wt__feel {
  font-size: 13px;
  opacity: 0.7;
  margin-top: 2px;
}
.wt__details {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.wt__detail {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.14);
}
.wt__detail-value {
  font-size: 14px;
  font-weight: 600;
}
.wt__detail-label {
  font-size: 11px;
  opacity: 0.7;
}
.wt__forecast {
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.14);
  padding: 12px;
}
.wt__forecast-title {
  font-size: 13px;
  opacity: 0.85;
  margin-bottom: 10px;
}
.wt__forecast-list {
  display: flex;
  justify-content: space-between;
}
.wt__forecast-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.wt__forecast-day {
  font-size: 11px;
  opacity: 0.8;
}
.wt__forecast-icon svg {
  width: 24px;
  height: 24px;
  color: #ffd54f;
}
.wt__forecast-temp {
  display: flex;
  gap: 4px;
  font-size: 12px;
}
.wt__high {
  font-weight: 600;
}
.wt__low {
  opacity: 0.6;
}
.wt__tips {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.14);
  font-size: 13px;
  opacity: 0.9;
}
</style>

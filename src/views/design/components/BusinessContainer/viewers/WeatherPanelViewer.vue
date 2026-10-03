<script setup lang="ts">
import { h, ref } from 'vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true })
  }
);

const location = ref('北京市');
const currentTemp = ref(24);
const weatherDesc = ref('多云转晴');
const feelTemp = ref(26);
const humidity = ref(45);
const windSpeed = ref(12);
const airQuality = ref('良');
const tips = ref('今日天气晴朗，适合户外活动');

const SunIcon = () =>
  h('svg', { width: 48, height: 48, viewBox: '0 0 24 24', fill: 'none', stroke: '#ffc107', 'stroke-width': 2 }, [
    h('circle', { cx: 12, cy: 12, r: 5 }),
    h('line', { x1: 12, y1: 1, x2: 12, y2: 3 }),
    h('line', { x1: 12, y1: 21, x2: 12, y2: 23 }),
    h('line', { x1: 4.22, y1: 4.22, x2: 5.64, y2: 5.64 }),
    h('line', { x1: 18.36, y1: 18.36, x2: 19.78, y2: 19.78 }),
    h('line', { x1: 1, y1: 12, x2: 3, y2: 12 }),
    h('line', { x1: 21, y1: 12, x2: 23, y2: 12 }),
    h('line', { x1: 4.22, y1: 19.78, x2: 5.64, y2: 18.36 }),
    h('line', { x1: 18.36, y1: 5.64, x2: 19.78, y2: 4.22 })
  ]);

const CloudIcon = () =>
  h('svg', { width: 48, height: 48, viewBox: '0 0 24 24', fill: 'none', stroke: '#90a4ae', 'stroke-width': 2 }, [
    h('path', { d: 'M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z' })
  ]);

const RainIcon = () =>
  h('svg', { width: 48, height: 48, viewBox: '0 0 24 24', fill: 'none', stroke: '#42a5f5', 'stroke-width': 2 }, [
    h('line', { x1: 16, y1: 13, x2: 16, y2: 21 }),
    h('line', { x1: 8, y1: 13, x2: 8, y2: 21 }),
    h('line', { x1: 12, y1: 15, x2: 12, y2: 23 }),
    h('path', { d: 'M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25' })
  ]);

const weatherIconComponent = SunIcon;

const forecast = ref([
  { date: '今天', icon: SunIcon, high: 26, low: 18 },
  { date: '明天', icon: CloudIcon, high: 24, low: 17 },
  { date: '周三', icon: RainIcon, high: 20, low: 15 },
  { date: '周四', icon: CloudIcon, high: 22, low: 16 },
  { date: '周五', icon: SunIcon, high: 25, low: 18 }
]);
</script>

<template>
  <div class="weather-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '天气预报' }}</span>
      <span class="location">{{ location }}</span>
    </div>
    <div class="panel-content">
      <div class="weather-current">
        <div class="weather-main">
          <div class="weather-icon">
            <component :is="weatherIconComponent" />
          </div>
          <div class="weather-temp">
            <span class="temp-value">{{ currentTemp }}</span>
            <span class="temp-unit">°C</span>
          </div>
        </div>
        <div class="weather-desc">{{ weatherDesc }}</div>
        <div class="weather-feel">体感温度 {{ feelTemp }}°</div>
      </div>

      <div class="weather-detail">
        <div class="detail-item">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
          </svg>
          <div class="detail-info">
            <div class="detail-value">{{ humidity }}%</div>
            <div class="detail-label">湿度</div>
          </div>
        </div>
        <div class="detail-item">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2" />
          </svg>
          <div class="detail-info">
            <div class="detail-value">{{ windSpeed }} km/h</div>
            <div class="detail-label">风速</div>
          </div>
        </div>
        <div class="detail-item">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
          </svg>
          <div class="detail-info">
            <div class="detail-value">{{ airQuality }}</div>
            <div class="detail-label">空气质量</div>
          </div>
        </div>
      </div>

      <div class="weather-forecast">
        <div class="forecast-title">未来预报</div>
        <div class="forecast-list">
          <div v-for="day in forecast" :key="day.date" class="forecast-item">
            <div class="forecast-day">{{ day.date }}</div>
            <div class="forecast-icon">
              <component :is="day.icon" />
            </div>
            <div class="forecast-temp">
              <span class="temp-high">{{ day.high }}°</span>
              <span class="temp-low">{{ day.low }}°</span>
            </div>
          </div>
        </div>
      </div>

      <div class="weather-tips">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        <span>{{ tips }}</span>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.weather-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);

  .title {
    font-size: 16px;
    font-weight: 600;
    color: #fff;
  }

  .location {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.8);
  }
}

.panel-content {
  padding: 20px;
}

.weather-current {
  text-align: center;
  padding: 20px 0;
  margin-bottom: 20px;
}

.weather-main {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
}

.weather-icon {
  display: flex;
  align-items: center;
  justify-content: center;
}

.weather-temp {
  display: flex;
  align-items: flex-start;
  color: #fff;
}

.temp-value {
  font-size: 72px;
  font-weight: 200;
  line-height: 1;
}

.temp-unit {
  font-size: 24px;
  font-weight: 300;
  margin-top: 8px;
}

.weather-desc {
  font-size: 20px;
  color: rgba(255, 255, 255, 0.9);
  margin-top: 8px;
}

.weather-feel {
  font-size: 14px;
  color: rgba(255, 255, 255, 0.6);
  margin-top: 4px;
}

.weather-detail {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 20px;
}

.detail-item {
  background: rgba(255, 255, 255, 0.15);
  backdrop-filter: blur(10px);
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: rgba(255, 255, 255, 0.9);
}

.detail-info {
  text-align: center;
}

.detail-value {
  font-size: 16px;
  font-weight: 600;
  color: #fff;
}

.detail-label {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.6);
  margin-top: 2px;
}

.weather-forecast {
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  padding: 16px;
  margin-bottom: 16px;
}

.forecast-title {
  font-size: 14px;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.8);
  margin-bottom: 12px;
}

.forecast-list {
  display: flex;
  justify-content: space-between;
}

.forecast-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.forecast-day {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
}

.forecast-icon {
  display: flex;
  align-items: center;
  justify-content: center;
}

.forecast-temp {
  display: flex;
  gap: 4px;
  font-size: 13px;
}

.temp-high {
  color: #fff;
  font-weight: 500;
}

.temp-low {
  color: rgba(255, 255, 255, 0.5);
}

.weather-tips {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: rgba(255, 255, 255, 0.1);
  font-size: 13px;
  color: rgba(255, 255, 255, 0.8);
}
</style>

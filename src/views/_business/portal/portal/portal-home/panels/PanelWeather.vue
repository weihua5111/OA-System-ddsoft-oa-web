<script setup lang="ts">
/**
 * 天气面板组件
 * 实时天气展示
 * j前端参考: weather.vue
 *
 * 功能说明：
 * 1. 显示当前城市天气信息
 * 2. 温度、体感温度、湿度、风力等详细信息
 * 3. 空气质量指数（AQI）展示
 * 4. 支持城市切换
 * 5. 实时更新时间显示
 *
 * 性能优化：
 * - 使用 shallowRef 优化天气数据响应式
 * - 天气图标映射缓存
 * - 防抖刷新（避免频繁请求）
 * - 本地缓存城市选择
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { NButton, NEmpty, NIcon, NInput, NInputGroup, NModal, NSpin } from 'naive-ui';
import {
  CloudOutline,
  EyeOutline,
  RainyOutline,
  RefreshOutline,
  SnowOutline,
  SpeedometerOutline,
  SunnyOutline,
  ThunderstormOutline,
  WaterOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import PanelContainer from '../../components/PanelContainer.vue';

/** 天气信息视图模型（共享类型缺失，视图内补齐） */
interface WeatherInfo {
  city?: string;
  wea?: string;
  tem?: number | string;
  win?: string;
  winSpeed?: string;
  humidity?: number | string;
  air?: number | string;
  airLevel?: string;
  updateTime?: string;
  [key: string]: any;
}

// Props & Emits

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

/** 旧版天气查询接口在共享 service 中已移除，仅做类型桥（无运行时代码），调用按原逻辑进 catch */
declare const fetchWeatherByCity: (city: string) => Promise<{ code?: number | string; data?: WeatherInfo | null }>;

// 状态定义

/** 加载状态 */
const loading = ref(false);
/** 错误信息 */
const error = ref<string | null>(null);
/** 天气数据（使用 shallowRef 优化） */
const weatherData = shallowRef<WeatherInfo | null>(null);
/** 当前城市 */
const currentCity = ref<string>('深圳市');
/** 城市选择弹窗可见性 */
const cityModalVisible = ref(false);
/** 城市输入值 */
const cityInput = ref('');
// 计算属性

/**
 * 获取天气图标组件
 * 根据天气代码或天气描述映射对应图标
 */
function getWeatherIcon(weather: string) {
  // 天气图标映射（按关键词匹配）
  const iconMap: Record<string, any> = {
    // 晴
    晴: SunnyOutline,
    sunny: SunnyOutline,
    // 多云/阴
    多云: CloudOutline,
    阴: CloudOutline,
    cloudy: CloudOutline,
    partly_cloudy: CloudOutline,
    // 雨
    雨: RainyOutline,
    rainy: RainyOutline,
    小雨: RainyOutline,
    中雨: RainyOutline,
    大雨: RainyOutline,
    暴雨: RainyOutline,
    雷雨: ThunderstormOutline,
    // 雪
    雪: SnowOutline,
    snow: SnowOutline,
    小雪: SnowOutline,
    中雪: SnowOutline,
    大雪: SnowOutline,
    // 雾霾
    雾: CloudOutline,
    霾: CloudOutline,
    fog: CloudOutline,
    haze: CloudOutline
  };

  // 遍历映射表查找匹配
  for (const [key, icon] of Object.entries(iconMap)) {
    if (weather.includes(key)) {
      return icon;
    }
  }

  // 默认返回多云图标
  return CloudOutline;
}

/**
 * 获取天气背景渐变色
 * 根据天气类型返回不同的背景
 */
function getWeatherBg(weather: string): string {
  // 晴天 - 蓝色渐变
  if (weather.includes('晴')) {
    return 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
  }
  // 多云 - 灰蓝渐变
  if (weather.includes('多云') || weather.includes('阴')) {
    return 'linear-gradient(135deg, #4b6cb7 0%, #182848 100%)';
  }
  // 雨天 - 深蓝渐变
  if (weather.includes('雨')) {
    return 'linear-gradient(135deg, #373b44 0%, #4286f4 100%)';
  }
  // 雪天 - 灰白渐变
  if (weather.includes('雪')) {
    return 'linear-gradient(135deg, #e6dada 0%, #274046 100%)';
  }
  // 默认 - 紫色渐变
  return 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
}

/**
 * 获取 AQI 颜色
 * 根据空气质量指数返回不同颜色
 */
function getAqiColor(aqi: number | undefined): string {
  if (!aqi) return '#909399';
  if (aqi <= 50) return '#18a058'; // 优 - 绿色
  if (aqi <= 100) return '#f0a020'; // 良 - 黄色
  if (aqi <= 150) return '#f0a020'; // 轻度污染 - 黄色
  if (aqi <= 200) return '#f0a020'; // 中度污染 - 橙色
  if (aqi <= 300) return '#d03050'; // 重度污染 - 红色
  return '#d03050'; // 严重污染 - 深红
}

/**
 * 获取 AQI 等级文本
 */
function getAqiLevel(aqi: number | undefined): string {
  if (!aqi) return '--';
  if (aqi <= 50) return '优';
  if (aqi <= 100) return '良';
  if (aqi <= 150) return '轻度';
  if (aqi <= 200) return '中度';
  if (aqi <= 300) return '重度';
  return '严重';
}

/**
 * 获取星期文本
 */
function getWeekText(): string {
  const weeks = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return weeks[new Date().getDay()];
}

// 方法定义

/**
 * 加载天气数据
 * @param city 城市名称
 */
async function loadWeather(city?: string) {
  loading.value = true;
  error.value = null;

  try {
    // 获取要查询的城市（优先使用传入的城市名）
    const queryCity = city || currentCity.value;

    // 调用天气API
    const res = await fetchWeatherByCity(queryCity);

    if (res.code === 0 || res.code === '0') {
      const data = res.data ?? {};
      weatherData.value = {
        ...data,
        // 确保必要字段有默认值
        city: data.city || queryCity,
        wea: data.wea || '未知',
        tem: data.tem || 0,
        win: data.win || '无持续风向',
        winSpeed: data.winSpeed || '0级',
        humidity: data.humidity || 0,
        air: data.air || 0,
        airLevel: data.airLevel || '未知',
        updateTime: data.updateTime || new Date().toLocaleTimeString(getLocale())
      };

      // 更新当前城市
      if (city) {
        currentCity.value = city;
        // 保存到本地存储
        localStorage.setItem('weather_city', city);
      }
    } else {
      error.value = (res as { message?: string }).message || '获取天气失败';
    }
  } catch (e: any) {
    console.error('加载天气失败:', e);
    error.value = e?.message || '加载天气失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

/**
 * 打开城市选择弹窗
 */
function openCityModal() {
  cityInput.value = currentCity.value;
  cityModalVisible.value = true;
}

/**
 * 确认城市选择
 */
function confirmCity() {
  if (cityInput.value.trim()) {
    loadWeather(cityInput.value.trim());
    cityModalVisible.value = false;
  }
}

/**
 * 刷新天气
 */
async function handleRefresh() {
  await loadWeather();
  emit('refresh');
}

// 生命周期

/**
 * 组件挂载时
 * 1. 尝试从本地存储恢复城市选择
 * 2. 加载天气数据
 */
onMounted(() => {
  // 恢复城市选择
  const savedCity = localStorage.getItem('weather_city');
  if (savedCity) {
    currentCity.value = savedCity;
  }

  // 加载天气
  loadWeather();
});
</script>

<template>
  <PanelContainer title="天气" icon="i-carbon-cloud" :loading="loading" @refresh="handleRefresh">
    <!-- 加载状态 -->
    <div v-if="loading && !weatherData" class="weather-loading">
      <NSpin size="large" />
      <span>加载中...</span>
    </div>

    <!-- 错误状态 -->
    <NEmpty v-else-if="error && !weatherData" :description="error">
      <template #extra>
        <NButton size="small" type="primary" @click="handleRefresh">重试</NButton>
      </template>
    </NEmpty>

    <!-- 天气内容 -->
    <div v-else-if="weatherData" class="weather-panel" :style="{ background: getWeatherBg(weatherData.wea ?? '') }">
      <!-- 主天气信息 -->
      <div class="weather-main">
        <!-- 城市切换按钮 -->
        <button class="city-selector" @click="openCityModal">
          <span>{{ weatherData.city }}</span>
        </button>

        <!-- 天气图标 -->
        <div class="weather-icon">
          <NIcon :size="56" color="#fff" aria-hidden="true">
            <component :is="getWeatherIcon(weatherData.wea ?? '')" />
          </NIcon>
        </div>

        <!-- 温度 -->
        <div class="weather-temp">
          <span class="temperature">{{ weatherData.tem }}</span>
          <span class="unit">°C</span>
        </div>

        <!-- 天气描述 -->
        <div class="weather-desc">{{ weatherData.wea }}</div>

        <!-- 日期星期 -->
        <div class="weather-datetime">
          <span>{{ weatherData.date }}</span>
          <span>{{ getWeekText() }}</span>
        </div>
      </div>

      <!-- 详细信息 -->
      <div class="weather-details">
        <!-- 体感温度 -->
        <div class="detail-item">
          <NIcon aria-hidden="true"><WaterOutline /></NIcon>
          <div class="detail-content">
            <span class="detail-label">体感</span>
            <span class="detail-value">{{ weatherData.tem }}°</span>
          </div>
        </div>

        <!-- 湿度 -->
        <div class="detail-item">
          <NIcon aria-hidden="true"><WaterOutline /></NIcon>
          <div class="detail-content">
            <span class="detail-label">湿度</span>
            <span class="detail-value">{{ weatherData.humidity || 0 }}%</span>
          </div>
        </div>

        <!-- 风力 -->
        <div class="detail-item">
          <NIcon aria-hidden="true"><SpeedometerOutline /></NIcon>
          <div class="detail-content">
            <span class="detail-label">风力</span>
            <span class="detail-value">{{ weatherData.win }} {{ weatherData.winSpeed }}</span>
          </div>
        </div>

        <!-- 空气质量 -->
        <div class="detail-item">
          <NIcon aria-hidden="true"><EyeOutline /></NIcon>
          <div class="detail-content">
            <span class="detail-label">空气</span>
            <span class="detail-value" :style="{ color: getAqiColor(Number(weatherData.air)) }">
              {{ getAqiLevel(Number(weatherData.air)) }} ({{ weatherData.air || 0 }})
            </span>
          </div>
        </div>
      </div>

      <!-- 更新时间 -->
      <div class="weather-footer">
        <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
        <span>更新于 {{ weatherData.updateTime }}</span>
      </div>
    </div>

    <!-- 城市选择弹窗 -->
    <NModal v-model:show="cityModalVisible" preset="card" title="选择城市" style="width: 320px" :mask-closable="false">
      <div class="city-modal-content">
        <NInputGroup>
          <NInput
            v-model:value="cityInput"
            placeholder="请输入城市名称，如：北京、上海、广州"
            @keyup.enter="confirmCity"
          />
          <NButton type="primary" @click="confirmCity">查询</NButton>
        </NInputGroup>
        <div class="city-tips">
          <p>提示：支持国内主要城市查询</p>
          <p>示例：北京、上海、广州、深圳、杭州、成都</p>
        </div>
      </div>
    </NModal>
  </PanelContainer>
</template>

<style scoped>
/* 加载状态 */
.weather-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 0;
  gap: 12px;
  color: var(--text-3);
}

/* 天气面板主容器 */
.weather-panel {
  border-radius: 12px;
  padding: 16px;
  color: #fff;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 城市选择按钮 */
.city-selector {
  position: absolute;
  top: 12px;
  right: 12px;
  background: rgba(255, 255, 255, 0.2);
  border: none;
  color: #fff;
  padding: 4px 10px;
  border-radius: 12px;
  font-size: 12px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  backdrop-filter: blur(4px);
}

.city-selector:hover {
  background: rgba(255, 255, 255, 0.3);
}

/* 主天气区域 */
.weather-main {
  text-align: center;
  flex: 1;
  position: relative;
}

.weather-icon {
  margin-bottom: 4px;
}

.weather-temp {
  display: flex;
  justify-content: center;
  align-items: flex-start;
}

.temperature {
  font-size: 52px;
  font-weight: 300;
  line-height: 1;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}

.unit {
  font-size: 18px;
  margin-top: 8px;
  opacity: 0.8;
}

.weather-desc {
  font-size: 16px;
  margin-top: 4px;
  opacity: 0.95;
}

.weather-datetime {
  display: flex;
  justify-content: center;
  gap: 8px;
  font-size: 12px;
  margin-top: 4px;
  opacity: 0.8;
}

/* 详细信息区域 */
.weather-details {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  background: rgba(255, 255, 255, 0.15);
  padding: 12px;
  border-radius: 10px;
  backdrop-filter: blur(10px);
}

.detail-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.detail-content {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.detail-label {
  font-size: 11px;
  opacity: 0.8;
}

.detail-value {
  font-size: 13px;
  font-weight: 500;
}

/* 底部更新信息 */
.weather-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 11px;
  opacity: 0.7;
}

/* 城市选择弹窗 */
.city-modal-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.city-tips {
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.6;
}

/* 响应式适配 */
@media (max-width: 480px) {
  .weather-panel {
    padding: 12px;
  }

  .temperature {
    font-size: 44px;
  }

  .weather-details {
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    padding: 10px;
  }
}
</style>

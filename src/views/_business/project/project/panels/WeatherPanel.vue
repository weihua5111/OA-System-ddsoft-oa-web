<script setup lang="ts">
/**
 * 天气面板组件
 * j前端参考: 旧tr/src/views/project/weather.vue
 *
 * 功能说明：
 * 1. 天气信息展示（温度、天气状况、城市）
 * 2. 实时时间显示（蓝色）
 * 3. 星期几显示
 * 4. 风力信息展示
 * 5. 多种天气图标展示（emoji形式）
 * 6. 城市选择功能（弹窗修改）
 * 7. 天气API调用（支持IP自动定位）
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { NButton, NCard, NIcon, NInput, NModal, NSpace, useMessage } from 'naive-ui';
import axios from 'axios';
import { RefreshOutline } from '@vicons/ionicons5';

const message = useMessage();

// 状态
const loading = ref(false);
const showCityModal = ref(false);
const cityInput = ref('');
const timer = ref<ReturnType<typeof setInterval> | null>(null);

// 当前时间
const currentTime = ref(new Date());

// 天气数据接口（与j前端完全一致）
interface WeatherInfo {
  week: string;
  city: string;
  wea: string;
  tem: string;
  win: string;
  win_speed: string;
  date: string;
}

// 天气数据（使用ref保持响应性）
const weatherData = ref<WeatherInfo>({
  week: '',
  city: '',
  wea: '',
  tem: '',
  win: '',
  win_speed: '',
  date: ''
});

// 当前时间显示
const currentTimeDisplay = computed(() => {
  const d = currentTime.value;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
});

// 当前日期
const currentDate = computed(() => {
  const d = currentTime.value;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
});

// 星期几
const weekDay = computed(() => {
  const weeks = ['日', '一', '二', '三', '四', '五', '六'];
  return weeks[currentTime.value.getDay()];
});

// 温度显示
const temperatureDisplay = computed(() => {
  return `${weatherData.value.tem}℃`;
});

// 风力显示
const windDisplay = computed(() => {
  return weatherData.value.win + weatherData.value.win_speed;
});

/**
 * 获取天气图标emoji
 * 与j前端weather.vue中的图标映射完全一致
 */
function getWeatherEmoji(weather: string): string {
  if (weather === '晴') return '☀️';
  if (weather === '雨夹雪') return '🌨️';
  if (weather === '阴') return '☁️';
  if (weather === '多云') return '⛅';
  if (weather === '小雨') return '🌧️';
  if (weather === '中雨') return '🌧️';
  if (weather === '大雨') return '🌧️';
  if (weather === '暴雨') return '⛈️';
  if (weather === '雷雨') return '⛈️';
  if (weather === '小雨转晴') return '🌤️';
  if (weather === '小雪') return '🌨️';
  if (weather === '中雪') return '❄️';
  if (weather === '大雪') return '❄️';
  if (weather === '沙尘暴') return '🌪️';
  if (weather === '雾') return '🌫️';
  if (weather === '晴转多云') return '⛅';
  return '☁️';
}

/**
 * 获取天气图标背景色
 */
function getWeatherBgColor(weather: string): string {
  if (weather === '晴' || weather === '晴转多云') return 'linear-gradient(135deg, #ffb700 0%, #ffa500 100%)';
  if (weather.includes('云')) return 'linear-gradient(135deg, #a0c4ff 0%, #7fa8e8 100%)';
  if (weather === '阴') return 'linear-gradient(135deg, #8c8c8c 0%, #6b6b6b 100%)';
  if (weather.includes('雨')) return 'linear-gradient(135deg, #74b9ff 0%, #4a90d9 100%)';
  if (weather.includes('雪')) return 'linear-gradient(135deg, #e8f4fc 0%, #b8d4e8 100%)';
  if (weather === '雾') return 'linear-gradient(135deg, #c8d6e5 0%, #a0adb8 100%)';
  return 'linear-gradient(135deg, #8c8c8c 0%, #6b6b6b 100%)';
}

/** 填充占位数据，保证取不到天气时面板仍可正常展示 */
function fillPlaceholderData() {
  weatherData.value = {
    week: weekDay.value,
    city: weatherData.value.city || '未知',
    wea: '暂无数据',
    tem: '--',
    win: '',
    win_speed: '',
    date: currentDate.value
  };
}

/**
 * 调用天气API获取数据
 * 与j前端weather.vue完全一致
 */
async function loadWeather() {
  loading.value = true;

  try {
    // 获取IP（与j前端一致）
    let cip = '';
    try {
      if (typeof returnCitySN !== 'undefined' && returnCitySN && returnCitySN.cip) {
        cip = returnCitySN.cip;
      }
    } catch (e) {
      console.warn('获取IP地址失败', e);
    }

    // 20261114（开源前独立安全审计 H6）：**前端不再持有任何天气服务密钥**。
    // VITE_ 前缀变量会被 Vite 内联进公开 JS，appid/appsecret 填了就等于公开，
    // 任何人都能盗刷配额。现在只走服务端代理：部署方提供一个同源相对路径
    // （如 /dev-api/portal/weather），密钥、缓存、配额全部由后端管理。
    // 未配置代理时显示占位数据，不再直连第三方、也不再读取任何 VITE_ 密钥。
    const configuredProxy = String(import.meta.env.VITE_WEATHER_PROXY_URL || '').trim();
    // 只接受站内绝对路径，拒绝 //evil.com 与绝对 URL，防把 city/ip 发给外部源
    const proxyUrl = configuredProxy.startsWith('/') && !configuredProxy.startsWith('//') ? configuredProxy : '';
    if (!proxyUrl) {
      console.warn('[WeatherPanel] 未配置同源天气代理 VITE_WEATHER_PROXY_URL，已显示占位数据');
      fillPlaceholderData();
      return;
    }

    const params = {
      version: 'v91',
      city: weatherData.value.city,
      ip: cip
    };

    const res = await axios.get(proxyUrl, { params });

    if (res.data) {
      weatherData.value = {
        week: weekDay.value,
        city: res.data.city || weatherData.value.city,
        wea: res.data.wea || '暂无数据',
        tem: res.data.tem || '--',
        win: res.data.win || '',
        win_speed: res.data.win_speed || '',
        date: currentDate.value
      };
    }
  } catch (error) {
    console.error('获取天气信息失败:', error);
    fillPlaceholderData();
  } finally {
    loading.value = false;
  }
}

/**
 * 打开城市选择弹窗
 */
function openCityModal() {
  cityInput.value = weatherData.value.city;
  showCityModal.value = true;
}

/**
 * 确认选择城市
 */
function confirmCity() {
  if (cityInput.value.trim()) {
    // 保存到本地存储（与j前端一致）
    localStorage.setItem('city', cityInput.value.trim());
    weatherData.value.city = cityInput.value.trim();
    loadWeather();
    message.success(`已切换到${cityInput.value}的天气`);
  }
  showCityModal.value = false;
}

/**
 * 关闭弹窗
 */
function closeCityModal() {
  showCityModal.value = false;
}

/**
 * 刷新天气
 */
function refreshWeather() {
  loadWeather();
  message.success('天气已刷新');
}

onMounted(() => {
  // 从本地存储读取城市（与j前端一致）
  const savedCity = localStorage.getItem('city');
  if (savedCity) {
    weatherData.value.city = savedCity;
  }

  loadWeather();

  // 启动时钟（与j前端一致）
  const _this: any = this;
  timer.value = setInterval(() => {
    currentTime.value = new Date();
  }, 1000);
});

onBeforeUnmount(() => {
  if (timer.value) {
    clearInterval(timer.value);
  }
});
</script>

<template>
  <div class="weather-panel">
    <NCard
      :bordered="false"
      :body-style="{ padding: '0' }"
      style="height: 164px; background: rgb(var(--container-bg-color)); border-radius: 6px; box-shadow: none"
    >
      <div class="weather-content">
        <!-- 日期时间区域（与j前端样式完全一致） -->
        <div class="datetime-row">
          <span class="date">{{ currentDate }}</span>
          <span class="time">{{ currentTimeDisplay }}</span>
          <span class="week">{{ weekDay }}</span>
        </div>

        <!-- 主要天气信息区域 -->
        <div class="weather-main">
          <!-- 城市信息 -->
          <div class="city-info">
            <img class="location-icon" src="@/assets/icons/location.svg" alt="定位" @click="openCityModal" />
            <span
              class="city"
              role="button"
              tabindex="0"
              @click="openCityModal"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              {{ weatherData.city }}
            </span>
          </div>

          <!-- 温度和天气文字 -->
          <div class="temp-info">
            <span class="tem">{{ temperatureDisplay }}</span>
            <span class="wea">{{ weatherData.wea }}</span>
          </div>

          <!-- 风力信息（与j前端样式一致） -->
          <div class="wind-row">
            <span class="win">{{ windDisplay }}</span>
          </div>

          <!-- 天气图标（与j前端位置一致: right: 26px, top: 20%） -->
          <div class="weather-icon-wrapper">
            <div class="weather-icon" :style="{ background: getWeatherBgColor(weatherData.wea) }">
              <span class="emoji">{{ getWeatherEmoji(weatherData.wea) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 刷新按钮 -->
      <div
        class="refresh-btn"
        role="button"
        tabindex="0"
        @click="refreshWeather"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <NIcon :component="RefreshOutline" :size="14" aria-hidden="true" />
      </div>
    </NCard>

    <!-- 城市选择弹窗（与j前端功能一致） -->
    <NModal
      v-model:show="showCityModal"
      preset="card"
      title="修改城市"
      :mask-closable="false"
      style="width: 400px"
      :bordered="false"
    >
      <div class="modal-content">
        <NInput v-model:value="cityInput" placeholder="不要带市和区; 如: 广州, 天河" @keyup.enter="confirmCity" />
      </div>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="closeCityModal">取消</NButton>
          <NButton type="primary" @click="confirmCity">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
/* 与j前端weather.vue样式100%一致 */

.weather-panel {
  width: 100%;
  position: relative;
}

.weather-content {
  padding: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

/* 日期时间行 */
.datetime-row {
  padding: 16px 20px 0;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.date {
  font-size: 14px;
  font-weight: 400;
  color: rgba(135, 143, 158, 1);
}

.time {
  font-size: 14px;
  font-weight: 400;
  color: #0376f5;
}

.week {
  color: #878f9e;
  font-size: 14px;
}

/* 主要天气区域 */
.weather-main {
  padding: 8px 20px 16px;
  position: relative;
}

/* 城市信息 */
.city-info {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.location-icon {
  position: relative;
  top: -7px;
  width: 16px;
  height: 16px;
  cursor: pointer;
}

.city {
  position: relative;
  top: -2px;
  font-size: 14px;
  font-weight: 400;
  color: rgba(150, 168, 199, 1);
  cursor: pointer;
  transition: color 0.2s;
}

.city:hover {
  color: #0376f5;
}

/* 温度和天气文字 */
.temp-info {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.tem {
  color: #0376f5;
  font-size: 34px;
  font-weight: 400;
}

.wea {
  color: #96a8c7;
  font-size: 14px;
}

/* 风力信息 */
.wind-row {
  margin-top: 4px;
}

.win {
  color: #96a8c7;
  font-size: 14px;
}

/* 天气图标（与j前端位置一致） */
.weather-icon-wrapper {
  position: absolute;
  right: 26px;
  top: 20%;
}

.weather-icon {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.emoji {
  font-size: 28px;
}

/* 刷新按钮 */
.refresh-btn {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: var(--text-2);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.refresh-btn:hover {
  background: rgb(var(--container-bg-color));
  color: #0376f5;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

/* 弹窗内容 */
.modal-content {
  padding: 8px 0;
}

:deep(.n-card) {
  border-radius: 6px;
}

:deep(.n-card__content) {
  padding: 0;
}
</style>

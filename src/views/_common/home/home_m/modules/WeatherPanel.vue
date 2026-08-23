<script setup lang="ts">
import { ref, reactive, onMounted, onBeforeUnmount } from 'vue';
import { $t } from '@/locales';

defineOptions({
  name: 'WeatherPanel'
});

interface WeatherData {
  city: string;
  weather: string;
  temperature: number;
  wind: string;
  windSpeed: string;
  humidity: number;
  date: string;
  week: string;
}

const weatherData = reactive<WeatherData>({
  city: '广州',
  weather: '晴',
  temperature: 26,
  wind: '东风',
  windSpeed: '3级',
  humidity: 65,
  date: '',
  week: ''
});

const currentTime = ref('');
const showCityModal = ref(false);
const cityInput = ref('');

let timer: ReturnType<typeof setInterval> | null = null;

const weatherIcons: Record<string, string> = {
  '晴': 'ant-design:sun-filled',
  '多云': 'ant-design:cloud-outlined',
  '阴': 'ant-design:cloud-filled',
  '小雨': 'ant-design:rain-outlined',
  '中雨': 'ant-design:rain-outlined',
  '大雨': 'ant-design:rain-outlined',
  '暴风雪': 'ant-design:thunderbolt-outlined',
  '雾': 'ant-design:smile-outlined',
  '霾': 'ant-design:foggy-outlined'
};

function getWeatherIcon(weather: string): string {
  for (const key in weatherIcons) {
    if (weather.includes(key)) {
      return weatherIcons[key];
    }
  }
  return 'ant-design:cloud-outlined';
}

function getWeatherColor(weather: string): string {
  if (weather.includes('晴')) return '#ffa940';
  if (weather.includes('多云') || weather.includes('阴')) return '#8c8c8c';
  if (weather.includes('雾')) return '#1890ff';
  if (weather.includes('霾')) return '#ebf5ff';
  return '#666';
}

function updateTime() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');

  weatherData.date = `${year}-${month}-${day}`;
  weatherData.week = ['日', '一', '二', '三', '四', '五', '六'][now.getDay()];
  currentTime.value = `${hours}:${minutes}:${seconds}`;
}

function openCityModal() {
  cityInput.value = weatherData.city;
  showCityModal.value = true;
}

function saveCity() {
  if (cityInput.value.trim()) {
    weatherData.city = cityInput.value.trim();
    localStorage.setItem('weather_city', weatherData.city);
    showCityModal.value = false;
  }
}

onMounted(() => {
  const savedCity = localStorage.getItem('weather_city');
  if (savedCity) {
    weatherData.city = savedCity;
  }
  updateTime();
  timer = setInterval(updateTime, 1000);
});

onBeforeUnmount(() => {
  if (timer) {
    clearInterval(timer);
  }
});
</script>

<template>
  <NCard :bordered="false" class="card-wrapper weather-card">
    <div class="weather-container">
      <div class="weather-main">
        <div class="date-time">
          <span class="date">{{ weatherData.date }}</span>
          <span class="time">{{ currentTime }}</span>
          <span class="week">星期{{ weatherData.week }}</span>
        </div>
        <div class="weather-display">
          <SvgIcon
            :icon="getWeatherIcon(weatherData.weather)"
            class="weather-icon"
            :style="{ color: getWeatherColor(weatherData.weather) }"
          />
          <div class="temperature">
            <span class="temp-value">{{ weatherData.temperature }}</span>
            <span class="temp-unit">°C</span>
          </div>
        </div>
      </div>

      <div class="weather-info">
        <div class="location" @click="openCityModal">
          <SvgIcon icon="ant-design:location-outlined" class="location-icon" />
          <span>{{ weatherData.city }}</span>
          <SvgIcon icon="ant-design:edit-outlined" class="edit-icon" />
        </div>
        <div class="weather-desc">
          <span class="weather-type">{{ weatherData.weather }}</span>
        </div>
        <div class="weather-detail">
          <span>{{ weatherData.wind }} {{ weatherData.windSpeed }}</span>
          <span class="divider">|</span>
          <span>湿度 {{ weatherData.humidity }}%</span>
        </div>
      </div>
    </div>

    <NModal v-model:show="showCityModal" preset="card" title="选择城市" style="width: 400px">
      <NSpace vertical :size="16">
        <NInput
          v-model:value="cityInput"
          placeholder="请输入城市名称（不带市辖区）"
          @keyup.enter="saveCity"
        />
        <NSpace justify="end">
          <NButton @click="showCityModal = false">取消</NButton>
          <NButton type="primary" @click="saveCity">确定</NButton>
        </NSpace>
      </NSpace>
    </NModal>
  </NCard>
</template>

<style scoped>
.weather-card {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border: none;
}

.weather-card :deep(.n-card__content) {
  padding: 20px;
}

.weather-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: #fff;
}

.weather-main {
  flex: 1;
}

.date-time {
  display: flex;
  gap: 12px;
  font-size: 14px;
  margin-bottom: 12px;
  opacity: 0.9;
}

.date {
  opacity: 0.9;
}

.time {
  color: #ffd700;
  font-weight: 600;
}

.week {
  opacity: 0.9;
}

.weather-display {
  display: flex;
  align-items: center;
  gap: 16px;
}

.weather-icon {
  font-size: 64px;
}

.temperature {
  display: flex;
  align-items: flex-start;
}

.temp-value {
  font-size: 48px;
  font-weight: 300;
  line-height: 1;
}

.temp-unit {
  font-size: 24px;
  margin-top: 4px;
}

.weather-info {
  text-align: right;
}

.location {
  display: flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  margin-bottom: 8px;
  opacity: 0.9;
  transition: opacity 0.3s;
}

.location:hover {
  opacity: 1;
}

.location-icon {
  font-size: 14px;
}

.edit-icon {
  font-size: 12px;
  margin-left: 4px;
  opacity: 0.6;
}

.weather-desc {
  margin-bottom: 8px;
}

.weather-type {
  font-size: 20px;
  font-weight: 500;
}

.weather-detail {
  font-size: 13px;
  opacity: 0.8;
}

.divider {
  margin: 0 8px;
  opacity: 0.5;
}
</style>

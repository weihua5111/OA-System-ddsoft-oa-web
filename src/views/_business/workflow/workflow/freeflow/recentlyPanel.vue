<script setup lang="ts">
/**
 * 最近使用面板组件
 * @description 展示用户最近使用过的应用，支持动态布局和配置
 */
import { defineOptions } from 'vue';
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NBadge, NCard, NEmpty, NGi, NGrid, NSpin, useMessage } from 'naive-ui';
import { type Application, fetchRecentApps } from '@/service/api/freeflow';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  cols: 6,
  backgroundColor: '#fff',
  textColor: '#333',
  title: '最近使用',
  showTitle: true
});

const emit = defineEmits<Emits>();

defineOptions({ name: 'FreeFlowRecentlyPanel' });

// ==================== Props & Emits ====================
interface Props {
  /** 每行显示数量 */
  cols?: number;
  /** 背景颜色 */
  backgroundColor?: string;
  /** 字体颜色 */
  textColor?: string;
  /** 标题 */
  title?: string;
  /** 是否显示标题 */
  showTitle?: boolean;
}

interface Emits {
  (e: 'item-click', app: Application): void;
  (e: 'more-click'): void;
}

// ==================== 状态 ====================
const loading = ref(false);

/** 最近使用应用列表 */
const recentAppList = ref<Application[]>([]);

/** 屏幕宽度 */
const screenWidth = ref(window.innerWidth);

// ==================== 计算属性 ====================

/** 根据屏幕宽度动态计算列数 */
const dynamicCols = computed(() => {
  if (screenWidth.value < 768) return 3;
  if (screenWidth.value < 1200) return 4;
  return props.cols;
});

/** 动态应用列表 */
const displayAppList = computed(() => {
  return recentAppList.value.slice(0, dynamicCols.value * 2);
});

// ==================== 方法 ====================

/**
 * 加载最近使用的应用
 */
async function loadRecentApps() {
  loading.value = true;
  try {
    const res = await fetchRecentApps();
    recentAppList.value = res.data || [];
  } catch {
    console.error('加载最近使用应用失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 打开应用
 */
function openApp(app: Application) {
  emit('item-click', app);
}

/**
 * 获取应用图标URL
 */
function getAppIconUrl(iconPath?: string): string {
  if (!iconPath) return '/placeholder.png';
  if (iconPath.startsWith('http')) return iconPath;
  return `/api${iconPath}`;
}

/**
 * 刷新数据
 */
async function refresh() {
  await loadRecentApps();
}

/**
 * 监听屏幕尺寸变化
 */
function handleResize() {
  screenWidth.value = window.innerWidth;
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadRecentApps();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
});

// 暴露方法给父组件
defineExpose({
  refresh
});
</script>

<template>
  <NCard
    :bordered="false"
    class="recently-panel"
    :style="{
      backgroundColor: backgroundColor,
      color: textColor
    }"
  >
    <template v-if="showTitle" #header>
      <span class="panel-title">{{ title }}</span>
    </template>

    <NSpin :show="loading">
      <template v-if="recentAppList.length > 0">
        <NGrid :cols="dynamicCols" :x-gap="16" :y-gap="16">
          <NGi v-for="app in displayAppList" :key="app.id">
            <div
              class="app-item"
              role="button"
              tabindex="0"
              @click="openApp(app)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NBadge :value="app.num || 0" :max="99" :show="!!app.num">
                <NAvatar :src="getAppIconUrl(app.webIcon)" :size="48" round fallback-src="/placeholder.png" />
              </NBadge>
              <div class="app-name">
                {{ app.appName }}
              </div>
              <div class="app-desc">
                {{ app.appNoun || '暂无描述' }}
              </div>
            </div>
          </NGi>
        </NGrid>

        <!-- 更多按钮 -->
        <div v-if="recentAppList.length > displayAppList.length" class="more-btn" @click="emit('more-click')">
          查看更多 ({{ recentAppList.length - displayAppList.length }})
        </div>
      </template>

      <NEmpty v-else description="暂无最近使用的应用" />
    </NSpin>
  </NCard>
</template>

<style scoped>
.recently-panel {
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
}

.app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 12px;
  background: rgba(255, 255, 255, 0.8);
  border-radius: 10px;
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.app-item:hover {
  background: rgb(var(--container-bg-color));
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  transform: translateY(-4px);
}

.app-name {
  margin-top: 10px;
  font-size: 14px;
  font-weight: 500;
  text-align: center;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-desc {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3);
  text-align: center;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.more-btn {
  margin-top: 16px;
  text-align: center;
  color: var(--primary-color, #1890ff);
  cursor: pointer;
  font-size: 14px;
  transition: opacity 0.3s ease;
}

.more-btn:hover {
  opacity: 0.7;
}
</style>

<script setup lang="ts">
/**
 * 快捷创建面板组件
 * @description 用于快速创建应用的快捷面板，支持配置背景色和显示最近使用的应用
 */
import { defineOptions } from 'vue';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NBadge, NCard, NGi, NGrid, NSpin, useMessage } from 'naive-ui';
import { type Application, fetchRecentApps } from '@/service/api/freeflow';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  backgroundColor: '#f5f7fa',
  backgroundImage: '',
  titleColor: '#333',
  showCount: 8,
  visible: true
});

const emit = defineEmits<Emits>();

defineOptions({ name: 'FreeFlowANewFast' });

// ==================== Props & Emits ====================
interface Props {
  /** 背景颜色 */
  backgroundColor?: string;
  /** 背景图片 */
  backgroundImage?: string;
  /** 标题颜色 */
  titleColor?: string;
  /** 显示数量 */
  showCount?: number;
  /** 是否显示 */
  visible?: boolean;
}

interface Emits {
  (e: 'item-click', app: Application): void;
}

// ==================== 状态 ====================
const loading = ref(false);

/** 最近使用应用列表 */
const recentAppList = ref<Application[]>([]);

// ==================== 计算属性 ====================

/** 显示的应用列表（限制数量） */
const displayAppList = computed(() => {
  return recentAppList.value.slice(0, props.showCount);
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

// ==================== 生命周期 ====================
onMounted(() => {
  if (props.visible) {
    loadRecentApps();
  }
});

// 暴露方法给父组件
defineExpose({
  refresh
});
</script>

<template>
  <NCard
    v-if="visible"
    :bordered="false"
    class="freeflow-fast-panel"
    :style="{
      backgroundColor: backgroundColor,
      backgroundImage: backgroundImage ? `url(${backgroundImage})` : 'none',
      backgroundSize: 'cover',
      backgroundPosition: 'center'
    }"
  >
    <template #header>
      <span :style="{ color: titleColor }" class="panel-title">快捷应用</span>
    </template>

    <NSpin :show="loading">
      <NGrid v-if="displayAppList.length > 0" :cols="4" :x-gap="12" :y-gap="12">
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
            <div class="app-name" :style="{ color: titleColor }">
              {{ app.appName }}
            </div>
          </div>
        </NGi>
      </NGrid>

      <div v-else class="empty-tip">暂无最近使用的应用</div>
    </NSpin>
  </NCard>
</template>

<style scoped>
.freeflow-fast-panel {
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
}

.app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 8px;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 8px;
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
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.app-name {
  margin-top: 8px;
  font-size: 12px;
  text-align: center;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.empty-tip {
  text-align: center;
  padding: 24px 0;
  color: var(--text-3);
  font-size: 14px;
}
</style>

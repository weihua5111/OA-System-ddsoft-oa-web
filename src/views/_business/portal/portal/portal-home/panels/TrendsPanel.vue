<script setup lang="ts">
/**
 * 动态面板组件
 * 展示动态数据统计
 */
import { onMounted, ref } from 'vue';
import { NIcon, NImage, NPopover, NTooltip } from 'naive-ui';
import { InformationCircleOutline } from '@vicons/ionicons5';
import PanelContainer from '../../components/PanelContainer.vue';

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

// 状态
const loading = ref(false);

// 动态数据列表
const trendsData = ref([
  {
    id: '1',
    name: '待办任务',
    dataNum: 28,
    fontSize: 14,
    color: '#333',
    valueFontSize: 28,
    valueColor: '#0088fe',
    bsStyle: 3,
    tip: '当前待处理的任务数量',
    icon: '',
    backgroundColor: '#f0f7ff',
    radius: 8
  },
  {
    id: '2',
    name: '已完成',
    dataNum: 156,
    fontSize: 14,
    color: '#333',
    valueFontSize: 28,
    valueColor: '#18a058',
    bsStyle: 4,
    tip: '本月已完成的任务',
    icon: '',
    backgroundColor: '#f6ffed',
    radius: 8
  },
  {
    id: '3',
    name: '进行中项目',
    dataNum: 8,
    fontSize: 14,
    color: '#333',
    valueFontSize: 28,
    valueColor: '#f0a020',
    bsStyle: 3,
    tip: '正在进行的项目数量',
    icon: '',
    backgroundColor: '#fff7e6',
    radius: 8
  },
  {
    id: '4',
    name: '会议数量',
    dataNum: 12,
    fontSize: 14,
    color: '#333',
    valueFontSize: 28,
    valueColor: '#9050d0',
    bsStyle: 4,
    tip: '本月安排的会议',
    icon: '',
    backgroundColor: '#f9f0ff',
    radius: 8
  }
]);

// 方法
function goToApp(item: any) {
  if (item.link) {
    window.open(item.link, '_blank');
  } else if (item.appId) {
    window.open(`/app/detail?id=${item.appId}`, '_blank');
  }
}

function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    emit('refresh');
  }, 500);
}

function getBackgroundStyle(item: any) {
  if (item.backgroundImage && item.backgroundImageType === 1) {
    return {
      background: `url(${item.backgroundImage}) no-repeat center/cover`
    };
  }
  return {
    background: item.backgroundColor || '#fafafa'
  };
}

function isIconHttp(icon: string) {
  return icon.includes('http');
}

onMounted(() => {
  if (props.config?.trendsId) {
    // 可以通过API获取动态数据
  }
  if (props.config?.trendsData) {
    trendsData.value = props.config.trendsData;
  }
});
</script>

<template>
  <PanelContainer title="动态数据" icon="i-carbon-data-vis-1" :loading="loading" @refresh="handleRefresh">
    <div class="trends-panel">
      <div
        v-for="item in trendsData"
        :key="item.id"
        class="trends-item"
        :style="[getBackgroundStyle(item), { borderRadius: item.radius + 'px' }]"
        role="button"
        tabindex="0"
        @click="goToApp(item)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <template v-if="item.icon">
          <div class="trends-icon">
            <NImage v-if="isIconHttp(item.icon)" :src="item.icon" :alt="item.name" width="40" preview-disabled />
            <span v-else :class="item.icon" :style="{ fontSize: '32px' }" />
          </div>
        </template>

        <div class="trends-content" :class="'bs-style-' + item.bsStyle">
          <!-- 上下布局 -->
          <template v-if="item.bsStyle === 3 || item.bsStyle === 4">
            <div class="trends-label" :style="{ fontSize: item.fontSize + 'px', color: item.color }">
              {{ item.name }}
              <NTooltip v-if="item.tip" trigger="hover">
                <template #trigger>
                  <NIcon :component="InformationCircleOutline" :size="14" class="trends-tip" aria-hidden="true" />
                </template>
                {{ item.tip }}
              </NTooltip>
            </div>
            <div class="trends-number" :style="{ fontSize: item.valueFontSize + 'px', color: item.valueColor }">
              {{ item.dataNum }}
            </div>
          </template>

          <!-- 左右布局 -->
          <template v-else-if="item.bsStyle === 1 || item.bsStyle === 2">
            <template v-if="item.bsStyle === 1">
              <div class="trends-label" :style="{ fontSize: item.fontSize + 'px', color: item.color }">
                {{ item.name }}
                <NTooltip v-if="item.tip" trigger="hover">
                  <template #trigger>
                    <NIcon :component="InformationCircleOutline" :size="14" class="trends-tip" aria-hidden="true" />
                  </template>
                  {{ item.tip }}
                </NTooltip>
              </div>
              <div class="trends-number" :style="{ fontSize: item.valueFontSize + 'px', color: item.valueColor }">
                {{ item.dataNum }}
              </div>
            </template>
            <template v-else>
              <div class="trends-number" :style="{ fontSize: item.valueFontSize + 'px', color: item.valueColor }">
                {{ item.dataNum }}
              </div>
              <div class="trends-label" :style="{ fontSize: item.fontSize + 'px', color: item.color }">
                {{ item.name }}
                <NTooltip v-if="item.tip" trigger="hover">
                  <template #trigger>
                    <NIcon :component="InformationCircleOutline" :size="14" class="trends-tip" aria-hidden="true" />
                  </template>
                  {{ item.tip }}
                </NTooltip>
              </div>
            </template>
          </template>
        </div>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.trends-panel {
  display: flex;
  gap: 12px;
}

.trends-item {
  flex: 1;
  display: flex;
  align-items: center;
  padding: 20px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.trends-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.trends-icon {
  margin-right: 16px;
  flex-shrink: 0;
}

.trends-content {
  display: flex;
  align-items: center;
  flex: 1;
}

.trends-content.bs-style-3,
.trends-content.bs-style-4 {
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.trends-label {
  display: flex;
  align-items: center;
  gap: 4px;
}

.trends-number {
  font-weight: 600;
}

.trends-tip {
  color: var(--text-3);
  cursor: help;
}
</style>

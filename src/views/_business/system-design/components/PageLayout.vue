<script setup lang="ts">
/**
 * 页面布局设计组件
 */
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NGrid, NGridItem, NSelect, NSpace, NSwitch } from 'naive-ui';

/** 组件配置 */
interface ComponentConfig {
  id: string;
  name: string;
  type: string;
  icon?: string;
  props?: Record<string, unknown>;
  style?: Record<string, string>;
}

/** 布局区域 */
interface LayoutRegion {
  key: string;
  label: string;
  width: string;
  height: string;
}

interface Props {
  layout: string;
  components: ComponentConfig[];
}

const props = defineProps<Props>();

const layoutOptions = [
  { label: '单栏布局', value: 'single' },
  { label: '双栏布局', value: 'double' },
  { label: '三栏布局', value: 'triple' },
  { label: '自定义布局', value: 'custom' }
];

// 布局区域配置
const layoutRegions = computed<LayoutRegion[]>(() => {
  switch (props.layout) {
    case 'single':
      return [
        { key: 'header', label: '头部', width: '100%', height: '60px' },
        { key: 'main', label: '主体', width: '100%', height: '400px' },
        { key: 'footer', label: '底部', width: '100%', height: '40px' }
      ];
    case 'double':
      return [
        { key: 'header', label: '头部', width: '100%', height: '60px' },
        { key: 'sidebar', label: '侧边', width: '200px', height: '400px' },
        { key: 'main', label: '主体', width: 'calc(100% - 200px)', height: '400px' },
        { key: 'footer', label: '底部', width: '100%', height: '40px' }
      ];
    case 'triple':
      return [
        { key: 'header', label: '头部', width: '100%', height: '60px' },
        { key: 'left', label: '左侧', width: '150px', height: '400px' },
        { key: 'main', label: '主体', width: 'calc(100% - 300px)', height: '400px' },
        { key: 'right', label: '右侧', width: '150px', height: '400px' },
        { key: 'footer', label: '底部', width: '100%', height: '40px' }
      ];
    case 'custom':
    default:
      return [
        { key: 'header', label: '头部', width: '100%', height: '60px' },
        { key: 'main', label: '主体', width: '100%', height: '400px' },
        { key: 'footer', label: '底部', width: '100%', height: '40px' }
      ];
  }
});

// 选中区域
const selectedRegion = ref<string | null>(null);

// 处理区域点击
function handleRegionClick(region: LayoutRegion) {
  selectedRegion.value = region.key;
}

// 添加组件到区域
function addComponentToRegion(region: LayoutRegion) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
  // 可以打开组件选择器
}

// 清除区域选择
function clearSelection() {
  selectedRegion.value = null;
}
</script>

<template>
  <div class="page-layout">
    <!-- 布局类型选择 -->
    <NCard title="布局类型" :bordered="false" size="small" class="mb-16px">
      <NSelect
        :value="layout"
        :options="layoutOptions"
        placeholder="请选择布局类型"
        @update:value="$emit('update:layout', $event)"
      />
    </NCard>

    <!-- 布局预览 -->
    <NCard title="布局预览" :bordered="false" size="small" class="mb-16px">
      <div class="layout-preview">
        <div
          v-for="region in layoutRegions"
          :key="region.key"
          class="layout-region"
          :class="[{ 'is-selected': selectedRegion === region.key }]"
          :style="{
            width: region.width,
            height: region.height
          }"
          role="button"
          tabindex="0"
          @click="handleRegionClick(region)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <span class="region-label">{{ region.label }}</span>
          <NButton
            v-if="selectedRegion === region.key"
            size="tiny"
            type="primary"
            @click.stop="addComponentToRegion(region)"
          >
            添加组件
          </NButton>
        </div>
      </div>
    </NCard>

    <!-- 区域属性 -->
    <NCard title="区域属性" :bordered="false" size="small">
      <div v-if="selectedRegion" class="region-props">
        <p>
          已选择区域:
          <strong>{{ selectedRegion }}</strong>
        </p>
        <NSpace>
          <NButton size="small" type="primary">设置背景</NButton>
          <NButton size="small">设置边距</NButton>
          <NButton size="small">设置边框</NButton>
        </NSpace>
      </div>
      <div v-else class="no-selection">
        <p>请选择一个布局区域进行配置</p>
      </div>
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.page-layout {
  .mb-16px {
    margin-bottom: 16px;
  }

  .layout-preview {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 16px;
    background: var(--hover-bg-color);
    border-radius: 8px;
    min-height: 520px;

    .layout-region {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      background: rgb(var(--container-bg-color));
      border: 2px dashed var(--line-color);
      border-radius: 4px;
      cursor: pointer;
      transition:
        transform 0.3s,
        opacity 0.3s,
        background-color 0.3s,
        border-color 0.3s,
        color 0.3s,
        box-shadow 0.3s;

      &:hover {
        border-color: var(--primary-color);
        background: rgba(24, 144, 255, 0.05);
      }

      &.is-selected {
        border-color: var(--primary-color);
        border-style: solid;
        background: rgba(24, 144, 255, 0.1);
      }

      .region-label {
        font-size: 14px;
        color: var(--text-2);
      }
    }
  }

  .region-props,
  .no-selection {
    padding: 16px;
    text-align: center;

    p {
      margin-bottom: 12px;
      color: var(--text-2);
    }
  }
}
</style>

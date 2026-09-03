<script setup lang="ts">
/**
 * 组件拖拽配置组件
 */
import { ref } from 'vue';
import {
  NButton,
  NCard,
  NEmpty,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NSpace,
  NScrollbar,
  NTag
} from 'naive-ui';

interface ComponentItem {
  id: string;
  name: string;
  icon: string;
  type: string;
}

/** 组件分类 */
interface ComponentCategory {
  label: string;
  key: string;
  children: string[];
}

interface Props {
  componentList: ComponentItem[];
  selectedComponents: ComponentItem[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'add', component: ComponentItem): void;
  (e: 'remove', index: number): void;
  (e: 'move', index: number, direction: 'up' | 'down'): void;
}>();

// 搜索关键词
const searchKeyword = ref('');

// 过滤后的组件列表
const filteredComponents = ref<ComponentItem[]>([...props.componentList]);

// 拖拽状态
const draggingId = ref<string | null>(null);
const dropTargetIndex = ref<number | null>(null);

// 拖拽开始
function handleDragStart(e: DragEvent, component: ComponentItem) {
  draggingId.value = component.id;
  if (e.dataTransfer) {
    e.dataTransfer.setData('componentId', component.id);
    e.dataTransfer.effectAllowed = 'copy';
  }
}

// 拖拽结束
function handleDragEnd() {
  draggingId.value = null;
  dropTargetIndex.value = null;
}

// 添加组件
function handleAddComponent(component: ComponentItem) {
  emit('add', component);
}

// 搜索组件
function handleSearch() {
  if (!searchKeyword.value) {
    filteredComponents.value = [...props.componentList];
  } else {
    filteredComponents.value = props.componentList.filter(c =>
      c.name.toLowerCase().includes(searchKeyword.value.toLowerCase())
    );
  }
}

// 组件分类
const componentCategories: ComponentCategory[] = [
  {
    label: '基础组件',
    key: 'basic',
    children: ['input', 'button', 'image']
  },
  {
    label: '数据展示',
    key: 'data',
    children: ['table', 'card', 'list', 'chart']
  },
  {
    label: '表单组件',
    key: 'form',
    children: ['form', 'input']
  }
];

// 按分类获取组件
function getComponentsByCategory(category: ComponentCategory): ComponentItem[] {
  return filteredComponents.value.filter(c => category.children.includes(c.type));
}
</script>

<template>
  <div class="component-drag">
    <!-- 组件搜索 -->
    <NCard title="组件库" :bordered="false" size="small" class="mb-16px">
      <NInput
        v-model:value="searchKeyword"
        placeholder="搜索组件..."
        clearable
        @update:value="handleSearch"
      >
        <template #prefix>
          <i class="material-symbols:search" />
        </template>
      </NInput>
    </NCard>

    <!-- 组件分类 -->
    <NCard :bordered="false" size="small" class="mb-16px">
      <NScrollbar style="max-height: 400px">
        <div
          v-for="category in componentCategories"
          :key="category.key"
          class="component-category"
        >
          <h4 class="category-title">{{ category.label }}</h4>
          <div class="component-grid">
            <div
              v-for="component in getComponentsByCategory(category)"
              :key="component.id"
              :class="['component-card', { 'is-dragging': draggingId === component.id }]"
              draggable="true"
              @dragstart="handleDragStart($event, component)"
              @dragend="handleDragEnd"
              @dblclick="handleAddComponent(component)"
            >
              <div class="component-icon">
                <i :class="component.icon" />
              </div>
              <div class="component-name">{{ component.name }}</div>
              <NTag size="tiny" type="info">{{ component.type }}</NTag>
            </div>
          </div>
        </div>
        <NEmpty v-if="filteredComponents.length === 0" description="未找到匹配的组件" />
      </NScrollbar>
    </NCard>

    <!-- 使用提示 -->
    <NCard :bordered="false" size="small">
      <div class="tips">
        <h4>使用提示</h4>
        <ul>
          <li>双击组件添加到设计区域</li>
          <li>拖拽组件到目标位置</li>
          <li>选中已添加的组件可调整顺序或删除</li>
        </ul>
      </div>
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.component-drag {
  .mb-16px {
    margin-bottom: 16px;
  }

  .component-category {
    margin-bottom: 16px;

    .category-title {
      margin-bottom: 12px;
      font-size: 14px;
      font-weight: 600;
      color: #333;
    }
  }

  .component-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 12px;

    @media (max-width: 768px) {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  .component-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 16px 8px;
    background: var(--n-color);
    border: 1px solid var(--n-border-color);
    border-radius: 8px;
    cursor: grab;
    transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;

    &:hover {
      border-color: var(--primary-color);
      box-shadow: 0 2px 12px rgba(24, 144, 255, 0.2);
      transform: translateY(-2px);
    }

    &.is-dragging {
      opacity: 0.5;
      cursor: grabbing;
    }

    .component-icon {
      i {
        font-size: 32px;
        color: var(--primary-color);
      }
    }

    .component-name {
      font-size: 12px;
      color: #333;
      text-align: center;
    }
  }

  .tips {
    h4 {
      margin-bottom: 12px;
      font-size: 14px;
      font-weight: 600;
    }

    ul {
      padding-left: 20px;
      color: #666;
      font-size: 13px;

      li {
        margin-bottom: 8px;
      }
    }
  }
}
</style>

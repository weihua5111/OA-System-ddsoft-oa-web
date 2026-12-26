<script setup lang="ts">
/**
 * 设计配置组件
 * 包含右键菜单配置、页面布局设计、组件拖拽配置、样式配置等功能
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NColorPicker,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NInputNumber,
  NPopconfirm,
  NScrollbar,
  NSelect,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  NTree
} from 'naive-ui';
import { useBoolean } from '@sa/hooks';
import PageLayout from './PageLayout.vue';
import ComponentDrag from './ComponentDrag.vue';
import StyleConfig from './StyleConfig.vue';
import ContextMenuEditor from './ContextMenuEditor.vue';

/** 组件配置 */
interface ComponentConfig {
  id: string;
  name: string;
  type: string;
  icon?: string;
  props?: Record<string, unknown>;
  style?: Record<string, string>;
}

/** 组件拖拽面板抛出/接收的组件项（与 ComponentDrag.vue 本地契约对齐） */
interface ComponentItem {
  id: string;
  name: string;
  icon: string;
  type: string;
}

/** 配置数据 */
interface ConfigData {
  name: string;
  code: string;
  description: string;
  type: number;
  config: {
    layout: string;
    components: ComponentConfig[];
    styles: Record<string, string>;
    menuItems: MenuItemConfig[];
  };
}

/** 菜单项配置 */
interface MenuItemConfig {
  id?: number;
  name: string;
  code: string;
  icon?: string;
  action?: string;
  url?: string;
  orderNum?: number;
  children?: MenuItemConfig[];
  [key: string]: unknown;
}

/** 系统设计数据 */
interface FlowDesignItem {
  id?: number;
  name: string;
  code: string;
  type: number;
  description?: string;
  status?: number;
  createTime?: string;
  config?: ConfigData['config'];
}

interface Props {
  data: FlowDesignItem;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

// 配置数据
const configData = ref<ConfigData>({
  name: '',
  code: '',
  description: '',
  type: 1,
  config: {
    layout: 'single',
    components: [],
    styles: {},
    menuItems: []
  }
});

// 活动配置类型
const activeConfigType = ref<string>('contextMenu');

// 拖拽的组件列表
const componentList = ref([
  { id: '1', name: '文本框', icon: 'material-symbols:text-fields', type: 'input' },
  { id: '2', name: '按钮', icon: 'material-symbols:smart-button', type: 'button' },
  { id: '3', name: '表格', icon: 'material-symbols:table', type: 'table' },
  { id: '4', name: '卡片', icon: 'material-symbols:credit-card', type: 'card' },
  { id: '5', name: '图表', icon: 'material-symbols:bar-chart', type: 'chart' },
  { id: '6', name: '图片', icon: 'material-symbols:image', type: 'image' },
  { id: '7', name: '表单', icon: 'material-symbols:edit-square', type: 'form' },
  { id: '8', name: '列表', icon: 'material-symbols:list', type: 'list' }
]);

// 布局选项
const layoutOptions = [
  { label: '单栏布局', value: 'single' },
  { label: '双栏布局', value: 'double' },
  { label: '三栏布局', value: 'triple' },
  { label: '自定义布局', value: 'custom' }
];

// 组件树数据
const componentTreeData = computed(() => {
  return [
    {
      key: 'layout',
      label: '页面布局',
      children: [
        { key: 'header', label: '头部区域' },
        { key: 'sidebar', label: '侧边栏' },
        { key: 'main', label: '主内容区' },
        { key: 'footer', label: '底部区域' }
      ]
    },
    {
      key: 'components',
      label: '已配置组件',
      children:
        configData.value.config?.components?.map((c: ComponentConfig, i: number) => ({
          key: `component_${i}`,
          label: c.name || `组件${i + 1}`
        })) || []
    }
  ];
});

// 样式配置
const styleConfig = ref({
  backgroundColor: '#ffffff',
  padding: '16px',
  margin: '0',
  borderRadius: '8px',
  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
  fontSize: '14px',
  fontFamily: 'inherit',
  color: '#333333',
  width: '100%',
  height: 'auto'
});

// 初始化数据
onMounted(() => {
  if (props.data) {
    configData.value = {
      name: props.data.name,
      code: props.data.code,
      description: props.data.description ?? '',
      type: props.data.type,
      config: props.data.config || {
        layout: 'single',
        components: [],
        styles: {},
        menuItems: []
      }
    };
  }
});

// 监听数据变化
watch(
  () => props.data,
  newVal => {
    if (newVal) {
      configData.value = {
        name: newVal.name,
        code: newVal.code,
        description: newVal.description ?? '',
        type: newVal.type,
        config: newVal.config || {
          layout: 'single',
          components: [],
          styles: {},
          menuItems: []
        }
      };
    }
  },
  { deep: true }
);

// 添加组件
function addComponent(component: ComponentItem) {
  const newComponent: ComponentConfig = {
    id: `${Date.now()}`,
    name: component.name,
    type: component.type,
    props: {},
    style: {}
  };
  configData.value.config.components = [...(configData.value.config.components || []), newComponent];
}

// 移除组件
function removeComponent(index: number) {
  configData.value.config.components.splice(index, 1);
}

// 移动组件
function moveComponent(index: number, direction: 'up' | 'down') {
  const components = configData.value.config.components;
  if (direction === 'up' && index > 0) {
    [components[index], components[index - 1]] = [components[index - 1], components[index]];
  } else if (direction === 'down' && index < components.length - 1) {
    [components[index], components[index + 1]] = [components[index + 1], components[index]];
  }
}

// 更新样式
function updateStyle(key: string, value: string) {
  (styleConfig.value as Record<string, string>)[key] = value;
  configData.value.config.styles = { ...styleConfig.value };
}

// 保存配置
async function saveConfig() {
  // 保存逻辑
  emit('refresh');
}

// 重置配置
function resetConfig() {
  configData.value = {
    name: '',
    code: '',
    description: '',
    type: activeConfigType.value === 'contextMenu' ? 1 : activeConfigType.value === 'pageDesign' ? 2 : 3,
    config: {
      layout: 'single',
      components: [],
      styles: {},
      menuItems: []
    }
  };
  styleConfig.value = {
    backgroundColor: '#ffffff',
    padding: '16px',
    margin: '0',
    borderRadius: '8px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
    fontSize: '14px',
    fontFamily: 'inherit',
    color: '#333333',
    width: '100%',
    height: 'auto'
  };
}
</script>

<template>
  <div class="design-config">
    <!-- 配置类型切换 -->
    <NCard :bordered="false" size="small" class="mb-16px">
      <NTabs v-model:value="activeConfigType" type="line">
        <NTabPane name="contextMenu" tab="右键菜单配置">
          <ContextMenuEditor v-model="configData.config.menuItems" />
        </NTabPane>
        <NTabPane name="pageDesign" tab="页面布局设计">
          <PageLayout v-model:layout="configData.config.layout" :components="configData.config.components" />
        </NTabPane>
        <NTabPane name="componentDrag" tab="组件拖拽">
          <ComponentDrag
            :component-list="componentList"
            :selected-components="configData.config.components as unknown as ComponentItem[]"
            @add="addComponent"
            @remove="removeComponent"
            @move="moveComponent"
          />
        </NTabPane>
        <NTabPane name="styleConfig" tab="样式配置">
          <StyleConfig :style-config="styleConfig" @update="updateStyle" />
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- 基础配置 -->
    <NCard title="基础配置" :bordered="false" size="small" class="mb-16px">
      <NGrid :cols="2" :x-gap="16" :y-gap="16">
        <NGridItem>
          <NFormItem label="名称" path="name">
            <NInput v-model:value="configData.name" placeholder="请输入名称" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="编码" path="code">
            <NInput v-model:value="configData.code" placeholder="请输入编码" />
          </NFormItem>
        </NGridItem>
        <NGridItem span="2">
          <NFormItem label="描述" path="description">
            <NInput v-model:value="configData.description" type="textarea" placeholder="请输入描述" :rows="3" />
          </NFormItem>
        </NGridItem>
        <NGridItem v-if="activeConfigType === 'pageDesign'">
          <NFormItem label="布局类型" path="layout">
            <NSelect v-model:value="configData.config.layout" :options="layoutOptions" placeholder="请选择布局" />
          </NFormItem>
        </NGridItem>
      </NGrid>
    </NCard>

    <!-- 组件列表 -->
    <NCard title="已配置组件" :bordered="false" size="small" class="mb-16px">
      <NScrollbar style="max-height: 300px">
        <div v-if="configData.config.components?.length === 0" class="flex-center py-40px">
          <NEmpty description="暂无配置组件" />
        </div>
        <div v-else class="component-list">
          <div v-for="(component, index) in configData.config.components" :key="component.id" class="component-item">
            <div class="component-info">
              <i :class="component.icon || 'material-symbols:widget'" />
              <span>{{ component.name }}</span>
              <NTag size="small" type="info">{{ component.type }}</NTag>
            </div>
            <NSpace>
              <NButton size="tiny" :disabled="index === 0" @click="moveComponent(index, 'up')">
                <icon-material-symbols:arrow-upward class="text-icon" />
              </NButton>
              <NButton
                size="tiny"
                :disabled="index === configData.config.components.length - 1"
                @click="moveComponent(index, 'down')"
              >
                <icon-material-symbols:arrow-downward class="text-icon" />
              </NButton>
              <NPopconfirm @positive-click="removeComponent(index)">
                <template #trigger>
                  <NButton size="tiny" type="error">
                    <icon-material-symbols:delete-outline class="text-icon" />
                  </NButton>
                </template>
                <template #default><span>确定删除该组件吗？</span></template>
              </NPopconfirm>
            </NSpace>
          </div>
        </div>
      </NScrollbar>
    </NCard>

    <!-- 操作按钮 -->
    <NSpace justify="end">
      <NButton @click="resetConfig">重置</NButton>
      <NButton type="primary" @click="saveConfig">保存配置</NButton>
    </NSpace>
  </div>
</template>

<style scoped lang="scss">
.design-config {
  padding: 0 16px;

  .mb-16px {
    margin-bottom: 16px;
  }

  .component-list {
    display: flex;
    flex-direction: column;
    gap: 8px;

    .component-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px;
      background: var(--n-color);
      border-radius: 6px;
      border: 1px solid var(--n-border-color);

      .component-info {
        display: flex;
        align-items: center;
        gap: 12px;

        i {
          font-size: 20px;
          color: var(--primary-color);
        }
      }
    }
  }
}
</style>

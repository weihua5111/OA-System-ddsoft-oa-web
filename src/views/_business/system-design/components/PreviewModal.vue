<script setup lang="ts">
/**
 * 预览弹窗组件
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NModal,
  NSpace,
  NSpin
} from 'naive-ui';

/** 预览数据接口 */
interface PreviewData {
  id?: number;
  name: string;
  code: string;
  type: number;
  description?: string;
  config?: {
    layout?: string;
    components?: ComponentConfig[];
    styles?: Record<string, string>;
    menuItems?: MenuItemConfig[];
  };
}

/** 组件配置 */
interface ComponentConfig {
  id: string;
  name: string;
  type: string;
  icon?: string;
}

/** 菜单项配置 */
interface MenuItemConfig {
  id?: number;
  name: string;
  code: string;
  icon?: string;
  action?: string;
}

interface Props {
  visible: boolean;
  data: PreviewData;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
}>();

// 加载状态
const loading = ref(false);

// 预览类型
const previewType = computed(() => {
  if (!props.data) return 'unknown';
  switch (props.data.type) {
    case 1:
      return 'contextMenu';
    case 2:
      return 'pageDesign';
    case 3:
      return 'componentConfig';
    default:
      return 'unknown';
  }
});

// 预览内容
const previewContent = computed(() => {
  if (!props.data) return null;

  return {
    name: props.data.name,
    code: props.data.code,
    description: props.data.description,
    type: previewType.value,
    config: props.data.config || {}
  };
});

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
}

// 刷新预览
async function refreshPreview() {
  loading.value = true;
  try {
    // 模拟加载
    await new Promise(resolve => setTimeout(resolve, 500));
  } finally {
    loading.value = false;
  }
}

// 打印预览
function printPreview() {
  window.print();
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="预览"
    class="preview-modal"
    :style="{ width: '800px', maxWidth: '90vw' }"
    :bordered="false"
    size="huge"
    :segmented="{ content: true, footer: 'soft' }"
    @update:show="emit('update:visible', $event)"
  >
    <NSpin :show="loading">
      <div v-if="previewContent" class="preview-container">
        <!-- 预览信息 -->
        <NCard title="基本信息" :bordered="false" size="small" class="mb-16px">
          <div class="info-grid">
            <div class="info-item">
              <span class="label">名称：</span>
              <span class="value">{{ previewContent.name }}</span>
            </div>
            <div class="info-item">
              <span class="label">编码：</span>
              <span class="value">{{ previewContent.code }}</span>
            </div>
            <div class="info-item">
              <span class="label">类型：</span>
              <span class="value">
                <NTag v-if="previewType === 'contextMenu'" type="info">右键菜单</NTag>
                <NTag v-else-if="previewType === 'pageDesign'" type="success">页面设计</NTag>
                <NTag v-else type="warning">组件配置</NTag>
              </span>
            </div>
            <div class="info-item">
              <span class="label">描述：</span>
              <span class="value">{{ previewContent.description || '暂无描述' }}</span>
            </div>
          </div>
        </NCard>

        <!-- 右键菜单预览 -->
        <NCard
          v-if="previewType === 'contextMenu' && previewContent.config.menuItems"
          title="菜单项预览"
          :bordered="false"
          size="small"
          class="mb-16px"
        >
          <div class="menu-preview">
            <div
              v-for="item in previewContent.config.menuItems"
              :key="item.id"
              class="preview-menu-item"
            >
              <i :class="item.icon || 'material-symbols:menu'" />
              <span>{{ item.name }}</span>
            </div>
            <div v-if="!previewContent.config.menuItems?.length" class="no-data">
              暂无菜单项
            </div>
          </div>
        </NCard>

        <!-- 页面设计预览 -->
        <NCard
          v-if="previewType === 'pageDesign'"
          title="页面布局预览"
          :bordered="false"
          size="small"
          class="mb-16px"
        >
          <div class="layout-preview">
            <div class="layout-type">
              布局类型：{{ previewContent.config.layout || '单栏布局' }}
            </div>
            <div class="layout-structure">
              <div class="structure-header">头部区域</div>
              <div class="structure-main">
                <template v-if="previewContent.config.layout === 'double'">
                  <div class="structure-sidebar">侧边栏</div>
                  <div class="structure-content">主内容区</div>
                </template>
                <template v-else-if="previewContent.config.layout === 'triple'">
                  <div class="structure-left">左侧区</div>
                  <div class="structure-content">主内容区</div>
                  <div class="structure-right">右侧区</div>
                </template>
                <template v-else>
                  <div class="structure-content">主内容区</div>
                </template>
              </div>
              <div class="structure-footer">底部区域</div>
            </div>
          </div>
        </NCard>

        <!-- 组件预览 -->
        <NCard
          v-if="previewType === 'componentConfig' && previewContent.config.components"
          title="组件预览"
          :bordered="false"
          size="small"
        >
          <div class="component-preview">
            <div
              v-for="component in previewContent.config.components"
              :key="component.id"
              class="preview-component"
            >
              <i :class="component.icon || 'material-symbols:widget'" />
              <span>{{ component.name }}</span>
            </div>
            <div v-if="!previewContent.config.components?.length" class="no-data">
              暂无组件
            </div>
          </div>
        </NCard>

        <!-- 样式预览 -->
        <NCard
          v-if="previewContent.config.styles"
          title="样式预览"
          :bordered="false"
          size="small"
        >
          <div class="style-preview" :style="previewContent.config.styles">
            <p>这是样式预览区域</p>
            <p>背景色: {{ previewContent.config.styles.backgroundColor }}</p>
            <p>字体大小: {{ previewContent.config.styles.fontSize }}</p>
          </div>
        </NCard>
      </div>

      <div v-else class="no-data-container">
        <p>暂无预览数据</p>
      </div>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">关闭</NButton>
        <NButton @click="refreshPreview">刷新</NButton>
        <NButton type="primary" @click="printPreview">
          <template #icon>
            <icon-material-symbols:print class="text-icon" />
          </template>
          打印
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.preview-modal {
  .mb-16px {
    margin-bottom: 16px;
  }

  .preview-container {
    padding: 8px 0;
  }

  .info-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;

    .info-item {
      display: flex;
      align-items: center;

      .label {
        color: #666;
        white-space: nowrap;
      }

      .value {
        color: #333;
        font-weight: 500;
      }
    }
  }

  .menu-preview {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
    background: var(--hover-bg-color);
    border-radius: 8px;
    min-height: 100px;

    .preview-menu-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
      background: rgb(var(--container-bg-color));
      border: 1px solid #e8e8e8;
      border-radius: 4px;
      cursor: pointer;
      transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;

      &:hover {
        border-color: var(--primary-color);
        background: rgba(24, 144, 255, 0.05);
      }

      i {
        font-size: 20px;
        color: var(--primary-color);
      }
    }
  }

  .layout-preview {
    .layout-type {
      margin-bottom: 16px;
      padding: 8px 12px;
      background: #e6f7ff;
      border-radius: 4px;
      color: #1890ff;
    }

    .layout-structure {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding: 16px;
      background: var(--hover-bg-color);
      border-radius: 8px;

      .structure-header,
      .structure-footer {
        width: 100%;
        padding: 12px;
        background: var(--hover-bg-color);
        border-radius: 4px;
        text-align: center;
        font-size: 12px;
        color: #666;
      }

      .structure-main {
        width: 100%;
        display: flex;
        gap: 8px;

        .structure-sidebar,
        .structure-left,
        .structure-right {
          width: 80px;
          padding: 20px 8px;
          background: #d9d9d9;
          border-radius: 4px;
          text-align: center;
          font-size: 12px;
          color: #666;
        }

        .structure-content {
          flex: 1;
          padding: 20px 8px;
          background: rgb(var(--container-bg-color));
          border: 2px dashed #d9d9d9;
          border-radius: 4px;
          text-align: center;
          font-size: 12px;
          color: #999;
        }
      }
    }
  }

  .component-preview {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    padding: 12px;
    background: var(--hover-bg-color);
    border-radius: 8px;
    min-height: 100px;

    .preview-component {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px 16px;
      background: rgb(var(--container-bg-color));
      border: 1px solid #e8e8e8;
      border-radius: 4px;

      i {
        font-size: 24px;
        color: var(--primary-color);
      }
    }
  }

  .style-preview {
    padding: 20px;
    background: rgb(var(--container-bg-color));
    border: 1px solid var(--n-border-color);
    border-radius: 8px;

    p {
      margin: 0 0 8px;
      font-size: 14px;
    }
  }

  .no-data,
  .no-data-container {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 40px;
    color: #999;
    font-size: 14px;

    p {
      margin: 0;
    }
  }
}
</style>

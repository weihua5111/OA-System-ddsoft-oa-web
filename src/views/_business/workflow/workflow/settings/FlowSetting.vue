<script setup lang="ts">
/**
 * FlowSetting - 业务属性配置组件
 *
 * 功能：
 * 1. 全屏 Modal，包含左侧菜单 + 右侧内容区域
 * 2. 左侧菜单：聊天配置、其他配置
 * 3. 聊天配置：在线客服接待人选择
 * 4. 其他配置：启动流程应用按钮、不在公共待办显示、常规按钮、自定义按钮
 *
 * 使用方式：
 * ```vue
 * <FlowSetting
 *   v-model:visible="showSetting"
 *   :flow-id="flowId"
 *   :proc-id="procId"
 *   :flow-data="flowData"
 *   @success="handleSuccess"
 * />
 * ```
 */
import { defineOptions } from 'vue';
import { ref, watch, computed, h } from 'vue';
import {
  NLayout,
  NLayoutSider,
  NLayoutContent,
  NMenu,
  NModal,
  NSpin,
} from 'naive-ui';
import { useMessage } from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import ChatConfig from './ChatConfig.vue';
import ButtonConfig from './ButtonConfig.vue';
import type { FlowDefinition } from '@/service/api/workflow/types';

defineOptions({ name: 'FlowSetting' });

interface Props {
  /** 控制弹窗显示 */
  visible: boolean;
  /** 流程定义ID */
  flowId: string;
  /** 流程实例ID */
  procId?: string;
  /** 流程数据 */
  flowData?: FlowDefinition;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();

// ==================== 状态 ====================

/** 内部显示状态 */
const showFlag = ref(false);

/** 当前选中的菜单 key */
const activeKey = ref<string>('chat');

/** 加载状态 */
const loading = ref(false);

/** 菜单选项 */
const menuOptions = [
  {
    key: 'chat',
    label: () => '聊天配置',
    icon: () => h(Icon, { icon: 'material-symbols:chat' })
  },
  {
    key: 'button',
    label: () => '其他配置',
    icon: () => h(Icon, { icon: 'material-symbols:settings' })
  }
];

// ==================== 计算属性 ====================

/** 当前显示的组件 */
const currentComponent = computed(() => {
  return activeKey.value === 'chat' ? ChatConfig : ButtonConfig;
});

// ==================== 方法 ====================

/** 切换菜单 */
function handleMenuUpdate(key: string) {
  activeKey.value = key;
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
}

/** 保存成功回调 */
function handleSaveSuccess() {
  emit('success');
  message.success('保存成功');
}

// ==================== 监听 ====================

/** 监听 visible 变化 */
watch(
  () => props.visible,
  (val) => {
    showFlag.value = val;
    if (val) {
      // 打开时默认选中聊天配置
      activeKey.value = 'chat';
    }
  },
  { immediate: true }
);

/** 同步内部状态到外部 */
watch(showFlag, (val) => {
  emit('update:visible', val);
});

// ==================== 渲染 ====================
</script>

<template>
  <NModal
    v-model:show="showFlag"
    :mask-closable="false"
    preset="card"
    title="业务属性配置"
    class="flow-setting-modal"
    :style="{ width: '100vw', height: '100vh', maxWidth: '100vw', maxHeight: '100vh' }"
    :bordered="false"
    :closable="true"
    :footer="null"
    @after-leave="handleClose"
  >
    <NLayout has-sider class="flow-setting-layout">
      <!-- 左侧菜单 -->
      <NLayoutSider
        bordered
        :width="200"
        :native-scrollbar="false"
        class="flow-setting-sider"
      >
        <NMenu
          v-model:value="activeKey"
          :options="menuOptions"
          @update:value="handleMenuUpdate"
        />
      </NLayoutSider>

      <!-- 右侧内容 -->
      <NLayoutContent class="flow-setting-content">
        <NSpin :show="loading">
          <component
            :is="currentComponent"
            :flow-id="flowId"
            :proc-id="procId"
            :flow-data="flowData"
            @success="handleSaveSuccess"
          />
        </NSpin>
      </NLayoutContent>
    </NLayout>
  </NModal>
</template>

<style scoped>
.flow-setting-modal :deep(.n-card__content) {
  padding: 0;
  height: calc(100vh - 60px);
}

.flow-setting-layout {
  height: 100%;
}

.flow-setting-sider {
  background: var(--n-color);
}

.flow-setting-sider :deep(.n-menu) {
  padding: 8px;
}

.flow-setting-content {
  padding: 16px;
  background: var(--n-color);
  overflow-y: auto;
}
</style>

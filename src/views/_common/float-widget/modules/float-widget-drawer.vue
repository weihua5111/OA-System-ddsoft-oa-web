<script setup lang="ts">
/**
 * 悬浮组件配置 - 管理 Drawer
 *
 * - 右侧 NDrawer，宽度自适应
 * - 顶部说明 + 新建按钮
 * - 主体：CRUD 表格
 * - 表单：新建/编辑时弹出 NModal
 */
import { ref } from 'vue';
import { NButton, NDrawer, NDrawerContent, NEmpty, NSpace, NTag, useMessage } from 'naive-ui';

import FloatWidgetTable from './float-widget-table.vue';
import FloatWidgetForm from './float-widget-form.vue';
import {
  saveConfig,
  useFloatWidgetConfigList
} from './float-widget-storage';
import type { FloatWidgetConfig } from './float-widget-types';

interface Props {
  visible: boolean;
}
const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void;
}>();

const message = useMessage();

const configList = useFloatWidgetConfigList();

/** 控制表单弹窗显示 */
const formVisible = ref(false);
/** 当前正在编辑的配置 */
const editingConfig = ref<FloatWidgetConfig | null>(null);
/** 标记是新建还是编辑 */
const isCreating = ref(false);

/** 打开新建 */
function openCreate() {
  editingConfig.value = null;
  isCreating.value = true;
  formVisible.value = true;
}

/** 打开编辑 */
function openEdit(cfg: FloatWidgetConfig) {
  editingConfig.value = cfg;
  isCreating.value = false;
  formVisible.value = true;
}

/** 提交表单 */
function onFormSubmit(cfg: FloatWidgetConfig) {
  saveConfig(cfg);
  message.success(isCreating.value ? '已新建' : '已保存');
}

/** 关闭 drawer */
function handleClose() {
  emit('update:visible', false);
}
</script>

<template>
  <NDrawer
    :show="visible"
    :width="900"
    placement="right"
    :on-mask-click="() => emit('update:visible', false)"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <NDrawerContent
      title="悬浮组件管理"
      :native-scrollbar="false"
      closable
    >
      <template #header>
        <div class="drawer-header">
          <span class="drawer-title">悬浮组件管理</span>
          <NSpace size="small" align="center" style="margin-left: 12px">
            <NTag size="small" :bordered="false" type="info">
              共 {{ configList.length }} 条配置
            </NTag>
            <NTag size="small" :bordered="false" type="success">
              启用中 {{ configList.filter(c => c.enabled).length }}
            </NTag>
          </NSpace>
        </div>
      </template>

      <div class="drawer-body">
        <div class="drawer-tip">
          <strong>说明：</strong>
          在此处可创建多条悬浮组件配置，每条配置决定一组浮动按钮的样式、位置、生效页面与内容来源。
          启用的配置会实时在对应页面渲染，支持移动、隐藏、点击跳转。
        </div>

        <FloatWidgetTable @create="openCreate" @edit="openEdit" />

        <NEmpty
          v-if="configList.length === 0"
          description="暂无悬浮组件，点击右上角「+ 新建悬浮组件」添加"
          style="margin-top: 24px"
        />
      </div>

      <template #footer>
        <div class="drawer-footer">
          <NButton @click="handleClose">关闭</NButton>
        </div>
      </template>
    </NDrawerContent>

    <FloatWidgetForm
      v-model:visible="formVisible"
      :config="editingConfig"
      @submit="onFormSubmit"
    />
  </NDrawer>
</template>

<style scoped>
.drawer-header {
  display: flex;
  align-items: center;
}
.drawer-title {
  font-size: 16px;
  font-weight: 600;
  color: #1d1d1f;
}
.drawer-body {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.drawer-tip {
  background: #f6f8fa;
  border: 1px solid #e5e9f0;
  border-radius: 6px;
  padding: 10px 14px;
  font-size: 13px;
  color: #4a5568;
  line-height: 1.6;
  margin-bottom: 12px;
}
.drawer-footer {
  display: flex;
  justify-content: flex-end;
}
</style>
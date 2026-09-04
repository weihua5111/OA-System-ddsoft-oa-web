<script setup lang="ts">
import { computed } from 'vue';
import { NCard, NDivider, NEmpty, NSpace, NTag } from 'naive-ui';

import type { ContextMenu, ContextMenuActionType } from '@/service/api/system/context-menu';

defineOptions({
  name: 'ContextMenuPreviewModal'
});

interface Props {
  /** 预览数据 */
  rowData?: ContextMenu | null;
}

const props = defineProps<Props>();

const visible = defineModel<boolean>('visible', {
  default: false
});

const actionTypeMap: Record<ContextMenuActionType, string> = {
  route: '路由跳转',
  link: '外部链接',
  event: '自定义事件',
  iframe: '内部页面'
};

function getActionTypeLabel(type: ContextMenuActionType): string {
  return actionTypeMap[type] || type;
}

const isEmpty = computed(() => {
  return !props.rowData || !props.rowData.items || props.rowData.items.length === 0;
});
</script>

<template>
  <NDrawer v-model:show="visible" title="右键菜单预览" display-directive="show" :width="400" class="max-w-90%">
    <NDrawerContent :title="`${rowData?.name || ''} - 预览效果`" :native-scrollbar="false" closable>
      <template v-if="rowData">
        <NCard size="small" class="mb-16px" :bordered="true">
          <div class="text-14px">
            <div class="mb-8px">
              <span class="text-gray-500">菜单编码：</span>
              <span>{{ rowData.code }}</span>
            </div>
            <div class="mb-8px">
              <span class="text-gray-500">描述：</span>
              <span>{{ rowData.description || '-' }}</span>
            </div>
            <div>
              <span class="text-gray-500">状态：</span>
              <NTag size="small" :type="rowData.status === 0 ? 'success' : 'warning'">
                {{ rowData.status === 0 ? '正常' : '禁用' }}
              </NTag>
            </div>
          </div>
        </NCard>

        <div class="mb-12px text-16px font-500">预览效果</div>

        <div class="context-menu-preview">
          <div v-if="isEmpty" class="py-24px">
            <NEmpty description="暂无菜单项" />
          </div>
          <template v-else>
            <div
              v-for="item in rowData.items"
              :key="item.id"
              class="preview-item"
            >
              <NSpace align="center" :size="12">
                <span v-if="item.icon" class="item-icon">{{ item.icon }}</span>
                <span class="item-name">{{ item.name }}</span>
                <NTag size="tiny" :bordered="false" type="info">
                  {{ getActionTypeLabel(item.actionType) }}
                </NTag>
              </NSpace>
            </div>
          </template>
        </div>

        <NDivider />

        <div class="text-12px text-gray-500">
          <p>提示：右键页面即可看到此菜单效果</p>
        </div>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped lang="scss">
.context-menu-preview {
  background: rgb(var(--container-bg-color));
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 8px 0;
  min-height: 200px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.preview-item {
  padding: 8px 16px;
  cursor: pointer;
  transition: background-color 0.2s;

  &:hover {
    background-color: #f0f0f0;
  }

  .item-icon {
    font-size: 16px;
    width: 20px;
    text-align: center;
  }

  .item-name {
    flex: 1;
  }
}
</style>

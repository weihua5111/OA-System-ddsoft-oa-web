<script setup lang="ts">
/**
 * 悬浮组件配置 - 列表表格
 *
 * 列：
 *  - 名称
 *  - 位置
 *  - 生效页面（模式 + 数量）
 *  - 悬浮内容来源类型 + 数量
 *  - 启用状态（开关）
 *  - 操作（编辑 / 删除 / 复制）
 */
import { computed, h, ref } from 'vue';
import { NButton, NDataTable, NPopconfirm, NSpace, NSwitch, NTag, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { type FloatWidgetConfig, POSITION_OPTIONS } from './float-widget-types';
import {
  batchRemoveConfigs,
  duplicateConfig,
  removeConfig,
  toggleConfigEnabled,
  useFloatWidgetConfigList
} from './float-widget-storage';

interface Props {
  /** 行高亮回调 - 当用户在 basic-settings 预览时，可高亮当前生效的 */
  highlightId?: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'edit', config: FloatWidgetConfig): void;
  (e: 'create'): void;
}>();

const message = useMessage();
const dialog = useDialog();

const configList = useFloatWidgetConfigList();

/** 多选 */
const checkedRowKeys = ref<string[]>([]);

/** 行选择 ref */
const tableRef = ref<any>(null);

/** 表格列定义 */
const columns = computed<DataTableColumns<FloatWidgetConfig>>(() => [
  {
    type: 'selection',
    width: 48,
    align: 'center'
  },
  {
    title: '名称',
    key: 'name',
    minWidth: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '位置',
    key: 'position',
    width: 110,
    align: 'center',
    render(row) {
      const opt = POSITION_OPTIONS.find(p => p.value === row.position);
      return h(NTag, { size: 'small', type: 'info', bordered: false }, { default: () => opt?.label ?? row.position });
    }
  },
  {
    title: '生效页面',
    key: 'scope',
    width: 180,
    align: 'center',
    render(row) {
      if (row.pageScope.mode === 'all') {
        return h(NTag, { size: 'small', type: 'success', bordered: false }, { default: () => '全部页面' });
      }
      const urlCount = row.pageScope.urls.filter(u => u && u.trim()).length;
      const menuCount = row.pageScope.menuNodeIds.length;
      return h('div', { class: 'scope-cell' }, [
        h(NTag, { size: 'small', type: 'warning', bordered: false }, { default: () => '指定页面' }),
        h('span', { class: 'scope-detail' }, `${urlCount} URL · ${menuCount} 菜单节点`)
      ]);
    }
  },
  {
    title: '悬浮内容来源',
    key: 'dataSource',
    width: 200,
    align: 'center',
    render(row) {
      const ds = row.dataSource;
      if (ds.type === 'menu') {
        return h('div', { class: 'scope-cell' }, [
          h(NTag, { size: 'small', type: 'info', bordered: false }, { default: () => '来自菜单' }),
          h('span', { class: 'scope-detail' }, `${ds.menuNodeIds.length} 个节点`)
        ]);
      }
      return h('div', { class: 'scope-cell' }, [
        h(NTag, { size: 'small', type: 'primary', bordered: false }, { default: () => '自定义' }),
        h('span', { class: 'scope-detail' }, `${ds.items.length} 项`)
      ]);
    }
  },
  {
    title: '可移动 / 可隐藏',
    key: 'flags',
    width: 140,
    align: 'center',
    render(row) {
      return h('div', { class: 'flag-cell' }, [
        row.movable ? h(NTag, { size: 'small', bordered: false, type: 'success' }, { default: () => '可移动' }) : null,
        row.hideable ? h(NTag, { size: 'small', bordered: false, type: 'success' }, { default: () => '可隐藏' }) : null,
        !row.movable && !row.hideable
          ? h(NTag, { size: 'small', bordered: false, type: 'default' }, { default: () => '固定' })
          : null
      ]);
    }
  },
  {
    title: '启用',
    key: 'enabled',
    width: 90,
    align: 'center',
    render(row) {
      return h(NSwitch, {
        value: row.enabled,
        size: 'small',
        onUpdateValue: (val: boolean) => {
          toggleConfigEnabled(row.id, val);
          message.success(val ? '已启用' : '已停用');
        }
      });
    }
  },
  {
    title: '操作',
    key: 'operate',
    width: 220,
    align: 'center',
    fixed: 'right',
    render(row) {
      return h(
        NSpace,
        { size: 8 },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'tiny',
                type: 'primary',
                text: true,
                onClick: () => emit('edit', row)
              },
              { default: () => '编辑' }
            ),
            h(
              NButton,
              {
                size: 'tiny',
                type: 'info',
                text: true,
                onClick: async () => {
                  const dup = await duplicateConfig(row.id);
                  if (dup) message.success('已复制');
                }
              },
              { default: () => '复制' }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => {
                  removeConfig(row.id);
                  message.success('已删除');
                }
              },
              {
                trigger: () => h(NButton, { size: 'tiny', type: 'error', text: true }, { default: () => '删除' }),
                default: () => '确定删除该配置？'
              }
            )
          ]
        }
      );
    }
  }
]);

/** 删除多选 */
function handleBatchDelete() {
  if (checkedRowKeys.value.length === 0) {
    message.warning('请先选择要删除的项');
    return;
  }
  dialog.warning({
    title: '批量删除',
    content: `确定删除选中的 ${checkedRowKeys.value.length} 项配置？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      batchRemoveConfigs(checkedRowKeys.value);
      checkedRowKeys.value = [];
      message.success('已删除');
    }
  });
}

/** 新建按钮 */
function handleCreate() {
  emit('create');
}

/** 行高亮样式（当传入 highlightId 时高亮当前预览项） */
function rowClassName(row: FloatWidgetConfig) {
  if (props.highlightId && row.id === props.highlightId) {
    return 'fw-row-highlight';
  }
  return '';
}
</script>

<template>
  <div class="float-widget-table">
    <div class="table-toolbar">
      <NSpace>
        <NButton type="primary" @click="handleCreate">+ 新建悬浮组件</NButton>
        <NPopconfirm @positive-click="handleBatchDelete">
          <template #trigger>
            <NButton type="error" ghost :disabled="checkedRowKeys.length === 0">批量删除</NButton>
          </template>
          确定删除选中的 {{ checkedRowKeys.length }} 项？
        </NPopconfirm>
      </NSpace>
    </div>
    <NDataTable
      ref="tableRef"
      :columns="columns"
      :data="configList"
      :row-key="(row: FloatWidgetConfig) => row.id"
      :row-class-name="rowClassName"
      :checked-row-keys="checkedRowKeys"
      size="small"
      :bordered="false"
      :single-line="false"
      flex-height
      style="margin-top: 12px"
      @update:checked-row-keys="(keys) => (checkedRowKeys = keys.map(String))"
    />
  </div>
</template>

<style scoped>
.float-widget-table {
  width: 100%;
}
.table-toolbar {
  display: flex;
  align-items: center;
  justify-content: flex-start;
}
.scope-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: center;
}
.scope-detail {
  font-size: 12px;
  color: #86868b;
}
.flag-cell {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  justify-content: center;
}
:deep(.fw-row-highlight td) {
  background: rgb(var(--primary-color) / 0.06) !important;
}
</style>

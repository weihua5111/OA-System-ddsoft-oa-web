<script lang="ts" setup>
import { computed, ref } from 'vue';
import { CircleCheckFilled, Delete, List, Plus, Search, SwitchButton, Ticket } from '@element-plus/icons-vue';
import type { ParamItem } from '@/views/design/types/events';
import { createEmptyParamItem } from '@/views/design/types/events';

// 2026-10-03 chenweihua：变量展示优化 - 添加搜索、类型推断与精致化展示
const props = withDefaults(
  defineProps<{
    modelValue: ParamItem[];
    showRequired?: boolean;
    showSearch?: boolean;
  }>(),
  {
    showRequired: true,
    showSearch: true
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: ParamItem[]): void;
}>();

// 2026-10-03 chenweihua：搜索查询
const searchQuery = ref('');

// 2026-10-03 chenweihua：根据搜索过滤参数列表
const filteredList = computed(() => {
  if (!searchQuery.value.trim()) return props.modelValue;
  const q = searchQuery.value.toLowerCase();
  return props.modelValue.filter(
    item => (item.key?.toLowerCase() || '').includes(q) || (item.value?.toLowerCase() || '').includes(q)
  );
});

// 2026-10-03 chenweihua：根据参数值推断类型
const inferValueType = (item: ParamItem): string => {
  const val = String(item.value || '');
  const key = String(item.key || '').toLowerCase();
  // 根据key名推断
  if (key.includes('color') || key.includes('colour') || /^#[0-9a-f]{3,8}$/i.test(val)) return 'color';
  if (
    key.includes('num') ||
    key.includes('count') ||
    key.includes('size') ||
    key.includes('width') ||
    key.includes('height')
  )
    return 'number';
  if (key.includes('bool') || key.includes('enable') || key.includes('show') || key.includes('visible'))
    return 'boolean';
  // 根据值推断
  if (val === 'true' || val === 'false') return 'boolean';
  if (/^-?\d+(\.\d+)?$/.test(val)) return 'number';
  if (/^#[0-9a-f]{3,8}$/i.test(val)) return 'color';
  return 'string';
};

// 2026-10-03 chenweihua：获取类型对应的图标组件
const getTypeIcon = (type: string) => {
  const iconMap: Record<string, any> = {
    color: Ticket,
    number: List,
    boolean: SwitchButton,
    string: CircleCheckFilled
  };
  return iconMap[type] || CircleCheckFilled;
};

const handleAdd = () => {
  const newList = [...props.modelValue, createEmptyParamItem()];
  emit('update:modelValue', newList);
};

const handleDelete = (index: number) => {
  const newList = [...props.modelValue];
  newList.splice(index, 1);
  emit('update:modelValue', newList);
};

// 2026-10-03 chenweihua：通过ID删除，适应过滤后的列表
const handleDeleteById = (id: string) => {
  const newList = props.modelValue.filter(item => item.id !== id);
  emit('update:modelValue', newList);
};
</script>

<template>
  <div class="param-table">
    <!-- 2026-10-03 chenweihua：变量展示优化 - 添加搜索栏与精致化表格头部 -->
    <div class="param-table-header">
      <div v-if="showSearch" class="param-search">
        <ElIcon class="search-icon"><Search /></ElIcon>
        <ElInput v-model="searchQuery" placeholder="搜索" size="small" clearable class="search-input" />
      </div>
      <div v-if="filteredList.length > 0" class="param-count">
        {{ filteredList.length }}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width: 28px"></th>
          <th>参数名</th>
          <th>参数值</th>
          <th v-if="showRequired" style="width: 44px">必填</th>
          <th style="width: 28px"></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(item, index) in filteredList" :key="item.id" class="param-row" :class="{ disabled: !item.enabled }">
          <td>
            <ElCheckbox v-model="item.enabled" />
          </td>
          <td>
            <div class="param-key-cell">
              <!-- 2026-10-03 chenweihua：变量展示优化 - 根据key自动推断类型并显示图标 -->
              <ElIcon class="type-icon" :class="inferValueType(item)">
                <component :is="getTypeIcon(inferValueType(item))" />
              </ElIcon>
              <ElInput v-model="item.key" placeholder="key" size="small" class="key-input" />
            </div>
          </td>
          <td>
            <ElInput v-model="item.value" placeholder="value" size="small" class="value-input" />
          </td>
          <td v-if="showRequired">
            <ElCheckbox v-model="item.required" />
          </td>
          <td>
            <ElIcon class="delete-btn" @click="handleDeleteById(item.id)">
              <Delete />
            </ElIcon>
          </td>
        </tr>
      </tbody>
    </table>
    <div
      class="add-row"
      role="button"
      tabindex="0"
      @click="handleAdd"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <ElIcon><Plus /></ElIcon>
      <span>添加参数</span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：变量展示优化 - 精致化表格与搜索样式
.param-table {
  // 2026-10-03 chenweihua：搜索头部区域
  .param-table-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
    padding: 0 2px;
  }

  .param-search {
    display: flex;
    align-items: center;
    flex: 1;
    gap: 6px;

    .search-icon {
      color: #c0c4cc;
      font-size: 14px;
    }

    .search-input {
      flex: 1;

      :deep(.el-input__inner) {
        border-radius: 4px;
        font-size: 12px;
      }
    }
  }

  .param-count {
    font-size: 12px;
    color: #909399;
    background: #f5f7fa;
    padding: 2px 8px;
    border-radius: 10px;
    min-width: 24px;
    text-align: center;
  }

  table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    font-size: 12px;

    th {
      padding: 8px 4px;
      text-align: left;
      color: #606266;
      font-weight: 500;
      font-size: 12px;
      border-bottom: 1px solid #e4e7ed;
      background: #fafafa;
    }

    td {
      padding: 6px 4px;
      text-align: left;
      border-bottom: 1px solid #f0f0f0;
      transition: background-color 0.15s ease;
    }

    tr.param-row {
      &:hover {
        td {
          background-color: #f5f7fa;
        }

        .delete-btn {
          opacity: 1;
        }
      }

      &.disabled {
        opacity: 0.5;
      }
    }
  }

  // 2026-10-03 chenweihua：参数名单元格 - 图标+输入框组合
  .param-key-cell {
    display: flex;
    align-items: center;
    gap: 6px;

    .type-icon {
      font-size: 14px;
      color: #c0c4cc;
      flex-shrink: 0;

      &.color {
        color: #e6a23c;
      }
      &.number {
        color: #409eff;
      }
      &.boolean {
        color: #67c23a;
      }
      &.string {
        color: #909399;
      }
    }

    .key-input {
      flex: 1;
    }
  }

  .value-input {
    :deep(.el-input__inner) {
      font-family: monospace;
      font-size: 12px;
    }
  }

  .delete-btn {
    cursor: pointer;
    color: #c0c4cc;
    opacity: 0;
    transition:
      opacity 0.2s ease,
      color 0.2s ease;
    font-size: 14px;

    &:hover {
      color: #f56c6c;
    }
  }

  // 2026-10-03 chenweihua：添加参数按钮精致化
  .add-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 10px;
    margin-top: 4px;
    color: #606266;
    cursor: pointer;
    font-size: 12px;
    border-radius: 6px;
    transition: all 0.15s ease;
    border: 1px dashed #dcdfe6;

    &:hover {
      color: #409eff;
      border-color: #409eff;
      background: #ecf5ff;
    }
  }
}
</style>

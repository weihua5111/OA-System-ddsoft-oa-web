<script setup lang="ts">
import { computed } from 'vue';

// 共享数据源编辑器：v-model 绑定 StatSource[]，勾选即切换 enabled 状态
const props = defineProps<{ modelValue: StatSource[] }>();
const emit = defineEmits<{ (e: 'update:modelValue', value: StatSource[]): void }>();

// 数据源项结构（与 WorkbenchComponentConfig.statSources 保持一致）
interface StatSource {
  id: string;
  name: string;
  enabled: boolean;
}

// 实时响应 props 变化，避免 props 更新后列表不刷新的问题
const list = computed(() => props.modelValue || []);
// el-checkbox-group 需要「已选中 id」数组来驱动回显
const selectedIds = computed(() => list.value.filter(s => s.enabled).map(s => s.id));

function onChange(selected: Array<string | number | boolean>) {
  const checked = new Set(selected.map(String));
  emit(
    'update:modelValue',
    (props.modelValue || []).map(s => ({ ...s, enabled: checked.has(s.id) }))
  );
}
</script>

<template>
  <!-- 共享数据源编辑器：动态数据 / 待办数据 卡片复用，管理可勾选的数据源列表 -->
  <div class="stat-source-editor">
    <!-- model-value 必须是「已选中 id 字符串数组」，否则 el-checkbox-group 无法回显/切换选中态 -->
    <ElCheckboxGroup :model-value="selectedIds" @change="onChange">
      <ElCheckbox v-for="s in list" :key="s.id" :value="s.id" :label="s.name" :disabled="s.id === 'all'" />
    </ElCheckboxGroup>
    <p class="editor-tip">勾选的工作台数据源将作为卡片内部分类筛选展示；「全部」为聚合视图，不可取消。</p>
  </div>
</template>

<style scoped>
.stat-source-editor {
  padding: 4px 0;
}
.editor-tip {
  font-size: 12px;
  color: #999;
  margin: 8px 0 0;
}
:deep(.el-checkbox-group) {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
}
</style>

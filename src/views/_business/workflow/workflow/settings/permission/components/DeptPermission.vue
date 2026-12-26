/** * DeptPermission - 部门权限配置组件 * @description 用于选择指定部门作为办理权限，支持包含下级部门选项 */
<script setup lang="ts">
import { computed, h, ref, watch } from 'vue';
import { NButton, NDataTable, NEmpty, NSelect, NSpace, NSwitch } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchGetDeptTree } from '@/service/api/system/dept';
import Icon from '@/components/common/Icon.vue';
import type { DeptOption } from '../types';

// 导入 h 函数用于渲染

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
  includeChildren: false
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: number[], includeChildren?: boolean): void;
}>();

defineOptions({ name: 'DeptPermission' });

interface Props {
  /** 选中的部门ID列表 */
  modelValue?: number[];
  /** 包含下级部门 */
  includeChildren?: boolean;
}

/** 选中的部门ID列表 */
const selectedDepts = ref<number[]>([]);

/** 加载状态 */
const loading = ref(false);

/** 部门树选项列表 */
const deptOptions = ref<Array<{ label: string; value: number; entry?: DeptOption }>>([]);

/** 已选项列表 */
const selectedDeptList = computed(() => {
  return deptOptions.value
    .filter(d => selectedDepts.value.includes(d.value))
    .map(d => d.entry || { deptId: d.value, deptName: d.label });
});

/** 部门节点接口 */
interface DeptNode {
  deptId: number;
  deptName?: string;
  parentId?: number;
  children?: DeptNode[];
}

/** 表格列定义 */
const columns: DataTableColumns<DeptOption> = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row, index) => index + 1
  },
  {
    title: '部门名称',
    key: 'deptName',
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    render: row => {
      return h(
        NButton,
        {
          text: true,
          type: 'error',
          size: 'small',
          onClick: () => removeDept(row.deptId)
        },
        { default: () => '移除' }
      );
    }
  }
];

/** 加载部门树 */
async function loadDepts() {
  loading.value = true;
  try {
    // 不传 parentId 获取所有顶级部门
    const res = await fetchGetDeptTree();
    // 接口树节点（CommonTreeRecord）与本页 DeptNode 字段结构兼容，边界断言后展平
    const list = flattenTree((res.data || []) as unknown as DeptNode[]);
    deptOptions.value = list.map((d: DeptNode) => ({
      label: d.deptName ?? '',
      value: d.deptId,
      entry: {
        deptId: d.deptId,
        deptName: d.deptName || '',
        parentId: d.parentId
      }
    }));
  } finally {
    loading.value = false;
  }
}

/** 将树形结构展平 */
function flattenTree(tree: DeptNode[]): DeptNode[] {
  const result: DeptNode[] = [];
  function traverse(nodes: DeptNode[]) {
    for (const node of nodes) {
      result.push(node);
      if (node.children && node.children.length > 0) {
        traverse(node.children);
      }
    }
  }
  traverse(tree);
  return result;
}

/** 移除部门 */
function removeDept(deptId: number) {
  const index = selectedDepts.value.indexOf(deptId);
  if (index > -1) {
    selectedDepts.value.splice(index, 1);
    emit('update:modelValue', [...selectedDepts.value], props.includeChildren);
  }
}

/** 处理包含下级部门变化 */
function handleIncludeChildrenChange(checked: boolean) {
  emit('update:modelValue', selectedDepts.value, checked);
}

/** 监听选中部门变化 */
watch(
  () => props.modelValue,
  val => {
    if (val) {
      selectedDepts.value = [...val];
    }
  },
  { immediate: true }
);

/** 监听选择器变化 */
watch(selectedDepts, val => {
  emit('update:modelValue', [...val], props.includeChildren);
});
</script>

<template>
  <div class="dept-permission">
    <NSpace vertical :size="12">
      <!-- 部门选择器 -->
      <NSelect
        v-model:value="selectedDepts"
        multiple
        filterable
        placeholder="请选择部门"
        :options="deptOptions"
        :loading="loading"
        @focus="loadDepts"
      />

      <!-- 包含下级部门选项 -->
      <div class="include-children-option">
        <NSwitch :value="includeChildren" @update:value="handleIncludeChildrenChange" />
        <span class="option-label">包含下级部门</span>
        <span class="option-tip">勾选后，该部门及其所有子部门的用户都拥有办理权限</span>
      </div>

      <!-- 已选部门列表 -->
      <div v-if="selectedDeptList.length > 0" class="selected-list">
        <div class="list-header">
          <span class="count">已选择 {{ selectedDeptList.length }} 个部门</span>
          <NButton
            text
            type="error"
            size="small"
            @click="
              selectedDepts = [];
              emit('update:modelValue', [], includeChildren);
            "
          >
            清空全部
          </NButton>
        </div>

        <NDataTable
          :columns="columns"
          :data="selectedDeptList"
          :bordered="false"
          size="small"
          :pagination="false"
          :max-height="200"
        />
      </div>

      <!-- 空状态 -->
      <NEmpty v-else description="请从上方选择部门" />
    </NSpace>
  </div>
</template>

<style scoped>
.dept-permission {
  padding: 8px 0;
}

.include-children-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--n-color);
  border-radius: 4px;
}

.option-label {
  font-size: 14px;
  color: var(--text-color);
}

.option-tip {
  font-size: 12px;
  color: var(--text-color-3);
}

.selected-list {
  background: var(--n-color);
  border-radius: 4px;
  padding: 12px;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.count {
  font-size: 12px;
  color: var(--text-color-3);
}
</style>

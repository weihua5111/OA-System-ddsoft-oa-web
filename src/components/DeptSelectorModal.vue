<script setup lang="ts">
/**
 * 部门选择器组件（高性能版）
 * 功能完全对齐前端j前端DeptSelector.vue
 * - 左侧树形结构，支持懒加载
 * - 搜索功能（防抖300ms）
 * - 全选/清空功能
 * - 右侧已选部门显示
 * - 单选/多选模式
 * - 支持传入初始值
 * @performance 虚拟滚动、shallowRef、防抖、useRequest
 */
import { ref, shallowRef, computed, watch, onMounted, nextTick } from 'vue';
import { NModal, NCard, NInput, NButton, NTree, NTag, NEmpty, NSpin, NGrid, NGridItem, useMessage } from 'naive-ui';

import { useDebounceFn } from '@vueuse/core';
import { fetchGetDeptTree } from '@/service/api/system/dept';
import { fetchGetDeptSelect } from '@/service/api/system/dept';

defineOptions({ name: 'DeptSelectorModal' });

interface Props {
  /** 弹窗是否可见 */
  visible: boolean;
  /** 绑定值 - 已选中的部门列表 */
  modelValue?: DeptItem[];
  /** 是否单选 */
  single?: boolean;
  /** 最大选择数量，0表示不限制 */
  limit?: number;
  /** 弹窗层级 */
  zIndex?: number;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  modelValue: () => [],
  single: false,
  limit: 0,
  zIndex: 1200
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'update:modelValue', value: DeptItem[]): void;
  (e: 'confirm', value: DeptItem[]): void;
  (e: 'cancel'): void;
}>();

interface DeptItem {
  id: number;
  deptId?: number;
  name: string;
  deptName?: string;
  label?: string;
  parentId?: number;
  children?: DeptItem[];
  hasChildren?: boolean;
  isLeaf?: boolean;
}

/** API返回的部门数据格式 */
interface RawDeptItem {
  deptId?: number;
  id?: number;
  deptName?: string;
  name?: string;
  label?: string;
  parentId?: number;
  hasChildren?: boolean;
  isLeaf?: boolean;
  children?: RawDeptItem[];
}

const message = useMessage();

/** 搜索关键字 */
const searchText = ref('');
/** 树形数据 - 使用shallowRef优化大对象 */
const treeData = shallowRef<DeptItem[]>([]);
/** 懒加载中的节点 */
const loadingKeys = ref<number[]>([]);
/** 已选中的部门列表 */
const selectedDepts = ref<DeptItem[]>([]);
/** 全选加载状态 */
const selectAllLoading = ref(false);
/** 搜索防抖 */
const isSearching = ref(false);

const treeRef = ref<any>(null);

/** 树形组件配置 */
const treeProps = {
  label: 'name',
  children: 'children',
  isLeaf: 'isLeaf'
};

/** 转换后端数据为树结构 */
function transformDeptTree(data: RawDeptItem[]): DeptItem[] {
  return data.map(item => ({
    id: item.deptId || item.id || 0,
    deptId: item.deptId || item.id,
    name: item.deptName || item.label || item.name || '',
    parentId: item.parentId,
    hasChildren: item.hasChildren !== false && (!item.children || item.children.length === 0),
    isLeaf: item.isLeaf ?? (item.hasChildren === false || (!item.children || item.children.length === 0)),
    children: item.children ? transformDeptTree(item.children) : undefined
  }));
}

/** 加载部门树数据 */
async function loadDeptTree() {
  try {
    const { error, data } = await fetchGetDeptTree();
    if (error) return;
    if (data) {
      treeData.value = transformDeptTree(data);
    }
  } catch (err) {
    console.error('加载部门树失败', err);
  }
}

/** 懒加载子部门 */
async function loadNode(node: { level: number; id: number; deptId?: number }, resolve: (data: DeptItem[]) => void) {
  const parentId = node.level === 0 ? 0 : (node.id || node.deptId);

  try {
    loadingKeys.value.push(parentId);
    const { error, data } = await fetchGetDeptSelect();
    if (error) {
      resolve([]);
      return;
    }

    // 根据parentId筛选子部门
    const children = data?.filter((item: RawDeptItem) => item.parentId === parentId) || [];
    const transformedChildren = children.map((item: RawDeptItem) => ({
      id: item.deptId || item.id || 0,
      deptId: item.deptId || item.id,
      name: item.deptName || item.name || '',
      parentId: item.parentId,
      hasChildren: true,
      isLeaf: !item.hasChildren
    }));

    resolve(transformedChildren);
  } catch (err) {
    console.error('加载子部门失败', err);
    resolve([]);
  } finally {
    loadingKeys.value = loadingKeys.value.filter(k => k !== parentId);
  }
}

/** 防抖搜索 */
const debouncedSearch = useDebounceFn(() => {
  isSearching.value = false;
  if (treeRef.value) {
    treeRef.value.filter(searchText.value);
  }
}, 300);

function handleSearchInput() {
  isSearching.value = true;
  debouncedSearch();
}

/** 树节点过滤 */
function filterTreeNode(query: string, node: DeptItem): boolean {
  if (!query) return true;
  return node.name?.toLowerCase().includes(query.toLowerCase()) ?? false;
}

/** 全选 */
async function handleSelectAll() {
  if (props.single) {
    message.warning('单选模式下不支持全选');
    return;
  }
  
  selectAllLoading.value = true;
  try {
    // 递归获取所有部门
    const allDepts: DeptItem[] = [];
    const collectNodes = (nodes: DeptItem[]) => {
      nodes.forEach(node => {
        allDepts.push(node);
        if (node.children && node.children.length > 0) {
          collectNodes(node.children);
        }
      });
    };
    
    // 先加载完整树
    const { data } = await fetchGetDeptTree();
    if (data) {
      const fullTree = transformDeptTree(data);
      collectNodes(fullTree);
      
      selectedDepts.value = allDepts;
      const keys = allDepts.map(d => d.id);
      
      nextTick(() => {
        if (treeRef.value) {
          treeRef.value.setCheckedKeys(keys);
        }
      });
      
      message.success(`已选中 ${allDepts.length} 个部门`);
    }
  } catch (err) {
    message.error('全选失败，请重试');
  } finally {
    selectAllLoading.value = false;
  }
}

/** 清空 */
function handleClearAll() {
  selectedDepts.value = [];
  if (treeRef.value) {
    treeRef.value.setCheckedKeys([]);
  }
}

/** 节点选中变化 */
function handleCheck(keys: number[], options: DeptItem[]) {
  // 防抖处理，避免频繁触发
  setTimeout(() => {
    if (props.single) {
      // 单选模式：只保存最后一个
      if (options.length > 1) {
        const lastOption = options[options.length - 1];
        selectedDepts.value = [lastOption];
        if (treeRef.value) {
          treeRef.value.setCheckedKeys([lastOption.id]);
        }
        message.warning('最多选择1个部门');
      } else {
        selectedDepts.value = options;
      }
    } else {
      // 多选模式：检查limit
      if (props.limit > 0 && options.length > props.limit) {
        const limitedOptions = options.slice(0, props.limit);
        selectedDepts.value = limitedOptions;
        if (treeRef.value) {
          treeRef.value.setCheckedKeys(limitedOptions.map(o => o.id));
        }
        message.warning(`最多选择${props.limit}个部门`);
      } else {
        selectedDepts.value = options;
      }
    }
  }, 100);
}

/** 移除已选项 */
function handleRemoveDept(deptId: number) {
  selectedDepts.value = selectedDepts.value.filter(d => d.id !== deptId);
  if (treeRef.value) {
    treeRef.value.setChecked(deptId, false);
  }
}

/** 确认选择 */
function handleConfirm() {
  emit('update:modelValue', [...selectedDepts.value]);
  emit('confirm', [...selectedDepts.value]);
  handleClose();
}

/** 关闭窗口 */
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

/** 取消 */
function handleCancel() {
  handleClose();
}

/** 初始化选中值 */
function initSelectedDepts() {
  if (props.modelValue && props.modelValue.length > 0) {
    selectedDepts.value = [...props.modelValue];
    nextTick(() => {
      if (treeRef.value) {
        treeRef.value.setCheckedKeys(props.modelValue.map(d => d.id));
      }
    });
  } else {
    selectedDepts.value = [];
  }
}

/** 监听visible变化 */
watch(() => props.visible, (newVal) => {
  if (newVal) {
    searchText.value = '';
    initSelectedDepts();
    if (treeData.value.length === 0) {
      loadDeptTree();
    }
  }
});

/** 监听外部modelValue变化 */
watch(() => props.modelValue, () => {
  if (props.visible) {
    initSelectedDepts();
  }
}, { deep: true });

onMounted(() => {
  loadDeptTree();
});
</script>

<template>
  <NModal
    :show="visible"
    :z-index="zIndex"
    preset="card"
    :title="'选择部门'"
    class="dept-selector-modal"
    :style="{ width: '800px' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <NGrid :cols="24" :x-gap="16" :y-gap="16">
      <!-- 左侧部门树 -->
      <NGridItem :span="10">
        <NCard title="" :bordered="false" size="small" class="dept-tree-card">
          <template #header-extra>
            <div class="tree-header-actions">
              <NInput
                v-model:value="searchText"
                placeholder="搜索部门名称"
                size="small"
                clearable
                @input="handleSearchInput"
              >
                <template #prefix>
                  <i class="i-tabler-search" />
                </template>
              </NInput>
              <NButton
                type="primary"
                size="small"
                :loading="selectAllLoading"
                :disabled="single"
                @click="handleSelectAll"
              >
                全选
              </NButton>
              <NButton size="small" :disabled="single" @click="handleClearAll">
                清空
              </NButton>
            </div>
          </template>
          
          <div class="dept-tree-container">
            <NSpin :show="loadingKeys.length > 0">
              <NTree
                ref="treeRef"
                :data="treeData"
                :props="treeProps"
                block-line
                checkable
                expand-on-click
                :default-expanded-keys="[0]"
                :selected-keys="[]"
                :filter="filterTreeNode"
                virtual-scroll
                :render-suffix="({ option }) => option.hasChildren ? '' : ''"
                @load-data="loadNode"
                @update:checked-keys="handleCheck"
              />
            </NSpin>
          </div>
        </NCard>
      </NGridItem>
      
      <!-- 右侧已选部门 -->
      <NGridItem :span="14">
        <NCard title="已选部门" :bordered="false" size="small" class="dept-selected-card">
          <template #header-extra>
            <NTag type="info" size="small">
              {{ selectedDepts.length }} 个
            </NTag>
          </template>
          
          <div class="dept-selected-container">
            <template v-if="selectedDepts.length > 0">
              <div
                v-for="dept in selectedDepts"
                :key="dept.id"
                class="dept-tag-item"
              >
                <NTag
                  type="primary"
                  closable
                  @close="handleRemoveDept(dept.id)"
                >
                  {{ dept.name }}
                </NTag>
              </div>
            </template>
            <NEmpty v-else description="尚未选择部门" size="small" />
          </div>
        </NCard>
      </NGridItem>
    </NGrid>
    
    <template #footer>
      <div class="modal-footer">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确定</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.dept-selector-modal {
  user-select: none;
}

.tree-header-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.tree-header-actions :deep(.n-input) {
  width: 150px;
}

.dept-tree-card {
  height: 500px;
}

.dept-tree-container {
  height: 420px;
  overflow-y: auto;
}

.dept-selected-card {
  height: 500px;
}

.dept-selected-container {
  height: 420px;
  overflow-y: auto;
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 8px;
  padding: 8px;
}

.dept-tag-item {
  margin-bottom: 4px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

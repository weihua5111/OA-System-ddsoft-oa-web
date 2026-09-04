<template>
  <n-modal
    v-model:show="dialogVisible"
    :mask-closable="false"
    :z-index="10001"
  >
    <n-card
      :bordered="false"
      size="small"
      :style="{ width: '700px', maxHeight: '85vh' }"
      :segmented="{ content: true, footer: true }"
    >
      <template #header>
        <div class="modal-header">
          <span>部门选择器</span>
          <n-button text @click="handleClose">
            <Icon icon="material-symbols:close" aria-hidden="true" />
          </n-button>
        </div>
      </template>
      <div class="dept-selector">
        <div class="selector-header">
          <n-input
            ref="searchInputRef"
            v-model:value="searchKeyword"
            placeholder="输入关键词搜索部门"
            clearable
            @clear="handleSearchClear"
            @input="debounceSearch"
          >
            <template #prefix>
              <Icon icon="material-symbols:search" aria-hidden="true" />
            </template>
          </n-input>
        </div>

        <div class="selector-body">
          <div class="tree-panel">
            <el-tree
              ref="treeRef"
              :data="displayData"
              node-key="id"
              :props="treeProps"
              :default-expand-all="defaultExpandAll"
              :highlight-current="true"
              :expand-on-click-node="false"
              :show-checkbox="multiple"
              :check-strictly="true"
              :current-node-key="currentNodeKey"
              @node-click="handleNodeClick"
              @check="handleCheck"
            >
              <template #default="scope">
                <span class="dept-node">
                  <el-icon v-if="scope.data.children?.length" class="dept-icon">
                    <Folder />
                  </el-icon>
                  <el-icon v-else class="dept-icon">
                    <FolderOpened />
                  </el-icon>
                  <span class="dept-name">{{ scope.data.name }}</span>
                  <span v-if="scope.data.count !== undefined" class="dept-count">
                    ({{ scope.data.count }})
                  </span>
                  <el-icon
                    v-if="isSelected(scope.data)"
                    class="check-icon"
                  >
                    <Check />
                  </el-icon>
                </span>
              </template>
            </el-tree>

            <el-empty
              v-if="displayData.length === 0 && !loading"
              description="暂无数据"
            />
          </div>

          <div class="selected-panel">
            <div class="panel-header">
              <span>已选部门</span>
              <span v-if="selectedDepts.length > 0" class="count-badge">
                {{ selectedDepts.length }}
              </span>
            </div>
            <div class="selected-list">
              <div
                v-for="dept in selectedDepts"
                :key="dept.id"
                class="selected-item"
              >
                <span class="selected-name">{{ dept.name }}</span>
                <el-icon
                  class="remove-icon"
                  @click="removeSelected(dept)"
                >
                  <CircleCloseFilled />
                </el-icon>
              </div>
              <el-empty
                v-if="selectedDepts.length === 0"
                description="未选择部门"
                :image-size="60"
              />
            </div>
            <div class="panel-footer">
              <span
                v-if="selectedDepts.length > 0"
                class="clear-btn"
                @click="clearAll"
              >
                清空
              </span>
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <div class="modal-footer">
          <n-button @click="handleCancel">取消</n-button>
          <n-button type="primary" @click="handleConfirm">确定</n-button>
        </div>
      </template>
    </n-card>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, watch } from "vue";
import { Folder, FolderOpened, Check, CircleCloseFilled } from "@element-plus/icons-vue";
import { ElMessage } from "element-plus";
import { NInput, NModal, NButton, NSpace, NCard, useMessage } from 'naive-ui';

import { Icon } from "@iconify/vue";
import setSystemApi from "@/service/api/system/setSystem";

defineOptions({ name: "DepartmentSelector", inheritAttrs: false });

// ==================== 类型定义 ====================

interface DeptItem {
  id: string | number;
  name: string;
  parentId?: string | number;
  count?: number;
  children?: DeptItem[];
}

interface Props {
  defaultExpandAll?: boolean;
  multiple?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  defaultExpandAll: false,
  multiple: true
});

const emit = defineEmits<{
  (e: "confirm", depts: DeptItem[]): void;
  (e: "cancel"): void;
}>();

// ==================== 状态 ====================

const dialogVisible = ref(false);
const treeData = ref<DeptItem[]>([]);
const selectedDepts = ref<DeptItem[]>([]);
const treeRef = ref();
const searchInputRef = ref();
const searchKeyword = ref("");
const loading = ref(false);
const currentNodeKey = ref<string | number | null>(null);
const allTreeData = ref<DeptItem[]>([]);

let searchTimer: ReturnType<typeof setTimeout> | null = null;

const treeProps = {
  label: "name",
  children: "children"
};

// ==================== 计算属性 ====================

const displayData = computed(() => {
  if (!searchKeyword.value.trim()) {
    return allTreeData.value;
  }
  return filterTreeData(allTreeData.value, searchKeyword.value.trim());
});

function filterTreeData(data: DeptItem[], keyword: string): DeptItem[] {
  const lowerKeyword = keyword.toLowerCase();
  const result: DeptItem[] = [];

  for (const item of data) {
    const nameMatch = item.name.toLowerCase().includes(lowerKeyword);
    const idMatch = String(item.id).includes(lowerKeyword);

    if (nameMatch || idMatch) {
      result.push({ ...item });
    } else if (item.children && item.children.length > 0) {
      const filteredChildren = filterTreeData(item.children, keyword);
      if (filteredChildren.length > 0) {
        result.push({ ...item, children: filteredChildren });
      }
    }
  }

  return result;
}

// ==================== 方法 ====================

async function loadTreeData() {
  try {
    loading.value = true;
    const res = await setSystemApi.treeData({ isAll: true });
    if (res.code === 0 || res.code === '0' || res.code === 200 || res.code === '200' || res.code == null) {
      const transformed = transformTreeData(res.data || []);
      treeData.value = transformed;
      allTreeData.value = transformed;
      nextTick(() => {
        restoreCheckedState();
      });
    }
  } catch (err) {
    console.error("加载部门数据失败:", err);
    ElMessage.error("加载部门数据失败");
  } finally {
    loading.value = false;
  }
}

function transformTreeData(data: any[]): DeptItem[] {
  return data.map((item) => ({
    id: item.deptId,
    name: item.deptName,
    parentId: item.parentId,
    count: item.userCount,
    children: item.children ? transformTreeData(item.children) : []
  }));
}

function handleCheck(_data: DeptItem, { checkedKeys }: any) {
  if (!props.multiple) return;

  selectedDepts.value = [];
  for (const id of checkedKeys) {
    const node = findNodeById(displayData.value, id);
    if (node) {
      selectedDepts.value.push({ ...node });
    }
  }
}

function findNodeById(list: DeptItem[], id: string | number): DeptItem | null {
  for (const item of list) {
    if (String(item.id) === String(id)) return item;
    if (item.children?.length) {
      const found = findNodeById(item.children, id);
      if (found) return found;
    }
  }
  return null;
}

function isSelected(dept: DeptItem): boolean {
  return selectedDepts.value.some((d) => String(d.id) === String(dept.id));
}

function handleNodeClick(data: DeptItem) {
  currentNodeKey.value = data.id;

  if (props.multiple) {
    const index = selectedDepts.value.findIndex((d) => String(d.id) === String(data.id));
    if (index === -1) {
      selectedDepts.value.push({ ...data });
      treeRef.value?.setChecked(data.id, true, false);
    } else {
      selectedDepts.value.splice(index, 1);
      treeRef.value?.setChecked(data.id, false, false);
    }
  } else {
    selectedDepts.value = [{ ...data }];
  }
}

function removeSelected(dept: DeptItem) {
  selectedDepts.value = selectedDepts.value.filter((d) => String(d.id) !== String(dept.id));
  treeRef.value?.setChecked(dept.id, false, false);
}

function clearAll() {
  selectedDepts.value = [];
  treeRef.value?.setCheckedKeys([]);
}

function restoreCheckedState() {
  if (!treeRef.value || selectedDepts.value.length === 0) return;

  for (const dept of selectedDepts.value) {
    treeRef.value?.setChecked(dept.id, true, false);
  }
}

function debounceSearch() {
  if (searchTimer) {
    clearTimeout(searchTimer);
  }
  searchTimer = setTimeout(() => {
    if (treeRef.value) {
      const expandedKeys = getExpandedKeys(displayData.value);
      nextTick(() => {
        if (treeRef.value) {
          expandedKeys.forEach((key) => {
            treeRef.value?.store.nodesMap.get(key)?.expand();
          });
        }
      });
    }
  }, 300);
}

function getExpandedKeys(data: DeptItem[]): (string | number)[] {
  const keys: (string | number)[] = [];
  for (const item of data) {
    if (item.children && item.children.length > 0) {
      keys.push(item.id);
      keys.push(...getExpandedKeys(item.children));
    }
  }
  return keys;
}

function handleSearchClear() {
  searchKeyword.value = "";
  if (treeRef.value) {
    treeRef.value.collapseAll();
  }
}

function handleConfirm() {
  emit("confirm", [...selectedDepts.value]);
  dialogVisible.value = false;
}

function handleCancel() {
  emit("cancel");
  dialogVisible.value = false;
}

function handleClose() {
  dialogVisible.value = false;
}

// ==================== 生命周期 ====================

function show(initialSelected?: DeptItem[]) {
  dialogVisible.value = true;
  if (initialSelected && initialSelected.length > 0) {
    selectedDepts.value = [...initialSelected];
  }
  nextTick(() => {
    loadTreeData();
  });
}

watch(() => props.multiple, (newVal) => {
  if (!newVal && selectedDepts.value.length > 1) {
    selectedDepts.value = [selectedDepts.value[0]];
    treeRef.value?.setCheckedKeys([selectedDepts.value[0].id]);
  }
});

watch(dialogVisible, (visible) => {
  if (!visible) {
    searchKeyword.value = "";
    currentNodeKey.value = null;
  }
});

nextTick(() => {
  loadTreeData();
});

defineExpose({ show });
</script>

<style scoped lang="scss">
.dept-selector {
  display: flex;
  flex-direction: column;
  height: 480px;
  pointer-events: auto;
}

.selector-header {
  padding-bottom: 12px;
  border-bottom: 1px solid #f0f0f0;
}

.selector-body {
  display: flex;
  flex: 1;
  gap: 12px;
  margin-top: 12px;
  min-height: 0;
}

.tree-panel {
  flex: 1;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  padding: 12px;
  overflow: auto;
  background: #fafafa;
}

.selected-panel {
  width: 180px;
  flex-shrink: 0;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  background: #fff;
}

.panel-header {
  padding: 12px;
  border-bottom: 1px solid #f0f0f0;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 8px;
  background: #fafafa;
  border-radius: 8px 8px 0 0;
}

.count-badge {
  background: #409eff;
  color: #fff;
  border-radius: 10px;
  padding: 0 8px;
  font-size: 12px;
  font-weight: normal;
}

.selected-list {
  flex: 1;
  overflow: auto;
  padding: 8px;
}

.selected-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px;
  border-radius: 4px;
  margin-bottom: 4px;
  background: #f5f7fa;
  transition: background-color 0.2s;

  &:hover {
    background: #ecf5ff;
  }
}

.selected-name {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.remove-icon {
  color: #909399;
  cursor: pointer;
  flex-shrink: 0;

  &:hover {
    color: #f56c6c;
  }
}

.panel-footer {
  padding: 8px;
  border-top: 1px solid #f0f0f0;
  text-align: center;
  min-height: 36px;
}

.clear-btn {
  color: #409eff;
  font-size: 13px;
  cursor: pointer;
  user-select: none;

  &:hover {
    text-decoration: underline;
  }
}

.dept-node {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: 100%;
}

.dept-icon {
  color: #409eff;
  flex-shrink: 0;
}

.dept-name {
  font-size: 14px;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dept-count {
  color: #909399;
  font-size: 12px;
  flex-shrink: 0;
}

.check-icon {
  font-size: 14px;
  flex-shrink: 0;
  color: #409eff;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
  font-size: 16px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

:deep(.el-tree-node__content) {
  height: 38px;
  line-height: 38px;
  padding-left: 4px !important;
  border-radius: 6px;
  margin-bottom: 2px;
  transition: background-color 0.2s;
  position: relative;

  &:hover {
    background-color: #f5f7fa;
  }
}

:deep(.el-tree-node.is-current > .el-tree-node__content) {
  background-color: #ecf5ff !important;
  color: #409eff;
}

:deep(.el-tree-node__expand-icon) {
  color: #909399;
}

:deep(.el-tree-node__expand-icon.is-leaf) {
  color: transparent;
}

:deep(.el-tree) {
  background: transparent;
}

:deep(.el-tree-node) {
  position: relative;

  &::before {
    content: '';
    position: absolute;
    left: -12px;
    top: 0;
    bottom: 18px;
    width: 1px;
    border-left: 1px dashed #dcdfe6;
  }

  &:last-child::before {
    bottom: 38px;
  }
}

:deep(.el-tree-node__content::before) {
  content: '';
  position: absolute;
  left: -12px;
  top: 18px;
  width: 12px;
  border-top: 1px dashed #dcdfe6;
}

:deep(.el-tree-node:only-child)::before {
  display: none;
}

:deep(.el-tree-node:only-child .el-tree-node__content::before) {
  display: none;
}

:deep(.n-base-selection) {
  --n-border: 1px solid #dcdfe6;
  --n-border-hover: 1px solid #409eff;
  --n-border-focus: 1px solid #409eff;
  --n-border-radius: 6px;
}

:deep(.n-input) {
  --n-border: 1px solid #dcdfe6;
  --n-border-hover: 1px solid #409eff;
  --n-border-focus: 1px solid #409eff;
  --n-border-radius: 6px;
}

:deep(.n-base-selection .n-base-selection-overlay) {
  padding: 0 8px;
  min-height: 34px;
}
</style>

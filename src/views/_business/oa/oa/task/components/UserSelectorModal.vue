<script setup lang="ts">
/**
 * 用户选择器弹窗组件
 * @author chenweihua
 * @description 用于任务管理模块的用户选择，支持单选/多选模式
 */
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NEmpty, NInput, NModal, NSpace, NSpin, NTag, NTree, useMessage } from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import { fetchGetUserSelect } from '@/service/api/system';

/** 树节点额外携带的用户信息（NTree TreeOption 基础类型不含这些字段） */
interface UserTreeNode extends TreeOption {
  avatar?: string;
  deptName?: string;
}

interface SelectedUser {
  id: string;
  name: string;
  photo?: string;
  deptName?: string;
}

const props = defineProps<{
  show: boolean;
  multiple?: boolean;
  defaultValues?: SelectedUser[];
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'confirm', users: SelectedUser | SelectedUser[] | null): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const searchKeyword = ref('');
const treeData = ref<UserTreeNode[]>([]);
const selectedUsers = ref<SelectedUser[]>([]);

// 监听默认值变化
watch(
  () => props.defaultValues,
  newValues => {
    if (newValues && newValues.length > 0) {
      selectedUsers.value = [...newValues];
    } else {
      selectedUsers.value = [];
    }
  },
  { immediate: true, deep: true }
);

// 监听弹窗关闭
watch(
  () => props.show,
  val => {
    if (!val) {
      searchKeyword.value = '';
    }
  }
);

// 加载用户列表并组装为单一根节点树（/system/user/optionselect 返回扁平用户数组）
async function loadUserTree() {
  loading.value = true;
  try {
    const { data, error } = await fetchGetUserSelect();
    if (error || !data) {
      treeData.value = [];
      return;
    }
    treeData.value = [
      {
        key: 'all-users',
        label: '全部用户',
        children: data.map((user: Api.System.User) => ({
          key: String(user.userId),
          label: user.nickName || user.userName,
          avatar: user.avatar,
          deptName: user.deptName
        }))
      }
    ];
  } catch (error) {
    message.error('加载用户列表失败');
  } finally {
    loading.value = false;
  }
}

// 搜索过滤
const filteredTreeData = computed<UserTreeNode[]>(() => {
  if (!searchKeyword.value) {
    return treeData.value;
  }
  const keyword = searchKeyword.value.toLowerCase();

  const filterNode = (nodes: UserTreeNode[]): UserTreeNode[] => {
    return nodes
      .map(node => {
        const label = String(node.label || '').toLowerCase();
        if (label.includes(keyword)) {
          return node;
        }
        if (node.children && node.children.length > 0) {
          const filteredChildren = filterNode(node.children as UserTreeNode[]);
          if (filteredChildren.length > 0) {
            return { ...node, children: filteredChildren };
          }
        }
        return null;
      })
      .filter((node): node is UserTreeNode => node !== null);
  };

  return filterNode(treeData.value);
});

// 树节点点击（NTree node-props 回调，仅叶子用户节点生效）
function handleNodeClick(option: UserTreeNode) {
  // 如果是叶子节点（用户）
  if (!option.children || option.children.length === 0) {
    const user: SelectedUser = {
      id: String(option.key),
      name: String(option.label),
      photo: option.avatar,
      deptName: option.deptName
    };

    if (props.multiple) {
      const index = selectedUsers.value.findIndex(u => u.id === user.id);
      if (index > -1) {
        selectedUsers.value.splice(index, 1);
      } else {
        selectedUsers.value.push(user);
      }
    } else {
      selectedUsers.value = [user];
    }
  }
}

// NTree 节点属性：通过 node-props 绑定节点点击（组件根节点 @click 只能拿到鼠标事件）
function handleNodeProps({ option }: { option: TreeOption }) {
  return {
    onClick: () => handleNodeClick(option as UserTreeNode)
  };
}

// 确认选择
function handleConfirm() {
  if (selectedUsers.value.length === 0) {
    message.warning('请选择用户');
    return;
  }
  const result = props.multiple ? selectedUsers.value : selectedUsers.value[0];
  emit('confirm', result);
  emit('update:show', false);
}

// 取消选择
function handleCancel() {
  emit('update:show', false);
}

// 移除已选用户
function handleRemove(id: string) {
  selectedUsers.value = selectedUsers.value.filter(u => u.id !== id);
}

// 清空选择
function handleClear() {
  selectedUsers.value = [];
}

// 检查是否已选中
function isSelected(key: string | number): boolean {
  return selectedUsers.value.some(u => u.id === String(key));
}

// 监听 show 变化
watch(
  () => props.show,
  val => {
    if (val) {
      loadUserTree();
    }
  },
  { immediate: true }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="user-selector-modal"
    style="width: 600px"
    title="选择用户"
    @update:show="emit('update:show', $event)"
  >
    <div class="user-selector-content">
      <!-- 搜索框 -->
      <div class="search-bar">
        <NInput v-model:value="searchKeyword" placeholder="搜索用户..." clearable>
          <template #prefix>
            <i class="i-ant-design:search-outlined" />
          </template>
        </NInput>
      </div>

      <!-- 选中用户展示 -->
      <div v-if="selectedUsers.length > 0" class="selected-users">
        <div class="selected-header">
          <span>已选 ({{ selectedUsers.length }})</span>
          <NButton text size="small" @click="handleClear">清空</NButton>
        </div>
        <div class="selected-tags">
          <NTag v-for="user in selectedUsers" :key="user.id" closable @close="handleRemove(user.id)">
            {{ user.name }}
          </NTag>
        </div>
      </div>

      <!-- 用户树 -->
      <div class="user-tree">
        <NSpin :show="loading">
          <NEmpty v-if="filteredTreeData.length === 0" description="暂无数据" />
          <NTree
            v-else
            :data="filteredTreeData"
            :selected-keys="[]"
            :default-expand-all="true"
            :selectable="true"
            block-node
            :node-props="handleNodeProps"
          />
        </NSpin>
      </div>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.user-selector-content {
  display: flex;
  flex-direction: column;
  max-height: 60vh;
}

.search-bar {
  margin-bottom: 16px;
}

.selected-users {
  margin-bottom: 16px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.selected-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--text-2);
}

.selected-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.user-tree {
  flex: 1;
  overflow-y: auto;
  min-height: 200px;
  max-height: 400px;
}
</style>

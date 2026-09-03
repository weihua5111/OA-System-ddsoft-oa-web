<script setup lang="ts">
/**
 * 右键菜单编辑器组件
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NSwitch,
  NPopconfirm
} from 'naive-ui';

interface MenuItem {
  id?: number;
  name: string;
  code: string;
  icon?: string;
  action?: string;
  url?: string;
  orderNum?: number;
  children?: MenuItem[];
  [key: string]: unknown;
}

interface Props {
  modelValue: MenuItem[];
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'update:modelValue', value: MenuItem[]): void;
}>();

// 菜单项列表
const menuItems = ref<MenuItem[]>([...props.modelValue]);

// 当前编辑的菜单项
const editingItem = ref<MenuItem | null>(null);

// 操作类型: add, edit
const operateType = ref<'add' | 'edit'>('add');

// 操作图标选项
const iconOptions = [
  { label: '添加', value: 'material-symbols:add', icon: 'material-symbols:add' },
  { label: '编辑', value: 'material-symbols:edit', icon: 'material-symbols:edit' },
  { label: '删除', value: 'material-symbols:delete', icon: 'material-symbols:delete' },
  { label: '查看', value: 'material-symbols:visibility', icon: 'material-symbols:visibility' },
  { label: '复制', value: 'material-symbols:content-copy', icon: 'material-symbols:content-copy' },
  { label: '导出', value: 'material-symbols:download', icon: 'material-symbols:download' },
  { label: '导入', value: 'material-symbols:upload', icon: 'material-symbols:upload' },
  { label: '刷新', value: 'material-symbols:refresh', icon: 'material-symbols:refresh' },
  { label: '设置', value: 'material-symbols:settings', icon: 'material-symbols:settings' }
];

// 操作类型选项
const actionOptions = [
  { label: '无', value: '' },
  { label: '跳转链接', value: 'link' },
  { label: '执行函数', value: 'function' },
  { label: '打开弹窗', value: 'modal' },
  { label: '确认操作', value: 'confirm' }
];

// 监听 props 变化
watch(
  () => props.modelValue,
  newVal => {
    menuItems.value = [...newVal];
  },
  { deep: true }
);

// 同步到父组件
function syncToParent() {
  emit('update:modelValue', menuItems.value);
}

// 添加菜单项
function addMenuItem() {
  operateType.value = 'add';
  editingItem.value = {
    id: Date.now(),
    name: '',
    code: '',
    icon: '',
    action: '',
    url: '',
    orderNum: menuItems.value.length + 1
  };
}

// 编辑菜单项
function editMenuItem(item: MenuItem) {
  operateType.value = 'edit';
  editingItem.value = { ...item };
}

// 保存菜单项
function saveMenuItem() {
  if (!editingItem.value) return;

  if (operateType.value === 'add') {
    menuItems.value.push(editingItem.value);
  } else {
    const index = menuItems.value.findIndex(item => item.id === editingItem.value!.id);
    if (index !== -1) {
      menuItems.value[index] = editingItem.value;
    }
  }

  syncToParent();
  editingItem.value = null;
}

// 删除菜单项
function deleteMenuItem(id: number) {
  const index = menuItems.value.findIndex(item => item.id === id);
  if (index !== -1) {
    menuItems.value.splice(index, 1);
    syncToParent();
  }
}

// 取消编辑
function cancelEdit() {
  editingItem.value = null;
}

// 上移
function moveUp(index: number) {
  if (index > 0) {
    [menuItems.value[index], menuItems.value[index - 1]] = [menuItems.value[index - 1], menuItems.value[index]];
    syncToParent();
  }
}

// 下移
function moveDown(index: number) {
  if (index < menuItems.value.length - 1) {
    [menuItems.value[index], menuItems.value[index + 1]] = [menuItems.value[index + 1], menuItems.value[index]];
    syncToParent();
  }
}
</script>

<template>
  <div class="context-menu-editor">
    <!-- 菜单项列表 -->
    <NCard title="菜单项列表" :bordered="false" size="small" class="mb-16px">
      <template #header-extra>
        <NButton type="primary" size="small" @click="addMenuItem">
          <template #icon>
            <icon-material-symbols:add class="text-icon" />
          </template>
          添加菜单项
        </NButton>
      </template>

      <div v-if="menuItems.length === 0" class="flex-center py-40px">
        <NEmpty description="暂无菜单项，请点击添加" />
      </div>

      <div v-else class="menu-list">
        <div
          v-for="(item, index) in menuItems"
          :key="item.id"
          class="menu-item"
        >
          <div class="menu-item-info">
            <i :class="item.icon || 'material-symbols:menu'" class="menu-icon" />
            <div class="menu-item-text">
              <span class="menu-name">{{ item.name }}</span>
              <span class="menu-code">{{ item.code }}</span>
            </div>
          </div>
          <NSpace>
            <NButton size="tiny" :disabled="index === 0" @click="moveUp(index)">
              <icon-material-symbols:arrow-upward class="text-icon" />
            </NButton>
            <NButton size="tiny" :disabled="index === menuItems.length - 1" @click="moveDown(index)">
              <icon-material-symbols:arrow-downward class="text-icon" />
            </NButton>
            <NButton size="tiny" type="info" @click="editMenuItem(item)">
              <icon-material-symbols:edit class="text-icon" />
            </NButton>
            <NPopconfirm @positive-click="deleteMenuItem(item.id!)">
              <template #trigger>
                <NButton size="tiny" type="error">
                  <icon-material-symbols:delete-outline class="text-icon" />
                </NButton>
              </template>
              <template #default><span>确定删除该菜单项吗？</span></template>
            </NPopconfirm>
          </NSpace>
        </div>
      </div>
    </NCard>

    <!-- 菜单项编辑表单 -->
    <NCard v-if="editingItem" title="菜单项配置" :bordered="false" size="small">
      <NGrid :cols="2" :x-gap="16" :y-gap="16">
        <NGridItem>
          <NFormItem label="名称" path="name" required>
            <NInput
              v-model:value="editingItem.name"
              placeholder="请输入菜单名称"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="编码" path="code" required>
            <NInput
              v-model:value="editingItem.code"
              placeholder="请输入菜单编码"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="图标" path="icon">
            <NSelect
              v-model:value="editingItem.icon"
              :options="iconOptions"
              placeholder="请选择图标"
            >
              <template #option="{ option }">
                <NSpace>
                  <i :class="option.icon" />
                  <span>{{ option.label }}</span>
                </NSpace>
              </template>
            </NSelect>
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="操作类型" path="action">
            <NSelect
              v-model:value="editingItem.action"
              :options="actionOptions"
              placeholder="请选择操作类型"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem v-if="editingItem.action === 'link'">
          <NFormItem label="链接地址" path="url">
            <NInput
              v-model:value="editingItem.url"
              placeholder="请输入链接地址"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="排序号" path="orderNum">
            <NInputNumber
              v-model:value="editingItem.orderNum"
              :min="1"
              :max="999"
            />
          </NFormItem>
        </NGridItem>
      </NGrid>

      <NSpace justify="end" class="mt-16px">
        <NButton @click="cancelEdit">取消</NButton>
        <NButton type="primary" @click="saveMenuItem">保存</NButton>
      </NSpace>
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.context-menu-editor {
  .mb-16px {
    margin-bottom: 16px;
  }

  .mt-16px {
    margin-top: 16px;
  }

  .menu-list {
    display: flex;
    flex-direction: column;
    gap: 8px;

    .menu-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 16px;
      background: var(--n-color);
      border: 1px solid var(--n-border-color);
      border-radius: 6px;
      transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;

      &:hover {
        border-color: var(--primary-color);
        background: rgba(24, 144, 255, 0.05);
      }

      .menu-item-info {
        display: flex;
        align-items: center;
        gap: 12px;

        .menu-icon {
          font-size: 24px;
          color: var(--primary-color);
        }

        .menu-item-text {
          display: flex;
          flex-direction: column;
          gap: 4px;

          .menu-name {
            font-size: 14px;
            font-weight: 500;
            color: #333;
          }

          .menu-code {
            font-size: 12px;
            color: #999;
          }
        }
      }
    }
  }
}
</style>

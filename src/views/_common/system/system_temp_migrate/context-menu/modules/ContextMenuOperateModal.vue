<script setup lang="ts">
import { computed, ref, watch, shallowRef } from 'vue';
import { NButton, NCard, NDivider, NIcon, NSpace, NSelect, NInput, NForm, NFormItem, NPopconfirm } from 'naive-ui';

import { jsonClone } from '@sa/utils';
import { useBoolean, useLoading } from '@sa/hooks';
import {
  fetchCreateContextMenu,
  fetchGetContextMenuDetail,
  fetchGetContextMenuItems,
  fetchUpdateContextMenu
} from '@/service/api/system/context-menu';
import type { ContextMenu, ContextMenuItem, ContextMenuActionType } from '@/service/api/system/context-menu';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';
import ButtonIcon from '@/components/custom/button-icon.vue';
import SvgIcon from '@/components/custom/svg-icon.vue';

defineOptions({
  name: 'ContextMenuOperateModal'
});

interface Props {
  /** 操作类型 */
  operateType: NaiveUI.TableOperateType;
  /** 编辑行数据 */
  rowData?: ContextMenu | null;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'submitted'): void;
}

const emit = defineEmits<Emits>();

const visible = defineModel<boolean>('visible', {
  default: false
});

const { formRef, validate, restoreValidation } = useNaiveForm();
const { createRequiredRule } = useFormRules();

const title = computed(() => {
  const titles: Record<NaiveUI.TableOperateType, string> = {
    add: '新增右键菜单',
    edit: '编辑右键菜单'
  };
  return titles[props.operateType];
});

type Model = {
  name: string;
  code: string;
  description: string;
  status: number;
};

const model = ref<Model>(createDefaultModel());

function createDefaultModel(): Model {
  return {
    name: '',
    code: '',
    description: '',
    status: 0
  };
}

// 菜单栏列表
const menuItems = shallowRef<ContextMenuItem[]>([]);
const { loading: itemLoading, startLoading: startItemLoading, endLoading: endItemLoading } = useLoading();
const { bool: itemFormVisible, setTrue: openItemForm, setFalse: closeItemForm } = useBoolean();
const editingItem = shallowRef<ContextMenuItem | null>(null);

type RuleKey = Extract<keyof Model, 'name' | 'code'>;

const rules: Record<RuleKey, App.Global.FormRule> = {
  name: createRequiredRule('请输入菜单名称'),
  code: createRequiredRule('请输入菜单编码')
};

// 操作类型选项
const actionTypeOptions = [
  { label: '路由跳转', value: 'route' },
  { label: '外部链接', value: 'link' },
  { label: '自定义事件', value: 'event' },
  { label: '内部嵌套页面', value: 'iframe' }
];

function getActionTypeLabel(type: ContextMenuActionType): string {
  const option = actionTypeOptions.find(opt => opt.value === type);
  return option?.label || type;
}

function handleUpdateModelWhenEdit() {
  model.value = createDefaultModel();
  menuItems.value = [];

  if (props.operateType === 'edit' && props.rowData) {
    Object.assign(model.value, {
      name: props.rowData.name,
      code: props.rowData.code,
      description: props.rowData.description || '',
      status: props.rowData.status
    });
    // 加载菜单项
    loadMenuItems(props.rowData.id);
  }
}

async function loadMenuItems(menuId: number) {
  startItemLoading();
  const { data, error } = await fetchGetContextMenuItems(menuId);
  if (!error) {
    menuItems.value = data || [];
  }
  endItemLoading();
}

function closeDrawer() {
  visible.value = false;
}

function handleAddItem() {
  editingItem.value = null;
  openItemForm();
}

function handleEditItem(item: ContextMenuItem) {
  editingItem.value = item;
  openItemForm();
}

function handleDeleteItem(item: ContextMenuItem) {
  const index = menuItems.value.findIndex(i => i.id === item.id);
  if (index > -1) {
    menuItems.value.splice(index, 1);
  }
}

function handleItemSubmit(item: ContextMenuItem) {
  if (editingItem.value) {
    // 编辑模式
    const index = menuItems.value.findIndex(i => i.id === editingItem.value!.id);
    if (index > -1) {
      menuItems.value[index] = { ...item };
    }
  } else {
    // 新增模式
    const newItem: ContextMenuItem = {
      ...item,
      id: -(Date.now()),
      menuId: props.rowData?.id || 0,
      orderNum: menuItems.value.length + 1
    };
    menuItems.value.push(newItem);
  }
  closeItemForm();
}

async function handleSubmit() {
  await validate();

  const { name, code, description, status } = model.value;

  if (props.operateType === 'add') {
    const { error } = await fetchCreateContextMenu({ name, code, description, status });
    if (error) return;
    window.$message?.success('新增成功');
  }

  if (props.operateType === 'edit' && props.rowData) {
    const { error } = await fetchUpdateContextMenu(props.rowData.id, { name, code, description, status });
    if (error) return;
    window.$message?.success('更新成功');
  }

  closeDrawer();
  emit('submitted');
}

watch(visible, () => {
  if (visible.value) {
    handleUpdateModelWhenEdit();
    restoreValidation();
  }
});
</script>

<template>
  <NDrawer v-model:show="visible" :title="title" display-directive="show" :width="800" class="max-w-90%">
    <NDrawerContent :title="title" :native-scrollbar="false" closable>
      <NForm ref="formRef" :model="model" :rules="rules" label-placement="top">
        <NFormItem label="菜单名称" path="name">
          <NInput v-model:value="model.name" placeholder="请输入菜单名称" />
        </NFormItem>
        <NFormItem label="菜单编码" path="code">
          <NInput v-model:value="model.code" placeholder="请输入菜单编码" />
        </NFormItem>
        <NFormItem label="描述" path="description">
          <NInput
            v-model:value="model.description"
            type="textarea"
            :rows="3"
            placeholder="请输入描述信息"
          />
        </NFormItem>
        <NFormItem label="状态" path="status">
          <NSelect
            v-model:value="model.status"
            :options="[
              { label: '正常', value: 0 },
              { label: '禁用', value: 1 }
            ]"
            style="width: 200px"
          />
        </NFormItem>
      </NForm>

      <NDivider />

      <!-- 菜单栏列表 -->
      <div class="mb-16px">
        <div class="flex items-center justify-between mb-12px">
          <span class="text-16px font-500">菜单栏列表</span>
          <NButton type="primary" size="small" @click="handleAddItem">
            <template #icon>
              <n-icon aria-hidden="true"><i class="i-material-symbols-add" /></n-icon>
            </template>
            添加菜单项
          </NButton>
        </div>

        <NSpin :show="itemLoading">
          <div v-if="menuItems.length === 0" class="py-24px text-center text-gray-500">
            暂无菜单项，请点击添加按钮添加
          </div>
          <div v-else class="menu-items-container">
            <NCard
              v-for="(item, index) in menuItems"
              :key="item.id"
              size="small"
              class="mb-8px"
              :bordered="true"
            >
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-12px flex-1 overflow-hidden">
                  <div class="flex items-center justify-center w-32px h-32px bg-gray-100 rounded">
                    <SvgIcon :icon="item.icon || 'material-symbols:radio-button-unchecked'" class="text-18px" />
                  </div>
                  <div class="flex-1 overflow-hidden">
                    <div class="font-500 truncate">{{ item.name }}</div>
                    <div class="text-12px text-gray-500 flex items-center gap-8px">
                      <NTag size="small" :bordered="false">
                        {{ getActionTypeLabel(item.actionType) }}
                      </NTag>
                      <span class="truncate">{{ item.actionValue || '-' }}</span>
                    </div>
                  </div>
                </div>
                <NSpace :size="8">
                  <ButtonIcon
                    text
                    type="primary"
                    icon="material-symbols:drive-file-rename-outline-outline"
                    tooltipContent="编辑"
                    @click="handleEditItem(item)"
                  />
                  <NPopconfirm @positive-click="handleDeleteItem(item)"><ButtonIcon
  text
  type="error"
  icon="material-symbols:delete-outline"
  tooltipContent="删除"
/>
                    确定要删除该菜单项吗？
                  </NPopconfirm>
                </NSpace>
              </div>
            </NCard>
          </div>
        </NSpin>
      </div>

      <template #footer>
        <NSpace :size="16">
          <NButton @click="closeDrawer">取消</NButton>
          <NButton type="primary" @click="handleSubmit">确认</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>

  <!-- 菜单项表单弹窗 -->
  <ContextMenuItemForm
    v-model:visible="itemFormVisible"
    :row-data="editingItem"
    @submitted="handleItemSubmit"
  />
</template>

<style scoped lang="scss">
.menu-items-container {
  max-height: 400px;
  overflow-y: auto;
}
</style>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NForm, NFormItem, NInput, NSelect, NInputNumber, NSpace } from 'naive-ui';

import type { ContextMenuItem, ContextMenuActionType } from '@/service/api/system/context-menu';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';

defineOptions({
  name: 'ContextMenuItemForm'
});

interface Props {
  /** 编辑行数据 */
  rowData?: ContextMenuItem | null;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'submitted', item: ContextMenuItem): void;
}

const emit = defineEmits<Emits>();

const visible = defineModel<boolean>('visible', {
  default: false
});

const { formRef, validate, restoreValidation } = useNaiveForm();
const { createRequiredRule } = useFormRules();

const title = computed(() => {
  return props.rowData ? '编辑菜单项' : '新增菜单项';
});

// 操作类型选项
const actionTypeOptions = [
  { label: '路由跳转 (route)', value: 'route' },
  { label: '外部链接 (link)', value: 'link' },
  { label: '自定义事件 (event)', value: 'event' },
  { label: '内部嵌套页面 (iframe)', value: 'iframe' }
];

// 图标预设选项
const iconOptions = [
  { label: '无图标', value: '' },
  { label: '添加', value: 'material-symbols:add' },
  { label: '编辑', value: 'material-symbols:edit' },
  { label: '删除', value: 'material-symbols:delete' },
  { label: '查看', value: 'material-symbols:visibility' },
  { label: '刷新', value: 'material-symbols:refresh' },
  { label: '导出', value: 'material-symbols:download' },
  { label: '复制', value: 'material-symbols:content-copy' },
  { label: '打印', value: 'material-symbols:print' },
  { label: '设置', value: 'material-symbols:settings' },
  { label: '帮助', value: 'material-symbols:help' }
];

type Model = {
  name: string;
  icon: string;
  actionType: ContextMenuActionType;
  actionValue: string;
  orderNum: number;
  status: number;
};

const model = ref<Model>(createDefaultModel());

function createDefaultModel(): Model {
  return {
    name: '',
    icon: '',
    actionType: 'route',
    actionValue: '',
    orderNum: 1,
    status: 0
  };
}

type RuleKey = Extract<keyof Model, 'name' | 'actionType'>;

const rules: Record<RuleKey, App.Global.FormRule> = {
  name: createRequiredRule('请输入菜单项名称'),
  actionType: createRequiredRule('请选择操作类型')
};

function getActionTypePlaceholder(type: ContextMenuActionType): string {
  const placeholders: Record<ContextMenuActionType, string> = {
    route: '请输入路由路径，如：/system/user',
    link: '请输入外部链接地址，如：https://example.com',
    event: '请输入事件名称，如：handleRefresh',
    iframe: '请输入内嵌页面地址，如：/dashboard/analysis'
  };
  return placeholders[type];
}

function handleUpdateModelWhenEdit() {
  model.value = createDefaultModel();

  if (props.rowData) {
    Object.assign(model.value, {
      name: props.rowData.name,
      icon: props.rowData.icon || '',
      actionType: props.rowData.actionType,
      actionValue: props.rowData.actionValue || '',
      orderNum: props.rowData.orderNum,
      status: props.rowData.status
    });
  }
}

function handleClose() {
  visible.value = false;
}

function handleSubmit() {
  validate().then(() => {
    const item: ContextMenuItem = {
      ...model.value,
      id: props.rowData?.id,
      menuId: props.rowData?.menuId || 0
    };
    emit('submitted', item);
    handleClose();
  });
}

watch(visible, () => {
  if (visible.value) {
    handleUpdateModelWhenEdit();
    restoreValidation();
  }
});
</script>

<template>
  <NDrawer v-model:show="visible" :title="title" display-directive="show" :width="500" class="max-w-90%">
    <NDrawerContent :title="title" :native-scrollbar="false" closable>
      <NForm ref="formRef" :model="model" :rules="rules" label-placement="top">
        <NFormItem label="菜单项名称" path="name">
          <NInput v-model:value="model.name" placeholder="请输入菜单项名称" />
        </NFormItem>

        <NFormItem label="图标" path="icon">
          <NSelect
            v-model:value="model.icon"
            :options="iconOptions"
            placeholder="请选择图标"
            clearable
            filterable
          />
        </NFormItem>

        <NFormItem label="操作类型" path="actionType">
          <NSelect
            v-model:value="model.actionType"
            :options="actionTypeOptions"
            placeholder="请选择操作类型"
          />
        </NFormItem>

        <NFormItem label="操作值" path="actionValue">
          <NInput
            v-model:value="model.actionValue"
            :placeholder="getActionTypePlaceholder(model.actionType)"
          />
        </NFormItem>

        <NFormItem label="排序号" path="orderNum">
          <NInputNumber v-model:value="model.orderNum" :min="1" :max="9999" style="width: 100%" />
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

      <template #footer>
        <NSpace :size="16">
          <NButton @click="handleClose">取消</NButton>
          <NButton type="primary" @click="handleSubmit">确认</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped lang="scss"></style>

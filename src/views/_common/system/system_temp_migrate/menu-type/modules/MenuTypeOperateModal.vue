<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NDrawer, NDrawerContent, NForm, NFormItem, NInput, NButton, NSpace, NSpin, NSelect, NInputNumber, NColorPicker } from 'naive-ui';

import { fetchAddMenuType, fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import { useNaiveForm } from '@/hooks/common/form';
import { $t } from '@/locales';

defineOptions({
  name: 'MenuTypeOperateModal'
});

interface Props {
  visible: boolean;
  operateType: NaiveUI.TableOperateType;
  editingId: string | number | null;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'submitted'): void;
  (e: 'close'): void;
}

const emit = defineEmits<Emits>();

const { formRef, validate, restoreValidation } = useNaiveForm();

// 本地显示状态
const show = ref(props.visible);

// 监听外部 visible 变化
watch(() => props.visible, (val) => {
  show.value = val;
});

// 双向绑定更新
watch(show, (val) => {
  emit('update:visible', val);
});

const loading = ref(false);
const title = computed(() => {
  return props.operateType === 'add' ? '新增菜单类型' : '编辑菜单类型';
});

// 抽屉宽度 - 页面宽度的80%
const drawerWidth = computed(() => {
  return `${Math.round(window.innerWidth * 0.8)}px`;
});

// 表单模型
const model = ref<Record<string, any>>(createDefaultModel());

function createDefaultModel() {
  return {
    name: '',
    sort: 0,
    choose: 0,
    subNameOne: '',
    subNameTwo: '',
    subNameThree: '',
    color: '',
    more: '0',
    sortOrder: 0
  };
}

// 预定义颜色
const predefineColors = [
  '#ff4500', '#ff8c00', '#ffd700', '#90ee90',
  '#1e90ff', '#c71585', '#e6c200', '#008b8b'
];

// 加载详情
async function loadData() {
  if (props.operateType === 'edit' && props.editingId) {
    loading.value = true;
    try {
      const res = await fetchGetMenuTypeList({ id: props.editingId });
      const list = Array.isArray(res) ? res : (res?.data || []);
      const item = list.find((row: any) => row.id === props.editingId || row.menuTypeId === props.editingId);
      if (item) {
        model.value = {
          id: item.id || item.menuTypeId,
          name: item.name || '',
          sort: item.sort || 0,
          choose: item.choose || 0,
          subNameOne: item.subNameOne || '',
          subNameTwo: item.subNameTwo || '',
          subNameThree: item.subTre || '',
          color: item.color || '',
          more: item.more || '0',
          sortOrder: item.sortOrder || item.sort || 0
        };
      }
    } catch (e) {
      console.error('加载菜单类型详情失败:', e);
    } finally {
      loading.value = false;
    }
  }
}

function handleUpdateModelWhenEdit() {
  model.value = createDefaultModel();
  if (props.operateType === 'edit' && props.editingId) {
    loadData();
  }
}

function closeModal() {
  emit('close');
  show.value = false;
}

async function handleSubmit() {
  try {
    await validate();
  } catch {
    return;
  }

  loading.value = true;
  try {
    const submitData: Record<string, any> = {
      ...model.value
    };

    if (props.operateType === 'edit' && props.editingId) {
      submitData.id = props.editingId;
    }

    const res = await fetchAddMenuType(submitData as any);

    // 兼容新旧成功码
    const isSuccess = !res?.code || res?.code === '0' || res?.code === 0;
    if (isSuccess) {
      window.$message?.success(props.operateType === 'add' ? '新增成功' : '修改成功');
      emit('submitted');
      closeModal();
    } else {
      window.$message?.error(res?.message || (props.operateType === 'add' ? '新增失败' : '修改失败'));
    }
  } catch (e: any) {
    window.$message?.error(e?.message || (props.operateType === 'add' ? '新增失败' : '修改失败'));
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.visible,
  val => {
    if (val) {
      handleUpdateModelWhenEdit();
      restoreValidation();
    }
  }
);
</script>

<template>
  <NDrawer v-model:show="show" :title="title" display-directive="show" :width="drawerWidth" class="max-w-90%">
    <NDrawerContent :title="title" :native-scrollbar="false" closable>
      <NSpin :show="loading">
        <NForm
          ref="formRef"
          label-placement="left"
          label-width="120"
          :model="model"
        >
          <NFormItem label="菜单名称" path="name">
            <NInput
              v-model:value="model.name"
              placeholder="请输入菜单名称"
              style="width: 300px"
            />
          </NFormItem>

          <NFormItem label="排序">
            <NInputNumber
              v-model:value="model.sort"
              :min="0"
              :max="9999"
              style="width: 200px"
            />
          </NFormItem>

          <NFormItem label="是否默认">
            <NSelect
              v-model:value="model.choose"
              :options="[
                { label: '否', value: 0 },
                { label: '是', value: 1 }
              ]"
              style="width: 200px"
            />
          </NFormItem>

          <NFormItem label="副名称1">
            <NInput
              v-model:value="model.subNameOne"
              placeholder="请输入副名称1"
              style="width: 300px"
            />
          </NFormItem>

          <NFormItem label="副名称2">
            <NInput
              v-model:value="model.subNameTwo"
              placeholder="请输入副名称2"
              style="width: 300px"
            />
          </NFormItem>

          <NFormItem label="副名称3">
            <NInput
              v-model:value="model.subNameThree"
              placeholder="请输入副名称3"
              style="width: 300px"
            />
          </NFormItem>

          <NFormItem label="颜色">
            <NColorPicker
              v-model:value="model.color"
              :swatches="predefineColors"
              :show-alpha="true"
              :modes="['hex', 'rgb', 'hsl']"
              size="small"
            />
          </NFormItem>

          <NFormItem label="更多设置">
            <NSelect
              v-model:value="model.more"
              :options="[
                { label: '否', value: '0' },
                { label: '是', value: '1' }
              ]"
              style="width: 200px"
            />
          </NFormItem>
        </NForm>
      </NSpin>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="closeModal">取消</NButton>
          <NButton type="primary" :loading="loading" @click="handleSubmit">
            确定
          </NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { jsonClone } from '@sa/utils';
import {
  type AppClassify,
  type AppClassifyOperateParams,
  fetchCheckBusinessTypeUnique,
  fetchCreateAppClassify,
  fetchGetAppClassify,
  fetchGetBusinessTypeList,
  fetchUpdateAppClassify
} from '@/service/api/app-classify';
import { useAppStore } from '@/store/modules/app';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';
import IconSelector from '@/components/selector/IconSelector.vue';
import BusinessTypeSelector from '@/views/_business/hhy/hhy/centre/components/BusinessTypeSelector.vue';
import { $t } from '@/locales';

const props = defineProps<Props>();

const emit = defineEmits<Emits>();

defineOptions({
  name: 'ClassifyForm'
});

interface Props {
  visible: boolean;
  editingId: CommonType.IdType | null;
  editingData: AppClassify | null;
  treeData: AppClassify[];
}

interface Emits {
  (e: 'submitted'): void;
  (e: 'close'): void;
  (e: 'update:visible', value: boolean): void;
}

const { formRef, validate, restoreValidation } = useNaiveForm();
const { createRequiredRule } = useFormRules();
const appStore = useAppStore();

const loading = ref(false);

/** 翻译函数：中文模式返回第一个参数，英文模式返回第二个参数 */
function tr(zh: string, en: string) {
  return !appStore.locale || appStore.locale === 'zh-CN' ? zh : en;
}

const title = computed(() => {
  return props.editingId ? tr('编辑分类', 'Edit Classify') : tr('新增分类', 'Add Classify');
});

type Model = AppClassifyOperateParams;

const model = ref<Model>(createDefaultModel());

function createDefaultModel(): Model {
  return {
    name: '',
    classifyName: '',
    classifyCode: '',
    icon: '',
    backgroundColor: '#ffffff',
    sort: 0,
    status: 0,
    remark: '',
    parentId: 0,
    type: '',
    businessType: ''
  };
}

type RuleKey = Extract<keyof Model, 'name'>;

const rules: Record<RuleKey, App.Global.FormRule> = {
  name: createRequiredRule(tr('分类名称', 'Name'))
};

/** 预设图标列表 */
const iconList = [
  'material-symbols:folder-outline',
  'material-symbols:star-outline',
  'material-symbols:apps',
  'material-symbols:dashboard-outline',
  'material-symbols:settings-outline',
  'material-symbols:person-outline',
  'material-symbols:description-outline',
  'material-symbols:work-outline',
  'material-symbols:calendar-today-outline',
  'material-symbols:notifications-outline',
  'material-symbols:chat-bubble-outline',
  'material-symbols:mail-outline',
  'material-symbols:cloud-outline',
  'material-symbols:storage-outline',
  'material-symbols:build-outline',
  'material-symbols:inventory-2-outline',
  'material-symbols:home-outline',
  'material-symbols:business-outline',
  'material-symbols:analytics-outline',
  'material-symbols:support-outline',
  'material-symbols:security-outline',
  'material-symbols:palette-outline',
  'material-symbols:schedule-outline',
  'material-symbols:task-outline'
];

const selectedIcon = ref('');
const iconSelectorVisible = ref(false);

/** 业务类型选项 */
const businessTypeOptions = ref<{ label: string; value: string }[]>([]);

/** 业务类型选择器抽屉可见性 */
const businessTypeDrawerVisible = ref(false);

/** 加载业务类型列表 */
async function loadBusinessTypes() {
  try {
    const { data } = await fetchGetBusinessTypeList();
    if (data) {
      businessTypeOptions.value = data.map((item: any) => ({
        label: item.name,
        value: item.code
      }));
    }
  } catch (err) {
    console.error('Failed to load business types:', err);
  }
}

function selectIcon(icon: string) {
  selectedIcon.value = icon;
  model.value.icon = icon;
}

function handleIconConfirm(icon: { image: string }) {
  selectedIcon.value = icon.image;
  model.value.icon = icon.image;
  iconSelectorVisible.value = false;
}

async function loadData() {
  // 优先使用 editingData（直接从列表传入，避免大数字精度丢失）
  if (props.editingData) {
    const data = props.editingData;
    model.value = jsonClone({
      id: data.id != null ? String(data.id) : undefined,
      name: data.name || (data as any).classifyName,
      classifyName: data.name || (data as any).classifyName,
      classifyCode: (data as any).classifyCode || data.code || '',
      icon: data.icon || '',
      backgroundColor: data.backgroundColor || '#ffffff',
      sort: Number(data.sort) || 0,
      status: Number(data.status) ?? 1,
      remark: data.remark || '',
      parentId: Number(data.parentId) || 0,
      type: (data as any).type || '',
      businessType: (data as any).businessType || ''
    });
    selectedIcon.value = data.icon || '';
    return;
  }

  // 兜底：从 API 获取
  if (props.editingId) {
    const idToFetch = Number(props.editingId);
    loading.value = true;
    try {
      const { data, error } = await fetchGetAppClassify(idToFetch);
      if (data) {
        model.value = jsonClone({
          id: data.id != null ? String(data.id) : undefined,
          name: data.name || (data as any).classifyName,
          classifyName: data.name || (data as any).classifyName,
          classifyCode: (data as any).classifyCode || data.code || '',
          icon: data.icon,
          backgroundColor: data.backgroundColor,
          sort: Number(data.sort) || 0,
          status: Number(data.status) || 0,
          remark: data.remark,
          parentId: Number(data.parentId) || 0,
          type: (data as any).type || '',
          businessType: (data as any).businessType || ''
        });
        selectedIcon.value = data.icon || '';
      }
    } finally {
      loading.value = false;
    }
  }
}

function handleUpdateModelWhenEdit() {
  model.value = createDefaultModel();
  selectedIcon.value = '';
  if (props.editingId) {
    loadData();
  } else if (props.editingData?.parentId) {
    model.value.parentId = props.editingData.parentId;
  }
}

function closeModal() {
  emit('update:visible', false);
  emit('close');
}

async function handleSubmit() {
  await validate();

  loading.value = true;
  try {
    const { name, ...rest } = model.value;

    // 如果是一级分类（parentId 为 0 或 null），检查业务类型是否重复
    const isTopLevel = !rest.parentId || rest.parentId === 0;
    if (isTopLevel && rest.businessType) {
      const { data: isUnique } = await fetchCheckBusinessTypeUnique(rest.businessType, rest.id as number);
      if (!isUnique) {
        window.$message?.error('该业务类型已存在，一级分类的业务类型不能重复');
        return;
      }
    }

    // 保持 id 原样（字符串）传给后端，后端 @JsonDeserialize 会正确转为 Long
    const submitData: AppClassifyOperateParams = {
      ...rest,
      classifyName: model.value.name,
      id: rest.id != null ? String(rest.id) : undefined
    };

    if (props.editingId) {
      const { error } = await fetchUpdateAppClassify(submitData);
      if (error) return;
      window.$message?.success($t('common.updateSuccess'));
    } else {
      const { error } = await fetchCreateAppClassify(submitData);
      if (error) return;
      window.$message?.success($t('common.addSuccess'));
    }
    closeModal();
    emit('submitted');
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

onMounted(() => {
  loadBusinessTypes();
});
</script>

<template>
  <NDrawer
    :show="visible"
    :title="title"
    display-directive="show"
    :width="640"
    class="max-w-90%"
    @update:show="emit('update:visible', $event)"
  >
    <NDrawerContent :title="title" :native-scrollbar="false" closable>
      <NSpin :show="loading">
        <NForm ref="formRef" :model="model" :rules="rules" label-placement="left" label-width="100">
          <NFormItem :label="tr('上级分类', 'Parent Classify')" path="parentId">
            <NTreeSelect
              v-model:value="model.parentId"
              :options="treeData"
              :placeholder="tr('请选择上级分类', 'Please select parent classify')"
              clearable
              filterable
              key-field="id"
              label-field="name"
              children-field="children"
            />
          </NFormItem>

          <NFormItem :label="tr('分类名称', 'Name')" path="name">
            <NInput v-model:value="model.name" :placeholder="tr('请输入分类名称', 'Please enter classify name')" />
          </NFormItem>

          <NFormItem :label="tr('排序', 'Sort')" path="sort">
            <NInputNumber v-model:value="model.sort" :min="0" :max="9999" class="w-full" />
          </NFormItem>

          <NFormItem :label="tr('状态', 'Status')" path="status">
            <NRadioGroup v-model:value="model.status">
              <NRadio :value="0">{{ $t('dict.sys_normal_disable.normal') }}</NRadio>
              <NRadio :value="1">{{ $t('dict.sys_normal_disable.disable') }}</NRadio>
            </NRadioGroup>
          </NFormItem>

          <NFormItem :label="tr('业务类型', 'Business Type')" path="businessType">
            <NSelect
              v-model:value="model.businessType"
              :options="businessTypeOptions"
              :placeholder="tr('请选择业务类型', 'Please select business type')"
              clearable
              filterable
            >
              <template #action>
                <NButton text type="primary" @click="businessTypeDrawerVisible = true">
                  {{ $t('common.manage') }}
                </NButton>
              </template>
            </NSelect>
          </NFormItem>

          <NFormItem :label="$t('page.common.remark')" path="remark">
            <NInput
              v-model:value="model.remark"
              type="textarea"
              :rows="3"
              :placeholder="$t('page.common.remarkPlaceholder')"
            />
          </NFormItem>
        </NForm>
      </NSpin>

      <template #footer>
        <NSpace :size="16" justify="end">
          <NButton @click="closeModal">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" :loading="loading" @click="handleSubmit">{{ $t('common.confirm') }}</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>

  <IconSelector
    v-model:visible="iconSelectorVisible"
    @confirm="handleIconConfirm"
    @cancel="iconSelectorVisible = false"
  />

  <BusinessTypeSelector v-model:visible="businessTypeDrawerVisible" />
</template>

<style scoped lang="scss">
.icon-selector {
  width: 100%;

  .icon-preview {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 60px;
    border: 1px dashed var(--n-border-color);
    border-radius: 4px;
    margin-bottom: 12px;
    background: var(--n-color);
    cursor: pointer;
    transition:
      transform 0.2s,
      opacity 0.2s,
      background-color 0.2s,
      border-color 0.2s,
      color 0.2s,
      box-shadow 0.2s;

    &:hover {
      border-color: var(--n-primary-color);
    }
  }

  .icon-list {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    gap: 8px;
    margin-bottom: 12px;

    .icon-item {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 36px;
      border: 1px solid var(--n-border-color);
      border-radius: 4px;
      cursor: pointer;
      transition:
        transform 0.2s,
        opacity 0.2s,
        background-color 0.2s,
        border-color 0.2s,
        color 0.2s,
        box-shadow 0.2s;

      &:hover {
        border-color: var(--n-primary-color);
        background: var(--n-primary-color-hover);
      }

      &.active {
        border-color: var(--n-primary-color);
        background: var(--n-primary-color-suppl);
        color: var(--n-primary-color);
      }
    }
  }

  .icon-actions {
    display: flex;
    justify-content: flex-end;
  }
}
</style>

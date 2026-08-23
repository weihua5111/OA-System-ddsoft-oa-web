<script setup lang="tsx">
import { computed, ref, watch } from 'vue';
import { jsonClone } from '@sa/utils';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import type { DictionaryItem } from '../api';
import DictTypeSelect from './DictTypeSelect.vue';

defineOptions({
  name: 'DictDataModal'
});

type OperateType = 'add' | 'edit';

interface Props {
  visible: boolean;
  operateType: OperateType;
  rowData?: DictionaryItem | null;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'update:visible', visible: boolean): void;
  (e: 'submitted'): void;
}

const emit = defineEmits<Emits>();

const { formRef, validate, restoreValidation } = useNaiveForm();
const { createRequiredRule } = useFormRules();

// 抽屉宽度 - 页面宽度的80%
const drawerWidth = computed(() => {
  return `${Math.round(window.innerWidth * 0.8)}px`;
});

const title = computed(() => {
  return props.operateType === 'add'
    ? $t('page.tools.dictionary.addDict')
    : $t('page.tools.dictionary.editDict');
});

type Model = Partial<DictionaryItem>;

const model = ref<Model>(createDefaultModel());

function createDefaultModel(): Model {
  return {
    name: '',
    value: '',
    type: '',
    picture: '',
    description: '',
    sort: 0
  };
}

type RuleKey = Extract<keyof Model, 'name' | 'value' | 'type'>;

const rules: Record<RuleKey, App.Global.FormRule> = {
  name: createRequiredRule($t('page.tools.dictionary.form.name.required')),
  value: createRequiredRule($t('page.tools.dictionary.form.value.required')),
  type: createRequiredRule($t('page.tools.dictionary.form.type.required'))
};

function handleUpdateModelWhenEdit() {
  model.value = createDefaultModel();

  if (props.operateType === 'edit' && props.rowData) {
    Object.assign(model.value, jsonClone(props.rowData));
  }
}

function closeModal() {
  emit('update:visible', false);
}

async function handleSubmit() {
  await validate();

  const { error } = props.operateType === 'add'
    ? await import('../api').then(m => m.fetchCreateDictionary(model.value))
    : await import('../api').then(m => m.fetchUpdateDictionary(model.value));

  if (error) return;

  window.$message?.success(
    props.operateType === 'add'
      ? $t('common.addSuccess')
      : $t('common.updateSuccess')
  );

  closeModal();
  emit('submitted');
}

watch(
  () => props.visible,
  newVal => {
    if (newVal) {
      handleUpdateModelWhenEdit();
      restoreValidation();
    }
  }
);

function handleSelectType(type: string) {
  model.value.type = type;
}
</script>

<template>
  <NDrawer :show="visible" :title="title" display-directive="show" :width="drawerWidth" class="max-w-90%" @update:show="(val: boolean) => emit('update:visible', val)">
    <NDrawerContent :title="title" :native-scrollbar="false" closable>
      <NForm ref="formRef" :model="model" :rules="rules" label-placement="top">
        <NFormItem :label="$t('page.tools.dictionary.type')" path="type">
          <DictTypeSelect
            :model-value="model.type"
            @update:model-value="handleSelectType"
          />
        </NFormItem>
        <NFormItem :label="$t('page.tools.dictionary.name')" path="name">
          <NInput
            v-model:value="model.name"
            :placeholder="$t('page.tools.dictionary.form.name.required')"
          />
        </NFormItem>
        <NFormItem :label="$t('page.tools.dictionary.value')" path="value">
          <NInput
            v-model:value="model.value"
            :placeholder="$t('page.tools.dictionary.form.value.required')"
          />
        </NFormItem>
        <NFormItem :label="$t('page.tools.dictionary.picture')" path="picture">
          <NInput
            v-model:value="model.picture"
            :placeholder="$t('page.tools.dictionary.form.picture.placeholder')"
          />
        </NFormItem>
        <NFormItem :label="$t('page.tools.dictionary.description')" path="description">
          <NInput
            v-model:value="model.description"
            type="textarea"
            :rows="3"
            :placeholder="$t('page.tools.dictionary.form.description.placeholder')"
          />
        </NFormItem>
        <NFormItem :label="$t('page.tools.dictionary.sort')" path="sort">
          <NInputNumber v-model:value="model.sort" :min="0" class="w-full" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace :size="16">
          <NButton @click="closeModal">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" @click="handleSubmit">{{ $t('common.confirm') }}</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped></style>

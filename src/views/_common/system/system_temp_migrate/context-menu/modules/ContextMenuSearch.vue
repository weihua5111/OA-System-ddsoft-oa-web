<script setup lang="ts">
import { ref, toRaw } from 'vue';
import { jsonClone } from '@sa/utils';
import { useNaiveForm } from '@/hooks/common/form';
import { $t } from '@/locales';

defineOptions({
  name: 'ContextMenuSearch'
});

interface Emits {
  (e: 'search'): void;
  (e: 'reset'): void;
}

const emit = defineEmits<Emits>();

const { formRef, validate, restoreValidation } = useNaiveForm();

const model = defineModel<Api.System.ContextMenuSearchParams>('model', { required: true });

const defaultModel = jsonClone(toRaw(model.value));

async function reset() {
  await restoreValidation();
  Object.assign(model.value, defaultModel);
  emit('reset');
}

async function search() {
  await validate();
  emit('search');
}
</script>

<template>
  <NCard :bordered="false" size="small" class="card-wrapper">
    <NCollapse>
      <NCollapseItem :title="$t('common.search')" name="context-menu-search">
        <NForm ref="formRef" :model="model" label-placement="left" :label-width="80">
          <NGrid responsive="screen" item-responsive>
            <NFormItemGi span="24 s:12 m:6" label="菜单名称" path="name" class="pr-24px">
              <NInput v-model:value="model.name" :placeholder="$t('page.contextMenu.form.name.required')" clearable />
            </NFormItemGi>
            <NFormItemGi span="24 s:12 m:6" label="菜单缂栫爜" path="code" class="pr-24px">
              <NInput v-model:value="model.code" :placeholder="$t('page.contextMenu.form.code.required')" clearable />
            </NFormItemGi>
            <NFormItemGi span="24 s:12 m:6" label="状态" path="status" class="pr-24px">
              <NSelect
                v-model:value="model.status"
                :placeholder="$t('page.contextMenu.form.status.required')"
                :options="[
                  { label: '姝ｅ父', value: 0 },
                  { label: '鍋滅敤', value: 1 }
                ]"
                clearable
              />
            </NFormItemGi>
            <NFormItemGi span="24" class="pr-24px">
              <NSpace class="w-full" justify="end">
                <NButton @click="reset">
                  <template #icon>
                    <n-icon aria-hidden="true"><i class="i-ic-round-refresh" /></n-icon>
                  </template>
                  {{ $t('common.reset') }}
                </NButton>
                <NButton type="primary" ghost @click="search">
                  <template #icon>
                    <n-icon aria-hidden="true"><i class="i-ic-round-search" /></n-icon>
                  </template>
                  {{ $t('common.search') }}
                </NButton>
              </NSpace>
            </NFormItemGi>
          </NGrid>
        </NForm>
      </NCollapseItem>
    </NCollapse>
  </NCard>
</template>

<style scoped></style>

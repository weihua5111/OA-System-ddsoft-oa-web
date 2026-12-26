<script setup lang="ts">
import { toRaw } from 'vue';
import { jsonClone } from '@sa/utils';
import type { TenantSearchParams } from '@/service/api/system/types';
import { useNaiveForm } from '@/hooks/common/form';
import { $t } from '@/locales';

const emit = defineEmits<Emits>();

defineOptions({
  name: 'TenantSearch'
});

interface Emits {
  (e: 'search'): void;
}

const { formRef, validate, restoreValidation } = useNaiveForm();

// 与列表页搜索模型保持一致：控件清空使用 null
type TenantSearchModel = Omit<
  TenantSearchParams,
  'companyName' | 'contactUserName' | 'contactPhone' | 'status'
> & {
  tenantId?: string | null;
  companyName?: string | null;
  contactUserName?: string | null;
  contactPhone?: string | null;
  status?: string | null;
};

const model = defineModel<TenantSearchModel>('model', { required: true });

const defaultModel = jsonClone(toRaw(model.value));

function resetModel() {
  Object.assign(model.value, defaultModel);
}

async function reset() {
  await restoreValidation();
  resetModel();
  emit('search');
}

async function search() {
  await validate();
  emit('search');
}
</script>

<template>
  <NCard :bordered="false" size="small" class="card-wrapper">
    <NCollapse>
      <NCollapseItem :title="$t('common.search')" name="user-search">
        <NForm ref="formRef" :model="model" label-placement="left" :label-width="80">
          <NGrid responsive="screen" item-responsive>
            <NFormItemGi span="24 s:12 m:6" label="租户编号" path="tenantId" class="pr-24px">
              <NInput v-model:value="model.tenantId" placeholder="请输入租户编号" />
            </NFormItemGi>
            <NFormItemGi span="24 s:12 m:6" label="联系人" path="contactUserName" class="pr-24px">
              <NInput v-model:value="model.contactUserName" placeholder="请输入联系人" />
            </NFormItemGi>
            <NFormItemGi span="24 s:12 m:6" label="联系电话" path="contactPhone" class="pr-24px">
              <NInput v-model:value="model.contactPhone" placeholder="请输入联系电话" />
            </NFormItemGi>
            <NFormItemGi span="24 s:12 m:6" label="企业名称" path="companyName" class="pr-24px">
              <NInput v-model:value="model.companyName" placeholder="请输入企业名称" />
            </NFormItemGi>
            <NFormItemGi span="24" class="pr-24px">
              <NSpace class="w-full" justify="end">
                <NButton @click="reset">
                  <template #icon>
                    <NIcon aria-hidden="true"><i class="i-ic-round-refresh" /></NIcon>
                  </template>
                  {{ $t('common.reset') }}
                </NButton>
                <NButton type="primary" ghost @click="search">
                  <template #icon>
                    <NIcon aria-hidden="true"><i class="i-ic-round-search" /></NIcon>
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

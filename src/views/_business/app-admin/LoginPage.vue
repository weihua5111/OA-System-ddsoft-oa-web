<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCheckbox,
  NColorPicker,
  NForm,
  NFormItem,
  NInput,
  NInputGroup,
  NModal,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  useMessage
} from 'naive-ui';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  systemId: ''
});

const emit = defineEmits<Emits>();

defineOptions({
  name: 'LoginPageModal'
});

interface Props {
  visible: boolean;
  systemId?: string;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'submitted'): void;
}

const message = useMessage();

const formData = reactive({
  accountFlag: true,
  mobileFlag: false,
  wxLogin: false,
  sort: 0,
  bgColor: '#667eea',
  bgGradient: true,
  logoUrl: '',
  title: ''
});

const bgColorOptions = [
  { label: 'Purple Gradient', value: '#667eea', color: '#667eea' },
  { label: 'Blue Gradient', value: '#2196f3', color: '#2196f3' },
  { label: 'Green Gradient', value: '#4caf50', color: '#4caf50' },
  { label: 'Orange Gradient', value: '#ff9800', color: '#ff9800' },
  { label: 'Red Gradient', value: '#f44336', color: '#f44336' }
];

const layoutOptions = [
  { label: $t('page.appAdmin.style1'), value: 0 },
  { label: $t('page.appAdmin.style2'), value: 1 },
  { label: $t('page.appAdmin.style3'), value: 2 },
  { label: $t('page.appAdmin.style4'), value: 3 },
  { label: $t('page.appAdmin.style5'), value: 4 }
];

function handleSubmit() {
  emit('submitted');
  emit('update:visible', false);
}

function handleCancel() {
  emit('update:visible', false);
}

function handlePreview() {
  message.info($t('page.appAdmin.previewInNewTab'));
  window.open(`/app-admin/preview?id=${props.systemId}`, '_blank');
}

watch(
  () => props.visible,
  visible => {
    if (visible) {
      // Load existing config
    }
  },
  { immediate: true }
);
</script>

<template>
  <NModal
    preset="card"
    :show="visible"
    :mask-closable="false"
    :closable="true"
    :title="$t('page.appAdmin.loginPageSettings')"
    :style="{ width: '700px' }"
    :trap-focus="true"
    @update:show="val => emit('update:visible', val)"
  >
    <NForm :model="formData" label-placement="left" label-width="120" class="pt-16px">
      <NFormItem :label="$t('page.appAdmin.loginTitle')">
        <NInput v-model:value="formData.title" :placeholder="$t('page.appAdmin.loginTitlePlaceholder')" />
      </NFormItem>

      <NFormItem :label="$t('page.appAdmin.loginLogo')">
        <NInput v-model:value="formData.logoUrl" :placeholder="$t('page.appAdmin.loginLogoPlaceholder')" />
      </NFormItem>

      <NFormItem :label="$t('page.appAdmin.backgroundColor')">
        <NSpace>
          <NColorPicker v-model:value="formData.bgColor" :swatches="bgColorOptions.map(o => o.color)" />
          <NSwitch v-model:value="formData.bgGradient" />
          <span>{{ $t('page.appAdmin.gradient') }}</span>
        </NSpace>
      </NFormItem>

      <NFormItem :label="$t('page.appAdmin.loginStyle')">
        <NSelect v-model:value="formData.sort" :options="layoutOptions" />
      </NFormItem>

      <NFormItem :label="$t('page.appAdmin.accountLogin')">
        <NSwitch v-model:value="formData.accountFlag" />
      </NFormItem>

      <NFormItem :label="$t('page.appAdmin.phoneLogin')">
        <NSwitch v-model:value="formData.mobileFlag" />
      </NFormItem>

      <NFormItem :label="$t('page.appAdmin.wechatLogin')">
        <NSwitch v-model:value="formData.wxLogin" />
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handlePreview">{{ $t('page.appAdmin.preview') }}</NButton>
        <NButton @click="handleCancel">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" @click="handleSubmit">{{ $t('common.save') }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped></style>

<script setup lang="ts">
/**
 * 菜单验证配置面板组件
 * 支持：密码验证、用户验证、部门验证、角色验证
 */
import { computed, ref, watch } from 'vue';
import { NFormItem, NRadioGroup, NRadio, NInput, NInputNumber, NSwitch, NGrid, NFormItemGi, NAlert } from 'naive-ui';

import { fetchGetMenuVerifyConfig, fetchSaveMenuVerifyConfig, VerifyType } from '@/service/api/system/menu-verify';
import { $t } from '@/locales';

defineOptions({
  name: 'MenuVerificationPanel'
});

interface Props {
  menuId?: number;
  modelValue?: MenuVerifyConfig;
}

interface MenuVerifyConfig {
  verifyType: number;
  verifyPassword?: string;
  verifyUsers?: number[];
  verifyDepts?: number[];
  verifyRoles?: number[];
  verifyCacheMinutes?: number;
}

const props = withDefaults(defineProps<Props>(), {
  menuId: undefined,
  modelValue: () => ({
    verifyType: 0,
    verifyPassword: '',
    verifyUsers: [],
    verifyDepts: [],
    verifyRoles: [],
    verifyCacheMinutes: 60
  })
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: MenuVerifyConfig): void;
  (e: 'change', value: MenuVerifyConfig): void;
}>();

const localConfig = ref<MenuVerifyConfig>({
  verifyType: 0,
  verifyPassword: '',
  verifyUsers: [],
  verifyDepts: [],
  verifyRoles: [],
  verifyCacheMinutes: 60
});

const loading = ref(false);

// 验证类型选项
const verifyTypeOptions = [
  { label: '无验证', value: VerifyType.NONE },
  { label: '密码验证', value: VerifyType.PASSWORD },
  { label: '用户验证', value: VerifyType.USER },
  { label: '部门验证', value: VerifyType.DEPT },
  { label: '角色验证', value: VerifyType.ROLE }
];

// 是否显示密码输入
const showPasswordInput = computed(() => localConfig.value.verifyType === VerifyType.PASSWORD);

// 是否显示用户选择
const showUserSelect = computed(() => localConfig.value.verifyType === VerifyType.USER);

// 是否显示部门选择
const showDeptSelect = computed(() => localConfig.value.verifyType === VerifyType.DEPT);

// 是否显示角色选择
const showRoleSelect = computed(() => localConfig.value.verifyType === VerifyType.ROLE);

// 初始化数据
async function initConfig() {
  if (props.menuId) {
    loading.value = true;
    try {
      const { data } = await fetchGetMenuVerifyConfig(props.menuId);
      if (data) {
        localConfig.value = {
          verifyType: data.verifyType ?? 0,
          verifyPassword: data.verifyPassword || '',
          verifyUsers: data.verifyUsers || [],
          verifyDepts: data.verifyDepts || [],
          verifyRoles: data.verifyRoles || [],
          verifyCacheMinutes: data.verifyCacheMinutes || 60
        };
      }
    } finally {
      loading.value = false;
    }
  } else if (props.modelValue) {
    localConfig.value = { ...props.modelValue };
  }
}

// 保存配置
async function saveConfig() {
  if (props.menuId) {
    loading.value = true;
    try {
      await fetchSaveMenuVerifyConfig({
        ...localConfig.value,
        menuId: props.menuId
      });
      window.$message?.success($t('common.updateSuccess'));
    } finally {
      loading.value = false;
    }
  }
  emit('update:modelValue', localConfig.value);
  emit('change', localConfig.value);
}

// 更新配置
function updateConfig() {
  emit('update:modelValue', localConfig.value);
  emit('change', localConfig.value);
}

watch(
  () => props.menuId,
  () => {
    initConfig();
  },
  { immediate: true }
);

watch(
  localConfig,
  () => {
    updateConfig();
  },
  { deep: true }
);

// 暴露方法
defineExpose({
  saveConfig,
  getConfig: () => localConfig.value
});
</script>

<template>
  <div class="menu-verification-panel">
    <NAlert :title="$t('page.system.menu.verify.alertTitle')" type="info" class="mb-16px">
      {{ $t('page.system.menu.verify.alertDesc') }}
    </NAlert>

    <NFormItem :label="$t('page.system.menu.verify.verifyType')">
      <NRadioGroup v-model:value="localConfig.verifyType">
        <NRadio v-for="item in verifyTypeOptions" :key="item.value" :value="item.value">
          {{ item.label }}
        </NRadio>
      </NRadioGroup>
    </NFormItem>

    <!-- 密码验证 -->
    <NFormItem v-if="showPasswordInput" :label="$t('page.system.menu.verify.password')">
      <NInput
        v-model:value="localConfig.verifyPassword"
        type="password"
        show-password-on="mousedown"
        :placeholder="$t('page.system.menu.verify.passwordPlaceholder')"
        class="max-w-300px"
      />
    </NFormItem>

    <!-- 用户验证 -->
    <NFormItem v-if="showUserSelect" :label="$t('page.system.menu.verify.users')">
      <UserSelector
        v-model:value="localConfig.verifyUsers"
        multiple
        :placeholder="$t('page.system.menu.verify.usersPlaceholder')"
        class="max-w-300px"
      />
    </NFormItem>

    <!-- 部门验证 -->
    <NFormItem v-if="showDeptSelect" :label="$t('page.system.menu.verify.depts')">
      <DeptSelector
        v-model:value="localConfig.verifyDepts"
        multiple
        :placeholder="$t('page.system.menu.verify.deptsPlaceholder')"
        class="max-w-300px"
      />
    </NFormItem>

    <!-- 角色验证 -->
    <NFormItem v-if="showRoleSelect" :label="$t('page.system.menu.verify.roles')">
      <RoleSelector
        v-model:value="localConfig.verifyRoles"
        multiple
        :placeholder="$t('page.system.menu.verify.rolesPlaceholder')"
        class="max-w-300px"
      />
    </NFormItem>

    <!-- 缓存时间 -->
    <NFormItem v-if="localConfig.verifyType !== VerifyType.NONE" :label="$t('page.system.menu.verify.cacheMinutes')">
      <NInputNumber
        v-model:value="localConfig.verifyCacheMinutes"
        :min="1"
        :max="1440"
        :placeholder="$t('page.system.menu.verify.cacheMinutesPlaceholder')"
        class="max-w-200px"
      >
        <template #suffix>{{ $t('page.system.menu.verify.minutes') }}</template>
      </NInputNumber>
    </NFormItem>
  </div>
</template>

<style scoped lang="scss">
.menu-verification-panel {
  padding: 8px 0;
}
</style>

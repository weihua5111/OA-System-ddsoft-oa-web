<script setup lang="ts">
/**
 * 菜单验证配置组件
 * 支持多种验证类型：无验证/密码验证/用户验证/部门验证/角色验证
 */
import { computed, ref, shallowRef, watch } from 'vue';
import type { SelectOption } from 'naive-ui';
import { NButton, NCard, NDivider, NFormItem, NGrid, NGi, NInput, NInputPassword, NSelect, NSpace, NSpin, NTag } from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import { VerifyType } from '@/service/api/system/menu-verify';
import {
  fetchClearVerifyCache,
  fetchClearAllVerifyCache,
  fetchGetMenuVerifyConfig,
  fetchGetVerifyStatus,
  fetchSaveMenuVerifyConfig
} from '@/service/api/system/menu-verify';
import { fetchGetUserSelect } from '@/service/api/system';
import { fetchGetDeptSelect } from '@/service/api/system';
import { fetchGetRoleSelect } from '@/service/api/system';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';
import { $t } from '@/locales';
import UserSelect from '@/components/custom/user-select.vue';
import DeptTreeSelect from '@/components/custom/dept-tree-select.vue';
import RoleSelect from '@/components/custom/role-select.vue';
import SvgIcon from '@/components/custom/svg-icon.vue';

defineOptions({
  name: 'MenuVerifyConfig'
});

interface Props {
  menuId: string | number | undefined;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'saved'): void;
}>();

const { loading, startLoading, endLoading } = useLoading();
const { bool: saving, setTrue: startSaving, setFalse: endSaving } = useBoolean();
const { formRef, validate, restoreValidation } = useNaiveForm();
const { createRequiredRule } = useFormRules();

// 验证配置数据
const config = shallowRef({
  menuId: props.menuId as string | number,
  verifyType: VerifyType.NONE as number,
  verifyPassword: '',
  verifyUsers: [] as (string | number)[],
  verifyDepts: [] as (string | number)[],
  verifyRoles: [] as (string | number)[]
});

// 验证状态
const verifyStatus = ref<{
  isVerified: boolean;
  verifiedAt?: string;
  expiredAt?: string;
} | null>(null);

// 验证类型选项
const verifyTypeOptions: SelectOption[] = [
  { label: () => $t('page.system.menu.verify.type.none'), value: VerifyType.NONE },
  { label: () => $t('page.system.menu.verify.type.password'), value: VerifyType.PASSWORD },
  { label: () => $t('page.system.menu.verify.type.user'), value: VerifyType.USER },
  { label: () => $t('page.system.menu.verify.type.dept'), value: VerifyType.DEPT },
  { label: () => $t('page.system.menu.verify.type.role'), value: VerifyType.ROLE }
];

// 用户选项（多选）
const userOptions = shallowRef<CommonType.Option<CommonType.IdType>[]>([]);
const { loading: userLoading, startLoading: startUserLoading, endLoading: endUserLoading } = useLoading();

// 部门选项（多选）
const deptOptions = shallowRef<Api.System.Dept[]>([]);
const deptExpandedKeys = ref<CommonType.IdType[]>([]);
const { loading: deptLoading, startLoading: startDeptLoading, endLoading: endDeptLoading } = useLoading();

// 角色选项（多选）
const roleOptions = shallowRef<CommonType.Option<CommonType.IdType>[]>([]);
const { loading: roleLoading, startLoading: startRoleLoading, endLoading: endRoleLoading } = useLoading();

// 是否显示密码输入
const showPasswordInput = computed(() => config.value.verifyType === VerifyType.PASSWORD);

// 是否显示用户选择
const showUserSelect = computed(() => config.value.verifyType === VerifyType.USER);

// 是否显示部门选择
const showDeptSelect = computed(() => config.value.verifyType === VerifyType.DEPT);

// 是否显示角色选择
const showRoleSelect = computed(() => config.value.verifyType === VerifyType.ROLE);

// 是否需要验证配置
const needVerifyConfig = computed(() => config.value.verifyType !== VerifyType.NONE);

// 加载用户选项
async function loadUserOptions() {
  startUserLoading();
  const { error, data } = await fetchGetUserSelect();
  if (!error && data) {
    userOptions.value = data.map(item => ({
      label: `${item.nickName} (${item.userName})`,
      value: item.userId
    }));
  }
  endUserLoading();
}

// 加载部门选项
async function loadDeptOptions() {
  startDeptLoading();
  const { error, data } = await fetchGetDeptSelect();
  if (!error && data) {
    deptOptions.value = data;
  }
  endDeptLoading();
}

// 加载角色选项
async function loadRoleOptions() {
  startRoleLoading();
  const { error, data } = await fetchGetRoleSelect();
  if (!error && data) {
    roleOptions.value = data.map(item => ({
      label: item.roleName,
      value: item.roleId
    }));
  }
  endRoleLoading();
}

// 加载验证配置
async function loadVerifyConfig() {
  if (!props.menuId) return;

  startLoading();
  try {
    // 并行加载配置和状态
    const [configResult, statusResult] = await Promise.all([
      fetchGetMenuVerifyConfig(props.menuId),
      fetchGetVerifyStatus(props.menuId)
    ]);

    // 处理配置数据
    if (!configResult.error && configResult.data) {
      config.value = {
        menuId: configResult.data.menuId,
        verifyType: configResult.data.verifyType,
        verifyPassword: configResult.data.verifyPassword || '',
        verifyUsers: configResult.data.verifyUsers || [],
        verifyDepts: configResult.data.verifyDepts || [],
        verifyRoles: configResult.data.verifyRoles || []
      };
    } else {
      // 使用默认值
      config.value = {
        menuId: props.menuId,
        verifyType: VerifyType.NONE,
        verifyPassword: '',
        verifyUsers: [],
        verifyDepts: [],
        verifyRoles: []
      };
    }

    // 处理验证状态
    if (!statusResult.error && statusResult.data) {
      verifyStatus.value = {
        isVerified: statusResult.data.isVerified,
        verifiedAt: statusResult.data.verifiedAt,
        expiredAt: statusResult.data.expiredAt
      };
    } else {
      verifyStatus.value = null;
    }
  } finally {
    endLoading();
  }
}

// 根据验证类型加载选项
function loadOptionsByVerifyType() {
  if (showUserSelect.value && !userOptions.value.length) {
    loadUserOptions();
  }
  if (showDeptSelect.value && !deptOptions.value.length) {
    loadDeptOptions();
  }
  if (showRoleSelect.value && !roleOptions.value.length) {
    loadRoleOptions();
  }
}

// 保存验证配置
async function handleSave() {
  await validate();

  startSaving();
  try {
    const { error } = await fetchSaveMenuVerifyConfig({
      menuId: config.value.menuId,
      verifyType: config.value.verifyType,
      verifyPassword: config.value.verifyPassword,
      verifyUsers: config.value.verifyUsers,
      verifyDepts: config.value.verifyDepts,
      verifyRoles: config.value.verifyRoles
    });

    if (!error) {
      window.$message?.success($t('common.saveSuccess'));
      emit('saved');
    }
  } finally {
    endSaving();
  }
}

// 清理单个缓存
async function handleClearCache() {
  if (!props.menuId) return;

  const { error } = await fetchClearVerifyCache(props.menuId);
  if (!error) {
    window.$message?.success($t('page.system.menu.verify.clearCacheSuccess'));
    // 刷新状态
    await loadVerifyConfig();
  }
}

// 清理所有缓存
async function handleClearAllCache() {
  const { error } = await fetchClearAllVerifyCache();
  if (!error) {
    window.$message?.success($t('page.system.menu.verify.clearAllCacheSuccess'));
    // 刷新状态
    if (props.menuId) {
      await loadVerifyConfig();
    }
  }
}

// 重置表单
function handleReset() {
  config.value = {
    menuId: props.menuId as string | number,
    verifyType: VerifyType.NONE,
    verifyPassword: '',
    verifyUsers: [],
    verifyDepts: [],
    verifyRoles: []
  };
  restoreValidation();
}

// 监听验证类型变化
watch(
  () => config.value.verifyType,
  () => {
    loadOptionsByVerifyType();
  }
);

// 监听菜单ID变化
watch(
  () => props.menuId,
  newMenuId => {
    if (newMenuId) {
      config.value.menuId = newMenuId;
      loadVerifyConfig();
    }
  },
  { immediate: true }
);
</script>

<template>
  <NSpin :show="loading" class="w-full">
    <div class="flex flex-col gap-16px">
      <!-- 验证状态显示 -->
      <NCard v-if="verifyStatus" :bordered="false" size="small">
        <template #header>
          <div class="flex items-center gap-8px">
            <SvgIcon icon="material-symbols:shield-outline" class="text-18px" />
            <span>{{ $t('page.system.menu.verify.currentStatus') }}</span>
          </div>
        </template>
        <div class="flex flex-wrap gap-12px">
          <NTag :type="verifyStatus.isVerified ? 'success' : 'warning'" size="small">
            {{ verifyStatus.isVerified ? $t('page.system.menu.verify.verified') : $t('page.system.menu.verify.unverified') }}
          </NTag>
          <NTag v-if="verifyStatus.verifiedAt" type="info" size="small">
            {{ $t('page.system.menu.verify.verifiedAt') }}: {{ verifyStatus.verifiedAt }}
          </NTag>
          <NTag v-if="verifyStatus.expiredAt" type="warning" size="small">
            {{ $t('page.system.menu.verify.expiredAt') }}: {{ verifyStatus.expiredAt }}
          </NTag>
        </div>
      </NCard>

      <!-- 验证配置表单 -->
      <NCard :bordered="false" size="small">
        <template #header>
          <div class="flex items-center gap-8px">
            <SvgIcon icon="material-symbols:settings-outline" class="text-18px" />
            <span>{{ $t('page.system.menu.verify.configTitle') }}</span>
          </div>
        </template>

        <NGrid :cols="1" responsive="screen" item-responsive class="gap-16px">
          <!-- 验证类型选择 -->
          <NGi>
            <NFormItem :label="$t('page.system.menu.verify.verifyType')" path="verifyType">
              <NSelect
                v-model:value="config.verifyType"
                :options="verifyTypeOptions"
                :placeholder="$t('page.system.menu.verify.selectVerifyType')"
                class="w-full"
              />
            </NFormItem>
          </NGi>

          <!-- 密码验证 -->
          <NGi v-if="showPasswordInput">
            <NFormItem :label="$t('page.system.menu.verify.password')" path="verifyPassword">
              <NInputPassword
                v-model:value="config.verifyPassword"
                :placeholder="$t('page.system.menu.verify.passwordPlaceholder')"
                show-count
                clearable
                class="w-full"
              />
            </NFormItem>
          </NGi>

          <!-- 用户验证 -->
          <NGi v-if="showUserSelect">
            <NFormItem :label="$t('page.system.menu.verify.users')" path="verifyUsers">
              <UserSelect
                v-model:value="config.verifyUsers"
                multiple
                filterable
                clearable
                :loading="userLoading"
                :options="userOptions"
                :placeholder="$t('page.system.menu.verify.selectUsers')"
                class="w-full"
              />
            </NFormItem>
          </NGi>

          <!-- 部门验证 -->
          <NGi v-if="showDeptSelect">
            <NFormItem :label="$t('page.system.menu.verify.depts')" path="verifyDepts">
              <NSelect
                v-model:value="config.verifyDepts"
                multiple
                filterable
                clearable
                :loading="deptLoading"
                :options="deptOptions.map(item => ({ label: item.deptName, value: item.deptId }))"
                :placeholder="$t('page.system.menu.verify.selectDepts')"
                class="w-full"
              />
            </NFormItem>
          </NGi>

          <!-- 角色验证 -->
          <NGi v-if="showRoleSelect">
            <NFormItem :label="$t('page.system.menu.verify.roles')" path="verifyRoles">
              <RoleSelect
                v-model:value="config.verifyRoles"
                multiple
                filterable
                clearable
                :loading="roleLoading"
                :options="roleOptions"
                :placeholder="$t('page.system.menu.verify.selectRoles')"
                class="w-full"
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 操作按钮 -->
        <NDivider />
        <NSpace justify="end">
          <NButton @click="handleReset">{{ $t('common.reset') }}</NButton>
          <NButton type="primary" :loading="saving" @click="handleSave">
            {{ $t('common.save') }}
          </NButton>
        </NSpace>
      </NCard>

      <!-- 缓存管理 -->
      <NCard :bordered="false" size="small">
        <template #header>
          <div class="flex items-center gap-8px">
            <SvgIcon icon="material-symbols:delete-sweep-outline" class="text-18px" />
            <span>{{ $t('page.system.menu.verify.cacheManagement') }}</span>
          </div>
        </template>
        <NSpace>
          <NButton size="small" :disabled="!props.menuId" @click="handleClearCache">
            <template #icon>
              <SvgIcon icon="material-symbols:delete-outline" />
            </template>
            {{ $t('page.system.menu.verify.clearCache') }}
          </NButton>
          <NButton size="small" type="warning" @click="handleClearAllCache">
            <template #icon>
              <SvgIcon icon="material-symbols:delete-sweep-outline" />
            </template>
            {{ $t('page.system.menu.verify.clearAllCache') }}
          </NButton>
        </NSpace>
      </NCard>
    </div>
  </NSpin>
</template>

<style scoped lang="scss"></style>

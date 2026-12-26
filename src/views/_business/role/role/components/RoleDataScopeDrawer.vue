<script setup lang="tsx">
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NDrawer, NDrawerContent, NSpace, NTag, NTree } from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import { jsonClone } from '@sa/utils';
import { useLoading } from '@sa/hooks';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { handleTree } from '@/utils/common';
import { $t } from '@/locales';
import { fetchGetRoleDeptTreeSelect, fetchUpdateRoleDataScope } from '../api';
import { dataScopeOptions } from '../types';

const props = defineProps<Props>();

const emit = defineEmits<Emits>();

defineOptions({
  name: 'RoleDataScopeDrawer'
});

interface Props {
  visible: boolean;
  rowData?: Api.System.Role | null;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'submitted'): void;
}

const { hasAuth } = useAuth();
const appStore = useAppStore();
const { loading, startLoading, endLoading } = useLoading();

const drawerVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

const title = computed(() => (props.rowData ? `数据范围 - ${props.rowData.roleName}` : '数据范围'));

const localData = ref<Api.System.Role | null>(null);
const deptTreeData = ref<Api.System.Dept[]>([]);
const checkedDeptKeys = ref<CommonType.IdType[]>([]);

watch(
  () => props.visible,
  async val => {
    if (val && props.rowData) {
      localData.value = jsonClone(props.rowData);
      checkedDeptKeys.value = [];
      if (localData.value?.dataScope === '9') {
        await loadDeptTree();
      }
    }
  }
);

async function loadDeptTree() {
  if (!props.rowData?.roleId) return;
  const { data, error } = await fetchGetRoleDeptTreeSelect(props.rowData.roleId);
  if (error) return;
  if (data) {
    const { tree } = handleTree(data.depts, { idField: 'deptId' });
    deptTreeData.value = tree;
    checkedDeptKeys.value = data.checkedKeys || [];
  }
}

function handleClose() {
  emit('update:visible', false);
}

async function handleSubmit() {
  if (!localData.value?.roleId || !localData.value?.dataScope) return;

  startLoading();
  try {
    const params: Api.System.RoleOperateParams = {
      roleId: localData.value.roleId,
      roleName: localData.value.roleName,
      roleKey: localData.value.roleKey,
      dataScope: localData.value.dataScope
    };

    if (localData.value.dataScope === '9') {
      // 全局 RoleOperateParams.deptIds 声明为 number[]，实际勾选键为 IdType[]（含字符串雪花 ID），边界收敛
      params.deptIds = checkedDeptKeys.value as unknown as number[];
    }

    // 视图模型带 roleName/roleKey 等冗余字段，API 入参为精简 payload，调用边界整体断言，运行时对象不变
    const { error } = await fetchUpdateRoleDataScope(
      params as unknown as Parameters<typeof fetchUpdateRoleDataScope>[0]
    );
    if (error) return;

    window.$message?.success($t('common.updateSuccess'));
    handleClose();
    emit('submitted');
  } finally {
    endLoading();
  }
}

function getScopeDesc(value: string): string {
  const descs: Record<string, string> = {
    '1': '超级管理员拥有所有数据的权限',
    '2': '公司管理层可以查看本及以下数据',
    '3': '公司管理层只能查看本公司数据',
    '4': '部门管理层可以查看本及以下数据',
    '5': '部门管理层只能查看本部门数据',
    '8': '只能查看自己的数据',
    '9': '根据数据明细配置权限'
  };
  return descs[value] || '';
}

function handleDeptCheck(_keys: CommonType.IdType[], option: { node: { checked: boolean; key: string | number } }[]) {
  checkedDeptKeys.value = option.filter(item => item.node.checked).map(item => item.node.key as CommonType.IdType);
}

function renderDeptLabel({ option }: { option: TreeOption }) {
  // naive 传入的 option 为 TreeOption（宽松索引类型），部门名称在本树数据中为 deptName
  return (option as { deptName: string }).deptName;
}
</script>

<template>
  <NDrawer v-model:show="drawerVisible" :title="title" display-directive="show" :width="500" class="max-w-90%">
    <NDrawerContent :native-scrollbar="false" closable>
      <NSpace vertical :size="16">
        <NCard v-if="localData" size="small" :bordered="false">
          <NSpace vertical :size="12">
            <div>
              <span class="label">角色名称：</span>
              <span>{{ localData.roleName }}</span>
            </div>
            <div>
              <span class="label">角色标识：</span>
              <span>{{ localData.roleKey }}</span>
            </div>
            <div>
              <span class="label">当前数据范围：</span>
              <NTag type="info">
                {{ dataScopeOptions.find(opt => opt.value === localData?.dataScope)?.label || '-' }}
              </NTag>
            </div>
          </NSpace>
        </NCard>

        <NCard title="修改数据范围" size="small" :bordered="false">
          <NSpace vertical :size="16">
            <div v-for="option in dataScopeOptions" :key="option.value" class="scope-option">
              <NRadio
                :checked="localData?.dataScope === option.value"
                @update:checked="
                  () => {
                    if (localData) localData.dataScope = option.value;
                  }
                "
              >
                <NSpace vertical :size="4">
                  <span class="scope-label">{{ option.label }}</span>
                  <span class="scope-desc">{{ getScopeDesc(option.value) }}</span>
                </NSpace>
              </NRadio>
            </div>

            <NCard v-if="localData?.dataScope === '9'" title="自定义数据权限" size="small" :bordered="false">
              <NTree
                v-model:checked-keys="checkedDeptKeys"
                :data="deptTreeData"
                checkable
                virtual-scroll
                :render-label="renderDeptLabel"
                key-field="deptId"
                label-field="deptName"
                children-field="children"
              />
            </NCard>
          </NSpace>
        </NCard>
      </NSpace>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleClose">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" :loading="loading" @click="handleSubmit">{{ $t('common.confirm') }}</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.label {
  font-weight: 500;
  color: var(--n-text-color-2);
}

.scope-option {
  padding: 8px 12px;
  border-radius: 8px;
  transition: background-color 0.2s;
}

.scope-option:hover {
  background-color: var(--n-color-hover);
}

.scope-label {
  font-weight: 500;
}

.scope-desc {
  font-size: 12px;
  color: var(--n-text-color-3);
}
</style>

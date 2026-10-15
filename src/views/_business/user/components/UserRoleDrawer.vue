<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NCheckbox, NCheckboxGroup, NModal, NSpace, useMessage } from 'naive-ui';
import { fetchAuthUserRole, fetchGetAuthRole } from '@/service/api/system/user';
import { type RoleInfo, fetchGetRoleOptionselect } from '@/service/api/system/role';

const props = defineProps<{
  visible: boolean;
  userId?: CommonType.IdType | null;
  userName?: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'submitted'): void;
}>();

defineOptions({ name: 'UserRoleDrawer' });

const message = useMessage();

const modalVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

const roleOptions = ref<Array<{ roleId: number; roleName: string }>>([]);
const checkedRoleIds = ref<number[]>([]);
const loading = ref(false);

async function handleOpen() {
  if (!props.userId) return;
  loading.value = true;
  try {
    const [{ data: roles }, { data: auth }] = await Promise.all([
      fetchGetRoleOptionselect(),
      fetchGetAuthRole(props.userId)
    ]);
    roleOptions.value = (roles || []).map((r: RoleInfo) => ({ roleId: r.roleId as number, roleName: r.roleName }));
    checkedRoleIds.value = (auth?.roleIds as number[]) || [];
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.visible,
  val => {
    if (val) handleOpen();
  }
);

async function handleSave() {
  if (!props.userId) return;
  const { error } = await fetchAuthUserRole(props.userId, checkedRoleIds.value);
  if (error) {
    message.error('分配角色失败');
    return;
  }
  message.success('角色分配成功');
  emit('submitted');
  emit('update:visible', false);
}
</script>

<template>
  <NModal v-model:show="modalVisible" preset="card" :title="`分配角色 - ${props.userName || ''}`" class="w-480px">
    <NSpace vertical :size="12">
      <NCheckboxGroup v-model:value="checkedRoleIds">
        <NSpace vertical>
          <NCheckbox v-for="role in roleOptions" :key="role.roleId" :value="role.roleId" :label="role.roleName" />
        </NSpace>
      </NCheckboxGroup>
    </NSpace>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:visible', false)">取消</NButton>
        <NButton type="primary" :loading="loading" @click="handleSave">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<script setup lang="ts">
/**
 * 用户选择器（协同任务模块内用）
 *
 * 为什么不再用内置假用户：选项原先直接来自 mock 数据集的 u1..u8。
 * 页面已对接真实后端后，选出来的 "u1" 会被当成 ownerId 发给后端的 Long 字段，
 * 结果是 400 + 后台 ERROR 刷屏，任务也压根没转派成功。
 * 现在统一走 /admin/userselector/list（与任务表单的 UserSelector 同源），
 * 取不到时给空列表——宁可暂时选不了人，也不把假 ID 传下去。
 */
import { computed, onMounted, ref } from 'vue';
import { NSelect } from 'naive-ui';
import { fetchUsers } from '@/service/api/collab-task';
import type { UserInfo } from '@/types/api/collab-task';

const props = withDefaults(
  defineProps<{
    value?: string | string[] | null;
    multiple?: boolean;
    placeholder?: string;
    size?: 'small' | 'medium' | 'large';
  }>(),
  { multiple: false, placeholder: '请选择用户', size: 'medium' }
);

const emit = defineEmits<{ (e: 'update:value', v: string | string[] | null): void }>();

const users = ref<UserInfo[]>([]);
const loading = ref(false);

onMounted(async () => {
  loading.value = true;
  try {
    const res = await fetchUsers();
    users.value = res.data || [];
  } finally {
    loading.value = false;
  }
});

/** 选项：按部门分组展示 */
const options = computed(() => {
  const depts = [...new Set(users.value.map(u => u.deptName).filter(Boolean))] as string[];
  const groups: { type: 'group'; label: string; key: string; children: { label: string; value: string }[] }[] =
    depts.map(dept => ({
      type: 'group' as const,
      label: dept,
      key: dept,
      children: users.value.filter(u => u.deptName === dept).map(u => ({ label: u.name, value: u.id }))
    }));
  // 没有部门归属的用户单独成组，避免他们从下拉里消失
  const orphans = users.value.filter(u => !u.deptName);
  if (orphans.length) {
    groups.push({
      type: 'group',
      label: '未分配部门',
      key: '未分配部门',
      children: orphans.map(u => ({ label: u.name, value: u.id }))
    });
  }
  return groups;
});
</script>

<template>
  <NSelect
    :value="value"
    :options="options"
    :multiple="multiple"
    :size="size"
    :loading="loading"
    :placeholder="placeholder"
    :clearable="true"
    :filterable="true"
    @update:value="v => emit('update:value', v)"
  />
</template>

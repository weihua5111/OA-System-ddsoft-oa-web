<script setup lang="ts">
import { NFormItem, NInput, NSpace, NButton } from 'naive-ui';


interface Props {
  name?: string;
  loginName?: string;
}

const props = withDefaults(defineProps<Props>(), {
  name: '',
  loginName: ''
});

const emit = defineEmits<{
  (e: 'update:name', value: string): void;
  (e: 'update:loginName', value: string): void;
  (e: 'search'): void;
  (e: 'reset'): void;
}>();
</script>

<template>
  <div class="member-filters">
    <NFormItem label="姓名" size="small">
      <NInput
        :value="name"
        placeholder="请输入姓名"
        clearable
        @update:value="val => emit('update:name', val)"
        @keyup.enter="emit('search')"
      />
    </NFormItem>
    <NFormItem label="登录名" size="small">
      <NInput
        :value="loginName"
        placeholder="请输入登录名"
        clearable
        @update:value="val => emit('update:loginName', val)"
        @keyup.enter="emit('search')"
      />
    </NFormItem>
    <NFormItem>
      <NSpace>
        <NButton type="primary" size="small" @click="emit('search')">
          <template #icon>
            <icon-material-symbols:search />
          </template>
          搜索
        </NButton>
        <NButton size="small" @click="emit('reset')">
          <template #icon>
            <icon-material-symbols:refresh />
          </template>
          重置
        </NButton>
      </NSpace>
    </NFormItem>
  </div>
</template>

<style scoped lang="scss">
.member-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: flex-end;
}
</style>

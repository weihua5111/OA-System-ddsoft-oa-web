<script setup lang="ts">
import { toRaw } from 'vue';
import { NIcon } from 'naive-ui';
import { CloseOutline, SearchOutline } from '@vicons/ionicons5';
import { jsonClone } from '@sa/utils';
import type { PostSearchParams } from '@/service/api/system/types';
import { useDict } from '@/hooks/business/dict';

const emit = defineEmits<Emits>();

defineOptions({
  name: 'PostSearch'
});

interface Emits {
  (e: 'reset'): void;
  (e: 'search'): void;
}

const model = defineModel<PostSearchParams>('model', { required: true });

// 状态字典：与原实现同一份 sys_normal_disable
const { options: sysCommonStatusOptions } = useDict('sys_normal_disable', false);

// 重置基准：进入页面时的初始条件快照
const defaultModel = jsonClone(toRaw(model.value));

function reset() {
  Object.assign(model.value, defaultModel);
  emit('reset');
}

function search() {
  emit('search');
}
</script>

<!--
  20261016：参考 /system/role，把岗位搜索从表格上方独立大卡片改为嵌入列表卡片头部的一行紧凑筛选条。
  字段语义交由 placeholder 承担；控件统一 medium(32px)；接口(v-model:model / @search / @reset)保持不变。
-->
<template>
  <div class="filter-row">
    <NInput
      v-model:value="model.postCode"
      placeholder="岗位编码"
      clearable
      style="width: 140px"
      @keyup.enter="search"
    />
    <NInput
      v-model:value="model.postName"
      placeholder="岗位名称"
      clearable
      style="width: 140px"
      @keyup.enter="search"
    />
    <NSelect
      v-model:value="model.status"
      placeholder="状态"
      clearable
      :options="sysCommonStatusOptions"
      style="width: 120px"
    />
    <NButton type="primary" @click="search">
      <template #icon>
        <NIcon aria-hidden="true"><SearchOutline /></NIcon>
      </template>
      搜索
    </NButton>
    <NButton @click="reset">
      <template #icon>
        <NIcon aria-hidden="true"><CloseOutline /></NIcon>
      </template>
      重置
    </NButton>
  </div>
</template>

<style scoped>
.filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.filter-row > * {
  flex: none;
}
</style>

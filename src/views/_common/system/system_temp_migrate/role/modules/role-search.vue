<script setup lang="ts">
import { ref, toRaw } from 'vue';
import { jsonClone } from '@sa/utils';
import { useDict } from '@/hooks/business/dict';
import { $t } from '@/locales';

const emit = defineEmits<Emits>();

defineOptions({
  name: 'RoleSearch'
});

interface Emits {
  (e: 'search'): void;
}

const model = defineModel<Api.System.RoleSearchParams>('model', { required: true });

// 状态字典：与列表列展示同一份 sys_normal_disable
const { options: sysNormalDisableOptions } = useDict('sys_normal_disable', false);

// 创建时间区间只用于回显控件，实际条件仍写入 model.params.beginTime / endTime
const dateRangeCreateTime = ref<[string, string] | null>(null);

// 重置基准：进入页面时的初始条件快照
const defaultModel = jsonClone(toRaw(model.value));

function onDateRangeCreateTimeUpdate(value: [string, string] | null) {
  const params = model.value.params!;
  if (value && value.length === 2) {
    [params.beginTime, params.endTime] = value;
  } else {
    params.beginTime = undefined;
    params.endTime = undefined;
  }
}

function reset() {
  dateRangeCreateTime.value = null;
  Object.assign(model.value, defaultModel);
  emit('search');
}

function search() {
  emit('search');
}
</script>

<!--
  20261104-chenweihua：把角色搜索从表格上方独立大卡片
  （NCard + NCollapse + NForm 三行栅格）改为一行紧凑筛选条，
  由 index.vue 放在列表卡片内容区的第一行（卡片头部只留标题 + 操作按钮）。
  去掉折叠层后字段语义交由 placeholder 承担，控件统一 medium(32px)；
  对外接口（v-model:model / @search）保持不变，index.vue 无需感知内部结构。
-->
<template>
  <div class="filter-row">
    <NInput
      v-model:value="model.roleName"
      placeholder="角色名称"
      clearable
      style="width: 140px"
      @keyup.enter="search"
    />
    <NInput v-model:value="model.roleKey" placeholder="权限字符" clearable style="width: 140px" @keyup.enter="search" />
    <NSelect
      v-model:value="model.status"
      placeholder="角色状态"
      clearable
      :options="sysNormalDisableOptions"
      style="width: 120px"
    />
    <NDatePicker
      v-model:formatted-value="dateRangeCreateTime"
      update-value-on-close
      type="daterange"
      value-format="yyyy-MM-dd"
      clearable
      style="width: 240px"
      @update:formatted-value="onDateRangeCreateTimeUpdate"
    />
    <NButton type="primary" @click="search">
      <template #icon>
        <NIcon aria-hidden="true"><i class="i-ic-round-search" /></NIcon>
      </template>
      {{ $t('common.search') }}
    </NButton>
    <NButton @click="reset">
      <template #icon>
        <NIcon aria-hidden="true"><i class="i-ic-round-refresh" /></NIcon>
      </template>
      {{ $t('common.reset') }}
    </NButton>
  </div>
</template>

<style scoped>
.filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  /* 20261104-chenweihua：与下方表格固定 12px 间距，使各列表页筛选行高度一致 */
  margin-bottom: 12px;
}
.filter-row > * {
  flex: none;
}
</style>

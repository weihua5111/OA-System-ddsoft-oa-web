<script setup lang="ts">
import { ref, toRaw } from 'vue';
import { NIcon } from 'naive-ui';
import { CloseOutline, SearchOutline } from '@vicons/ionicons5';
import { jsonClone } from '@sa/utils';
import { $t } from '@/locales';

const emit = defineEmits<Emits>();

defineOptions({
  name: 'ConfigSearch'
});

interface Emits {
  (e: 'search'): void;
}

// 创建时间范围：拆成 params.beginTime/endTime 传给后端
const dateRangeCreateTime = ref<[string, string] | null>(null);

const model = defineModel<Api.System.ConfigSearchParams>('model', { required: true });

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
  20261016：参考 /system/role，把参数搜索从表格上方独立大卡片改为嵌入列表卡片头部的一行紧凑筛选条。
  字段语义交由 placeholder 承担；控件统一 medium(32px)；接口(v-model:model / @search)保持不变，
  重置沿用原实现——清空条件后同样 emit('search') 触发刷新。
-->
<template>
  <div class="filter-row">
    <NInput
      v-model:value="model.configName"
      :placeholder="$t('page.system.config.configName')"
      clearable
      style="width: 160px"
      @keyup.enter="search"
    />
    <NInput
      v-model:value="model.configKey"
      :placeholder="$t('page.system.config.configKey')"
      clearable
      style="width: 160px"
      @keyup.enter="search"
    />
    <DictSelect
      v-model:value="model.configType"
      :placeholder="$t('page.system.config.configType')"
      dict-code="sys_yes_no"
      clearable
      style="width: 120px"
    />
    <NDatePicker
      v-model:formatted-value="dateRangeCreateTime"
      type="datetimerange"
      value-format="yyyy-MM-dd HH:mm:ss"
      clearable
      style="width: 340px"
      @update:formatted-value="onDateRangeCreateTimeUpdate"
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

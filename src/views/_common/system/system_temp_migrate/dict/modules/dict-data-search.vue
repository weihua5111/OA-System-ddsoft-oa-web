<script setup lang="ts">
import { toRaw } from 'vue';
import { NIcon } from 'naive-ui';
import { CloseOutline, SearchOutline } from '@vicons/ionicons5';
import { jsonClone } from '@sa/utils';
import { $t } from '@/locales';

const emit = defineEmits<Emits>();

defineOptions({
  name: 'DictDataSearch'
});

interface Emits {
  (e: 'reset'): void;
  (e: 'search'): void;
}

const model = defineModel<Api.System.DictDataSearchParams>('model', { required: true });

// 重置基准：进入页面时的初始条件快照（dictLabel、分页等全部回到初始值）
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
  20261016：参考 /system/role，把字典数据搜索从表格上方独立大折叠卡片改为嵌入列表卡片头部的一行紧凑筛选条。
  字段语义交由 placeholder 承担（去掉 NForm/NFormItem 的 label 行，避免额外撑高）；控件统一 medium(32px)。
  接口保持不变：v-model:model + @search/@reset，父组件调用点无需改逻辑。
-->
<template>
  <div class="filter-row">
    <NInput
      v-model:value="model.dictLabel"
      :placeholder="$t('page.system.dict.data.label')"
      clearable
      style="width: 140px"
      @keyup.enter="search"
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
/* 单行筛选条：垂直居中、固定间距；控件不被 flex 收缩以免 placeholder 截断 */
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

<script setup lang="ts">
import { ref, toRaw } from 'vue';
import { NIcon } from 'naive-ui';
import { CloseOutline, SearchOutline } from '@vicons/ionicons5';
import { jsonClone } from '@sa/utils';
import { $t } from '@/locales';

const emit = defineEmits<Emits>();

defineOptions({
  name: 'UserSearch'
});

interface Emits {
  (e: 'reset'): void;
  (e: 'search'): void;
}

// 创建时间范围：不直接落在 model 字段上，而是拆成 params.beginTime/endTime 传给后端
const dateRangeCreateTime = ref<[string, string] | null>(null);

// 与列表页搜索模型保持一致：补充 nickName/params，deptId 允许字符串/清空
type UserSearchModel = Omit<Api.System.UserSearchParams, 'deptId'> & {
  deptId?: number | string | null;
  nickName?: string | null;
  params?: Record<string, unknown>;
};

const model = defineModel<UserSearchModel>('model', { required: true });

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
  emit('reset');
}

function search() {
  emit('search');
}
</script>

<!--
  20261016：参考 /system/role，把用户搜索从表格上方独立大卡片改为嵌入列表卡片头部的一行紧凑筛选条。
  字段语义交由 placeholder 承担（去掉 NFormItem 的 label 行，避免额外撑高）；控件统一 medium(32px)；
  允许在窄屏换行(wrap)，但仍远矮于原折叠大表单。接口(v-model:model / @search / @reset)保持不变。
-->
<template>
  <div class="filter-row">
    <NInput
      v-model:value="model.userName"
      :placeholder="$t('page.system.user.userName')"
      clearable
      style="width: 140px"
      @keyup.enter="search"
    />
    <NInput
      v-model:value="model.nickName"
      :placeholder="$t('page.system.user.nickName')"
      clearable
      style="width: 140px"
      @keyup.enter="search"
    />
    <NInput
      v-model:value="model.phonenumber"
      :placeholder="$t('page.system.user.phonenumber')"
      clearable
      style="width: 140px"
      @keyup.enter="search"
    />
    <DictSelect
      v-model:value="model.status"
      :placeholder="$t('page.system.user.status')"
      dict-code="sys_normal_disable"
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
/* 单行筛选条：垂直居中、固定间距；窄屏允许换行，控件不被 flex 收缩以免 placeholder 截断 */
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

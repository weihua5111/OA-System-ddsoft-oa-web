<script setup lang="ts">
import { ref } from 'vue';

const props = withDefaults(
  defineProps<{
    dataSource: {
      type: object;
      default: () => {};
    };
  }>(),
  {
    dataSource: () => ({})
  }
);

const sourceType = ref([
  { title: '表格系统', value: 'gridSystem' },
  { title: '流程表单', value: 'processForm' },
  { title: '接口数据', value: 'interfaceData' },
  { title: 'sql结果', value: 'sqlResult' }
]);
</script>

<template>
  <div class="data-source-box">
    <ElFormItem label="来源类型">
      <ElSelect v-model="dataSource.sourceType">
        <ElOption v-for="(st, i) in sourceType" :key="i" :label="st.title" :value="st.value"></ElOption>
      </ElSelect>
    </ElFormItem>
  </div>
</template>

<style lang="scss" scoped>
.data-source-box {
  width: 100%;
  display: inline-block;
  padding: 10px;
  border-top: 1px solid #ccc;
  border-bottom: 1px solid #ccc;
}
</style>

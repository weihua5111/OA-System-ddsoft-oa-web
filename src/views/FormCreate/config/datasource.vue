<template>
  <div class="data-source-box">
    <el-form-item label="来源类型">
      <el-select v-model="dataSource.sourceType">
        <el-option v-for="(st,i) in sourceType" :key="i" :label="st.title" :value="st.value"></el-option>
      </el-select>
    </el-form-item>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const props = withDefaults(defineProps<{
  dataSource: {
    type: Object
    default: () => {}
  }
}>(), {
  dataSource: () => ({})
})

const sourceType = ref([
  { title: '表格系统', value: 'gridSystem' },
  { title: '流程表单', value: 'processForm' },
  { title: '接口数据', value: 'interfaceData' },
  { title: 'sql结果', value: 'sqlResult' }
])
</script>

<style lang="scss" scoped>
.data-source-box {
  width: 100%;
  display: inline-block;
  padding: 10px;
  border-top: 1px solid #ccc;
  border-bottom: 1px solid #ccc;
}
</style>

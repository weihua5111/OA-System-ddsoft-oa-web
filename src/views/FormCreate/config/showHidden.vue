<template>
  <div>
    <el-form-item label="默认值">
      <el-input v-model="data.valueDefault" placeholder="默认值"></el-input>
    </el-form-item>
    <el-form-item label="边框">
      <el-switch v-model="data.border"></el-switch>
    </el-form-item>
    <el-form-item label="尺寸" v-if="data.border">
      <el-radio-group v-model="data.size" size="mini">
        <el-radio-button label="medium">正常</el-radio-button>
        <el-radio-button label="small">小</el-radio-button>
        <el-radio-button label="mini">超小</el-radio-button>
      </el-radio-group>
    </el-form-item>
    <el-form-item label="是否禁用">
      <el-switch v-model="data.disabled"></el-switch>
    </el-form-item>
    <el-form-item label="是否可见">
      <el-switch v-model="data.display"></el-switch>
    </el-form-item>
    <el-form-item label="是否必填">
      <el-switch v-model="data.required"></el-switch>
    </el-form-item>
    <el-form-item label="显隐字段">
      <el-select
        v-model="data.controlFields"
        value-key="key"
        style="width: 100%;"
        multiple
        placeholder="请选择显隐字段"
      >
        <el-option v-for="item in controlElement" :key="item.key" :label="item.value" :value="item"></el-option>
      </el-select>
    </el-form-item>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'

const props = defineProps<{
  data: any
}>()

const controlElement = ref<any[]>([])

function findObject(arr: any[], val: any, key: string) {
  return arr.find(item => item[key] === val)
}

function resetControlData() {
  //重新获取可控件组件数组
  const fcFormFieldArr = localStorage.getItem('fc-form-field-arr')
  controlElement.value = []
  if (fcFormFieldArr != null) {
    controlElement.value = JSON.parse(fcFormFieldArr)
  }

  //重置已选组件信息
  for (let i = 0; i < props.data.controlFields.length; i++) {
    const e = findObject(controlElement.value, props.data.controlFields[i].key, 'key')
    if (e && e.value) {
      props.data.controlFields[i].value = e.value
    } else {
      props.data.controlFields.splice(i, 1)
      i--
    }
  }
}

onMounted(() => {
  resetControlData()
})

watch(() => props.data?.prop, () => {
  resetControlData()
})
</script>

<style lang="scss" scoped>
.column-box {
  width: 100%;
  display: flex;
  margin: 5px 0;
}
.right-btn {
  position: absolute;
  right: 25px;
  top: 0;
}
</style>

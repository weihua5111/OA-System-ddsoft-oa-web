<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';

const props = defineProps<{
  data: any;
}>();

const controlElement = ref<any[]>([]);

function findObject(arr: any[], val: any, key: string) {
  return arr.find(item => item[key] === val);
}

function resetControlData() {
  // 重新获取可控件组件数组
  const fcFormFieldArr = localStorage.getItem('fc-form-field-arr');
  controlElement.value = [];
  if (fcFormFieldArr != null) {
    controlElement.value = JSON.parse(fcFormFieldArr);
  }

  // 重置已选组件信息
  for (let i = 0; i < props.data.controlFields.length; i++) {
    const e = findObject(controlElement.value, props.data.controlFields[i].key, 'key');
    if (e && e.value) {
      props.data.controlFields[i].value = e.value;
    } else {
      props.data.controlFields.splice(i, 1);
      i--;
    }
  }
}

onMounted(() => {
  resetControlData();
});

watch(
  () => props.data?.prop,
  () => {
    resetControlData();
  }
);
</script>

<template>
  <div>
    <ElFormItem label="默认值">
      <ElInput v-model="data.valueDefault" placeholder="默认值"></ElInput>
    </ElFormItem>
    <ElFormItem label="边框">
      <ElSwitch v-model="data.border"></ElSwitch>
    </ElFormItem>
    <ElFormItem v-if="data.border" label="尺寸">
      <ElRadioGroup v-model="data.size" :size="'mini' as any">
        <ElRadioButton label="medium">正常</ElRadioButton>
        <ElRadioButton label="small">小</ElRadioButton>
        <ElRadioButton label="mini">超小</ElRadioButton>
      </ElRadioGroup>
    </ElFormItem>
    <ElFormItem label="是否禁用">
      <ElSwitch v-model="data.disabled"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否可见">
      <ElSwitch v-model="data.display"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否必填">
      <ElSwitch v-model="data.required"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="显隐字段">
      <ElSelect v-model="data.controlFields" value-key="key" style="width: 100%" multiple placeholder="请选择显隐字段">
        <ElOption v-for="item in controlElement" :key="item.key" :label="item.value" :value="item"></ElOption>
      </ElSelect>
    </ElFormItem>
  </div>
</template>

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

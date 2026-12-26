<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue';
import { resetControlData } from '../widget/index';

const props = defineProps<{
  data: any;
}>();

const emit = defineEmits(['changeCondition']);

const validator = reactive({
  type: null as any,
  required: null as any,
  pattern: null as any,
  length: null as any
});

const controlElement = ref<any[]>([]);

function generateRule() {
  const rules: any[] = [];
  Object.keys(validator).forEach((key: string) => {
    if ((validator as any)[key]) rules.push((validator as any)[key]);
  });
  props.data.rules = rules;
}

// 添加条件
function copyCondition() {
  props.data.condition.push({
    conditionValue: '',
    controlFields: []
  });
}

// 删除条件
function delCondition(index: number | string) {
  props.data.condition.splice(Number(index), 1);
}

function handleChange(controlFields: any) {
  emit('changeCondition', controlFields);
}

onMounted(() => {
  const obj = resetControlData(props.data.condition, { data: props.data });
  controlElement.value = obj.controlElement;
  props.data.condition = obj.condition;
});

watch(
  () => props.data?.required,
  (val: boolean) => {
    if (val) validator.required = { required: true, message: `${props.data.label}必须填写` };
    else validator.required = null;
    generateRule();
  }
);

watch(
  () => props.data?.pattern,
  (val: string) => {
    if (val) validator.pattern = { pattern: new RegExp(val), message: `${props.data.label}格式不匹配` };
    else validator.pattern = null;
    generateRule();
  }
);
</script>

<template>
  <div>
    <ElFormItem label="占位内容">
      <ElInput v-model="data.placeholder" placeholder="占位内容"></ElInput>
    </ElFormItem>
    <ElFormItem label="前缀">
      <ElInput v-model="data.prepend" placeholder="前缀"></ElInput>
    </ElFormItem>
    <ElFormItem label="后缀">
      <ElInput v-model="data.append" placeholder="后缀"></ElInput>
    </ElFormItem>
    <ElFormItem label="最大长度">
      <ElInputNumber v-model="data.maxlength" controls-position="right" placeholder="最大长度"></ElInputNumber>
    </ElFormItem>
    <ElFormItem label="允许多选">
      <ElSwitch v-model="data.multiple"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否可输入">
      <ElSwitch v-model="data.allowInput"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="默认当前用户部门">
      <ElSwitch v-model="data.currentDept"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否只读">
      <ElSwitch v-model="data.readonly"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否禁用">
      <ElSwitch v-model="data.disabled"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否可见">
      <ElSwitch v-model="data.display"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="详情是否显示边框">
      <ElSwitch v-model="data.showBorder"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="校验">
      <br />
      是否必填：
      <ElSwitch v-model="data.required"></ElSwitch>
      <ElInput v-model.lazy="data.pattern" placeholder="正则表达式"></ElInput>
    </ElFormItem>
    <ElFormItem label="是否动态显示">
      <ElSwitch v-model="data.isShowCondition"></ElSwitch>
    </ElFormItem>
    <ElFormItem v-if="data.isShowCondition">
      <div>显隐字段</div>
      <div v-for="(item, index) in data.condition" :key="index">
        <ElInput v-model="item.conditionValue" placeholder="条件值" style="width: 89%; margin-bottom: 5px"></ElInput>
        <ElSelect
          v-model="item.controlFields"
          value-key="key"
          style="width: 89%; margin-bottom: 5px"
          multiple
          placeholder="请选择显隐字段"
          @change="handleChange(item.controlFields)"
        >
          <ElOption v-for="i in controlElement" :key="i.key" :label="i.value" :value="i"></ElOption>
        </ElSelect>
        <AIcon type="plus-circle" style="margin-left: 5px" theme="twoTone" @click="copyCondition()" />
        <AIcon
          v-if="data.condition.length > 1"
          type="minus-circle"
          style="margin-left: 5px"
          theme="twoTone"
          two-tone-color="red"
          @click="delCondition(index)"
        />
      </div>
    </ElFormItem>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import DataSelectorSelect from '@/components/DataSelectorSelect.vue';
import { resetControlData } from '../widget/index';

const props = defineProps<{
  data: any;
  formConfig?: any;
}>();

const emit = defineEmits<{
  (e: 'changeCondition', value: any): void;
}>();

const validator = ref<any>({
  type: null,
  required: null,
  pattern: null,
  length: null
});

const controlElement = ref<any[]>([]);

onMounted(() => {
  const obj = resetControlData(props.data.condition, { forceUpdate });
  controlElement.value = obj.controlElement;
  forceUpdate();
  props.data.condition = obj.condition;
});

const forceUpdate = () => {
  // Force reactive update
};

const generateRule = () => {
  const rules: any[] = [];
  Object.keys(validator.value).forEach(key => {
    if ((validator.value as any)[key]) rules.push((validator.value as any)[key]);
  });
  props.data.rules = rules;
};

const dataSelectorChange = (value: any) => {
  props.data.selectors = value;
};

const copyCondition = () => {
  props.data.condition.push({
    conditionValue: '',
    controlFields: []
  });
};

const delCondition = (index: number | string) => {
  props.data.condition.splice(Number(index), 1);
  forceUpdate();
};

const handleChange = (controlFields: any) => {
  emit('changeCondition', controlFields);
};

watch(
  () => props.data.required,
  val => {
    if (val) validator.value.required = { required: true, message: `${props.data.label}必须填写` };
    else validator.value.required = null;
    generateRule();
  }
);

watch(
  () => props.data.pattern,
  val => {
    if (val) validator.value.pattern = { pattern: new RegExp(val), message: `${props.data.label}格式不匹配` };
    else validator.value.pattern = null;
    generateRule();
  }
);
</script>

<template>
  <div>
    <ElFormItem label="占位内容">
      <ElInput v-model="data.placeholder" placeholder="占位内容"></ElInput>
    </ElFormItem>
    <ElFormItem label="默认值">
      <ElInput v-model="data.valueDefault" placeholder="默认值"></ElInput>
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
    <ElFormItem v-if="data.type != 'password'" label="显示计数">
      <ElSwitch v-model="data.showWordLimit"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否只读">
      <ElSwitch v-model="data.readonly"></ElSwitch>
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
    <ElFormItem label="url">
      <ElInput v-model="data.url" placeholder="http://"></ElInput>
    </ElFormItem>
    <ElFormItem label="url跳转提示">
      <br />
      是否提示：
      <ElSwitch v-model="data.urlPrompt"></ElSwitch>
      <ElInput v-if="data.urlPrompt" v-model="data.urlPromptValue" :placeholder="'是否跳转到 ' + data.url"></ElInput>
    </ElFormItem>
    <ElFormItem label="弹框选择赋值"><ElSwitch v-model="data.manualAssign"></ElSwitch></ElFormItem>
    <ElFormItem label="被自动赋值覆盖"><ElSwitch v-model="data.assignOverride"></ElSwitch></ElFormItem>
    <ElFormItem label="绑定数据选择器">
      <DataSelectorSelect multiple :value="data.selectors" @on-change="dataSelectorChange"></DataSelectorSelect>
    </ElFormItem>
    <ElFormItem v-if="formConfig" label="被动赋值字段">
      <ElSelect v-model="data.assignFields" multiple>
        <div v-for="column in formConfig.column" :key="column.prop">
          <ElOption
            v-if="column.type !== 'dynamic'"
            :key="column.prop"
            :label="column.label"
            :value="column.prop"
          ></ElOption>
        </div>
      </ElSelect>
    </ElFormItem>
  </div>
</template>

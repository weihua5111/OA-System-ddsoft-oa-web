<template>
  <div>
    <el-form-item label="占位内容">
      <el-input v-model="data.placeholder" placeholder="占位内容"></el-input>
    </el-form-item>
    <el-form-item label="默认值">
      <el-input v-model="data.valueDefault" placeholder="默认值"></el-input>
    </el-form-item>
    <el-form-item label="前缀">
      <el-input v-model="data.prepend" placeholder="前缀"></el-input>
    </el-form-item>
    <el-form-item label="后缀">
      <el-input v-model="data.append" placeholder="后缀"></el-input>
    </el-form-item>
    <el-form-item label="最大长度">
      <el-input-number v-model="data.maxlength" controls-position="right" placeholder="最大长度"></el-input-number>
    </el-form-item>
    <el-form-item label="显示计数" v-if="data.type != 'password'">
      <el-switch v-model="data.showWordLimit"></el-switch>
    </el-form-item>
    <el-form-item label="是否只读">
      <el-switch v-model="data.readonly"></el-switch>
    </el-form-item>
    <el-form-item label="是否可见">
      <el-switch v-model="data.display"></el-switch>
    </el-form-item>
    <el-form-item label="详情是否显示边框">
      <el-switch v-model="data.showBorder"></el-switch>
    </el-form-item>
    <el-form-item label="校验">
      <br />是否必填：
      <el-switch v-model="data.required"></el-switch>
      <el-input v-model.lazy="data.pattern" placeholder="正则表达式"></el-input>
    </el-form-item>
    <el-form-item label="是否动态显示">
      <el-switch v-model="data.isShowCondition"></el-switch>
    </el-form-item>
    <el-form-item v-if="data.isShowCondition">
      <div>
        显隐字段
      </div>
      <div v-for="(item, index) in data.condition" :key="index">
        <el-input v-model="item.conditionValue" placeholder="条件值" style="width: 89%;margin-bottom:5px"></el-input>
        <el-select v-model="item.controlFields" value-key="key" style="width: 89%;margin-bottom:5px" multiple placeholder="请选择显隐字段" @change="handleChange(item.controlFields)">
          <el-option v-for="i in controlElement" :key="i.key" :label="i.value" :value="i"></el-option>
        </el-select>
        <a-icon type="plus-circle" style="margin-left: 5px" theme="twoTone" @click="copyCondition()" />
        <a-icon
          type="minus-circle"
          style="margin-left: 5px"
          theme="twoTone"
          twoToneColor="red"
          v-if="data.condition.length > 1"
          @click="delCondition(index)"
        />
      </div>
    </el-form-item>
    <el-form-item label="url">
      <el-input v-model="data.url" placeholder="http://"></el-input>
    </el-form-item>
    <el-form-item label="url跳转提示">
      <br />是否提示：
      <el-switch v-model="data.urlPrompt"></el-switch>
      <el-input v-if="data.urlPrompt" v-model="data.urlPromptValue" :placeholder="'是否跳转到 ' + data.url"></el-input>
    </el-form-item>
    <el-form-item label="弹框选择赋值"> <el-switch v-model="data.manualAssign"></el-switch></el-form-item>
    <el-form-item label="被自动赋值覆盖"><el-switch v-model="data.assignOverride"></el-switch></el-form-item>
    <el-form-item label="绑定数据选择器">
      <data-selector-select multiple :value="data.selectors" @on-change="dataSelectorChange"></data-selector-select>
    </el-form-item>
    <el-form-item label="被动赋值字段" v-if="formConfig">
      <el-select multiple v-model="data.assignFields">
        <div v-for="column in formConfig.column" :key="column.prop">
          <el-option v-if="column.type !== 'dynamic'" :label="column.label" :key="column.prop" :value="column.prop"></el-option>
        </div>
      </el-select>
    </el-form-item>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import DataSelectorSelect from '@/components/DataSelectorSelect.vue';
import { resetControlData } from '../widget/index';

const props = defineProps<{
  data: any;
  formConfig?: any;
}>();

const emit = defineEmits<{
  (e: 'changeCondition', value: any): void;
}>();

const validator = ref({
  type: null,
  required: null,
  pattern: null,
  length: null,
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
  Object.keys(validator.value).forEach((key) => {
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
    controlFields: [],
  });
};

const delCondition = (index: number) => {
  props.data.condition.splice(index, 1);
  forceUpdate();
};

const handleChange = (controlFields: any) => {
  emit('changeCondition', controlFields);
};

watch(() => props.data.required, (val) => {
  if (val) validator.value.required = { required: true, message: `${props.data.label}必须填写` };
  else validator.value.required = null;
  generateRule();
});

watch(() => props.data.pattern, (val) => {
  if (val) validator.value.pattern = { pattern: new RegExp(val), message: `${props.data.label}格式不匹配` };
  else validator.value.pattern = null;
  generateRule();
});
</script>

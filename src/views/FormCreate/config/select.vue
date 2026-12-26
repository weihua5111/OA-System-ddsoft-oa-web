<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import Draggable from 'vuedraggable';
import { resetControlData } from '../widget/index';

const props = defineProps<{
  data: any;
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

const dicOption = ref('1');
const dicCopy = ref<any[]>(JSON.parse(JSON.stringify(props.data.dicData)));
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

const handleRemoveFields = (index: number | string) => {
  props.data.dicData.splice(Number(index), 1);
};

const handleAddFields = () => {
  const i = Math.ceil(Math.random() * 99999);
  props.data.dicData.push({ label: `字段${i}`, value: `col_${i}` });
};

const handleTabClick = (tab: any) => {
  const { name } = tab;
  if (name == '1') {
    delete props.data.dicUrl;
    delete props.data.dicMethod;
    if (props.data.dicData.length == 0) props.data.dicData = JSON.parse(JSON.stringify(dicCopy.value));
  } else {
    props.data.dicData = [];
    props.data.dicUrl = '';
  }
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
    if (val) validator.value.required = { required: true, message: `请选择${props.data.label}` };
    else validator.value.required = null;
    generateRule();
  }
);

watch(
  () => props.data.dicData,
  val => {
    if (val && val.length > 0 && !Object.is(val, dicCopy.value)) dicCopy.value = JSON.parse(JSON.stringify(val));
  },
  { deep: true }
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
    <ElFormItem label="是否多选">
      <ElSwitch v-model="data.multiple"></ElSwitch>
    </ElFormItem>
    <ElFormItem v-if="data.multiple" label="是否可拖拽（需引入sortable.js）">
      <ElSwitch v-model="data.drag"></ElSwitch>
    </ElFormItem>
    <ElFormItem v-if="data.multiple" label="多选数量限制">
      <ElInputNumber
        v-model="data.limit"
        controls-position="right"
        placeholder="多选限制"
        :min="0"
        :max="data.dicData.length"
      ></ElInputNumber>
    </ElFormItem>
    <ElFormItem label="字典配置">
      <br />
      <ElTabs v-model="dicOption" stretch @tab-click="handleTabClick">
        <ElTabPane label="静态数据" name="1">
          <Draggable tag="ul" :list="data.dicData" :group="{ name: 'dic' }" ghost-class="ghost" handle=".drag-item">
            <li v-for="(item, index) in data.dicData" :key="index">
              <i class="drag-item el-icon-s-operation" style="font-size: 16px; margin: 0 5px; cursor: move"></i>
              <ElInput
                v-model="item.label"
                style="margin-right: 5px"
                :size="'mini' as any"
                placeholder="label"
              ></ElInput>
              <ElInput v-model="item.value" :size="'mini' as any" placeholder="value"></ElInput>
              <ElButton
                circle
                plain
                type="danger"
                :size="'mini' as any"
                @click="handleRemoveFields(index)"
                icon="el-icon-minus"
                style="padding: 4px; margin-left: 5px"
              ></ElButton>
            </li>
          </Draggable>
          <div style="margin-left: 22px">
            <ElButton link @click="handleAddFields">添加列</ElButton>
          </div>
        </ElTabPane>
        <ElTabPane label="远端数据" name="2">
          网址
          <ElInput v-model="data.dicUrl" placeholder="远端数据字典网址"></ElInput>
          请求方法
          <ElSelect v-model="data.dicMethod" placeholder="请求方法" style="width: 100%">
            <ElOption label="POST" value="post"></ElOption>
            <ElOption label="GET" value="get"></ElOption>
          </ElSelect>
        </ElTabPane>
      </ElTabs>
    </ElFormItem>
    <ElFormItem label="尺寸">
      <ElRadioGroup v-model="data.size" :size="'mini' as any">
        <ElRadioButton label="medium">正常</ElRadioButton>
        <ElRadioButton label="small">小</ElRadioButton>
        <ElRadioButton label="mini">超小</ElRadioButton>
      </ElRadioGroup>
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
    <ElFormItem label="是否可清空">
      <ElSwitch v-model="data.clearable"></ElSwitch>
    </ElFormItem>
    <ElFormItem label="是否可搜索">
      <ElSwitch v-model="data.filterable"></ElSwitch>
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
    <ElFormItem label="是否必填">
      <ElSwitch v-model="data.required"></ElSwitch>
    </ElFormItem>
  </div>
</template>

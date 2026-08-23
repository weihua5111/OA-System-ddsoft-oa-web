<template>
  <div>
    <el-form-item label="占位内容">
      <el-input v-model="data.placeholder" placeholder="占位内容"></el-input>
    </el-form-item>
    <el-form-item label="默认值">
      <el-input v-model="data.valueDefault" placeholder="默认值"></el-input>
    </el-form-item>
    <el-form-item label="是否多选">
      <el-switch v-model="data.multiple"></el-switch>
    </el-form-item>
    <el-form-item label="是否可拖拽（需引入sortable.js）" v-if="data.multiple">
      <el-switch v-model="data.drag"></el-switch>
    </el-form-item>
    <el-form-item label="多选数量限制" v-if="data.multiple">
      <el-input-number
        v-model="data.limit"
        controls-position="right"
        placeholder="多选限制"
        :min="0"
        :max="data.dicData.length"
      ></el-input-number>
    </el-form-item>
    <el-form-item label="字典配置">
      <br />
      <el-tabs v-model="dicOption" stretch @tab-click="handleTabClick">
        <el-tab-pane label="静态数据" name="1">
          <draggable
            tag="ul"
            :list="data.dicData"
            :group="{ name: 'dic' }"
            ghost-class="ghost"
            handle=".drag-item"
          >
            <li v-for="(item, index) in data.dicData" :key="index">
              <i
                class="drag-item el-icon-s-operation"
                style="font-size: 16px; margin: 0 5px; cursor: move;"
              ></i>
              <el-input
                style="margin-right: 5px;"
                size="mini"
                v-model="item.label"
                placeholder="label"
              ></el-input>
              <el-input size="mini" v-model="item.value" placeholder="value"></el-input>
              <el-button
                @click="handleRemoveFields(index)"
                circle
                plain
                type="danger"
                size="mini"
                icon="el-icon-minus"
                style="padding: 4px;margin-left: 5px;"
              ></el-button>
            </li>
          </draggable>
          <div style="margin-left: 22px;">
            <el-button link @click="handleAddFields">添加列</el-button>
          </div>
        </el-tab-pane>
        <el-tab-pane label="远端数据" name="2">
          网址
          <el-input v-model="data.dicUrl" placeholder="远端数据字典网址"></el-input>请求方法
          <el-select v-model="data.dicMethod" placeholder="请求方法" style="width: 100%;">
            <el-option label="POST" value="post"></el-option>
            <el-option label="GET" value="get"></el-option>
          </el-select>
        </el-tab-pane>
      </el-tabs>
    </el-form-item>
    <el-form-item label="尺寸">
      <el-radio-group v-model="data.size" size="mini">
        <el-radio-button label="medium">正常</el-radio-button>
        <el-radio-button label="small">小</el-radio-button>
        <el-radio-button label="mini">超小</el-radio-button>
      </el-radio-group>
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
    <el-form-item label="是否可清空">
      <el-switch v-model="data.clearable"></el-switch>
    </el-form-item>
    <el-form-item label="是否可搜索">
      <el-switch v-model="data.filterable"></el-switch>
    </el-form-item>
    <el-form-item label="是否只读">
      <el-switch v-model="data.readonly"></el-switch>
    </el-form-item>
    <el-form-item label="是否禁用">
      <el-switch v-model="data.disabled"></el-switch>
    </el-form-item>
    <el-form-item label="是否可见">
      <el-switch v-model="data.display"></el-switch>
    </el-form-item>
    <el-form-item label="详情是否显示边框">
      <el-switch v-model="data.showBorder"></el-switch>
    </el-form-item>
    <el-form-item label="是否必填">
      <el-switch v-model="data.required"></el-switch>
    </el-form-item>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import Draggable from 'vuedraggable';
import { resetControlData } from '../widget/index';

const props = defineProps<{
  data: any;
}>();

const emit = defineEmits<{
  (e: 'changeCondition', value: any): void;
}>();

const validator = ref({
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

const handleRemoveFields = (index: number) => {
  props.data.dicData.splice(index, 1);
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
  if (val) validator.value.required = { required: true, message: `请选择${props.data.label}` };
  else validator.value.required = null;
  generateRule();
});

watch(() => props.data.dicData, (val) => {
  if (val && val.length > 0 && !Object.is(val, dicCopy.value)) dicCopy.value = JSON.parse(JSON.stringify(val));
}, { deep: true });
</script>

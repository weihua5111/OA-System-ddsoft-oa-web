<script setup lang="ts">
import { computed } from 'vue';
import { fields as fieldsData } from '../fieldsConfig';
import dynamicChildColumn from '../config/dynamicChildColumn.vue';

const props = defineProps<{
  data: Record<string, any>;
  childData: Record<string, any>;
}>();

const emit = defineEmits<{
  (e: 'changeCondition', controlFields: any): void;
}>();

const labelWidth = '100px';

const hiddenType = ['tabs', 'group', 'title', 'font', 'elDivider'];
const hiddenSpan = ['tabs', 'group', 'title', 'font'];

function isHiddenType(type: string) {
  return hiddenType.includes(type);
}

function isHiddenSpan(type: string) {
  return hiddenSpan.includes(type);
}

const dateArr = [
  'year',
  'month',
  'week',
  'date',
  'datetime',
  'time',
  'daterange',
  'timerange',
  'datetimerange',
  'dates'
];

const getComponent = computed(() => {
  const prefix = 'config-';
  const { type } = props.data;
  let result = 'input';

  if ([undefined, 'input', 'password'].includes(type)) result = 'input';
  else if (dateArr.includes(type)) result = 'date';
  else result = type || 'input';
  return prefix + result;
});

function getDisabled(item: { type: string }) {
  if (['title', 'font', 'elDivider', 'showHidden'].includes(item.type)) {
    return true;
  }
  return false;
}

function handleChangeCondition(controlFields: any) {
  emit('changeCondition', controlFields);
}

async function handleChangeType(type: string) {
  if (type && props.data) {
    const config = await getConfigByType(type);
    if (config) {
      config.prop = props.data.prop;
      for (const key in config) {
        if (Object.hasOwn(config, key) && !['icon', 'label', 'span'].includes(key)) {
          props.data[key] = config[key];
        }
      }
    }
  }
}

async function getConfigByType(type: string): Promise<Record<string, any> | null> {
  const defaultConfig: Record<string, Record<string, any>> = {
    input: { placeholder: '请输入', maxlength: 200, showWordLimit: true },
    textarea: { placeholder: '请输入', maxlength: 500, showWordLimit: true },
    number: { placeholder: '请输入', controls: true, min: 0, max: 999999999 },
    password: { placeholder: '请输入密码', showPassword: true },
    switch: {
      placeholder: '',
      dicData: [
        { label: '是', value: 1 },
        { label: '否', value: 0 }
      ]
    },
    select: { placeholder: '请选择', dicData: [], clearable: true },
    radio: { placeholder: '', dicData: [], border: false },
    checkbox: { placeholder: '', dicData: [], border: false },
    date: { placeholder: '请选择日期', type: 'date', format: 'YYYY-MM-DD', valueFormat: 'YYYY-MM-DD' },
    year: { placeholder: '请选择年份', type: 'year', format: 'YYYY', valueFormat: 'YYYY' },
    month: { placeholder: '请选择月份', type: 'month', format: 'YYYY-MM', valueFormat: 'YYYY-MM' },
    week: { placeholder: '请选择周', type: 'week', format: 'YYYY-wo', valueFormat: 'YYYY-wo' },
    time: { placeholder: '请选择时间', type: 'time', format: 'HH:mm:ss', valueFormat: 'HH:mm:ss' },
    daterange: { placeholder: '请选择日期范围', type: 'daterange', format: 'YYYY-MM-DD', valueFormat: 'YYYY-MM-DD' },
    timerange: { placeholder: '请选择时间范围', type: 'timerange', format: 'HH:mm:ss', valueFormat: 'HH:mm:ss' },
    datetimerange: {
      placeholder: '请选择日期时间范围',
      type: 'datetimerange',
      format: 'YYYY-MM-DD HH:mm:ss',
      valueFormat: 'YYYY-MM-DD HH:mm:ss'
    },
    dates: { placeholder: '请选择多个日期', type: 'dates', format: 'YYYY-MM-DD', valueFormat: 'YYYY-MM-DD' },
    cascader: { placeholder: '请选择', dicData: [], clearable: true, showAllLevels: true },
    tree: { placeholder: '请选择', dicData: [], clearable: true, multiple: false },
    slider: { placeholder: '', showTooltip: true },
    rate: { placeholder: '', max: 5, allowHalf: false },
    color: { placeholder: '请选择颜色', showAlpha: false },
    upload: { placeholder: '请上传', drag: false, multiple: false, limit: 1 },
    img: { placeholder: '请上传图片', listType: 'picture-img', multiple: false, limit: 1 },
    file: { placeholder: '请上传文件', listType: 'picture', multiple: false, limit: 1 },
    editor: { placeholder: '请输入内容' },
    treeSelect: { placeholder: '请选择', dicData: [], clearable: true },
    dynamic: {
      placeholder: '',
      children: { align: 'center', headerAlign: 'center', addBtn: true, delBtn: true, column: [] }
    },
    group: { placeholder: '', column: [] },
    tabs: { placeholder: '', column: [] },
    array: { placeholder: '', min: 0, max: 100 }
  };

  if (defaultConfig[type]) {
    return { ...defaultConfig[type] };
  }
  return null;
}
</script>

<template>
  <div class="widget-config">
    <ElForm v-if="data && Object.keys(data).length > 0" label-suffix="：" :label-width="labelWidth">
      <ElFormItem v-if="!isHiddenType(data.type)" label="类型">
        <ElSelect v-model="data.type" placeholder="请选择类型" @change="handleChangeType">
          <ElOptionGroup v-for="(group, groupIndex) in fieldsData" :key="'group-' + groupIndex" :label="group.title">
            <ElOption
              v-for="(item, itemIndex) in group.list"
              :key="groupIndex + '-' + item.type + '-' + itemIndex"
              :label="item.label"
              :value="item.type"
              :disabled="getDisabled(item)"
            ></ElOption>
          </ElOptionGroup>
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="属性值">
        <ElInput v-model="data.prop" placeholder="属性值" />
      </ElFormItem>
      <ElFormItem label="标题">
        <ElInput v-if="data.type == 'elDivider'" v-model="data.title" placeholder="标题" />
        <ElInput v-else v-model="data.label" placeholder="标题" />
      </ElFormItem>
      <ElFormItem v-if="data.subfield" label="宽度">
        <ElInputNumber v-model="data.width" controls-position="right" placeholder="宽度" :min="100" />
      </ElFormItem>
      <ElFormItem v-if="!data.subfield && !isHiddenSpan(data.type)" label="表单栅格">
        <ElInputNumber v-model="data.span" controls-position="right" placeholder="表单栅格" :min="6" :max="24" />
      </ElFormItem>
      <ElFormItem v-if="!data.subfield && !isHiddenSpan(data.type)" label="标签对齐方式">
        <ElSelect v-model="data.labelPosition" placeholder="默认跟随表单" clearable>
          <ElOption label="左对齐" value="left" />
          <ElOption label="右对齐" value="right" />
          <ElOption label="顶部对齐" value="top" />
        </ElSelect>
      </ElFormItem>
      <component :is="getComponent" :data="data" @changeCondition="handleChangeCondition" />
      <DynamicChildColumn :data="data" :child-data="childData" />
    </ElForm>
    <div v-else class="el-empty" style="margin-top: 100%; text-align: center; color: #909399">
      <p>拖拽字段进行配置</p>
    </div>
  </div>
</template>

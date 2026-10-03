<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import {
  NButton,
  NDivider,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NPopover,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NText
} from 'naive-ui';
import { Icon } from '@iconify/vue';

interface FileConfig {
  fileName: string;
  sheetName: string | undefined;
  sheetList: Array<{ label: string; value: string }>;
  startColumn: string;
  endColumn: string;
  openFileType: string;
}

interface Filter {
  valType: string;
  fileName: string;
  sheetName: string | undefined;
  sheetList: Array<{ label: string; value: string }>;
  cell: string;
  expression: string;
  fixedVal: string;
  filterMode: string;
  modeVal: string;
}

interface Props {
  fileConfig: FileConfig;
  filters: Filter[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update', config: FileConfig): void;
  (e: 'showExpression', index: number): void;
}>();

const localConfig = reactive<FileConfig>({ ...props.fileConfig });
const localFilters = ref<Filter[]>([...props.filters]);

watch(
  () => props.fileConfig,
  val => Object.assign(localConfig, val),
  { deep: true }
);

watch(
  () => props.filters,
  val => {
    localFilters.value = [...val];
  },
  { deep: true }
);

watch(localConfig, () => emit('update', { ...localConfig }), { deep: true });

const valTypeOptions = [
  { label: '单元格数据', value: 'cellVal' },
  { label: '固定值', value: 'fixedVal' },
  { label: '自动表达式', value: 'expression' }
];

const filterModeOptions = [
  { label: '列', value: 'column' },
  { label: '单元格', value: 'cell' }
];

function handleFileNameKeyup() {
  localConfig.sheetList = [
    { label: 'Sheet1', value: 'Sheet1' },
    { label: 'Sheet2', value: 'Sheet2' }
  ];
}

function handleSheetChange() {
  // 处理sheet变更
}

function handleValTypeChange(index: number, val: string) {
  const filter = localFilters.value[index];
  filter.fileName = '';
  filter.sheetName = undefined;
  filter.sheetList = [];
  filter.cell = '';
  filter.expression = '';
  filter.fixedVal = '';
}

function handleFilterFileNameKeyup(_e: KeyboardEvent, index: number) {
  localFilters.value[index].sheetList = [
    { label: 'Sheet1', value: 'Sheet1' },
    { label: 'Sheet2', value: 'Sheet2' }
  ];
}

function copyFilter(index: number) {
  const newFilter = { ...localFilters.value[index] };
  newFilter.valType = 'fixedVal';
  localFilters.value.push(newFilter);
}

function removeFilter(index: number) {
  localFilters.value.splice(index, 1);
}
</script>

<template>
  <NForm label-placement="left" label-width="100">
    <!-- 数据文件选择 -->
    <NFormItem label="选择筛选数据表">
      <NPopover trigger="hover" placement="bottom-start">
        <template #trigger>
          <NIcon :style="{ fontSize: '15px', color: '#18a058' }" aria-hidden="true">
            <Icon icon="ion:-help-circle" aria-hidden="true" />
          </NIcon>
        </template>
        <NSpace vertical>
          <NText>数据文件：指从哪个Excel文件获取数据，填写文件ID。</NText>
          <NText depth="3">如果需要显示文件名称，输入文件ID后，还需要输入"!"号，如：F000030!；</NText>
          <NText>sheet表：指从数据文件获取的sheet列表；</NText>
          <NText>指定数据区域：指从数据文件中获取指定区域的数据，如：A2:C8；</NText>
          <NText>文件格式：打开文件的格式。</NText>
        </NSpace>
      </NPopover>
    </NFormItem>

    <NFormItem label="数据文件">
      <NInput
        v-model:value="localConfig.fileName"
        placeholder="输入文件ID"
        style="width: 235px"
        @keyup="handleFileNameKeyup"
      />
    </NFormItem>

    <NFormItem label="sheet表">
      <NSelect
        v-model:value="localConfig.sheetName"
        placeholder="选择sheet表"
        style="width: 200px"
        :options="localConfig.sheetList"
        @update:value="handleSheetChange"
      />
    </NFormItem>

    <NFormItem label="指定数据区域">
      <NInput v-model:value="localConfig.startColumn" placeholder="开始列，如: A2" style="width: 110px" />
      <NText style="margin: 0 8px">:</NText>
      <NInput v-model:value="localConfig.endColumn" placeholder="结束列，如: B13" style="width: 110px" />
    </NFormItem>

    <NFormItem label="文件格式">
      <NRadioGroup v-model:value="localConfig.openFileType" name="openFileType">
        <NRadio value="xlsx">xlsx</NRadio>
        <NRadio value="pdf">pdf</NRadio>
        <NRadio value="html">html</NRadio>
      </NRadioGroup>
    </NFormItem>

    <!-- 筛选条件 -->
    <NDivider>设置筛选条件</NDivider>

    <NFormItem v-for="(item, index) in localFilters" :key="index" :label="`筛选条件${index + 1}`">
      <NSpace vertical>
        <NSpace align="center">
          <NText>筛选值来源：</NText>
          <NSelect
            v-model:value="item.valType"
            placeholder="选择筛选值来源"
            style="width: 100px"
            :options="valTypeOptions"
            @update:value="val => handleValTypeChange(index, val)"
          />

          <template v-if="item.valType === 'cellVal'">
            <NInput
              v-model:value="item.fileName"
              placeholder="输入文件ID"
              style="width: 135px"
              @keyup="e => handleFilterFileNameKeyup(e, index)"
            />
            <NSelect
              v-model:value="item.sheetName"
              placeholder="选择sheet表"
              style="width: 130px"
              :options="item.sheetList"
            />
            <NInput v-model:value="item.cell" placeholder="输入单元格" style="width: 100px" />
          </template>

          <template v-if="item.valType === 'expression'">
            <NInput
              v-model:value="item.expression"
              placeholder="输入表达式"
              style="width: 380px"
              readonly
              @click="emit('showExpression', index)"
            />
            <NButton @click="emit('showExpression', index)">编辑表达式</NButton>
          </template>

          <template v-if="item.valType === 'fixedVal'">
            <NInput v-model:value="item.fixedVal" placeholder="输入固定值" style="width: 380px" />
          </template>
        </NSpace>

        <NSpace align="center">
          <NText>筛选模式：</NText>
          <NSelect
            v-model:value="item.filterMode"
            placeholder="选择筛选模式"
            style="width: 90px"
            :options="filterModeOptions"
          />
          <NInput v-model:value="item.modeVal" placeholder="输入值" style="width: 120px" />

          <NIcon style="font-size: 18px; cursor: pointer; color: #18a058" aria-hidden="true" @click="copyFilter(index)">
            <Icon icon="ion:-add-circle" aria-hidden="true" />
          </NIcon>
          <NIcon
            v-if="localFilters.length > 1"
            aria-hidden="true"
            style="font-size: 18px; cursor: pointer; color: #d03050"
            @click="removeFilter(index)"
          >
            <Icon icon="ion:-remove-circle" aria-hidden="true" />
          </NIcon>
        </NSpace>
      </NSpace>
    </NFormItem>
  </NForm>
</template>

<script setup lang="ts">
const props = defineProps<{ data: any }>();

const iconList = [
  {
    label: 'element-ui',
    list: ['el-icon-info', 'el-icon-error', 'el-icon-success', 'el-icon-warning', 'el-icon-question']
  }
];

const deepClone = (obj: any) => JSON.parse(JSON.stringify(obj));

const changeFormType = (type: string) => {
  let arr: any[] = [];
  if (type == 'group') {
    const data: any = { type: 'group', label: '分组', column: [] };
    if (!data.prop) data.prop = `${Date.now()}_${Math.ceil(Math.random() * 99999)}`;
    data.column = deepClone(props.data.option.column);
    arr = arr.concat(data);
    props.data.option.column = [];
    props.data.option.group = arr;
  } else {
    props.data.option.group.forEach((g: any) => {
      const a = deepClone(g.column);
      if (a && a.length > 0) {
        arr = arr.concat(a);
      }
    });
    props.data.option.group = [];
    props.data.option.column = arr;
  }
};
</script>

<template>
  <div>
    <ElFormItem label="图标">
      <ElSelect v-model="data.icon" placeholder="选择图标" filterable style="width: 100%">
        <ElOption v-for="item in iconList" :key="item.label" :label="item.label" :value="item.list[0]">
          <div style="display: flex; align-items: center; gap: 8px">
            <span>{{ item.label }}</span>
            <i :class="item.list[0]" style="margin-left: auto"></i>
          </div>
        </ElOption>
      </ElSelect>
    </ElFormItem>
    <ElFormItem label="选项卡表单类型">
      <ElRadioGroup v-model="data.option.formType" @change="(val: any) => changeFormType(val)">
        <ElRadio label>普通</ElRadio>
        <ElRadio label="group">分组</ElRadio>
      </ElRadioGroup>
    </ElFormItem>
    <ElFormItem label="卡片效果">
      <ElSwitch v-model="data.option.card" active-color="#409EFF"></ElSwitch>
    </ElFormItem>
  </div>
</template>

<style lang="scss" scoped></style>

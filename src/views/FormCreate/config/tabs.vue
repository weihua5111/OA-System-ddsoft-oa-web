<template>
  <div>
    <el-form-item label="图标">
      <el-select v-model="data.icon" placeholder="选择图标" filterable style="width: 100%">
        <el-option
          v-for="item in iconList"
          :key="item.label"
          :label="item.label"
          :value="item.list[0]"
        >
          <div style="display: flex; align-items: center; gap: 8px;">
            <span>{{ item.label }}</span>
            <i :class="item.list[0]" style="margin-left: auto;"></i>
          </div>
        </el-option>
      </el-select>
    </el-form-item>
    <el-form-item label="选项卡表单类型">
      <el-radio-group v-model="data.option.formType" @change="changeFormType">
        <el-radio label>普通</el-radio>
        <el-radio label="group">分组</el-radio>
      </el-radio-group>
    </el-form-item>
    <el-form-item label="卡片效果">
      <el-switch v-model="data.option.card" active-color="#409EFF"></el-switch>
    </el-form-item>
  </div>
</template>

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
    const data = { type: 'group', label: '分组', column: [] };
    if (!data.prop) data.prop = Date.now() + '_' + Math.ceil(Math.random() * 99999);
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

<style lang="scss" scoped>
</style>

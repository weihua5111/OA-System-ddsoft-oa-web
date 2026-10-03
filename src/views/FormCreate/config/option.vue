<script setup lang="ts">
defineProps<{
  data: any;
}>();

const iconList = [
  {
    label: 'element-ui',
    list: ['el-icon-info', 'el-icon-error', 'el-icon-success', 'el-icon-warning', 'el-icon-question']
  }
];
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
  </div>
</template>

<style lang="scss" scoped></style>

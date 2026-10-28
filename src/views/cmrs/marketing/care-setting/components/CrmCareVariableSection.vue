<script setup lang="ts">
/**
 * 自动祝福设置 —— 变量说明与特别说明
 *
 * 20261028-chenweihua：原型两页的这一段一样，只有变量清单不同
 * （生日档是 {年龄}，节假日档是 {节日名}），所以清单由页面传入。
 */
import type { CareVariable } from '../careSetting';

interface Props {
  /** 变量清单 */
  variables: CareVariable[];
}

const props = defineProps<Props>();
</script>

<template>
  <div class="crm-care-setting__section">
    <div class="crm-care-setting__row">
      <label class="crm-care-setting__label">变量说明：</label>
      <div class="crm-care-setting__vars">
        <NText class="crm-care-setting__vars-title">祝福内容中变量的使用：</NText>
        <div v-for="item in props.variables" :key="item.name" class="crm-care-setting__var">
          <span class="crm-care-setting__var-name">{{ item.name }}</span>
          <span class="crm-care-setting__var-desc">{{ item.desc }}</span>
        </div>
      </div>
    </div>

    <div class="crm-care-setting__row">
      <label class="crm-care-setting__label">特别说明：</label>
      <NText>修改设置第二天开始生效</NText>
    </div>
  </div>
</template>

<style scoped>
.crm-care-setting__section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.crm-care-setting__row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}

.crm-care-setting__label {
  width: 104px;
  text-align: right;
  flex-shrink: 0;
  line-height: 24px;
}

.crm-care-setting__vars {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 320px;
}

.crm-care-setting__vars-title {
  line-height: 24px;
}

.crm-care-setting__var {
  display: flex;
  gap: 8px;
  line-height: 24px;
}

.crm-care-setting__var-name {
  width: 88px;
  flex-shrink: 0;
}

.crm-care-setting__var-desc {
  flex: 1;
}
</style>

<script setup lang="ts">
/**
 * 自动祝福设置 —— 变量说明与特别说明
 *
 * 20261029-chenweihua：两页的这段结构一样，只有变量清单不同
 * （生日档是 {年龄}，节假日档是 {节日名}），所以变量由页面传进来。
 */
import type { BlessVariable } from '../blessing';

interface Props {
  /** 变量清单 */
  variables: BlessVariable[];
}

const props = defineProps<Props>();

/** 变量说明的引导语（原型原文） */
const VARIABLE_TITLE = '祝福内容中变量的使用：';

/** 特别说明的正文（原型原文：改设置第二天才生效） */
const SPECIAL_NOTE = '修改设置第二天开始生效';
</script>

<template>
  <div class="crm-bless-variable">
    <div class="crm-bless-variable__row">
      <label class="crm-bless-variable__label">变量说明：</label>
      <div class="crm-bless-variable__vars">
        <NText class="crm-bless-variable__vars-title">{{ VARIABLE_TITLE }}</NText>
        <div v-for="item in props.variables" :key="item.name" class="crm-bless-variable__var">
          <span class="crm-bless-variable__var-name">{{ item.name }}</span>
          <span class="crm-bless-variable__var-desc">{{ item.desc }}</span>
        </div>
      </div>
    </div>

    <div class="crm-bless-variable__row">
      <label class="crm-bless-variable__label">特别说明：</label>
      <NText depth="3">{{ SPECIAL_NOTE }}</NText>
    </div>
  </div>
</template>

<style scoped>
.crm-bless-variable {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.crm-bless-variable__row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}

.crm-bless-variable__label {
  width: 104px;
  text-align: right;
  flex-shrink: 0;
  line-height: 24px;
}

.crm-bless-variable__vars {
  display: flex;
  flex-direction: column;
  gap: 4px;
  line-height: 1.8;
}

.crm-bless-variable__vars-title {
  margin-bottom: 2px;
}

.crm-bless-variable__var {
  display: flex;
  gap: 8px;
  font-size: 13px;
}

.crm-bless-variable__var-name {
  font-weight: 600;
  flex-shrink: 0;
}

.crm-bless-variable__var-desc {
  opacity: 0.75;
}
</style>

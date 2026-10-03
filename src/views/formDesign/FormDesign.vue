<script setup lang="ts">
import List from './List.vue';
import GroupList from './GroupList.vue';
import FormMarket from './formMarket.vue';
import IndicatorListNew from './IndicatorListNew.vue';
</script>

<template>
  <div class="form-design-container">
    <!-- 使用 Tab 展示表单设计管理功能 -->
    <NTabs type="line" animated>
      <NTabPane name="list" tab="表单列表">
        <List />
      </NTabPane>
      <NTabPane name="group" tab="表单分类">
        <GroupList />
      </NTabPane>
      <NTabPane name="market" tab="表单市场">
        <FormMarket />
      </NTabPane>
      <NTabPane name="indicator" tab="指标管理">
        <IndicatorListNew />
      </NTabPane>
    </NTabs>
  </div>
</template>

<style scoped>
.form-design-container {
  padding: 16px;
}
</style>

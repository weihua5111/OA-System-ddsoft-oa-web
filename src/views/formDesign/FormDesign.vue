<template>
  <div class="form-design-container">
    <!-- 使用 Tab 展示表单设计管理功能 -->
    <n-tabs type="line" animated>
      <n-tab-pane name="list" tab="表单列表">
        <List />
      </n-tab-pane>
      <n-tab-pane name="group" tab="表单分类">
        <GroupList />
      </n-tab-pane>
      <n-tab-pane name="market" tab="表单市场">
        <FormMarket />
      </n-tab-pane>
      <n-tab-pane name="indicator" tab="指标管理">
        <IndicatorListNew />
      </n-tab-pane>
    </n-tabs>
  </div>
</template>

<script setup lang="ts">
import List from './List.vue'
import GroupList from './GroupList.vue'
import FormMarket from './formMarket.vue'
import IndicatorListNew from './IndicatorListNew.vue'
</script>

<style scoped>
.form-design-container {
  padding: 16px;
}
</style>

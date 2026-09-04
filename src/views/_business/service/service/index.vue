<script setup lang="ts">
/**
 * 服务管理 - 主入口页面
 * @author chenweihua
 */
import { ref } from 'vue';
import { NGrid, NGi, NCard, NTabs, NTab } from 'naive-ui';


defineOptions({
  name: 'ServiceManagement'
});

const activeTab = ref('service');
</script>

<template>
  <NGrid :cols="1" class="h-full">
    <NGi>
      <NCard title="服务管理" :bordered="false" class="h-full">
        <template #header-extra>
          <NTabs v-model:value="activeTab" type="line">
            <NTab name="service">服务专题</NTab>
            <NTab name="platform">办事专题</NTab>
          </NTabs>
        </template>
        <div class="h-full">
          <ServiceList v-if="activeTab === 'service'" />
          <PlatformList v-else-if="activeTab === 'platform'" />
        </div>
      </NCard>
    </NGi>
  </NGrid>
</template>

<script lang="ts">
// 注册子组件
import ServiceList from './ServiceList.vue';
import PlatformList from './platformList.vue';

export default {
  name: 'ServiceManagement',
  components: {
    ServiceList,
    PlatformList
  }
};
</script>

<script setup lang="ts">
/** 模型服务：厂商账号 / 模型实例 / 调试台。20261221-chenweihua：三块能力按运维使用顺序排列。 */
import { ref } from 'vue';
import { NCard, NTabPane, NTabs } from 'naive-ui';
import { useAuth } from '@/hooks/business/auth';
import { AI_PERMS } from '../perms';
import { useAiPageBridge } from '../embed/pageBridge';
import ProviderTab from './ProviderTab.vue';
import ModelTab from './ModelTab.vue';
import PlaygroundTab from './PlaygroundTab.vue';

defineOptions({ name: 'AiModelPage' });

const { hasAuth } = useAuth();
const activeTab = ref('provider');

const TABS: Record<string, { label: string; permission: string }> = {
  provider: { label: '厂商账号', permission: AI_PERMS.providerList.code },
  model: { label: '模型实例', permission: AI_PERMS.modelList.code },
  playground: { label: '调试台', permission: AI_PERMS.modelExecute.code }
};

useAiPageBridge({
  context: () => ({
    page: '模型服务',
    activeTab: activeTab.value,
    activeTabLabel: TABS[activeTab.value]?.label || activeTab.value
  }),
  actions: [
    {
      code: 'model.switch_tab',
      name: '切换模型服务标签页',
      description: '切换厂商账号/模型实例/调试台标签页，参数：{"tab":"provider|model|playground"}',
      confirmText: '确认切换模型服务标签页？',
      run: args => {
        const tab = typeof args.tab === 'string' ? args.tab.trim() : '';
        const meta = TABS[tab];
        if (!meta) throw new Error('tab 仅支持 provider / model / playground');
        if (!hasAuth(meta.permission)) throw new Error(`当前账号缺少「${meta.label}」访问权限 ${meta.permission}`);
        activeTab.value = tab;
        return `已切换到「${meta.label}」`;
      }
    }
  ]
});
</script>

<template>
  <div class="ai-page">
    <div class="ai-page-head">
      <div>
        <h2 class="ai-page-title">模型服务</h2>
        <p class="ai-page-desc">统一管理 OpenAI 兼容厂商、模型实例与价格，调试台验证连通效果</p>
      </div>
    </div>
    <NCard size="small">
      <NTabs v-model:value="activeTab" type="line" animated>
        <NTabPane name="provider" tab="厂商账号">
          <ProviderTab />
        </NTabPane>
        <NTabPane name="model" tab="模型实例" display-directive="show:lazy">
          <ModelTab />
        </NTabPane>
        <NTabPane name="playground" tab="调试台" display-directive="show:lazy">
          <PlaygroundTab />
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.ai-page {
  padding: 16px;
}
.ai-page-head {
  margin-bottom: 12px;
}
.ai-page-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}
.ai-page-desc {
  margin: 4px 0 0;
  font-size: 12px;
  opacity: 0.6;
}
</style>

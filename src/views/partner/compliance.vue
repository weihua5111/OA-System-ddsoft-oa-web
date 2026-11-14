<script setup lang="ts">
// 20261114-chenweihua：合规与复审（周期性复审 / 外部核验 KYB / 敏感信息变更管控 / 退出前置检查清单）。
// 依赖：components/PvReviewPanel、PvKybPanel、PvSensitivePanel、PvExitChecklist（各区块自持数据层读与动作）。
// 被依赖：伙伴治理域菜单「合规与复审」。
// 约束：退出前置检查为阻断式硬规则（存在阻塞项即禁止退出），由 PvExitChecklist 负责禁用与原因提示；
//       本页只做分区与说明，不复制业务判断。
import { ref } from 'vue';
import PvExitChecklist from './components/PvExitChecklist.vue';
import PvKybPanel from './components/PvKybPanel.vue';
import PvPage from './components/PvPage.vue';
import PvReviewPanel from './components/PvReviewPanel.vue';
import PvSensitivePanel from './components/PvSensitivePanel.vue';

// 文件名由实现约定固定为 compliance.vue，组件名显式声明以满足多词命名约束
defineOptions({ name: 'PartnerCompliancePage' });

const tab = ref('review');

function onTab(value: string | number | null): void {
  tab.value = value === null ? 'review' : String(value);
}
</script>

<template>
  <PvPage
    title="合规与复审"
    desc="周期性复审 + 外部核验（KYB）+ 敏感信息变更管控 + 退出前置检查清单：把合规做成持续动作，而不是准入时的一次检查。"
  >
    <NTabs :value="tab" type="line" animated @update:value="onTab">
      <NTabPane name="review" tab="周期性复审">
        <PvReviewPanel />
      </NTabPane>
      <NTabPane name="kyb" tab="外部核验 KYB">
        <PvKybPanel />
      </NTabPane>
      <NTabPane name="sensitive" tab="敏感信息变更管控">
        <PvSensitivePanel />
      </NTabPane>
    </NTabs>

    <NCard title="退出前置检查清单" size="small" :bordered="false">
      <template #header-extra>
        <span class="cf-extra">任一检查项阻塞即禁止退出，须先清零未决事项</span>
      </template>
      <PvExitChecklist />
    </NCard>
  </PvPage>
</template>

<style scoped>
.cf-extra {
  font-size: 12px;
  color: var(--pv-faint);
}
</style>

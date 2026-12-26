<script setup lang="ts">
/**
 * 印章台账（集团主数据）
 *
 * 依赖：仓储 listSeals、listContracts（用印次数由合同用印记录聚合）
 * 被依赖：合同中心路由
 * 约束：只登记印章与用印记录，不含审批与电子签章；停用印章单列状态。
 */
import { ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import { contractRepository } from '../adapters';
import ContractPage from '../components/ContractPage.vue';
import type { Seal } from '../model/types';

defineOptions({ name: 'ContractHubSeals' });

const seals = ref<Seal[]>([]);
contractRepository.listSeals().then(list => {
  seals.value = list;
});

const sealStatus = {
  active: { label: '在用', type: 'success' as const },
  sealed: { label: '已停用', type: 'default' as const }
};
</script>

<template>
  <ContractPage title="印章台账" desc="集团印章统一登记，用印记录归属合同；不含审批与电子签章">
    <template #actions>
      <NButton size="small" disabled title="后端接口接入后开放">登记印章</NButton>
    </template>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">印章清单</h3>
        <span class="ch-panel-extra">{{ seals.length }} 枚 · 用印次数可核对</span>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th>印章名称</th>
            <th>类型</th>
            <th>保管人</th>
            <th>累计用印</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in seals" :key="s.id">
            <td>{{ s.name }}</td>
            <td>{{ s.type }}</td>
            <td>{{ s.keeper }}</td>
            <td class="ch-num">{{ s.usageCount }}</td>
            <td>
              <NTag :type="sealStatus[s.status].type" size="small" :bordered="false">
                {{ sealStatus[s.status].label }}
              </NTag>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">用印登记说明</h3>
        <span class="ch-panel-extra">线下用印，合同维度登记</span>
      </div>
      <p class="note">
        每份合同的用印记录在其详情「文档」页签登记，包含印章名称、用印日期、份数、用途与经办人。
        本页只维护印章主数据；用印审批由线下流程完成，系统中不接审批引擎、不做电子签章。
      </p>
    </div>
  </ContractPage>
</template>

<style scoped>
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.data-table th,
.data-table td {
  padding: 9px 10px;
  border-bottom: 1px solid var(--ch-border-soft);
  text-align: left;
  white-space: nowrap;
}
.data-table th {
  color: var(--ch-muted);
  font-weight: 600;
}
.data-table td {
  color: var(--ch-text-2);
}
.note {
  margin: 0;
  color: var(--ch-text-2);
  font-size: 13px;
  line-height: 1.7;
}
</style>

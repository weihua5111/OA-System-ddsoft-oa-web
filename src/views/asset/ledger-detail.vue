<script setup lang="ts">
// 20261220-chenweihua：资产详情独立页（摘要卡 + 懒加载页签 + 履历打印）。
// 依赖：asset-detail 接口、use-asset-detail、components/detail/*、AssetBomPanel、AsPage/AsPanel、demo/source。
// 被依赖：路由 /asset/ledger/:id（name=asset_ledger_detail）。
// 约束：演示态不发任何后端请求（渲染演示空态）；后台态一律按真实 ID/编码请求，不做 ID 形态过滤。
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getAssetDetailLifecycle } from '@/service/api/asset-detail';
import { useAuth } from '@/hooks/business/auth';
import type { AssetLifecycleVO } from '@/types/api/asset-detail';
import { setDemoMode } from './demo/mode';
import { demoLifecycle } from './demo/detail';
import { isBackendMode, reloadAssetData } from './demo/source';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AssetBomPanel from './components/AssetBomPanel.vue';
import DetailAttachments from './components/detail/DetailAttachments.vue';
import DetailAudit from './components/detail/DetailAudit.vue';
import DetailBasic from './components/detail/DetailBasic.vue';
import DetailBills from './components/detail/DetailBills.vue';
import DetailDemoEmpty from './components/detail/DetailDemoEmpty.vue';
import DetailDemoOps from './components/detail/DetailDemoOps.vue';
import DetailDepreciations from './components/detail/DetailDepreciations.vue';
import DetailEvents from './components/detail/DetailEvents.vue';
import DetailLabels from './components/detail/DetailLabels.vue';
import DetailPlaceholder from './components/detail/DetailPlaceholder.vue';
import DetailPrintView from './components/detail/DetailPrintView.vue';
import DetailSummary from './components/detail/DetailSummary.vue';
import { errorText, useAssetCard } from './composables/use-asset-detail';
import { ASSET_M2_PERMS, ASSET_PERMS } from './perms';

defineOptions({ name: 'AssetLedgerDetail' });

// 20261220-chenweihua：写操作/导出入口按权限门控，浏览类入口不门控。
const { hasAuth } = useAuth();
const route = useRoute();
const router = useRouter();
const assetId = computed(() => String(route.params.id ?? ''));
const activeTab = ref('basic');

const backendMode = computed(() => isBackendMode());
const switching = ref(false);
const { card, loading, error, load } = useAssetCard(assetId);

// 履历导出：先拉 /lifecycle，再打开打印友好视图（PDF 由浏览器打印生成）
const printShow = ref(false);
const printLoading = ref(false);
const printError = ref('');
const lifecycle = ref<AssetLifecycleVO | null>(null);

async function loadLifecycle(): Promise<void> {
  const id = assetId.value;
  if (!id) {
    printError.value = '缺少资产 ID';
    return;
  }
  if (!isBackendMode()) {
    // 演示态读演示种子，不发任何后端请求
    const data = demoLifecycle(id);
    lifecycle.value = data;
    printError.value = data ? '' : '演示数据里没有这张资产';
    return;
  }
  printLoading.value = true;
  printError.value = '';
  try {
    const data = await getAssetDetailLifecycle(id);
    if (!data) {
      lifecycle.value = null;
      printError.value = '后端未返回履历数据';
      return;
    }
    lifecycle.value = data;
  } catch (e) {
    lifecycle.value = null;
    printError.value = errorText(e);
  } finally {
    printLoading.value = false;
  }
}

async function onSwitchToBackend(): Promise<void> {
  if (switching.value) return;
  switching.value = true;
  try {
    setDemoMode(false);
    await reloadAssetData();
    load();
  } finally {
    switching.value = false;
  }
}

// 顶栏演示开关外部切换时：切到后台态自动加载；切回演示态由模板切换到演示空态
watch(backendMode, isBackend => {
  if (switching.value) return;
  if (isBackend) load();
});

function openPrint(): void {
  printShow.value = true;
  lifecycle.value = null;
  loadLifecycle();
}

function goBack(): void {
  router.push('/asset/ledger');
}

/** 发起单据跳到单据中心并带 assetNo（后端暂无按资产预建单据的接口，不伪造创建请求） */
function goBill(): void {
  const no = card.value?.assetNo;
  router.push({ path: '/asset/bill', query: no ? { assetNo: no } : {} });
}

function openLabels(): void {
  activeTab.value = 'labels';
}
</script>

<template>
  <AsPage
    title="资产详情"
    desc="一物一档：基本信息（含财务/运维）+ 事件时间轴 + 关联单据 + 折旧明细 + 附件 + 标签 + 审计轨迹 + 组件清单 + 维修履历/盘点记录。"
  >
    <template #actions>
      <NButton size="small" @click="goBack">返回台账</NButton>
      <NButton v-if="hasAuth(ASSET_PERMS.infoExport.code)" size="small" :loading="printLoading" @click="openPrint">
        导出履历
      </NButton>
      <template v-if="backendMode">
        <NButton size="small" @click="openLabels">打印标签</NButton>
        <NButton
          v-if="hasAuth(ASSET_M2_PERMS.billAdd.code)"
          size="small"
          type="primary"
          :disabled="!card"
          @click="goBill"
        >
          发起单据
        </NButton>
      </template>
    </template>

    <DetailDemoEmpty v-if="!backendMode && !card" :switching="switching" @switch="onSwitchToBackend" @back="goBack" />

    <template v-else>
      <DetailSummary :card="card" :loading="loading" :error="error" @retry="load" @back="goBack" />

      <AsPanel title="资产档案">
        <NTabs v-model:value="activeTab" type="line" size="small" class="detail-tabs">
          <NTabPane name="basic" tab="基本信息" display-directive="show:lazy">
            <DetailBasic :card="card" :loading="loading" :error="error" @retry="load" />
          </NTabPane>

          <NTabPane name="events" tab="事件时间轴" display-directive="show:lazy">
            <DetailEvents :asset-id="assetId" />
          </NTabPane>

          <NTabPane name="bills" tab="关联单据" display-directive="show:lazy">
            <DetailBills :asset-id="assetId" />
          </NTabPane>

          <NTabPane name="depreciations" tab="折旧明细" display-directive="show:lazy">
            <DetailDepreciations :asset-id="assetId" />
          </NTabPane>

          <NTabPane name="attachments" tab="附件" display-directive="show:lazy">
            <DetailAttachments :asset-id="assetId" />
          </NTabPane>

          <NTabPane name="labels" tab="标签" display-directive="show:lazy">
            <DetailLabels :asset-id="assetId" :asset-name="card?.assetName" :asset-no="card?.assetNo" />
          </NTabPane>

          <NTabPane name="audit" tab="审计轨迹" display-directive="show:lazy">
            <DetailAudit :asset-id="assetId" />
          </NTabPane>

          <NTabPane name="bom" tab="组件清单（BOM）" display-directive="show:lazy">
            <AssetBomPanel :asset-id="assetId" />
          </NTabPane>

          <NTabPane name="work-orders" tab="维修履历" display-directive="show:lazy">
            <DetailDemoOps v-if="!backendMode" :asset-id="assetId" kind="workOrders" />
            <DetailPlaceholder
              v-else
              title="维修履历"
              desc="维修工单表尚未建，待批次 2 落地后接入 /asset/info/{id}/work-orders；当前不展示模拟工单。"
            />
          </NTabPane>

          <NTabPane name="inventories" tab="盘点记录" display-directive="show:lazy">
            <DetailDemoOps v-if="!backendMode" :asset-id="assetId" kind="inventories" />
            <DetailPlaceholder
              v-else
              title="盘点记录"
              desc="盘点计划/快照/结果三表尚未建，待批次 2 落地后接入 /asset/info/{id}/inventories；当前不展示模拟盘点记录。"
            />
          </NTabPane>
        </NTabs>
      </AsPanel>

      <DetailPrintView
        :show="printShow"
        :loading="printLoading"
        :error="printError"
        :data="lifecycle"
        @close="printShow = false"
        @retry="loadLifecycle"
      />
    </template>
  </AsPage>
</template>

<style scoped>
.detail-tabs :deep(.n-tabs-pane-wrapper) {
  padding-top: 12px;
}
</style>

<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 表单设计页 /reservation/admin/form：先选服务，再按申请/服务/评价三段分别设计表单。
 * 每段由 FormDesigner 包装 FcDesigner；保存时后端自动升版本（前端不传 version）。
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NSelect, NTabPane, NTabs } from 'naive-ui';
import { serviceApi } from '@/service/api/reservation';
import FormDesigner from '../../components/FormDesigner.vue';
import RsvEmpty from '../../components/RsvEmpty.vue';
import RsvIcon from '../../components/RsvIcon.vue';
import RsvPageHead from '../../components/RsvPageHead.vue';

const services = ref<{ label: string; value: number }[]>([]);
const serviceId = ref<number | null>(null);
const loading = ref(false);
const loadFailed = ref(false);

// 三段表单：申请/服务/评价，各对应后端 FeRsvFormDef.formType 的一个值
const SEGMENTS: { type: 'apply' | 'service' | 'review'; name: string }[] = [
  { type: 'apply', name: '申请表单' },
  { type: 'service', name: '服务表单' },
  { type: 'review', name: '评价表单' }
];

const selectedService = computed(() => services.value.find(s => s.value === serviceId.value) ?? null);

async function loadServices() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const res = await serviceApi.page({ pageNum: 1, pageSize: 200 });
    if (res?.error) {
      services.value = [];
      loadFailed.value = true;
      return;
    }
    const rows = (res.data as unknown as { rows?: Array<Record<string, unknown>> } | null)?.rows ?? [];
    services.value = rows.map(s => ({
      label: (s.serviceName as string) || (s.name as string) || String(s.id),
      value: Number(s.id)
    }));
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[admin/form] load services failed:', e);
    services.value = [];
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(loadServices);
</script>

<template>
  <div class="rsv-page form-admin">
    <RsvPageHead
      title="表单设计"
      icon="file"
      subtitle="按服务维护申请/服务/评价三段表单，保存时自动升版本，旧版本保留给存量订单还原"
    />

    <section class="rsv-panel form-admin__bar-panel">
      <div class="rsv-toolbar">
        <span class="form-admin__label">服务：</span>
        <NSelect
          class="form-admin__select"
          :value="serviceId"
          :options="services"
          placeholder="选择服务"
          filterable
          clearable
          :loading="loading"
          @update:value="(v: number | null) => (serviceId = v ?? null)"
        />
        <NButton secondary size="small" :loading="loading" @click="loadServices">
          <template #icon>
            <RsvIcon name="refresh" :size="15" />
          </template>
          刷新服务
        </NButton>
        <div v-if="selectedService" class="form-admin__current">
          <span class="rsv-chip rsv-chip--primary">当前服务</span>
          <strong>{{ selectedService.label }}</strong>
          <span class="rsv-faint">编号 #{{ selectedService.value }}</span>
        </div>
        <span v-else class="rsv-faint form-admin__hint">未选择服务，选择后即可编辑三段表单</span>
      </div>
    </section>

    <div v-if="loadFailed" class="rsv-panel">
      <RsvEmpty
        icon="warn"
        title="服务列表加载失败"
        description="无法加载可选服务，请检查网络或稍后重试；已填写的表单草稿不受影响。"
      >
        <NButton type="primary" size="small" :loading="loading" @click="loadServices">重新加载</NButton>
      </RsvEmpty>
    </div>

    <div v-else-if="!serviceId" class="rsv-panel form-admin__guide">
      <RsvEmpty
        icon="file"
        title="请先选择服务"
        description="表单按服务分别维护。请在上方「服务」下拉中选择要配置的服务，随后将显示申请/服务/评价三段表单设计器。"
      >
        <NButton v-if="!loading && !services.length" secondary type="primary" size="small" @click="loadServices">
          刷新服务列表
        </NButton>
      </RsvEmpty>
    </div>

    <section v-else class="rsv-panel form-admin__designer-panel">
      <NTabs class="form-admin__tabs" type="line" size="small">
        <NTabPane v-for="seg in SEGMENTS" :key="seg.type" :name="seg.type" :tab="seg.name">
          <template #tab>{{ seg.name }}</template>
          <FormDesigner :service-id="serviceId" :form-type="seg.type" :form-type-name="seg.name" />
        </NTabPane>
      </NTabs>
    </section>
  </div>
</template>

<style scoped>
.form-admin__bar-panel {
  padding: 12px 16px;
}
.form-admin__label {
  font-size: 12.5px;
  color: var(--pv-muted);
}
.form-admin__select {
  width: 280px;
  max-width: 100%;
}
.form-admin__current {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: var(--pv-text);
}
.form-admin__hint {
  font-size: 12px;
}
.form-admin__guide {
  padding: 4px 16px;
}
.form-admin__designer-panel {
  padding: 6px 12px 12px;
}
.form-admin__tabs :deep(.n-tabs-nav) {
  margin-bottom: 8px;
}
@media (max-width: 640px) {
  .form-admin__select {
    flex: 1 1 180px;
    width: auto;
  }
  .form-admin__current {
    flex-basis: 100%;
  }
}
</style>

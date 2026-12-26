<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 表单设计页 /reservation/admin/form：先选服务，再按三段表单（申请/服务/评价）分开编辑。
 * 每段用 FormDesigner 包装项目全局 FcDesigner；保存时后端自动升版本（无需前端算 version）。
 *
 * 依赖：serviceApi（服务下拉）、FormDesigner 组件。
 */
import { onMounted, ref } from 'vue';
import { NCard, NSelect, NSpace, NTabPane, NTabs } from 'naive-ui';
import { serviceApi } from '@/service/api/reservation';
import FormDesigner from '../../components/FormDesigner.vue';

const services = ref<{ label: string; value: number }[]>([]);
const serviceId = ref<number | null>(null);

// 三段表单：申请/服务/评价，各对应后端 FeRsvFormDef.formType 的一个值
const SEGMENTS: { type: 'apply' | 'service' | 'review'; name: string }[] = [
  { type: 'apply', name: '申请表单' },
  { type: 'service', name: '服务表单' },
  { type: 'review', name: '评价表单' }
];

onMounted(async () => {
  try {
    const res = await serviceApi.page({ pageNum: 1, pageSize: 200 });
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
  }
});
</script>

<template>
  <div class="form-admin">
    <NCard size="small" title="表单设计">
      <NSpace align="center" class="form-admin__bar">
        <span>服务：</span>
        <NSelect
          :value="serviceId"
          :options="services"
          placeholder="选择服务"
          style="width: 280px"
          clearable
          @update:value="(v: number | null) => (serviceId = v)"
        />
      </NSpace>

      <NTabs type="line" class="form-admin__tabs">
        <NTabPane v-for="seg in SEGMENTS" :key="seg.type" :name="seg.type" :tab="seg.name">
          <FormDesigner :service-id="serviceId" :form-type="seg.type" :form-type-name="seg.name" />
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.form-admin {
  padding: 4px;
}
.form-admin__bar {
  margin-bottom: 12px;
}
</style>

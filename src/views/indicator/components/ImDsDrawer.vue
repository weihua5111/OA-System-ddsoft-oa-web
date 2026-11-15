<script setup lang="ts">
/**
 * 指标在线动态监测 — 数据源设置抽屉
 * 依赖：../data/service、../store
 * 被依赖：ImToolbar.vue
 * 约束：接口模式复用宿主统一 request 与登录态，本抽屉不持有 apiBase / token。
 */
import { computed, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { useMessage } from 'naive-ui';
import { DS } from '../data/service';
import type { ConnectionResult, DsMode, RequestTrace } from '../data/service';
import { useIndicatorStore } from '../store';

const props = defineProps<{ show: boolean }>();
const emit = defineEmits<{ (e: 'update:show', value: boolean): void }>();

const message = useMessage();
const store = useIndicatorStore();

const mode = ref<DsMode>(store.dsMode);
const testing = ref(false);
const result = ref<ConnectionResult | null>(null);
const recent = ref<RequestTrace[]>([]);

const pathRows = computed(() => Object.entries(DS.PATHS).map(([key, def]) => ({ key, method: def.m, url: def.p })));

const recentColumns: DataTableColumns<RequestTrace> = [
  { title: '接口键', key: 'key', width: 150, ellipsis: { tooltip: true } },
  { title: '来源', key: 'mode', width: 90 },
  {
    title: '结果',
    key: 'ok',
    width: 70,
    render: row => (row.ok ? '成功' : '失败')
  },
  { title: '耗时', key: 'ms', width: 80, render: row => `${row.ms}ms` },
  { title: '时间', key: 'time', width: 90 },
  { title: '错误', key: 'error', ellipsis: { tooltip: true }, render: row => row.error ?? '' }
];

const pathColumns: DataTableColumns<{ key: string; method: string; url: string }> = [
  { title: '接口键', key: 'key', width: 150, ellipsis: { tooltip: true } },
  { title: '方法', key: 'method', width: 80 },
  { title: '路径', key: 'url', ellipsis: { tooltip: true } }
];

watch(
  () => props.show,
  open => {
    if (open) {
      mode.value = store.dsMode;
      recent.value = [...DS.recent].reverse();
    }
  }
);

function close() {
  emit('update:show', false);
}

function applyMode(next: DsMode) {
  mode.value = next;
  store.setDsMode(next);
  result.value = null;
  recent.value = [...DS.recent].reverse();
  message.success(next === 'api' ? '已切换到后台接口' : '已切换到演示数据');
}

async function testConnection() {
  testing.value = true;
  result.value = await DS.testConnection();
  testing.value = false;
  recent.value = [...DS.recent].reverse();
}

function refreshRecent() {
  recent.value = [...DS.recent].reverse();
}

function resetDemo() {
  DS.resetDemo();
}
</script>

<template>
  <NDrawer :show="props.show" :width="620" placement="right" @update:show="emit('update:show', $event)">
    <NDrawerContent title="数据源设置" closable>
      <NSpace vertical :size="16">
        <NAlert type="info" :bordered="false">
          演示数据由固定种子生成，任何机器结果一致；新增/修改会写入浏览器本地覆盖层。 切换到「后台接口」后复用 OA
          统一请求与当前登录态，接口不可用时自动降级并给出提示。
        </NAlert>

        <NRadioGroup :value="mode" @update:value="applyMode">
          <NSpace>
            <NRadio value="demo">演示数据</NRadio>
            <NRadio value="api">后台接口</NRadio>
          </NSpace>
        </NRadioGroup>

        <NSpace align="center">
          <NButton size="small" :loading="testing" @click="testConnection">测试接口连接</NButton>
          <NTag v-if="result" :type="result.ok ? 'success' : 'error'" size="small" round>
            {{ result.message }}
          </NTag>
          <NPopconfirm @positive-click="resetDemo">
            <template #trigger>
              <NButton size="small" tertiary type="warning">重置演示数据</NButton>
            </template>
            将清空本地覆盖层（新建指标、规则、工单、目标值等）并刷新页面，确认继续？
          </NPopconfirm>
        </NSpace>

        <NDivider title-placement="left">最近请求</NDivider>
        <NSpace justify="end">
          <NButton size="tiny" quaternary @click="refreshRecent">刷新记录</NButton>
        </NSpace>
        <NDataTable
          size="small"
          :columns="recentColumns"
          :data="recent"
          :max-height="240"
          :bordered="false"
          :single-line="false"
        />

        <NDivider title-placement="left">接口清单</NDivider>
        <NDataTable
          size="small"
          :columns="pathColumns"
          :data="pathRows"
          :max-height="280"
          :bordered="false"
          :single-line="false"
        />
      </NSpace>

      <template #footer>
        <NButton @click="close">关闭</NButton>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

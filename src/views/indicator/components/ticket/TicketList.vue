<script setup lang="ts">
/**
 * 指标在线动态监测 — 工单管理页签（FR-TICKET-01~04）
 * 依赖：../../data/service、ticket/TicketDrawer.vue、ticket/TicketCreateModal.vue
 * 被依赖：../../ticket.vue
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { NButton, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { IndicatorRow, Ticket } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { useIndicatorStore } from '../../store';
import { STATUS_TAG_TYPE, TICKET_STATUS, TICKET_TYPES } from '../../constants';
import { errText } from '../../utils';
import TicketDrawer from './TicketDrawer.vue';
import TicketCreateModal from './TicketCreateModal.vue';

const store = useIndicatorStore();

const loading = ref(false);
const list = ref<Ticket[]>([]);
const total = ref(0);
const indicators = ref<IndicatorRow[]>([]);
const type = ref('');
const status = ref('');
const activeId = ref('');
const showCreate = ref(false);
const page = ref(1);
const pageSize = ref(15);

const message = useMessage();

const secondary = computed(() => store.orgs[0]?.children ?? []);
const activeTicket = computed(() => list.value.find(t => t.id === activeId.value) ?? null);

const typeOptions = [{ label: '类型：全部', value: '' }, ...TICKET_TYPES.map(t => ({ label: t, value: t }))];
const statusOptions = [
  { label: '状态：全部', value: '' },
  ...TICKET_STATUS.filter(s => s !== '待确认').map(s => ({ label: s, value: s }))
];

const pagination = computed(() => ({
  page: page.value,
  pageSize: pageSize.value,
  itemCount: total.value,
  showSizePicker: true,
  pageSizes: [15, 30, 50],
  onUpdatePage: (p: number) => {
    page.value = p;
    load();
  },
  onUpdatePageSize: (s: number) => {
    pageSize.value = s;
    page.value = 1;
    load();
  }
}));

const columns: DataTableColumns<Ticket> = [
  { title: '工单编号', key: 'id', width: 120 },
  {
    title: '类型',
    key: 'type',
    width: 160,
    render: r =>
      h(
        NTag,
        { size: 'small', type: r.type.includes('质量') ? 'warning' : 'info', bordered: false },
        { default: () => r.type }
      )
  },
  { title: '标题', key: 'title', minWidth: 200, render: r => h('b', null, r.title) },
  { title: '关联指标', key: 'indicatorName', width: 150 },
  { title: '责任单位', key: 'unitName', width: 130 },
  { title: '发起人', key: 'initiator', width: 90 },
  { title: '创建时间', key: 'createdAt', width: 160 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render: r =>
      h(
        NTag,
        { size: 'small', type: STATUS_TAG_TYPE[r.status] ?? 'default', bordered: false },
        { default: () => r.status }
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 90,
    fixed: 'right',
    render: r =>
      h(
        NButton,
        {
          text: true,
          type: 'primary',
          size: 'small',
          onClick: (e: MouseEvent) => {
            e.stopPropagation();
            activeId.value = r.id;
          }
        },
        { default: () => (r.status === '处理完成' ? '详情' : '办理') }
      )
  }
];

function rowProps(row: Ticket) {
  return {
    style: 'cursor: pointer',
    onClick: () => {
      activeId.value = row.id;
    }
  };
}

async function load() {
  loading.value = true;
  try {
    if (!store.orgs.length) await store.loadOrgs();
    const [t, i] = await Promise.all([
      DS.get('tickets', { type: type.value, status: status.value, page: page.value, pageSize: pageSize.value }),
      DS.get('indicators', { page: 1, pageSize: 100 })
    ]);
    list.value = t.list;
    total.value = t.total;
    indicators.value = i.list;
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
    store.touch();
  }
}

onMounted(load);
/* 20261115：服务端分页 —— 筛选变化重置页码后再取数 */
watch([type, status], () => {
  page.value = 1;
  load();
});
watch(() => store.version, load);
</script>

<template>
  <div class="im-tlist">
    <NCard size="small" :bordered="false">
      <div class="im-tlist__toolbar">
        <NSelect :value="type" :options="typeOptions" class="im-tlist__filter--type" @update:value="v => (type = v)" />
        <NSelect
          :value="status"
          :options="statusOptions"
          class="im-tlist__filter--status"
          @update:value="v => (status = v)"
        />
        <span class="im-tlist__spacer" />
        <span class="im-tlist__hint">共 {{ total }} 张工单</span>
        <NButton type="primary" @click="showCreate = true">＋ 新建工单</NButton>
      </div>
    </NCard>

    <NCard size="small" :bordered="false">
      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="list"
          :pagination="pagination"
          :row-props="rowProps"
          :scroll-x="1300"
          size="small"
          remote
          :row-key="(r: Ticket) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无工单" />
          </template>
        </NDataTable>
      </NSpin>
    </NCard>

    <TicketDrawer
      :show="Boolean(activeId)"
      :ticket="activeTicket"
      @update:show="
        v => {
          if (!v) activeId = '';
        }
      "
      @changed="store.bump()"
    />

    <TicketCreateModal
      :show="showCreate"
      :indicators="indicators"
      :units="secondary"
      @update:show="v => (showCreate = v)"
      @saved="store.bump()"
    />
  </div>
</template>

<style scoped>
.im-tlist {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-tlist__toolbar {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
}

.im-tlist__spacer {
  flex: 1 1 auto;
}

.im-tlist__hint {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-tlist__filter--type {
  width: 200px;
}

.im-tlist__filter--status {
  width: 160px;
}
</style>

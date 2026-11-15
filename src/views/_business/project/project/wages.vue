<script setup lang="ts">
/**
 * 工资条视图
 * j前端参考: wages.vue
 *
 * 功能说明：
 * 1. 工资条列表
 * 2. 工资详情查看
 */
import { onMounted, ref } from 'vue';
import { NButton, NCard, NDataTable, NEmpty, NIcon, NModal, NSpin, NStatistic, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { getLocale } from '@/utils/format';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

const message = useMessage();
const loading = ref(false);

interface WageRecord {
  id: string;
  month: string;
  baseSalary: number;
  bonus: number;
  deduction: number;
  actualSalary: number;
  status: 'paid' | 'pending';
}

const wages = ref<WageRecord[]>([
  { id: '1', month: '2026-03', baseSalary: 10000, bonus: 2000, deduction: 1500, actualSalary: 10500, status: 'paid' },
  { id: '2', month: '2026-02', baseSalary: 10000, bonus: 1500, deduction: 1500, actualSalary: 10000, status: 'paid' }
]);

const showDetailModal = ref(false);
const selectedWage = ref<WageRecord | null>(null);

const columns: DataTableColumns<WageRecord> = [
  { title: '月份', key: 'month', width: 120 },
  {
    title: '基本工资',
    key: 'baseSalary',
    width: 120,
    render(row) {
      return `¥${row.baseSalary.toLocaleString(getLocale())}`;
    }
  },
  {
    title: '奖金',
    key: 'bonus',
    width: 100,
    render(row) {
      return `¥${row.bonus.toLocaleString(getLocale())}`;
    }
  },
  {
    title: '扣款',
    key: 'deduction',
    width: 100,
    render(row) {
      return `¥${row.deduction.toLocaleString(getLocale())}`;
    }
  },
  {
    title: '实发工资',
    key: 'actualSalary',
    width: 120,
    render(row) {
      return `¥${row.actualSalary.toLocaleString(getLocale())}`;
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render(row) {
      return h(
        NTag,
        { type: row.status === 'paid' ? 'success' : 'warning', size: 'small' },
        {
          default: () => (row.status === 'paid' ? '已发放' : '待发放')
        }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render(row) {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              { size: 'small', type: 'primary', text: true, onClick: () => viewDetail(row) },
              {
                default: () => '查看'
              }
            ),
            h(
              NButton,
              { size: 'small', text: true, onClick: () => download(row) },
              {
                default: () => '下载'
              }
            )
          ]
        }
      );
    }
  }
];

function viewDetail(wage: WageRecord) {
  selectedWage.value = wage;
  showDetailModal.value = true;
}

function download(wage: WageRecord) {
  message.info(`下载工资条: ${wage.month}`);
}

onMounted(() => {
  // 加载工资条
});
</script>

<template>
  <div class="wages-view">
    <NCard title="工资条" :bordered="false" style="border-radius: 8px">
      <NSpin :show="loading">
        <NEmpty v-if="wages.length === 0" description="暂无工资条记录" />
        <NDataTable v-else :columns="columns" :data="wages" :row-key="(row: WageRecord) => row.id" />
      </NSpin>
    </NCard>

    <NModal v-model:show="showDetailModal" preset="card" title="工资条详情" style="width: 600px">
      <div v-if="selectedWage" class="wage-detail">
        <div class="detail-header">
          <span class="detail-label">月份</span>
          <span class="detail-value">{{ selectedWage.month }}</span>
        </div>

        <div class="detail-row">
          <div class="detail-item">
            <span class="detail-label">基本工资</span>
            <span class="detail-value">¥{{ formatNumber(selectedWage.baseSalary) }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">奖金</span>
            <span class="detail-value">¥{{ formatNumber(selectedWage.bonus) }}</span>
          </div>
        </div>

        <div class="detail-row">
          <div class="detail-item">
            <span class="detail-label">扣款</span>
            <span class="detail-value">¥{{ formatNumber(selectedWage.deduction) }}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">实发工资</span>
            <span class="detail-value">¥{{ formatNumber(selectedWage.actualSalary) }}</span>
          </div>
        </div>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.wages-view {
  padding: 16px;
}

.detail-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
}

.detail-row {
  display: flex;
  gap: 24px;
  margin-bottom: 16px;
}

.detail-item {
  flex: 1;
}

.detail-label {
  display: block;
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 4px;
}

.detail-value {
  display: block;
  font-size: 18px;
  font-weight: 600;
  color: rgb(var(--primary-color));
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>

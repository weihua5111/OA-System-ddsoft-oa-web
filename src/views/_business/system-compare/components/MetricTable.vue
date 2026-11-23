<script setup lang="ts">
/**
 * 指标表格组件 - MetricTable
 *
 * 功能：展示多系统性能指标对比的详细数据表格
 *
 * 技术栈：Vue 3 Composition API + Naive UI
 */
import { computed, defineOptions, h, ref } from 'vue';
import { NCard, NDataTable, NIcon, NProgress, NSpace, NTag, NTooltip } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  AlertCircleOutline,
  CheckmarkCircleOutline,
  CloseCircleOutline,
  RemoveOutline,
  TrendingDownOutline,
  TrendingUpOutline
} from '@vicons/ionicons5';
import type { AlertThreshold, SystemMetrics } from '@/service/api/system-compare';
import { getLocale } from '@/utils/format';

const props = withDefaults(defineProps<Props>(), {
  systems: () => [],
  thresholds: () => []
});

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

const currentDateTime = computed(() => new Date().toLocaleString(getLocale()));

defineOptions({ name: 'MetricTable' });

// Props
interface Props {
  /** 系统列表 */
  systems: SystemMetrics[];
  /** 告警阈值 */
  thresholds?: AlertThreshold[];
}

// ==================== 常量 ====================

// 指标配置
const METRIC_CONFIGS = [
  {
    key: 'cpuUsage',
    label: 'CPU使用率',
    unit: '%',
    icon: '📊',
    maxBetter: false,
    decimals: 1
  },
  {
    key: 'memoryUsage',
    label: '内存使用率',
    unit: '%',
    icon: '💾',
    maxBetter: false,
    decimals: 1
  },
  {
    key: 'diskUsage',
    label: '磁盘使用率',
    unit: '%',
    icon: '💿',
    maxBetter: false,
    decimals: 1
  },
  {
    key: 'responseTime',
    label: '响应时间',
    unit: 'ms',
    icon: '⏱️',
    maxBetter: false,
    decimals: 0
  },
  {
    key: 'connections',
    label: '并发连接数',
    unit: '',
    icon: '🔗',
    maxBetter: false,
    decimals: 0
  },
  {
    key: 'jvmHeapUsed',
    label: 'JVM堆内存使用',
    unit: 'MB',
    icon: '🗄️',
    maxBetter: false,
    decimals: 0
  },
  {
    key: 'jvmHeapMax',
    label: 'JVM堆内存最大',
    unit: 'MB',
    icon: '📦',
    maxBetter: false,
    decimals: 0
  },
  {
    key: 'activeThreads',
    label: '活跃线程数',
    unit: '',
    icon: '🔄',
    maxBetter: false,
    decimals: 0
  },
  {
    key: 'dbConnections',
    label: '数据库连接数',
    unit: '',
    icon: '🗃️',
    maxBetter: false,
    decimals: 0
  },
  {
    key: 'networkIn',
    label: '网络入口流量',
    unit: 'KB/s',
    icon: '⬇️',
    maxBetter: false,
    decimals: 1
  },
  {
    key: 'networkOut',
    label: '网络出口流量',
    unit: 'KB/s',
    icon: '⬆️',
    maxBetter: false,
    decimals: 1
  }
];

// ==================== 计算属性 ====================

/** 表格列定义 */
const columns = computed<DataTableColumns<any>>(() => {
  const cols: DataTableColumns<any> = [
    {
      title: '指标',
      key: 'metric',
      width: 140,
      fixed: 'left',
      render: row => {
        return h('div', { class: 'metric-cell' }, [
          h('span', { class: 'metric-icon' }, row.icon),
          h('span', { class: 'metric-label' }, row.label)
        ]);
      }
    },
    {
      title: '单位',
      key: 'unit',
      width: 80,
      align: 'center'
    }
  ];

  // 为每个系统添加一列
  props.systems.forEach((system, index) => {
    cols.push({
      title: system.systemName,
      key: `system_${index}`,
      width: 150,
      align: 'center',
      render: row => {
        const value = row[`value_${index}`];
        if (value === undefined || value === null) {
          return h('span', { class: 'no-data' }, '-');
        }

        const status = getCellStatus(row.key, value);
        const statusColor = getStatusColor(status);

        return h('div', { class: 'value-cell' }, [
          h(NProgress, {
            type: row.key.includes('Usage') || row.key === 'diskUsage' ? 'line' : 'none',
            percentage: row.key.includes('Usage') || row.key === 'diskUsage' ? value : undefined,
            color: statusColor,
            showIndicator: false,
            height: 6,
            style: { width: '100%', marginBottom: row.key.includes('Usage') || row.key === 'diskUsage' ? '4px' : 0 }
          }),
          h(
            'span',
            {
              class: 'value-text',
              style: { color: statusColor }
            },
            `${value.toFixed(row.decimals)}${row.unit}`
          )
        ]);
      }
    });
  });

  // 添加统计列
  cols.push({
    title: '最佳',
    key: 'best',
    width: 100,
    align: 'center',
    render: row => {
      const { bestIndex, bestValue, trend } = getBestValue(row);
      if (bestIndex === -1) {
        return h('span', { class: 'no-data' }, '-');
      }

      return h('div', { class: 'best-cell' }, [
        h(
          NIcon,
          {
            size: 16,
            color: trend === 'down' ? '#52c41a' : trend === 'up' ? '#f5222d' : '#999'
          },
          () => (trend === 'down' ? h(TrendingDownOutline) : trend === 'up' ? h(TrendingUpOutline) : h(RemoveOutline))
        ),
        h(
          'span',
          {
            class: 'best-value',
            style: { color: '#52c41a' }
          },
          `${bestValue.toFixed(row.decimals)}${row.unit}`
        )
      ]);
    }
  });

  return cols;
});

/** 表格数据 */
const tableData = computed(() => {
  return METRIC_CONFIGS.map(config => {
    const row: Record<string, any> = {
      key: config.key,
      label: config.label,
      icon: config.icon,
      unit: config.unit,
      decimals: config.decimals,
      maxBetter: config.maxBetter
    };

    // 添加每个系统的值
    props.systems.forEach((system, index) => {
      const value = system[config.key as keyof SystemMetrics] as number;
      row[`value_${index}`] = value;
    });

    return row;
  });
});

/** 总行数 */
const totalRows = computed(() => tableData.value.length);

// ==================== 方法 ====================

/** 获取单元格状态 */
function getCellStatus(key: string, value: number): 'normal' | 'warning' | 'danger' {
  const threshold = props.thresholds.find(t => t.metricName === key);
  if (!threshold) return 'normal';

  // 判断阈值类型
  if (key.includes('Usage') || key === 'diskUsage') {
    // 使用率类指标：越大越危险
    if (value >= threshold.danger) return 'danger';
    if (value >= threshold.warning) return 'warning';
    return 'normal';
  }
  // 响应时间等指标：越大越危险
  if (value >= threshold.danger) return 'danger';
  if (value >= threshold.warning) return 'warning';
  return 'normal';
}

/** 获取状态颜色 */
function getStatusColor(status: 'normal' | 'warning' | 'danger'): string {
  switch (status) {
    case 'danger':
      return '#f5222d';
    case 'warning':
      return '#faad14';
    default:
      return '#52c41a';
  }
}

/** 获取状态图标 */
function getStatusIcon(status: 'normal' | 'warning' | 'danger') {
  switch (status) {
    case 'danger':
      return CloseCircleOutline;
    case 'warning':
      return AlertCircleOutline;
    default:
      return CheckmarkCircleOutline;
  }
}

/** 获取最佳值 */
function getBestValue(row: Record<string, any>): {
  bestIndex: number;
  bestValue: number;
  trend: 'up' | 'down' | 'none';
} {
  const values: number[] = [];
  props.systems.forEach((_, index) => {
    const value = row[`value_${index}`];
    if (value !== undefined && value !== null) {
      values.push(value);
    }
  });

  if (values.length === 0) {
    return { bestIndex: -1, bestValue: 0, trend: 'none' };
  }

  // 找到最小值（对于使用率和响应时间，最小值最佳）
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  let bestIndex = 0;
  const bestValue = minValue;

  // 找到最小值的索引
  props.systems.forEach((_, index) => {
    const value = row[`value_${index}`];
    if (value === minValue) {
      bestIndex = index;
    }
  });

  // 判断趋势
  let trend: 'up' | 'down' | 'none' = 'none';
  if (maxValue > minValue) {
    // 对于使用率/响应时间：上升趋势是坏的
    if (row.key.includes('Usage') || row.key === 'diskUsage' || row.key === 'responseTime') {
      trend = 'up';
    } else {
      trend = 'down';
    }
  }

  return { bestIndex, bestValue, trend };
}

/** 获取行样式 */
function getRowProps(row: Record<string, any>, index: number) {
  return {
    class: index % 2 === 0 ? 'even-row' : 'odd-row'
  };
}
</script>

<template>
  <div class="metric-table">
    <NCard title="性能指标详细对比" size="small">
      <template #header-extra>
        <NSpace :size="16">
          <div class="legend">
            <NTag type="success" size="small">
              <template #icon>
                <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
              </template>
              正常
            </NTag>
            <NTag type="warning" size="small">
              <template #icon>
                <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
              </template>
              警告
            </NTag>
            <NTag type="error" size="small">
              <template #icon>
                <NIcon aria-hidden="true"><CloseCircleOutline /></NIcon>
              </template>
              危险
            </NTag>
          </div>
          <span class="row-count">共 {{ totalRows }} 项指标</span>
        </NSpace>
      </template>

      <NDataTable
        :columns="columns"
        :data="tableData"
        :bordered="true"
        :single-line="false"
        :max-height="500"
        size="small"
        :row-props="getRowProps"
        :pagination="false"
        striped
      />

      <template #footer>
        <div class="table-footer">
          <span class="update-info">
            数据更新时间: {{ systems.length > 0 && systems[0].updateTime ? currentDateTime : '-' }}
          </span>
          <span class="hint">* 最佳值标记为绿色，红色图标表示该指标相对较差</span>
        </div>
      </template>
    </NCard>
  </div>
</template>

<style scoped>
.metric-table {
  width: 100%;
}

.legend {
  display: flex;
  gap: 8px;
}

.row-count {
  font-size: 12px;
  color: var(--text-2);
}

.table-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: var(--text-3);
}

.update-info {
  color: var(--text-2);
}

.hint {
  font-style: italic;
}

:deep(.metric-cell) {
  display: flex;
  align-items: center;
  gap: 6px;
}

:deep(.metric-icon) {
  font-size: 14px;
}

:deep(.metric-label) {
  font-weight: 500;
}

:deep(.value-cell) {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

:deep(.value-text) {
  font-weight: 500;
  font-size: 13px;
}

:deep(.best-cell) {
  display: flex;
  align-items: center;
  gap: 4px;
}

:deep(.best-value) {
  font-weight: 600;
}

:deep(.no-data) {
  color: var(--text-3);
}

:deep(.even-row) {
  background-color: var(--hover-bg-color);
}

:deep(.odd-row) {
  background-color: rgb(var(--container-bg-color));
}
</style>

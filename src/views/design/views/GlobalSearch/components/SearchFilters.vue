<template>
  <div class="search-filters">
    <!-- 内容类型筛选 -->
    <div class="filter-section">
      <div class="section-header">
        <el-icon :size="18" color="#409eff"><Grid /></el-icon>
        <h4>内容类型</h4>
      </div>
      <div class="type-tags">
        <div
          v-for="type in typeOptions"
          :key="type.value"
          :class="['type-tag', { 'is-checked': isTypeChecked(type.value) }]"
          @click="handleTypeChange(type.value)"
         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          <span class="type-icon">{{ getTypeEmoji(type.value) }}</span>
          <span>{{ type.label }}</span>
          <el-badge
            v-if="getCount('types', type.value) > 0"
            :value="getCount('types', type.value)"
            :max="99"
            class="type-badge"
          />
        </div>
      </div>
    </div>

    <el-divider />

    <!-- 时间范围 -->
    <div class="filter-section">
      <div class="section-header">
        <el-icon :size="18" color="#409eff"><Calendar /></el-icon>
        <h4>时间范围</h4>
      </div>
      <div class="time-range-section">
        <!-- 使用按钮组切换el-segmented -->
        <div class="time-range-buttons">
          <el-button
            v-for="option in timeRangeOptions"
            :key="option.value"
            :type="localFilters.timeRange === option.value ? 'primary' : 'default'"
            size="small"
            @click="handleTimeRangeChange(option.value)"
            class="time-range-btn"
          >
            {{ option.label }}
          </el-button>
        </div>

        <!-- 自定义日期范围 -->
        <div v-show="localFilters.timeRange === 'custom'" class="custom-date-range">
          <el-date-picker
            v-model="localFilters.customDateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            size="default"
            style="width: 100%"
            @change="handleChange"
            :shortcuts="dateShortcuts"
          />
        </div>
      </div>
    </div>

    <el-divider />

    <!-- 作者筛选 -->
    <div class="filter-section">
      <div class="section-header">
        <el-icon :size="18" color="#409eff"><User /></el-icon>
        <h4>作者</h4>
      </div>
      <el-select
        v-model="localFilters.author"
        placeholder="选择作者"
        clearable
        filterable
        size="default"
        style="width: 100%"
        @change="handleChange"
      >
        <el-option
          v-for="author in authorOptions"
          :key="author"
          :label="author"
          :value="author"
        >
          <div class="option-item">
            <el-icon><User /></el-icon>
            <span>{{ author }}</span>
          </div>
        </el-option>
      </el-select>
    </div>

    <el-divider />

    <!-- 部门筛选 -->
    <div class="filter-section">
      <div class="section-header">
        <el-icon :size="18" color="#409eff"><OfficeBuilding /></el-icon>
        <h4>部门</h4>
      </div>
      <el-select
        v-model="localFilters.department"
        placeholder="选择部门"
        clearable
        filterable
        size="default"
        style="width: 100%"
        @change="handleChange"
      >
        <el-option
          v-for="dept in departmentOptions"
          :key="dept"
          :label="dept"
          :value="dept"
        >
          <div class="option-item">
            <el-icon><OfficeBuilding /></el-icon>
            <span>{{ dept }}</span>
          </div>
        </el-option>
      </el-select>
    </div>

    <!-- 操作按钮 -->
    <div class="filter-actions">
      <el-button
        type="primary"
        :icon="Filter"
        @click="handleApply"
        style="width: 100%"
      >
        应用筛选
      </el-button>
      <el-button
        :icon="RefreshLeft"
        @click="handleReset"
        style="width: 100%"
      >
        重置
      </el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import {
  Grid,
  Calendar,
  User,
  OfficeBuilding,
  Filter,
  RefreshLeft
} from '@element-plus/icons-vue'

interface Props {
  modelValue: any
  aggregations?: any
}

interface Emits {
  (e: 'update:modelValue', value: any): void
  (e: 'change'): void
}

const props = withDefaults(defineProps<Props>(), {
  aggregations: () => ({})
})

const emit = defineEmits<Emits>()

const localFilters = ref({
  types: [] as string[],
  timeRange: 'all',
  customDateRange: null,
  author: '',
  department: ''
})

const isTypeChecked = (typeValue: string) => {
  return localFilters.value.types && localFilters.value.types.includes(typeValue)
}

const typeOptions = [
  { label: '文档', value: 'document' },
  { label: '流程', value: 'process' },
  { label: '用户', value: 'user' },
  { label: '部门', value: 'department' },
  { label: '文件', value: 'file' }
]

// 获取类型图标（Emoji）
const getTypeEmoji = (type: string) => {
  const emojiMap: Record<string, string> = {
    document: '📄',
    process: '📋',
    user: '👤',
    department: '🏢',
    file: '📁'
  }
  return emojiMap[type] || '📌'
}

const timeRangeOptions = [
  { label: '全部', value: 'all' },
  { label: '今天', value: 'today' },
  { label: '本周', value: 'week' },
  { label: '本月', value: 'month' },
  { label: '本年', value: 'year' },
  { label: '自定义', value: 'custom' }
]

const dateShortcuts = [
  {
    text: '最近一周',
    value: () => {
      const end = new Date()
      const start = new Date()
      start.setTime(start.getTime() - 3600 * 1000 * 24 * 7)
      return [start, end]
    }
  },
  {
    text: '最近一个月',
    value: () => {
      const end = new Date()
      const start = new Date()
      start.setTime(start.getTime() - 3600 * 1000 * 24 * 30)
      return [start, end]
    }
  },
  {
    text: '最近三个月',
    value: () => {
      const end = new Date()
      const start = new Date()
      start.setTime(start.getTime() - 3600 * 1000 * 24 * 90)
      return [start, end]
    }
  }
]

const authorOptions = computed(() => {
  return props.aggregations?.authors?.buckets?.map((b: any) => b.key) || []
})

const departmentOptions = computed(() => {
  return props.aggregations?.departments?.buckets?.map((b: any) => b.key) || []
})

const getCount = (field: string, value: string) => {
  const buckets = props.aggregations?.[field]?.buckets || []
  const bucket = buckets.find((b: any) => b.key === value)
  return bucket?.doc_count || 0
}

const handleTypeChange = (value: string) => {
  if (!localFilters.value.types) {
    localFilters.value.types = []
  }
  const index = localFilters.value.types.indexOf(value)
  if (index > -1) {
    localFilters.value.types.splice(index, 1)
  } else {
    localFilters.value.types.push(value)
  }
  handleChange()
}

const handleTimeRangeChange = (value: string) => {
  localFilters.value.timeRange = value
  handleChange()
}

const handleChange = () => {
  emit('update:modelValue', localFilters.value)
  emit('change')
}

const handleApply = () => {
  handleChange()
}

const handleReset = () => {
  localFilters.value = {
    types: [],
    timeRange: 'all',
    customDateRange: null,
    author: '',
    department: ''
  }
  handleChange()
}

watch(() => props.modelValue, (val) => {
  if (val) {
    localFilters.value = {
      types: val.types || [],
      timeRange: val.timeRange || 'all',
      customDateRange: val.customDateRange || null,
      author: val.author || '',
      department: val.department || ''
    }
  }
}, { immediate: true })
</script>

<style scoped lang="scss">
.search-filters {
  background: white;
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  position: sticky;
  top: 80px;

  .filter-section {
    .section-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 16px;

      h4 {
        margin: 0;
        font-size: 15px;
        font-weight: 600;
        color: #303133;
      }
    }

    .type-tags {
      display: flex;
      flex-direction: column;
      gap: 10px;

      .type-tag {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 14px;
        border-radius: 8px;
        cursor: pointer;
        transition: all 0.3s;
        border: 1px solid #dcdfe6;
        background: white;
        position: relative;
        user-select: none;

        &:hover {
          border-color: #409eff;
          background: #ecf5ff;
          transform: translateX(4px);
        }

        &.is-checked {
          border-color: #409eff;
          background: linear-gradient(135deg, #ecf5ff 0%, #e6f7ff 100%);
          color: #409eff;
          font-weight: 500;
        }

        .type-icon {
          flex-shrink: 0;
          font-size: 18px;
        }

        span {
          flex: 1;
          font-size: 14px;
        }

        .type-badge {
          position: absolute;
          right: 10px;
          top: 50%;
          transform: translateY(-50%);
        }
      }
    }

    .time-range-section {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .custom-date-range {
      margin-top: 8px;
      animation: slideDown 0.3s ease;
    }

    @keyframes slideDown {
      from {
        opacity: 0;
        transform: translateY(-10px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .time-range-buttons {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;

      .time-range-btn {
        width: 100%;
        border-radius: 8px;
        font-size: 13px;
        transition: all 0.3s;

        &.el-button--primary {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          border: none;
          box-shadow: 0 2px 6px rgba(102, 126, 234, 0.3);
        }

        &.el-button--default {
          border: 1px solid #dcdfe6;

          &:hover {
            border-color: #409eff;
            color: #409eff;
            background: #ecf5ff;
          }
        }
      }
    }

    .option-item {
      display: flex;
      align-items: center;
      gap: 8px;
    }
  }

  .el-divider {
    margin: 20px 0;
  }

  .filter-actions {
    margin-top: 24px;
    display: flex;
    flex-direction: column;
    gap: 12px;

    .el-button {
      height: 40px;
      border-radius: 10px;
      font-weight: 500;
      transition: all 0.3s;

      &.el-button--primary {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        border: none;
        box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);

        &:hover {
          box-shadow: 0 6px 16px rgba(102, 126, 234, 0.4);
          transform: translateY(-2px);
        }
      }

      &.el-button--default {
        border: 1px solid #dcdfe6;

        &:hover {
          border-color: #409eff;
          color: #409eff;
          background: #ecf5ff;
        }
      }
    }
  }
}

// Element Plus 组件样式覆盖
:deep(.el-select) {
  .el-input__wrapper {
    border-radius: 8px;
    box-shadow: 0 0 0 1px #dcdfe6 inset;
    transition: all 0.3s;

    &:hover {
      box-shadow: 0 0 0 1px #409eff inset;
    }
  }

  &.is-focus .el-input__wrapper {
    box-shadow: 0 0 0 1px #409eff inset;
  }
}

:deep(.el-date-picker) {
  .el-input__wrapper {
    border-radius: 8px;
  }
}

:deep(.el-badge__content) {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border: none;
}
</style>

<template>
  <div class="article-list-config">
    <div 
      v-for="(filter, index) in filters" 
      :key="filter.id"
      class="filter-row"
    >
      <el-select 
        v-model="filter.columnId" 
        placeholder="选择栏目"
        class="filter-select"
        clearable
      >
        <el-option 
          v-for="col in columnList" 
          :key="col.id" 
          :label="col.name" 
          :value="col.id" 
        />
      </el-select>
      
      <el-select 
        v-model="filter.typeId" 
        placeholder="选择类型"
        class="filter-select"
        clearable
      >
        <el-option 
          v-for="type in typeList" 
          :key="type.id" 
          :label="type.name" 
          :value="type.id" 
        />
      </el-select>
      
      <el-button 
        v-if="index === filters.length - 1"
        type="primary" 
        :icon="Plus" 
        circle 
        @click="addFilter"
      />
      <el-button 
        v-else
        type="danger" 
        :icon="Minus" 
        circle 
        @click="removeFilter(index)"
      />
    </div>
    
    <!-- 空状态时显示添加按钮 -->
    <div v-if="filters.length === 0" class="filter-row">
      <el-select placeholder="选择栏目" class="filter-select" disabled />
      <el-select placeholder="选择类型" class="filter-select" disabled />
      <el-button type="primary" :icon="Plus" circle @click="addFilter" />
    </div>

    <!-- 样式配置区域 -->
    <div class="style-config">
      <div class="config-item">
        <span class="label">间隔线：</span>
        <el-switch v-model="config.showDivider" />
      </div>
      
      <template v-if="config.showDivider">
        <div class="config-item">
          <span class="label">样式：</span>
          <el-select v-model="config.dividerStyle" style="width: 100px">
            <el-option label="实线" value="solid" />
            <el-option label="虚线" value="dashed" />
            <el-option label="点线" value="dotted" />
          </el-select>
          
          <el-color-picker v-model="config.dividerColor" show-alpha />
          
          <el-input-number 
            v-model="config.dividerWidth" 
            :min="1" 
            :max="10" 
            controls-position="right"
            style="width: 80px; margin-left: 8px" 
          />
          <span class="unit">px</span>
        </div>
      </template>

      <div class="config-item">
        <span class="label">每页显示：</span>
        <el-input-number 
          v-model="config.pageSize" 
          :min="1" 
          :max="50" 
          controls-position="right"
          style="width: 100px" 
        />
        <span class="unit">条</span>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { ref, watch, reactive } from 'vue'
import { ArticleListConfig, ArticleFilter, createArticleFilter, defaultArticleListConfig } from '@/views/design/types/businessContainer'
import { mockColumnList, mockArticleTypes } from '@/views/design/mocks/businessContainer'
import { Plus, Minus } from '@element-plus/icons-vue'
import { nanoid } from 'nanoid'

const props = defineProps<{
  modelValue: ArticleListConfig
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: ArticleListConfig): void
}>()

const columnList = mockColumnList
const typeList = mockArticleTypes

// 拆分 filter 和其他配置，便于管理
const filters = ref<ArticleFilter[]>(props.modelValue.filters || [])

// 基础配置页（赋予默认值，防止时数据缺失字字段）
const config = reactive({
  showDivider: props.modelValue.showDivider ?? defaultArticleListConfig.showDivider,
  dividerStyle: props.modelValue.dividerStyle ?? defaultArticleListConfig.dividerStyle,
  dividerColor: props.modelValue.dividerColor ?? defaultArticleListConfig.dividerColor,
  dividerWidth: props.modelValue.dividerWidth ?? defaultArticleListConfig.dividerWidth,
  pageSize: props.modelValue.pageSize ?? defaultArticleListConfig.pageSize
})

// 如果没有筛选条件，默认添加一个
if (filters.value.length === 0) {
  filters.value.push(createArticleFilter(nanoid(8)))
}

// 添加筛选条件
const addFilter = () => {
  filters.value.push(createArticleFilter(nanoid(8)))
}

// 删除筛选条件
const removeFilter = (index: number) => {
  filters.value.splice(index, 1)
}

// 统一触发更新
const updateModelValue = () => {
  emit('update:modelValue', {
    filters: filters.value,
    showDivider: config.showDivider,
    dividerStyle: config.dividerStyle,
    dividerColor: config.dividerColor,
    dividerWidth: config.dividerWidth,
    pageSize: config.pageSize
  })
}

watch(filters, updateModelValue, { deep: true })
watch(config, updateModelValue, { deep: true })

watch(() => props.modelValue, (val) => {
  filters.value = val.filters || []
  config.showDivider = val.showDivider ?? defaultArticleListConfig.showDivider
  config.dividerStyle = val.dividerStyle ?? defaultArticleListConfig.dividerStyle
  config.dividerColor = val.dividerColor ?? defaultArticleListConfig.dividerColor
  config.dividerWidth = val.dividerWidth ?? defaultArticleListConfig.dividerWidth
  config.pageSize = val.pageSize ?? defaultArticleListConfig.pageSize
}, { deep: true })
</script>

<style lang="scss" scoped>
.article-list-config {
  padding: 8px 0;
}

.filter-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.filter-select {
  width: 150px;
}

.style-config {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #eee;
  
  .config-item {
    display: flex;
    align-items: center;
    margin-bottom: 12px;
    gap: 8px;
    
    .label {
      width: 80px;
      color: #606266;
      font-size: 14px;
    }
    
    .unit {
      color: #909399;
      font-size: 12px;
      margin-left: 4px;
    }
  }
}
</style>

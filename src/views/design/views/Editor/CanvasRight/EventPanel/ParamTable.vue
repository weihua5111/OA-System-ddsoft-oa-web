<template>
  <div class="param-table">
    <table>
      <thead>
        <tr>
          <th style="width: 30px"></th>
          <th>参数名</th>
          <th>参数值</th>
          <th v-if="showRequired" style="width: 50px">必填</th>
          <th style="width: 30px"></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(item, index) in modelValue" :key="item.id">
          <td>
            <el-checkbox v-model="item.enabled" />
          </td>
          <td>
            <el-input v-model="item.key" placeholder="key" size="small" />
          </td>
          <td>
            <el-input v-model="item.value" placeholder="value" size="small" />
          </td>
          <td v-if="showRequired">
            <el-checkbox v-model="item.required" />
          </td>
          <td>
            <el-icon class="delete-btn" @click="handleDelete(index)">
              <Delete />
            </el-icon>
          </td>
        </tr>
      </tbody>
    </table>
    <div class="add-row" @click="handleAdd" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
      <el-icon><Plus /></el-icon>
      <span>添加参数</span>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { Delete, Plus } from '@element-plus/icons-vue'
import { ParamItem, createEmptyParamItem } from '@/views/design/types/events'

const props = withDefaults(defineProps<{
  modelValue: ParamItem[]
  showRequired?: boolean
}>(), {
  showRequired: true
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: ParamItem[]): void
}>()

const handleAdd = () => {
  const newList = [...props.modelValue, createEmptyParamItem()]
  emit('update:modelValue', newList)
}

const handleDelete = (index: number) => {
  const newList = [...props.modelValue]
  newList.splice(index, 1)
  emit('update:modelValue', newList)
}
</script>

<style lang="scss" scoped>
.param-table {
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
    
    th, td {
      padding: 6px 4px;
      text-align: left;
      border-bottom: 1px solid #ebeef5;
    }
    
    th {
      color: #909399;
      font-weight: normal;
    }
  }
  
  .delete-btn {
    cursor: pointer;
    color: #909399;
    
    &:hover {
      color: #f56c6c;
    }
  }
  
  .add-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 8px;
    color: #409eff;
    cursor: pointer;
    font-size: 12px;
    
    &:hover {
      background: #ecf5ff;
    }
  }
}
</style>

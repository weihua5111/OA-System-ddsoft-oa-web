<template>
  <div class="splice-form-fields">
    <n-data-table
      :columns="columns"
      :data="localFormFields"
      :pagination="false"
      size="small"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { NDataTable, NCheckbox, NButton } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';





interface FormField {
  idx: number
  fieldId: string
  fieldName: string
  hide: boolean
}

interface Props {
  formFields: FormField[]
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'update', fields: FormField[]): void
}>()

// 本地表单字段数据
const localFormFields = ref<FormField[]>([...props.formFields])

// 监听props变化
watch(
  () => props.formFields,
  val => {
    localFormFields.value = [...val]
  },
  { deep: true }
)

// 列配置
const columns: DataTableColumns<FormField> = [
  {
    title: '#',
    key: 'idx',
    width: 60
  },
  {
    title: '字段名称',
    key: 'fieldName'
  },
  {
    title: '是否隐藏',
    key: 'hide',
    width: 120,
    render: (row, index) => {
      return h(NCheckbox, {
        checked: row.hide,
        label: row.hide ? '隐藏' : '显示',
        'onUpdate:checked': (checked: boolean) => handleHideChange(index, checked)
      })
    }
  }
]

// 隐藏状态变更
function handleHideChange(index: number, hide: boolean) {
  localFormFields.value[index].hide = hide
  emit('update', localFormFields.value)
}
</script>

<style scoped>
.splice-form-fields {
  margin-top: 8px;
  margin-left: 20px;
}
</style>

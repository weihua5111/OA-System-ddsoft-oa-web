<template>
  <div class="element-table-form-preview">
    <el-form ref="formRef" :model="tableData[0] || {}" label-width="120px">
      <el-table
        ref="tableRef"
        :data="tableData"
        border
        style="width: 100%"
      >
        <el-table-column
          v-for="col in tableOption.column"
          :key="col.prop"
          :prop="col.prop"
          :label="col.label"
          :align="tableOption.align || 'center'"
        >
          <template #default="{ row, $index }">
            <el-form-item
              v-if="isEditing($index)"
              :prop="`${$index}.${col.prop}`"
              :rules="col.rules"
              style="margin-bottom: 0"
            >
              <el-input
                v-model="row[col.prop]"
                :type="col.type === 'number' ? 'number' : 'text'"
                size="small"
              />
            </el-form-item>
            <span v-else>{{ row[col.prop] }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" :align="tableOption.align || 'center'" width="180">
          <template #default="{ row, $index }">
            <template v-if="isEditing($index)">
              <el-button type="primary" size="small" @click="confirmEdit(row, $index)">确定</el-button>
              <el-button size="small" @click="cancelEdit($index)">取消</el-button>
            </template>
            <template v-else>
              <el-button
                v-if="tableOption.editBtn !== false"
                type="primary"
                link
                size="small"
                @click="startEdit(row, $index)"
              >编辑</el-button>
              <el-button
                v-if="tableOption.delBtn !== false"
                type="danger"
                link
                size="small"
                @click="handleRowDel(row, $index)"
              >删除</el-button>
            </template>
          </template>
        </el-table-column>
      </el-table>
      <el-form-item style="margin-top: 16px" v-if="tableOption.addBtn !== false">
        <el-button type="primary" @click="addRow">新增</el-button>
      </el-form-item>
    </el-form>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue';
import { ElMessage } from 'element-plus';

const props = defineProps<{
  option?: Record<string, any>;
}>();

const emit = defineEmits<{
  (e: 'row-save', form: any, done: () => void, loading: () => void): void;
  (e: 'row-update', form: any, index: number, done: () => void, loading: () => void): void;
  (e: 'row-del', form: any, index: number): void;
}>();

const tableRef = ref();
const formRef = ref();

const editingIndex = ref<number | null>(null);
const originalRow = ref<any>(null);

const tableData = ref<any[]>([
  { id: 1, name: '张三', age: 18 },
  { id: 2, name: '李四', age: 20 }
]);

const tableOption = ref({
  addBtn: true,
  editBtn: true,
  delBtn: true,
  menuAlign: 'center',
  align: 'center',
  border: true,
  column: [
    {
      label: '姓名',
      prop: 'name',
      rules: [{ required: true, message: '请输入姓名', trigger: 'blur' }]
    },
    {
      label: '年龄',
      prop: 'age',
      type: 'number'
    }
  ]
});

const isEditing = (index: number) => editingIndex.value === index;

const startEdit = (row: any, index: number) => {
  originalRow.value = { ...row };
  editingIndex.value = index;
};

const confirmEdit = (row: any, index: number) => {
  const done = () => {
    editingIndex.value = null;
    originalRow.value = null;
  };
  const loading = () => {};
  emit('row-update', row, index, done, loading);
  done();
};

const cancelEdit = (index: number) => {
  if (originalRow.value) {
    tableData.value[index] = { ...originalRow.value };
  }
  editingIndex.value = null;
  originalRow.value = null;
};

const addRow = () => {
  const newRow: Record<string, any> = { id: Date.now() };
  tableOption.value.column.forEach(col => {
    newRow[col.prop] = '';
  });
  tableData.value.push(newRow);
  editingIndex.value = tableData.value.length - 1;
  originalRow.value = {};
  ElMessage.success('新增成功');
};

const handleRowSave = (form: any, done: () => void, loading: () => void) => {
  console.log('新增行:', form);
  loading();
  done();
};

const handleRowUpdate = (form: any, index: number, done: () => void, loading: () => void) => {
  console.log('更新行:', form, index);
  loading();
  done();
};

const handleRowDel = (form: any, index: number) => {
  tableData.value.splice(index, 1);
  emit('row-del', form, index);
  ElMessage.success('删除成功');
};
</script>

<style scoped>
.element-table-form-preview {
  padding: 20px;
  background: #fff;
  min-height: calc(100vh - 120px);
}
</style>

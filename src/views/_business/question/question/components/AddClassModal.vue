<template>
  <n-modal
    :show="show"
    preset="card"
    :title="isEdit ? '修改类型' : '新建类型'"
    class="w-auto"
    :style="{ maxWidth: '900px' }"
    :mask-closable="false"
    @update:show="handleClose"
  >
    <n-form
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-placement="top"
    >
      <n-grid :cols="3" :x-gap="24">
        <n-gi>
          <n-form-item label="所属栏目" path="columnId">
            <n-select
              v-model:value="formData.columnId"
              :options="columnOptions"
              placeholder="请选择栏目"
              @update:value="handleColumnChange"
            />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="类型名称" path="name">
            <n-input v-model:value="formData.name" placeholder="请输入类型名称" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="所属模块">
            <n-input v-model:value="formData.moduleName" disabled placeholder="选择栏目后自动填充" />
          </n-form-item>
        </n-gi>
      </n-grid>

      <n-form-item label="可发布人员">
        <div class="user-list">
          <div v-for="user in releaseList" :key="user.id" class="user-item">
            <n-avatar :size="48" :src="user.photo" />
            <span>{{ user.name }}</span>
          </div>
          <div class="add-user-btn" @click="openUserSelector(1)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <n-icon size="24" aria-hidden="true"><AddIcon /></n-icon>
          </div>
        </div>
      </n-form-item>

      <n-form-item label="可查看人员">
        <div class="user-list">
          <div v-for="user in viewList" :key="user.id" class="user-item">
            <n-avatar :size="48" :src="user.photo" />
            <span>{{ user.name }}</span>
          </div>
          <div class="add-user-btn" @click="openUserSelector(2)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <n-icon size="24" aria-hidden="true"><AddIcon /></n-icon>
          </div>
        </div>
      </n-form-item>

      <n-form-item label="管理人员">
        <div class="user-list">
          <div v-for="user in managerList" :key="user.id" class="user-item">
            <n-avatar :size="48" :src="user.photo" />
            <span>{{ user.name }}</span>
          </div>
          <div class="add-user-btn" @click="openUserSelector(3)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <n-icon size="24" aria-hidden="true"><AddIcon /></n-icon>
          </div>
        </div>
      </n-form-item>

      <n-grid :cols="2" :x-gap="24">
        <n-gi>
          <n-form-item label="排序" path="sort">
            <n-input-number v-model:value="formData.sort" :min="0" placeholder="请输入排序号" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="管理权限">
            <n-checkbox-group v-model:value="formData.managerAuth">
              <n-space>
                <n-checkbox value="1" label="加精" />
                <n-checkbox value="2" label="置顶" />
                <n-checkbox value="3" label="删除评论" />
                <n-checkbox value="4" label="置顶评论" />
              </n-space>
            </n-checkbox-group>
          </n-form-item>
        </n-gi>
      </n-grid>
    </n-form>

    <template #footer>
      <div class="modal-footer">
        <n-button @click="handleClose">取消</n-button>
        <n-button type="primary" @click="handleSubmit">确定</n-button>
      </div>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import {
  NModal, NForm, NGrid, NGi, NInput, NSelect, NFormItem,
  NButton, NIcon, NAvatar, NSpace, NCheckbox, NCheckboxGroup,
  NInputNumber, useMessage, useDialog
} from 'naive-ui'
import { getListColumn, saveClass } from '../api'

const props = defineProps<{
  show: boolean
  editData?: any
}>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'success'): void
}>()

const message = useMessage()
const dialog = useDialog()
const formRef = ref()

const formData = ref({
  id: '',
  columnId: null as number | null,
  moduleId: '',
  moduleName: '',
  name: '',
  sort: 0,
  managerAuth: [] as string[],
  userList: [] as any[]
})

const columnOptions = ref<any[]>([])
const releaseList = ref<any[]>([])
const viewList = ref<any[]>([])
const managerList = ref<any[]>([])
const currentUserType = ref(1)

const rules = {
  columnId: { required: true, message: '请选择所属栏目', trigger: 'blur' },
  name: { required: true, message: '请输入类型名称', trigger: 'blur' }
}

const isEdit = computed(() => !!props.editData?.id)

watch(() => props.show, (val) => {
  if (val) {
    loadColumns()
    if (props.editData) {
      initEditData()
    } else {
      resetForm()
    }
  }
})

const loadColumns = async () => {
  try {
    const res = await getListColumn({ pageSize: 99 })
    if (res.code === 0) {
      columnOptions.value = (res.data || []).map((item: any) => ({
        label: item.name,
        value: item.id
      }))
    }
  } catch (error) {
    message.error('加载栏目列表失败')
  }
}

const initEditData = () => {
  const data = props.editData
  formData.value = {
    id: data.id,
    columnId: data.columnId,
    moduleId: data.moduleId,
    moduleName: data.moduleName,
    name: data.name,
    sort: data.sort,
    managerAuth: data.managerAuth?.split(',') || [],
    userList: data.userList || []
  }
  releaseList.value = data.userList?.filter((u: any) => u.type === 1).map((u: any) => u.user) || []
  viewList.value = data.userList?.filter((u: any) => u.type === 2).map((u: any) => u.user) || []
  managerList.value = data.userList?.filter((u: any) => u.type === 3).map((u: any) => u.user) || []
}

const resetForm = () => {
  formData.value = {
    id: '',
    columnId: null,
    moduleId: '',
    moduleName: '',
    name: '',
    sort: 0,
    managerAuth: [],
    userList: []
  }
  releaseList.value = []
  viewList.value = []
  managerList.value = []
}

const handleColumnChange = (value: number) => {
  const column = columnOptions.value.find(c => c.value === value)
  if (column) {
    formData.value.moduleId = column.moduleId
    formData.value.moduleName = column.moduleName
  }
}

const openUserSelector = (type: number) => {
  currentUserType.value = type
  // TODO: 调用用户选择器组件
  // 目前模拟添加用户，实际需要接入用户选择器
  const mockUser = {
    id: Date.now(),
    name: '用户' + Date.now(),
    photo: ''
  }
  if (type === 1) {
    releaseList.value.push(mockUser)
  } else if (type === 2) {
    viewList.value.push(mockUser)
  } else if (type === 3) {
    managerList.value.push(mockUser)
  }
}

const handleSubmit = async () => {
  try {
    await formRef.value?.validate()
    
    const userList: any[] = []
    releaseList.value.forEach(user => {
      userList.push({ userId: user.id, type: 1 })
    })
    viewList.value.forEach(user => {
      userList.push({ userId: user.id, type: 2 })
    })
    managerList.value.forEach(user => {
      userList.push({ userId: user.id, type: 3 })
    })

    const submitData = {
      ...formData.value,
      userList,
      managerAuth: formData.value.managerAuth.join(',')
    }

    const res = await saveClass(submitData)
    if (res.code === 0) {
      message.success('保存成功')
      emit('success')
      handleClose()
    } else {
      message.error(res.message || '保存失败')
    }
  } catch (error) {
    // 验证失败
  }
}

const handleClose = () => {
  emit('update:show', false)
}
</script>

<style scoped>
.user-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 8px 0;
}

.user-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
}

.user-item span {
  font-size: 12px;
  color: #666;
}

.add-user-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border: 1px dashed #d9d9d9;
  border-radius: 4px;
  cursor: pointer;
  color: #1890ff;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.add-user-btn:hover {
  border-color: #1890ff;
  color: #40a9ff;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

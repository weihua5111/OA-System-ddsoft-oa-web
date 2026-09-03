<template>
  <n-modal
    :show="show"
    preset="card"
    :title="isEdit ? '修改栏目' : '新建栏目'"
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
      <n-grid :cols="2" :x-gap="24">
        <n-gi>
          <n-form-item label="栏目名称" path="name">
            <n-input v-model:value="formData.name" placeholder="请输入栏目名称" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="所属模块" path="moduleId">
            <n-select
              v-model:value="formData.moduleId"
              :options="moduleOptions"
              placeholder="请选择模块"
            />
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

      <n-form-item label="排序" path="sort">
        <n-input-number v-model:value="formData.sort" :min="0" placeholder="请输入排序号" />
      </n-form-item>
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
  NButton, NIcon, NAvatar, NInputNumber, useMessage
} from 'naive-ui'
import { saveColumn } from '../api'

const props = defineProps<{
  show: boolean
  editData?: any
}>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'success'): void
}>()

const message = useMessage()
const formRef = ref()

const formData = ref({
  id: '',
  name: '',
  moduleId: null as number | null,
  moduleName: '',
  sort: 0,
  userList: [] as any[]
})

const moduleOptions = [
  { label: '知识库', value: 1 },
  { label: '问答', value: 2 },
  { label: '视频', value: 3 }
]

const releaseList = ref<any[]>([])
const viewList = ref<any[]>([])
const managerList = ref<any[]>([])

const rules = {
  name: { required: true, message: '请输入栏目名称', trigger: 'blur' },
  moduleId: { required: true, message: '请选择模块', trigger: 'change' }
}

const isEdit = computed(() => !!props.editData?.id)

watch(() => props.show, (val) => {
  if (val) {
    if (props.editData) {
      initEditData()
    } else {
      resetForm()
    }
  }
})

const initEditData = () => {
  const data = props.editData
  formData.value = {
    id: data.id,
    name: data.name,
    moduleId: data.moduleId,
    moduleName: data.moduleName,
    sort: data.sort,
    userList: data.userList || []
  }
  releaseList.value = data.userList?.filter((u: any) => u.type === 1).map((u: any) => u.user) || []
  viewList.value = data.userList?.filter((u: any) => u.type === 2).map((u: any) => u.user) || []
  managerList.value = data.userList?.filter((u: any) => u.type === 3).map((u: any) => u.user) || []
}

const resetForm = () => {
  formData.value = {
    id: '',
    name: '',
    moduleId: null,
    moduleName: '',
    sort: 0,
    userList: []
  }
  releaseList.value = []
  viewList.value = []
  managerList.value = []
}

const openUserSelector = (type: number) => {
  // TODO: 调用用户选择器组件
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
      moduleName: moduleOptions.find(m => m.value === formData.value.moduleId)?.label || ''
    }

    const res = await saveColumn(submitData)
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

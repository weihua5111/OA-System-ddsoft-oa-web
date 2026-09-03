<template>
  <n-modal
    v-model:show="visibleModel"
    preset="card"
    :title="isEdit ? '编辑报表' : '新建报表'"
    style="width: 700px"
    :mask-closable="false"
  >
    <n-form
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-placement="left"
      label-width="100"
    >
      <n-grid :cols="2" :x-gap="24">
        <n-gi>
          <n-form-item label="报表名称" path="ureportName">
            <n-input v-model:value="formData.ureportName" placeholder="请输入报表名称" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="报表分类" path="ureportType">
            <n-select
              v-model:value="formData.ureportType"
              :options="reportTypeOptions"
              placeholder="请选择报表分类"
            />
          </n-form-item>
        </n-gi>
      </n-grid>

      <n-grid :cols="2" :x-gap="24">
        <n-gi>
          <n-form-item label="封面图片">
            <n-space vertical>
              <n-upload
                ref="uploadRef"
                :action="uploadAction"
                :headers="uploadHeaders"
                accept="image/*"
                :max="1"
                :show-file-list="false"
                @finish="handleUploadFinish"
              >
                <n-button v-if="!formData.imagesUrl">上传封面</n-button>
              </n-upload>
              <n-image
                v-if="formData.imagesUrl"
                :src="formData.imagesUrl"
                width="100"
                height="60"
                object-fit="cover"
                style="border-radius: 4px"
              />
            </n-space>
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="可查看成员">
            <n-space vertical>
              <n-button size="small" @click="showUserSelector = true">
                <template #icon><n-icon :component="PersonAddOutline" aria-hidden="true" /></template>
                选择成员
              </n-button>
              <n-space v-if="selectedUsers.length > 0" size="small">
                <n-avatar
                  v-for="user in selectedUsers"
                  :key="user.id"
                  :src="user.photo"
                  :size="24"
                  round
                />
                <span class="user-count">共{{ selectedUsers.length }}人</span>
              </n-space>
            </n-space>
          </n-form-item>
        </n-gi>
      </n-grid>

      <n-form-item label="报表描述">
        <n-input
          v-model:value="formData.description"
          type="textarea"
          placeholder="请输入报表描述"
          :autosize="{ minRows: 4, maxRows: 8 }"
        />
      </n-form-item>
    </n-form>

    <template #footer>
      <n-space justify="end">
        <n-button @click="handleClose">取消</n-button>
        <n-button type="primary" @click="handleSubmit" :loading="submitting">
          保存
        </n-button>
      </n-space>
    </template>

    <!-- 人员选择器弹窗 -->
    <n-modal v-model:show="showUserSelector" preset="card" title="选择成员" style="width: 500px">
      <n-transfer
        v-model:value="selectedUserIds"
        :options="userOptions"
        source-title="可选成员"
        target-title="已选成员"
      />
      <template #footer>
        <n-button @click="confirmUserSelection">确定</n-button>
      </template>
    </n-modal>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import {
  NModal, NForm, NFormItem, NInput, NSelect, NUpload,
  NImage, NSpace, NButton, NIcon, NAvatar, NTransfer,
  NGrid, NGi, FormInst, FormRules
} from 'naive-ui';
;
import { useMessage } from 'naive-ui';
import { getToken } from '@/store/modules/auth/shared';

const props = defineProps<{
  visible: boolean;
  editData?: any;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

const visibleModel = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
});

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const uploadRef = ref();
const submitting = ref(false);
const showUserSelector = ref(false);
const selectedUserIds = ref<string[]>([]);

const uploadAction = '/api/upload/image';
const uploadHeaders = {
  Authorization: `Bearer ${getToken()}`
};

const reportTypeOptions = [
  { label: '销售报表', value: 'sales' },
  { label: '财务报表', value: 'finance' },
  { label: '运营报表', value: 'operation' },
  { label: '人力资源', value: 'hr' },
  { label: '数据分析', value: 'analysis' }
];

const userOptions = [
  { label: '张三', value: 'user1' },
  { label: '李四', value: 'user2' },
  { label: '王五', value: 'user3' },
  { label: '赵六', value: 'user4' },
  { label: '孙七', value: 'user5' },
  { label: '周八', value: 'user6' }
];

const selectedUsers = ref<Array<{ id: string; name: string; photo?: string }>>([]);

const rules: FormRules = {
  ureportName: [
    { required: true, message: '请输入报表名称', trigger: 'blur' }
  ],
  ureportType: [
    { required: true, message: '请选择报表分类', trigger: 'change' }
  ]
};

const formData = reactive({
  ureportId: '',
  ureportName: '',
  ureportType: null as string | null,
  description: '',
  imagesUrl: '',
  createUser: '',
  ureportUse: ''
});

const isEdit = computed(() => !!props.editData);

watch(() => props.visible, (val) => {
  if (val) {
    if (props.editData) {
      Object.assign(formData, props.editData);
      if (props.editData.userNames) {
        selectedUsers.value = props.editData.userNames.map((name: string, i: number) => ({
          id: `user_${i}`,
          name
        }));
        selectedUserIds.value = selectedUsers.value.map(u => u.id);
      }
    } else {
      resetForm();
    }
  }
});

watch(selectedUserIds, (val) => {
  selectedUsers.value = val.map(id => {
    const option = userOptions.find(opt => opt.value === id);
    return {
      id: id as string,
      name: option?.label || id as string,
      photo: `https://api.dicebear.com/7.x/avataaars/svg?seed=${id}`
    };
  });
});

const resetForm = () => {
  formData.ureportId = '';
  formData.ureportName = '';
  formData.ureportType = null;
  formData.description = '';
  formData.imagesUrl = '';
  formData.createUser = '';
  formData.ureportUse = '';
  selectedUserIds.value = [];
  selectedUsers.value = [];
};

const handleUploadFinish = ({ event }: any) => {
  const response = JSON.parse((event.target as XMLHttpRequest).response);
  if (response.code === 200) {
    formData.imagesUrl = response.data.url;
    message.success('封面上传成功');
  } else {
    message.error('封面上传失败');
  }
};

const confirmUserSelection = () => {
  showUserSelector.value = false;
};

const handleClose = () => {
  emit('update:visible', false);
};

const handleSubmit = async () => {
  try {
    await formRef.value?.validate();
    submitting.value = true;

    formData.ureportUse = selectedUserIds.value.join(',');

    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));

    message.success(isEdit.value ? '报表更新成功' : '报表创建成功');
    emit('success');
    handleClose();
  } catch (e) {
    // Validation failed
  } finally {
    submitting.value = false;
  }
};
</script>

<style scoped>
.user-count {
  font-size: 12px;
  color: #999;
  display: flex;
  align-items: center;
}
</style>

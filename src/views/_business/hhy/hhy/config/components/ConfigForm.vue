<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NCheckbox,
  NColorPicker,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NTransfer,
  NTree,
  NTreeSelect,
  NUpload,
  useMessage
} from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { BusinessOutline, PersonOutline } from '@vicons/ionicons5';
import { fetchGetBusinessTypeList } from '@/service/api/app-classify';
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
  set: val => emit('update:visible', val)
});

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);
const showUserSelector = ref(false);
const showDeptSelector = ref(false);

const uploadAction = '/api/upload/image';
const uploadHeaders = {
  Authorization: `Bearer ${getToken()}`
};

const functionClassOptions = [
  { label: '办公应用', value: 'office' },
  { label: '文档管理', value: 'document' },
  { label: '系统设置', value: 'settings' },
  { label: '流程管理', value: 'workflow' },
  { label: '数据分析', value: 'data' },
  { label: '系统工具', value: 'system' }
];

/** 业务类型选项 */
const businessTypeOptions = ref<{ label: string; value: string }[]>([]);

/** 加载业务类型列表 */
async function loadBusinessTypes() {
  try {
    const { data } = await fetchGetBusinessTypeList();
    if (data) {
      businessTypeOptions.value = data.map((item: any) => ({
        label: item.name,
        value: item.code
      }));
    }
  } catch (err) {
    console.error('Failed to load business types:', err);
  }
}

/** 业务类型变化处理 */
function handleBusinessTypeChange(value: string | null) {
  if (value) {
    // 如果选择了业务类型，自动设置功能分类
    const bt = businessTypeOptions.value.find(opt => opt.value === value);
    if (bt) {
      formData.functionClassify = value;
    }
  }
}

const linkTypeOptions = [
  { label: '链接', value: '1' },
  { label: '栏目', value: '2' },
  { label: '应用', value: '3' },
  { label: '页面', value: '4' },
  { label: '其他', value: '5' }
];

const pageOptions = [
  { label: '首页', value: 'home' },
  { label: '工作台', value: 'workspace' },
  { label: '消息中心', value: 'message' },
  { label: '个人中心', value: 'profile' }
];

const menuTreeOptions = [
  {
    key: '1',
    label: '首页',
    children: [
      { key: '1-1', label: '工作台' },
      { key: '1-2', label: '快捷入口' }
    ]
  },
  {
    key: '2',
    label: '应用中心',
    children: [
      { key: '2-1', label: '应用市场' },
      { key: '2-2', label: '我的应用' }
    ]
  },
  {
    key: '3',
    label: '系统管理',
    children: [
      { key: '3-1', label: '用户管理' },
      { key: '3-2', label: '角色管理' },
      { key: '3-3', label: '菜单管理' }
    ]
  }
];

const roleOptions = [
  { label: '超级管理员', value: '1' },
  { label: '系统管理员', value: '2' },
  { label: '普通用户', value: '3' },
  { label: '访客', value: '4' }
];

const userOptions = [
  { label: '张三', value: 'user1' },
  { label: '李四', value: 'user2' },
  { label: '王五', value: 'user3' },
  { label: '赵六', value: 'user4' }
];

const deptOptions = [
  {
    key: 'dept1',
    label: '技术部',
    children: [
      { key: 'dept1-1', label: '研发组' },
      { key: 'dept1-2', label: '测试组' }
    ]
  },
  {
    key: 'dept2',
    label: '运营部',
    children: [
      { key: 'dept2-1', label: '市场组' },
      { key: 'dept2-2', label: '策划组' }
    ]
  },
  {
    key: 'dept3',
    label: '行政部'
  }
];

const rules: FormRules = {
  name: [{ required: true, message: '请输入应用名称', trigger: 'blur' }],
  functionClassify: [{ required: true, message: '请选择功能分类', trigger: 'change' }]
};

const formData = reactive({
  id: '',
  name: '',
  nameColor: '#34365F',
  functionClassify: null as string | null,
  businessType: null as string | null,
  functionLink: '1',
  content: '',
  buttonText: '进入管理',
  icon: '',
  backgroundImage: '',
  synopsis: '',
  synopsisColor: '#85888F',
  userIds: [] as string[],
  userNames: '',
  deptIds: [] as string[],
  deptNames: '',
  roleIds: [] as string[],
  roleNames: ''
});

const isEdit = computed(() => Boolean(props.editData));

// 加载业务类型
onMounted(() => {
  loadBusinessTypes();
});

watch(
  () => props.visible,
  val => {
    if (val) {
      if (props.editData) {
        Object.assign(formData, props.editData);
      } else {
        resetForm();
      }
    }
  }
);

watch(
  () => formData.userIds,
  val => {
    const selected = userOptions.filter(opt => val.includes(opt.value as string));
    formData.userNames = selected.map(opt => opt.label).join(', ');
  }
);

watch(
  () => formData.deptIds,
  val => {
    const selected: string[] = [];
    const findLabels = (nodes: any[], keys: string[]) => {
      nodes.forEach(node => {
        if (keys.includes(node.key)) {
          selected.push(node.label);
        }
        if (node.children) {
          findLabels(node.children, keys);
        }
      });
    };
    findLabels(deptOptions, val);
    formData.deptNames = selected.join(', ');
  }
);

watch(
  () => formData.roleIds,
  val => {
    const selected = roleOptions.filter(opt => val.includes(opt.value as string));
    formData.roleNames = selected.map(opt => opt.label).join(', ');
  }
);

const resetForm = () => {
  formData.id = '';
  formData.name = '';
  formData.nameColor = '#34365F';
  formData.functionClassify = null;
  formData.businessType = null;
  formData.functionLink = '1';
  formData.content = '';
  formData.buttonText = '进入管理';
  formData.icon = '';
  formData.backgroundImage = '';
  formData.synopsis = '';
  formData.synopsisColor = '#85888F';
  formData.userIds = [];
  formData.userNames = '';
  formData.deptIds = [];
  formData.deptNames = '';
  formData.roleIds = [];
  formData.roleNames = '';
};

const handleIconUpload = ({ event }: any) => {
  const response = JSON.parse((event.target as XMLHttpRequest).response);
  if (response.code === 200) {
    formData.icon = response.data.url;
    message.success('图标上传成功');
  } else {
    message.error('图标上传失败');
  }
};

const handleIconRemove = () => {
  formData.icon = '';
};

const handleBgUpload = ({ event }: any) => {
  const response = JSON.parse((event.target as XMLHttpRequest).response);
  if (response.code === 200) {
    formData.backgroundImage = response.data.url;
    message.success('背景图上传成功');
  } else {
    message.error('背景图上传失败');
  }
};

const handleBgRemove = () => {
  formData.backgroundImage = '';
};

const handleImgError = (e: Event) => {
  const img = e.target as HTMLImageElement;
  img.src = 'https://placehold.co/48x48/e5e7eb/9ca3af?text=App';
};

const handleClose = () => {
  emit('update:visible', false);
};

const handleSubmit = async () => {
  try {
    await formRef.value?.validate();
    submitting.value = true;

    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));

    message.success(isEdit.value ? '配置更新成功' : '配置创建成功');
    emit('success');
    handleClose();
  } catch (e) {
    // Validation failed
  } finally {
    submitting.value = false;
  }
};
</script>

<template>
  <NModal
    v-model:show="visibleModel"
    preset="card"
    :title="isEdit ? '编辑管理中心应用' : '新建管理中心应用'"
    style="width: 800px"
    :mask-closable="false"
  >
    <NForm ref="formRef" :model="formData" :rules="rules" label-placement="left" label-width="110">
      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem label="应用名称" path="name">
            <NInput v-model:value="formData.name" placeholder="请输入应用名称" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="按钮文案" path="buttonText">
            <NInput v-model:value="formData.buttonText" placeholder="请输入按钮文案" />
          </NFormItem>
        </NGi>
      </NGrid>

      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem label="功能分类" path="functionClassify">
            <NSelect
              v-model:value="formData.functionClassify"
              :options="functionClassOptions"
              placeholder="请选择功能分类"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="业务类型" path="businessType">
            <NSelect
              v-model:value="formData.businessType"
              :options="businessTypeOptions"
              placeholder="请选择业务类型"
              clearable
              @update:value="handleBusinessTypeChange"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem label="名称颜色">
            <NColorPicker v-model:value="formData.nameColor" :show-alpha="false" />
          </NFormItem>
        </NGi>
        <NGi></NGi>
      </NGrid>

      <NFormItem label="功能链接" path="functionLink">
        <NSpace vertical>
          <NSelect
            v-model:value="formData.functionLink"
            :options="linkTypeOptions"
            placeholder="请选择链接类型"
            style="width: 200px"
          />
          <NInput
            v-if="formData.functionLink === '1' || formData.functionLink === '5'"
            v-model:value="formData.content"
            placeholder="请输入链接地址"
          />
          <NSelect
            v-else-if="formData.functionLink === '4'"
            v-model:value="formData.content"
            :options="pageOptions"
            placeholder="请选择页面"
          />
          <NTreeSelect
            v-else-if="formData.functionLink === '2'"
            v-model:value="formData.content"
            :options="menuTreeOptions"
            placeholder="请选择栏目"
            clearable
          />
          <NInput v-else v-model:value="formData.content" placeholder="请输入内容" />
        </NSpace>
      </NFormItem>

      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem label="应用图标">
            <NSpace vertical>
              <NUpload
                ref="iconUploadRef"
                :action="uploadAction"
                :headers="uploadHeaders"
                :data="{ type: 'icon' }"
                accept="image/*"
                :max="1"
                @finish="handleIconUpload"
                @remove="handleIconRemove"
              >
                <NButton>上传图标</NButton>
              </NUpload>
              <NAvatar v-if="formData.icon" :size="48" :src="formData.icon" @error="handleImgError" />
            </NSpace>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="背景图片">
            <NSpace vertical>
              <NUpload
                ref="bgUploadRef"
                :action="uploadAction"
                :headers="uploadHeaders"
                :data="{ type: 'background' }"
                accept="image/*"
                :max="1"
                @finish="handleBgUpload"
                @remove="handleBgRemove"
              >
                <NButton>上传背景</NButton>
              </NUpload>
              <NImage
                v-if="formData.backgroundImage"
                :src="formData.backgroundImage"
                width="100"
                height="60"
                object-fit="cover"
                style="border-radius: 4px"
              />
            </NSpace>
          </NFormItem>
        </NGi>
      </NGrid>

      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem label="简介颜色">
            <NColorPicker v-model:value="formData.synopsisColor" :show-alpha="false" />
          </NFormItem>
        </NGi>
        <NGi></NGi>
      </NGrid>

      <NFormItem label="简介">
        <NInput
          v-model:value="formData.synopsis"
          type="textarea"
          placeholder="请输入简介"
          :autosize="{ minRows: 3, maxRows: 5 }"
        />
      </NFormItem>

      <NDivider>可见权限设置</NDivider>

      <NFormItem label="可见人员">
        <NInput :value="formData.userNames" placeholder="点击选择可见人员" readonly @click="showUserSelector = true">
          <template #suffix>
            <NIcon
              :component="PersonOutline"
              style="cursor: pointer"
              aria-hidden="true"
              @click="showUserSelector = true"
            />
          </template>
        </NInput>
      </NFormItem>

      <NFormItem label="可见部门">
        <NInput :value="formData.deptNames" placeholder="点击选择可见部门" readonly @click="showDeptSelector = true">
          <template #suffix>
            <NIcon
              :component="BusinessOutline"
              style="cursor: pointer"
              aria-hidden="true"
              @click="showDeptSelector = true"
            />
          </template>
        </NInput>
      </NFormItem>

      <NFormItem label="可见角色">
        <NSelect
          v-model:value="formData.roleIds"
          :options="roleOptions"
          placeholder="请选择可见角色"
          multiple
          clearable
        />
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>

    <!-- 人员选择器弹窗 -->
    <NModal v-model:show="showUserSelector" preset="card" title="选择人员" style="width: 600px">
      <NTransfer
        v-model:value="formData.userIds"
        :options="userOptions"
        source-title="可选人员"
        target-title="已选人员"
      />
      <template #footer>
        <NButton @click="showUserSelector = false">确定</NButton>
      </template>
    </NModal>

    <!-- 部门选择器弹窗 -->
    <NModal v-model:show="showDeptSelector" preset="card" title="选择部门" style="width: 400px">
      <NTree
        v-model:checked-keys="formData.deptIds"
        :data="deptOptions"
        checkable
        expand-on-click
        cascade
        virtual-scroll
        block-line
      />
      <template #footer>
        <NButton @click="showDeptSelector = false">确定</NButton>
      </template>
    </NModal>
  </NModal>
</template>

<style scoped></style>

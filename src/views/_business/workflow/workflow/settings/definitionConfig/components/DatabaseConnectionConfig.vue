<script setup lang="ts">
/**
 * DatabaseConnectionConfig - 数据库连接配置弹窗
 *
 * 功能：
 * 1. 选择数据源类型（Mysql/SQL Server/Oracle）
 * 2. 配置数据链接、用户名、密码、数据库
 * 3. 测试数据库连接
 */
import { defineOptions } from 'vue';
import { ref, reactive, watch } from 'vue';
import {
  NModal,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NButton,
  NSpace,
  NText,
  useMessage
} from 'naive-ui';

defineOptions({ name: 'DatabaseConnectionConfig' });

const message = useMessage();

// ==================== Props定义 ====================

interface Props {
  visible?: boolean;
}

interface FormData {
  dataSource: string;
  url: string;
  user: string;
  password: string;
  database: string;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', value: FormData): void;
  (e: 'onClose'): void;
}>();

// ==================== 状态定义 ====================

const visible = ref(false);
const confirmLoading = ref(false);

// 连接状态: 0=未测试, 1=成功, 2=失败
const connectStatus = ref<0 | 1 | 2>(0);

// 表单数据
const formData = reactive<FormData>({
  dataSource: 'mysql',
  url: '',
  user: '',
  password: '',
  database: ''
});

// 数据源选项
const dataSourceOptions = [
  { label: 'Mysql', value: 'mysql' },
  { label: 'SQL Server', value: 'sqlService' },
  { label: 'Oracle', value: 'oracle' }
];

// ==================== 方法定义 ====================

// 当前编辑的字段索引
let currentEditRecord: FormFieldItem | null = null;

/**
 * 监听visible变化
 */
watch(() => props.visible, (val) => {
  visible.value = val;
});

watch(visible, (val) => {
  emit('update:visible', val);
});

/**
 * 设置数据

 */
function setData(data: any) {
  if (data) {
    Object.assign(formData, {
      dataSource: data.dataSource || 'mysql',
      url: data.url || '',
      user: data.user || '',
      password: data.password || '',
      database: data.database || ''
    });
    connectStatus.value = 0;
  }
}

/**
 * 测试数据库连接

 */
async function testConnect() {
  confirmLoading.value = true;
  connectStatus.value = 0;
  
  try {
    // TODO: 调用后端API测试连接
    // const rst = await testDatabaseConnection({
    //   drive: formData.dataSource,
    //   url: formData.url,
    //   name: formData.user,
    //   password: formData.password,
    //   dataName: formData.database
    // });
    // 
    // if (rst.data) {
    //   connectStatus.value = 1;
    // } else {
    //   connectStatus.value = 2;
    // }
    
    // 模拟测试
    await new Promise(resolve => setTimeout(resolve, 1000));
    if (formData.url && formData.database) {
      connectStatus.value = 1;
      message.success('连接成功');
    } else {
      connectStatus.value = 2;
      message.error('连接失败，请检查配置');
    }
  } catch (e) {
    connectStatus.value = 2;
    message.error('连接失败');
  } finally {
    confirmLoading.value = false;
  }
}

/**
 * 确认配置

 */
function confirm() {
  emit('confirm', { ...formData });
  onClose();
}

/**
 * 关闭弹窗

 */
function cancel() {
  onClose();
}

function onClose() {
  visible.value = false;
  emit('onClose');
  emit('update:visible', false);
}
</script>

<template>
  <NModal
    v-model:show="visible"
    title="数据库连接配置"
    preset="card"
    :mask-closable="false"
    style="width: 600px"
    @positive-click="confirm"
    @negative-click="cancel"
    positive-text="确定"
    negative-text="取消"
  >
    <NForm label-placement="left" label-width="100">
      <NFormItem label="数据源">
        <NSelect
          v-model:value="formData.dataSource"
          :options="dataSourceOptions"
          style="width: 100%"
        />
      </NFormItem>
      
      <NFormItem label="数据链接">
        <NInput
          v-model:value="formData.url"
          placeholder="请输入数据库连接URL"
        />
      </NFormItem>
      
      <NFormItem label="用户名">
        <NInput
          v-model:value="formData.user"
          placeholder="请输入用户名"
        />
      </NFormItem>
      
      <NFormItem label="密码">
        <NInput
          v-model:value="formData.password"
          type="password"
          placeholder="请输入密码"
          show-password-on="mousedown"
        />
      </NFormItem>
      
      <NFormItem label="数据库">
        <NInput
          v-model:value="formData.database"
          placeholder="请输入数据库名称"
        />
      </NFormItem>
      
      <NFormItem label="">
        <NSpace>
          <NButton
            type="primary"
            :loading="confirmLoading"
            @click="testConnect"
          >
            测试连接
          </NButton>
          
          <NText
            v-if="connectStatus === 1"
            style="color: #18a058; margin-left: 10px"
          >
            连接正常
          </NText>
          
          <NText
            v-if="connectStatus === 2"
            style="color: #d03050; margin-left: 10px"
          >
            连接失败
          </NText>
        </NSpace>
      </NFormItem>
    </NForm>
  </NModal>
</template>

<style scoped>
</style>

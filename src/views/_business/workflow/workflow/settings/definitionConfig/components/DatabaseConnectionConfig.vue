<script setup lang="ts">
/**
 * DatabaseConnectionConfig - 数据库连接配置弹窗
 *
 * 功能：
 * 1. 选择数据源类型（Mysql/SQL Server/Oracle）
 * 2. 配置数据链接、用户名、密码、数据库
 * 3. 测试数据库连接
 */
import { defineOptions, reactive, ref, watch } from 'vue';
import { NButton, NForm, NFormItem, NInput, NModal, NSelect, NSpace, NText, useMessage } from 'naive-ui';
import { fetchTestNewConnection } from '@/service/api/database';

const props = withDefaults(defineProps<Props>(), {
  visible: false
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', value: FormData): void;
  (e: 'onClose'): void;
}>();

defineOptions({ name: 'DatabaseConnectionConfig' });

const message = useMessage();

// Props定义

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

// 状态定义

// 不与 props.visible 同名，避免 vue/no-dupe-keys 的模板键冲突
const dialogVisible = ref(false);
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
  { label: 'PostgreSQL', value: 'postgresql' },
  { label: 'SQL Server', value: 'sqlService' },
  { label: 'Oracle', value: 'oracle' }
];

// 方法定义

/**
 * 监听visible变化
 */
watch(
  () => props.visible,
  val => {
    dialogVisible.value = val;
  }
);

watch(dialogVisible, val => {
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

// 父组件通过模板 ref 直接调用 setData 回填配置、并写 visible 打开弹窗，必须显式暴露。
// visible 是 dialogVisible 的兼容别名（expose 会 unwrap ref，赋值会写回 dialogVisible.value）。
defineExpose({ setData, visible: dialogVisible });

/**
 * 测试数据库连接

 */
async function testConnect() {
  confirmLoading.value = true;
  connectStatus.value = 0;

  try {
    // 20261130-chenweihua：改为真实连接测试，复用数据库管理模块 POST /database/conn/test。
    // 不再用 setTimeout 模拟 —— 只要填了 URL 和库名就报成功，属于假可用。
    const type = formData.dataSource === 'sqlService' ? 'sqlserver' : formData.dataSource;
    const { data: result } = await fetchTestNewConnection({
      type: type as 'mysql' | 'postgresql' | 'sqlserver' | 'oracle',
      url: formData.url || undefined,
      database: formData.database || undefined,
      username: formData.user || undefined,
      password: formData.password || undefined
    });
    if (result?.success) {
      connectStatus.value = 1;
      message.success(result.message || '连接成功');
    } else {
      connectStatus.value = 2;
      message.error(result?.message || '连接失败，请检查配置');
    }
  } catch (e: any) {
    connectStatus.value = 2;
    message.error(e?.message || '连接失败');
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
  dialogVisible.value = false;
  emit('onClose');
  emit('update:visible', false);
}
</script>

<template>
  <NModal
    v-model:show="dialogVisible"
    title="数据库连接配置"
    preset="card"
    :mask-closable="false"
    style="width: 600px"
    positive-text="确定"
    negative-text="取消"
    @positive-click="confirm"
    @negative-click="cancel"
  >
    <NForm label-placement="left" label-width="100">
      <NFormItem label="数据源">
        <NSelect v-model:value="formData.dataSource" :options="dataSourceOptions" style="width: 100%" />
      </NFormItem>

      <NFormItem label="数据链接">
        <NInput v-model:value="formData.url" placeholder="请输入数据库连接URL" />
      </NFormItem>

      <NFormItem label="用户名">
        <NInput v-model:value="formData.user" placeholder="请输入用户名" />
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
        <NInput v-model:value="formData.database" placeholder="请输入数据库名称" />
      </NFormItem>

      <NFormItem label="">
        <NSpace>
          <NButton type="primary" :loading="confirmLoading" @click="testConnect">测试连接</NButton>

          <NText v-if="connectStatus === 1" style="color: #18a058; margin-left: 10px">连接正常</NText>

          <NText v-if="connectStatus === 2" style="color: #d03050; margin-left: 10px">连接失败</NText>
        </NSpace>
      </NFormItem>
    </NForm>
  </NModal>
</template>

<style scoped></style>

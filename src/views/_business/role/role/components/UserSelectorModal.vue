<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NEmpty, NInput, NModal, NSpace, NSpin, NTransfer, useMessage } from 'naive-ui';

const props = defineProps<{
  show: boolean;
  limit?: number;
  defaultValues?: any[];
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'confirm', users: any[]): void;
}>();

defineOptions({ name: 'UserSelectorModal' });

const message = useMessage();

// 状态
const loading = ref(false);
const searchKeyword = ref('');
const selectedValues = ref<string[]>([]);
const userList = ref<any[]>([]);

// 用户选项
const userOptions = computed(() =>
  userList.value.map(user => ({
    label: `${user.name || user.loginName} ${user.loginName ? `(${user.loginName})` : ''}`,
    value: String(user.id),
    disabled: false
  }))
);

// 过滤函数
function filterOption(inputValue: string, option: any): boolean {
  const label = option.label?.toLowerCase() || '';
  const keyword = inputValue.toLowerCase();
  return label.includes(keyword);
}

// 渲染源列表
const renderSourceList = ({ onCheck, checkedOptions, pattern }: any) => {
  return null;
};

// 渲染目标列表
const renderTargetList = ({ onCheck, checkedOptions, pattern }: any) => {
  return null;
};

// 监听显示状态
watch(
  () => props.show,
  val => {
    if (val) {
      selectedValues.value = [];
      loadUsers();
    }
  }
);

// 加载用户列表
async function loadUsers() {
  loading.value = true;
  try {
    // 实际项目中应该调用API获取用户列表
    // const res = await fetchUserList();
    // if (res.code === 0) {
    //   userList.value = res.data || [];
    // }
    // 模拟数据
    userList.value = [];
  } catch {
    message.error('加载用户列表失败');
  } finally {
    loading.value = false;
  }
}

// 搜索
function handleSearch() {
  loadUsers();
}

// 确认选择
function handleConfirm() {
  const selectedUsers = userList.value.filter(user => selectedValues.value.includes(String(user.id)));
  emit('confirm', selectedUsers);
  handleClose();
}

// 关闭
function handleClose() {
  emit('update:show', false);
}
</script>

<template>
  <NModal
    :show="show"
    preset="dialog"
    title="选择用户"
    :style="{ width: '100%', maxWidth: '800px' }"
    :mask-closable="false"
    positive-text="确认"
    negative-text="取消"
    @positive-click="handleConfirm"
    @negative-click="handleClose"
    @update:show="(val: boolean) => emit('update:show', val)"
  >
    <NSpace vertical :size="16">
      <NInput v-model:value="searchKeyword" placeholder="搜索用户" @keyup.enter="handleSearch" />
      <NSpin :show="loading">
        <NTransfer
          v-model:value="selectedValues"
          :options="userOptions"
          :render-source-list="renderSourceList"
          :render-target-list="renderTargetList"
          filterable
          :filter="filterOption"
          target-filter-placeholder="搜索已选用户"
        />
      </NSpin>
    </NSpace>
  </NModal>
</template>

<style scoped lang="scss">
.n-transfer {
  width: 100%;
}
</style>

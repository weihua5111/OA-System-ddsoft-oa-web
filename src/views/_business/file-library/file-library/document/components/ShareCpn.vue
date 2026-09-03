<script setup lang="ts">
/**
 * 分享组件
 * 用于分享文件给其他用户
 */
import { ref, computed, onMounted, h } from 'vue';
import {
  NCard,
  NDataTable,
  NButton,
  NSpace,
  NTag,
  NIcon,
  NEmpty,
  NText,
  NInput,
  NAlert,
  useMessage,
  useDialog
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { Icon } from '@iconify/vue';;
import { fetchShareToUser, fetchGetMeShareFile, fetchGetToMeShare } from '@/service/api/file';
import type { FileItem, ShareFileItem } from '@/types/api/file';

defineOptions({
  name: 'ShareCpn'
});

interface Props {
  /** 文件ID */
  fileId?: string | number;
  /** 是否为只读模式（查看已分享列表） */
  readonly?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  readonly: false
});

const emit = defineEmits<{
  (e: 'success'): void;
  (e: 'close'): void;
}>();

const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const selectedUserIds = ref<(string | number)[]>([]);
const sharedUsers = ref<any[]>([]);
const searchKeyword = ref('');
const showUserSelector = ref(false);

// 渲染移除按钮
function renderRemoveButton(row: any) {
  return h(NButton, {
    size: 'small',
    type: 'error',
    onClick: () => handleRemove(row.id)
  }, () => '移除');
}

// 用户表格列定义
const columns: DataTableColumns<any> = [
  {
    title: '用户名称',
    key: 'nickName',
    ellipsis: { tooltip: true }
  },
  {
    title: '用户名',
    key: 'userName',
    ellipsis: { tooltip: true }
  },
  {
    title: $t('common.action'),
    key: 'actions',
    width: 100,
    align: 'center',
    render: renderRemoveButton
  }
];

// 方法
async function handleShare() {
  if (!props.fileId) {
    message.warning('请先选择要分享的文件');
    return;
  }

  if (selectedUserIds.value.length === 0) {
    message.warning('请先选择要分享的用户');
    return;
  }

  loading.value = true;
  try {
    const res = await fetchShareToUser({
      fileId: props.fileId,
      users: selectedUserIds.value,
      pcAccessUrl: '/file-library',
      appAccessUrl: '/FileSystem'
    });

    if (res.code === 0 || res.code === '0') {
      message.success('文件分享成功');
      selectedUserIds.value = [];
      emit('success');
      loadSharedUsers();
    } else {
      message.error(res.message || res.msg || '分享失败');
    }
  } catch (error) {
    console.error('分享失败:', error);
    message.error('分享失败');
  } finally {
    loading.value = false;
  }
}

// 加载已分享用户列表
async function loadSharedUsers() {
  // TODO: 调用获取文件分享用户列表API
}

// 移除分享用户
function handleRemove(userId: string | number) {
  dialog.warning({
    title: '确认移除',
    content: '确定要取消该用户的分享权限吗？',
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: async () => {
      // TODO: 调用移除分享用户API
      message.success('已取消分享');
    }
  });
}

// 打开用户选择器
function openUserSelector() {
  // TODO: 实现用户选择器弹窗
  message.info('用户选择器功能开发中');
}

// 组件挂载时
onMounted(() => {
  if (props.readonly) {
    loadSharedUsers();
  }
});
</script>

<template>
  <div class="share-cpn">
    <!-- 只读模式：显示已分享用户列表 -->
    <template v-if="props.readonly">
      <n-empty v-if="sharedUsers.length === 0" description="暂无分享记录" />
      
      <n-data-table
        v-else
        :columns="columns"
        :data="sharedUsers"
        :pagination="false"
        size="small"
      />
    </template>

    <!-- 编辑模式：分享功能 -->
    <template v-else>
      <!-- 用户选择区域 -->
      <div class="share-form">
        <div class="form-item">
          <div class="form-label">选择用户</div>
          <div class="form-content">
            <n-button type="primary" @click="openUserSelector">
              <template #icon>
                <n-icon aria-hidden="true"><Icon icon="ion:-plus" aria-hidden="true" /></n-icon>
              </template>
              添加用户
            </n-button>
            
            <n-alert v-if="selectedUserIds.length > 0" type="info" class="selected-info">
              已选择 {{ selectedUserIds.length }} 个用户
            </n-alert>
          </div>
        </div>
      </div>
    </template>

    <!-- 底部操作（父级是普通 div 而非组件，不能用具名插槽，改为普通容器） -->
    <!-- 底部操作 -->
    <div class="share-footer">
      <n-space justify="end">
        <n-button @click="emit('close')">关闭</n-button>
        <n-button
          v-if="!props.readonly"
          type="primary"
          :loading="loading"
          :disabled="selectedUserIds.length === 0"
          @click="handleShare"
        >
          确认分享
        </n-button>
      </n-space>
    </div>
  </div>
</template>

<style scoped lang="scss">
.share-cpn {
  .share-form {
    .form-item {
      margin-bottom: 16px;
      
      .form-label {
        font-weight: 500;
        margin-bottom: 8px;
        color: #666;
      }
      
      .form-content {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
    }
  }
  
  .selected-info {
    margin-top: 8px;
  }
}
</style>

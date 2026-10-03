<script setup lang="ts">
/**
 * 应用样式配置组件
 * @description 用于配置应用的按钮样式和权限
 */
import { defineOptions } from 'vue';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NModal,
  NSelect,
  NSpace,
  NSpin,
  NText,
  useMessage
} from 'naive-ui';
import { type BtnConfig, fetchSaveUserBtnConfig, fetchUserBtnConfig } from '@/service/api/freeflow';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  userId: ''
});

const emit = defineEmits<Emits>();

defineOptions({ name: 'FreeFlowApplicationStyle' });

// ==================== Props & Emits ====================
interface Props {
  visible: boolean;
  userId?: string;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}

// ==================== 状态 ====================
const message = useMessage();
const loading = ref(false);
const submitting = ref(false);

/** 当前用户ID */
const currentUserId = ref('');

/** 当前用户名称 */
const currentUserName = ref('');

/** 选中的按钮配置 */
const selectedBtns = ref<string[]>([]);

/** 按钮配置列表 */
const btnConfigList = ref<{ label: string; value: string }[]>([
  { label: '新建', value: 'create' },
  { label: '编辑', value: 'edit' },
  { label: '删除', value: 'delete' },
  { label: '查看', value: 'view' },
  { label: '审批', value: 'approve' },
  { label: '驳回', value: 'reject' },
  { label: '提交', value: 'submit' },
  { label: '撤回', value: 'recall' },
  { label: '转发', value: 'forward' },
  { label: '加签', value: 'countersign' },
  { label: '转交', value: 'transfer' },
  { label: '知会', value: 'notify' },
  { label: '催办', value: 'remind' },
  { label: '打印', value: 'print' },
  { label: '导出', value: 'export' }
]);

// ==================== 方法 ====================

/**
 * 加载用户按钮配置
 */
async function loadUserBtnConfig() {
  if (!props.userId) return;

  loading.value = true;
  try {
    const res = await fetchUserBtnConfig(props.userId);
    const configList = res.data || [];

    // 解析按钮配置
    const selectedBtnsList: string[] = [];
    for (const config of configList) {
      if (config.btnConfig) {
        try {
          const btnArr = JSON.parse(config.btnConfig);
          selectedBtnsList.push(...btnArr);
        } catch {
          // 解析失败，忽略
        }
      }
    }

    selectedBtns.value = [...new Set(selectedBtnsList)];
  } catch {
    message.error('加载按钮配置失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 保存按钮配置
 */
async function handleSave() {
  if (!props.userId) {
    message.warning('请先选择用户');
    return;
  }

  submitting.value = true;
  try {
    await fetchSaveUserBtnConfig({
      userIds: [{ id: props.userId, name: currentUserName.value }],
      btnConfig: JSON.stringify(selectedBtns.value)
    });
    message.success('保存成功');
    emit('success');
    handleClose();
  } catch {
    message.error('保存失败');
  } finally {
    submitting.value = false;
  }
}

/**
 * 全选/取消全选
 */
function handleSelectAll(checked: boolean) {
  if (checked) {
    selectedBtns.value = btnConfigList.value.map(item => item.value);
  } else {
    selectedBtns.value = [];
  }
}

/**
 * 关闭弹窗
 */
function handleClose() {
  selectedBtns.value = [];
  emit('update:visible', false);
}

/**
 * 设置当前用户
 */
function setCurrentUser(id: string, name: string) {
  currentUserId.value = id;
  currentUserName.value = name;
  loadUserBtnConfig();
}

// ==================== 监听器 ====================

/** 监听弹窗打开 */
watch(
  () => props.visible,
  val => {
    if (val) {
      if (props.userId) {
        loadUserBtnConfig();
      }
    }
  }
);

/** 监听用户ID变化 */
watch(
  () => props.userId,
  val => {
    if (val) {
      loadUserBtnConfig();
    }
  }
);

// 暴露方法给父组件
defineExpose({
  setCurrentUser
});
</script>

<template>
  <NModal
    :show="visible"
    :mask-closable="false"
    preset="card"
    title="应用按钮权限配置"
    :style="{ width: '600px' }"
    @update:show="handleClose"
  >
    <NSpin :show="loading">
      <div class="mb-4">
        <NText depth="3">当前用户：{{ currentUserName || '未选择' }}</NText>
      </div>

      <NForm label-placement="left" :show-feedback="false">
        <NFormItem label="全选">
          <NCheckbox
            :checked="selectedBtns.length === btnConfigList.length"
            :indeterminate="selectedBtns.length > 0 && selectedBtns.length < btnConfigList.length"
            @update:checked="handleSelectAll"
          >
            全选
          </NCheckbox>
        </NFormItem>

        <NFormItem label="按钮权限">
          <NGrid :cols="3" :x-gap="12" :y-gap="8">
            <NGi v-for="btn in btnConfigList" :key="btn.value">
              <NCheckbox
                :checked="selectedBtns.includes(btn.value)"
                @update:checked="
                  checked => {
                    if (checked) {
                      if (!selectedBtns.includes(btn.value)) {
                        selectedBtns.push(btn.value);
                      }
                    } else {
                      selectedBtns = selectedBtns.filter(v => v !== btn.value);
                    }
                  }
                "
              >
                {{ btn.label }}
              </NCheckbox>
            </NGi>
          </NGrid>
        </NFormItem>

        <NFormItem label="已选权限">
          <div class="flex flex-wrap gap-2">
            <NText v-if="selectedBtns.length === 0" depth="3">暂无选择</NText>
            <template v-else>
              <NText v-for="btnValue in selectedBtns" :key="btnValue" class="rounded bg-gray-100 px-2 py-1 text-sm">
                {{ btnConfigList.find(b => b.value === btnValue)?.label || btnValue }}
              </NText>
            </template>
          </div>
        </NFormItem>
      </NForm>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSave">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.mb-4 {
  margin-bottom: 16px;
}

.bg-gray-100 {
  background-color: var(--hover-bg-color);
}

.rounded {
  border-radius: 4px;
}

.text-sm {
  font-size: 14px;
}
</style>

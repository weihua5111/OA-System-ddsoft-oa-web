<script setup lang="ts">
// 20261127-chenweihua：目录弹窗——新建/重命名/设只读角色三模式合一。
// 后端 PUT /pm/doc/dir 是整体覆盖（parentId=null 移回根、readonlyRole 空串清除），
// 因此重命名/设只读时必须回传原 parentId/sortNo/readonlyRole，避免误清字段。
import { computed, reactive, ref, watch } from 'vue';
import type { FormInst, FormRules } from 'naive-ui';
import { useMessage } from 'naive-ui';
import { pmDocApi } from '@/service/api/pm';
import type { PmDocDir } from '@/types/api/pm';

const props = defineProps<{
  show: boolean;
  mode: 'create' | 'rename' | 'readonly';
  projectId: string;
  parent: PmDocDir | null;
  dir: PmDocDir | null;
  roles: { code: string; name: string }[];
}>();

const emit = defineEmits<{
  (e: 'update:show', v: boolean): void;
  (e: 'saved'): void;
}>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);

const model = reactive({
  name: '',
  readonlyRole: null as string | null
});

const title = computed(() => {
  if (props.mode === 'create') return props.parent ? `在「${props.parent.name}」下新建子目录` : '新建根目录';
  if (props.mode === 'rename') return `重命名「${props.dir?.name ?? ''}」`;
  return `设置「${props.dir?.name ?? ''}」只读角色`;
});

const roleOptions = computed(() => props.roles.map(r => ({ label: r.name, value: r.code })));

const rules: FormRules = {
  name: [{ required: true, message: '请输入目录名称', trigger: ['input', 'blur'] }]
};

watch(
  () => props.show,
  v => {
    if (!v) return;
    model.name = props.mode === 'rename' ? (props.dir?.name ?? '') : '';
    model.readonlyRole = props.mode === 'readonly' ? (props.dir?.readonlyRole ?? null) : null;
  }
);

function close() {
  emit('update:show', false);
}

async function submit() {
  if (props.mode !== 'readonly') {
    try {
      await formRef.value?.validate();
    } catch {
      return;
    }
  }
  submitting.value = true;
  try {
    if (props.mode === 'create') {
      await pmDocApi.createDir({
        projectId: props.projectId,
        parentId: props.parent?.id ?? null,
        name: model.name.trim()
      });
      message.success('目录已创建');
    } else if (props.mode === 'rename' && props.dir) {
      await pmDocApi.updateDir({
        id: props.dir.id,
        projectId: props.projectId,
        parentId: props.dir.parentId ?? null,
        sortNo: props.dir.sortNo ?? 0,
        readonlyRole: props.dir.readonlyRole ?? '',
        name: model.name.trim()
      });
      message.success('目录已重命名');
    } else if (props.mode === 'readonly' && props.dir) {
      await pmDocApi.updateDir({
        id: props.dir.id,
        projectId: props.projectId,
        parentId: props.dir.parentId ?? null,
        sortNo: props.dir.sortNo ?? 0,
        name: props.dir.name,
        readonlyRole: model.readonlyRole ?? ''
      });
      message.success(model.readonlyRole ? '只读角色已设置' : '只读限制已清除');
    }
    emit('saved');
    close();
  } catch {
    // 后端错误全局已提示，保留弹窗供修改后重试
  } finally {
    submitting.value = false;
  }
}
const modalStyle = { width: '480px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    :title="title"
    class="doc-dir-modal"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <NForm ref="formRef" :model="model" :rules="rules" label-placement="top">
      <NFormItem v-if="mode !== 'readonly'" label="目录名称" path="name" required>
        <NInput v-model:value="model.name" placeholder="最多 100 个字符" maxlength="100" show-count />
      </NFormItem>
      <template v-else>
        <NFormItem label="只读角色" path="readonlyRole">
          <NSelect
            v-model:value="model.readonlyRole"
            :options="roleOptions"
            clearable
            placeholder="选择后该角色对本目录只读；清空即取消限制"
          />
        </NFormItem>
        <p class="readonly-tip">该角色成员可浏览/下载本目录文档，但不能上传、更新或验收。</p>
      </template>
    </NForm>
    <template #footer>
      <div class="modal-footer">
        <NButton @click="close">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="submit">保存</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.doc-dir-modal {
  width: 440px;
}
.readonly-tip {
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
}
.modal-footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
</style>

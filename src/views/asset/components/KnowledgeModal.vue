<script setup lang="ts">
// 20261220-chenweihua：知识库新建/编辑弹框（标题、分类、标签、摘要、正文、发布状态）。
// 依赖：naive-ui、demo/itsm-demo。被依赖：itsm.vue。
// 约束：标题与正文必填；新增由父页生成 kbNo 并写回 itsmDemo.knowledge。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { ItsmKnowledge } from '../demo/itsm-demo';

const props = defineProps<{ show: boolean; article: ItsmKnowledge | null; preset?: Partial<ItsmKnowledge> | null }>();
const emit = defineEmits<{ (e: 'update:show', value: boolean): void; (e: 'submit', payload: ItsmKnowledge): void }>();
defineOptions({ name: 'KnowledgeModal' });

const message = useMessage();
const modalStyle = { width: '680px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const CATEGORIES = ['网络', '数据库', '终端', '设施', '存储', '服务台', '云资源', '流程'];
const form = reactive({
  title: '',
  category: '网络',
  summary: '',
  content: '',
  tagsText: '',
  status: '草稿' as ItsmKnowledge['status'],
  linkedProblemNo: ''
});

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    const src: Partial<ItsmKnowledge> = { ...(props.preset ?? {}), ...(props.article ?? {}) };
    Object.assign(form, {
      title: src.title ?? '',
      category: src.category ?? '网络',
      summary: src.summary ?? '',
      content: src.content ?? '',
      tagsText: (src.tags ?? []).join('，'),
      status: src.status ?? '草稿',
      linkedProblemNo: src.linkedProblemNo ?? ''
    });
  }
);

function submit(): void {
  if (!form.title.trim()) {
    message.warning('请填写知识标题');
    return;
  }
  if (!form.content.trim()) {
    message.warning('请填写知识正文');
    return;
  }
  const base = props.article ?? props.preset ?? null;
  const payload: ItsmKnowledge = {
    id: props.article?.id ?? `KB${Date.now()}`,
    kbNo: props.article?.kbNo ?? base?.kbNo ?? '',
    title: form.title.trim(),
    category: form.category,
    summary: form.summary.trim() || form.title.trim(),
    status: form.status,
    author: props.article?.author ?? '管理员',
    views: props.article?.views ?? 0,
    updatedAt: props.article?.updatedAt ?? new Date().toISOString().slice(0, 16).replace('T', ' '),
    content: form.content.trim(),
    tags: form.tagsText
      .split(/[，,、\s]+/)
      .map(v => v.trim())
      .filter(Boolean),
    linkedProblemNo: form.linkedProblemNo.trim() || undefined
  };
  emit('submit', payload);
  showProxy.value = false;
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    :title="article ? '编辑知识条目' : '新建知识条目'"
    :style="modalStyle"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="86" size="small">
      <NFormItem label="标题" required>
        <NInput v-model:value="form.title" maxlength="60" placeholder="如：核心交换机端口拥塞排查手册" />
      </NFormItem>
      <div class="form-row">
        <NFormItem label="分类" class="form-col">
          <NSelect v-model:value="form.category" :options="CATEGORIES.map(v => ({ label: v, value: v }))" />
        </NFormItem>
        <NFormItem label="发布状态" class="form-col">
          <NRadioGroup v-model:value="form.status" size="small">
            <NRadioButton value="草稿">草稿</NRadioButton>
            <NRadioButton value="已发布">已发布</NRadioButton>
          </NRadioGroup>
        </NFormItem>
      </div>
      <NFormItem label="摘要">
        <NInput v-model:value="form.summary" maxlength="120" placeholder="一句话说明适用场景与处置要点" />
      </NFormItem>
      <NFormItem label="标签">
        <NInput v-model:value="form.tagsText" placeholder="用逗号分隔，如：交换机，端口拥塞，SOP" />
      </NFormItem>
      <NFormItem label="关联问题单">
        <NInput v-model:value="form.linkedProblemNo" placeholder="可选，如 PRB-20261219-001" />
      </NFormItem>
      <NFormItem label="正文" required>
        <NInput
          v-model:value="form.content"
          type="textarea"
          :rows="9"
          maxlength="2000"
          show-count
          placeholder="建议按【适用场景】【排查步骤】【处置措施】【预防建议】分段编写"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="submit">保存知识</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.form-row {
  display: flex;
  gap: 12px;
}
.form-col {
  flex: 1 1 0;
  min-width: 0;
}
</style>

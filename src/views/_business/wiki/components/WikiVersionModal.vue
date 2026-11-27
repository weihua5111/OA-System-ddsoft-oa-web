<script setup lang="ts">
/**
 * 文档版本历史弹窗。
 *
 * 20261127-chenweihua：版本列表只含元信息（后端不下发历史正文），
 * 回滚由服务端按 versionNo 取正文生成新版本——前端不传正文，避免把编辑期
 * 未保存的脏内容写进历史；回滚成功后父页面刷新详情。
 */
import { ref, watch } from 'vue';
import { NButton, NEmpty, NModal, NSpin, useDialog, useMessage } from 'naive-ui';
import { fetchRollbackWikiArticle, fetchWikiArticleVersions } from '@/service/api/wiki';
import type { WikiVersionVO } from '@/types/api/wiki';

interface Props {
  show: boolean;
  articleId: string;
  /** 作者或管理员才显示回滚按钮（后端仍会二次校验） */
  canRollback?: boolean;
}

const props = withDefaults(defineProps<Props>(), { canRollback: false });
const emit = defineEmits<{ 'update:show': [value: boolean]; rollbacked: [] }>();

const message = useMessage();
const dialog = useDialog();

const versions = ref<WikiVersionVO[]>([]);
const loading = ref(false);
const rolling = ref(false);

watch(
  () => props.show,
  async show => {
    if (!show || !props.articleId) return;
    loading.value = true;
    const { data, error } = await fetchWikiArticleVersions(props.articleId);
    loading.value = false;
    if (error) {
      message.error('版本列表加载失败');
      versions.value = [];
      return;
    }
    versions.value = data;
  }
);

function confirmRollback(versionNo: number) {
  dialog.warning({
    title: '回滚确认',
    content: `将以 v${versionNo} 的内容生成一个新版本，当前版本不会被删除。确定继续？`,
    positiveText: '回滚',
    negativeText: '取消',
    onPositiveClick: async () => {
      rolling.value = true;
      const { error } = await fetchRollbackWikiArticle(props.articleId, versionNo);
      rolling.value = false;
      if (error) {
        message.error('回滚失败');
        return;
      }
      message.success('已回滚');
      emit('rollbacked');
      emit('update:show', false);
    }
  });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="版本历史"
    style="width: 620px; max-width: 92vw"
    @update:show="emit('update:show', $event)"
  >
    <NSpin :show="loading">
      <NEmpty v-if="!versions.length" description="还没有版本记录（发布后才会生成快照）" style="padding: 30px 0" />
      <ul v-else class="wiki-version-list">
        <li v-for="item in versions" :key="item.versionNo" class="wiki-version-row">
          <div class="wiki-version-main">
            <div class="wiki-version-title">
              <strong>v{{ item.versionNo }}</strong>
              <span class="wiki-version-note">{{ item.changeNote || '编辑发布' }}</span>
              <span v-if="item.versionNo === versions[0]?.versionNo" class="wiki-version-badge">当前</span>
            </div>
            <div class="wiki-version-meta">
              <span>{{ item.editorName || '未知' }}</span>
              <span>{{ item.createTime }}</span>
              <span class="wiki-version-sub">{{ item.title }}</span>
            </div>
          </div>
          <NButton
            v-if="canRollback && item.versionNo !== versions[0]?.versionNo"
            size="tiny"
            secondary
            :disabled="rolling"
            @click="confirmRollback(item.versionNo)"
          >
            回滚
          </NButton>
        </li>
      </ul>
    </NSpin>
  </NModal>
</template>

<style scoped>
.wiki-version-list {
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: 60vh;
  overflow: auto;
}

.wiki-version-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 4px;
  border-bottom: 1px solid var(--line-color);
}

.wiki-version-row:last-child {
  border-bottom: none;
}

.wiki-version-main {
  flex: 1;
  min-width: 0;
}

.wiki-version-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--text-1);
}

.wiki-version-note {
  font-size: 12px;
  color: var(--text-2);
}

.wiki-version-badge {
  padding: 0 6px;
  border-radius: 4px;
  font-size: 11px;
  line-height: 18px;
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.09);
}

.wiki-version-meta {
  display: flex;
  gap: 12px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3);
}

.wiki-version-sub {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

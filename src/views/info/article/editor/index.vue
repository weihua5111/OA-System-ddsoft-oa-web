<script setup lang="ts">
/**
 * 信息平台 - 文章发布/编辑页
 * 路由：/info/article/editor（新增）、/info/article/editor/:id（编辑）
 * 功能：标题 + 栏目/分类联动 + 富文本正文 + 视频（在线地址/本地上传）+
 *       轮播/审核开关 + 可见范围白名单；有 id 走更新，无 id 走发布
 */
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NForm, NFormItem, NInput, NSelect, NInputNumber, NButton,
  NCheckbox, NRadioGroup, NRadio, NSpin, NUpload, NIcon, NAlert
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import Ckeditor from '@/components/Ckeditor.vue';
import { fetchInfoArticleDetail, saveInfoArticlePublish, saveInfoArticleUpdate } from '@/service/api/info/article';
import { fetchInfoColumnTree, fetchInfoClassOptions } from '@/service/api/info/column';
import { uploadFile } from '@/service/api/system/personal-setting';
import type { InfoColumn, InfoClass, InfoArticleSave } from '@/service/api/info/types';
import { resolveMediaUrl } from '@/utils/info';

defineOptions({ name: 'InfoArticleEditor' });

const route = useRoute();
const router = useRouter();
/** 编辑模式：路由带 :id 则为编辑，否则新增 */
const articleId = computed(() => (route.params.id as string) || '');
const isEdit = computed(() => !!articleId.value);

const loading = ref(false);
const submitting = ref(false);

/** 栏目 / 分类数据 */
const columnList = ref<InfoColumn[]>([]);
const classOptions = ref<InfoClass[]>([]);
const classList = ref<InfoClass[]>([]);

/** 表单数据 */
const form = ref<InfoArticleSave>({
  articleTitle: '',
  articleContent: '',
  columnId: '',
  classId: '',
  videoType: '',
  onlineVideo: '',
  videoUrl: '',
  bannerFlag: '0',
  needAudit: '1',
  showCompanyUser: '',
  showCompanyDept: '',
  showCompanyRole: ''
});

/** 可见范围模式：0=公开 1=白名单（与旧系统 showCompany* 配合） */
const visibleMode = ref('0');

/** 视频来源类型：''无 video=本地上传 url=在线地址 */
const videoType = ref('');

/** 当前栏目下可选分类 */
const currentClasses = computed(() =>
  form.value.columnId ? classList.value.filter(c => c.columnId === form.value.columnId) : classList.value
);

/** 本地上传的视频预览地址 */
const videoPreview = computed(() => resolveMediaUrl(form.value.videoUrl || ''));

/** 加载栏目与分类选项 */
async function loadOptions() {
  try {
    const [columns, classes] = await Promise.all([
      fetchInfoColumnTree(),
      fetchInfoClassOptions()
    ]);
    columnList.value = columns || [];
    classOptions.value = classes || [];
    // 分类选项中含 columnId，用于联动过滤
    classList.value = classes || [];
  } catch (error) {
    console.error('栏目/分类加载失败', error);
    window.$message.error('栏目/分类加载失败');
  }
}

/** 编辑模式：回填文章数据 */
async function loadArticle() {
  if (!isEdit.value) return;
  loading.value = true;
  try {
    const detail = await fetchInfoArticleDetail(articleId.value);
    form.value = {
      id: detail.id,
      articleTitle: detail.articleTitle || '',
      articleContent: detail.articleContent || '',
      columnId: detail.columnId,
      classId: detail.classId,
      videoType: detail.videoType,
      onlineVideo: detail.onlineVideo,
      videoUrl: detail.videoUrl,
      bannerFlag: detail.bannerFlag || '0',
      needAudit: detail.needAudit || '1',
      showCompanyUser: detail.showCompanyUser,
      showCompanyDept: detail.showCompanyDept,
      showCompanyRole: detail.showCompanyRole
    };
    videoType.value = detail.videoType || '';
    visibleMode.value = detail.showCompanyUser || detail.showCompanyDept || detail.showCompanyRole ? '1' : '0';
  } catch (error) {
    console.error('文章回填失败', error);
    window.$message.error('文章加载失败');
  } finally {
    loading.value = false;
  }
}

/** 本地上传视频，成功后回填 videoUrl */
async function handleVideoUpload({ file }: { file: UploadFileInfo }) {
  const rawFile = file.file as File;
  if (!rawFile) return;
  try {
    const uploaded = await uploadFile(rawFile, 'filemanager');
    const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    const href = fileInfo?.fileHref || '';
    if (href) {
      form.value.videoUrl = href;
      form.value.videoType = videoType.value || 'local';
      window.$message.success('视频上传成功');
    }
  } catch {
    window.$message.error('视频上传失败');
  }
}

/** 提交：新增走 publish，编辑走 update */
async function handleSubmit() {
  if (!form.value.articleTitle.trim()) {
    window.$message.warning('请输入文章标题');
    return;
  }
  if (!form.value.columnId) {
    window.$message.warning('请选择栏目');
    return;
  }
  if (!form.value.articleContent?.trim()) {
    window.$message.warning('请输入文章内容');
    return;
  }
  if (videoType.value && !form.value.onlineVideo && !form.value.videoUrl) {
    window.$message.warning('请填写在线视频地址或上传视频文件');
    return;
  }
  // 视频类型仅在启用视频时提交
  const payload: InfoArticleSave = {
    ...form.value,
    videoType: videoType.value || '',
    // 未选视频时清空视频相关字段
    onlineVideo: videoType.value === 'url' ? form.value.onlineVideo : '',
    videoUrl: videoType.value === 'local' ? form.value.videoUrl : ''
  };
  submitting.value = true;
  try {
    if (isEdit.value) {
      await saveInfoArticleUpdate(payload);
      window.$message.success('保存成功');
    } else {
      await saveInfoArticlePublish(payload);
      window.$message.success('发布成功');
    }
    router.push('/info/my');
  } catch (error) {
    console.error('提交失败', error);
    window.$message.error('提交失败');
  } finally {
    submitting.value = false;
  }
}

onMounted(async () => {
  await loadOptions();
  await loadArticle();
});
</script>

<template>
  <div class="editor-page">
    <n-spin :show="loading">
      <div class="editor-card">
        <div class="editor-title">{{ isEdit ? '编辑文章' : '发布文章' }}</div>
        <n-form label-placement="top" size="large">
          <n-form-item label="文章标题" required>
            <n-input
              v-model:value="form.articleTitle"
              placeholder="请输入文章标题"
              maxlength="200"
              show-count
            />
          </n-form-item>

          <n-form-item label="栏目/分类">
            <div class="column-row">
              <n-select
                v-model:value="form.columnId"
                placeholder="选择栏目"
                :options="columnList.map(c => ({ label: c.name, value: c.id }))"
                clearable
                style="width: 240px"
              />
              <n-select
                v-model:value="form.classId"
                placeholder="选择分类（可选）"
                :options="currentClasses.map(c => ({ label: c.name, value: c.id }))"
                clearable
                style="width: 240px"
              />
            </div>
          </n-form-item>

          <n-form-item label="正文内容" required>
            <Ckeditor v-model="form.articleContent" placeholder="请输入文章正文" />
          </n-form-item>

          <n-form-item label="视频">
            <n-radio-group v-model:value="videoType">
              <n-radio value="">无视频</n-radio>
              <n-radio value="url">在线视频地址</n-radio>
              <n-radio value="local">上传视频文件</n-radio>
            </n-radio-group>
          </n-form-item>

          <n-form-item v-if="videoType === 'url'" label="在线视频地址">
            <n-input v-model:value="form.onlineVideo" placeholder="https://..." />
          </n-form-item>

          <n-form-item v-if="videoType === 'local'" label="视频文件">
            <n-upload :show-file-list="false" accept="video/*" :custom-request="handleVideoUpload">
              <n-button>选择视频文件</n-button>
            </n-upload>
            <video v-if="videoPreview" :src="videoPreview" controls class="video-preview" />
          </n-form-item>

          <n-form-item label="展示设置">
            <n-checkbox v-model:checked="form.bannerFlag" :checked-value="'1'" :unchecked-value="'0'">
              首页轮播推荐
            </n-checkbox>
          </n-form-item>

          <n-form-item label="需要审核">
            <n-radio-group v-model:value="form.needAudit">
              <n-radio value="1">需要审核</n-radio>
              <n-radio value="0">免审核</n-radio>
            </n-radio-group>
          </n-form-item>

          <n-form-item label="可见范围">
            <n-radio-group v-model:value="visibleMode">
              <n-radio value="0">公开</n-radio>
              <n-radio value="1">仅白名单可见</n-radio>
            </n-radio-group>
            <template v-if="visibleMode === '1'">
              <div class="whitelist-row">
                <div class="whitelist-item">
                  <div class="whitelist-label">可见用户（逗号分隔）</div>
                  <n-input v-model:value="form.showCompanyUser" placeholder="用户ID，多个用英文逗号" />
                </div>
                <div class="whitelist-item">
                  <div class="whitelist-label">可见部门（逗号分隔）</div>
                  <n-input v-model:value="form.showCompanyDept" placeholder="部门ID，多个用英文逗号" />
                </div>
                <div class="whitelist-item">
                  <div class="whitelist-label">可见角色（逗号分隔）</div>
                  <n-input v-model:value="form.showCompanyRole" placeholder="角色KEY，多个用英文逗号" />
                </div>
              </div>
            </template>
            <n-alert v-else type="info" :show-icon="false" style="margin-top: 8px">
              公开文章所有登录用户可见
            </n-alert>
          </n-form-item>

          <div class="form-actions">
            <n-button @click="router.back()">取消</n-button>
            <n-button type="primary" :loading="submitting" @click="handleSubmit">
              {{ isEdit ? '保存修改' : '发布' }}
            </n-button>
          </div>
        </n-form>
      </div>
    </n-spin>
  </div>
</template>

<style scoped>
.editor-page {
  max-width: 960px;
  margin: 0 auto;
  padding: 24px 16px;
}

.editor-card {
  background: #fff;
  border-radius: 10px;
  padding: 24px 32px;
}

.editor-title {
  font-size: 20px;
  font-weight: 700;
  margin-bottom: 20px;
}

.column-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.video-preview {
  width: 100%;
  max-height: 300px;
  margin-top: 12px;
  border-radius: 8px;
  background: #000;
}

.whitelist-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 8px;
  width: 100%;
}

.whitelist-item {
  flex: 1;
  min-width: 220px;
}

.whitelist-label {
  font-size: 12px;
  color: #888;
  margin-bottom: 6px;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 8px;
}
</style>
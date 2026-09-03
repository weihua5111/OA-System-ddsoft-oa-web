<template>
  <div class="deploy-container">
    <!-- 步骤条 -->
    <n-card class="step-card" :bordered="false">
      <n-steps :current="currentStep" status="process">
        <n-step title="选择模板" description="选择应用模板" />
        <n-step title="配置参数" description="填写应用信息" />
        <n-step title="生成安装包" description="编译构建应用" />
        <n-step title="扫码安装" description="下载并安装" />
      </n-steps>
    </n-card>

    <!-- 步骤1：选择模板 -->
    <n-card v-show="currentStep === 0" class="step-content" :bordered="false">
      <template #header>
        <span class="section-title">选择应用模板</span>
      </template>
      <n-grid :cols="4" :x-gap="16" :y-gap="16">
        <n-gi v-for="tmpl in templates" :key="tmpl.id">
          <div
            :class="['template-card', { selected: selectedTmpl?.id === tmpl.id }]"
            @click="selectedTmpl = tmpl"
           role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <div class="tmpl-icon">
              <n-icon :size="40" :component="tmpl.icon" :color="tmpl.color" aria-hidden="true" />
            </div>
            <div class="tmpl-name">{{ tmpl.name }}</div>
            <div class="tmpl-desc">{{ tmpl.desc }}</div>
            <div class="tmpl-tags">
              <n-tag v-for="tag in tmpl.tags" :key="tag" size="tiny">{{ tag }}</n-tag>
            </div>
            <div v-if="selectedTmpl?.id === tmpl.id" class="tmpl-selected-badge">
              <n-icon :component="CheckmarkCircle" color="#667eea" :size="20" aria-hidden="true" />
            </div>
          </div>
        </n-gi>
      </n-grid>
      <div class="step-actions">
        <n-button type="primary" size="large" :disabled="!selectedTmpl" @click="currentStep = 1">
          下一步 <template #icon><n-icon :component="ArrowForward" aria-hidden="true" /></template>
        </n-button>
      </div>
    </n-card>

    <!-- 步骤2：配置参数 -->
    <n-card v-show="currentStep === 1" class="step-content" :bordered="false">
      <template #header>
        <span class="section-title">配置应用参数</span>
      </template>
      <n-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-placement="left"
        label-width="120"
        require-mark-placement="right-hanging"
      >
        <n-form-item label="应用名称" path="appName">
          <n-input v-model:value="formData.appName" placeholder="请输入应用名称" maxlength="30" show-count />
        </n-form-item>
        <n-form-item label="应用包名" path="packageName">
          <n-input v-model:value="formData.packageName" placeholder="如 com.company.app" />
        </n-form-item>
        <n-form-item label="版本号" path="version">
          <n-input v-model:value="formData.version" placeholder="如 1.0.0" style="width: 200px" />
        </n-form-item>
        <n-form-item label="启动图">
          <n-upload
            action="https://www.mocky.io/v2/5e7b6b9a3000000a4008e3d8"
            :max="1"
            @finish="handleLogoFinish"
          >
            <n-button>上传启动图</n-button>
          </n-upload>
          <img v-if="formData.logo" :src="formData.logo" class="logo-preview" alt="" />
        </n-form-item>
        <n-form-item label="应用描述">
          <n-input
            v-model:value="formData.description"
            type="textarea"
            placeholder="请输入应用描述"
            :rows="3"
            maxlength="200"
            show-count
          />
        </n-form-item>
      </n-form>
      <div class="step-actions">
        <n-button size="large" @click="currentStep = 0">上一步</n-button>
        <n-button type="primary" size="large" :loading="building" @click="handleBuild">
          开始构建 <template #icon><n-icon :component="Build" aria-hidden="true" /></template>
        </n-button>
      </div>
    </n-card>

    <!-- 步骤3：构建中 -->
    <n-card v-show="currentStep === 2" class="step-content" :bordered="false">
      <template #header>
        <span class="section-title">正在构建应用...</span>
      </template>
      <div class="build-status">
        <n-progress type="line" :percentage="buildProgress" indicator-placement="inside" :height="24" />
        <p class="build-log">{{ buildLog }}</p>
      </div>
    </n-card>

    <!-- 步骤4：下载安装 -->
    <n-card v-show="currentStep === 3" class="step-content" :bordered="false">
      <template #header>
        <span class="section-title">构建完成，扫码安装</span>
      </template>
      <div class="download-section">
        <n-grid :cols="2" :x-gap="24">
          <n-gi>
            <n-card class="qr-card" :bordered="false">
              <div class="qr-area">
                <n-qr-code
                  :value="qrUrl"
                  :size="200"
                  color="#667eea"
                  background-color="#fff"
                />
              </div>
              <p class="qr-tip">使用海合云 App 扫码安装</p>
            </n-card>
          </n-gi>
          <n-gi>
            <n-card class="download-links" :bordered="false">
              <template #header>直接下载</template>
              <n-space vertical>
                <n-button type="primary" size="large" @click="handleDownload('android')">
                  <template #icon><n-icon :component="LogoAndroid" aria-hidden="true" /></template>
                  下载 Android APK ({{ formData.appName || '应用' }})
                </n-button>
                <n-button type="info" size="large" disabled>
                  <template #icon><n-icon :component="LogoApple" aria-hidden="true" /></template>
                  iOS 即将支持
                </n-button>
              </n-space>
            </n-card>
          </n-gi>
        </n-grid>

        <!-- 部署历史 -->
        <n-card class="history-card" :bordered="false">
          <template #header>
            <span class="section-title">部署历史</span>
          </template>
          <n-table :bordered="false" :single-line="false">
            <thead>
              <tr>
                <th>版本</th>
                <th>包名</th>
                <th>构建时间</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="h in historyList" :key="h.id">
                <td>V{{ h.version }}</td>
                <td>{{ h.packageName }}</td>
                <td>{{ h.createTime }}</td>
                <td><n-tag :type="h.status === 'success' ? 'success' : 'warning'">{{ h.statusText }}</n-tag></td>
                <td>
                  <n-space>
                    <n-button text type="primary" size="small" @click="handleRedownload(h)">重新下载</n-button>
                    <n-button text type="error" size="small" @click="handleDelete(h)">删除</n-button>
                  </n-space>
                </td>
              </tr>
            </tbody>
          </n-table>
        </n-card>
      </div>
      <div class="step-actions">
        <n-button size="large" @click="currentStep = 0">重新部署</n-button>
        <n-button type="primary" size="large" @click="$router.push('/hhy/app')">返回应用市场</n-button>
      </div>
    </n-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import {
  NCard, NSteps, NStep, NGrid, NGi, NIcon, NTag, NButton,
  NInput, NForm, NFormItem, NUpload, NProgress, NQrCode,
  NTable, NSpace, NEmpty
} from 'naive-ui';
;
import { useMessage } from 'naive-ui';
import { fetchMobileDeployConfig } from '@/service/api/market';
import {
  AppsOutline,
  ColorPaletteOutline,
  DocumentsOutline,
  ExtensionPuzzleOutline,
  LogoAndroid,
  LogoApple
} from '@vicons/ionicons5';

const message = useMessage();
const currentStep = ref(0);
const selectedTmpl = ref<any>(null);
const building = ref(false);
const buildProgress = ref(0);
const buildLog = ref('准备开始构建...');

const templates = [
  { id: '1', name: '企业版', desc: '完整功能的企业级应用模板', color: '#667eea', icon: AppsOutline, tags: ['完整功能', '支持定制'] },
  { id: '2', name: '标准版', desc: '通用业务场景的标准模板', color: '#10b981', icon: ColorPaletteOutline, tags: ['标准功能', '快速上手'] },
  { id: '3', name: '轻量版', desc: '轻量级应用，适合简单场景', color: '#f59e0b', icon: DocumentsOutline, tags: ['轻量', '极速构建'] },
  { id: '4', name: '定制版', desc: '完全自定义，从零开始', color: '#ef4444', icon: ExtensionPuzzleOutline, tags: ['完全定制', '无限可能'] }
];

const formData = ref({
  appName: '',
  packageName: '',
  version: '1.0.0',
  logo: '',
  description: ''
});

const formRef = ref<any>(null);

const formRules = {
  appName: { required: true, message: '请输入应用名称', trigger: 'blur' },
  packageName: { required: true, message: '请输入应用包名', trigger: 'blur' },
  version: { required: true, message: '请输入版本号', trigger: 'blur' }
};

const qrUrl = computed(() =>
  `hhy://install?app=${encodeURIComponent(formData.value.appName)}&pkg=${encodeURIComponent(formData.value.packageName)}`
);

const historyList = ref([
  { id: '1', version: '1.0.0', packageName: 'com.example.app', createTime: '2026-04-02 10:30', status: 'success', statusText: '构建成功' },
  { id: '2', version: '0.9.0', packageName: 'com.example.app', createTime: '2026-04-01 15:20', status: 'success', statusText: '构建成功' }
]);

const handleLogoFinish = ({ file }: any) => {
  formData.value.logo = file.response?.url || 'https://picsum.photos/200/200?random=logo';
};

const handleBuild = async () => {
  building.value = true;
  currentStep.value = 2;
  buildLog.value = '正在初始化构建环境...';
  for (let i = 0; i <= 100; i += 10) {
    await new Promise(r => setTimeout(r, 300));
    buildProgress.value = i;
    buildLog.value = i < 30 ? '正在下载依赖包...' : i < 60 ? '正在编译源码...' : i < 90 ? '正在打包资源...' : '构建完成！';
  }
  buildLog.value = '✅ 构建成功！安装包已生成。';
  building.value = false;
  setTimeout(() => { currentStep.value = 3; }, 1000);
};

const handleDownload = (platform: string) => {
  message.success(`开始下载 ${platform === 'android' ? 'Android' : 'iOS'} 安装包`);
};

const handleRedownload = (item: any) => {
  message.info(`重新下载 V${item.version}`);
};

const handleDelete = (item: any) => {
  historyList.value = historyList.value.filter(h => h.id !== item.id);
  message.success('删除成功');
};
</script>

<style scoped>
.deploy-container {
  padding: 16px;
  max-width: 1200px;
  margin: 0 auto;
  min-height: calc(100vh - 120px);
}

.step-card {
  border-radius: 12px;
  margin-bottom: 16px;
}

.step-content {
  border-radius: 12px;
}

.section-title {
  font-weight: 600;
  font-size: 15px;
  color: #333;
}

.template-card {
  background: rgb(var(--container-bg-color));
  border: 2px solid #f0f0f0;
  border-radius: 12px;
  padding: 20px;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
  position: relative;
  text-align: center;
}

.template-card:hover {
  border-color: #667eea;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.15);
}

.template-card.selected {
  border-color: #667eea;
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.05), rgba(118, 75, 162, 0.05));
}

.tmpl-icon {
  margin-bottom: 12px;
}

.tmpl-name {
  font-weight: 600;
  font-size: 16px;
  color: #333;
  margin-bottom: 8px;
}

.tmpl-desc {
  font-size: 12px;
  color: #999;
  margin-bottom: 12px;
}

.tmpl-tags {
  display: flex;
  gap: 4px;
  justify-content: center;
  flex-wrap: wrap;
}

.tmpl-selected-badge {
  position: absolute;
  top: 8px;
  right: 8px;
}

.step-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

.logo-preview {
  width: 60px;
  height: 60px;
  border-radius: 8px;
  margin-left: 12px;
  object-fit: cover;
}

.build-status {
  text-align: center;
  padding: 40px 0;
}

.build-log {
  font-family: monospace;
  font-size: 13px;
  color: #666;
  margin-top: 20px;
  background: var(--surface-bg-color);
  padding: 12px;
  border-radius: 8px;
  text-align: left;
}

.download-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.qr-card {
  text-align: center;
  border-radius: 12px;
}

.qr-area {
  padding: 20px;
  display: flex;
  justify-content: center;
}

.qr-tip {
  font-size: 13px;
  color: #999;
  margin-top: 12px;
}

.download-links {
  border-radius: 12px;
}

.history-card {
  border-radius: 12px;
}
</style>

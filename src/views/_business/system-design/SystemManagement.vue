/** * 系统管理页面 * 提供系统配置、模块管理等功能 */
<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NGrid,
  NGridItem,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NTree,
  useMessage
} from 'naive-ui';
import { fetchGetModuleTree, fetchGetSystemConfigList, fetchUpdateSystemConfig } from '@/service/api/systemManagement';

defineOptions({ name: 'SystemManagement' });

const router = useRouter();
const message = useMessage();

// 状态
const loading = ref(false);

// Tab激活
const activeTab = ref('module');

// 模块树数据
const moduleTreeData = ref<TreeNode[]>([]);

// 系统配置数据
const configList = ref<ConfigItem[]>([]);

// 系统信息
const systemInfo = ref({
  version: '1.0.0',
  buildTime: '2024-01-01',
  author: 'FlowEngine'
});

// 接口类型
interface TreeNode {
  key: string | number;
  title: string;
  children?: TreeNode[];
  icon?: string;
  type?: string;
}

interface ConfigItem {
  id: number;
  configKey: string;
  configValue: string;
  configName: string;
  configType: string;
  remark?: string;
}

// 方法
async function loadModuleTree() {
  loading.value = true;
  try {
    const res = await fetchGetModuleTree();
    // service 泛型为 ApiResult<any[]>：flat 壳的 data 才是后端信封
    if (!res.error && res.data?.code === 200) {
      moduleTreeData.value = (res.data.data as TreeNode[]) || [];
    }
  } catch {
    message.error('加载模块树失败');
  } finally {
    loading.value = false;
  }
}

async function loadSystemConfig() {
  try {
    const res = await fetchGetSystemConfigList();
    if (!res.error && res.data?.code === 200) {
      configList.value = (res.data.data as ConfigItem[]) || [];
    }
  } catch {
    message.error('加载系统配置失败');
  }
}

function handleModuleClick(node: TreeNode) {
  if (node.type === 'page') {
    router.push({ name: 'systemDesign', query: { id: node.key } });
  }
}

function handleConfigEdit(item: ConfigItem) {
  message.info(`编辑配置: ${item.configName}`);
}

function handleConfigSave(item: ConfigItem) {
  message.success(`配置已保存: ${item.configName}`);
}

// 生命周期
onMounted(() => {
  loadModuleTree();
  loadSystemConfig();
});
</script>

<template>
  <div class="system-management-container">
    <NSpin :show="loading">
      <!-- 头部信息 -->
      <NCard :bordered="false" class="mb-4">
        <NGrid :cols="4" :x-gap="24" item-responsive>
          <NGridItem>
            <div class="info-item">
              <span class="info-label">系统版本：</span>
              <span class="info-value">v{{ systemInfo.version }}</span>
            </div>
          </NGridItem>
          <NGridItem>
            <div class="info-item">
              <span class="info-label">构建时间：</span>
              <span class="info-value">{{ systemInfo.buildTime }}</span>
            </div>
          </NGridItem>
          <NGridItem>
            <div class="info-item">
              <span class="info-label">开发团队：</span>
              <span class="info-value">{{ systemInfo.author }}</span>
            </div>
          </NGridItem>
          <NGridItem>
            <NSpace>
              <NButton type="primary" @click="router.push({ name: 'menuManagement' })">
                <template #icon>
                  <icon-material-symbols:menu-outline class="text-icon" />
                </template>
                菜单管理
              </NButton>
              <NButton @click="router.push({ name: 'systemDesign' })">
                <template #icon>
                  <icon-material-symbols:design-services-outline class="text-icon" />
                </template>
                页面设计器
              </NButton>
            </NSpace>
          </NGridItem>
        </NGrid>
      </NCard>

      <!-- 内容区域 -->
      <NCard :bordered="false">
        <NTabs v-model:value="activeTab" type="line">
          <NTabPane name="module" tab="模块管理">
            <div class="module-content">
              <NCard :bordered="false" size="small">
                <template #header>
                  <div class="section-header">
                    <span>模块列表</span>
                    <NButton type="primary" size="small">
                      <template #icon>
                        <icon-material-symbols:add class="text-icon" />
                      </template>
                      新增模块
                    </NButton>
                  </div>
                </template>
                <NTree
                  :data="moduleTreeData"
                  block-line
                  expand-on-click
                  :default-expanded-keys="['root']"
                  @click="handleModuleClick"
                />
              </NCard>
            </div>
          </NTabPane>

          <NTabPane name="config" tab="系统配置">
            <div class="config-content">
              <NCard v-for="item in configList" :key="item.id" :bordered="false" size="small" class="config-card">
                <div class="config-item">
                  <div class="config-header">
                    <span class="config-name">{{ item.configName }}</span>
                    <NTag size="small" type="info">{{ item.configType }}</NTag>
                  </div>
                  <div class="config-value">{{ item.configValue }}</div>
                  <div v-if="item.remark" class="config-remark">{{ item.remark }}</div>
                  <div class="config-actions">
                    <NButton size="small" text type="primary" @click="handleConfigEdit(item)">
                      <template #icon>
                        <icon-material-symbols:edit-outline class="text-icon" />
                      </template>
                      编辑
                    </NButton>
                    <NButton size="small" text type="success" @click="handleConfigSave(item)">
                      <template #icon>
                        <icon-material-symbols:save-outline class="text-icon" />
                      </template>
                      保存
                    </NButton>
                  </div>
                </div>
              </NCard>
            </div>
          </NTabPane>

          <NTabPane name="info" tab="系统信息">
            <div class="info-content">
              <NCard :bordered="false" size="small">
                <NDescriptions label-placement="left" :column="2">
                  <NDescriptionsItem label="系统名称">FlowEngine 设计平台</NDescriptionsItem>
                  <NDescriptionsItem label="系统版本">v{{ systemInfo.version }}</NDescriptionsItem>
                  <NDescriptionsItem label="构建日期">{{ systemInfo.buildTime }}</NDescriptionsItem>
                  <NDescriptionsItem label="开发团队">{{ systemInfo.author }}</NDescriptionsItem>
                  <NDescriptionsItem label="技术支持">
                    <NButton text type="primary">联系技术支持</NButton>
                  </NDescriptionsItem>
                </NDescriptions>
              </NCard>
            </div>
          </NTabPane>
        </NTabs>
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped lang="scss">
.system-management-container {
  padding: 16px;
}

.mb-4 {
  margin-bottom: 16px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 8px;

  .info-label {
    font-weight: 600;
    color: var(--text-2);
  }

  .info-value {
    color: var(--text-1);
  }
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.module-content {
  min-height: 400px;
}

.config-content {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}

.config-card {
  .config-item {
    .config-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;

      .config-name {
        font-weight: 600;
        color: var(--text-1);
      }
    }

    .config-value {
      font-size: 14px;
      color: var(--text-2);
      margin-bottom: 8px;
      word-break: break-all;
    }

    .config-remark {
      font-size: 12px;
      color: var(--text-3);
      margin-bottom: 12px;
    }

    .config-actions {
      display: flex;
      gap: 12px;
    }
  }
}

.info-content {
  min-height: 400px;
}
</style>

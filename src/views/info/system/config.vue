<!--
  信息系统配置页面
  功能：
  1. 配置【信息首页】/info/portal 显示哪些栏目（栏目+子栏目）
  2. 配置新建信息文章可选的栏目和子栏目
  数据源：app-classify 中【业务类型】为【信息】下的分类树
  配置存储：后台接口（/fe/info-c/system/config）
-->
<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { NButton, NCard, NCheckbox, NTag, useMessage } from 'naive-ui';
import { fetchGetAppClassifyList } from '@/service/api/app-classify';
import { fetchInfoSystemConfig, saveInfoSystemConfig } from '@/service/api/info/system';

interface ClassifyTreeNode {
  id: string | number;
  name: string;
  children?: ClassifyTreeNode[];
}

interface ConfigItem {
  columnId: string | number;
  columnName: string;
  subIds: (string | number)[];
}

const message = useMessage();

// 分类树数据
const classifyTree = ref<ClassifyTreeNode[]>([]);
const loading = ref(false);
const savingHome = ref(false);
const savingPublish = ref(false);

// 配置数据（两个区块）
const homeConfig = ref<ConfigItem[]>([]);
const publishConfig = ref<ConfigItem[]>([]);

/** 加载分类树 */
async function loadClassifyTree() {
  loading.value = true;
  try {
    const { data, error } = await fetchGetAppClassifyList({});
    if (error) {
      message.error('加载分类树失败');
      return;
    }
    const list = Array.isArray(data) ? data : data && data.list ? data.list : data.rows || [];
    console.log('分类列表原始数据：', list);
    // 先过滤出一级栏目（businessType 为 'info'）
    const rootList = (list as any[]).filter(
      (item: any) => item.businessType === 'info' || item.businessType === '信息'
    );
    // 获取所有一级栏目的 ID
    const rootIds = rootList.map((item: any) => String(item.id));
    // 把所有属于这些一级栏目的子栏目也包含进来（包括二级、三级等）
    const allList = (list as any[]).filter((item: any) => {
      // 是一级栏目本身
      if (rootIds.includes(String(item.id))) return true;
      // 是子栏目（通过 parentId 向上追溯到一级栏目）
      let parentId = item.parentId;
      while (parentId) {
        if (rootIds.includes(String(parentId))) return true;
        const parent = (list as any[]).find((p: any) => String(p.id) === String(parentId));
        parentId = parent?.parentId;
      }
      return false;
    });
    console.log('过滤后所有分类：', allList);
    // 转换成树结构（一级栏目 + 子栏目）
    const tree: ClassifyTreeNode[] = [];
    const map: Record<string, ClassifyTreeNode> = {};
    allList.forEach((item: any) => {
      map[String(item.id)] = { id: item.id, name: item.name || item.classifyName, children: [] };
    });
    allList.forEach((item: any) => {
      const node = map[String(item.id)];
      if (item.parentId && map[String(item.parentId)]) {
        map[String(item.parentId)].children!.push(node);
      } else {
        tree.push(node);
      }
    });
    classifyTree.value = tree;
  } catch (e) {
    message.error('加载分类树失败');
  } finally {
    loading.value = false;
  }
}

/** 加载配置（从后台读取） */
async function loadConfig() {
  try {
    const res = await fetchInfoSystemConfig();
    const data = (res as any)?.data ?? {};
    if (data.home_config) {
      homeConfig.value = JSON.parse(data.home_config);
    }
    if (data.publish_config) {
      publishConfig.value = JSON.parse(data.publish_config);
    }
  } catch (e) {
    console.error('加载配置失败', e);
  }
}

/** 保存配置（保存到后台） */
async function saveConfig(type: 'home' | 'publish') {
  const config = type === 'home' ? homeConfig.value : publishConfig.value;
  const key = type === 'home' ? 'home_config' : 'publish_config';
  const remark = type === 'home' ? '信息首页栏目配置' : '新建文章栏目配置';
  const savingRef = type === 'home' ? savingHome : savingPublish;
  savingRef.value = true;
  try {
    await saveInfoSystemConfig(key, JSON.stringify(config), remark);
    message.success(type === 'home' ? '首页配置已保存' : '发布配置已保存');
  } catch (e) {
    message.error('保存失败');
  } finally {
    savingRef.value = false;
  }
}

/** 切换栏目选中状态 */
function toggleColumn(type: 'home' | 'publish', columnId: string | number, columnName: string) {
  const config = type === 'home' ? homeConfig.value : publishConfig.value;
  const index = config.findIndex(item => item.columnId === columnId);
  if (index >= 0) {
    config.splice(index, 1);
  } else {
    config.push({ columnId, columnName, subIds: [] });
  }
}

/** 切换子栏目选中状态 */
function toggleSubColumn(type: 'home' | 'publish', columnId: string | number, subId: string | number) {
  const config = type === 'home' ? homeConfig.value : publishConfig.value;
  const item = config.find(c => c.columnId === columnId);
  if (!item) return;
  const idx = item.subIds.indexOf(subId);
  if (idx >= 0) {
    item.subIds.splice(idx, 1);
  } else {
    item.subIds.push(subId);
  }
}

/** 判断栏目是否选中 */
function isColumnSelected(type: 'home' | 'publish', columnId: string | number) {
  const config = type === 'home' ? homeConfig.value : publishConfig.value;
  return config.some(item => item.columnId === columnId);
}

/** 判断子栏目是否选中 */
function isSubColumnSelected(type: 'home' | 'publish', columnId: string | number, subId: string | number) {
  const config = type === 'home' ? homeConfig.value : publishConfig.value;
  const item = config.find(c => c.columnId === columnId);
  return item?.subIds.includes(subId) ?? false;
}

onMounted(() => {
  loadClassifyTree();
  loadConfig();
});
</script>

<template>
  <div class="info-config" style="padding: 20px; max-width: 1200px; margin: 0 auto; min-height: 100%">
    <!-- 页面标题 -->
    <div style="margin-bottom: 20px">
      <h2 style="margin: 0 0 8px 0; font-size: 20px">信息系统配置</h2>
      <p style="margin: 0; color: #666; font-size: 14px">配置信息首页显示的栏目和新建文章可选的栏目</p>
    </div>

    <!-- 区块1：配置首页显示的栏目 -->
    <NCard title="信息首页栏目配置" style="margin-bottom: 20px" size="small">
      <template #header-extra>
        <NButton type="primary" size="small" :loading="savingHome" @click="saveConfig('home')">保存配置</NButton>
      </template>

      <div v-if="classifyTree.length === 0 && !loading" style="color: #999; text-align: center; padding: 40px">
        暂无分类数据（请先在【应用分类】中添加业务类型为【信息】的分类）
      </div>

      <div
        v-for="column in classifyTree"
        :key="column.id"
        style="margin-bottom: 12px; padding: 12px; border: 1px solid #e8e8e8; border-radius: 6px"
      >
        <!-- 栏目行 -->
        <div style="display: flex; align-items: center; margin-bottom: 8px">
          <NCheckbox
            :checked="isColumnSelected('home', column.id)"
            @update:checked="toggleColumn('home', column.id, column.name)"
          >
            <span style="font-weight: 600">{{ column.name }}</span>
          </NCheckbox>
        </div>

        <!-- 子栏目行（递归显示所有级别） -->
        <div v-if="isColumnSelected('home', column.id)" style="padding-left: 32px">
          <template v-for="sub in column.children ?? []" :key="sub.id">
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px">
              <NTag
                :type="isSubColumnSelected('home', column.id, sub.id) ? 'primary' : 'default'"
                checkable
                :checked="isSubColumnSelected('home', column.id, sub.id)"
                style="cursor: pointer"
                @update:checked="toggleSubColumn('home', column.id, sub.id)"
              >
                {{ sub.name }}
              </NTag>
            </div>
            <!-- 三级子栏目 -->
            <div v-if="sub.children && sub.children.length > 0" style="padding-left: 32px; margin-bottom: 6px">
              <NTag
                v-for="sub2 in sub.children"
                :key="sub2.id"
                :type="isSubColumnSelected('home', column.id, sub2.id) ? 'primary' : 'default'"
                checkable
                :checked="isSubColumnSelected('home', column.id, sub2.id)"
                style="cursor: pointer; margin-right: 8px"
                @update:checked="toggleSubColumn('home', column.id, sub2.id)"
              >
                {{ sub2.name }}
              </NTag>
            </div>
          </template>
          <span v-if="!column.children || column.children.length === 0" style="color: #999; font-size: 12px">
            （无子栏目）
          </span>
        </div>
      </div>
    </NCard>

    <!-- 区块2：配置新建文章可选的栏目 -->
    <NCard title="新建文章栏目配置" size="small">
      <template #header-extra>
        <NButton type="primary" size="small" :loading="savingPublish" @click="saveConfig('publish')">保存配置</NButton>
      </template>

      <div v-if="classifyTree.length === 0 && !loading" style="color: #999; text-align: center; padding: 40px">
        暂无分类数据
      </div>

      <div
        v-for="column in classifyTree"
        :key="column.id"
        style="margin-bottom: 12px; padding: 12px; border: 1px solid #e8e8e8; border-radius: 6px"
      >
        <!-- 栏目行 -->
        <div style="display: flex; align-items: center; margin-bottom: 8px">
          <NCheckbox
            :checked="isColumnSelected('publish', column.id)"
            @update:checked="toggleColumn('publish', column.id, column.name)"
          >
            <span style="font-weight: 600">{{ column.name }}</span>
          </NCheckbox>
        </div>

        <!-- 子栏目行（递归显示所有级别） -->
        <div v-if="isColumnSelected('publish', column.id)" style="padding-left: 32px">
          <template v-for="sub in column.children ?? []" :key="sub.id">
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px">
              <NTag
                :type="isSubColumnSelected('publish', column.id, sub.id) ? 'primary' : 'default'"
                checkable
                :checked="isSubColumnSelected('publish', column.id, sub.id)"
                style="cursor: pointer"
                @update:checked="toggleSubColumn('publish', column.id, sub.id)"
              >
                {{ sub.name }}
              </NTag>
            </div>
            <!-- 三级子栏目 -->
            <div v-if="sub.children && sub.children.length > 0" style="padding-left: 32px; margin-bottom: 6px">
              <NTag
                v-for="sub2 in sub.children"
                :key="sub2.id"
                :type="isSubColumnSelected('publish', column.id, sub2.id) ? 'primary' : 'default'"
                checkable
                :checked="isSubColumnSelected('publish', column.id, sub2.id)"
                style="cursor: pointer; margin-right: 8px"
                @update:checked="toggleSubColumn('publish', column.id, sub2.id)"
              >
                {{ sub2.name }}
              </NTag>
            </div>
          </template>
          <span v-if="!column.children || column.children.length === 0" style="color: #999; font-size: 12px">
            （无子栏目）
          </span>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.info-config {
  background: #fff;
  min-height: 100%;
}
</style>

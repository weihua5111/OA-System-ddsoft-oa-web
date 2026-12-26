<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { NAlert, NButton, NCheckbox, NInput, NSelect, NSpin, NTooltip, NUpload } from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';
import {
  fetchDeleteAppIcon,
  fetchFindAppIcon,
  fetchSaveAppIcon,
  resolveAppIconUrl,
  uploadTabBarIcon
} from '@/service/api/appfa-compat';
import type { AppIconItem } from '@/service/api/appfa-compat';

// 【对齐 trunk Uniapp.vue：TabBar 设置页（app-fa 项目底部导航），Vue2+a-* → Vue3+n-*，
//  数据口径不变：configuration_info_appicon 表 / FaResult {code:'0'} / isCheck 'true'/'false' 字符串】

defineOptions({ name: 'TabBarSetting' });

interface TabBarItem extends AppIconItem {
  isCheck: boolean;
  iconPreview?: string | null;
  selectIconPreview?: string | null;
}

const loading = ref(false);
const submitLoading = ref(false);

// 【对齐 trunk data.list：默认 5 个标签（数据库无数据时用这套）】
const list = ref<TabBarItem[]>([
  {
    name: '首页',
    title: '',
    url: 'pages/index/index',
    type: 'router',
    isCheck: true,
    icon: 'home.png',
    selectIcon: 'home-active.png'
  },
  {
    name: '联系',
    title: '',
    url: 'pages/contact/contact',
    type: 'router',
    isCheck: true,
    icon: 'contact.png',
    selectIcon: 'contact-active.png'
  },
  {
    name: '办事',
    title: '',
    url: 'pages/create/create',
    type: 'router',
    isCheck: true,
    icon: 'create.png',
    selectIcon: 'create-active.png'
  },
  {
    name: '服务',
    title: '',
    url: 'pages/service/service',
    type: 'router',
    isCheck: true,
    icon: 'service.png',
    selectIcon: 'service-active.png'
  },
  {
    name: '我的',
    title: '',
    url: 'pages/mine/mine',
    type: 'router',
    isCheck: true,
    icon: 'mine.png',
    selectIcon: 'mine-active.png'
  }
]);

// 【对齐 trunk typeOptions】
const typeOptions = [
  { label: '路由', value: 'router' },
  { label: '外部链接', value: 'url' }
];

// 【对齐 trunk init()：读后端配置，isCheck 字符串转布尔；仅带路径的（上传过的）建预览，
//  默认纯文件名（home.png）不建预览避免破图】
async function init() {
  loading.value = true;
  try {
    const rows = await fetchFindAppIcon();
    if (rows.length > 0) {
      list.value = rows.map((item: any) => {
        const mapped: TabBarItem = {
          ...item,
          isCheck: item.isCheck === 'true' || item.isCheck === true
        };
        if (mapped.icon && mapped.icon.includes('/')) {
          mapped.iconPreview = resolveAppIconUrl(mapped.icon);
        }
        if (mapped.selectIcon && mapped.selectIcon.includes('/')) {
          mapped.selectIconPreview = resolveAppIconUrl(mapped.selectIcon);
        }
        return mapped;
      });
    }
  } catch (error: any) {
    console.error('[TabBarSetting] 加载失败:', error);
    window.$message?.error(error?.message || '加载TabBar配置失败');
  } finally {
    loading.value = false;
  }
}

// 【对齐 trunk onAdd(i)：i=-1 追加尾部，否则插入 i 之后】
function onAdd(i: number) {
  const newItem: TabBarItem = {
    name: '',
    title: '',
    url: '',
    type: 'router',
    isCheck: true,
    icon: '',
    selectIcon: ''
  };
  if (i === -1) {
    list.value.push(newItem);
  } else {
    list.value.splice(i + 1, 0, newItem);
  }
}

// 【对齐 trunk onDel(i, id)：已落库行走后端删除+提示，新行直接移除】
async function onDel(i: number, id?: string) {
  if (id) {
    try {
      await fetchDeleteAppIcon(id);
      window.$message?.success('删除成功');
      list.value.splice(i, 1);
    } catch (error: any) {
      window.$message?.error(error?.message || '删除失败');
    }
  } else {
    list.value.splice(i, 1);
  }
}

// 【对齐 trunk onSubmit()：必填校验 name/url → isCheck 转回字符串 → 保存成功后 init 重载】
async function onSubmit() {
  for (const item of list.value) {
    if (!item.name || !item.url) {
      window.$message?.error('请填写完整的标签名和URL');
      return;
    }
  }
  submitLoading.value = true;
  try {
    const data = list.value.map(item => ({ ...item, isCheck: String(item.isCheck) })) as any[];
    await fetchSaveAppIcon(data);
    window.$message?.success('保存成功');
    await init();
  } catch (error: any) {
    window.$message?.error(error?.message || '保存失败');
  } finally {
    submitLoading.value = false;
  }
}

// 【对齐 trunk beforeUploadIcon：类型 PNG/JPG/SVG + 2MB 限制 → 上传 → 回填相对路径 + 预览；
//  走旧 FileUploadServer 口径（direName=tabbar，userfiles 存储）】
async function handleIconUpload(options: UploadCustomRequestOptions, index: number, field: 'icon' | 'selectIcon') {
  const file = options.file.file as File | undefined;
  if (!file) {
    options.onError();
    return;
  }
  const isImage = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml'].includes(file.type);
  if (!isImage) {
    window.$message?.error('只能上传 PNG、JPG 或 SVG 格式的图片！');
    options.onError();
    return;
  }
  if (file.size / 1024 / 1024 >= 2) {
    window.$message?.error('图片大小不能超过 2MB！');
    options.onError();
    return;
  }
  window.$message?.info('正在上传图标...');
  try {
    const { url } = await uploadTabBarIcon(file);
    list.value[index][field] = url;
    list.value[index][`${field}Preview` as 'iconPreview' | 'selectIconPreview'] = resolveAppIconUrl(url);
    window.$message?.success('图标上传成功！');
    options.onFinish();
  } catch (error: any) {
    window.$message?.error(error?.message || '上传失败，请重试');
    options.onError();
  }
}

// 模板内联带参数类型标注的箭头函数在当前 vue-tsc/Volar 版本会使 v-for 别名作用域推导异常
// （TS2304 item/index），抽成脚本工厂；运行时闭包行为与原内联箭头一致
function makeIconUploadRequest(index: number, field: 'icon' | 'selectIcon') {
  return (opt: UploadCustomRequestOptions) => handleIconUpload(opt, index, field);
}

// 注意：模板表达式字符串中出现 "https://" 的 "//" 会触发当前 Volar/vue-tsc 虚拟代码生成缺陷，
// 导致 v-for 别名作用域被误判为 TS2304；文案判断与含 "//" 的字符串统一放在脚本中
function getUrlPlaceholder(type: string) {
  return type === 'router' ? '路由（如：pages/index/index）' : 'URL（如：https://xxx.com）';
}

onMounted(() => {
  init();
});
</script>

<template>
  <NSpin :show="loading">
    <div class="tab-bar-setting">
      <p class="page-title">
        <NTooltip placement="bottom">
          <template #trigger>
            <span class="help-icon">?</span>
          </template>
          <span>配置移动端底部导航栏，可动态添加/删除标签</span>
        </NTooltip>
        <!-- 标题文案含 trunk 原样"- 已更新"后缀（trunk Uniapp.vue L11），1:1 保留 -->
        <b>TabBar设置（app-fa项目）- 已更新</b>
      </p>

      <div class="items-wrap">
        <!-- 所有标签（统一管理），对齐 trunk 行内排布 -->
        <div v-for="(item, index) in list" :key="index" class="tab-row">
          <NCheckbox v-model:checked="item.isCheck" />
          <NInput v-model:value="item.name" placeholder="TabBar名称" clearable style="width: 100px" />
          <NInput v-model:value="item.title" placeholder="网页标题（选填）" clearable style="width: 120px" />
          <NSelect v-model:value="item.type" placeholder="类型" :options="typeOptions" style="width: 100px" />
          <NInput
            v-model:value="item.url"
            :placeholder="getUrlPlaceholder(item.type)"
            clearable
            style="width: 240px"
          />
          <div class="icon-cell">
            <NUpload
              :show-file-list="false"
              accept=".png,.jpg,.jpeg,.svg"
              :custom-request="makeIconUploadRequest(index, 'icon')"
            >
              <NButton size="small" title="上传图标（PNG/SVG）">
                <template #icon>
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="14" height="14">
                    <path
                      fill="currentColor"
                      d="M80 656h64V256.8a128 128 0 0 1 128-128h528a128 128 0 0 1 128 128V656h64a40 40 0 0 1 40 40v104a40 40 0 0 1-40 40H464v-64h368V704H96v32h368v64H80a40 40 0 0 1-40-40V696a40 40 0 0 1 40-40zm752-88V256.8a64 64 0 0 0-64-64H272a64 64 0 0 0-64 64V568h624zM384 368a96 96 0 1 1 0 192 96 96 0 0 1 0-192z"
                    />
                  </svg>
                </template>
              </NButton>
            </NUpload>
            <NTooltip placement="bottom">
              <template #trigger>
                <span class="mini-help">?</span>
              </template>
              <span>对应 app-fa项目 "/static/tabbar" 目录下的图片</span>
            </NTooltip>
            <span>图标：</span>
            <NInput v-model:value="item.icon" placeholder="图标文件名" style="width: 120px" />
            <img
              v-if="item.iconPreview"
              :src="item.iconPreview"
              alt="图标预览"
              class="icon-preview"
              @error="item.iconPreview = null"
            />
          </div>
          <div class="icon-cell">
            <NUpload
              :show-file-list="false"
              accept=".png,.jpg,.jpeg,.svg"
              :custom-request="makeIconUploadRequest(index, 'selectIcon')"
            >
              <NButton size="small" title="上传选中图标（PNG/SVG）">
                <template #icon>
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="14" height="14">
                    <path
                      fill="currentColor"
                      d="M80 656h64V256.8a128 128 0 0 1 128-128h528a128 128 0 0 1 128 128V656h64a40 40 0 0 1 40 40v104a40 40 0 0 1-40 40H464v-64h368V704H96v32h368v64H80a40 40 0 0 1-40-40V696a40 40 0 0 1 40-40zm752-88V256.8a64 64 0 0 0-64-64H272a64 64 0 0 0-64 64V568h624zM384 368a96 96 0 1 1 0 192 96 96 0 0 1 0-192z"
                    />
                  </svg>
                </template>
              </NButton>
            </NUpload>
            <span>选中图标：</span>
            <NInput v-model:value="item.selectIcon" placeholder="选中图标文件名" style="width: 120px" />
            <img
              v-if="item.selectIconPreview"
              :src="item.selectIconPreview"
              alt="选中图标预览"
              class="icon-preview"
              @error="item.selectIconPreview = null"
            />
          </div>
          <div class="op-cell">
            <NButton type="primary" size="small" @click="onAdd(index)">添加</NButton>
            <NButton type="error" size="small" @click="onDel(index, item.id)">删除</NButton>
          </div>
        </div>

        <!-- 添加第一个标签的按钮 -->
        <div v-if="list.length === 0" class="add-first">
          <NButton dashed @click="onAdd(-1)">添加标签</NButton>
        </div>

        <div class="save-row">
          <NButton type="primary" :loading="submitLoading" @click="onSubmit">保存</NButton>
        </div>

        <div class="notice">
          <NAlert type="info" title="配置说明">
            <div class="notice-line">1. 标签配置：可添加任意数量的标签，勾选表示启用</div>
            <div class="notice-line">2. TabBar名称：显示在底部导航栏的名字（如：首页、联系）</div>
            <div class="notice-line">3. 网页标题：外部链接在顶部显示的标题（选填，不填则使用TabBar名称）</div>
            <div class="notice-line">4. 类型选择：路由=应用内页面跳转，外部链接=打开外部网页</div>
            <div class="notice-line">5. URL格式：</div>
            <div class="notice-line indent">- 路由格式：pages/index/index（不带斜杠开头）</div>
            <div class="notice-line indent">- 外部链接：https://xxx.com</div>
            <div class="notice-line">6. 图标文件：点击上传按钮上传PNG或SVG格式图标</div>
            <div class="notice-line">7. 建议图标尺寸：22px * 22px</div>
            <div class="notice-line">8. 常用路由参考：</div>
            <div class="notice-line indent">- 首页：pages/index/index</div>
            <div class="notice-line indent">- 联系：pages/contact/contact</div>
            <div class="notice-line indent">- 办事：pages/create/create</div>
            <div class="notice-line indent">- 服务：pages/service/service</div>
            <div class="notice-line indent">- 我的：pages/mine/mine</div>
          </NAlert>
        </div>
      </div>
    </div>
  </NSpin>
</template>

<style scoped lang="scss">
.tab-bar-setting {
  padding: 8px 4px;
}

.page-title {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 10px;
  margin-bottom: 1.5em;
  font-size: 18px;
  border-left: 4px solid #2a82e4;

  .help-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #e6a23c;
    color: #fff;
    font-size: 13px;
    font-weight: 600;
    cursor: help;
    margin-right: 4px;
  }
}

.items-wrap {
  margin-left: 10px;
}

.tab-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 15px;
}

.icon-cell {
  display: flex;
  align-items: center;
  gap: 8px;

  .mini-help {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #e6a23c;
    color: #fff;
    font-size: 10px;
    cursor: help;
  }
}

.icon-preview {
  width: 24px;
  height: 24px;
  object-fit: contain;
  border: 1px solid var(--line-color);
  border-radius: 2px;
  padding: 2px;
}

.op-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.add-first {
  margin-bottom: 15px;
}

.save-row {
  padding-top: 28px;
}

.notice {
  margin-top: 20px;

  .notice-line {
    line-height: 1.7;
  }

  .indent {
    padding-left: 1em;
  }
}
</style>

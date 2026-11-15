<script setup lang="ts">
/**
 * 外部免登录分享访问页
 *
 * 20261111-chenweihua：闭环「外部分享」这条链路：
 *   文件列表 → 分享 → 选「外部用户」→ 确认分享 → 弹出免登录链接
 *   → 外部用户在新标签**未登录**打开 → （有提取密码则先输密码）
 *   → 看到分享根节点 → 逐级展开分享范围内的目录 → 按 btnDown 决定能否下载。
 *
 * 访问口径（改任何一条都会让链接变成 404 / 被踢回登录页）：
 *   1) 路由：router/routes/builtin.ts 的 FILEMANAGER_SHARE_ANON_ROUTE，
 *      path `/filemanager/share/:shareCode`，component `layout.blank$view.filemanager_share_anon`
 *      —— 必须是 builtin 常量路由（未登录时动态路由还没注册，命中不了 auth 路由），
 *      必须 layout.blank（外部页不该带系统侧边栏/顶栏/页签）；
 *      view key 在 store/modules/route/extended-views.ts 登记，不登记整条路由会被静默丢弃。
 *   2) 守卫：router/guard/route.ts 的 isPublicFreeAccessPath 按这一条 path 前缀免登录放行。
 *   3) 后端：FeFileManagerController 的 /share/anon/{info,children,download} 逐方法 @SaIgnore，
 *      准入全在服务层 FeFileAuthShareService#checkAnonShare
 *      （分享码有效 + share_type='2' + 已过生效时间 + 提取密码）。
 *
 * 权限口径（前端只负责显示，不作为安全边界）：
 *   - 下载按钮只在 info.btnDown === '1' 时出现；服务端 download 会再校验一次，
 *     手工拼 URL 也一样拿不到 403 之外的东西。
 *   - 编辑权限（btnEdit）在这一版落地页**不生效**：匿名页只做「看列表 + 按权限下载」，
 *     不提供上传/改名/删除，所以这里只在说明里显示有没有开放。
 *   - 接口不返回 fileHref / filePath，前端拿不到也不需要拿到服务端物理路径。
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NAlert, NButton, NCard, NEmpty, NInput, NSpin, NTable, useMessage } from 'naive-ui';
import { anonShareChildren, anonShareDownloadBlob, anonShareInfo } from '@/service/api/filemanager';
import type { AnonShareFile, AnonShareInfo } from '@/types/api/filemanager';

defineOptions({ name: 'FileManagerShareAnon' });

const route = useRoute();
const message = useMessage();

/** 链接里的分享码：/filemanager/share/{shareCode} */
const shareCode = computed(() => String(route.params.shareCode ?? '').trim());

/** 提取密码（只在内存里，随请求带上，不写进 URL，避免落进浏览器历史与代理日志） */
const password = ref('');

const loading = ref(false);
/** 整页不可用的原因（链接缺码 / 分享不存在 / 已过期 / 非外部分享），非空即只渲染提示 */
const pageError = ref('');
/** 密码校验失败的提示（保留输入框，允许重试） */
const passwordError = ref('');
/** null = 还没通过口令校验，需要显示密码框 */
const info = ref<AnonShareInfo | null>(null);

/**
 * 当前目录的层级栈：空数组表示分享根节点（根列表来自 info.files，不需要额外请求）。
 * 每一层记住 { id, name, items }，返回上一级时直接复用已有数据，不再打一次接口。
 */
interface Crumb {
  id: number | string;
  name: string;
  items: AnonShareFile[];
}
const crumbs = ref<Crumb[]>([]);

const currentItems = computed<AnonShareFile[]>(() => {
  if (crumbs.value.length === 0) return info.value?.files ?? [];
  return crumbs.value[crumbs.value.length - 1].items;
});

/** 分享者是否开放下载：'1' 才显示下载按钮 */
const canDownload = computed(() => info.value?.btnDown === '1');

/** 目录判定：后端 file_type 用 dir / folder 两种写法，历史数据都出现过 */
function isFolder(row: AnonShareFile) {
  return row.fileType === 'dir' || row.fileType === 'folder';
}

/** 空目录不给出「打开」入口，省一次注定为空的请求 */
function canEnter(row: AnonShareFile) {
  return isFolder(row) && Number(row.fileNum ?? 0) > 0;
}

function formatSize(row: AnonShareFile) {
  if (isFolder(row)) return '-';
  const size = Number(row.fileSize ?? 0);
  if (!size) return '-';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(2)} MB`;
  return `${(size / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function formatTime(value?: string | null) {
  if (!value) return '-';
  return value.replace('T', ' ').slice(0, 16);
}

/**
 * 拉取首屏（或输入密码后的第二次拉取）。
 * 后端把「需要密码」设计成正常返回 needPassword=true，而不是报错，
 * 所以这里只有 error 分支才是真失败（链接无效 / 过期 / 密码错）。
 */
async function loadInfo(pwd?: string) {
  if (!shareCode.value) {
    pageError.value = '链接不完整：缺少分享码';
    return;
  }
  loading.value = true;
  try {
    const { data, error } = await anonShareInfo(shareCode.value, pwd);
    if (error) {
      // 已经输过密码 ⇒ 归到密码框下方，输入框保留可重试；否则整页提示链接无效
      if (pwd) passwordError.value = error.message || '提取密码错误';
      else pageError.value = error.message || '分享链接不存在或已过期';
      return;
    }
    if (!data || data.needPassword) {
      passwordError.value = '';
      info.value = null;
      return;
    }
    info.value = data;
    crumbs.value = [];
  } finally {
    loading.value = false;
  }
}

async function handleSubmitPassword() {
  if (!password.value.trim()) {
    passwordError.value = '请输入提取密码';
    return;
  }
  await loadInfo(password.value.trim());
}

/** 进入下一级目录：数据落进 crumbs 栈，返回上一级直接 pop，不需要重新请求 */
async function enterFolder(row: AnonShareFile) {
  if (!canEnter(row)) return;
  loading.value = true;
  try {
    const { data, error } = await anonShareChildren(shareCode.value, row.id, password.value.trim() || undefined);
    if (error) {
      message.error(error.message || '打开目录失败');
      return;
    }
    crumbs.value.push({ id: row.id, name: row.fileName || '', items: data ?? [] });
  } finally {
    loading.value = false;
  }
}

function backTo(index: number) {
  // index 为 -1 表示回到分享根节点；栈按层级裁剪，根列表本来就在 info.files 里
  crumbs.value = index < 0 ? [] : crumbs.value.slice(0, index + 1);
}

const downloadingId = ref<number | string | null>(null);

async function handleDownload(row: AnonShareFile) {
  if (!canDownload.value || downloadingId.value) return;
  downloadingId.value = row.id;
  try {
    const { data, error } = await anonShareDownloadBlob(shareCode.value, row.id, password.value.trim() || undefined);
    if (error || !data) {
      message.error(error?.message || '下载失败');
      return;
    }
    const url = URL.createObjectURL(data);
    const a = document.createElement('a');
    a.href = url;
    a.download = row.fileName || 'download';
    document.body.appendChild(a);
    a.click();
    a.remove();
    // 立刻 revoke 会让部分浏览器取消下载，延后一拍再释放
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } finally {
    downloadingId.value = null;
  }
}

onMounted(() => loadInfo());
</script>

<template>
  <div class="share-anon-page">
    <NCard class="share-anon-card" :bordered="false">
      <NSpin :show="loading">
        <!-- 链接本身不可用：缺码 / 分享不存在 / 已过期 / 不是外部分享 -->
        <NAlert v-if="pageError" type="warning" title="无法访问">{{ pageError }}</NAlert>

        <!-- 设了提取密码且还没通过校验 -->
        <div v-else-if="!info" class="password-box">
          <div class="password-title">该分享需要提取密码</div>
          <NInput
            v-model:value="password"
            type="password"
            show-password-on="click"
            placeholder="请输入提取密码"
            maxlength="32"
            @keyup.enter="handleSubmitPassword"
          />
          <NAlert v-if="passwordError" type="error" class="password-error">{{ passwordError }}</NAlert>
          <NButton block type="primary" :loading="loading" @click="handleSubmitPassword">提取文件</NButton>
        </div>

        <!-- 文件列表 -->
        <template v-else>
          <div class="share-head">
            <div class="share-title">共享文件</div>
            <div class="share-tip">
              <span v-if="info.expireTime">有效期至 {{ formatTime(info.expireTime) }}</span>
              <span v-else>长期有效</span>
              <span class="tip-sep">·</span>
              <span>{{ canDownload ? '允许下载' : '仅可查看，未开放下载' }}</span>
            </div>
          </div>

          <!-- 面包屑：首项「分享根目录」常驻，其余按层级栈展开 -->
          <div class="crumbs">
            <span class="crumb" :class="{ active: crumbs.length === 0 }" @click="backTo(-1)">全部</span>
            <template v-for="(c, i) in crumbs" :key="c.id">
              <span class="crumb-sep">/</span>
              <span class="crumb" :class="{ active: i === crumbs.length - 1 }" @click="backTo(i)">
                {{ c.name }}
              </span>
            </template>
          </div>

          <NEmpty v-if="currentItems.length === 0" description="这里还没有文件" class="empty" />

          <NTable v-else :single-line="false" size="small" class="share-table">
            <thead>
              <tr>
                <th>名称</th>
                <th class="col-size">大小</th>
                <th class="col-time">时间</th>
                <th class="col-op">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in currentItems" :key="row.id">
                <td class="cell-name">
                  <span v-if="canEnter(row)" class="link" @click="enterFolder(row)">📁 {{ row.fileName }}</span>
                  <span v-else-if="isFolder(row)" class="folder-empty">📁 {{ row.fileName }}</span>
                  <!-- 文件名点击 = 下载；没开放下载时就渲染成普通文本，避免点了没反应的「假链接」 -->
                  <span v-else :class="{ link: canDownload }" @click="canDownload && handleDownload(row)">
                    📄 {{ row.fileName }}
                  </span>
                </td>
                <td class="col-size">{{ formatSize(row) }}</td>
                <td class="col-time">{{ formatTime(row.createTime) }}</td>
                <td class="col-op">
                  <NButton v-if="canEnter(row)" size="tiny" tertiary @click="enterFolder(row)">打开</NButton>
                  <NButton
                    v-else-if="canDownload"
                    size="tiny"
                    type="primary"
                    :loading="downloadingId === row.id"
                    @click="handleDownload(row)"
                  >
                    下载
                  </NButton>
                  <span v-else class="na">-</span>
                </td>
              </tr>
            </tbody>
          </NTable>
        </template>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.share-anon-page {
  min-height: 100vh;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 48px 16px;
  background: #f5f7fa;
  box-sizing: border-box;
}

.share-anon-card {
  width: 100%;
  max-width: 960px;
  border-radius: 12px;
  box-shadow: 0 2px 12px rgb(0 0 0 / 8%);
}

.password-box {
  max-width: 360px;
  margin: 32px auto;
}

.password-title {
  margin-bottom: 12px;
  font-size: 15px;
  color: #4e5969;
}

.password-error {
  margin: 10px 0;
}

.share-head {
  margin-bottom: 12px;
}

.share-title {
  font-size: 20px;
  font-weight: 600;
  color: #1f2329;
}

.share-tip {
  margin-top: 4px;
  font-size: 13px;
  color: #8a919f;
}

.tip-sep {
  margin: 0 6px;
}

.crumbs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 10px;
  font-size: 13px;
  color: #8a919f;
}

.crumb {
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 4px;
}

.crumb:hover {
  background: #eef1f5;
  color: #007aff;
}

.crumb.active {
  color: #1f2329;
  font-weight: 500;
  cursor: default;
}

.crumb.active:hover {
  background: none;
  color: #1f2329;
}

.share-table th,
.share-table td {
  font-size: 14px;
}

.cell-name {
  max-width: 480px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.link {
  color: #007aff;
  cursor: pointer;
}

.link:hover {
  text-decoration: underline;
}

.folder-empty {
  color: #4e5969;
}

.col-size,
.col-time,
.col-op {
  width: 110px;
  text-align: center;
}

.col-op {
  width: 120px;
}

.na {
  color: var(--text-4);
}

.empty {
  padding: 40px 0;
}
</style>

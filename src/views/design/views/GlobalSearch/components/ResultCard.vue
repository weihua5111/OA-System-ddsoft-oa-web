<script setup lang="ts">
import { computed, ref } from 'vue';
import dayjs from 'dayjs';
import {
  Bell,
  Clock,
  Document,
  Download,
  Files,
  Folder,
  Grid,
  OfficeBuilding,
  Share,
  Star,
  StarFilled,
  Tickets,
  User,
  View
} from '@element-plus/icons-vue';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/zh-cn';
import { ElMessage } from 'element-plus';
import { escapeHtml, sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { addFavorite, deleteFavorite } from '@/views/design/api/globalSearch';
import { shareSearchResult } from '@/views/design/api/user';
import { bizErrorMessage, isBizSuccess } from '@/views/design/utils/apiResponse';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

const props = defineProps<Props>();
const emit = defineEmits<Emits>();
dayjs.extend(relativeTime);
dayjs.locale('zh-cn');

interface Props {
  result: any;
  keyword: string;
}

interface Emits {
  (e: 'click'): void;
  (e: 'favorite', value: boolean): void;
}

// 根据type判断是否已收藏
const isFavorite = ref(props.result._source?.type === 'favorite');
const userSelectorRef = ref<InstanceType<typeof UserSelector>>();

// 获取标题，优先使用title，其次name，最后使用_id
const getTitle = () => {
  const source = props.result._source;
  return source.title || source.name || props.result._id || '未命名';
};

// 计算相关度百分比分数
// 根据关键词在标题和内容中的匹配情况计算分数
const getScorePercentage = () => {
  const score = props.result._score || 0;

  // 如果后端返回的分数不是默认值1.0，直接使用
  if (score !== 1.0 && score !== 1) {
    let percentage = Math.round((score / 10) * 100);
    percentage = Math.max(1, Math.min(100, percentage));
    return percentage;
  }

  // 如果是默认分数1.0，前端计算匹配度
  const source = props.result._source;
  const keyword = props.keyword?.toLowerCase() || '';

  if (!keyword) return 50;

  const title = (getTitle() || '').toLowerCase();
  const content = (source.content || source.description || '').toLowerCase();

  let matchScore = 0;

  // 标题完全匹配: 100分
  if (title === keyword) {
    matchScore = 100;
  }
  // 标题包含关键词 80-95分
  else if (title.includes(keyword)) {
    // 根据关键词在标题中的位置和占比计算
    const titleWords = title.split(/\s+/);
    const keywordWords = keyword.split(/\s+/);
    const matchedWords = keywordWords.filter(kw => titleWords.some(tw => tw.includes(kw)));
    const matchRatio = matchedWords.length / keywordWords.length;
    matchScore = 80 + Math.round(matchRatio * 15);
  }
  // 内容包含关键词 40-70分
  else if (content.includes(keyword)) {
    // 计算关键词出现次数
    const occurrences = (content.match(new RegExp(keyword, 'gi')) || []).length;
    matchScore = Math.min(40 + occurrences * 10, 70);
  }
  // 部分匹配: 20-40分
  else {
    // 检查是否有部分字符匹配
    const keywordChars = keyword.split('');
    const matchedChars = keywordChars.filter(char => title.includes(char) || content.includes(char));
    const charMatchRatio = matchedChars.length / keywordChars.length;
    matchScore = Math.round(20 + charMatchRatio * 20);
  }

  // 确保在1-100之间
  matchScore = Math.max(1, Math.min(100, matchScore));

  console.log('匹配度计算', {
    标题: getTitle(),
    关键词: props.keyword,
    分数: `${matchScore}%`
  });

  return matchScore;
};

// 判断是否可以下载
// 流程类型、用户类型、部门类型、菜单类型、角色类型、考勤类型、车辆类型、通知类型、消息类型、应用类型不支持下载
const canDownload = computed(() => {
  const type = props.result._source?.type;
  const notDownloadableTypes = [
    'process',
    'user',
    'department',
    'menu',
    'role',
    'attendance',
    'vehicle',
    'notice',
    'message',
    'app'
  ];
  return !notDownloadableTypes.includes(type);
});

// 判断是否为文件类型
const isFileType = computed(() => {
  const type = props.result._source?.type;
  return type === 'file';
});

// 获取类型图标（返回文字）
const getTypeIcon = (type: string) => {
  const iconMap: Record<string, string> = {
    document: '文档',
    process: '流程',
    user: '用户',
    department: '部门',
    file: '文件',
    default: '其他'
  };
  return iconMap[type] || iconMap.default;
};

// 获取类型图标组件
const getTypeIconComponent = (type: string) => {
  const iconMap: Record<string, any> = {
    document: Document,
    process: Tickets,
    user: User,
    department: OfficeBuilding,
    file: Folder,
    notice: Bell,
    message: Bell,
    app: Grid,
    default: Files
  };
  return iconMap[type] || iconMap.default;
};

// 获取类型渐变色
const getTypeGradient = (type: string) => {
  const colorMap: Record<string, string> = {
    document: '#409eff',
    process: '#f56c6c',
    user: '#67c23a',
    department: '#e6a23c',
    file: '#909399',
    notice: '#f56c6c',
    message: '#f56c6c',
    app: '#409eff',
    default: '#909399'
  };
  return colorMap[type] || colorMap.default;
};

// 获取类型名称
const getTypeName = (type: string) => {
  const nameMap: Record<string, string> = {
    document: '文档',
    process: '流程',
    user: '用户',
    department: '部门',
    file: '文件',
    notice: '通知',
    message: '消息',
    app: '应用',
    default: '其他'
  };
  return nameMap[type] || nameMap.default;
};

// 获取类型 Emoji
const getTypeEmoji = (type: string) => {
  const emojiMap: Record<string, string> = {
    document: '文档',
    process: '流程',
    user: '用户',
    department: '部门',
    file: '文件',
    default: '其他'
  };
  return emojiMap[type] || emojiMap.default;
};

// 获取标签类型
const getTypeTagType = (type: string) => {
  const tagTypeMap: Record<string, any> = {
    document: 'primary',
    process: 'danger',
    user: 'success',
    department: 'warning',
    file: 'info',
    notice: 'danger',
    message: 'danger',
    app: 'primary',
    default: ''
  };
  return tagTypeMap[type] || tagTypeMap.default;
};

// 获取分数颜色 - 修复，使用正确的百分占比算
const getScoreColor = (score: number) => {
  const percentage = Math.min(Math.round((score / 10) * 100), 100);
  if (percentage >= 80) return '#67c23a';
  if (percentage >= 60) return '#409eff';
  if (percentage >= 40) return '#e6a23c';
  return '#f56c6c';
};

/** 转义正则元字符，关键词由用户输入，直接拼进 RegExp 会改变语义或被用于 ReDoS */
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// 高亮文本 - 修复，处理空值和未定义
// 结果来自检索索引，原文可能携带 HTML；必须先转义再插 <mark>，否则 v-html 会把脚本执行权交给数据
const highlightText = (text: string | undefined | null) => {
  if (!text) return '';

  // 限制显示长度
  const maxLength = 200;
  const displayText = text.length > maxLength ? `${text.substring(0, maxLength)}...` : text;
  const escaped = escapeHtml(displayText);
  if (!props.keyword) return escaped;

  // 关键词同样要转义后再参与匹配，否则原文中的 &lt; 无法被 `<` 命中
  const regex = new RegExp(`(${escapeRegExp(escapeHtml(props.keyword))})`, 'gi');
  return escaped.replace(regex, '<mark>$1</mark>');
};

// 格式化时间
const formatTime = (time: string) => {
  try {
    return dayjs(time).fromNow();
  } catch {
    return time;
  }
};

// 点击卡片
const handleClick = () => {
  emit('click');
};

// 点击标题：文件类型下载，其他类型查看详情
const handleTitleClick = (event: Event) => {
  event.stopPropagation(); // 阻止冒泡到卡片点击事件

  const type = props.result._source?.type;

  if (type === 'file' || canDownload.value) {
    // 文件类型：下载
    handleDownload();
  } else {
    // 其他类型：查看详情
    handleViewDetail();
  }
};

// 收藏/取消收藏 - 修复，实现取消收藏功能
const handleFavorite = async () => {
  const newValue = !isFavorite.value;
  const source = props.result._source;

  try {
    let response: any;
    if (newValue) {
      // 添加收藏
      response = await addFavorite({
        title: getTitle(),
        url: source.url,
        indexName: props.result._index,
        docId: props.result._id,
        content: source.content || source.description || ''
      });
    } else {
      // 取消收藏
      // 如果没有favoriteId，使用它来删除
      if (source.favoriteId) {
        response = await deleteFavorite(source.favoriteId);
      } else {
        ElMessage.warning('无法取消收藏：缺少收藏ID');
        return;
      }
    }

    // 20260811-陈伟华-修复：成功必须来自后端响应，不允许前端"假装成功"。
    if (!isBizSuccess(response)) {
      ElMessage.error(`收藏操作失败: ${bizErrorMessage(response)}`);
      return;
    }

    isFavorite.value = newValue;
    emit('favorite', newValue);
  } catch (error) {
    console.error('收藏操作失败:', error);
    ElMessage.error('操作失败，请稍后重试');
  }
};

// 查看详情 - 直接使用后端返回的URL
const handleViewDetail = () => {
  const source = props.result._source;

  // 直接使用后端返回的url字段,不要自己构建
  if (source.url) {
    // 如果是相对路径需要加上域名
    const url = source.url.startsWith('http')
      ? source.url
      : `${window.location.origin}${source.url.startsWith('/') ? '' : '/'}${source.url}`;
    window.open(url, '_blank');
  } else {
    ElMessage.warning('该内容没有详情页面');
  }
};

// 下载 - 修复，优化下载逻辑和错误提示
const handleDownload = () => {
  const source = props.result._source;

  // 优先使用 fileHref，其次downloadUrl、fileUrl、url
  let downloadUrl = source.fileHref || source.downloadUrl || source.fileUrl || source.url;

  if (!downloadUrl) {
    ElMessage.warning('该内容暂时无法下载的文件');
    return;
  }

  // 如果是相对路径，加上 /api 前缀
  if (!downloadUrl.startsWith('http')) {
    downloadUrl = `/api${downloadUrl.startsWith('/') ? '' : '/'}${downloadUrl}`;
  }

  // 使用 a 标签下载
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = source.title || source.fileName || '下载文件';
  link.style.display = 'none';

  // 设置 target 为_blank 作为降级方案
  if (typeof link.download === 'undefined') {
    link.setAttribute('target', '_blank');
  }

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  ElMessage.success('开始下载');
};

// 分享 - 修复，打开人员选择器，选择后分享
const handleShare = () => {
  if (userSelectorRef.value) {
    userSelectorRef.value.show();
  }
};

// 确认分享 - 使用全局搜索组件的分享接口
const handleShareConfirm = async (users: any[]) => {
  if (users.length === 0) {
    ElMessage.warning('请选择分享对象');
    return;
  }

  const source = props.result._source;

  try {
    // 构建分享数据
    const shareData: any = {
      users: users.map(u => u.id),
      title: getTitle(),
      url: source.url || window.location.href,
      appUrl: source.url || window.location.href,
      indexName: props.result._index,
      docId: props.result._id,
      content: source.content || source.description || ''
    };

    console.log('=== 分享调试信息 ===');
    console.log('搜索结果:', props.result);
    console.log('分享数据:', shareData);
    console.log('选择的用户:', users);

    // 调用分享接口
    const response = await shareSearchResult(shareData);

    console.log('分享响应:', response);
    console.log('=== 分享调试信息结束 ===');

    // 20260811-陈伟华-修复：成功消息必须来自后端，不允许前端"假装成功"。
    if (!isBizSuccess(response)) {
      ElMessage.error(`分享失败: ${bizErrorMessage(response)}`);
      return;
    }
    ElMessage.success(response.message || `已分享给 ${users.length} 人`);
  } catch (error: any) {
    console.error('分享失败:', error);
    ElMessage.error(error.message || '分享失败，请稍后重试');
  }
};
</script>

<template>
  <div
    class="result-card"
    role="button"
    tabindex="0"
    @click="handleClick"
    @keydown.enter.prevent="$event.currentTarget?.click()"
    @keydown.space.prevent="$event.currentTarget?.click()"
  >
    <div class="card-header">
      <div class="card-title-section">
        <h3 class="card-title" @click="handleTitleClick" v-html="sanitizeRichTextHtml(highlightText(getTitle()))"></h3>
        <!-- 类型标签已移至右上角 -->
      </div>

      <div class="card-actions">
        <!-- 用户、时间和匹配度信息移至右上角 -->
        <div class="card-meta-inline">
          <!-- 类型标签移到这里，放在用户名左边 -->
          <span class="meta-item type-tag-item">
            <ElTag :type="getTypeTagType(result._source.type)" size="small" effect="light" round>
              <ElIcon style="margin-right: 4px">
                <component :is="getTypeIconComponent(result._source.type)" />
              </ElIcon>
              <span style="white-space: nowrap">{{ getTypeName(result._source.type) }}</span>
            </ElTag>
          </span>

          <span v-if="result._source.author" class="meta-item">
            <ElIcon><User /></ElIcon>
            {{ result._source.author }}
          </span>
          <span v-if="result._source.createTime" class="meta-item">
            <ElIcon><Clock /></ElIcon>
            {{ formatTime(result._source.createTime) }}
          </span>
          <!-- 匹配度移至右上角 -->
          <span v-if="result._score" class="meta-item score-item">
            <ElTooltip content="匹配度" placement="top">
              <ElProgress
                :percentage="getScorePercentage()"
                :stroke-width="6"
                :show-text="true"
                :color="getScoreColor(result._score)"
                style="width: 80px"
              />
            </ElTooltip>
          </span>
        </div>

        <!-- 收藏按钮 - 添加文字 -->
        <ElButton
          text
          :icon="isFavorite ? StarFilled : Star"
          :class="{ 'is-favorite': isFavorite }"
          @click.stop="handleFavorite"
        >
          收藏
        </ElButton>

        <!-- 查看详情按钮 -->
        <ElButton v-if="!isFileType" text :icon="View" size="small" @click.stop="handleViewDetail">详情</ElButton>

        <!-- 下载按钮 -->
        <ElButton v-if="canDownload" text :icon="Download" size="small" @click.stop="handleDownload">下载</ElButton>

        <!-- 分享按钮 -->
        <ElButton text :icon="Share" size="small" @click.stop="handleShare">分享</ElButton>
      </div>
    </div>

    <div class="card-content">
      <p v-html="sanitizeRichTextHtml(highlightText(result._source.content || result._source.description))"></p>
    </div>

    <!-- 底部footer已删除，所有信息都在右上角 -->
  </div>

  <!-- 人员选择器 -->
  <UserSelector ref="userSelectorRef" @confirm="handleShareConfirm" />
</template>

<style scoped lang="scss">
.result-card {
  background: white;
  border-radius: 4px;
  padding: 20px;
  margin-bottom: 12px;
  border: 1px solid #e4e7ed;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    border-color: #409eff;
    box-shadow: 0 2px 12px rgba(64, 158, 255, 0.15);
  }

  .card-header {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    margin-bottom: 12px;

    .card-title-section {
      flex: 1;
      min-width: 0;

      .card-title {
        margin: 0 0 8px 0;
        font-size: 16px;
        font-weight: 600;
        color: #303133;
        line-height: 1.5;
        word-break: break-word;
        cursor: pointer; // 类型标签可点击
        transition: color 0.2s;

        &:hover {
          color: #409eff; // 悬浮变色
        }

        ::v-deep(mark) {
          background: #fff3cd;
          color: #856404;
          padding: 2px 4px;
          border-radius: 2px;
        }
      }

      .card-tags {
        display: inline-flex;
        gap: 8px;
        flex-wrap: wrap;
        align-items: center;
      }

      .el-tag {
        font-weight: 500;
        display: inline-flex;
        align-items: center;

        .el-icon {
          margin-right: 4px;
          display: inline-flex;
          align-items: center;
        }
      }
    }

    .card-actions {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 8px;

      .card-meta-inline {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-right: 8px;
        padding-right: 8px;
        border-right: 1px solid #e4e7ed;

        .meta-item {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 13px;
          color: #909399;
          white-space: nowrap;

          .el-icon {
            font-size: 14px;
          }

          // 匹配度样式
          &.score-item {
            min-width: 80px;
          }

          // 类型标签样式
          &.type-tag-item {
            .el-tag {
              font-weight: 500;
              display: inline-flex;
              align-items: center;

              .el-icon {
                margin-right: 4px;
                display: inline-flex;
                align-items: center;
              }
            }
          }
        }
      }

      .el-button {
        color: #909399;
        transition: all 0.2s;

        &:hover {
          color: #409eff;
        }

        &.is-favorite {
          color: #f56c6c;
        }

        // 文字按钮样式
        &.is-text {
          padding: 5px 8px;
          font-size: 13px;
        }
      }
    }
  }

  .card-content {
    margin-bottom: 0; // 底部没有footer了，不需要margin

    p {
      margin: 0;
      font-size: 14px;
      line-height: 1.6;
      color: #606266;
      word-break: break-word;

      ::v-deep(mark) {
        background: #fff3cd;
        color: #856404;
        padding: 2px 4px;
        border-radius: 2px;
      }
    }
  }
}

// 响应式
@media (max-width: 768px) {
  .result-card {
    padding: 16px;

    .card-header {
      .card-title-section .card-title {
        font-size: 15px;
      }
    }

    .card-footer {
      flex-direction: column;
      align-items: flex-start;
      gap: 12px;
    }
  }
}
</style>

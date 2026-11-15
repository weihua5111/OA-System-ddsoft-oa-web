<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NBreadcrumb,
  NBreadcrumbItem,
  NButton,
  NCard,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { FormItemRule, useForm } from 'naive-ui';
import {
  AlertCircleOutline,
  AppsOutline,
  CallOutline,
  CheckmarkCircleOutline,
  ChevronForwardOutline,
  CopyOutline,
  DocumentOutline,
  DocumentTextOutline,
  DownloadOutline,
  EyeOutline,
  FlagOutline,
  HeartOutline,
  ListOutline,
  LocationOutline,
  MailOutline,
  PersonOutline,
  RocketOutline
} from '@vicons/ionicons5';
import {
  fetchTenderAttachmentDownload,
  fetchTenderAttachments,
  fetchTenderDetail,
  fetchTenderDetailExtended,
  fetchTenderEnroll,
  fetchTenderFavorite,
  fetchTenderList,
  fetchTenderNoticeList,
  fetchTenderUnfavorite
} from '@/service/api/market';
import type { MarketTenderAttachment, MarketTenderDetail, MarketTenderNotice } from '@/service/api/market/types';
import { getLocale } from '@/utils/format';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
// 20261109-chenweihua：统一走标题工具，应用宫格打开时窗口标题已锁定为应用名，这里不再覆盖
import { setDocumentTitle } from '@/utils/document-title';

// 相关招标项接口
export interface RelatedTender {
  id: string | number;
  tenderTitle?: string;
  status?: string;
  region?: string;
  budgetAmount?: number;
  createTime?: string;
}

const router = useRouter();
const route = useRoute();
const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const detail = ref<MarketTenderDetail>({} as MarketTenderDetail);
const relatedList = ref<RelatedTender[]>([]);
const attachmentList = ref<MarketTenderAttachment[]>([]);
const noticeList = ref<MarketTenderNotice[]>([]);
const isEnrolled = ref(false);

// 报名弹窗
const enrollModalVisible = ref(false);
const enrollLoading = ref(false);
const enrollFormRef = ref();
const enrollForm = reactive({
  companyName: '',
  contactPerson: '',
  contactPhone: '',
  contactEmail: '',
  remark: ''
});

const enrollRules: Record<string, NFormItemRule[]> = {
  companyName: [{ required: true, message: '请输入公司名称', trigger: 'blur' }],
  contactPerson: [{ required: true, message: '请输入联系人', trigger: 'blur' }],
  contactPhone: [
    { required: true, message: '请输入联系电话', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号码', trigger: 'blur' }
  ],
  contactEmail: [{ type: 'email', message: '请输入正确的邮箱地址', trigger: 'blur' }]
};

// 公告弹窗
const noticeModalVisible = ref(false);
const currentNotice = ref<MarketTenderNotice | null>(null);

// 计算是否可以报名
const canApply = computed(() => {
  return detail.value.status === 'pending' || detail.value.status === 'published';
});

// 初始化
onMounted(() => {
  loadDetail();
  loadRelatedList();
});

// 加载详情
const loadDetail = async () => {
  const id = route.params.id as string;
  if (!id) return;

  loading.value = true;
  try {
    // 尝试获取扩展详情
    try {
      const res = await fetchTenderDetailExtended(id);
      if (res) {
        detail.value = res;
      }
    } catch {
      // 降级到普通详情
      const res = await fetchTenderDetail(id);
      if (res) {
        detail.value = res as MarketTenderDetail;
      }
    }

    setDocumentTitle(`${detail.value.tenderTitle} - 招标信息`);

    // 并行加载附件和公告
    await Promise.all([loadAttachments(id), loadNotices(id)]);
  } catch (error) {
    message.error('加载招标详情失败');
    console.error('加载详情失败', error);
  } finally {
    loading.value = false;
  }
};

// 加载附件
const loadAttachments = async (tenderId: string) => {
  try {
    const res = await fetchTenderAttachments(tenderId);
    if (res) {
      attachmentList.value = res;
    }
  } catch (error) {
    console.error('加载附件失败', error);
  }
};

// 加载公告
const loadNotices = async (tenderId: string) => {
  try {
    const res = await fetchTenderNoticeList(tenderId);
    if (res) {
      noticeList.value = res;
    }
  } catch (error) {
    console.error('加载公告失败', error);
  }
};

// 加载相关招标
const loadRelatedList = async () => {
  try {
    const res = await fetchTenderList({ pageNo: 1, pageSize: 5 });
    if (res) {
      const list = res.list || res.records || [];
      relatedList.value = list.filter((item: RelatedTender) => item.id !== route.params.id).slice(0, 5);
    }
  } catch (error) {
    console.error('加载相关招标失败', error);
  }
};

// 收藏
const handleFavorite = async () => {
  try {
    if (detail.value.favorited) {
      await fetchTenderUnfavorite(detail.value.id);
      detail.value.favorited = false;
      message.success('已取消收藏');
    } else {
      await fetchTenderFavorite(detail.value.id);
      detail.value.favorited = true;
      message.success('收藏成功');
    }
  } catch (error) {
    message.error('操作失败');
  }
};

// 分享
const handleShare = () => {
  const url = window.location.href;
  navigator.clipboard
    .writeText(url)
    .then(() => {
      message.success('链接已复制到剪贴板');
    })
    .catch(() => {
      message.info(`请手动复制链接：${url}`);
    });
};

// 立即报名
const handleApply = () => {
  if (isEnrolled.value) {
    message.info('您已报名此招标');
    return;
  }
  enrollModalVisible.value = true;
};

// 提交报名
const handleSubmitEnroll = async () => {
  try {
    await enrollFormRef.value?.validate();
  } catch {
    return;
  }

  enrollLoading.value = true;
  try {
    await fetchTenderEnroll({
      tenderId: detail.value.id,
      companyName: enrollForm.companyName,
      contactPerson: enrollForm.contactPerson,
      contactPhone: enrollForm.contactPhone,
      contactEmail: enrollForm.contactEmail,
      remark: enrollForm.remark
    });
    message.success('报名成功！');
    isEnrolled.value = true;
    detail.value.applyCount = (detail.value.applyCount || 0) + 1;
    enrollModalVisible.value = false;
  } catch (error) {
    message.error('报名失败，请重试');
  } finally {
    enrollLoading.value = false;
  }
};

// 联系发布者
const handleContact = () => {
  if (detail.value.contactPhone) {
    handleCopy(detail.value.contactPhone);
    message.success('联系电话已复制');
  } else {
    message.info('暂无联系方式');
  }
};

// 举报
const handleReport = () => {
  dialog.warning({
    title: '举报招标',
    content: '确定要举报此招标信息吗？我们会尽快审核处理。',
    positiveText: '确定举报',
    negativeText: '取消',
    onPositiveClick: () => {
      message.success('举报已提交，感谢您的反馈');
    }
  });
};

// 下载附件
const handleDownload = async (item: MarketTenderAttachment) => {
  try {
    message.loading('正在准备下载...', { duration: 0 });
    const url = await fetchTenderAttachmentDownload(item.id);
    message.remove();

    // 创建下载链接
    const link = document.createElement('a');
    link.href = url;
    link.download = item.name;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    message.success('下载已开始');
  } catch (error) {
    message.remove();
    // 降级：直接打开链接
    if (item.url) {
      window.open(item.url, '_blank');
    } else {
      message.error('下载失败');
    }
  }
};

// 预览附件
const handlePreview = (item: MarketTenderAttachment) => {
  if (item.url) {
    window.open(item.url, '_blank');
  } else {
    message.info('暂不支持预览此类型文件');
  }
};

// 复制文本
const handleCopy = (text: string) => {
  navigator.clipboard.writeText(text).then(() => {
    message.success('已复制到剪贴板');
  });
};

// 公告点击
const handleNoticeClick = (notice: MarketTenderNotice) => {
  currentNotice.value = notice;
  noticeModalVisible.value = true;
};

// 跳转详情
const goToDetail = (id: string | number) => {
  router.push(`/market/tender/detail/${id}`);
};

// 状态相关
const getStatusType = (status: string) => {
  const map: Record<string, any> = {
    pending: 'warning',
    ongoing: 'success',
    finished: 'default',
    published: 'success',
    ended: 'default',
    cancelled: 'error'
  };
  return map[status] || 'default';
};

const getStatusText = (status: string) => {
  const map: Record<string, string> = {
    pending: '报名中',
    ongoing: '进行中',
    finished: '已结束',
    published: '已发布',
    ended: '已结束',
    cancelled: '已取消'
  };
  return map[status] || '未知';
};

const getTypeText = (type: string | undefined) => {
  const map: Record<string, string> = {
    public: '公开招标',
    invite: '邀请招标',
    negotiation: '竞争性谈判',
    single: '单一来源采购',
    inquiry: '询价采购'
  };
  return type ? map[type] || type : '-';
};

const getIndustryText = (industry: string | undefined) => {
  const map: Record<string, string> = {
    engineering: '建筑工程',
    it: 'IT服务',
    consulting: '咨询服务',
    equipment: '设备采购',
    logistics: '货物运输',
    education: '教育培训',
    medical: '医疗健康',
    finance: '金融服务',
    other: '其他'
  };
  return industry ? map[industry] || industry : '-';
};

const getNoticeTypeText = (type: string) => {
  const map: Record<string, string> = {
    update: '更新',
    notice: '公告',
    important: '重要'
  };
  return map[type] || type;
};

// 文件图标颜色
const getFileIconColor = (type: string | undefined) => {
  if (!type) return '#999';
  const ext = type.toLowerCase();
  if (['pdf'].includes(ext)) return '#d03050';
  if (['doc', 'docx'].includes(ext)) return '#2080f0';
  if (['xls', 'xlsx'].includes(ext)) return '#18a058';
  if (['zip', 'rar', '7z'].includes(ext)) return '#f0a020';
  return '#667eea';
};

// 工具函数
const generateTenderCode = () => {
  const now = new Date();
  return `ZB${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;
};

const formatDate = (date: string | undefined) => {
  if (!date) return '-';
  return date.split(' ')[0];
};

const formatMoney = (amount: number | undefined) => {
  if (!amount) return '';
  if (amount >= 10000) {
    return `${(amount / 10000).toFixed(2)}万`;
  }
  return amount.toLocaleString(getLocale());
};

const formatFileSize = (bytes: number | undefined) => {
  if (!bytes) return '-';
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)}GB`;
};

const getAvatarText = (name: string | undefined) => {
  if (!name) return '?';
  return name.substring(0, 1).toUpperCase();
};
</script>

<template>
  <div class="tender-detail-container">
    <!-- 面包屑导航 -->
    <div class="breadcrumb-section">
      <NBreadcrumb>
        <NBreadcrumbItem>
          <RouterLink to="/market/tender">首页</RouterLink>
        </NBreadcrumbItem>
        <NBreadcrumbItem>
          <RouterLink to="/market/tender">招标信息</RouterLink>
        </NBreadcrumbItem>
        <NBreadcrumbItem>详情</NBreadcrumbItem>
      </NBreadcrumb>
    </div>

    <!-- 主内容区 -->
    <NGrid v-loading="loading" :cols="3" :x-gap="24" class="main-content">
      <!-- 左侧主内容 -->
      <NGi :span="2">
        <!-- 招标信息卡 -->
        <NCard class="info-card" :bordered="false">
          <!-- 状态标签 -->
          <div class="status-bar">
            <NTag :type="getStatusType(detail.status)" size="large">
              {{ getStatusText(detail.status) }}
            </NTag>
            <div class="action-buttons">
              <NButton :type="detail.favorited ? 'primary' : 'default'" @click="handleFavorite">
                <template #icon>
                  <NIcon :color="detail.favorited ? '#fff' : '#667eea'" aria-hidden="true">
                    <NIcon aria-hidden="true"><HeartOutline /></NIcon>
                  </NIcon>
                </template>
                {{ detail.favorited ? '已收藏' : '收藏' }}
              </NButton>
              <NButton @click="handleShare">
                <template #icon>
                  <NIcon aria-hidden="true"><Icon icon="ion:-share-social-outline" aria-hidden="true" /></NIcon>
                </template>
                分享
              </NButton>
            </div>
          </div>

          <!-- 标题 -->
          <h1 class="tender-title">{{ detail.tenderTitle }}</h1>

          <!-- 招标编号 -->
          <div class="tender-code">
            <span>招标编号：</span>
            <span class="code-value">{{ detail.tenderCode || generateTenderCode() }}</span>
          </div>

          <!-- 详细信息 -->
          <div class="detail-grid">
            <div class="detail-item">
              <div class="detail-label">招标类型</div>
              <div class="detail-value">{{ getTypeText(detail.tenderType) }}</div>
            </div>
            <div class="detail-item">
              <div class="detail-label">地区</div>
              <div class="detail-value">{{ detail.region || '全国' }}</div>
            </div>
            <div class="detail-item">
              <div class="detail-label">行业</div>
              <div class="detail-value">{{ getIndustryText(detail.industry) }}</div>
            </div>
            <div class="detail-item">
              <div class="detail-label">预算金额</div>
              <div class="detail-value budget">
                {{ detail.budgetAmount ? `¥${formatMoney(detail.budgetAmount)}` : '面议' }}
              </div>
            </div>
            <div class="detail-item">
              <div class="detail-label">发布时间</div>
              <div class="detail-value">{{ formatDate(detail.publishTime) }}</div>
            </div>
            <div class="detail-item">
              <div class="detail-label">截止时间</div>
              <div class="detail-value deadline">
                {{ detail.deadline || '长期有效' }}
              </div>
            </div>
          </div>

          <!-- 统计信息 -->
          <div class="stats-bar">
            <div class="stat-item">
              <NIcon size="16" color="#999" aria-hidden="true">
                <NIcon aria-hidden="true"><EyeOutline /></NIcon>
              </NIcon>
              <span>{{ detail.readCount || 0 }} 次浏览</span>
            </div>
            <div class="stat-item">
              <NIcon size="16" color="#999" aria-hidden="true">
                <NIcon aria-hidden="true"><HeartOutline /></NIcon>
              </NIcon>
              <span>{{ detail.favoriteCount || 0 }} 次收藏</span>
            </div>
            <div class="stat-item">
              <NIcon size="16" color="#999" aria-hidden="true">
                <NIcon aria-hidden="true"><PersonOutline /></NIcon>
              </NIcon>
              <span>{{ detail.applyCount || 0 }} 次报名</span>
            </div>
          </div>
        </NCard>

        <!-- 招标内容 -->
        <NCard class="content-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
              </NIcon>
              <span>招标内容</span>
            </div>
          </template>

          <!-- 招标正文来自后端富文本，渲染前消毒 -->
          <div class="tender-content" v-html="sanitizeRichTextHtml(detail.tenderContent)"></div>
        </NCard>

        <!-- 招标要求 -->
        <NCard v-if="detail.requirements" class="requirements-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><ListOutline /></NIcon>
              </NIcon>
              <span>招标要求</span>
            </div>
          </template>

          <div class="requirements-content" v-html="sanitizeRichTextHtml(detail.requirements)"></div>
        </NCard>

        <!-- 附件下载 -->
        <NCard class="attachment-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <Icon icon="ion:-attach-outline" aria-hidden="true" />
              </NIcon>
              <span>附件下载</span>
              <span v-if="attachmentList.length > 0" class="attachment-count">
                （{{ attachmentList.length }}个文件）
              </span>
            </div>
          </template>

          <div v-if="attachmentList.length > 0" class="attachment-list">
            <div v-for="item in attachmentList" :key="item.id" class="attachment-item">
              <div class="attachment-icon">
                <NIcon size="24" :color="getFileIconColor(item.type)" aria-hidden="true">
                  <NIcon aria-hidden="true"><DocumentOutline /></NIcon>
                </NIcon>
              </div>
              <div class="attachment-info">
                <span class="attachment-name">{{ item.name }}</span>
                <span class="attachment-meta">
                  <span class="attachment-size">{{ formatFileSize(item.size) }}</span>
                  <span v-if="item.createTime" class="attachment-date">{{ formatDate(item.createTime) }}</span>
                </span>
              </div>
              <div class="attachment-actions">
                <NButton size="small" type="primary" @click="handleDownload(item)">
                  <template #icon>
                    <NIcon aria-hidden="true">
                      <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
                    </NIcon>
                  </template>
                  下载
                </NButton>
                <NButton size="small" @click="handlePreview(item)">
                  <template #icon>
                    <NIcon aria-hidden="true">
                      <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                    </NIcon>
                  </template>
                  预览
                </NButton>
              </div>
            </div>
          </div>
          <NEmpty v-else description="暂无附件" size="small" />
        </NCard>

        <!-- 招标公告列表 -->
        <NCard v-if="noticeList.length > 0" class="notice-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <Icon icon="ion:-megaphone-outline" aria-hidden="true" />
              </NIcon>
              <span>招标公告</span>
            </div>
          </template>

          <div class="notice-list">
            <div
              v-for="item in noticeList"
              :key="item.id"
              class="notice-item"
              role="button"
              tabindex="0"
              @click="handleNoticeClick(item)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="notice-icon">
                <NIcon size="20" color="#667eea" aria-hidden="true">
                  <NIcon aria-hidden="true"><ChevronForwardOutline /></NIcon>
                </NIcon>
              </div>
              <div class="notice-content">
                <span class="notice-title">{{ item.title }}</span>
                <span class="notice-meta">
                  <NTag v-if="item.type" :bordered="false" size="small" type="info">
                    {{ getNoticeTypeText(item.type) }}
                  </NTag>
                  <span v-if="item.publishTime" class="notice-time">{{ formatDate(item.publishTime) }}</span>
                </span>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 相关招标 -->
        <NCard class="related-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><AppsOutline /></NIcon>
              </NIcon>
              <span>相关招标</span>
            </div>
          </template>

          <div class="related-list">
            <div
              v-for="item in relatedList"
              :key="item.id"
              class="related-item"
              role="button"
              tabindex="0"
              @click="goToDetail(item.id)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="related-content">
                <NTag :type="getStatusType(item.status)" size="small">
                  {{ getStatusText(item.status) }}
                </NTag>
                <span class="related-title">{{ item.tenderTitle }}</span>
              </div>
              <div class="related-meta">
                <span>{{ item.region || '全国' }}</span>
                <span>{{ formatMoney(item.budgetAmount) || '面议' }}</span>
                <span>{{ formatDate(item.createTime) }}</span>
              </div>
            </div>
            <NEmpty v-if="relatedList.length === 0" description="暂无相关招标" size="small" />
          </div>
        </NCard>
      </NGi>

      <!-- 右侧边栏 -->
      <NGi :span="1">
        <!-- 快捷操作 -->
        <NCard class="action-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><RocketOutline /></NIcon>
              </NIcon>
              <span>快捷操作</span>
            </div>
          </template>

          <div class="action-buttons-vertical">
            <NButton type="primary" block size="large" :disabled="!canApply" @click="handleApply">
              <template #icon>
                <NIcon aria-hidden="true"><Icon icon="ion:-send-outline" aria-hidden="true" /></NIcon>
              </template>
              {{ isEnrolled ? '已报名' : '立即报名' }}
            </NButton>
            <NButton block @click="handleFavorite">
              <template #icon>
                <NIcon :color="detail.favorited ? '#667eea' : undefined" aria-hidden="true">
                  <NIcon aria-hidden="true"><HeartOutline /></NIcon>
                </NIcon>
              </template>
              {{ detail.favorited ? '已收藏' : '收藏招标' }}
            </NButton>
            <NButton block @click="handleShare">
              <template #icon>
                <NIcon aria-hidden="true"><Icon icon="ion:-share-social-outline" aria-hidden="true" /></NIcon>
              </template>
              分享招标
            </NButton>
            <NButton block @click="handleReport">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><FlagOutline /></NIcon>
                </NIcon>
              </template>
              举报问题
            </NButton>
          </div>
        </NCard>

        <!-- 发布者信息 -->
        <NCard class="publisher-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><PersonOutline /></NIcon>
              </NIcon>
              <span>发布者信息</span>
            </div>
          </template>

          <div class="publisher-info">
            <NAvatar size="large" :src="detail.publisherAvatar" round>
              {{ getAvatarText(detail.publisherName) }}
            </NAvatar>
            <div class="publisher-detail">
              <span class="publisher-name">{{ detail.publisherName || '系统发布' }}</span>
              <span class="publisher-company">{{ detail.publisherCompany || '-' }}</span>
            </div>
          </div>

          <NDivider />

          <div class="publisher-stats">
            <div class="stat-item">
              <span class="stat-value">{{ detail.publisherTenders || 0 }}</span>
              <span class="stat-label">发布招标</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">{{ detail.publisherSuccess || 0 }}</span>
              <span class="stat-label">成功案例</span>
            </div>
          </div>

          <NButton block size="small" @click="handleContact">联系发布者</NButton>
        </NCard>

        <!-- 联系信息 -->
        <NCard class="contact-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><CallOutline /></NIcon>
              </NIcon>
              <span>联系方式</span>
            </div>
          </template>

          <div class="contact-list">
            <div v-if="detail.contactPerson" class="contact-item">
              <NIcon size="16" color="#999" aria-hidden="true">
                <NIcon aria-hidden="true"><PersonOutline /></NIcon>
              </NIcon>
              <span>{{ detail.contactPerson }}</span>
            </div>
            <div v-if="detail.contactPhone" class="contact-item">
              <NIcon size="16" color="#999" aria-hidden="true">
                <NIcon aria-hidden="true"><CallOutline /></NIcon>
              </NIcon>
              <span>{{ detail.contactPhone }}</span>
              <NButton text size="tiny" @click="handleCopy(detail.contactPhone)">
                <template #icon>
                  <NIcon size="12" aria-hidden="true">
                    <NIcon aria-hidden="true"><CopyOutline /></NIcon>
                  </NIcon>
                </template>
              </NButton>
            </div>
            <div v-if="detail.contactEmail" class="contact-item">
              <NIcon size="16" color="#999" aria-hidden="true">
                <NIcon aria-hidden="true"><MailOutline /></NIcon>
              </NIcon>
              <span>{{ detail.contactEmail }}</span>
            </div>
            <div v-if="detail.contactAddress" class="contact-item">
              <NIcon size="16" color="#999" aria-hidden="true">
                <NIcon aria-hidden="true"><LocationOutline /></NIcon>
              </NIcon>
              <span>{{ detail.contactAddress }}</span>
            </div>
          </div>
        </NCard>

        <!-- 注意事项 -->
        <NCard class="tips-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <Icon icon="ion:-bulb-outline" aria-hidden="true" />
              </NIcon>
              <span>注意事项</span>
            </div>
          </template>

          <div class="tips-list">
            <div class="tips-item">
              <NIcon size="14" color="#18a058" aria-hidden="true">
                <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
              </NIcon>
              <span>请仔细阅读招标要求</span>
            </div>
            <div class="tips-item">
              <NIcon size="14" color="#18a058" aria-hidden="true">
                <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
              </NIcon>
              <span>确保材料真实有效</span>
            </div>
            <div class="tips-item">
              <NIcon size="14" color="#18a058" aria-hidden="true">
                <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
              </NIcon>
              <span>按时提交完整材料</span>
            </div>
            <div class="tips-item">
              <NIcon size="14" color="#f0a020" aria-hidden="true">
                <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
              </NIcon>
              <span>注意截止时间</span>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 报名弹窗 -->
    <NModal
      v-model:show="enrollModalVisible"
      preset="dialog"
      title="报名参与招标"
      :mask-closable="false"
      style="width: 600px"
    >
      <NForm ref="enrollFormRef" :model="enrollForm" :rules="enrollRules" label-placement="top">
        <NFormItem label="公司名称" path="companyName">
          <NInput v-model:value="enrollForm.companyName" placeholder="请输入公司名称" />
        </NFormItem>
        <NFormItem label="联系人" path="contactPerson">
          <NInput v-model:value="enrollForm.contactPerson" placeholder="请输入联系人姓名" />
        </NFormItem>
        <NFormItem label="联系电话" path="contactPhone">
          <NInput v-model:value="enrollForm.contactPhone" placeholder="请输入联系电话" />
        </NFormItem>
        <NFormItem label="电子邮箱" path="contactEmail">
          <NInput v-model:value="enrollForm.contactEmail" placeholder="请输入电子邮箱" />
        </NFormItem>
        <NFormItem label="报名备注" path="remark">
          <NInput v-model:value="enrollForm.remark" type="textarea" placeholder="请输入报名备注（选填）" :rows="3" />
        </NFormItem>
      </NForm>
      <template #action>
        <NButton @click="enrollModalVisible = false">取消</NButton>
        <NButton type="primary" :loading="enrollLoading" @click="handleSubmitEnroll">确认报名</NButton>
      </template>
    </NModal>

    <!-- 公告详情弹窗 -->
    <NModal
      v-model:show="noticeModalVisible"
      preset="card"
      :title="currentNotice?.title || '公告详情'"
      style="width: 800px; max-height: 80vh"
      :mask-closable="false"
    >
      <div class="notice-detail-content" v-html="sanitizeRichTextHtml(currentNotice?.content)"></div>
    </NModal>
  </div>
</template>

<style scoped>
.tender-detail-container {
  min-height: calc(100vh - 120px);
  padding: 24px;
}

.breadcrumb-section {
  margin-bottom: 24px;
}

.main-content {
  align-items: start;
}

.info-card,
.content-card,
.requirements-card,
.attachment-card,
.notice-card,
.related-card,
.action-card,
.publisher-card,
.contact-card,
.tips-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
  margin-bottom: 16px;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.status-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.action-buttons {
  display: flex;
  gap: 12px;
}

.action-buttons-vertical {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tender-title {
  font-size: 28px;
  font-weight: 700;
  color: var(--text-1);
  margin: 0 0 16px;
  line-height: 1.4;
}

.tender-code {
  font-size: 14px;
  color: var(--text-2);
  margin-bottom: 24px;
  padding: 12px 16px;
  background: var(--fill-2);
  border-radius: 8px;
}

.code-value {
  color: #667eea;
  font-weight: 500;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 24px;
  padding: 24px;
  background: var(--fill-2);
  border-radius: 12px;
  margin-bottom: 24px;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.detail-label {
  font-size: 13px;
  color: var(--text-3);
}

.detail-value {
  font-size: 15px;
  color: var(--text-1);
  font-weight: 500;
}

.detail-value.budget {
  color: #18a058;
  font-size: 18px;
}

.detail-value.deadline {
  color: #d03050;
}

.stats-bar {
  display: flex;
  gap: 32px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-2);
}

.tender-content,
.requirements-content {
  font-size: 15px;
  line-height: 1.8;
  color: var(--text-1);
}

.tender-content :deep(p),
.requirements-content :deep(p) {
  margin-bottom: 16px;
}

.tender-content :deep(ul),
.tender-content :deep(ol),
.requirements-content :deep(ul),
.requirements-content :deep(ol) {
  margin-bottom: 16px;
  padding-left: 24px;
}

.tender-content :deep(table),
.requirements-content :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 16px;
}

.tender-content :deep(th),
.tender-content :deep(td),
.requirements-content :deep(th),
.requirements-content :deep(td) {
  border: 1px solid var(--line-color);
  padding: 12px;
  text-align: left;
}

.tender-content :deep(th),
.requirements-content :deep(th) {
  background: var(--fill-2);
  font-weight: 600;
}

.attachment-count {
  font-size: 12px;
  color: var(--text-3);
  font-weight: 400;
  margin-left: 8px;
}

.attachment-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.attachment-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: var(--fill-2);
  border-radius: 8px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.attachment-item:hover {
  background: var(--surface-bg-color);
}

.attachment-icon {
  flex-shrink: 0;
}

.attachment-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.attachment-name {
  font-size: 14px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.attachment-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: var(--text-3);
}

.attachment-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

.notice-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.notice-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--fill-2);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.notice-item:hover {
  background: var(--surface-bg-color);
}

.notice-icon {
  flex-shrink: 0;
}

.notice-content {
  flex: 1;
  display: flex;
  justify-content: space-between;
  align-items: center;
  min-width: 0;
}

.notice-title {
  font-size: 14px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.notice-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.notice-time {
  font-size: 12px;
  color: var(--text-3);
}

.notice-detail-content {
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-1);
}

.related-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.related-item {
  padding: 12px;
  background: var(--fill-2);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.related-item:hover {
  background: var(--surface-bg-color);
}

.related-content {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.related-title {
  font-size: 14px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.related-meta {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: var(--text-3);
}

.publisher-info {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}

.publisher-detail {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.publisher-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.publisher-company {
  font-size: 13px;
  color: var(--text-2);
}

.publisher-stats {
  display: flex;
  justify-content: space-around;
  margin-bottom: 16px;
}

.publisher-stats .stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.publisher-stats .stat-value {
  font-size: 20px;
  font-weight: 700;
  color: #667eea;
}

.publisher-stats .stat-label {
  font-size: 12px;
  color: var(--text-3);
}

.contact-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.contact-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-2);
}

.tips-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tips-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-2);
}
</style>

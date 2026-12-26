import type { ModuleAiNativeConfig } from '../moduleEntry';

/**
 * 信息门户（/info/portal）AI 原生语义入口配置（20261226-chenweihua）。
 * 全部动作走 infoportal.*（真实表 info_article，由 InfoArticleService 承接），
 * 不复用指向 article_info 的旧 info.article.* 口径。
 */
export const infoPortalAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'info-portal',
  uiSchemaId: 'info-portal',
  featureId: 'INFO-PORTAL',
  title: '信息门户',
  classicRoute: '/info/portal',
  classicComponent: 'src/views/info/portal/index.vue',
  routePrefixes: ['/info/portal'],
  intents: [
    {
      id: 'infoportal-article-list',
      label: '浏览门户文章',
      utterance: '查看信息门户文章',
      keywords: ['门户文章', '信息门户', '文章列表', '公告列表'],
      action: 'infoportal.article.list',
      description: '按关键词、栏目等条件分页查询信息门户文章（queryType=portal）。',
      riskLevel: 0,
      inputs: [
        { name: 'keyword', label: '标题关键词', placeholder: '可空，如：通知' },
        { name: 'columnId', label: '栏目 ID', placeholder: '可空' },
        { name: 'pageNo', label: '页码', numeric: true, placeholder: '默认 1' },
        { name: 'pageSize', label: '每页条数', numeric: true, placeholder: '默认 20，上限 100' }
      ],
      resultHint: 'list'
    },
    {
      id: 'infoportal-article-detail',
      label: '查看文章详情',
      utterance: '查看门户文章详情',
      keywords: ['文章详情', '查看文章'],
      action: 'infoportal.article.detail',
      description: '按文章 ID 查看门户文章详情（按当前用户可见范围返回）。',
      riskLevel: 0,
      inputs: [{ name: 'id', label: '文章 ID', required: true, numeric: true, placeholder: '数字文章 ID' }],
      resultHint: 'detail'
    },
    {
      id: 'infoportal-article-publish',
      label: '发布门户文章',
      utterance: '发布一篇门户文章',
      keywords: ['发布文章', '发布门户文章', '投稿'],
      action: 'infoportal.article.publish',
      description: '以当前用户身份发布信息门户文章（L2 写操作，提交后由网关生成确认单）。',
      riskLevel: 2,
      inputs: [
        { name: 'articleTitle', label: '文章标题', required: true, placeholder: '不超过 200 字' },
        { name: 'articleContent', label: '文章正文', required: true, placeholder: '正文内容（服务端安全清洗）' },
        { name: 'columnId', label: '栏目 ID', placeholder: '可空' },
        {
          name: 'needAudit',
          label: '发布方式',
          options: [
            { label: '按领域默认', value: '' },
            { label: '直接发布', value: '0' },
            { label: '提交审核', value: '1' }
          ]
        }
      ],
      resultHint: 'detail'
    }
  ]
};

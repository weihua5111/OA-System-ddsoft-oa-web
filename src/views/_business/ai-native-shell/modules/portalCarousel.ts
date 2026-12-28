import type { ModuleAiNativeConfig } from '../moduleEntry';

const CAROUSEL_STATUS_OPTIONS = [
  { label: '禁用', value: '0' },
  { label: '启用', value: '1' }
];

const CAROUSEL_STYLE_OPTIONS = [
  { label: '通栏轮播', value: '1' },
  { label: '多图网格', value: '2' },
  { label: '普通轮播', value: '3' },
  { label: '图文网格', value: '4' }
];

const CAROUSEL_OPEN_MODE_OPTIONS = [
  { label: '当前页打开', value: 'current' },
  { label: '新窗口打开', value: 'new' }
];

/**
 * 轮播图管理（/portal/portal/carousel、/carousel/carousel）AI 原生语义入口配置（20261228-FE-ADMIN-MODULES）。
 * 读动作 carousel.list / carousel.detail 对齐 spec/actions/carousel.*.json 入参与输出列（L0），
 * resultColumns 取自后端真实返回 key（CarouselListVO / CarouselVO）；
 * 写动作经抽屉表单 → /action/invoke → 网关确认（L4 双人复核）→ 执行留痕，风险等级对齐 spec/actions
 * （create/update/image.add/image.update/image.sort 为 L2，delete/image.delete 为 L4）。
 */
export const portalCarouselAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'portal-carousel',
  uiSchemaId: 'portal-carousel',
  featureId: 'PORTAL-CAROUSEL',
  title: '轮播图管理',
  classicRoute: '/portal/portal/carousel',
  classicComponent: 'src/views/_business/portal/portal/carousel/index.vue',
  routePrefixes: ['/portal/portal/carousel', '/carousel'],
  intents: [
    {
      id: 'carousel-list',
      label: '查询轮播图',
      utterance: '查询轮播图列表',
      keywords: ['轮播图列表', '查询轮播图', '轮播图查询', '轮播图'],
      action: 'carousel.list',
      description: '按名称/状态只读查询当前租户轮播图列表（含图片数量）。',
      riskLevel: 0,
      inputs: [
        { name: 'name', label: '轮播图名称', placeholder: '可空，如：首页宣传' },
        { name: 'status', label: '轮播图状态', options: CAROUSEL_STATUS_OPTIONS }
      ],
      resultHint: 'list',
      resultColumns: ['name', 'styleId', 'status', 'sortOrder', 'imageCount']
    },
    {
      id: 'carousel-detail',
      label: '查看轮播图详情',
      utterance: '查看指定轮播图详情',
      keywords: ['轮播图详情', '轮播详情'],
      action: 'carousel.detail',
      description: '按轮播图 ID 只读查看轮播图详情。',
      riskLevel: 0,
      inputs: [{ name: 'id', label: '轮播图 ID', required: true, placeholder: '轮播图 ID' }],
      resultHint: 'detail',
      resultColumns: [
        'name',
        'styleId',
        'gridColumns',
        'autoPlay',
        'displayTime',
        'transitionSpeed',
        'status',
        'imageCount'
      ]
    },
    {
      id: 'carousel-create',
      label: '新增轮播图',
      utterance: '新增一个轮播图',
      keywords: ['新增轮播图', '创建轮播图', '添加轮播图'],
      action: 'carousel.create',
      description: '新增轮播图（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'name', label: '轮播图名称', required: true, placeholder: '必填，轮播图名称' },
        { name: 'styleId', label: '样式', required: true, options: CAROUSEL_STYLE_OPTIONS },
        { name: 'gridColumns', label: '网格列数', numeric: true, placeholder: '可空，样式 2/4 使用' },
        { name: 'autoPlay', label: '是否自动播放', boolean: true },
        { name: 'displayTime', label: '显示时间（毫秒）', numeric: true, placeholder: '可空，必须大于 0' },
        { name: 'transitionSpeed', label: '切换速度（秒）', placeholder: '可空，如 0.5' },
        { name: 'remark', label: '备注', placeholder: '可空' }
      ]
    },
    {
      id: 'carousel-update',
      label: '编辑轮播图',
      utterance: '编辑轮播图信息',
      keywords: ['编辑轮播图', '修改轮播图', '更新轮播图'],
      action: 'carousel.update',
      description: '编辑轮播图信息（L2 写操作，未填字段保持现值，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'id', label: '轮播图 ID', required: true, placeholder: '必填，轮播图 ID' },
        { name: 'name', label: '轮播图名称', placeholder: '可空' },
        { name: 'styleId', label: '样式', options: CAROUSEL_STYLE_OPTIONS },
        { name: 'gridColumns', label: '网格列数', numeric: true, placeholder: '可空，样式 2/4 使用' },
        { name: 'autoPlay', label: '是否自动播放', boolean: true },
        { name: 'displayTime', label: '显示时间（毫秒）', numeric: true, placeholder: '可空，必须大于 0' },
        { name: 'transitionSpeed', label: '切换速度（秒）', placeholder: '可空，如 0.5' },
        { name: 'status', label: '状态', options: CAROUSEL_STATUS_OPTIONS },
        { name: 'remark', label: '备注', placeholder: '可空' }
      ]
    },
    {
      id: 'carousel-delete',
      label: '删除轮播图',
      utterance: '删除指定轮播图',
      keywords: ['删除轮播图', '移除轮播图'],
      action: 'carousel.delete',
      description: '删除轮播图（L4 高风险写操作，后端契约 agent_allowed=false 且需双人复核，回经典页人工办理）。',
      riskLevel: 4,
      handoffOnly: true,
      handoffReason:
        'L4 高风险删除动作，后端契约 agent_allowed=false 且要求双人复核，请前往经典页面核对影响范围后人工办理。',
      inputs: [{ name: 'id', label: '轮播图 ID', required: true, placeholder: '必填，轮播图 ID' }]
    },
    {
      id: 'carousel-image-add',
      label: '添加轮播图片',
      utterance: '给轮播图添加图片',
      keywords: ['添加轮播图片', '新增轮播图片'],
      action: 'carousel.image.add',
      description: '给轮播图添加图片及跳转链接（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'carouselId', label: '轮播图 ID', required: true, placeholder: '必填，轮播图 ID' },
        { name: 'imageUrl', label: '图片地址', required: true, placeholder: '必填，附件 fileHref 或 URL' },
        { name: 'description', label: '图片描述', placeholder: '可空' },
        { name: 'showDescription', label: '是否显示描述', boolean: true },
        { name: 'linkUrl', label: '跳转链接', placeholder: '可空' },
        { name: 'openMode', label: '打开方式', options: CAROUSEL_OPEN_MODE_OPTIONS },
        { name: 'sortOrder', label: '排序号', numeric: true, placeholder: '可空，数字' }
      ]
    },
    {
      id: 'carousel-image-update',
      label: '编辑轮播图片',
      utterance: '编辑轮播图片信息',
      keywords: ['编辑轮播图片', '修改轮播图片'],
      action: 'carousel.image.update',
      description: '编辑轮播图片信息（L2 写操作，未填字段保持现值，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'id', label: '图片 ID', required: true, placeholder: '必填，图片 ID' },
        { name: 'imageUrl', label: '图片地址', placeholder: '可空' },
        { name: 'description', label: '图片描述', placeholder: '可空' },
        { name: 'showDescription', label: '是否显示描述', boolean: true },
        { name: 'linkUrl', label: '跳转链接', placeholder: '可空' },
        { name: 'openMode', label: '打开方式', options: CAROUSEL_OPEN_MODE_OPTIONS },
        { name: 'sortOrder', label: '排序号', numeric: true, placeholder: '可空，数字' },
        { name: 'status', label: '状态', options: CAROUSEL_STATUS_OPTIONS }
      ]
    },
    {
      id: 'carousel-image-delete',
      label: '删除轮播图片',
      utterance: '删除指定轮播图片',
      keywords: ['删除轮播图片', '移除轮播图片'],
      action: 'carousel.image.delete',
      description: '删除轮播图片（L4 高风险写操作，后端契约 agent_allowed=false 且需双人复核，回经典页人工办理）。',
      riskLevel: 4,
      handoffOnly: true,
      handoffReason:
        'L4 高风险删除动作，后端契约 agent_allowed=false 且要求双人复核，请前往经典页面核对影响范围后人工办理。',
      inputs: [{ name: 'id', label: '图片 ID', required: true, placeholder: '必填，图片 ID' }]
    },
    {
      id: 'carousel-image-sort',
      label: '调整轮播图片排序',
      utterance: '调整轮播图片顺序',
      keywords: ['轮播图片排序', '图片排序', '轮播排序'],
      action: 'carousel.image.sort',
      description: '调整轮播图片展示顺序（L2 写操作，经网关确认后执行并留痕）。',
      riskLevel: 2,
      inputs: [
        { name: 'carouselId', label: '轮播图 ID', required: true, placeholder: '必填，轮播图 ID' },
        {
          name: 'imageIds',
          label: '图片 ID 顺序列表',
          required: true,
          json: true,
          placeholder: '必填，按目标顺序的 JSON 数组，如 [1,2,3]'
        }
      ]
    }
  ]
};

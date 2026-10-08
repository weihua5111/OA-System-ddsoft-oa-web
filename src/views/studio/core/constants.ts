/**
 * 20260916-chenweihua
 * 算法与交互阈值常量。所有数值门限集中在此，业务代码里不得再出现魔法数字。
 *
 * 依赖：无
 * 被依赖：core/align.ts、core/snap.ts、core/spacing.ts、engine/、composables/
 * 约束：带 _SCREEN 后缀的值是「屏幕像素」，使用时必须除以当前 zoom 换算到世界坐标；
 *       带 _WORLD 后缀的值已经是世界坐标，不要再做换算（这是最容易出错的一处）。
 */

// ============================================================
// 视图与缩放（文档 02 §2.3 ViewState）
// ============================================================

/** 最小缩放比。低于此值画布已无参考意义，继续缩小只会让用户迷失位置 */
export const MIN_ZOOM = 0.02;
/** 最大缩放比。与 Figma 上限一致，再放大是像素级检查之外的需求 */
export const MAX_ZOOM = 64;
/** 缩放档位步进倍率：Ctrl+滚轮与快捷键共用，保证两种操作落到同一档位 */
export const ZOOM_STEP = 1.2;
/** 默认画布逻辑尺寸。与后端新建项目时创建首页的尺寸保持一致 */
export const DEFAULT_CANVAS_WIDTH = 1440;
export const DEFAULT_CANVAS_HEIGHT = 900;
/** 画布逻辑尺寸下限：再小没有排版意义，也容易把节点挤出边界约束 */
export const MIN_CANVAS_SIZE = 64;
/** 画布逻辑尺寸上限：过大拖累 world 层与缩略图，与常见设计工具同级 */
export const MAX_CANVAS_SIZE = 8192;
/** 底栏缩放读数滚轮步进（百分点）。1% 方便精确到 100% */
export const ZOOM_PERCENT_WHEEL_STEP = 1;
/** Shift+滚轮粗调步进（百分点） */
export const ZOOM_PERCENT_WHEEL_STEP_FAST = 10;

// ============================================================
// 对齐与吸附（文档 09 §2.5、§3.2）
// ============================================================

/**
 * 参考线吸附阈值（屏幕像素）。
 * 用屏幕像素而非世界坐标：缩放到 800% 时 6 世界像素只有 0.75 屏幕像素，根本吸不住；
 * 缩到 5% 时 6 世界像素有 120 屏幕像素，会把远处的对象也吸过来。
 * 因此阈值必须随 zoom 换算，换算后统一为 6 / zoom（世界坐标）。
 */
export const SNAP_THRESHOLD_SCREEN = 6;
/**
 * 吸附释放阈值（屏幕像素）：已吸附的对象要拖到超出此值才松开。
 *
 * 必须大于 SNAP_THRESHOLD_SCREEN：两者构成滞回带 —— 跨进 6 吸上、跨出 10 才松开。
 * 阈值相同时，停在阈值附近的微小抖动会让对象反复吸上又滑开（视觉抖动）。
 * 取 10（与进入阈值 6 约 1.67 倍）参照 design 的 snapPolicy（app/snapPolicy.ts:11-15）。
 * 20261006-chenweihua
 */
export const SNAP_RELEASE_SCREEN = 10;
/** 近乎等高/等宽：屏幕像素阈值，再除以 zoom 换世界单位。20260922-chenweihua */
export const SIZE_MATCH_THRESHOLD_SCREEN = 3;
/** 网格吸附阈值（屏幕像素）。网格与参考线互斥，见 core/snap.ts */
export const GRID_SNAP_THRESHOLD_SCREEN = 4;
/** 网格默认间距（世界坐标），用户可在偏好中改 */
export const GRID_DEFAULT_SIZE = 8;

/**
 * 参考线候选裁剪范围：以被拖对象包围盒为中心向外扩展「视口尺寸 × 该倍率」。
 * 依据：对齐只在双方都可见时才有意义，远处对象对齐了用户也看不到，
 * 反而会造成「为什么吸住了」的困惑（文档 09 §2.3）。
 */
export const GUIDE_CANDIDATE_PAD_RATIO = 1.5;
/** 视口内对象数超过该值时才启用候选裁剪，避免小文档白跑一次空间索引查询 */
export const GUIDE_CANDIDATE_TRIM_THRESHOLD = 400;

/**
 * 参考线分组判定的浮点容差（世界坐标 px）。
 * 「两条对齐的距离相等」在浮点运算里几乎永不成立，必须按容差判定，
 * 否则同轴多线会退化成只画一条 —— 这正是 es-drager 内置参考线的毛病。
 */
export const GUIDE_EPSILON = 0.01;
/** 等间距判定容差（世界坐标，单位 px）。0.5 与 Figma 观感一致 */
export const GAP_TOLERANCE = 0.5;
/** 等间距标记的显示阈值：小于该值的间距不显示，避免元素挨太近时标记糊成一团 */
export const GAP_MIN_DISPLAY = 2;
/** 等间距 L2 邻域检测的邻居上限，超过则只做 L1 局部检测（文档 09 §3.2） */
export const GAP_NEIGHBOR_LIMIT = 50;

/**
 * 对齐 / 分布回写的位移容差（世界坐标 px）。
 *
 * 小于该值的位移不回写：浮点运算下「本来就在目标位置」的对象会算出 1e-13 级的偏移，
 * 把它写回去等于凭空制造一次改动，会让自动保存一直认为文档是脏的。
 */
export const ARRANGE_EPSILON = 0.01;

/** 旋转手势的吸附步长（度）。按住 Shift 时按该步长吸附 */
export const ROTATE_SNAP_STEP = 15;
/** 拖拽起手阈值（屏幕像素）。小于该位移视为点击而非拖拽，避免误触发历史记录 */
export const DRAG_START_THRESHOLD = 3;
/** 选择手柄的命中容差（屏幕像素），比视觉尺寸略大以便点中 */
export const HANDLE_HIT_TOLERANCE = 4;

// ============================================================
// 矢量与布尔（文档 07 §1.4、§1.5）
// ============================================================

/**
 * 布尔运算的定点放大倍数。
 * clipper-lib 只接受整数坐标，放大 1000 倍后按整数运算，
 * 再除回来可保留 0.001px 精度 —— 远超视觉分辨率，且不会溢出 double 安全整数范围。
 */
export const BOOL_SCALE = 1000;
/** 贝塞尔展平为直线的最大误差（世界坐标 px），仅在布尔运算前使用 */
export const FLATTEN_TOLERANCE = 0.2;
/** 路径点数超过该值时把布尔运算转入 Web Worker，避免阻塞主线程（文档 07 §1.5） */
export const BOOL_WORKER_POINT_LIMIT = 5000;
/** 共线点合并的夹角容差（度），布尔结果出口调用一次以压缩节点数 */
export const COLLINEAR_ANGLE_TOLERANCE = 0.5;
/** 路径锚点的最小间距（世界坐标 px），防止用户把两个锚点叠在一起产生退化段 */
export const ANCHOR_MIN_DISTANCE = 0.5;

// ============================================================
// 持久化与容量（文档 02 §6.1、文档 05 P1-M5-11）
// ============================================================

/**
 * 自动保存防抖时长。
 * 取 900ms：低于此值会在连续拖动中频繁触发序列化，高于 1s 则用户关页面前可能丢改动。
 * 另外在 visibilitychange 隐藏时无条件 flush 一次，兜住"关页面"这一路径。
 */
export const AUTOSAVE_DEBOUNCE_MS = 900;
/** 版本历史保留条数上限，超出后按时间淘汰最旧的 */
export const VERSION_KEEP_COUNT = 30;
/** 单页 content 的字符数上限。与后端 StudioPageApplicationService 的校验保持一致 */
export const MAX_CONTENT_CHARS = 1_400_000;
/** 列表缩略图的目标宽度（px），按此宽度等比缩放后存 dataURL */
export const THUMBNAIL_WIDTH = 320;

// ============================================================
// 性能预算（文档 09 §5.1）
// ============================================================

/** 60fps 下单帧预算（ms）。新增每帧任务时以此为上限自查 */
export const FRAME_BUDGET_MS = 16.67;
/** 拖拽中每帧最多重建一次覆盖层，超过则跳过绘制只更新数据 */
export const OVERLAY_MAX_REPAINT_PER_FRAME = 1;
/** 视口裁剪的预加载边距（屏幕像素），滚动/平移时提前挂载即将进入视口的节点 */
export const VIEWPORT_CULL_MARGIN = 200;
/** 超过该节点数时启用视口裁剪；小文档全量挂载反而更快（省去每帧求交） */
export const VIEWPORT_CULL_THRESHOLD = 300;
/**
 * 页面组件数 ≥ 此值时序列化 JSON.stringify 走 Worker（D19.15）。20260923-chenweihua（P2-T38-01）
 *
 * ⚠️ 20261007 停用（chenweihua）：量尺按真实桶载荷实测，Worker 路径要在主线程先付一次
 * 整页深拷贝（6.7 ms）再等 64.5 ms 往返，而主线程直接 stringify 只有 9.3 ms ——
 * 阻塞没变小、墙上多 55 ms（`20261006-Studio性能与架构优化方案.md` §7.8 三）。
 * `serializePageAsync` 已改为一律主线程，本常量**不再有运行时消费者**。
 * 保留的原因只有一个：它是 `core/perf/budget.ts` 成本模型 `serializeWorkerThreshold`
 * 的既有值锚点（单测断言两者逐字相等，用于守住「成本模型不改变运行时行为」）。
 */
export const SERIALIZE_WORKER_THRESHOLD = 500;

/**
 * 空间索引的网格边长（世界坐标 px）。
 *
 * 取 256：多数组件在 100~300 之间，这个粒度下每个格子通常只落几个对象，
 * 查询时命中的格子数少；格子再小会让跨格对象频繁重复登记，反而更慢。
 */
export const SPATIAL_CELL_SIZE = 256;

/** 框选区域小于该值（屏幕像素）时视为点击，用于清空选中而不是圈选 */
export const MARQUEE_MIN_SIZE_SCREEN = 4;

// ============================================================
// 键盘微移（文档 04 §1、Figma nudge）
// ============================================================

/** 方向键微调步长（世界 px） */
export const MOVE_STEP = 1;
/** Shift + 方向键大步长（世界 px） */
export const MOVE_STEP_FAST = 10;

// ============================================================
// 撤销 / 重做（文档 14、文档 12 L8）
// ============================================================

/** 历史栈最大步数。与文档 03 §12.1 / 12 L8 双预算之一对齐 */
export const HISTORY_MAX_STEPS = 80;
/** 历史栈最大估算字节（UTF-16）。超出时从最旧条目裁起 */
export const HISTORY_MAX_BYTES = 24 * 1024 * 1024;
/**
 * 同类连续操作合并窗口（ms）。
 * 属性滑条连拖应合成一步；手势类（拖拽 end）本身只入栈一次，不依赖此窗口。
 */
export const HISTORY_MERGE_WINDOW_MS = 800;

// ============================================================
// 面板布局（文档 10 §6.16 / 11 §7.16 18.17–18.18）
// ============================================================

/** 左右内容区默认宽度（不含左栏 rail）。对齐旧版 design 素材面板 300px（Label 50px + Menu 300px）。20261008-chenweihua */
export const PANEL_WIDTH_DEFAULT = 300;
/** 左面板内容区可拖宽度下限 */
export const PANEL_WIDTH_LEFT_MIN = 200;
/** 左面板内容区可拖宽度上限 */
export const PANEL_WIDTH_LEFT_MAX = 320;
/** 右面板可拖宽度下限（属性控件单行排布） */
export const PANEL_WIDTH_RIGHT_MIN = 280;
/** 右面板可拖宽度上限 */
export const PANEL_WIDTH_RIGHT_MAX = 360;
/** 浮动面板默认顶边距（避开顶栏） */
export const PANEL_FLOAT_DEFAULT_TOP = 56;
/** 浮动面板贴边安全距 */
export const PANEL_FLOAT_EDGE_PAD = 8;

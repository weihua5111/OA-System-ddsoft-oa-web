/**
 * 业务容器 Fabric.js 扩展
 * @description 高性能设计，支持:
 * 1. 使用缓存渲染减少重复
 * 2. 懒加载业务数据
 * 3. 最小化属性监听
 */
import { toRaw } from 'vue';
import type { RectProps, SerializedRectProps, TClassProperties } from 'fabric';
import { Rect, classRegistry } from 'fabric';
import type { BorderRadiusConfig, BusinessContainerData, MenuItem } from '@/views/design/types/businessContainer';
import { createBusinessContainerData } from '@/views/design/types/businessContainer';
// 20260109-陈伟华-导入菜单API
import { getMenuData } from '@/views/design/api/design';

// 业务容器属性接口
export interface BusinessContainerProps extends RectProps {
  // 业务容器特有属性
  businessContainerData?: BusinessContainerData;
  // 是否显示工具栏
  showToolbar?: boolean;
}

// 序列化属性接口
export interface SerializedBusinessContainerProps extends SerializedRectProps {
  businessContainerData: BusinessContainerData;
}

// 需要额外序列化的属性
const businessContainerDefaultValues: Partial<TClassProperties<BusinessContainer>> = {
  showToolbar: false
};

export class BusinessContainer extends Rect {
  // 业务容器数据
  declare businessContainerData: BusinessContainerData;
  // 是否显示工具栏
  declare showToolbar: boolean;

  // 静态属性
  static type = 'BusinessContainer';
  static ownDefaults = businessContainerDefaultValues;

  // 图标缓存
  private _titleIconImage: HTMLImageElement | null = null;
  private _moreIconImage: HTMLImageElement | null = null;
  private _lastTitleIconUrl: string = '';
  private _lastMoreIconUrl: string = '';

  // Logo图片缓存
  private _logoImage: HTMLImageElement | null = null;
  private _lastLogoUrl: string = '';

  // 轮播图片缓存
  private _carouselImages: Map<string, HTMLImageElement> = new Map();
  private _currentCarouselIndex: number = 0;
  private _carouselLoadingUrls: Set<string> = new Set();

  // 20260109-陈伟华-菜单数据缓存
  private _menuDataCache: MenuItem[] = [];
  private _menuNameCache: string = ''; // 20260109-陈伟华-菜单名称缓存
  private _lastMenuId: string = '';
  private _menuLoading: boolean = false;

  // 20260321-陈伟华-性能优化：特定重复渲染标记，避免配置更新时多次调用 requestRenderAll()
  // 引入待渲染标记，在 microtask 中统一渲染一次，减少重复渲染
  private _pendingRender: boolean = false;

  // 20260321-陈伟华-性能优化：特定重复渲染调度方法，合并同一事件循环中的多次渲染请求
  private _scheduleRender(): void {
    if (this._pendingRender || !this.canvas) return;
    this._pendingRender = true;
    Promise.resolve().then(() => {
      this.canvas?.requestRenderAll();
      this._pendingRender = false;
    });
  }

  constructor(options: Partial<BusinessContainerProps> = {}) {
    // 设置默认值
    // 2026-09-14 chenweihua：先展开 options，再强制透明 fill / 关缓存，避免创建参数把蓝底盖回来
    // 20260915-chenweihua-Fabric6 type 只读，options 带 type 会打 "Setting type has no effect"
    const { type: _ignoredType, ...safeOptions } = (options || {}) as Record<string, unknown>;
    const defaultOptions: Partial<BusinessContainerProps> = {
      width: 300,
      height: 200,
      stroke: '',
      strokeWidth: 0,
      rx: 0,
      ry: 0,
      originX: 'center',
      originY: 'center',
      ...(safeOptions as Partial<BusinessContainerProps>),
      fill: 'rgba(0,0,0,0)',
      objectCaching: false
    };

    super(defaultOptions);

    // 2026-09-14 chenweihua：内容走 Overlay，canvas 底必须永久透明；禁止 objectCaching。
    // 全局 ownDefaults.objectCaching=true 会经 options 盖掉 false，移动时脏缓存位图错位即呈「大三角」，
    // 拉角会 invalidate 缓存所以三角消失——根因在此。
    this.objectCaching = false;
    this.fill = 'rgba(0,0,0,0)' as any;
    this.backgroundColor = '' as any;

    // 2026-09-14 chenweihua：强制 fill 只读透明。旁路直接写 this.fill='#409eff' 也会被挡掉，杜绝蓝底三角。
    try {
      Object.defineProperty(this, 'fill', {
        configurable: true,
        enumerable: true,
        get: () => 'rgba(0,0,0,0)',
        set: () => {
          /* ignore non-transparent fills */
        }
      });
    } catch {
      this.fill = 'rgba(0,0,0,0)' as any;
    }

    // 遮罩 Fabric.js 反序列化时设置 type 的问题；顺带拦截 fill / caching
    const originalSet = this.set.bind(this);
    this.set = ((key: any, value?: any, options?: any) => {
      if (key === 'type' || (key && (key as any).type === 'type')) return this;
      if (key === 'fill') {
        value = 'rgba(0,0,0,0)';
      } else if (key === 'objectCaching') {
        value = false;
      } else if (key && typeof key === 'object' && !Array.isArray(key)) {
        const patch = { ...(key as Record<string, unknown>) };
        if ('fill' in patch) patch.fill = 'rgba(0,0,0,0)';
        if ('objectCaching' in patch) patch.objectCaching = false;
        key = patch;
      }
      return originalSet(key, value, options);
    }) as typeof originalSet;

    // 初始化业务容器数据
    this.businessContainerData = options.businessContainerData || createBusinessContainerData();
    this.showToolbar = options.showToolbar || false;

    // 应用圆角
    this._applyBorderRadius();
  }

  /**
   * 应用圆角设置
   * @description 性能优化：只在圆角变化时调用
   */
  private _applyBorderRadius(): void {
    const { borderRadius } = this.businessContainerData;
    if (borderRadius.linked) {
      // 统一圆角
      this.rx = borderRadius.topLeft;
      this.ry = borderRadius.topLeft;
    } else {
      // 独立圆角时使用最大圆角（Fabric.js Rect 只支持统一圆角）
      // 若需四角独立圆角，需要使用 Path 绘制
      const maxRadius = Math.max(
        borderRadius.topLeft,
        borderRadius.topRight,
        borderRadius.bottomLeft,
        borderRadius.bottomRight
      );
      this.rx = maxRadius;
      this.ry = maxRadius;
    }
  }

  /**
   * 更新圆角配置
   */
  updateBorderRadius(config: Partial<BorderRadiusConfig>): void {
    Object.assign(this.businessContainerData.borderRadius, config);
    this._applyBorderRadius();
    this.dirty = true;
    // 20260321-陈伟华-性能优化：使用 _scheduleRender() 替代直接调用 requestRenderAll()，合并同一事件循环中的多次渲染请求
    this._scheduleRender();
  }

  /**
   * 设置统一圆角值
   */
  setUniformRadius(value: number): void {
    const { borderRadius } = this.businessContainerData;
    borderRadius.topLeft = value;
    borderRadius.topRight = value;
    borderRadius.bottomLeft = value;
    borderRadius.bottomRight = value;
    borderRadius.linked = true;
    this._applyBorderRadius();
    this.dirty = true;
    // 20260321-陈伟华-性能优化：使用 _scheduleRender() 替代直接调用 requestRenderAll()，合并同一事件循环中的多次渲染请求
    this._scheduleRender();
  }

  /**
   * 获取标题栏高度（配置值，不受缩放影响）
   */
  getTitleBarHeight(): number {
    const { titleConfig } = this.businessContainerData;
    if (!titleConfig.enabled) return 0;
    return titleConfig.height.mode === 'default' ? 41 : titleConfig.height.value;
  }

  /**
   * 20260109-陈伟华-加载菜单数据
   * 根据menuId从后端获取菜单数据并缓存
   */
  private async _loadMenuData(): Promise<void> {
    const menuId = this.businessContainerData.businessConfig.menuConfig?.menuId;

    // 如果menuId没变，不需要重新加载
    if (menuId === this._lastMenuId && this._menuDataCache.length > 0) {
      return;
    }

    // 如果没有menuId，清空缓存
    if (!menuId) {
      this._menuDataCache = [];
      this._lastMenuId = '';
      return;
    }

    // 如果正在加载，不重复请求
    if (this._menuLoading) {
      return;
    }

    this._menuLoading = true;
    this._lastMenuId = menuId;

    try {
      const res: any = await getMenuData(menuId);
      const data = res.data || res;
      if ((data.code === '0' || data.code === 0) && data.data) {
        this._menuDataCache = this._transformMenuData(data.data);
        // 触发重绘
        this.dirty = true;
        // 20260321-陈伟华-性能优化：使用 _scheduleRender() 替代直接调用 requestRenderAll()，合并同一事件循环中的多次渲染请求
        this._scheduleRender();
      } else {
        this._menuDataCache = [];
      }
    } catch (err) {
      console.error('加载菜单数据异常:', err);
      this._menuDataCache = [];
    } finally {
      this._menuLoading = false;
    }
  }

  /**
   * 20260109-陈伟华-转换后台菜单数据格式
   * 参考 RuoYi 项目 的 refactorMenuList 函数实现
   */
  private _transformMenuData(data: any[]): MenuItem[] {
    if (!Array.isArray(data)) return [];

    const result: MenuItem[] = [];
    data.forEach((item: any) => {
      // 20260109-陈伟华-只显示 isShow 为 1、null 或 undefined 的菜单项
      if (['1', null, undefined].includes(item.isShow)) {
        // 20260109-陈伟华-图标处理：根据 structure 字段决定是否显示图标
        // structure: 0=文字（不显示图标）, 1=图片, 2=图片和文字
        // 如果 structure 为 0 则不显示图标，其他情况（1、2、null、undefined）都显示
        let iconValue = '';
        let selectedIconValue = '';
        const structure = item.structure;

        // 20260109-陈伟华-如果 structure 为 0 或 '0' 时不显示图标
        const hideIcon = structure === 0 || structure === '0';

        if (!hideIcon) {
          // 20260109-陈伟华-处理默认图标 structureValue
          if (item.structureValue) {
            const sv = item.structureValue;
            if (typeof sv === 'string' && sv.trim()) {
              let url = sv.trim();
              // 20260109-陈伟华-如果以 / 开头且不是 /api 开头需要添加 api 前缀
              if (url.startsWith('/') && !url.startsWith('/api')) {
                url = `/api${url}`;
              }
              iconValue = url;
            }
          }

          // 20260109-陈伟华-处理选中图标 selectedIcon
          if (item.selectedIcon) {
            const si = item.selectedIcon;
            if (typeof si === 'string' && si.trim()) {
              let url = si.trim();
              // 20260109-陈伟华-如果以 / 开头且不是 /api 开头需要添加 api 前缀
              if (url.startsWith('/') && !url.startsWith('/api')) {
                url = `/api${url}`;
              }
              selectedIconValue = url;
            }
          }

          // 20260109-陈伟华-如果没有 structureValue，使用 icon 字段（Font Awesome 图标）
          if (!iconValue && item.icon) {
            const rawIcon = item.icon;
            if (rawIcon !== null && rawIcon !== undefined && rawIcon !== '') {
              const iconStr = String(rawIcon).replace(/\s+/g, '').toLowerCase();
              const invalidValues = ['null', 'undefined', 'none', 'empty', ''];
              if (iconStr && !invalidValues.includes(iconStr)) {
                iconValue = String(rawIcon).trim();
              }
            }
          }
        }

        result.push({
          id: item.id || '',
          name: item.name || '',
          icon: iconValue,
          selectedIcon: selectedIconValue,
          url: item.href || item.url || '',
          children: item.children ? this._transformMenuData(item.children) : undefined
        });
      }
    });
    return result;
  }

  /**
   * 20260109-陈伟华-从 structureValue 中提取图标 URL
   * structureValue 可能是多种格式：
   * 1. 简单 URL 字符串（如 /userfiles/1/fly/202501/xxx.png）
   * 2. JSON 数组字符串 [{"url":"xxx"}, ...]
   * 3. 逗号分隔的 URL 字符串
   * 4. 对象数组
   * 5. 文件 ID 数组（如 ['BusiContainerIcon', 'SdcPRMaWVu', 'PRRpGS17K4']），需要转换
   */
  private _extractIconUrl(sv: any): string {
    if (!sv) return '';

    // 20260109-陈伟华-如果是字符串
    if (typeof sv === 'string') {
      const trimmed = sv.trim();

      // 20260109-陈伟华-尝试解析 JSON
      if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
        try {
          const parsed = JSON.parse(trimmed);
          return this._getUrlFromParsed(parsed);
        } catch (e) {
          // 20260109-陈伟华-JSON 解析失败，可能是普通字符串
        }
      }

      // 20260109-陈伟华-检查是否是逗号分隔的 URL
      if (trimmed.includes(',')) {
        const firstUrl = trimmed.split(',')[0].trim();
        if (this._isImageUrl(firstUrl)) {
          return firstUrl;
        }
      }

      // 20260109-陈伟华-检查是否是有效的图片 URL，如果是则返回
      if (this._isImageUrl(trimmed)) {
        return trimmed;
      }

      // 20260109-陈伟华-不是有效 URL，返回空
      return '';
    }

    // 20260109-陈伟华-如果是数组
    if (Array.isArray(sv)) {
      return this._getUrlFromParsed(sv);
    }

    // 20260109-陈伟华-如果是对象
    if (typeof sv === 'object') {
      return this._getUrlFromParsed(sv);
    }

    return '';
  }

  /**
   * 20260109-陈伟华-从解析后的数据中获取 URL
   * 只返回有效的图片 URL，无效的值返回空字符串
   */
  private _getUrlFromParsed(parsed: any): string {
    if (!parsed) return '';

    // 20260109-陈伟华-如果是数组，遍历查找有效的 URL
    if (Array.isArray(parsed)) {
      if (parsed.length === 0) return '';

      // 20260109-陈伟华-遍历数组，查找第一个有效的 URL
      for (const item of parsed) {
        if (typeof item === 'string') {
          // 20260109-陈伟华-检查字符串是否是有效的图片 URL
          if (this._isImageUrl(item)) {
            return item;
          }
        } else if (typeof item === 'object' && item !== null) {
          // 20260109-陈伟华-尝试从对象中提取 URL
          const url = item.url || item.src || item.path || item.href || item.imgUrl || item.imageUrl || '';
          if (url && this._isImageUrl(url)) {
            return url;
          }
        }
      }
      return '';
    }

    // 20260109-陈伟华-如果是对象
    if (typeof parsed === 'object') {
      const url = parsed.url || parsed.src || parsed.path || parsed.href || parsed.imgUrl || parsed.imageUrl || '';
      if (url && this._isImageUrl(url)) {
        return url;
      }
      return '';
    }

    // 20260109-陈伟华-如果是字符串，检查是否是有效 URL
    if (typeof parsed === 'string') {
      if (this._isImageUrl(parsed)) {
        return parsed;
      }
      return '';
    }

    return '';
  }

  /**
   * 20260109-陈伟华-获取菜单数据（同步方法，返回缓存数据）
   * 如果缓存为空，会触发异步加载
   */
  private _getMenuData(): MenuItem[] {
    const menuId = this.businessContainerData.businessConfig.menuConfig?.menuId;

    // 如果 menuId 变了或缓存为空，触发加载
    if (menuId && (menuId !== this._lastMenuId || this._menuDataCache.length === 0)) {
      this._loadMenuData();
    }

    return this._menuDataCache;
  }

  /**
   * 获取内容区域高度
   */
  getContentAreaHeight(): number {
    const totalHeight = this.height || 0;
    const titleHeight = this.getTitleBarHeight();
    return Math.max(0, totalHeight - titleHeight);
  }

  /**
   * 2026-09-14 chenweihua：把 scale/flip/skew 折进宽高，保持几何正交（scale=1、无翻转无错切）。
   * 对照现象：先拉边/角会走本方法，再移动无三角；纯移动若在 transform 已保存后才 bake，
   * 会与 _currentTransform.original 的 scale/width 错位 → AABB 内大三角。
   * 必须在 mouse:down:before（早于 _setupCurrentTransform）调用。
   */
  bakeScaleIntoDimensions(): boolean {
    // 2026-09-14 chenweihua：每次交互都掐掉缓存/蓝底，即使 scale 已是 1
    this.objectCaching = false;
    (this as any)._cacheCanvas = null;
    (this as any)._cacheContext = null;
    this.fill = 'rgba(0,0,0,0)' as any;
    this.dirty = true;

    const sx = this.scaleX || 1;
    const sy = this.scaleY || 1;
    const skewX = (this as any).skewX || 0;
    const skewY = (this as any).skewY || 0;
    const flipX = Boolean(this.flipX);
    const flipY = Boolean(this.flipY);
    const scaleOk = Math.abs(sx - 1) < 1e-6 && Math.abs(sy - 1) < 1e-6;
    const skewOk = Math.abs(skewX) < 1e-6 && Math.abs(skewY) < 1e-6;
    if (scaleOk && skewOk && !flipX && !flipY) {
      return false;
    }
    const w = Math.max(1, Math.abs((this.width || 0) * sx));
    const h = Math.max(1, Math.abs((this.height || 0) * sy));
    this.set({
      width: w,
      height: h,
      scaleX: 1,
      scaleY: 1,
      flipX: false,
      flipY: false,
      skewX: 0,
      skewY: 0,
      originX: 'center',
      originY: 'center',
      fill: 'rgba(0,0,0,0)',
      objectCaching: false
    } as any);
    this.setCoords();
    return true;
  }

  /**
   * 2026-09-14 chenweihua：不再把标题栏扩进 getBoundingRect。
   * 扩进去后选中/移动辅助层按「含标题」外包绘制，标题顶边会露出一条蓝线。
   * 标题点击命中改走 containsPoint。
   */
  getBoundingRect() {
    return super.getBoundingRect();
  }

  /**
   * 2026-09-14 chenweihua：标题画在内容上方，单独纳入命中便于点选标题栏
   */
  containsPoint(point: { x: number; y: number }): boolean {
    if (super.containsPoint(point)) return true;
    const titleHeight = this.getTitleBarHeight();
    if (titleHeight <= 0) return false;
    // 旋转时仍以内容命中为主，避免复杂矩阵误判
    if (this.angle) return false;
    const center = this.getCenterPoint();
    const w = Math.abs(this.getScaledWidth());
    const h = Math.abs(this.getScaledHeight());
    const left = center.x - w / 2;
    const top = center.y - h / 2 - titleHeight;
    return point.x >= left && point.x <= left + w && point.y >= top && point.y <= top + titleHeight;
  }

  /**
   * 2026-09-14 chenweihua：下画布对业务容器「零填色」。
   * 对照：诊断已是 drag + scale=1 + fill 透明仍见大蓝三角 → 色块不是已知 fill/scale 条件能解释的，
   * 可能来自脏缓存/父类绘制旁路。内容一律 HTML Overlay；选中框在 upper canvas，不依赖下画布填色。
   * 2026-09-16 chenweihua：补画 shadow（ElementShadow 已写入对象）；仍绝不实心填色。
   * 2026-09-17 chenweihua：destination-out 挖穿本容器区域，露出下方 HTML Overlay。
   * 意图：Overlay 改到画布下层后，栈序与矩形相同——后画的对象自然盖在布局之上，置于顶层生效。
   */
  render(ctx: CanvasRenderingContext2D): void {
    if (this.isNotVisible()) return;
    const canvas = this.canvas as any;
    if (canvas?.skipOffscreen && !this.group && typeof (this as any).isOnScreen === 'function' && !this.isOnScreen()) {
      return;
    }
    this.objectCaching = false;
    (this as any)._cacheCanvas = null;
    (this as any)._cacheContext = null;

    const hasStroke = Boolean(this.stroke && this.strokeWidth);
    const hasShadow = Boolean(this.shadow);
    const w = this.width || 0;
    const h = this.height || 0;
    if (w <= 0 || h <= 0) {
      this.dirty = false;
      return;
    }

    ctx.save();
    this.transform(ctx);

    // 挖穿内容区+标题栏，露出下层 Overlay；之后绘制的上层对象会画在洞上
    const titleH = typeof this.getTitleBarHeight === 'function' ? this.getTitleBarHeight() : 0;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.rect(-w / 2, -h / 2 - titleH, w, h + titleH);
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.restore();

    if (hasStroke || hasShadow) {
      ctx.beginPath();
      ctx.rect(-w / 2, -h / 2, w, h);

      if (hasShadow && typeof (this as any)._setShadow === 'function') {
        (this as any)._setShadow(ctx);
      }

      if (hasStroke) {
        ctx.strokeStyle = this.stroke as string;
        ctx.lineWidth = this.strokeWidth as number;
        ctx.stroke();
      } else if (hasShadow) {
        ctx.fillStyle = 'rgba(0,0,0,0.002)';
        ctx.fill();
      }

      if (hasShadow && typeof (this as any)._removeShadow === 'function') {
        (this as any)._removeShadow(ctx);
      }
      ctx.beginPath();
    }

    ctx.restore();
    this.dirty = false;
  }

  /**
   * 2026-09-14 chenweihua：绕过 Rect 默认「建路径 + _renderFill(this.fill)」；
   * 并永久关掉缓存，避免移动时用脏 cache 位图画出大三角。
   */
  drawObject(ctx: CanvasRenderingContext2D, forClipping?: boolean, context?: any): void {
    this.objectCaching = false;
    if (forClipping) {
      ctx.save();
      ctx.fillStyle = 'black';
      const w = this.width || 0;
      const h = this.height || 0;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    }
    // 与 render 一致：正常绘制路径不再填任何底色
  }

  /** 2026-09-14 chenweihua：业务容器永不走对象缓存 */
  shouldCache(): boolean {
    return false;
  }

  /** 2026-09-14 chenweihua：禁止走父类 fill 绘制，任何非透明 fill 都不会落画布 */
  _renderFill(_ctx: CanvasRenderingContext2D): void {}

  _renderPaintInOrder(ctx: CanvasRenderingContext2D): void {
    // 2026-09-16 chenweihua：与 render 同：描边 + 阴影；无描边有阴影时用极低透明填充托影
    const hasStroke = Boolean(this.stroke && this.strokeWidth);
    const hasShadow = Boolean(this.shadow);
    if (!hasStroke && !hasShadow) return;

    if (hasShadow && typeof (this as any)._setShadow === 'function') {
      (this as any)._setShadow(ctx);
    }
    if (hasStroke) {
      this._renderStroke(ctx);
    } else {
      const w = this.width || 0;
      const h = this.height || 0;
      ctx.beginPath();
      ctx.rect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = 'rgba(0,0,0,0.002)';
      ctx.fill();
    }
    if (hasShadow && typeof (this as any)._removeShadow === 'function') {
      (this as any)._removeShadow(ctx);
    }
  }

  /**
   * 自定义渲染方法
   * @description 绘制业务容器：标题栏在容器上方
   * 结构：标题栏（在上方）+ 业务容器（高度不变）
   * 最终显示高度 = 标题栏高度 + 容器高度
   */
  /**
   * 2026-09-14 chenweihua：_render 也零绘制（HoverBorders 等会直接调 _render）。
   * 旧 _renderContentArea 即使 fill 透明也会 beginPath 留路径，尺寸徽章误 fill 即整块蓝。
   */
  _render(_ctx: CanvasRenderingContext2D): void {
    // no-op：内容仅 HTML Overlay
  }

  /**
   * 加载轮播图片
   */
  private _loadCarouselImage(url: string): void {
    if (!url || this._carouselImages.has(url) || this._carouselLoadingUrls.has(url)) {
      return;
    }

    this._carouselLoadingUrls.add(url);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      this._carouselImages.set(url, img);
      this._carouselLoadingUrls.delete(url);
      this.dirty = true;
      // 20260321-陈伟华-性能优化：使用 _scheduleRender() 替代直接调用 requestRenderAll()，合并同一事件循环中的多次渲染请求
      this._scheduleRender();
    };
    img.onerror = () => {
      this._carouselLoadingUrls.delete(url);
    };
    img.src = url;
  }

  /**
   * 渲染业务容器内容区域
   * 容器高度不变，位置不变（标题在上方是额外的）
   */
  private _renderContentArea(ctx: CanvasRenderingContext2D, width: number, height: number, _titleHeight: number): void {
    const { borderRadius } = this.businessContainerData;

    // 容器位置保持不变（中心在原点）
    const x = -width / 2;
    const y = -height / 2;

    // 获取圆角
    const topLeftRadius = borderRadius.topLeft || 0;
    const topRightRadius = borderRadius.topRight || 0;
    const bottomLeftRadius = borderRadius.bottomLeft || 0;
    const bottomRightRadius = borderRadius.bottomRight || 0;

    ctx.save();

    // 创建圆角矩形路径（用于裁剪和填充）
    const createRoundedRectPath = () => {
      ctx.beginPath();
      ctx.moveTo(x + topLeftRadius, y);
      ctx.lineTo(x + width - topRightRadius, y);
      if (topRightRadius > 0) {
        ctx.arcTo(x + width, y, x + width, y + topRightRadius, topRightRadius);
      } else {
        ctx.lineTo(x + width, y);
      }
      ctx.lineTo(x + width, y + height - bottomRightRadius);
      if (bottomRightRadius > 0) {
        ctx.arcTo(x + width, y + height, x + width - bottomRightRadius, y + height, bottomRightRadius);
      } else {
        ctx.lineTo(x + width, y + height);
      }
      ctx.lineTo(x + bottomLeftRadius, y + height);
      if (bottomLeftRadius > 0) {
        ctx.arcTo(x, y + height, x, y + height - bottomLeftRadius, bottomLeftRadius);
      } else {
        ctx.lineTo(x, y + height);
      }
      ctx.lineTo(x, y + topLeftRadius);
      if (topLeftRadius > 0) {
        ctx.arcTo(x, y, x + topLeftRadius, y, topLeftRadius);
      }
      ctx.closePath();
    };

    // 2026-09-14 chenweihua：canvas 底必须始终透明。变换中若填白底，在 scale/skew/flip 残留
    // 或 Overlay 矩阵略偏时，AABB 内会露出「左上大三角」；内容一律走 HTML Overlay。
    if (this.fill && this.fill !== 'rgba(0,0,0,0)' && this.fill !== 'transparent') {
      this.fill = 'rgba(0,0,0,0)';
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0)';
    createRoundedRectPath();
    ctx.fill();

    // 根据内容类型渲染不同内容
    // 注意：所有业务内容（轮播图、菜单、应用等）都用 HTML Overlay 层渲染
    // Canvas 层只负责绘制边框、标题栏、背景
    // 参考：docs/业务容器高性能设计文档.md

    // 绘制边框（如有）
    if (this.stroke && this.strokeWidth) {
      ctx.strokeStyle = this.stroke as string;
      ctx.lineWidth = this.strokeWidth;
      createRoundedRectPath();
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * 渲染轮播内容
   * 根据 styleId 渲染不同的样式预设
   * - 样式1：单行轮播（单图 + 底部圆点指示器）
   * - 样式2：多图并排（最大4张图片并排显示）
   * - 样式3：卡片切换（居中图片 + 左右箭头）
   */
  private _renderCarouselContent(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    createClipPath: () => void
  ): void {
    const { carouselConfig } = this.businessContainerData.businessConfig;
    const images = carouselConfig.images || [];
    const styleId = carouselConfig.styleId || '1';

    if (images.length === 0) {
      return;
    }

    // 预加载所有图片
    images.slice(0, 4).forEach(img => {
      if (img.url) {
        this._loadCarouselImage(img.url);
      }
    });

    ctx.save();
    createClipPath();
    ctx.clip();

    // 根据样式渲染不同的样式
    switch (styleId) {
      case '2':
        this._renderCarouselStyle2(ctx, x, y, width, height, images);
        break;
      case '3':
        this._renderCarouselStyle3(ctx, x, y, width, height, images);
        break;
      case '1':
      default:
        this._renderCarouselStyle1(ctx, x, y, width, height, images);
        break;
    }

    ctx.restore();
  }

  /**
   * 样式1：单行轮播 - 单图 + 底部圆点指示器
   */
  private _renderCarouselStyle1(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    images: any[]
  ): void {
    const { carouselConfig } = this.businessContainerData.businessConfig;
    const currentImage = images.find(img => img.id === carouselConfig.selectedImageId) || images[0];

    if (!currentImage || !currentImage.url) return;

    const img = this._carouselImages.get(currentImage.url);
    if (img) {
      // 绘制图片（cover 模式）
      this._drawImageCover(ctx, img, x, y, width, height);

      // 绘制描述文字（如果启用）
      if (currentImage.showDescription && currentImage.description) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(x, y + height - 30, width, 30);
        ctx.fillStyle = '#ffffff';
        ctx.font = '12px Arial';
        ctx.fillText(currentImage.description, x + 16, y + height - 10, width - 32);
      }
    }

    // 绘制底部圆点指示器
    const dotSize = 6;
    const dotSpacing = 12;
    const totalDotsWidth = images.length * dotSize + (images.length - 1) * (dotSpacing - dotSize);
    const dotsStartX = x + (width - totalDotsWidth) / 2;
    const dotsY = y + height - 15;

    for (let i = 0; i < Math.min(images.length, 4); i++) {
      const isActive = images[i].id === (carouselConfig.selectedImageId || images[0].id);
      ctx.fillStyle = isActive ? '#409eff' : '#d9d9d9';
      ctx.beginPath();
      ctx.arc(dotsStartX + i * dotSpacing + dotSize / 2, dotsY, dotSize / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * 样式2：多图并排- 最大4张图片并排显示
   */
  private _renderCarouselStyle2(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    images: any[]
  ): void {
    const gap = 8;
    const padding = 8;
    const displayImages = images.slice(0, 4);
    const itemWidth = (width - padding * 2 - gap * (displayImages.length - 1)) / displayImages.length;
    const itemHeight = height - padding * 2;

    displayImages.forEach((imageData, index) => {
      const itemX = x + padding + index * (itemWidth + gap);
      const itemY = y + padding;

      // 绘制图片背景
      ctx.fillStyle = '#f5f5f5';
      ctx.beginPath();
      ctx.roundRect(itemX, itemY, itemWidth, itemHeight, 4);
      ctx.fill();

      // 绘制图片
      const img = this._carouselImages.get(imageData.url);
      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(itemX, itemY, itemWidth, itemHeight, 4);
        ctx.clip();
        this._drawImageCover(ctx, img, itemX, itemY, itemWidth, itemHeight);
        ctx.restore();

        // 绘制底部文字和描述（检查 showDescription 属性）
        if (imageData.showDescription && imageData.description) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
          ctx.fillRect(itemX, itemY + itemHeight - 24, itemWidth, 24);
          ctx.fillStyle = '#ffffff';
          ctx.font = '10px Arial';
          const text =
            imageData.description.length > 8 ? `${imageData.description.slice(0, 8)}...` : imageData.description;
          ctx.fillText(text, itemX + 4, itemY + itemHeight - 8, itemWidth - 8);
        }
      }

      // 绘制边框阴影效果
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(itemX, itemY, itemWidth, itemHeight, 4);
      ctx.stroke();
    });
  }

  /**
   * 样式3：卡片切换- 居中图片 + 左右箭头
   */
  private _renderCarouselStyle3(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    images: any[]
  ): void {
    const { carouselConfig } = this.businessContainerData.businessConfig;
    const currentImage = images.find(img => img.id === carouselConfig.selectedImageId) || images[0];

    if (!currentImage || !currentImage.url) return;

    // 卡片尺寸（居中，比容器稍小）
    const cardPadding = 20;
    const cardWidth = width - cardPadding * 2;
    const cardHeight = height - 20;
    const cardX = x + cardPadding;
    const cardY = y + 10;
    const cardRadius = 8;

    // 绘制卡片阴影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
    ctx.beginPath();
    ctx.roundRect(cardX + 4, cardY + 4, cardWidth, cardHeight, cardRadius);
    ctx.fill();

    // 绘制卡片背景
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardWidth, cardHeight, cardRadius);
    ctx.fill();

    // 绘制图片
    const img = this._carouselImages.get(currentImage.url);
    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardWidth, cardHeight, cardRadius);
      ctx.clip();
      this._drawImageCover(ctx, img, cardX, cardY, cardWidth, cardHeight);

      // 绘制阴影效果白色
      ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
      ctx.fillRect(cardX, cardY, cardWidth, cardHeight);

      // 绘制描述文字（检查 showDescription 属性）
      if (currentImage.showDescription && currentImage.description) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(currentImage.description, cardX + cardWidth / 2, cardY + cardHeight / 2, cardWidth - 20);
        ctx.textAlign = 'left';
      }

      ctx.restore();
    }

    // 绘制左右箭头按钮（圆形背景 + 箭头图标）
    const btnRadius = 14;
    const arrowY = y + height / 2;
    const leftBtnX = x + 16;
    const rightBtnX = x + width - 16;

    // 左箭头按钮
    // 绘制圆形背景
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(leftBtnX, arrowY, btnRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 绘制左箭头图标
    ctx.strokeStyle = '#666666';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(leftBtnX + 3, arrowY);
    ctx.lineTo(leftBtnX - 4, arrowY);
    ctx.moveTo(leftBtnX - 2, arrowY - 4);
    ctx.lineTo(leftBtnX - 6, arrowY);
    ctx.lineTo(leftBtnX - 2, arrowY + 4);
    ctx.stroke();

    // 右箭头按钮
    // 绘制圆形背景
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(rightBtnX, arrowY, btnRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 绘制右箭头图标
    ctx.strokeStyle = '#666666';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rightBtnX - 3, arrowY);
    ctx.lineTo(rightBtnX + 4, arrowY);
    ctx.moveTo(rightBtnX + 2, arrowY - 4);
    ctx.lineTo(rightBtnX + 6, arrowY);
    ctx.lineTo(rightBtnX + 2, arrowY + 4);
    ctx.stroke();
  }

  /**
   * 绘制图片（cover 模式）
   */
  private _drawImageCover(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    x: number,
    y: number,
    width: number,
    height: number
  ): void {
    const imgRatio = img.width / img.height;
    const containerRatio = width / height;

    let drawHeight;
    let drawWidth;
    let drawX;
    let drawY;

    if (imgRatio > containerRatio) {
      drawHeight = height;
      drawWidth = height * imgRatio;
      drawX = x + (width - drawWidth) / 2;
      drawY = y;
    } else {
      drawWidth = width;
      drawHeight = width / imgRatio;
      drawX = x;
      drawY = y + (height - drawHeight) / 2;
    }

    ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
  }

  /**
   * 加载应用图标
   */
  private _loadAppIcon(url: string): void {
    if (!url || this._carouselImages.has(url) || this._carouselLoadingUrls.has(url)) {
      return;
    }

    this._carouselLoadingUrls.add(url);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      this._carouselImages.set(url, img);
      this._carouselLoadingUrls.delete(url);
      this.dirty = true;
      // 20260321-陈伟华-性能优化：使用 _scheduleRender() 替代直接调用 requestRenderAll()，合并同一事件循环中的多次渲染请求
      this._scheduleRender();
    };
    img.onerror = () => {
      this._carouselLoadingUrls.delete(url);
    };
    img.src = url;
  }

  /**
   * 渲染应用内容
   */
  private _renderAppContent(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    createClipPath: () => void
  ): void {
    const { appConfig } = this.businessContainerData.businessConfig;
    if (!appConfig) return;

    const apps = appConfig.customApps || [];
    const styleId = appConfig.styleId || 'style1';
    const itemsPerRow = appConfig.itemsPerRow || 5;

    // 预加载图标
    apps.forEach(app => {
      if (app.icon) {
        this._loadAppIcon(app.icon);
      }
    });

    ctx.save();
    createClipPath();
    ctx.clip();

    // 绘制灰色背景
    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(x, y, width, height);

    if (apps.length === 0) {
      // 无应用时显示占位
      ctx.fillStyle = '#999';
      ctx.font = '14px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('请配置应用', x + width / 2, y + height / 2);
      ctx.restore();
      return;
    }

    // 获取分类
    const categories = [...new Set(apps.map(app => app.category).filter(Boolean))];

    // 绘制分类标签
    let contentY = y + 12;
    if (categories.length > 0) {
      ctx.font = '14px Arial';
      let tabX = x + 12;
      categories.forEach((cat, idx) => {
        ctx.fillStyle = idx === 0 ? '#409eff' : '#666';
        const text = idx === 0 ? `${cat}(${apps.length})` : cat;
        ctx.fillText(text, tabX, contentY + 7);
        tabX += ctx.measureText(text).width + 20;
      });
      contentY += 30;
    }

    // 根据样式渲染应用
    if (styleId === 'style1') {
      this._renderAppStyle1(ctx, x + 12, contentY, width - 24, height - (contentY - y) - 12, apps, itemsPerRow);
    } else {
      this._renderAppStyle2(ctx, x + 12, contentY, width - 24, height - (contentY - y) - 12, apps, itemsPerRow);
    }

    ctx.restore();
  }

  /**
   * 样式1：图标在上，名称在下
   */
  private _renderAppStyle1(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    apps: any[],
    itemsPerRow: number
  ): void {
    const itemWidth = width / itemsPerRow;
    const iconSize = Math.min(50, itemWidth - 20);
    const itemHeight = iconSize + 30;

    apps.forEach((app, idx) => {
      const col = idx % itemsPerRow;
      const row = Math.floor(idx / itemsPerRow);
      const itemX = x + col * itemWidth + itemWidth / 2;
      const itemY = y + row * itemHeight;

      // 绘制图标
      const iconX = itemX - iconSize / 2;
      const iconY = itemY;

      if (app.icon && this._carouselImages.has(app.icon)) {
        const img = this._carouselImages.get(app.icon)!;
        ctx.save();
        ctx.beginPath();
        ctx.arc(itemX, iconY + iconSize / 2, iconSize / 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, iconX, iconY, iconSize, iconSize);
        ctx.restore();
      } else {
        // 绘制占位圆
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = '#e0e0e0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(itemX, iconY + iconSize / 2, iconSize / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 占位文字
        ctx.fillStyle = '#999';
        ctx.font = '10px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('应用图标', itemX, iconY + iconSize / 2);
      }

      // 绘制名称
      ctx.fillStyle = '#333';
      ctx.font = '12px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const name = app.name || '应用名称';
      const maxWidth = itemWidth - 10;
      const displayName = name.length > 6 ? `${name.slice(0, 5)}...` : name;
      ctx.fillText(displayName, itemX, iconY + iconSize + 8, maxWidth);
    });
  }

  /**
   * 样式2：图标在左，名称和介绍在右
   */
  private _renderAppStyle2(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    apps: any[],
    itemsPerRow: number
  ): void {
    const itemWidth = width / itemsPerRow;
    const itemHeight = 70;
    const iconSize = 40;
    const padding = 10;

    apps.forEach((app, idx) => {
      const col = idx % itemsPerRow;
      const row = Math.floor(idx / itemsPerRow);
      const itemX = x + col * itemWidth;
      const itemY = y + row * (itemHeight + 8);

      // 绘制卡片背景
      ctx.fillStyle = '#fff';
      ctx.shadowColor = 'rgba(0,0,0,0.1)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2;
      this._drawRoundedRect(ctx, itemX, itemY, itemWidth - 8, itemHeight, 8);
      ctx.fill();
      ctx.shadowColor = 'transparent';

      // 绘制图标
      const iconX = itemX + padding;
      const iconY = itemY + (itemHeight - iconSize) / 2;

      if (app.icon && this._carouselImages.has(app.icon)) {
        const img = this._carouselImages.get(app.icon)!;
        ctx.save();
        ctx.beginPath();
        ctx.arc(iconX + iconSize / 2, iconY + iconSize / 2, iconSize / 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, iconX, iconY, iconSize, iconSize);
        ctx.restore();
      } else {
        ctx.fillStyle = '#f5f5f5';
        ctx.strokeStyle = '#e0e0e0';
        ctx.beginPath();
        ctx.arc(iconX + iconSize / 2, iconY + iconSize / 2, iconSize / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#999';
        ctx.font = '10px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('应用图标', iconX + iconSize / 2, iconY + iconSize / 2);
      }

      // 绘制名称
      const textX = iconX + iconSize + 10;
      const textMaxWidth = itemWidth - iconSize - padding * 3 - 8;

      ctx.fillStyle = '#333';
      ctx.font = 'bold 13px Arial';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const name = app.name || '应用名称';
      ctx.fillText(name, textX, itemY + 18, textMaxWidth);

      // 绘制介绍
      ctx.fillStyle = '#999';
      ctx.font = '11px Arial';
      const desc = app.description || '应用介绍';
      const displayDesc = desc.length > 10 ? `${desc.slice(0, 9)}...` : desc;
      ctx.fillText(displayDesc, textX, itemY + 40, textMaxWidth);
    });
  }

  /**
   * 绘制圆角矩形
   */
  private _drawRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.arcTo(x + width, y, x + width, y + radius, radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius);
    ctx.lineTo(x + radius, y + height);
    ctx.arcTo(x, y + height, x, y + height - radius, radius);
    ctx.lineTo(x, y + radius);
    ctx.arcTo(x, y, x + radius, y, radius);
    ctx.closePath();
  }

  /**
   * 渲染菜单内容
   * 高性能优化：使用 Canvas 绘制静态菜单预览
   * 关键：忽略缩放效果，菜单不变当内容不变
   */
  private _renderMenuContent(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    createClipPath: () => void
  ): void {
    const { menuConfig } = this.businessContainerData.businessConfig;
    const layout = menuConfig?.layout || 'left';

    // 获取缩放比例
    const scaleX = this.scaleX || 1;
    const scaleY = this.scaleY || 1;

    // 实际像素尺寸
    const actualWidth = width * scaleX;
    const actualHeight = height * scaleY;

    ctx.save();
    createClipPath();
    ctx.clip();

    // 抵消缩放效果，使菜单保持固定比例不变当
    ctx.scale(1 / scaleX, 1 / scaleY);

    // 计算抵消缩放后的坐标
    const scaledX = x * scaleX;
    const scaledY = y * scaleY;

    if (layout === 'left') {
      this._renderLeftMenuPreview(ctx, scaledX, scaledY, actualWidth, actualHeight);
    } else {
      this._renderTopMenuPreview(ctx, scaledX, scaledY, actualWidth, actualHeight);
    }

    ctx.restore();
  }

  /**
   * 渲染左侧菜单预览
   */
  private _renderLeftMenuPreview(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number
  ): void {
    const { menuConfig } = this.businessContainerData.businessConfig;
    const isCollapsed = menuConfig?.leftMenuConfig?.defaultState === 'collapsed';
    // 菜单宽度填充整个容器
    const menuWidth = width;

    // 绘制菜单背景（使用配置的默认背景色）
    const defaultBg = menuConfig?.defaultBackground;
    if (defaultBg?.mode === 'hidden') {
      ctx.fillStyle = 'transparent';
    } else if (defaultBg?.type === 'gradient') {
      const gradient = ctx.createLinearGradient(
        defaultBg.gradientDirection === 'leftToRight' || defaultBg.gradientDirection === 'rightToLeft'
          ? x
          : x + menuWidth / 2,
        defaultBg.gradientDirection === 'topToBottom' || defaultBg.gradientDirection === 'bottomToTop'
          ? y
          : y + height / 2,
        defaultBg.gradientDirection === 'leftToRight'
          ? x + menuWidth
          : defaultBg.gradientDirection === 'rightToLeft'
            ? x
            : x + menuWidth / 2,
        defaultBg.gradientDirection === 'topToBottom'
          ? y + height
          : defaultBg.gradientDirection === 'bottomToTop'
            ? y
            : y + height / 2
      );
      gradient.addColorStop(0, defaultBg.gradientStart || '#ffffff');
      gradient.addColorStop(1, defaultBg.gradientEnd || '#ffffff');
      ctx.fillStyle = gradient;
    } else {
      ctx.fillStyle = defaultBg?.color || '#ffffff';
    }
    ctx.fillRect(x, y, menuWidth, height);

    // 绘制右侧边框
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + menuWidth, y);
    ctx.lineTo(x + menuWidth, y + height);
    ctx.stroke();

    // 绘制 Logo 区域（只有当 showLogo 为 true 时才显示）
    const showLogo = menuConfig?.showLogo !== false; // 默认显示
    const logoHeight = showLogo ? 56 : 20; // 不显示 logo 时减小高度
    const logoSize = 28;
    const logoPadding = isCollapsed ? (menuWidth - logoSize) / 2 : 14;

    if (showLogo) {
      // 如果有自定义 logo，绘制图片；否则绘制默认图标
      const logoUrl = menuConfig?.logoUrl;
      const logoX = x + logoPadding;
      const logoY = y + (logoHeight - logoSize) / 2;

      if (logoUrl) {
        // 检查缓存
        if (this._lastLogoUrl !== logoUrl) {
          this._lastLogoUrl = logoUrl;
          this._logoImage = null;
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            this._logoImage = img;
            this.dirty = true;
            (this as any)._cacheCanvas = null;
            if (this.canvas) {
              // 20260321-陈伟华-性能优化：使用 _scheduleRender() 替代直接调用 requestRenderAll()
              this._scheduleRender();
            }
          };
          img.src = logoUrl;
        }

        // 如果图片已加载，绘制图片
        if (this._logoImage && this._logoImage.complete) {
          ctx.drawImage(this._logoImage, logoX, logoY, logoSize, logoSize);
        } else {
          // 图片未加载完成时绘制默认图标
          this._drawDefaultLogo(ctx, logoX, logoY, logoSize);
        }
      } else {
        // 绘制默认logo图标
        this._drawDefaultLogo(ctx, logoX, logoY, logoSize);
      }

      if (!isCollapsed) {
        const logoTextColor = menuConfig?.logoTextColor || '#007AFF';
        const logoTextSize = menuConfig?.logoTextSize || 16;
        ctx.fillStyle = logoTextColor;
        ctx.font = `bold ${logoTextSize}px Arial`;
        // 20260109-陈伟华-优先使用 logoText，如果是空则使用 menuName
        const logoText = menuConfig?.logoText || menuConfig?.menuName || '';
        if (logoText) {
          ctx.fillText(logoText, x + 14 + logoSize + 10, y + logoHeight / 2 + 6);
        }
      }

      // 绘制分隔线
      ctx.strokeStyle = '#f0f0f0';
      ctx.beginPath();
      ctx.moveTo(x + 12, y + logoHeight);
      ctx.lineTo(x + menuWidth - 12, y + logoHeight);
      ctx.stroke();
    }

    // 20260109-陈伟华-使用动态菜单数据绘制菜单项
    const menuDataList = this._getMenuData();
    const itemHeight = menuConfig?.menuItemHeight?.mode === 'custom' ? menuConfig.menuItemHeight.value : 40;
    // 子菜单使用相同的高度设置
    const subItemHeight = menuConfig?.menuItemHeight?.mode === 'custom' ? menuConfig.menuItemHeight.value : 36;
    const textStyle = menuConfig?.defaultTextStyle;
    const selectedTextStyle = menuConfig?.selectedTextStyle;
    const fontSize = textStyle?.fontSize || 14;
    const selectedFontSize = selectedTextStyle?.fontSize || fontSize;

    let currentY = y + logoHeight + 8;

    // 遍历所有一级菜单
    for (let i = 0; i < menuDataList.length && currentY < y + height - itemHeight; i++) {
      const menuItem = menuDataList[i];
      const itemY = currentY;
      const hasChildren = menuItem.children && menuItem.children.length > 0;
      const isFirstItem = i === 0; // 第一项展开，但不是选中状态
      // 20260109-陈伟华-检查是否有图标，图标已经在 _transformMenuData 中处理过
      const hasIcon = menuItem.icon && menuItem.icon.length > 0;

      // 20260109-陈伟华-只在有图标时绘制图标
      const iconSize = 18;
      let textStartX = x + 16; // 默认文字起始位置

      if (hasIcon) {
        const iconX = isCollapsed ? x + (menuWidth - iconSize) / 2 : x + 16;
        const iconY = itemY + (itemHeight - iconSize) / 2;

        // 20260109-陈伟华-判断图标类型：图片URL还是 Font Awesome 图标名
        const isImageUrl = this._isImageUrl(menuItem.icon);

        if (isImageUrl) {
          // 图片类型图标
          this._drawMenuIconImage(ctx, menuItem.icon, iconX, iconY, iconSize);
        } else {
          // Font Awesome 类型图标
          const iconCode = this._getFontAwesomeUnicode(menuItem.icon);
          if (iconCode) {
            ctx.save();
            ctx.font = `${iconSize}px "Font Awesome 5 Free", "Font Awesome 5 Brands", FontAwesome`;
            ctx.fillStyle = textStyle?.color || '#333333';
            ctx.textBaseline = 'top';
            ctx.fillText(iconCode, iconX, iconY);
            ctx.restore();
          } else {
            // 如果无法识别图标，绘制一个简单的占位图标
            this._drawSimpleIcon(ctx, iconX, iconY, iconSize, textStyle?.color || '#666666');
          }
        }
        textStartX = x + 44; // 有图标时文字往右移
      }

      // 绘制文字（展开时）
      if (!isCollapsed) {
        // 一级菜单使用默认文字样式（不是选中样式）
        const showDefaultText = textStyle?.mode !== 'hidden';

        if (showDefaultText) {
          ctx.fillStyle = textStyle?.color || '#333333';
          ctx.font = `${fontSize}px Arial`;
          ctx.fillText(menuItem.name, textStartX, itemY + itemHeight / 2 + 5);
        }

        // 绘制展开/收起箭头（使用圆角路径）
        if (hasChildren) {
          ctx.strokeStyle = '#999999';
          ctx.lineWidth = 1.5;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          const arrowX = x + menuWidth - 20;
          const arrowY = itemY + itemHeight / 2;
          ctx.beginPath();
          if (isFirstItem) {
            // 向上箭头（展开状态）
            ctx.moveTo(arrowX - 4, arrowY + 2);
            ctx.lineTo(arrowX, arrowY - 2);
            ctx.lineTo(arrowX + 4, arrowY + 2);
          } else {
            // 向下箭头（收起状态）
            ctx.moveTo(arrowX - 4, arrowY - 2);
            ctx.lineTo(arrowX, arrowY + 2);
            ctx.lineTo(arrowX + 4, arrowY - 2);
          }
          ctx.stroke();
        }
      }

      currentY += itemHeight;

      // 第一项展开时显示子菜单
      if (isFirstItem && hasChildren && !isCollapsed && menuItem.children) {
        for (let j = 0; j < menuItem.children.length && currentY < y + height - subItemHeight; j++) {
          const subItem = menuItem.children[j];
          const subItemY = currentY;
          const isSelectedSub = j === 2; // 第三个子菜单项选中

          // 选中子菜单项
          if (isSelectedSub) {
            // 绘制选中指示条（使用配置的颜色）
            ctx.fillStyle = menuConfig?.selectedIndicatorColor || '#007AFF';
            ctx.fillRect(x, subItemY, 3, subItemHeight);

            // 绘制选中背景
            const selectedBg = menuConfig?.selectedBackground;
            if (selectedBg?.mode !== 'hidden') {
              if (selectedBg?.type === 'gradient') {
                // 渐变背景
                let gradient: CanvasGradient;
                const dir = selectedBg?.gradientDirection || 'leftToRight';

                if (dir === 'leftToRight') {
                  gradient = ctx.createLinearGradient(x, 0, x + menuWidth, 0);
                } else if (dir === 'rightToLeft') {
                  gradient = ctx.createLinearGradient(x + menuWidth, 0, x, 0);
                } else if (dir === 'topToBottom') {
                  gradient = ctx.createLinearGradient(0, subItemY, 0, subItemY + subItemHeight);
                } else {
                  // bottomToTop
                  gradient = ctx.createLinearGradient(0, subItemY + subItemHeight, 0, subItemY);
                }

                gradient.addColorStop(0, selectedBg?.gradientStart || '#e6f3ff');
                gradient.addColorStop(1, selectedBg?.gradientEnd || '#ffffff');
                ctx.fillStyle = gradient;
              } else {
                // 纯色背景
                ctx.fillStyle = selectedBg?.color || '#e6f3ff';
              }
              ctx.fillRect(x + 3, subItemY, menuWidth - 3, subItemHeight);
            }

            ctx.fillStyle = selectedTextStyle?.color || '#007AFF';
          } else {
            ctx.fillStyle = textStyle?.color || '#666666';
          }

          // 子菜单文字也使用配置的文字样式（检查 mode）
          const shouldShowSubText = isSelectedSub ? selectedTextStyle?.mode !== 'hidden' : textStyle?.mode !== 'hidden';

          if (shouldShowSubText) {
            ctx.font = `${isSelectedSub ? selectedFontSize : fontSize}px Arial`;
            ctx.fillText(subItem.name, x + 52, subItemY + subItemHeight / 2 + 4);
          }

          // 选中项右侧箭头（只有子级时才显示）
          const hasSubChildren = subItem.children && subItem.children.length > 0;
          if (isSelectedSub && hasSubChildren) {
            const arrowColor = menuConfig?.selectedTextStyle?.color || '#007AFF';
            ctx.strokeStyle = arrowColor;
            ctx.lineWidth = 1.5;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const arrowX = x + menuWidth - 20;
            const arrowY = subItemY + subItemHeight / 2;
            ctx.beginPath();
            ctx.moveTo(arrowX - 2, arrowY - 4);
            ctx.lineTo(arrowX + 2, arrowY);
            ctx.lineTo(arrowX - 2, arrowY + 4);
            ctx.stroke();
          }

          currentY += subItemHeight;
        }
      }
    }
  }

  /**
   * 绘制默认logo图标
   */
  private _drawDefaultLogo(ctx: CanvasRenderingContext2D, logoX: number, logoY: number, logoSize: number): void {
    ctx.fillStyle = '#007AFF';
    ctx.beginPath();
    ctx.roundRect(logoX, logoY, logoSize, logoSize, 6);
    ctx.fill();

    // 绘制logo内的图标（简单的图标）
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(logoX + logoSize / 2, logoY + logoSize / 2 - 2, 6, Math.PI, 0, false);
    ctx.fill();
    ctx.fillRect(logoX + logoSize / 2 - 2, logoY + logoSize / 2, 4, 8);
  }

  /**
   * 20260109-陈伟华-获取 Font Awesome 图标的 Unicode 字符
   * 将 Font Awesome 类名转换为 Unicode 字符
   */
  private _getFontAwesomeUnicode(iconClass: string): string {
    // Font Awesome 图标映射表（常用图标）
    const iconMap: Record<string, string> = {
      // 基础图标
      'fa-home': '\uF015',
      'fa-user': '\uF007',
      'fa-users': '\uF0C0',
      'fa-cog': '\uF013',
      'fa-cogs': '\uF085',
      'fa-search': '\uF002',
      'fa-file': '\uF15B',
      'fa-folder': '\uF07B',
      'fa-folder-open': '\uF07C',
      'fa-edit': '\uF044',
      'fa-trash': '\uF1F8',
      'fa-plus': '\uF067',
      'fa-minus': '\uF068',
      'fa-check': '\uF00C',
      'fa-times': '\uF00D',
      'fa-bars': '\uF0C9',
      'fa-list': '\uF03A',
      'fa-th': '\uF00A',
      'fa-th-large': '\uF009',
      'fa-thlarge': '\uF009', // 无连字符版本
      'fa-th-list': '\uF00B',
      'fa-table': '\uF0CE',
      'fa-database': '\uF1C0',
      'fa-server': '\uF233',
      'fa-cloud': '\uF0C2',
      'fa-download': '\uF019',
      'fa-upload': '\uF093',
      'fa-sync': '\uF021',
      'fa-refresh': '\uF021',
      'fa-redo': '\uF01E',
      'fa-undo': '\uF0E2',
      // 业务图标
      'fa-chart-bar': '\uF080',
      'fa-chart-line': '\uF201',
      'fa-chart-pie': '\uF200',
      'fa-calendar': '\uF073',
      'fa-clock': '\uF017',
      'fa-bell': '\uF0F3',
      'fa-envelope': '\uF0E0',
      'fa-comment': '\uF075',
      'fa-comments': '\uF086',
      'fa-phone': '\uF095',
      'fa-mobile': '\uF10B',
      'fa-laptop': '\uF109',
      'fa-desktop': '\uF108',
      'fa-print': '\uF02F',
      'fa-camera': '\uF030',
      'fa-image': '\uF03E',
      'fa-video': '\uF03D',
      'fa-music': '\uF001',
      'fa-film': '\uF008',
      // 箭头图标
      'fa-arrow-up': '\uF062',
      'fa-arrow-down': '\uF063',
      'fa-arrow-left': '\uF060',
      'fa-arrow-right': '\uF061',
      'fa-chevron-up': '\uF077',
      'fa-chevron-down': '\uF078',
      'fa-chevron-left': '\uF053',
      'fa-chevron-right': '\uF054',
      // 状态图标
      'fa-info': '\uF129',
      'fa-info-circle': '\uF05A',
      'fa-question': '\uF128',
      'fa-question-circle': '\uF059',
      'fa-exclamation': '\uF12A',
      'fa-exclamation-circle': '\uF06A',
      'fa-exclamation-triangle': '\uF071',
      'fa-warning': '\uF071',
      // 其他常用
      'fa-star': '\uF005',
      'fa-heart': '\uF004',
      'fa-bookmark': '\uF02E',
      'fa-tag': '\uF02B',
      'fa-tags': '\uF02C',
      'fa-flag': '\uF024',
      'fa-map': '\uF279',
      'fa-map-marker': '\uF041',
      'fa-location': '\uF041',
      'fa-globe': '\uF0AC',
      'fa-link': '\uF0C1',
      'fa-paperclip': '\uF0C6',
      'fa-lock': '\uF023',
      'fa-unlock': '\uF09C',
      'fa-key': '\uF084',
      'fa-shield': '\uF132',
      'fa-wrench': '\uF0AD',
      'fa-tools': '\uF7D9',
      'fa-hammer': '\uF6E3',
      'fa-magic': '\uF0D0',
      'fa-bolt': '\uF0E7',
      'fa-fire': '\uF06D',
      'fa-leaf': '\uF06C',
      'fa-tree': '\uF1BB',
      'fa-sun': '\uF185',
      'fa-moon': '\uF186',
      'fa-building': '\uF1AD',
      'fa-industry': '\uF275',
      'fa-briefcase': '\uF0B1',
      'fa-suitcase': '\uF0F2',
      'fa-shopping-cart': '\uF07A',
      'fa-credit-card': '\uF09D',
      'fa-money': '\uF0D6',
      'fa-dollar': '\uF155',
      'fa-euro': '\uF153',
      'fa-yen': '\uF157',
      'fa-gift': '\uF06B',
      'fa-trophy': '\uF091',
      'fa-graduation-cap': '\uF19D',
      'fa-book': '\uF02D',
      'fa-newspaper': '\uF1EA',
      'fa-pencil': '\uF040',
      'fa-pen': '\uF304',
      'fa-eraser': '\uF12D',
      'fa-paint-brush': '\uF1FC',
      'fa-palette': '\uF53F',
      'fa-code': '\uF121',
      'fa-terminal': '\uF120',
      'fa-bug': '\uF188',
      'fa-rocket': '\uF135',
      'fa-plane': '\uF072',
      'fa-car': '\uF1B9',
      'fa-truck': '\uF0D1',
      'fa-ship': '\uF21A',
      'fa-bicycle': '\uF206',
      'fa-motorcycle': '\uF21C',
      'fa-subway': '\uF239',
      'fa-bus': '\uF207',
      'fa-taxi': '\uF1BA',
      'fa-ambulance': '\uF0F9',
      'fa-medkit': '\uF0FA',
      'fa-hospital': '\uF0F8',
      'fa-stethoscope': '\uF0F1',
      'fa-heartbeat': '\uF21E',
      'fa-pills': '\uF484',
      'fa-syringe': '\uF48E',
      'fa-dna': '\uF471',
      'fa-microscope': '\uF610',
      'fa-flask': '\uF0C3',
      'fa-atom': '\uF5D2',
      'fa-robot': '\uF544',
      'fa-microchip': '\uF2DB',
      'fa-wifi': '\uF1EB',
      'fa-bluetooth': '\uF293',
      'fa-signal': '\uF012',
      'fa-battery-full': '\uF240',
      'fa-plug': '\uF1E6',
      'fa-power-off': '\uF011',
      'fa-sign-in': '\uF090',
      'fa-sign-out': '\uF08B',
      'fa-user-plus': '\uF234',
      'fa-user-minus': '\uF503',
      'fa-user-check': '\uF4FC',
      'fa-user-times': '\uF235',
      'fa-user-cog': '\uF4FE',
      'fa-user-shield': '\uF505',
      'fa-id-card': '\uF2C2',
      'fa-address-book': '\uF2B9',
      'fa-address-card': '\uF2BB',
      'fa-sitemap': '\uF0E8',
      'fa-project-diagram': '\uF542',
      'fa-tasks': '\uF0AE',
      'fa-clipboard': '\uF328',
      'fa-clipboard-list': '\uF46D',
      'fa-clipboard-check': '\uF46C',
      'fa-paste': '\uF0EA',
      'fa-copy': '\uF0C5',
      'fa-cut': '\uF0C4',
      'fa-save': '\uF0C7',
      'fa-file-alt': '\uF15C',
      'fa-file-pdf': '\uF1C1',
      'fa-file-word': '\uF1C2',
      'fa-file-excel': '\uF1C3',
      'fa-file-powerpoint': '\uF1C4',
      'fa-file-image': '\uF1C5',
      'fa-file-video': '\uF1C8',
      'fa-file-audio': '\uF1C7',
      'fa-file-archive': '\uF1C6',
      'fa-file-code': '\uF1C9',
      'fa-file-csv': '\uF6DD',
      'fa-file-download': '\uF56D',
      'fa-file-upload': '\uF574',
      'fa-file-import': '\uF56F',
      'fa-file-export': '\uF56E',
      'fa-filter': '\uF0B0',
      'fa-sort': '\uF0DC',
      'fa-sort-up': '\uF0DE',
      'fa-sort-down': '\uF0DD',
      'fa-expand': '\uF065',
      'fa-compress': '\uF066',
      'fa-maximize': '\uF31E',
      'fa-minimize': '\uF78C',
      'fa-window-maximize': '\uF2D0',
      'fa-window-minimize': '\uF2D1',
      'fa-window-restore': '\uF2D2',
      'fa-window-close': '\uF410',
      'fa-external-link': '\uF08E',
      'fa-share': '\uF064',
      'fa-share-alt': '\uF1E0',
      'fa-reply': '\uF3E5',
      'fa-reply-all': '\uF122',
      'fa-forward': '\uF04E',
      'fa-backward': '\uF04A',
      'fa-play': '\uF04B',
      'fa-pause': '\uF04C',
      'fa-stop': '\uF04D',
      'fa-step-forward': '\uF051',
      'fa-step-backward': '\uF048',
      'fa-fast-forward': '\uF050',
      'fa-fast-backward': '\uF049',
      'fa-random': '\uF074',
      'fa-repeat': '\uF363',
      'fa-volume-up': '\uF028',
      'fa-volume-down': '\uF027',
      'fa-volume-mute': '\uF6A9',
      'fa-volume-off': '\uF026',
      'fa-microphone': '\uF130',
      'fa-microphone-slash': '\uF131',
      'fa-headphones': '\uF025',
      'fa-tv': '\uF26C',
      'fa-gamepad': '\uF11B',
      'fa-puzzle-piece': '\uF12E',
      'fa-dice': '\uF522',
      'fa-chess': '\uF439',
      'fa-crown': '\uF521',
      'fa-gem': '\uF3A5',
      'fa-ring': '\uF70B',
      'fa-glasses': '\uF530',
      'fa-hat-wizard': '\uF6E8',
      'fa-mask': '\uF6FA',
      'fa-theater-masks': '\uF630',
      'fa-smile': '\uF118',
      'fa-frown': '\uF119',
      'fa-meh': '\uF11A',
      'fa-laugh': '\uF599',
      'fa-angry': '\uF556',
      'fa-sad-tear': '\uF5B4',
      'fa-grin': '\uF580',
      'fa-thumbs-up': '\uF164',
      'fa-thumbs-down': '\uF165',
      'fa-hand-point-up': '\uF0A6',
      'fa-hand-point-down': '\uF0A7',
      'fa-hand-point-left': '\uF0A5',
      'fa-hand-point-right': '\uF0A4',
      'fa-handshake': '\uF2B5',
      'fa-hands-helping': '\uF4C4',
      'fa-praying-hands': '\uF684',
      'fa-fist-raised': '\uF6DE',
      'fa-hand-peace': '\uF25B',
      'fa-hand-rock': '\uF255',
      'fa-hand-paper': '\uF256',
      'fa-hand-scissors': '\uF257',
      'fa-hand-lizard': '\uF258',
      'fa-hand-spock': '\uF259'
    };

    // 尝试直接匹配
    const normalizedClass = iconClass.toLowerCase().replace(/\s+/g, '');
    if (iconMap[normalizedClass]) {
      return iconMap[normalizedClass];
    }

    // 尝试添加 fa- 前缀匹配
    if (!normalizedClass.startsWith('fa-')) {
      const withPrefix = `fa-${normalizedClass}`;
      if (iconMap[withPrefix]) {
        return iconMap[withPrefix];
      }
    }

    // 尝试移除 fa- 前缀后匹配
    if (normalizedClass.startsWith('fa-')) {
      const withoutPrefix = normalizedClass.substring(3);
      // 尝试各种变体
      const variants = [
        `fa-${withoutPrefix}`,
        `fa-${withoutPrefix.replace(/-/g, '')}`,
        `fa-${withoutPrefix.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()}`
      ];
      for (const variant of variants) {
        if (iconMap[variant]) {
          return iconMap[variant];
        }
      }
    }

    return '';
  }

  /**
   * 20260109-陈伟华-绘制简单的占位图标
   * 当无法识别 Font Awesome 图标时使用
   */
  private _drawSimpleIcon(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string): void {
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;

    // 绘制一个简单的方块图标
    const padding = 2;
    const innerSize = size - padding * 2;

    ctx.beginPath();
    ctx.roundRect(x + padding, y + padding, innerSize, innerSize, 2);
    ctx.stroke();

    // 内部绘制网格线
    const gridSize = innerSize / 3;
    ctx.beginPath();
    // 横线
    ctx.moveTo(x + padding, y + padding + gridSize);
    ctx.lineTo(x + padding + innerSize, y + padding + gridSize);
    ctx.moveTo(x + padding, y + padding + gridSize * 2);
    ctx.lineTo(x + padding + innerSize, y + padding + gridSize * 2);
    // 竖线
    ctx.moveTo(x + padding + gridSize, y + padding);
    ctx.lineTo(x + padding + gridSize, y + padding + innerSize);
    ctx.moveTo(x + padding + gridSize * 2, y + padding);
    ctx.lineTo(x + padding + gridSize * 2, y + padding + innerSize);
    ctx.stroke();

    ctx.restore();
  }

  // 20260109-陈伟华-菜单图标图片缓存
  private _menuIconImages: Map<string, HTMLImageElement> = new Map();
  private _menuIconLoadingUrls: Set<string> = new Set();

  /**
   * 20260109-陈伟华-判断是否为图片 URL
   */
  private _isImageUrl(icon: string): boolean {
    if (!icon) return false;
    // 检查是否为 URL 格式（http/https 开头，或者以常见图片扩展名结尾）
    const lowerIcon = icon.toLowerCase();
    return (
      lowerIcon.startsWith('http://') ||
      lowerIcon.startsWith('https://') ||
      lowerIcon.startsWith('/') ||
      lowerIcon.startsWith('./') ||
      lowerIcon.endsWith('.png') ||
      lowerIcon.endsWith('.jpg') ||
      lowerIcon.endsWith('.jpeg') ||
      lowerIcon.endsWith('.gif') ||
      lowerIcon.endsWith('.svg') ||
      lowerIcon.endsWith('.webp') ||
      lowerIcon.endsWith('.ico')
    );
  }

  /**
   * 20260109-陈伟华-绘制菜单图标图片
   */
  private _drawMenuIconImage(ctx: CanvasRenderingContext2D, url: string, x: number, y: number, size: number): void {
    // 检查缓存
    if (this._menuIconImages.has(url)) {
      const img = this._menuIconImages.get(url)!;
      if (img.complete && img.naturalWidth > 0) {
        // 绘制图片
        ctx.drawImage(img, x, y, size, size);
        return;
      }
    }

    // 如果图片未加载，先绘制占位符，然后异步加载
    this._drawSimpleIcon(ctx, x, y, size, '#999999');

    // 异步加载图片
    if (!this._menuIconLoadingUrls.has(url)) {
      this._menuIconLoadingUrls.add(url);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        this._menuIconImages.set(url, img);
        this._menuIconLoadingUrls.delete(url);
        // 触发重绘
        this.dirty = true;
        // 20260321-陈伟华-性能优化：使用 _scheduleRender() 替代直接调用 requestRenderAll()，合并同一事件循环中的多次渲染请求
        this._scheduleRender();
      };
      img.onerror = () => {
        this._menuIconLoadingUrls.delete(url);
      };
      img.src = url;
    }
  }

  /**
   * 渲染顶部菜单预览
   */
  private _renderTopMenuPreview(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number
  ): void {
    const { menuConfig } = this.businessContainerData.businessConfig;
    // 顶部菜单高度使用业务容器高度
    const menuHeight = height;
    const textStyle = menuConfig?.defaultTextStyle;
    const selectedTextStyle = menuConfig?.selectedTextStyle;
    const fontSize = textStyle?.fontSize || 14;

    // 绘制菜单背景（使用配置的默认背景）
    const defaultBg = menuConfig?.defaultBackground;
    if (defaultBg?.mode === 'hidden') {
      ctx.fillStyle = 'transparent';
    } else if (defaultBg?.type === 'gradient') {
      const gradient = ctx.createLinearGradient(x, y, x + width, y);
      gradient.addColorStop(0, defaultBg.gradientStart || '#ffffff');
      gradient.addColorStop(1, defaultBg.gradientEnd || '#ffffff');
      ctx.fillStyle = gradient;
    } else {
      ctx.fillStyle = defaultBg?.color || '#ffffff';
    }
    ctx.fillRect(x, y, width, menuHeight);

    let offsetX = x + 16;

    // 绘制 Logo（如配置了显示 logo）
    if (menuConfig?.showLogo !== false) {
      const logoSize = 28;
      const logoY = y + (menuHeight - logoSize) / 2;
      const logoUrl = menuConfig?.logoUrl;

      if (logoUrl) {
        // 检查缓存并加载图片
        if (this._lastLogoUrl !== logoUrl) {
          this._lastLogoUrl = logoUrl;
          this._logoImage = null;
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            this._logoImage = img;
            this.dirty = true;
            (this as any)._cacheCanvas = null;
            if (this.canvas) {
              // 20260321-陈伟华-性能优化：使用 _scheduleRender() 替代直接调用 requestRenderAll()
              this._scheduleRender();
            }
          };
          img.src = logoUrl;
        }

        // 如果图片已加载，绘制图片
        if (this._logoImage && this._logoImage.complete) {
          ctx.drawImage(this._logoImage, offsetX, logoY, logoSize, logoSize);
        } else {
          this._drawDefaultLogo(ctx, offsetX, logoY, logoSize);
        }
      } else {
        // 绘制默认 logo
        this._drawDefaultLogo(ctx, offsetX, logoY, logoSize);
      }
      offsetX += logoSize + 8;

      // 绘制 logo 文字
      const logoTextColor = menuConfig?.logoTextColor || '#007AFF';
      const logoTextSize = menuConfig?.logoTextSize || 16;
      ctx.fillStyle = logoTextColor;
      ctx.font = `bold ${logoTextSize}px Arial`;
      const logoText = menuConfig?.logoText || '协同办公平台';
      ctx.fillText(logoText, offsetX, y + menuHeight / 2 + 6);
      offsetX += ctx.measureText(logoText).width + 24;
    }

    // 20260109-陈伟华-使用动态菜单数据绘制菜单项
    const menuDataList = this._getMenuData();
    ctx.font = `${fontSize}px Arial`;

    for (let i = 0; i < menuDataList.length; i++) {
      const menuItem = menuDataList[i];
      const hasChildren = menuItem.children && menuItem.children.length > 0;

      // 一级菜单不显示选中样式，使用默认文字颜色
      if (textStyle?.mode !== 'hidden') {
        ctx.fillStyle = textStyle?.color || '#333333';
        ctx.fillText(menuItem.name, offsetX, y + menuHeight / 2 + 5);
      }

      const textWidth = ctx.measureText(menuItem.name).width;

      // 绘制下拉箭头（有子菜单时）
      if (hasChildren) {
        ctx.strokeStyle = '#999999';
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const arrowX = offsetX + textWidth + 6;
        const arrowY = y + menuHeight / 2;
        ctx.beginPath();
        ctx.moveTo(arrowX - 3, arrowY - 2);
        ctx.lineTo(arrowX, arrowY + 2);
        ctx.lineTo(arrowX + 3, arrowY - 2);
        ctx.stroke();
      }

      offsetX += textWidth + (hasChildren ? 24 : 16);
    }

    let rightOffsetX = x + width - 16;

    // 绘制用户头像（如配置了）
    if (menuConfig?.showAvatar) {
      const avatarSize = 28;
      const avatarY = y + (menuHeight - avatarSize) / 2;
      rightOffsetX -= avatarSize;

      // 绘制头像背景圆
      ctx.fillStyle = '#f0f0f0';
      ctx.beginPath();
      ctx.arc(rightOffsetX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
      ctx.fill();

      // 绘制头像图标
      ctx.fillStyle = '#999';
      ctx.font = '14px Arial';
      ctx.fillText('头像', rightOffsetX + 6, avatarY + 19);

      rightOffsetX -= 12;
    }

    // 绘制搜索框（如配置了）
    if (menuConfig?.showSearch) {
      const searchWidth = 160;
      const searchHeight = 28;
      const searchY = y + (menuHeight - searchHeight) / 2;
      rightOffsetX -= searchWidth;

      // 绘制圆角搜索框
      ctx.strokeStyle = '#ddd';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(rightOffsetX, searchY, searchWidth, searchHeight, searchHeight / 2);
      ctx.stroke();

      ctx.fillStyle = '#999';
      ctx.font = '12px Arial';
      ctx.fillText('搜索', rightOffsetX + 12, searchY + 18);

      // 绘制放大镜图标（简单圆形和手柄）
      const iconX = rightOffsetX + searchWidth - 24;
      const iconY = searchY + searchHeight / 2;
      ctx.strokeStyle = '#999';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(iconX, iconY - 1, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(iconX + 4, iconY + 3);
      ctx.lineTo(iconX + 7, iconY + 6);
      ctx.stroke();
    }
  }

  /**
   * 渲染标题栏边框
   */
  private _renderTitleBorder(ctx: CanvasRenderingContext2D, width: number, height: number, scaleY: number = 1): void {
    const { titleConfig, borderRadius } = this.businessContainerData;
    const { border } = titleConfig;

    if (!border || !border.enabled) return;

    const baseX = -width / 2;
    const baseY = (-(this.height || 0) / 2) * scaleY; // 调整Y坐标以适应缩放
    // 圆角不随缩放变化
    const topLeftRadius = borderRadius.topLeft || 0;
    const topRightRadius = borderRadius.topRight || 0;

    ctx.save();

    // 设置虚线样式的待调用函数
    const setLineStyle = (style: string, lineWidth: number) => {
      if (style === 'dashed') {
        ctx.setLineDash([lineWidth * 3, lineWidth * 2]);
      } else if (style === 'dotted') {
        ctx.setLineDash([lineWidth, lineWidth]);
      } else {
        ctx.setLineDash([]);
      }
    };

    if (border.mode === 'all') {
      // 统一设置 - 边框绘制在内侧
      const bw = border.width / 2; // 边框偏移量
      const x = baseX + bw;
      const y = baseY + bw;
      const w = width - border.width;
      const h = height - border.width;
      const tlr = Math.max(0, topLeftRadius - bw);
      const trr = Math.max(0, topRightRadius - bw);

      ctx.strokeStyle = border.color;
      ctx.lineWidth = border.width;
      setLineStyle(border.style, border.width);

      ctx.beginPath();
      ctx.moveTo(x + tlr, y);
      ctx.lineTo(x + w - trr, y);
      if (trr > 0) {
        ctx.arcTo(x + w, y, x + w, y + trr, trr);
      } else {
        ctx.lineTo(x + w, y);
      }
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x, y + tlr);
      if (tlr > 0) {
        ctx.arcTo(x, y, x + tlr, y, tlr);
      }
      ctx.closePath();
      ctx.stroke();
    } else {
      // 单独设置 - 边框绘制在内侧
      // 上边框
      if (border.top?.enabled) {
        const bw = border.top.width / 2;
        ctx.strokeStyle = border.top.color;
        ctx.lineWidth = border.top.width;
        setLineStyle(border.top.style, border.top.width);
        ctx.beginPath();
        if (topLeftRadius > 0) {
          // 有圆角时，从圆角结束点开始
          ctx.moveTo(baseX + topLeftRadius, baseY + bw);
        } else {
          ctx.moveTo(baseX + bw, baseY + bw);
        }
        ctx.lineTo(baseX + width - topRightRadius, baseY + bw);
        ctx.stroke();
      }

      // 右边框
      if (border.right?.enabled) {
        const bw = border.right.width / 2;
        ctx.strokeStyle = border.right.color;
        ctx.lineWidth = border.right.width;
        setLineStyle(border.right.style, border.right.width);
        ctx.beginPath();
        const startY = topRightRadius > 0 ? baseY + topRightRadius : baseY + bw;
        ctx.moveTo(baseX + width - bw, startY);
        ctx.lineTo(baseX + width - bw, baseY + height - bw);
        ctx.stroke();
      }

      // 下边框
      if (border.bottom?.enabled) {
        const bw = border.bottom.width / 2;
        ctx.strokeStyle = border.bottom.color;
        ctx.lineWidth = border.bottom.width;
        setLineStyle(border.bottom.style, border.bottom.width);
        ctx.beginPath();
        ctx.moveTo(baseX + width - bw, baseY + height - bw);
        ctx.lineTo(baseX + bw, baseY + height - bw);
        ctx.stroke();
      }

      // 左边框
      if (border.left?.enabled) {
        const bw = border.left.width / 2;
        ctx.strokeStyle = border.left.color;
        ctx.lineWidth = border.left.width;
        setLineStyle(border.left.style, border.left.width);
        ctx.beginPath();
        ctx.moveTo(baseX + bw, baseY + height - bw);
        const endY = topLeftRadius > 0 ? baseY + topLeftRadius : baseY + bw;
        ctx.lineTo(baseX + bw, endY);
        ctx.stroke();
      }

      // 圆角部分（如有圆角且对应边框启用）
      // 左上圆角
      if (topLeftRadius > 0 && (border.top?.enabled || border.left?.enabled)) {
        const topBw = border.top?.enabled ? border.top.width / 2 : 0;
        const leftBw = border.left?.enabled ? border.left.width / 2 : 0;
        const bw = Math.max(topBw, leftBw);
        const style = border.top?.enabled ? border.top.style : border.left?.style || 'solid';
        const color = border.top?.enabled ? border.top.color : border.left?.color || '#BBBBBB';
        const lineWidth = border.top?.enabled ? border.top.width : border.left?.width || 1;

        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        setLineStyle(style, lineWidth);
        ctx.beginPath();
        ctx.arc(baseX + topLeftRadius, baseY + topLeftRadius, topLeftRadius - bw, -Math.PI, -Math.PI / 2);
        ctx.stroke();
      }

      // 右上圆角
      if (topRightRadius > 0 && (border.top?.enabled || border.right?.enabled)) {
        const topBw = border.top?.enabled ? border.top.width / 2 : 0;
        const rightBw = border.right?.enabled ? border.right.width / 2 : 0;
        const bw = Math.max(topBw, rightBw);
        const style = border.top?.enabled ? border.top.style : border.right?.style || 'solid';
        const color = border.top?.enabled ? border.top.color : border.right?.color || '#BBBBBB';
        const lineWidth = border.top?.enabled ? border.top.width : border.right?.width || 1;

        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        setLineStyle(style, lineWidth);
        ctx.beginPath();
        ctx.arc(baseX + width - topRightRadius, baseY + topRightRadius, topRightRadius - bw, -Math.PI / 2, 0);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  /**
   * 渲染标题栏背景
   */
  private _renderTitleBackground(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    scaleY: number = 1
  ): void {
    const { titleConfig, borderRadius } = this.businessContainerData;
    const { background } = titleConfig;

    if (background.mode === 'hidden') return;

    // 计算标题栏位置（顶部）
    const x = -width / 2;
    const y = (-(this.height || 0) / 2) * scaleY; // 调整Y坐标以适应缩放

    // 获取上和右圆角（不随缩放变化）
    const topLeftRadius = borderRadius.topLeft || 0;
    const topRightRadius = borderRadius.topRight || 0;

    ctx.save();

    // 根据背景类型绘制
    if (background.mode === 'custom') {
      if (background.type === 'color') {
        ctx.fillStyle = background.color;
      } else if (background.type === 'gradient' && background.gradientStart && background.gradientEnd) {
        const gradient = this._createGradient(ctx, x, y, width, height, background);
        ctx.fillStyle = gradient;
      } else if (background.type === 'image' && background.image) {
        // TODO: 实现图片背景
        ctx.fillStyle = '#ffffff';
      }
    } else {
      // 默认背景
      ctx.fillStyle = '#ffffff';
    }

    // 使用圆角路径绘制标题栏（只有左上角和右上角有圆角）
    ctx.beginPath();
    ctx.moveTo(x + topLeftRadius, y);
    ctx.lineTo(x + width - topRightRadius, y);
    if (topRightRadius > 0) {
      ctx.arcTo(x + width, y, x + width, y + topRightRadius, topRightRadius);
    } else {
      ctx.lineTo(x + width, y);
    }
    ctx.lineTo(x + width, y + height);
    ctx.lineTo(x, y + height);
    ctx.lineTo(x, y + topLeftRadius);
    if (topLeftRadius > 0) {
      ctx.arcTo(x, y, x + topLeftRadius, y, topLeftRadius);
    }
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  /**
   * 创建渐变
   */
  private _createGradient(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    background: any
  ): CanvasGradient {
    let gradient: CanvasGradient;

    switch (background.gradientDirection) {
      case 'to-bottom':
        gradient = ctx.createLinearGradient(x, y, x, y + height);
        break;
      case 'to-bottom-right':
        gradient = ctx.createLinearGradient(x, y, x + width, y + height);
        break;
      case 'to-bottom-left':
        gradient = ctx.createLinearGradient(x + width, y, x, y + height);
        break;
      case 'to-right':
      default:
        gradient = ctx.createLinearGradient(x, y, x + width, y);
        break;
    }

    gradient.addColorStop(0, background.gradientStart);
    gradient.addColorStop(1, background.gradientEnd);

    return gradient;
  }

  /**
   * 加载图标图片
   */
  private _loadIcon(url: string, type: 'title' | 'more'): void {
    if (!url) {
      if (type === 'title') {
        this._titleIconImage = null;
        this._lastTitleIconUrl = '';
      } else {
        this._moreIconImage = null;
        this._lastMoreIconUrl = '';
      }
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = url;
    img.onload = () => {
      if (type === 'title') {
        this._titleIconImage = img;
        this._lastTitleIconUrl = url;
      } else {
        this._moreIconImage = img;
        this._lastMoreIconUrl = url;
      }
      this.dirty = true;
      // 20260321-陈伟华-性能优化：使用 _scheduleRender() 替代直接调用 requestRenderAll()，合并同一事件循环中的多次渲染请求
      this._scheduleRender();
    };
  }

  /**
   * 渲染标题栏内容（文字、图标等）
   */
  private _renderTitleContent(
    ctx: CanvasRenderingContext2D,
    width: number,
    titleHeight: number,
    scaleY: number = 1
  ): void {
    const { titleConfig } = this.businessContainerData;
    const x = -width / 2;
    const y = -(this.height || 0) / 2;

    // 获取配置的原始终止高度（不受缩放影响）
    const configHeight = this.getTitleBarHeight();

    ctx.save();

    // 1. 处理左侧图标
    let titleOffsetX = 10; // 默认左侧边距
    if (titleConfig.icon && titleConfig.icon.mode !== 'hidden' && titleConfig.icon.image) {
      // 检查是否需要加载新图片
      if (titleConfig.icon.image !== this._lastTitleIconUrl) {
        this._loadIcon(titleConfig.icon.image, 'title');
      }

      // 绘制图标（使用配置高度计算图标大小，不受缩放影响）
      if (this._titleIconImage) {
        const iconSize = (configHeight * 0.6) / scaleY; // 图标大小为配置高度的60%，抵消缩放
        const iconY = y + (titleHeight - iconSize) / 2;
        ctx.drawImage(this._titleIconImage, x + 10, iconY, iconSize, iconSize);
        titleOffsetX += iconSize + 8; // 图标宽度 + 边距
      }
    }

    // 2. 绘制标题文字
    if (titleConfig.titleText && titleConfig.titleText.mode !== 'hidden' && titleConfig.title) {
      // 字体大小不随缩放变化
      const fontSize = (titleConfig.titleText.fontSize || 14) / scaleY;
      const color = titleConfig.titleText.color || '#333333';

      ctx.font = `${fontSize}px sans-serif`;
      ctx.fillStyle = color;
      ctx.textBaseline = 'middle';

      const textX = x + titleOffsetX;
      const textY = y + titleHeight / 2;

      ctx.fillText(titleConfig.title, textX, textY);
    }

    // 3. 处理右侧更多区域
    if (titleConfig.more && titleConfig.more.enabled) {
      let moreOffsetX = 10; // 默认右侧边距

      // 绘制更多图标
      if (titleConfig.more.icon && titleConfig.more.icon.mode !== 'hidden' && titleConfig.more.icon.image) {
        if (titleConfig.more.icon.image !== this._lastMoreIconUrl) {
          this._loadIcon(titleConfig.more.icon.image, 'more');
        }

        if (this._moreIconImage) {
          const iconSize = (configHeight * 0.4) / scaleY; // 图标大小不受缩放影响
          const iconY = y + (titleHeight - iconSize) / 2;
          const iconX = x + width - 10 - iconSize;
          ctx.drawImage(this._moreIconImage, iconX, iconY, iconSize, iconSize);
          moreOffsetX += iconSize + 4;
        }
      }

      // 绘制更多文字
      if (titleConfig.more.text && titleConfig.more.text.mode !== 'hidden') {
        const moreText = titleConfig.more.text.content || '更多';
        // 字体大小不随缩放变化
        const moreFontSize = (titleConfig.more.text.fontSize || 12) / scaleY;
        const moreColor = titleConfig.more.text.color || '#333333';

        ctx.font = `${moreFontSize}px sans-serif`;
        ctx.fillStyle = moreColor;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'right';

        const moreX = x + width - moreOffsetX;
        const moreY = y + titleHeight / 2;

        ctx.fillText(moreText, moreX, moreY);
      }
    }

    ctx.restore();
  }

  /**
   * 渲染标题栏背景（固定坐标版本）
   */
  private _renderTitleBackgroundFixed(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number
  ): void {
    const { titleConfig } = this.businessContainerData;
    const { background, borderRadius: titleBorderRadius } = titleConfig;

    if (background.mode === 'hidden') return;

    // 使用标题栏自己的圆角配置（如果启用）
    const topLeftRadius = (titleBorderRadius?.enabled ? titleBorderRadius.topLeft : 0) || 0;
    const topRightRadius = (titleBorderRadius?.enabled ? titleBorderRadius.topRight : 0) || 0;

    ctx.save();

    // 设置填充样式
    // 2026-09-14 chenweihua：变换中标题背景一律白，避免选中/历史 fill 把标题画成蓝条
    if ((this as any).isMoving || (this as any).__bcTransforming) {
      ctx.fillStyle = '#ffffff';
    } else if (background.mode === 'custom') {
      if (background.type === 'color') {
        ctx.fillStyle = background.color;
      } else if (background.type === 'gradient' && background.gradientStart && background.gradientEnd) {
        const gradient = this._createGradient(ctx, x, y, width, height, background);
        ctx.fillStyle = gradient;
      } else {
        ctx.fillStyle = '#ffffff';
      }
    } else {
      ctx.fillStyle = '#ffffff';
    }

    // 绘制圆角矩形路径（只有左上角和右上角有圆角）
    ctx.beginPath();
    ctx.moveTo(x + topLeftRadius, y);
    ctx.lineTo(x + width - topRightRadius, y);
    if (topRightRadius > 0) {
      ctx.arcTo(x + width, y, x + width, y + topRightRadius, topRightRadius);
    } else {
      ctx.lineTo(x + width, y);
    }
    ctx.lineTo(x + width, y + height);
    ctx.lineTo(x, y + height);
    ctx.lineTo(x, y + topLeftRadius);
    if (topLeftRadius > 0) {
      ctx.arcTo(x, y, x + topLeftRadius, y, topLeftRadius);
    }
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  /**
   * 渲染标题栏边框（固定坐标版本）
   */
  private _renderTitleBorderFixed(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number
  ): void {
    const { titleConfig } = this.businessContainerData;
    const { border, borderRadius: titleBorderRadius } = titleConfig;

    if (!border || !border.enabled) return;

    // 使用标题栏自己的圆角配置（如果启用）
    const topLeftRadius = (titleBorderRadius?.enabled ? titleBorderRadius.topLeft : 0) || 0;
    const topRightRadius = (titleBorderRadius?.enabled ? titleBorderRadius.topRight : 0) || 0;

    ctx.save();

    const setLineStyle = (style: string, lineWidth: number) => {
      if (style === 'dashed') {
        ctx.setLineDash([lineWidth * 3, lineWidth * 2]);
      } else if (style === 'dotted') {
        ctx.setLineDash([lineWidth, lineWidth]);
      } else {
        ctx.setLineDash([]);
      }
    };

    if (border.mode === 'all') {
      const bw = border.width / 2;
      const bx = x + bw;
      const by = y + bw;
      const bWidth = width - border.width;
      const bHeight = height - border.width;
      const tlr = Math.max(0, topLeftRadius - bw);
      const trr = Math.max(0, topRightRadius - bw);

      ctx.strokeStyle = border.color;
      ctx.lineWidth = border.width;
      setLineStyle(border.style, border.width);

      ctx.beginPath();
      ctx.moveTo(bx + tlr, by);
      ctx.lineTo(bx + bWidth - trr, by);
      if (trr > 0) {
        ctx.arcTo(bx + bWidth, by, bx + bWidth, by + trr, trr);
      } else {
        ctx.lineTo(bx + bWidth, by);
      }
      ctx.lineTo(bx + bWidth, by + bHeight);
      ctx.lineTo(bx, by + bHeight);
      ctx.lineTo(bx, by + tlr);
      if (tlr > 0) {
        ctx.arcTo(bx, by, bx + tlr, by, tlr);
      }
      ctx.closePath();
      ctx.stroke();
    } else {
      // 单独设置各边
      if (border.top?.enabled) {
        const bw = border.top.width / 2;
        ctx.strokeStyle = border.top.color;
        ctx.lineWidth = border.top.width;
        setLineStyle(border.top.style, border.top.width);
        ctx.beginPath();
        ctx.moveTo(x + topLeftRadius, y + bw);
        ctx.lineTo(x + width - topRightRadius, y + bw);
        ctx.stroke();
      }

      if (border.right?.enabled) {
        const bw = border.right.width / 2;
        ctx.strokeStyle = border.right.color;
        ctx.lineWidth = border.right.width;
        setLineStyle(border.right.style, border.right.width);
        ctx.beginPath();
        ctx.moveTo(x + width - bw, y + topRightRadius);
        ctx.lineTo(x + width - bw, y + height - bw);
        ctx.stroke();
      }

      if (border.bottom?.enabled) {
        const bw = border.bottom.width / 2;
        ctx.strokeStyle = border.bottom.color;
        ctx.lineWidth = border.bottom.width;
        setLineStyle(border.bottom.style, border.bottom.width);
        ctx.beginPath();
        ctx.moveTo(x + width - bw, y + height - bw);
        ctx.lineTo(x + bw, y + height - bw);
        ctx.stroke();
      }

      if (border.left?.enabled) {
        const bw = border.left.width / 2;
        ctx.strokeStyle = border.left.color;
        ctx.lineWidth = border.left.width;
        setLineStyle(border.left.style, border.left.width);
        ctx.beginPath();
        ctx.moveTo(x + bw, y + height - bw);
        ctx.lineTo(x + bw, y + topLeftRadius);
        ctx.stroke();
      }

      // 圆角
      if (topLeftRadius > 0 && (border.top?.enabled || border.left?.enabled)) {
        const bw = Math.max(border.top?.width || 0, border.left?.width || 0) / 2;
        ctx.strokeStyle = border.top?.color || border.left?.color || '#BBBBBB';
        ctx.lineWidth = border.top?.width || border.left?.width || 1;
        setLineStyle(border.top?.style || border.left?.style || 'solid', ctx.lineWidth);
        ctx.beginPath();
        ctx.arc(x + topLeftRadius, y + topLeftRadius, topLeftRadius - bw, -Math.PI, -Math.PI / 2);
        ctx.stroke();
      }

      if (topRightRadius > 0 && (border.top?.enabled || border.right?.enabled)) {
        const bw = Math.max(border.top?.width || 0, border.right?.width || 0) / 2;
        ctx.strokeStyle = border.top?.color || border.right?.color || '#BBBBBB';
        ctx.lineWidth = border.top?.width || border.right?.width || 1;
        setLineStyle(border.top?.style || border.right?.style || 'solid', ctx.lineWidth);
        ctx.beginPath();
        ctx.arc(x + width - topRightRadius, y + topRightRadius, topRightRadius - bw, -Math.PI / 2, 0);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  /**
   * 渲染标题栏内容（固定坐标版本）
   */
  private _renderTitleContentFixed(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number
  ): void {
    const { titleConfig } = this.businessContainerData;

    ctx.save();

    // 1. 左侧图标
    let titleOffsetX = 10;
    if (titleConfig.icon && titleConfig.icon.mode !== 'hidden' && titleConfig.icon.image) {
      if (titleConfig.icon.image !== this._lastTitleIconUrl) {
        this._loadIcon(titleConfig.icon.image, 'title');
      }

      if (this._titleIconImage) {
        const iconSize = height * 0.6;
        const iconY = y + (height - iconSize) / 2;
        ctx.drawImage(this._titleIconImage, x + 10, iconY, iconSize, iconSize);
        titleOffsetX += iconSize + 8;
      }
    }

    // 2. 标题文字
    if (titleConfig.titleText && titleConfig.titleText.mode !== 'hidden' && titleConfig.title) {
      const fontSize = titleConfig.titleText.fontSize || 14;
      const color = titleConfig.titleText.color || '#333333';

      ctx.font = `${fontSize}px sans-serif`;
      ctx.fillStyle = color;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';

      ctx.fillText(titleConfig.title, x + titleOffsetX, y + height / 2);
    }

    // 3. 右侧更多区域
    if (titleConfig.more && titleConfig.more.enabled) {
      let moreOffsetX = 10;

      // 更多图标
      if (titleConfig.more.icon && titleConfig.more.icon.mode !== 'hidden' && titleConfig.more.icon.image) {
        if (titleConfig.more.icon.image !== this._lastMoreIconUrl) {
          this._loadIcon(titleConfig.more.icon.image, 'more');
        }

        if (this._moreIconImage) {
          const iconSize = height * 0.4;
          const iconY = y + (height - iconSize) / 2;
          const iconX = x + width - 10 - iconSize;
          ctx.drawImage(this._moreIconImage, iconX, iconY, iconSize, iconSize);
          moreOffsetX += iconSize + 4;
        }
      }

      // 更多文字
      if (titleConfig.more.text && titleConfig.more.text.mode !== 'hidden') {
        const moreText = titleConfig.more.text.content || '更多';
        const moreFontSize = titleConfig.more.text.fontSize || 12;
        const moreColor = titleConfig.more.text.color || '#333333';

        ctx.font = `${moreFontSize}px sans-serif`;
        ctx.fillStyle = moreColor;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'right';

        ctx.fillText(moreText, x + width - moreOffsetX, y + height / 2);
      }
    }

    ctx.restore();
  }

  /**
   * 克隆业务容器
   * @description 深拷贝所有配置
   */
  async cloneBusinessContainer(): Promise<BusinessContainer> {
    // 20260321-陈伟华-性能优化：使用 toRaw + structuredClone 替代 JSON.parse(JSON.stringify())
    // toRaw() 排除 Vue reactive 代理，structuredClone 执行深拷贝
    const clonedData = structuredClone(toRaw(this.businessContainerData));
    const cloned = (await super.clone()) as BusinessContainer;
    cloned.businessContainerData = clonedData;
    return cloned;
  }

  /**
   * 序列化为对象
   */
  toObject<T extends Omit<BusinessContainerProps, keyof SerializedRectProps>, K extends keyof T = never>(
    propertiesToInclude?: K[]
  ): any {
    const obj = super.toObject(propertiesToInclude as any);
    delete obj.controls;
    // 20260321-陈伟华-修复 DataCloneError: 使用 JSON.parse(JSON.stringify()) 替代 structuredClone
    // 原因：businessContainerData 可能包含嵌套的 Vue 响应式代理，structuredClone 无法序列化代理对象
    obj.businessContainerData = JSON.parse(JSON.stringify(toRaw(this.businessContainerData)));
    obj.type = 'BusinessContainer';
    // 2026-09-14 chenweihua：持久化也写死透明底+关缓存，避免下次加载又用蓝底脏缓存出三角
    obj.fill = 'rgba(0,0,0,0)';
    obj.objectCaching = false;
    // 手动保存 id 和 name 属性（fabric.js 默认不序列花这些）
    obj.id = this.id;
    obj.name = this.name;
    return obj;
  }

  /**
   * 从对象反序列化
   */
  static fromObject(object: any): Promise<BusinessContainer> {
    // 排除不应传给构造函数内部属性
    const {
      businessContainerData,
      type: _ignoredType,
      controls: _ignoredControls,
      canvas: _ignoredCanvas,
      oCoords: _ignoredOCoords,
      aCoords: _ignoredACoords,
      _cacheCanvas: _ignoredCacheCanvas,
      _objects: _ignoredObjects,
      group: _ignoredGroup,
      ...rest
    } = object;
    // 2026-09-14 chenweihua：反序列化入参直接掐掉蓝底与缓存
    rest.fill = 'rgba(0,0,0,0)';
    rest.objectCaching = false;
    const container = new BusinessContainer(rest);
    container.objectCaching = false;
    container.fill = 'rgba(0,0,0,0)' as any;
    if (businessContainerData) {
      container.businessContainerData = businessContainerData;
      container._applyBorderRadius();
    }
    if (typeof container.bakeScaleIntoDimensions === 'function') {
      container.bakeScaleIntoDimensions();
    }
    return Promise.resolve(container);
  }
}

// 注册到 Fabric.js
classRegistry.setClass(BusinessContainer);
classRegistry.setClass(BusinessContainer, 'BusinessContainer');

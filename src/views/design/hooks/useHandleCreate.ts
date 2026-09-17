import { unref } from 'vue';
import { storeToRefs } from 'pinia';
import { ElMessage } from 'element-plus';
import { nanoid } from 'nanoid';
import type { Object as FabricObject, XY } from 'fabric';
import { Image as FabricImage, Group, Line, Path, Rect, Triangle, classRegistry, util } from 'fabric';
import type JsBarcode from 'jsbarcode';
import { useFabricStore, useTemplatesStore } from '@/views/design/store';
import { useMainStore } from '@/views/design/store/modules/main';
import { ElementNames, RightStates } from '@/views/design/types/elements';
import type { QRCodeOption } from '@/views/design/types/canvas';
import { QRCodeElement } from '@/views/design/types/canvas';
import { getImageSize } from '@/views/design/utils/image';
import { Textbox } from '@/views/design/extension/object/Textbox';
import type { LinePoint } from '@/views/design/types/elements';
import { Image } from '@/views/design/extension/object/Image';
import { QRCode } from '@/views/design/extension/object/QRCode';
import { BarCode } from '@/views/design/extension/object/BarCode';
import { ArcText } from '@/views/design/extension/object/ArcText';
import { Polyline } from '@/views/design/extension/object/Polyline';
import { Circle, makeCurveCircle, makeCurvePoint } from '@/views/design/extension/object/Circle';
import { VerticalText } from '@/views/design/extension/object/VerticalText';
import { BusinessContainer } from '@/views/design/extension/object/BusinessContainer';
import type { BusinessContentType } from '@/views/design/types/businessContainer';
import { createBusinessContainerData } from '@/views/design/types/businessContainer';
// 20260328-陈伟华-直接使用主应用 $t
import { $t } from '@/locales';
import useCenter from '@/views/design/views/Canvas/useCenter';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import { POSTER_ASSETS_DISABLED_TIP, isPosterAssetsEnabled } from '@/views/design/configs/designFeatureFlags';
import useCanvasZindex from './useCanvasZindex';

// 20260328-陈伟华-直接使用主应用 $t
const getTranslate = () => $t;

export default () => {
  const mainStore = useMainStore();
  const templatesStore = useTemplatesStore();
  const { setZindex } = useCanvasZindex();
  const t = $t;
  const { rightState, systemFonts } = storeToRefs(mainStore);

  /**
   * 生成唯一的元素名称
   * @param elementType 元素类型（如 Image, Textbox, Path 等）
   * @returns 格式化的名称，如 Image001, Textbox002
   */
  const generateElementName = (elementType: string): string => {
    const [canvas] = useCanvas();
    if (!canvas) return `${elementType}001`;

    const objects = canvas.getObjects();
    let maxIndex = 0;

    // 查找同类型元素的最大编号
    objects.forEach((obj: any) => {
      const layer = obj.layer || '';
      const type = obj.type || obj.name || '';

      // 检查是否是同类型元素
      if (
        type.toLowerCase() === elementType.toLowerCase() ||
        layer.toLowerCase().startsWith(elementType.toLowerCase())
      ) {
        // 尝试从 layer 中提取编号
        const match = layer.match(/(\d+)$/);
        if (match) {
          const num = Number.parseInt(match[1], 10);
          if (num > maxIndex) maxIndex = num;
        } else {
          // 没有编号的也算一个
          maxIndex = Math.max(maxIndex, 1);
        }
      }
    });

    // 生成新编号，格式为 001, 002, ...
    const newIndex = maxIndex + 1;
    return `${elementType}${String(newIndex).padStart(3, '0')}`;
  };

  const renderCanvas = (element: FabricObject, skipCenter = false) => {
    const [canvas] = useCanvas();
    // 只有在非拖拽创建时才居中
    if (!skipCenter) {
      canvas.viewportCenterObject(element);
    }
    canvas.add(element);
    canvas.setActiveObject(element);
    rightState.value = RightStates.ELEMENT_STYLE;
    // 2026-09-17 chenweihua：新拖入元素先置于栈顶（在布局容器之上），再由 setZindex 把工作区 mask/clip 置顶
    if (typeof (canvas as any).bringObjectToFront === 'function') {
      (canvas as any).bringObjectToFront(element);
    }
    setZindex(canvas);
    canvas.renderAll();
    templatesStore.addElement(element);
  };

  const createTextElement = (
    fontSize: number,
    textStyle = 'transverse',
    textHollow = false,
    textValue = t('default.textValue'),
    position?: { x: number; y: number }
  ) => {
    if (textStyle === 'direction') {
      createVerticalTextElement(fontSize, textHollow, textValue, position);
      return;
    }
    const { centerPoint } = useCenter();
    const targetPosition = position || centerPoint;
    const textBoxElement = new Textbox(textValue, {
      id: nanoid(10),
      left: targetPosition.x,
      top: targetPosition.y,
      fontSize,
      fontFamily: systemFonts.value[0].value,
      fillType: 0,
      hasControls: true,
      hasBorders: false,
      fontWeight: 'normal',
      charSpacing: 3,
      opacity: 1,
      lineHeight: 1.3,
      originX: position ? 'center' : 'left', // 拖拽时居中，点击时左上角
      originY: position ? 'center' : 'top', // 拖拽时居中，点击时左上角
      textAlign: 'justify-center',
      name: ElementNames.TEXTBOX,
      splitByGrapheme: false,
      // 20260106-陈伟华-启用文本换行，确保编辑和预览页面文本显示一致
      // 20260322-修复：宽度需按约1em/字符估算，避免中文在刷新后因字体加载完成而换行
      // 原公式 fontSize*length/2 过窄(如80*6/2=240)，刷新后字体加载完成时文本会换行
      width: Math.ceil(fontSize * textValue.length * 1.05),
      breakWords: true,
      layer: generateElementName('Textbox')
    });
    // 只有在点击创建时才居中，拖拽时保持在鼠标位置
    if (!position) {
      textBoxElement.set({
        left: textBoxElement.left - textBoxElement.width / 2,
        top: textBoxElement.top - textBoxElement.height / 2,
        splitByGrapheme: true
      });
    } else {
      textBoxElement.set({ splitByGrapheme: true });
    }
    if (textHollow) {
      textBoxElement.fill = '';
      textBoxElement.stroke = 'black';
      textBoxElement.strokeWidth = 1;
    }
    renderCanvas(textBoxElement, Boolean(position));
  };

  const createArcTextElement = (
    fontSize: number,
    textStyle = 'transverse',
    textHollow = false,
    textValue = '双击修改文字',
    position?: { x: number; y: number }
  ) => {
    const { centerPoint } = useCenter();
    const targetPosition = position || centerPoint;

    const textBoxElement = new ArcText(textValue, {
      id: nanoid(10),
      left: targetPosition.x,
      top: targetPosition.y,
      fontSize,
      fontFamily: systemFonts.value[0].value,
      fillType: 0,
      hasControls: true,
      hasBorders: false,
      fontWeight: 'normal',
      charSpacing: 3,
      opacity: 1,
      lineHeight: 1.3,
      originX: position ? 'center' : 'left', // 拖拽时居中，点击时左上角
      originY: position ? 'center' : 'top', // 拖拽时居中，点击时左上角
      textAlign: 'justify-center',
      name: ElementNames.TEXTBOX,
      splitByGrapheme: textStyle === 'direction',
      layer: generateElementName('ArcText')
    });
    // 只有在点击创建时才居中，拖拽时保持在鼠标位置
    if (!position) {
      textBoxElement.set({
        left: textBoxElement.left - textBoxElement.width / 2,
        top: textBoxElement.top - textBoxElement.height / 2
      });
    }
    if (textHollow) {
      textBoxElement.fill = '';
      textBoxElement.stroke = 'black';
      textBoxElement.strokeWidth = 1;
    }
    renderCanvas(textBoxElement, Boolean(position));
  };

  const createVerticalTextElement = (
    fontSize: number,
    textHollow = false,
    textValue = '双击修改文字',
    position?: { x: number; y: number }
  ) => {
    const { centerPoint } = useCenter();
    const targetPosition = position || centerPoint;

    const textBoxElement = new VerticalText(textValue, {
      id: nanoid(10),
      left: targetPosition.x,
      top: targetPosition.y,
      fontSize,
      fontFamily: systemFonts.value[0].value,
      fillType: 0,
      hasControls: true,
      hasBorders: false,
      fontWeight: 'normal',
      charSpacing: 3,
      opacity: 1,
      lineHeight: 1.3,
      originX: position ? 'center' : 'left', // 拖拽时居中，点击时左上角
      originY: position ? 'center' : 'top', // 拖拽时居中，点击时左上角
      name: ElementNames.VERTICALTEXT,
      layer: generateElementName('VerticalText')
    });
    // 只有在点击创建时才居中，拖拽时保持在鼠标位置
    if (!position) {
      textBoxElement.set({
        left: textBoxElement.left - textBoxElement.width / 2,
        top: textBoxElement.top - textBoxElement.height / 2
      });
    }
    if (textHollow) {
      textBoxElement.fill = '';
      textBoxElement.stroke = 'black';
      textBoxElement.strokeWidth = 1;
    }
    renderCanvas(textBoxElement, Boolean(position));
  };

  const createPathElement = (path: string, position?: { x: number; y: number }) => {
    const { centerPoint } = useCenter();
    const targetPosition = position || centerPoint;
    const pathElement = new Path(path, {
      id: nanoid(10),
      left: targetPosition.x,
      top: targetPosition.y,
      hasControls: true,
      hasBorders: false,
      opacity: 1,
      originX: position ? 'center' : 'left', // 拖拽时居中，点击时左上角
      originY: position ? 'center' : 'top', // 拖拽时居中，点击时左上角
      fill: '#ff5e17',
      name: ElementNames.PATH,
      layer: generateElementName('Path')
    });
    // 只有在点击创建时才调整位置
    if (!position) {
      pathElement.left -= pathElement.width / 2;
      pathElement.top -= pathElement.height / 2;
    }
    renderCanvas(pathElement, Boolean(position));
  };

  const createLineElement = (
    path: XY[],
    startStyle: LinePoint,
    endStyle: LinePoint,
    strokeDashArray?: [number, number],
    position?: { x: number; y: number }
  ) => {
    // const { centerPoint } = useCenter()
    // const lineElement = new Line([0, 0, 300, 0], {
    //   id: nanoid(10),
    //   left: centerPoint.x,
    //   top: centerPoint.y,
    //   strokeWidth: 4,
    //   stroke: 'green',
    //   scaleX: 1,
    //   scaleY: 1,
    //   originX: 'left',
    //   originY: 'top',
    //   transparentCorners: false,
    // })
    // renderCanvas(lineElement)
    // canvas.add(lineElement)
    // canvas.setActiveObject(lineElement)
    // rightState.value = RightStates.ELEMENT_STYLE
    // setZindex(canvas)
    createPolylineElement(path, startStyle, endStyle, strokeDashArray, position);
    // createArrowElement(path)
    // createCurverElement()
  };

  const createCurverElement = () => {
    const [canvas] = useCanvas();
    const line = new Path('M 65 0 Q 100, 100, 200, 0', { fill: '', stroke: 'black', objectCaching: false });

    line.path[0][1] = 100;
    line.path[0][2] = 100;

    line.path[1][1] = 200;
    line.path[1][2] = 200;

    line.path[1][3] = 300;
    line.path[1][4] = 100;
    line.selectable = false;
    canvas.add(line);

    const p1 = makeCurvePoint(200, 200, null, line, null);
    p1.name = 'p1';
    canvas.add(p1);

    const p0 = makeCurveCircle(100, 100, line, p1, null);
    p0.name = 'p0';
    canvas.add(p0);

    const p2 = makeCurveCircle(300, 100, null, p1, line);
    p2.name = 'p2';
    canvas.add(p2);
  };

  const createPolylineElement = (
    path: XY[],
    startStyle: LinePoint,
    endStyle: LinePoint,
    strokeDashArray?: [number, number],
    position?: { x: number; y: number }
  ) => {
    const { centerPoint } = useCenter();
    const targetPosition = position || centerPoint;
    // const points = [ { x: 0, y: 0 }, { x: 200, y: 0 } ]

    const element = new Polyline(path, {
      id: nanoid(10),
      left: targetPosition.x,
      top: targetPosition.y,
      strokeWidth: 4,
      stroke: 'pink',
      fill: '',
      scaleX: 1,
      scaleY: 1,
      originX: 'left',
      originY: 'top',
      startStyle,
      endStyle,
      hasBorders: false,
      objectCaching: false,
      transparentCorners: false,
      strokeDashArray,
      name: ElementNames.LINE,
      layer: generateElementName('Line')
    });
    renderCanvas(element);
  };

  const createImageElement = (url: string) => {
    // 2026-09-15 chenweihua：海报/位图能力默认关
    if (!isPosterAssetsEnabled()) {
      ElMessage.warning(POSTER_ASSETS_DISABLED_TIP);
      return;
    }
    const { zoom } = storeToRefs(useFabricStore());
    const { currentTemplateWidth, currentTemplateHeight } = storeToRefs(useTemplatesStore());
    const { centerPoint } = useCenter();
    const [canvas] = useCanvas();
    getImageSize(url).then(async ({ width, height }) => {
      const scale = height / width;
      let imageScale = 1;
      if (scale < zoom.value && width > currentTemplateWidth.value) {
        imageScale = currentTemplateWidth.value / width;
      } else if (height > currentTemplateHeight.value) {
        imageScale = currentTemplateHeight.value / height;
      }
      const imageElement = await Image.fromURL(
        url,
        {},
        {
          id: nanoid(10),
          angle: 0,
          left: centerPoint.x - (width * imageScale) / 2,
          top: centerPoint.y - (height * imageScale) / 2,
          scaleX: imageScale,
          scaleY: imageScale,
          hasControls: true,
          hasBorders: false,
          opacity: 1,
          originX: 'left',
          originY: 'top',
          borderColor: '#ff8d23',
          name: ElementNames.IMAGE,
          layer: generateElementName('Image'),
          crossOrigin: 'anonymous'
        }
      );
      renderCanvas(imageElement);
    });
  };

  const createQRCodeElement = async (
    url: string,
    codeOption: QRCodeOption,
    codeContent: string,
    position?: { x: number; y: number }
  ) => {
    const { centerPoint } = useCenter();
    const targetPosition = position || centerPoint;

    try {
      // 先加载图片
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new window.Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = url;
      });

      const codeObject = new QRCode(img, {
        id: nanoid(10),
        name: ElementNames.QRCODE,
        layer: generateElementName('QRCode'),
        angle: 0,
        left: targetPosition.x,
        top: targetPosition.y,
        hasControls: true,
        hasBorders: false,
        opacity: 1,
        originX: position ? 'center' : 'left', // 拖拽时居中，点击时左上角
        originY: position ? 'center' : 'top', // 拖拽时居中，点击时左上角
        borderColor: '#ff8d23'
      } as any);
      // 手动设置自定义属性，因为QRCode类型定义中不包含这些属性
      (codeObject as any).codeContent = codeContent;
      (codeObject as any).codeOption = codeOption;
      (codeObject as any).crossOrigin = 'anonymous';
      // 只有在点击创建时才居中
      if (!position) {
        codeObject.left -= codeObject.width / 2;
        codeObject.top -= codeObject.height / 2;
      }
      renderCanvas(codeObject, Boolean(position));
    } catch (error) {
      console.error('🔲 二维码创建失败:', error);
    }
  };

  const createBarCodeElement = async (
    url: string,
    codeContent: string,
    codeOption: JsBarcode.BaseOptions,
    position?: { x: number; y: number }
  ) => {
    const { centerPoint } = useCenter();
    const targetPosition = position || centerPoint;
    // const Barcode = classRegistry.getClass('BarCode')
    try {
      const barcodeObject = await BarCode.fromURL(url, {}, {
        id: nanoid(10),
        name: ElementNames.BARCODE,
        layer: generateElementName('BarCode'),
        angle: 0,
        left: targetPosition.x,
        top: targetPosition.y,
        hasControls: true,
        hasBorders: false,
        opacity: 1,
        originX: position ? 'center' : 'left', // 拖拽时居中，点击时左上角
        originY: position ? 'center' : 'top', // 拖拽时居中，点击时左上角
        borderColor: '#ff8d23'
      } as any);
      // 手动设置自定义属性，因为BarCode类型定义中不包含这些属性
      (barcodeObject as any).codeContent = codeContent;
      (barcodeObject as any).codeOption = codeOption;
      (barcodeObject as any).crossOrigin = 'anonymous';
      // 只有在点击创建时才居中
      if (!position) {
        barcodeObject.left -= barcodeObject.width / 2;
        barcodeObject.top -= barcodeObject.height / 2;
      }
      renderCanvas(barcodeObject, Boolean(position));
    } catch (error) {
      console.error('📊 条形码创建失败:', error);
    }
  };

  const createVideoElement = (url: string) => {
    if (!isPosterAssetsEnabled()) {
      ElMessage.warning(POSTER_ASSETS_DISABLED_TIP);
      return;
    }
    const { centerPoint } = useCenter();
    const [canvas] = useCanvas();
    const videoEl = document.createElement('video');
    videoEl.loop = true;
    videoEl.crossOrigin = 'anonymous';
    videoEl.controls = true;
    videoEl.style.display = 'none';

    const sourceEl = document.createElement('source');
    sourceEl.src = url;
    videoEl.appendChild(sourceEl);

    videoEl.addEventListener('loadeddata', function () {
      videoEl.width = videoEl.videoWidth;
      videoEl.height = videoEl.videoHeight;
      const videoElement = new FabricImage(videoEl, {
        left: centerPoint.x,
        top: centerPoint.y,
        originX: 'center',
        originY: 'center',
        objectCaching: false
      });
      canvas.add(videoElement);
      const viedoSource = videoElement.getElement() as any;
      viedoSource.play();
      util.requestAnimFrame(function render() {
        canvas.renderAll();
        util.requestAnimFrame(render);
      });
    });
  };

  const createShapeElement = (type: string, options: any = {}, position?: { x: number; y: number }) => {
    const { centerPoint } = useCenter();
    const targetPosition = position || centerPoint;
    let shape: FabricObject;

    // 根据类型生成名称
    const shapeTypeName = type.charAt(0).toUpperCase() + type.slice(1);

    const defaultOptions = {
      id: nanoid(10),
      left: targetPosition.x,
      top: targetPosition.y,
      originX: position ? 'center' : 'left',
      originY: position ? 'center' : 'top',
      fill: '#ff5e17',
      hasControls: true,
      hasBorders: false,
      opacity: 1,
      name: ElementNames.RECT,
      layer: generateElementName(shapeTypeName),
      ...options
    };

    switch (type) {
      case 'rect':
        shape = new Rect({
          width: 200,
          height: 200,
          ...defaultOptions
        });
        // 只有在点击创建时才调整位置
        if (!position) {
          shape.left! -= shape.width! / 2;
          shape.top! -= shape.height! / 2;
        }
        break;
      case 'circle':
        shape = new Circle({
          radius: 50,
          ...defaultOptions
        });
        break;
      case 'triangle':
        shape = new Triangle({
          width: 100,
          height: 100,
          ...defaultOptions
        });
        break;
      default:
        shape = new Rect({
          width: 100,
          height: 60,
          ...defaultOptions
        });
    }

    renderCanvas(shape, Boolean(position));
  };

  /**
   * 创建业务容器
   * @param position 可选的位置参数（拖拽时使用）
   */
  const createBusinessContainerElement = (position?: { x: number; y: number }) => {
    const { centerPoint } = useCenter();
    const targetPosition = position || centerPoint;

    const container = new BusinessContainer({
      id: nanoid(10),
      left: targetPosition.x,
      top: targetPosition.y,
      width: 400,
      height: 300,
      // 2026-09-14 chenweihua：业务内容走 Overlay，canvas fill 透明
      fill: 'rgba(0,0,0,0)',
      stroke: '',
      strokeWidth: 0,
      originX: 'center',
      originY: 'center',
      name: ElementNames.BUSINESS_CONTAINER,
      layer: generateElementName('BusinessContainer')
    } as any);

    renderCanvas(container, Boolean(position));
    return container;
  };

  /**
   * 20260318-陈伟华-创建7个独立业务组件
   * @param contentType 业务组件类型：page|menu|carousel|app|folder|articleList|search
   * @param position 可选的位置参数（拖拽时使用）
   */
  const createBusinessComponentElement = (contentType: BusinessContentType, position?: { x: number; y: number }) => {
    const { centerPoint } = useCenter();
    const targetPosition = position || centerPoint;

    // 20260318-陈伟华-根据不同类型设置不同的默认尺寸和颜色
    // 20260428-首页面板业务组件尺寸配置
    const sizeConfig: Record<BusinessContentType, { width: number; height: number; fill: string }> = {
      page: { width: 400, height: 300, fill: '#4CAF50' },
      menu: { width: 400, height: 300, fill: '#2196F3' },
      carousel: { width: 600, height: 300, fill: '#9C27B0' },
      app: { width: 400, height: 300, fill: '#FF9800' },
      folder: { width: 400, height: 300, fill: '#795548' },
      articleList: { width: 400, height: 400, fill: '#E91E63' },
      search: { width: 500, height: 60, fill: '#607D8B' },
      serviceHall: { width: 1200, height: 700, fill: '#1890ff' },
      procurement: { width: 1200, height: 700, fill: '#e6a23c' },
      employeeService: { width: 1200, height: 700, fill: '#165DFF' },
      appWorkbench: { width: 1200, height: 700, fill: '#2D5BFF' },
      helpCenter: { width: 1200, height: 700, fill: '#165DFF' },
      projectManage: { width: 1200, height: 700, fill: '#2196F3' },
      contractManage: { width: 1200, height: 700, fill: '#00B42A' },
      hrManage: { width: 1200, height: 700, fill: '#722ed1' },
      appCenter: { width: 1200, height: 700, fill: '#2D5BFF' },
      homeTemplate: { width: 1200, height: 700, fill: '#165DFF' },
      loginPage: { width: 400, height: 500, fill: '#1890ff' },
      trainingPlatform: { width: 1200, height: 700, fill: '#3b82f6' },
      // 20260428-首页面板业务组件
      userInfoOne: { width: 300, height: 120, fill: '#409eff' },
      userInfoTwo: { width: 400, height: 100, fill: '#67c23a' },
      userInfoThree: { width: 350, height: 80, fill: '#e6a23c' },
      quickApp: { width: 400, height: 200, fill: '#409eff' },
      quickApp2: { width: 500, height: 250, fill: '#67c23a' },
      quickApp3: { width: 450, height: 220, fill: '#e6a23c' },
      recentApp: { width: 350, height: 200, fill: '#e6a23c' },
      businessPanel: { width: 600, height: 400, fill: '#409eff' },
      processStart: { width: 500, height: 350, fill: '#67c23a' },
      flowReport: { width: 600, height: 400, fill: '#e6a23c' },
      comment: { width: 400, height: 300, fill: '#909399' },
      messagePanel1: { width: 350, height: 250, fill: '#409eff' },
      messagePanel2: { width: 400, height: 300, fill: '#67c23a' },
      newsPanel: { width: 500, height: 350, fill: '#409eff' },
      newsPanel2: { width: 550, height: 400, fill: '#67c23a' },
      noticePanel: { width: 400, height: 300, fill: '#e6a23c' },
      noticePanel2: { width: 500, height: 350, fill: '#909399' },
      calendar: { width: 600, height: 450, fill: '#409eff' },
      calendar1: { width: 500, height: 350, fill: '#67c23a' },
      calendar2: { width: 600, height: 450, fill: '#e6a23c' },
      conferencePanel: { width: 550, height: 400, fill: '#409eff' },
      conferencePanel2: { width: 500, height: 350, fill: '#67c23a' },
      projectPanel: { width: 600, height: 450, fill: '#409eff' },
      projectPanel2: { width: 550, height: 400, fill: '#67c23a' },
      taskPanel: { width: 500, height: 350, fill: '#e6a23c' },
      taskPanel1: { width: 450, height: 300, fill: '#909399' },
      taskPanel2: { width: 500, height: 350, fill: '#409eff' },
      taskPanel3: { width: 450, height: 300, fill: '#f56c6c' },
      backlogPanel: { width: 400, height: 200, fill: '#67c23a' },
      backlogPanel2: { width: 400, height: 200, fill: '#e6a23c' },
      workGroup: { width: 500, height: 300, fill: '#e6a23c' },
      keyTask: { width: 550, height: 400, fill: '#f56c6c' },
      fliePanel: { width: 450, height: 350, fill: '#409eff' },
      checkIn: { width: 400, height: 250, fill: '#67c23a' },
      checkIn2: { width: 450, height: 300, fill: '#409eff' },
      checkIn3: { width: 500, height: 350, fill: '#67c23a' },
      checkIn4: { width: 500, height: 400, fill: '#e6a23c' },
      checkInPanel1: { width: 400, height: 250, fill: '#909399' },
      weather: { width: 300, height: 200, fill: '#409eff' },
      dataSelector: { width: 400, height: 300, fill: '#67c23a' },
      tableComponent: { width: 600, height: 400, fill: '#e6a23c' },
      rankingList: { width: 350, height: 300, fill: '#409eff' },
      dataCenter: { width: 600, height: 400, fill: '#67c23a' },
      statistical: { width: 550, height: 400, fill: '#e6a23c' },
      slideshow: { width: 500, height: 300, fill: '#909399' },
      carouselPanel: { width: 600, height: 250, fill: '#409eff' },
      // 20260429-思维导图
      mindmap: { width: 600, height: 400, fill: '#f56c6c' },
      addressBook: { width: 550, height: 400, fill: '#67c23a' },
      addressBook2: { width: 500, height: 350, fill: '#e6a23c' },
      addressBook3: { width: 550, height: 400, fill: '#409eff' },
      mealPanel: { width: 400, height: 250, fill: '#67c23a' },
      dutyManagement: { width: 500, height: 350, fill: '#e6a23c' },
      affairsTopic: { width: 600, height: 400, fill: '#409eff' },
      newFlow: { width: 550, height: 400, fill: '#67c23a' },
      affairsPlatformNav: { width: 600, height: 350, fill: '#e6a23c' },
      // 20260822-工作台卡片业务组件
      carouselBanner: { width: 1200, height: 260, fill: '#409eff' },
      solidBanner: { width: 1200, height: 140, fill: '#0E42D2' },
      dynamicData: { width: 800, height: 120, fill: '#67c23a' },
      todoData: { width: 800, height: 380, fill: '#e6a23c' },
      noticeColumn: { width: 400, height: 520, fill: '#909399' },
      quickEntry: { width: 400, height: 260, fill: '#409eff' },
      systemApps: { width: 1200, height: 380, fill: '#67c23a' },
      commonMaterials: { width: 1200, height: 380, fill: '#e6a23c' },
      // 20260914-chenweihua-布局容器（canvas fill 实际强制透明，此处仅占位尺寸）
      layoutContainer: { width: 1200, height: 700, fill: 'rgba(0,0,0,0)' },
      // 20260915-chenweihua-办事通
      banShiTong: { width: 1200, height: 900, fill: 'rgba(0,0,0,0)' }
    };

    const config = sizeConfig[contentType] || sizeConfig.page;

    // 20260318-陈伟华-创建带有指定contentType的业务容器数据
    const businessData = createBusinessContainerData();
    businessData.businessConfig.contentType = contentType;
    businessData.displayName = getBusinessComponentName(contentType);
    // 20260318-陈伟华-标记为独立组件，设置面板只显示该类型自己的配置，无类型列表和 tab
    businessData.isStandalone = true;

    const container = new BusinessContainer({
      id: nanoid(10),
      left: targetPosition.x,
      top: targetPosition.y,
      width: config.width,
      height: config.height,
      // 2026-09-14 chenweihua：业务内容走 Overlay，canvas fill 透明，避免旋转错位露色块
      fill: 'rgba(0,0,0,0)',
      stroke: '',
      strokeWidth: 0,
      originX: 'center',
      originY: 'center',
      name: ElementNames.BUSINESS_CONTAINER,
      layer: generateElementName('BusinessContainer'),
      businessContainerData: businessData
    } as any);

    renderCanvas(container, Boolean(position));
    return container;
  };

  /**
   * 20260318-陈伟华-获取业务组件的显示名称
   * @param contentType 业务组件类型
   */
  const getBusinessComponentName = (contentType: BusinessContentType): string => {
    const nameMap: Record<BusinessContentType, string> = {
      page: '页面',
      menu: '菜单',
      carousel: '轮播图',
      app: '应用',
      folder: '文件',
      articleList: '文章列表',
      search: '搜索',
      serviceHall: '办事大厅',
      procurement: '招标采购',
      employeeService: '自助大厅',
      appWorkbench: '应用工作台',
      helpCenter: '帮助中心',
      projectManage: '项目管理',
      contractManage: '合同管理',
      hrManage: '人事系统',
      appCenter: '应用中心',
      homeTemplate: '主页模板',
      loginPage: '登录页面',
      trainingPlatform: '培训平台',
      // 20260428-首页面板业务组件
      userInfoOne: '用户信息1',
      userInfoTwo: '用户信息2',
      userInfoThree: '用户信息3',
      quickApp: '快捷应用',
      quickApp2: '快捷应用2',
      quickApp3: '快捷应用3',
      recentApp: '最近应用',
      businessPanel: '业务面板',
      processStart: '新建流程',
      flowReport: '流程报表',
      comment: '评论',
      messagePanel1: '消息面板1',
      messagePanel2: '消息面板2',
      newsPanel: '新闻面板',
      newsPanel2: '新闻面板2',
      noticePanel: '公告面板',
      noticePanel2: '公告面板2',
      calendar: '日历',
      calendar1: '日历1',
      calendar2: '日历2',
      conferencePanel: '会议面板',
      conferencePanel2: '会议面板2',
      projectPanel: '项目面板',
      projectPanel2: '项目面板2',
      taskPanel: '任务面板',
      taskPanel1: '任务面板1',
      taskPanel2: '任务面板2',
      taskPanel3: '我的任务',
      backlogPanel: '待办面板',
      backlogPanel2: '待办事项',
      workGroup: '工作小组',
      keyTask: '重点任务',
      fliePanel: '文件面板',
      checkIn: '考勤打卡',
      checkIn2: '考勤打卡2',
      checkIn3: '考勤打卡3',
      checkIn4: '考勤打卡4',
      checkInPanel1: '考勤面板1',
      weather: '天气',
      dataSelector: '数据选择',
      tableComponent: '表格组件',
      rankingList: '排行榜',
      dataCenter: '数据中心',
      statistical: '统计分析',
      slideshow: '轮播展示',
      carouselPanel: '轮播图',
      addressBook: '通讯录',
      addressBook2: '通讯录2',
      addressBook3: '通讯录3',
      mealPanel: '用餐面板',
      dutyManagement: '值班管理',
      affairsTopic: '办事专题',
      newFlow: '新建流程2',
      affairsPlatformNav: '平台导航',
      // 20260429-思维导图
      mindmap: '思维导图',
      // 20260822-工作台卡片业务组件
      carouselBanner: '轮播横幅',
      solidBanner: '纯色横幅',
      dynamicData: '动态数据',
      todoData: '待办数据',
      noticeColumn: '信息栏目',
      quickEntry: '常用入口',
      systemApps: '系统应用',
      commonMaterials: '常用资料',
      // 20260914-chenweihua-布局容器
      layoutContainer: '布局容器',
      // 20260915-chenweihua-办事通
      banShiTong: '办事通'
    };
    return nameMap[contentType] || '业务组件';
  };

  return {
    createTextElement,
    createPathElement,
    createLineElement,
    createPolylineElement,
    createImageElement,
    createQRCodeElement,
    createBarCodeElement,
    createVideoElement,
    createArcTextElement,
    createVerticalTextElement,
    createShapeElement,
    createBusinessContainerElement,
    createBusinessComponentElement
  };
};

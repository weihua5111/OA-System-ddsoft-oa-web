import { DirectiveBinding, ObjectDirective } from "vue";
import useCanvas from "@/views/design/views/Canvas/useCanvas";
import { getImageDataURL, getImageText } from "@/views/design/utils/image";
import useHandleTemplate from "@/views/design/hooks/useHandleTemplate";
import useHandleCreate from "@/views/design/hooks/useHandleCreate";
import useCanvasScale from "@/views/design/hooks/useCanvasScale";
import { useTemplatesStore } from "@/views/design/store";
import { loadSVGFromString } from 'fabric'
import { uploadFile } from "@/views/design/api/file";
import JsBarCode from "jsbarcode";
import { $t } from '@/locales'
import { encodeData, rendererRect } from "beautify-qrcode";

// 20260317-开发-性能优化：使用已创建的全域 i18n 实例，不再重复创建
// 原来调用 i18nObj() 会创建新的 i18n 实例，每次约 50KB
// 现在直接使用全域实例，减少内存占用和初始化时间
// 20260317-开发-修复：直接使用主应用 $t
const getTranslate = () => $t;

interface DropImageOptions {
  url?: string;
  highlightStyle?: Record<string, any>;
  uploadFunction?: (files: FileList) => void;
}

const applyStyle = (el: HTMLElement, style: Record<string, any>): void => {
  Object.entries(style).forEach(([property, value]) => {
    el.style[property as any] = value;
  });
};

const removeStyle = (el: HTMLElement, style: Record<string, any>): void => {
  Object.entries(style).forEach(async ([property, _]) => {
    el.style[property as any] = "";
  });
};

const defaultUpload = async (files: FileList, uploadUrl: string): Promise<void> => {
  const fileAccept = ".pdf,.psd,.cdr,.ai,.svg,.jpg,.jpeg,.png,.webp,.json";
  const { addTemplate } = useHandleTemplate();
  const { createImageElement } = useHandleCreate();
  const templatesStore = useTemplatesStore();
  const { setCanvasTransform } = useCanvasScale();
  Array.from(files).forEach(async (file) => {
    //   上传到服务端
    // const formData = new FormData();
    // formData.append('image', file);
    //   axios.post(uploadUrl, formData, {
    //     headers: {
    //       'Content-Type': 'multipart/form-data',
    //     },
    //   })
    //     .then((response) => {
    //       // 这里可以触发某个事件或者调用回掉
    //       //console.log('Image uploaded: ', response.data);
    //     })
    //     .catch((error) => {
    //       console.error('Upload error: ', error);
    //     });

    const [canvas] = useCanvas();
    const curFileSuffix: string | undefined = file.name.split(".").pop();
    if (!fileAccept.split(",").includes(`.${curFileSuffix}`)) return;
    if (curFileSuffix === "svg") {
      const dataText = await getImageText(file);
      const content = await loadSVGFromString(dataText);
      canvas.add(...content.objects as any);
      canvas.renderAll();
    }
    if (curFileSuffix === "json") {
      const dataText = await getImageText(file);
      const template = JSON.parse(dataText);
      addTemplate(template);
    }
    if (["jpg", "jpeg", "png", "webp"].includes(curFileSuffix as string)) {
      const dataURL = await getImageDataURL(file);
      createImageElement(dataURL);
    }
    const res1 = await uploadFile(file, curFileSuffix as string);
    if (res1 && res1.data.code === 200) {
      const template = res1.data.data;
      if (!template) return;
      await templatesStore.addTemplate(template);
      setCanvasTransform();
    }
  });
};

// 全局计数器，用于跟踪drop事件
let dropEventCounter = 0;

const dropImageDirective: ObjectDirective<HTMLElement, DropImageOptions> = {
  mounted(el, binding: DirectiveBinding<DropImageOptions>) {
    const highlightStyle = binding.value.highlightStyle || { backgroundColor: "#f0f0f0" };

    el.addEventListener("dragover", (event) => event.preventDefault());
    el.addEventListener("dragenter", () => applyStyle(el, highlightStyle));
    el.addEventListener("dragleave", () => removeStyle(el, highlightStyle));
    el.addEventListener("drop", (event) => {
      event.preventDefault();
      event.stopPropagation(); // 阻止事件冒泡
      removeStyle(el, highlightStyle);
      
      dropEventCounter++;
      const currentCount = dropEventCounter;
      
      // 检查是否有JSON数据拖拽（素材拖拽）
      const jsonData = event.dataTransfer!.getData('application/json');
      
      if (jsonData) {
        try {
          const dragData = JSON.parse(jsonData);
          
          // 获取鼠标释放位置
          const [canvas] = useCanvas();
          const pointer = canvas.getPointer(event, false);
          const mousePosition = { x: pointer.x, y: pointer.y };
          
          if (dragData.type === 'line') {
            const { createLineElement } = useHandleCreate();
            const strokeDashArray: [number, number] | undefined = 
              dragData.data.style === "dashed" ? [6, 6] : undefined;
            createLineElement(
              dragData.data.data, 
              dragData.data.points[0], 
              dragData.data.points[1], 
              strokeDashArray,
              mousePosition
            );
            return;
          }
          if (dragData.type === 'path') {
            const { createPathElement, createShapeElement } = useHandleCreate();
            // 如果是矩形路径，使用 Rect 类型以支持圆角
            if (dragData.data.path === "M 0 0 L 200 0 L 200 200 L 0 200 Z") {
              createShapeElement('rect', {}, mousePosition);
            } else {
              createPathElement(dragData.data.path, mousePosition);
            }
            return;
          }
          if (dragData.type === 'text') {
            const { createTextElement } = useHandleCreate();
            createTextElement(
              dragData.data.fontSize, 
              dragData.data.textStyle, 
              dragData.data.textHollow,
              getTranslate()("default.textValue"),
              mousePosition
            );
            return;
          }
          if (dragData.type === 'arcText') {
            const { createArcTextElement } = useHandleCreate();
            createArcTextElement(dragData.data.fontSize, 'transverse', false, '双击修改文字', mousePosition);
            return;
          }
          if (dragData.type === 'barcode') {
            const { createBarCodeElement } = useHandleCreate();
            const codeOption = {
              format: "pharmacode",
              lineColor: "#0aa",
              width: 4,
              height: 40,
              displayValue: false,
            };
            
            // 创建临时SVG元素用于JsBarCode
            const tempSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            tempSvg.setAttribute("id", "temp-barcode");
            document.body.appendChild(tempSvg);
            
            try {
              JsBarCode(tempSvg, "1234", codeOption);
              const s = new XMLSerializer().serializeToString(tempSvg);
              const src = `data:image/svg+xml;base64,` + btoa(s);
              createBarCodeElement(src, "1234", codeOption as any, mousePosition);
            } finally {
              // 清理临时元素
              document.body.removeChild(tempSvg);
            }
            return;
          }
          if (dragData.type === 'qrcode') {
            const { createQRCodeElement } = useHandleCreate();
            const codeOption = {
              codeStyle: 'A1' as any,
              codeSpace: true,
              codeError: 0,
            };
            
            // 使用beautify-qrcode生成二维码
            const qrCodeData = encodeData({
              text: dragData.data.content || window.location.href,
              width: 118,
              height: 118,
              correctLevel: 0,
              isSpace: true,
            });
            const qrCodeSvg = rendererRect(qrCodeData);
            const src = `data:image/svg+xml;base64,` + btoa(qrCodeSvg);
            createQRCodeElement(src, codeOption, dragData.data.content || window.location.href, mousePosition);
            return;
          }
          if (dragData.type === 'aiImage') {
            return;
          }
          if (dragData.type === 'shape') {
            const { createShapeElement } = useHandleCreate();
            createShapeElement(dragData.data.type, dragData.data.options, mousePosition);
            return;
          }
          if (dragData.type === 'businessContainer') {
            const { createBusinessContainerElement } = useHandleCreate();
            createBusinessContainerElement(mousePosition);
            return;
          }
          // 20260318-开发-新增7个独立业务组件的拖拽处理
          if (dragData.type === 'businessComponent') {
            const { createBusinessComponentElement } = useHandleCreate();
            createBusinessComponentElement(dragData.data.contentType, mousePosition);
            return;
          }
        } catch (error) {
          console.error('解析拖拽数据失败:', error);
        }
      }
      
      // 处理文件拖拽
      const files = event.dataTransfer!.files;
      if (binding.value.uploadFunction && typeof binding.value.uploadFunction === "function") {
        binding.value.uploadFunction(files);
      } else if (binding.value.url) {
        defaultUpload(files, binding.value.url);
      }
    });
  },
};

export default dropImageDirective;

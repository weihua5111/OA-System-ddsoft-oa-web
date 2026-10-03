import type { Object as FabricObject, ImageSource } from 'fabric';
import { Image, classRegistry } from 'fabric';
import type { BarcodeProps } from '@/views/design/types/canvas';

export class BarCode extends Image {
  constructor(element: ImageSource, options?: FabricObject<BarcodeProps>) {
    super(element, { filters: [], ...options });
  }
}

classRegistry.setClass(BarCode, 'BarCode');

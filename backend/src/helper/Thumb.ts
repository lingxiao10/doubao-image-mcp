import sharp from 'sharp';

// 给 AI 看的小预览图（512px JPEG），失败返回 null，不影响主流程
export class Thumb {
  static async jpegBase64(abs: string, size = 512): Promise<string | null> {
    try {
      const buf = await sharp(abs).resize(size, size, { fit: 'inside' }).jpeg({ quality: 78 }).toBuffer();
      return buf.toString('base64');
    } catch {
      return null;
    }
  }
}

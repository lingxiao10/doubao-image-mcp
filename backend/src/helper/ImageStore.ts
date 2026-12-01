import fs from 'node:fs';
import path from 'node:path';
import { AppConfig } from '../config/AppConfig';

// 生成图的本地存储：data/images/<yyyymm>/<id>.<ext>，数据库只记相对路径
export class ImageStore {
  static save(id: string, ext: string, bytes: Buffer, at: number): string {
    const d = new Date(at);
    const dir = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const rel = `${dir}/${id}.${ext === 'png' ? 'png' : 'jpeg'}`;
    const abs = path.join(AppConfig.IMAGE_DIR, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs + '.tmp', bytes);
    fs.renameSync(abs + '.tmp', abs);
    return rel;
  }

  static absolute(rel: string): string {
    return path.join(AppConfig.IMAGE_DIR, rel);
  }
}

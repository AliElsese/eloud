import { BadRequestException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface.js';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { diskStorage } from 'multer';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function getUploadsRoot(): string {
  return process.env.VERCEL
    ? join(tmpdir(), 'uploads')
    : join(process.cwd(), 'uploads');
}

export function createImageMulterOptions(folder: string): MulterOptions {
  const destination = join(getUploadsRoot(), folder);

  return {
    storage: diskStorage({
      destination: (_req, _file, callback) => {
        mkdirSync(destination, { recursive: true });
        callback(null, destination);
      },
      filename: (_req, file, callback) => {
        const extension = extname(file.originalname).toLowerCase();
        const uniqueName = `${Date.now()}-${randomUUID()}${extension}`;
        callback(null, uniqueName);
      },
    }),
    limits: {
      fileSize: MAX_IMAGE_SIZE_BYTES,
    },
    fileFilter: (_req, file, callback) => {
      if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
        callback(
          new BadRequestException(
            'Only image files (jpeg, png, webp, gif) are allowed',
          ),
          false,
        );
        return;
      }
      callback(null, true);
    },
  };
}

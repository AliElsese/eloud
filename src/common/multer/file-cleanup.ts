import { unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { getUploadsRoot } from './multer-options.js';

export async function removeUploadedFile(
  relativeUrlPath?: string | null,
): Promise<void> {
  if (!relativeUrlPath || !relativeUrlPath.startsWith('/uploads/')) {
    return;
  }

  const relativeInsideUploads = relativeUrlPath.replace(/^\/uploads\/+/, '');
  const fullPath = join(getUploadsRoot(), relativeInsideUploads);

  try {
    await unlink(fullPath);
  } catch {
    // Ignore missing files during cleanup
  }
}

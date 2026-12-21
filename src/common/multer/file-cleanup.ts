import { unlink } from 'node:fs/promises';
import { join } from 'node:path';

export async function removeUploadedFile(
  relativeUrlPath?: string | null,
): Promise<void> {
  if (!relativeUrlPath || !relativeUrlPath.startsWith('/uploads/')) {
    return;
  }

  const normalized = relativeUrlPath.replace(/^\/+/, '');
  const fullPath = join(process.cwd(), normalized);

  try {
    await unlink(fullPath);
  } catch {
    // Ignore missing files during cleanup
  }
}

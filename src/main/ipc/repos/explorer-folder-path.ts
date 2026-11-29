import { realpath } from 'node:fs/promises'
import { isAbsolute, resolve } from 'node:path'
import { isDescendantOrEqualExact } from '../../filesystem/local-file-io/filesystem-path-containment'
import { findSymlinkBelowRoot } from '../../filesystem/local-file-io/filesystem-symlink-ancestor'
import { isWindowsReservedDeviceName } from '../filesystem/access/automatic-load-path-text'

export async function resolveExplorerFolderPath(
  root: string,
  relativePath: string
): Promise<string> {
  if (
    typeof relativePath !== 'string' ||
    isAbsolute(relativePath) ||
    relativePath.includes('\0') ||
    (process.platform === 'win32' && /[\\:]/.test(relativePath)) ||
    relativePath
      .split('/')
      .some((part) => part === '..' || part === '.' || isWindowsReservedDeviceName(part))
  ) {
    throw new Error('Invalid folder path')
  }
  const path = resolve(root, relativePath)
  if (
    !isDescendantOrEqualExact(path, root) ||
    (await realpath(root)) !== root ||
    (await findSymlinkBelowRoot(root, path, 'first'))
  ) {
    throw new Error('Folder path is outside the selection')
  }
  const target = await realpath(path)
  if (!isDescendantOrEqualExact(target, root)) {
    throw new Error('Folder path is outside the selection')
  }
  return target
}

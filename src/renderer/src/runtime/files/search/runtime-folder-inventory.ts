import { getRelativePathInsideRoot, joinPath } from '@/lib/path'
import {
  FILE_READ_DIR_MAX_PAGE_ENTRIES,
  type DirEntryCursor
} from '../../../../../shared/file-listing/file-dir-page'
import { QUICK_OPEN_LISTING_MAX_RESULTS } from '../../../../../shared/quick-open/quick-open-listing-limits'
import { readRuntimeDirectoryPage } from '../reads/runtime-directory-page-client'
import type { RuntimeFileOperationArgs } from '../runtime-file-client-types'

/** Paired listAll addresses a whole workspace. Page only the selected subtree instead. */
export async function listRuntimeFolderInventory(
  context: RuntimeFileOperationArgs,
  directory: string,
  excluded: readonly string[],
  signal: AbortSignal
): Promise<{ files: string[]; truncated: boolean }> {
  const root = context.worktreePath
  if (
    context.target.kind !== 'environment' ||
    !context.worktreeId ||
    !root ||
    !getRelativePathInsideRoot(directory, root)
  ) {
    throw new Error('Folder is outside the paired workspace')
  }
  const pending = [directory]
  const files: string[] = []
  let pages = 0
  while (pending.length) {
    const parent = pending.pop()!
    let after: DirEntryCursor | undefined
    for (;;) {
      signal.throwIfAborted()
      if (++pages > 512) {
        return { files, truncated: true }
      }
      const page = await readRuntimeDirectoryPage(
        context,
        parent,
        { after, limit: FILE_READ_DIR_MAX_PAGE_ENTRIES },
        { followSymlinks: false }
      )
      signal.throwIfAborted()
      for (const entry of page.entries) {
        if (
          !entry.name ||
          entry.name === '.' ||
          entry.name === '..' ||
          entry.name === '.git' ||
          entry.name === 'node_modules' ||
          /[\\/]/.test(entry.name) ||
          entry.isSymlink
        ) {
          continue
        }
        const path = joinPath(parent, entry.name)
        if (excluded.some((exclusion) => getRelativePathInsideRoot(path, exclusion) !== null)) {
          continue
        }
        if (entry.isDirectory) {
          pending.push(path)
        } else {
          files.push(getRelativePathInsideRoot(path, root)!)
        }
        if (files.length + pending.length >= QUICK_OPEN_LISTING_MAX_RESULTS) {
          return { files, truncated: true }
        }
      }
      const last = page.entries.at(-1)
      if (!page.hasMore || !last) {
        break
      }
      after = { name: last.name, isDirectory: last.isDirectory }
    }
  }
  return { files, truncated: false }
}

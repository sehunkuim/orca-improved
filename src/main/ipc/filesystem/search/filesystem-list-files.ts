import type { RuntimeStore as Store } from '../../../runtime/construction/runtime-store-contract'
import { resolveAuthorizedPath } from '../access/filesystem-auth'
import { getLocalGitOptionsForRegisteredWorktree } from '../../worktrees/local-worktree-runtime-options'
import { throwIfFileListingCancelled } from '../../../../shared/file-listing/file-listing-cancellation'
import { listFilesAtAuthorizedRoot } from './authorized-folder-file-list'

export type AuthorizedFolderListing = {
  authorizedRootPath: string
  rootPath?: string
  distro?: string
  excludePaths?: string[]
  signal?: AbortSignal
  maxResults?: number
  maxSerializedBytes?: number
  pathFilter?: (relativePath: string) => boolean
  options?: { includeIgnored?: boolean; followSymlinks?: boolean; candidatePaths?: string[] }
}

export async function listQuickOpenFiles(
  rootPath: string,
  store: Store,
  excludePaths?: string[],
  signal?: AbortSignal,
  maxResults?: number,
  maxSerializedBytes?: number,
  /** Applied before `maxResults`, so the cap counts matches rather than scanned files. */
  pathFilter?: (relativePath: string) => boolean,
  options: { includeIgnored?: boolean; followSymlinks?: boolean; candidatePaths?: string[] } = {}
): Promise<string[]> {
  throwIfFileListingCancelled(signal)
  const authorizedRootPath = await resolveAuthorizedPath(rootPath, store)
  return listFilesAtAuthorizedRoot({
    authorizedRootPath,
    rootPath,
    distro: getLocalGitOptionsForRegisteredWorktree(store, rootPath, authorizedRootPath).wslDistro,
    excludePaths,
    signal,
    maxResults,
    maxSerializedBytes,
    pathFilter,
    options
  })
}

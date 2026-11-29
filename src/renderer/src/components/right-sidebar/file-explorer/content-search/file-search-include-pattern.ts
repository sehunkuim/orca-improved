import { getRelativePathInsideRoot } from '@/lib/path'
import { splitSearchGlobPatterns } from '../../../../../../shared/file-search/text-search-glob-patterns'
import { normalizeRelativePath } from '../../../../../../shared/file-access/cross-platform-path'

const SEARCH_GLOB_LITERAL_META = new Set(['\\', '*', '?', '[', ']', '{', '}', '!', ','])

function escapeSearchGlobLiteralSegment(segment: string): string {
  let escaped = ''
  for (const ch of segment) {
    escaped += SEARCH_GLOB_LITERAL_META.has(ch) ? `\\${ch}` : ch
  }
  return escaped
}

/** Append /** because bare folder globs are literal paths in ripgrep/git grep and do not recurse. */
export function folderRelativePathToIncludeGlob(relativePath: string): string {
  const normalized = normalizeRelativePath(relativePath).replace(/\/+$/, '')
  if (!normalized) {
    return ''
  }
  const escaped = normalized.split('/').map(escapeSearchGlobLiteralSegment).join('/')
  return `${escaped}/**`
}

export function scopedSearchPatterns(
  workspace: string,
  directory: string,
  paired: boolean,
  include?: string,
  exclude?: string
): { includePattern?: string; excludePattern?: string } {
  const scope = getRelativePathInsideRoot(directory, workspace)
  if (scope === null || scope.split(/[\\/]/).some((part) => part === '..' || part === '.')) {
    throw new Error('Search folder is outside the workspace')
  }
  if (!paired || !scope) {
    return { includePattern: include || undefined, excludePattern: exclude || undefined }
  }
  const subtree = folderRelativePathToIncludeGlob(scope)
  const prefix = subtree.slice(0, -2)
  const scoped = (patterns: string) =>
    splitSearchGlobPatterns(patterns)
      .map((part) => prefix + (part.includes('/') ? part.replace(/^\/+/, '') : `**/${part}`))
      .join(',')
  return {
    includePattern: include ? scoped(include) : subtree,
    excludePattern: exclude ? scoped(exclude) : undefined
  }
}

export function selectedExplorerFolderRelativePath(activeElement: Element | null): string | null {
  const explorerShell = activeElement?.closest('[data-orca-explorer-shell]')
  return explorerShell?.getAttribute('data-selected-folder-relative-path') ?? null
}

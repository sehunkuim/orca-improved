export type ExplorerFolder = { token: string; path: string }
export type ExplorerFolderRequest = {
  token: string
  relativePath: string
  mode: 'browse' | 'names' | 'contents' | 'preview'
  query: string
}
export type ExplorerFolderResult = {
  entries: { path: string; directory: boolean; snippet?: string }[]
  preview?: string
  truncated?: boolean
}

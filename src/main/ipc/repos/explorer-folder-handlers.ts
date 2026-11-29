import { ipcMain, type BrowserWindow } from 'electron'
import { isAbsolute } from 'node:path'
import {
  bundledRipgrepCommandAsync,
  bundledRipgrepUnavailableError
} from '../../ripgrep/bundled-ripgrep-path'
import { randomUUID } from 'node:crypto'
import { opendir, realpath } from 'node:fs/promises'
import { resolveExplorerFolderPath } from './explorer-folder-path'
import type {
  ExplorerFolderRequest,
  ExplorerFolderResult
} from '../../../shared/file-listing/explorer-folder'
import {
  pathMatchesFileNameFilterTokens,
  splitFileNameFilterTokens
} from '../../../shared/file-listing/file-name-filter-tokens'
import { readLocalFileContent } from '../../filesystem/local-file-io/filesystem-file-content-inspection'
import {
  isDeviceNamespacePath,
  isNetworkSharePath
} from '../filesystem/access/automatic-load-path-text'
import { isWslUncPath } from '../../../shared/file-access/wsl-paths'
import { runBundledRipgrepTextSearch } from '../../ripgrep/bundled-ripgrep-text-search'
import { listFilesAtAuthorizedRoot } from '../filesystem/search/authorized-folder-file-list'
import { showSingleFlightOpenDialog } from '../dialogs/single-flight-open-dialog'

const limit = 1000

export function registerExplorerFolderHandlers(mainWindow: BrowserWindow): void {
  let grant: { token: string; root: string; controller?: AbortController } | null = null
  function clear(): void {
    grant?.controller?.abort()
    grant = null
  }
  mainWindow.webContents.on('did-start-navigation', (_event, _url, inPlace, mainFrame) => {
    if (mainFrame && !inPlace) {
      clear()
    }
  })
  mainWindow.webContents.once('destroyed', clear)
  for (const channel of [
    'repos:pickExplorerFolder',
    'repos:readExplorerFolder',
    'repos:closeExplorerFolder'
  ]) {
    ipcMain.removeHandler(channel)
  }
  function checkSender(event: Electron.IpcMainInvokeEvent): void {
    if (
      event.sender !== mainWindow.webContents ||
      event.senderFrame !== mainWindow.webContents.mainFrame
    ) {
      throw new Error('Folder access denied')
    }
  }
  ipcMain.handle('repos:pickExplorerFolder', async (event) => {
    checkSender(event)
    const result = await showSingleFlightOpenDialog(
      { properties: ['openDirectory'], title: 'Browse local folder (read-only)' },
      mainWindow
    )
    if (result.canceled || !result.filePaths[0]) {
      return null
    }
    const selected = result.filePaths[0]
    const local = (path: string): boolean =>
      !isDeviceNamespacePath(path) && !isNetworkSharePath(path) && !isWslUncPath(path)
    if (!local(selected)) {
      throw new Error('Choose a local folder')
    }
    const root = await realpath(selected)
    if (!local(root)) {
      throw new Error('Choose a local folder')
    }
    checkSender(event)
    clear()
    grant = { root, token: randomUUID() }
    return { path: root, token: grant.token }
  })
  ipcMain.handle('repos:closeExplorerFolder', (event, token: string) => {
    checkSender(event)
    if (grant?.token === token) {
      clear()
    }
  })
  ipcMain.handle(
    'repos:readExplorerFolder',
    async (event, request: ExplorerFolderRequest): Promise<ExplorerFolderResult> => {
      checkSender(event)
      if (!grant || grant.token !== request.token) {
        throw new Error('Folder access expired')
      }
      const { root } = grant
      grant.controller?.abort()
      const controller = new AbortController()
      grant.controller = controller
      const { mode, relativePath, query } = request
      if (typeof query !== 'string' || query.length > 2048) {
        throw new Error('Invalid folder query')
      }
      const target = await resolveExplorerFolderPath(root, relativePath)
      controller.signal.throwIfAborted()
      if (mode === 'preview') {
        const file = await readLocalFileContent(target)
        return { entries: [], preview: file.isBinary ? 'Binary file' : file.content }
      }
      const child = (name: string): string => (relativePath ? `${relativePath}/${name}` : name)
      if (mode === 'browse') {
        const entries: ExplorerFolderResult['entries'] = []
        for await (const entry of await opendir(target)) {
          controller.signal.throwIfAborted()
          if (entry.isDirectory() || entry.isFile()) {
            entries.push({ path: child(entry.name), directory: entry.isDirectory() })
          }
          if (entries.length === limit) {
            break
          }
        }
        entries.sort(
          (a, b) => Number(b.directory) - Number(a.directory) || a.path.localeCompare(b.path)
        )
        return { entries, truncated: entries.length === limit }
      }
      if (!query.trim()) {
        return { entries: [] }
      }
      if (!isAbsolute(await bundledRipgrepCommandAsync())) {
        throw bundledRipgrepUnavailableError()
      }
      if (mode === 'contents') {
        const results = await runBundledRipgrepTextSearch({
          options: { rootPath: target, query, maxResults: limit },
          rootPath: target,
          resultRootPath: target,
          signal: controller.signal,
          onSpawn: () => () => {}
        })
        return {
          entries: results.files.map((file) => ({
            path: child(file.relativePath),
            directory: false,
            snippet: file.matches[0]?.lineContent
          })),
          truncated: results.truncated
        }
      }
      if (mode !== 'names') {
        throw new Error('Invalid folder operation')
      }
      const tokens = splitFileNameFilterTokens(query)
      const files = await listFilesAtAuthorizedRoot({
        authorizedRootPath: target,
        signal: controller.signal,
        maxResults: limit,
        pathFilter: (path) => pathMatchesFileNameFilterTokens(path, tokens),
        options: { includeIgnored: false }
      })
      return {
        entries: files.map((path) => ({ path: child(path), directory: false })),
        truncated: files.length === limit
      }
    }
  )
}

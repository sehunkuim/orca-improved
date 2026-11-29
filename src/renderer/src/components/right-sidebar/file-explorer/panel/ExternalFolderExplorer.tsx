import { useEffect, useState } from 'react'
import { ArrowLeft, Folder, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { basename, joinPath } from '@/lib/path'
import type {
  ExplorerFolder,
  ExplorerFolderResult
} from '../../../../../../shared/file-listing/explorer-folder'
import { FileExplorerQueryStrip } from './FileExplorerQueryStrip'
import { FileExplorerNameFilter } from './FileExplorerNameFilter'

export function ExternalFolderExplorer({
  folder,
  onReset
}: {
  folder: ExplorerFolder
  onReset: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const [directory, setDirectory] = useState('')
  const [file, setFile] = useState<string | null>(null)
  const [view, setView] = useState<'files' | 'search'>('files')
  const [queries, setQueries] = useState({ files: '', search: '' })
  const [revision, refresh] = useState(0)
  const query = queries[view]
  const mode = file ? 'preview' : view === 'search' ? 'contents' : query.trim() ? 'names' : 'browse'
  const path = file ?? directory
  const key = JSON.stringify([folder.token, mode, path, query, revision])
  const [settled, setSettled] = useState<{
    key: string
    data?: ExplorerFolderResult
    error?: string
  } | null>(null)
  useEffect(() => {
    let current = true
    const timer = window.setTimeout(
      () => {
        void window.api.repos
          .readExplorerFolder({ token: folder.token, mode, relativePath: path, query })
          .then((data) => {
            if (current) {
              setSettled({ key, data })
            }
          })
          .catch((error: unknown) => {
            if (current) {
              setSettled({ key, error: String(error) })
            }
          })
      },
      mode === 'contents' || mode === 'names' ? 180 : 0
    )
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [key, folder.token, mode, path, query])
  const result = settled?.key === key ? settled : null
  const scope = joinPath(folder.path, directory)
  function updateQuery(value: string): void {
    setFile(null)
    setQueries({ ...queries, [view]: value })
  }
  return (
    <section className="flex min-h-0 flex-1 flex-col text-xs">
      <div className="flex items-center justify-between border-b border-border px-2 py-1">
        <Button variant="ghost" size="xs" onClick={onReset}>
          <ArrowLeft />
          {t('fileExplorer.resetWorkspace', 'Back to workspace')}
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={t('fileExplorer.refreshFolder', 'Refresh folder')}
          onClick={() => refresh(revision + 1)}
        >
          <RotateCw />
        </Button>
      </div>
      <div className="min-w-0 px-2 py-1">
        <div className="text-muted-foreground">
          {t('fileExplorer.localReadOnly', 'Local folder · Read-only')}
        </div>
        <div className="break-all font-mono">{scope}</div>
      </div>
      {(file || directory) && (
        <Button
          variant="ghost"
          size="xs"
          className="self-start"
          onClick={() => {
            if (file) {
              setFile(null)
            } else {
              setDirectory(directory.split('/').slice(0, -1).join('/'))
            }
          }}
        >
          <ArrowLeft />
          {file ? basename(file) : '..'}
        </Button>
      )}
      <FileExplorerQueryStrip
        view={view}
        onSelectView={(next) => {
          setFile(null)
          setView(next)
        }}
      >
        <FileExplorerNameFilter
          view={view}
          scopeLabel={basename(scope) || scope}
          query={query}
          loading={!result}
          onQueryChange={updateQuery}
          onClear={() => updateQuery('')}
        />
      </FileExplorerQueryStrip>
      <div className="min-h-0 flex-1 overflow-auto scrollbar-sleek px-2 py-1">
        {result?.error && (
          <p role="alert" className="text-destructive">
            {result.error}
          </p>
        )}
        {result?.data?.preview !== undefined && (
          <pre className="whitespace-pre-wrap break-all">{result.data.preview}</pre>
        )}
        {result?.data?.entries.map((entry) => (
          <button
            key={entry.path}
            type="button"
            className="flex w-full flex-col rounded-sm px-1 py-1 text-left hover:bg-accent"
            onClick={() => {
              if (entry.directory) {
                setDirectory(entry.path)
              } else {
                setFile(entry.path)
              }
            }}
          >
            <span className="flex min-w-0 items-center gap-1 break-all">
              {entry.directory && <Folder className="size-3 shrink-0" />}
              {mode === 'browse' ? basename(entry.path) : entry.path}
            </span>
            {entry.snippet && (
              <span className="line-clamp-2 text-muted-foreground">{entry.snippet}</span>
            )}
          </button>
        ))}
        {result?.data?.truncated && (
          <p>
            {t(
              'fileExplorer.limitResults',
              'Result limit reached. Narrow the search or choose a subfolder.'
            )}
          </p>
        )}
        {result?.data &&
          !file &&
          !result.data.entries.length &&
          (view !== 'search' || query.trim()) && (
            <p className="text-muted-foreground">{t('fileExplorer.noEntries', 'No files found')}</p>
          )}
      </div>
    </section>
  )
}

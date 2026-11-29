import React, { useState } from 'react'
import { useActiveWorktree } from '@/store/workspaces/selection/use-selected-worktree'
import { useAppStore } from '@/store/index'
import { getRelativePathInsideRoot } from '@/lib/path'
import { FILE_EXPLORER_FULL_ROOT } from '../../../../../../shared/file-listing/file-explorer-display-root'
import type { ExplorerFolder } from '../../../../../../shared/file-listing/explorer-folder'
import { ExternalFolderExplorer } from './ExternalFolderExplorer'

export type WorkspaceExplorerProps = {
  onPickFolder?: (focus: (relativePath: string) => void) => void
}

export function FileExplorerRoute({
  local,
  WorkspaceExplorer
}: {
  local: boolean
  WorkspaceExplorer: React.ComponentType<WorkspaceExplorerProps>
}): React.JSX.Element {
  const [folder, setFolder] = useState<ExplorerFolder | null>(null)
  const [pickError, setPickError] = useState('')
  const current = React.useRef(false)
  React.useEffect(() => {
    current.current = true
    return () => {
      current.current = false
    }
  }, [])
  const workspace = useActiveWorktree()
  React.useEffect(
    () => () => {
      if (folder) {
        void window.api.repos.closeExplorerFolder(folder.token)
      }
    },
    [folder]
  )
  if (folder) {
    return (
      <ExternalFolderExplorer
        folder={folder}
        onReset={() => {
          if (workspace) {
            useAppStore
              .getState()
              .setExplorerDisplayRootForWorktree(workspace.id, FILE_EXPLORER_FULL_ROOT)
          }
          setFolder(null)
        }}
      />
    )
  }
  return (
    <>
      {pickError && (
        <div role="alert" className="px-2 text-xs text-destructive">
          {pickError}
        </div>
      )}
      <WorkspaceExplorer
        onPickFolder={
          local
            ? (focus) => {
                setPickError('')
                void window.api.repos
                  .pickExplorerFolder()
                  .then(async (picked) => {
                    if (!picked) {
                      return
                    }
                    const inside = getRelativePathInsideRoot(picked.path, workspace?.path ?? null)
                    if (!current.current || inside !== null) {
                      await window.api.repos.closeExplorerFolder(picked.token)
                      if (current.current && inside !== null) {
                        focus(inside)
                      }
                    } else {
                      setFolder(picked)
                    }
                  })
                  .catch((error: unknown) => {
                    if (current.current) {
                      setPickError(String(error))
                    }
                  })
              }
            : undefined
        }
      />
    </>
  )
}

import { useCallback, useMemo, useState } from 'react'
import { useAppStore } from '@/store/index'
import type { Worktree } from '../../../../../../shared/worktree/types'
import {
  getExplorerDisplayRootOptions,
  resolveExplorerDisplayRootChoice
} from './file-explorer-display-root'
import { FILE_EXPLORER_FULL_ROOT } from '../../../../../../shared/file-listing/file-explorer-display-root'

export function useFileExplorerRootNavigation(
  worktreeId: string | null,
  worktree: Worktree | null
) {
  const [focusedFolder, setFocusedFolder] = useState<string | null>(null)
  const savedRoot = useAppStore((s) =>
    worktreeId ? s.explorerDisplayRootByWorktree[worktreeId] : undefined
  )
  const sparseOptions = useMemo(() => getExplorerDisplayRootOptions(worktree), [worktree])
  const choice = focusedFolder ?? resolveExplorerDisplayRootChoice(sparseOptions, savedRoot)
  const options = sparseOptions ?? [
    { value: FILE_EXPLORER_FULL_ROOT, label: worktree?.path ?? '/' }
  ]
  const displayedOptions =
    focusedFolder && !options.some((o) => o.value === focusedFolder)
      ? [...options, { value: focusedFolder, label: focusedFolder }]
      : options
  const [returnTarget, setReturnTarget] = useState<{ worktreeId: string; choice: string } | null>(
    null
  )
  const selectRoot = useCallback(
    (value: string) => {
      if (!worktreeId || value === focusedFolder) {
        return
      }
      setFocusedFolder(null)
      setReturnTarget(null)
      const state = useAppStore.getState()
      state.clearPendingExplorerReveal()
      state.setExplorerDisplayRootForWorktree(worktreeId, value)
    },
    [worktreeId, focusedFolder]
  )
  const revealOutsideRoot = useCallback(() => {
    if (!worktreeId || choice === FILE_EXPLORER_FULL_ROOT) {
      return
    }
    setFocusedFolder(null)
    setReturnTarget({ worktreeId, choice })
    useAppStore.getState().setExplorerDisplayRootForWorktree(worktreeId, FILE_EXPLORER_FULL_ROOT)
  }, [worktreeId, choice])
  const returnRoot =
    choice === FILE_EXPLORER_FULL_ROOT && returnTarget?.worktreeId === worktreeId
      ? (options?.find((option) => option.value === returnTarget.choice) ?? null)
      : null
  function focusFolder(relativePath: string): void {
    if (relativePath) {
      useAppStore.getState().clearPendingExplorerReveal()
      setFocusedFolder(relativePath)
    } else {
      selectRoot(FILE_EXPLORER_FULL_ROOT)
    }
  }
  return {
    choice,
    options: displayedOptions,
    focusFolder,
    selectRoot,
    revealOutsideRoot,
    returnRoot
  }
}

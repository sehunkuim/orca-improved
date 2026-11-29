import { Globe2, SquareTerminal, PanelsTopLeft } from 'lucide-react'
import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { getBrowserTabLabel } from '@/components/tab-bar/browser-tabs/browser-tab-label'
import { useTranslate } from '@/i18n/use-translate'
import { useStructuredChatTabConversationName } from '@/runtime/native-chat/naming/structured-conversation-name'
import { useAppStore } from '@/store'
import { selectActiveTabForWorktree } from '@/store/slices/tabs/active-tab-selection'
import { formatAgentTypeLabel } from '../../../../../../shared/agent-status/presentation/agent-type-label'
import { getWorktreeHostIdentity } from '../../../../../../shared/worktree/host-qualified-identity'
import type { Worktree } from '../../../../../../shared/worktree/types'
import {
  resolveTerminalTabTitle,
  resolveUnifiedTabLabel
} from '../../../../../../shared/workspace-layout/tab-groups/tab-title-resolution'

export function WorkspaceRecentActivity({
  worktree
}: {
  worktree: Worktree
}): React.JSX.Element | null {
  const t = useTranslate()
  const workspaceKey = useAppStore((state) =>
    state.unifiedTabsByWorktree[getWorktreeHostIdentity(worktree)]
      ? getWorktreeHostIdentity(worktree)
      : worktree.id
  )
  const tab = useAppStore((state) => {
    const belongsToHost = (entry: { executionHostId?: string }) =>
      !worktree.hostId || !entry.executionHostId || entry.executionHostId === worktree.hostId
    const active = selectActiveTabForWorktree(state, workspaceKey)
    if (active && belongsToHost(active)) {
      return active
    }
    return (state.unifiedTabsByWorktree[workspaceKey] ?? []).reduce<typeof active>(
      (latest, entry) => {
        if (!belongsToHost(entry)) {
          return latest
        }
        return !latest ||
          (entry.lastFocusedAt ?? entry.createdAt) > (latest.lastFocusedAt ?? latest.createdAt)
          ? entry
          : latest
      },
      null
    )
  })
  const browser = useAppStore((state) =>
    tab?.contentType === 'browser'
      ? state.browserTabsByWorktree[workspaceKey]?.find((entry) => entry.id === tab.entityId)
      : undefined
  )
  const terminal = useAppStore((state) =>
    tab?.contentType === 'terminal'
      ? state.tabsByWorktree[workspaceKey]?.find((entry) => entry.id === tab.entityId)
      : undefined
  )
  const terminalAgent = useAppStore((state) =>
    terminal
      ? (state.agentStatusByPaneKey.projection.list(worktree.id).find((row) => row.tab === terminal)
          ?.agentType ?? terminal.launchAgent)
      : undefined
  )
  const generatedTitles = useAppStore((state) => state.settings?.tabAutoGenerateTitle === true)
  const chatName = useStructuredChatTabConversationName(
    tab?.contentType === 'agent-session' ? tab : undefined
  )

  if (!tab) {
    return null
  }

  const agent = tab.agentSessionAgent ?? terminalAgent
  const tabLabel = resolveUnifiedTabLabel(tab, generatedTitles)
  const isBrowser = tab.contentType === 'browser'
  const isTerminal = tab.contentType === 'terminal'
  const isChat = tab.contentType === 'agent-session'
  const kind = agent
    ? agent === 'claude'
      ? 'Claude Code'
      : formatAgentTypeLabel(agent)
    : isBrowser
      ? t('sidebar.workspaceRecentActivity.web', 'Web')
      : isTerminal
        ? t('sidebar.workspaceRecentActivity.terminal', 'Terminal')
        : isChat
          ? t('sidebar.workspaceRecentActivity.chat', 'Chat')
          : ''
  const title =
    isBrowser && browser
      ? getBrowserTabLabel(browser, t)
      : isChat
        ? tab.customLabel?.trim() || chatName || tabLabel
        : terminal
          ? resolveTerminalTabTitle(terminal, generatedTitles, tabLabel)
          : tabLabel
  const summary = kind && title && kind !== title ? `${kind} · ${title}` : kind || title
  if (!summary) {
    return null
  }
  const Icon = isBrowser ? Globe2 : isTerminal ? SquareTerminal : PanelsTopLeft

  return (
    <div
      data-workspace-recent-activity=""
      className="flex min-w-0 items-center gap-1 overflow-clip text-2xs leading-4 text-muted-foreground"
      title={summary}
    >
      {agent ? <AgentTypeIcon agentType={agent} size={12} /> : <Icon className="size-3 shrink-0" />}
      <span className="min-w-0 truncate">{summary}</span>
    </div>
  )
}

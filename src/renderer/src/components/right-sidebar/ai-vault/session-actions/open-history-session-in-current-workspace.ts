import { useAppStore } from '@/store/index'
import { translate } from '@/i18n/i18n'
import { activateAiVaultStructuredSession } from '@/lib/agent-session/open/activate-ai-vault-structured-session'
import { readBotGroups } from '@/lib/bot-group-catalog-snapshot'
import { botGroupRoomOfRow } from '@/lib/bot-group-room-history'
import {
  resolveStructuredAgentSessionOwner,
  structuredAgentSessionTargetForHost
} from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import { folderWorkspaceKey } from '../../../../../../shared/workspace/identity/workspace-scope'
import { adoptsCliConversations } from '../../../../../../shared/agent-session/view/structured-agent-cli-conversation-adoption'
import { createNonSecureContextUuid } from '../../../../../../shared/identifiers/non-secure-context-uuid'
import type { AiVaultSession } from '../../../../../../shared/ai-vault/contracts/ai-vault-types'
import type { AiVaultSearchHit } from '../../../../../../shared/ai-vault/search/ai-vault-search-types'
import {
  canResumeAiVaultSearchHit,
  hasAiVaultSearchHitPath
} from '../search/ai-vault-search-session'
import { openAiVaultSessionLogInOrca } from './ai-vault-session-log-open'
import { isKnownAiVaultResumeWorkspaceTarget } from './ai-vault-session-resume'
import { resolveAiVaultSessionResumeInChatForWorkspace } from './ai-vault-session-resume-in-chat-workspace'
import { resumeAiVaultSessionInNewChat } from './ai-vault-session-resume-in-chat-launch'

export async function openHistorySessionInCurrentWorkspace(
  session: AiVaultSession,
  options: { searchHit?: AiVaultSearchHit; hasOriginalPane: boolean }
): Promise<string | null> {
  const state = useAppStore.getState()
  const workspaceId = state.activeWorktreeId
  if (!workspaceId || !isKnownAiVaultResumeWorkspaceTarget(state, workspaceId)) {
    return translate(
      'auto.components.right.sidebar.AiVaultPanel.openWorkspaceBeforeResuming',
      'Open a workspace before resuming a session.'
    )
  }
  const host = resolveStructuredAgentSessionOwner(state, workspaceId)
  const room = session.structuredSession && botGroupRoomOfRow(readBotGroups(), session)
  const ownerWorkspace = room
    ? folderWorkspaceKey(room.group.folderWorkspaceId)
    : session.structuredSession?.workspaceId
  if (host === session.executionHostId && ownerWorkspace === workspaceId) {
    await activateAiVaultStructuredSession(
      session,
      undefined,
      structuredAgentSessionTargetForHost(host) ?? undefined
    )
    return null
  }
  if (
    !session.structuredSession &&
    !options.hasOriginalPane &&
    (!options.searchHit || canResumeAiVaultSearchHit(options.searchHit)) &&
    adoptsCliConversations(session.agent)
  ) {
    const eligibility = resolveAiVaultSessionResumeInChatForWorkspace({
      session,
      targetWorkspaceId: workspaceId,
      targetState: state,
      settings: state.settings
    })
    if (eligibility.available) {
      await resumeAiVaultSessionInNewChat(
        session,
        session.agent,
        workspaceId,
        createNonSecureContextUuid()
      )
      return null
    }
  }
  if (
    host === session.executionHostId &&
    (!options.searchHit || hasAiVaultSearchHitPath(options.searchHit)) &&
    (await openAiVaultSessionLogInOrca(session, { requireReadOnly: true }))
  ) {
    return null
  }
  return translate(
    'sessionHistory.unavailableInWorkspace',
    'This session cannot resume in this workspace, and a read-only transcript is unavailable.'
  )
}

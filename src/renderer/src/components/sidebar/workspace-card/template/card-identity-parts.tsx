import React from 'react'
import { DetachedHeadBadge } from '@/components/source-control/DetachedHeadBadge'
import { useWslHostDistro, WslHostMark } from '@/components/wsl-host-mark/WslHostMark'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import {
  getWorktreeExecutionHostId,
  parseExecutionHostId
} from '../../../../../../shared/execution-host/execution-host'
import CacheTimer from '../activity/CacheTimer'
import { TruncatedSidebarLabel } from '../../../ui/truncated-sidebar-label'
import type { WorktreeCardController } from '../controller/use-worktree-card-controller'
import {
  WorktreeCardDeleteQuickAction,
  WorktreeCardPrimaryBadge,
  WorktreeCardPrimaryStar,
  WorktreeCardRepoChip,
  WorktreeCardRuntimeHostMark,
  WorktreeCardSparseBadge
} from '../identity/worktree-card-header-items'
import { WorktreeCardNotificationsMutedBadge } from '../identity/WorktreeCardNotificationsMutedBadge'
import { AutoNameFailedIndicator } from '../identity/AutoNameFailedIndicator'
import {
  WorktreeCardConflictBadge,
  WorktreeCardFolderPath
} from '../metadata/worktree-card-meta-items'
import { shouldBeginWorktreeRename } from '../controller/worktree-card-model'
import { WorktreeCardSshHostControl } from '../host/WorktreeCardSshHostControl'
import { WorktreeHostContextBadge } from '../host/WorktreeHostContextBadge'
import { WorktreeTitleInlineRename } from '../identity/WorktreeTitleInlineRename'
import {
  useWorktreeCardRolledUpUnread,
  WorktreeCardTitleStatus
} from '../surface/worktree-card-title-status'
import { WorkspaceRecentActivity } from '../surface/WorkspaceRecentActivity'
import { cardElement } from './card-template-compiler'

type Card = WorktreeCardController
const part = cardElement<Card>

// Why: a parent hover card already shows the full title, so the title skips its own tooltip.
const withoutTitleTooltip = (title: React.ReactElement): React.ReactElement => title

function CardTitle({
  props,
  card
}: {
  props: Readonly<Record<string, unknown>>
  card: Card
}): React.JSX.Element {
  const { affiliateListMode, worktree } = card
  // Bold and the unread dot are one signal: any unread the card speaks for, its own or a hidden one.
  const rolledUpUnread = useWorktreeCardRolledUpUnread()
  const title = (
    <WorktreeTitleInlineRename
      displayName={card.visibleCardTitle}
      disabled={card.isDeleting || affiliateListMode}
      showUnreadEmphasis={card.showUnreadEmphasis || rolledUpUnread}
      dimReadTitle={props.dimWhenRead === true && !card.isActiveSurface}
      className="text-[13px] leading-5"
      editingClassName="flex-1"
      titleWrapper={props.tooltip === false ? withoutTitleTooltip : undefined}
      onEditingChange={affiliateListMode ? undefined : card.setTitleRenaming}
      onRename={card.handleRenameTitle}
      beginEditing={
        !affiliateListMode &&
        shouldBeginWorktreeRename(card.renamingWorktreeId, worktree.id, card.renameRowKey)
      }
      onBeginEditingConsumed={
        affiliateListMode ? undefined : () => card.setRenamingWorktreeId(null)
      }
    />
  )
  if (!showsCompactProjectActivity(card) || card.titleRenaming) {
    return title
  }
  return (
    <div className="grid min-w-0 auto-cols-fr grid-flow-col grid-cols-[minmax(0,max-content)] items-center gap-1.5">
      {title}
      <WorkspaceRecentActivity worktree={worktree} />
    </div>
  )
}

function showsCompactProjectActivity(card: Card): boolean {
  return card.flushSurface && !card.affiliateListMode && !card.compactLine
}

function CardTitleEnd({ card }: { card: Card }): React.JSX.Element | null {
  return showsCompactProjectActivity(card) ? (
    <CardProjectHost card={card} />
  ) : (
    <WorktreeCardTitleStatus />
  )
}

function CardProjectHost({ card }: { card: Card }): React.JSX.Element {
  const t = useTranslate()
  const host = parseExecutionHostId(getWorktreeExecutionHostId(card.worktree, card.repo))
  const hostName = useAppStore((state) => {
    if (host?.kind === 'runtime') {
      return state.runtimeEnvironments.find((environment) => environment.id === host.environmentId)
        ?.name
    }
    if (host?.kind === 'ssh') {
      return (
        state.sshTargetLabels.get(host.targetId) ?? state.removedSshTargetLabels.get(host.targetId)
      )
    }
    return undefined
  })
  const label =
    card.runtimeHostLabel ||
    card.sshTargetLabel ||
    hostName ||
    (host?.kind === 'local'
      ? t('sidebar.workspaceRecentActivity.local', 'Local')
      : host?.kind === 'ssh'
        ? 'SSH'
        : t('sidebar.workspaceRecentActivity.remote', 'Remote'))
  return (
    <WorktreeCardTitleStatus
      trailing={
        <span
          data-worktree-card-host=""
          className="max-w-24 shrink-0 truncate text-3xs text-muted-foreground"
          title={label}
        >
          {label}
        </span>
      }
    />
  )
}

function sshControl(props: Readonly<Record<string, unknown>>, card: Card): React.ReactNode {
  const { repo } = card
  if (!repo?.connectionId) {
    return null
  }
  return (
    <WorktreeCardSshHostControl
      targetId={repo.connectionId}
      targetLabel={card.sshTargetLabel || repo.displayName}
      status={card.sshStatus}
      targetRemoved={card.sshTargetRemoved}
      sshOwnerEnvironmentId={card.sshOwnerEnvironmentId}
      iconOnly={props.iconOnly === true}
      onPointerDown={card.stopQuickActionPointerPropagation}
    />
  )
}

function CardHostBadge({ card, label }: { card: Card; label: string }): React.JSX.Element {
  const wslDistro = useWslHostDistro(getWorktreeExecutionHostId(card.worktree, card.repo))
  return wslDistro ? <WslHostMark distro={wslDistro} /> : <WorktreeHostContextBadge label={label} />
}

function sidebarLabel(text: string, tooltip: unknown): React.ReactNode {
  return (
    <TruncatedSidebarLabel
      text={text}
      variant="meta"
      // Why: a whole-card hover already shows the full identity; a nested tooltip would compete.
      tooltipEnabled={tooltip !== false}
    />
  )
}

export const CARD_IDENTITY_PARTS = {
  Title: part(['dimWhenRead', 'tooltip'], (props, _children, card) => (
    <CardTitle props={props} card={card} />
  )),
  TitleStatus: part([], (_props, _children, card) => <CardTitleEnd card={card} />),
  RepoChip: part(['hasHoverDetails'], (props, _children, card) =>
    card.repo ? (
      <WorktreeCardRepoChip
        repo={card.repo}
        card={card}
        hasHoverDetails={props.hasHoverDetails === true}
      />
    ) : null
  ),
  SshControl: part(['iconOnly'], (props, _children, card) => sshControl(props, card)),
  RuntimeHostMark: part([], (_props, _children, card) => (
    <WorktreeCardRuntimeHostMark
      disconnected={card.isRuntimeDisconnected}
      hostLabel={card.runtimeHostLabel}
    />
  )),
  RenameError: part([], (_props, _children, card) =>
    card.autoNameFailure ? (
      <AutoNameFailedIndicator
        card={card}
        failure={card.autoNameFailure}
        onPointerDown={card.stopQuickActionPointerPropagation}
      />
    ) : null
  ),
  PrimaryBadge: part(['hasHoverDetails'], (props, _children, card) => (
    <WorktreeCardPrimaryBadge card={card} hasHoverDetails={props.hasHoverDetails === true} />
  )),
  PrimaryStar: part([], () => <WorktreeCardPrimaryStar />),
  SparseBadge: part(['hasHoverDetails'], (props, _children, card) => (
    <WorktreeCardSparseBadge
      card={card}
      hasHoverDetails={props.hasHoverDetails === true}
      directories={card.worktree.sparseDirectories}
    />
  )),
  NotificationsMuted: part([], (_props, _children, { worktree }) => (
    <WorktreeCardNotificationsMutedBadge worktreeId={worktree.id} />
  )),
  DeleteQuickAction: part([], (_props, _children, card) => (
    <WorktreeCardDeleteQuickAction
      onPointerDown={card.stopQuickActionPointerPropagation}
      onClick={card.handleWorkspaceQuickAction}
    />
  )),
  MetaRepoBadge: part(['hasHoverDetails'], (props, _children, card) =>
    card.repo ? (
      <WorktreeCardRepoChip
        repo={card.repo}
        card={card}
        hasHoverDetails={props.hasHoverDetails === true}
      />
    ) : null
  ),
  HostBadge: part(['label'], (props, _children, card) => (
    <CardHostBadge card={card} label={typeof props.label === 'string' ? props.label : ''} />
  )),
  Branch: part(['tooltip'], (props, _children, card) => sidebarLabel(card.branch, props.tooltip)),
  IdentityLabel: part(['tooltip'], (props, _children, card) =>
    card.identityDisplay ? sidebarLabel(card.identityDisplay, props.tooltip) : null
  ),
  FolderPath: part([], (_props, _children, { worktree }) => (
    <WorktreeCardFolderPath path={worktree.path} />
  )),
  DetachedHead: part([], (_props, _children, { detachedHeadDisplay }) =>
    detachedHeadDisplay ? (
      <DetachedHeadBadge
        display={detachedHeadDisplay}
        label="sidebar"
        side="right"
        className="h-[16px]"
      />
    ) : null
  ),
  ConflictBadge: part([], (_props, _children, { conflictOperation }) =>
    conflictOperation ? <WorktreeCardConflictBadge operation={conflictOperation} /> : null
  ),
  CacheTimer: part([], (_props, _children, { cacheStartedAt, cacheTtlMs }) =>
    cacheStartedAt != null ? <CacheTimer startedAt={cacheStartedAt} ttlMs={cacheTtlMs} /> : null
  )
}

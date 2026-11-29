import { defineFixture } from '@/component-fixtures/component-fixture'
import { useAppStore } from '@/store'
import { resolveSidebarSlotLayout } from '@/lib/sidebar-slot-layout'
import { WorkspaceSidebarPositionSetting } from '../settings/WorkspaceSidebarPositionSetting'
import { FileExplorerRootSelect } from '../right-sidebar/file-explorer/navigation/FileExplorerRootSelect'
import { FileExplorerNameFilter } from '../right-sidebar/file-explorer/panel/FileExplorerNameFilter'
import WorktreeCard from './workspace-card/surface/WorktreeCard'
import { FIXTURE_REPO, makeWorktree, seedWorkspaces } from './worktree-card-slot-fixture-seeds'

const project = { id: 'demo-atlas', name: 'Atlas Studio', agents: [] }
const scope = 'src/components'

function positionFixture(position: 'left' | 'right') {
  return defineFixture({
    width: 720,
    setup() {
      seedWorkspaces([project], Date.now())
      useAppStore.setState((state) => ({
        settings: state.settings && { ...state.settings, workspaceSidebarPosition: position },
        unifiedTabsByWorktree: {
          [project.id]: state.unifiedTabsByWorktree[project.id].map((tab) => ({
            ...tab,
            customLabel: 'Review the navigation changes for the next milestone'
          }))
        }
      }))
    },
    render() {
      const settings = useAppStore.getState().settings!
      const slots = resolveSidebarSlotLayout({
        workspaceSidebarPosition: settings.workspaceSidebarPosition,
        platform: 'win32',
        isWebClient: false
      })
      const workspace = (
        <section className="min-w-0 space-y-2 rounded-md border bg-sidebar p-3">
          <h2 className="text-xs font-medium text-muted-foreground">Workspaces</h2>
          <WorktreeCard
            worktree={makeWorktree(project, Date.now())}
            repo={FIXTURE_REPO}
            isActive
            flushSurface
          />
        </section>
      )
      const explorer = (
        <section className="min-w-0 space-y-2 rounded-md border bg-sidebar p-3">
          <h2 className="text-xs font-medium text-muted-foreground">Explorer</h2>
          <FileExplorerRootSelect
            options={[{ value: scope, label: scope }]}
            value={scope}
            disabled={false}
            onValueChange={() => {}}
          />
          <FileExplorerNameFilter
            scopeLabel={scope}
            query=""
            onClear={() => {}}
            onQueryChange={() => {}}
          />
        </section>
      )
      return (
        <div className="space-y-4 bg-background p-4 text-foreground">
          <WorkspaceSidebarPositionSetting settings={settings} updateSettings={() => {}} />
          <div className="grid grid-cols-2 gap-4">
            {slots.leftOccupant === 'workspace' ? workspace : explorer}
            {slots.rightOccupant === 'workspace' ? workspace : explorer}
          </div>
        </div>
      )
    }
  })
}

export const left = positionFixture('left')
export const right = positionFixture('right')

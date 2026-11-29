import { SidebarToggleIcon } from '@/components/icons/SidebarToggleIcon'
import { useAppStore } from '@/store/index'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip'
import { keepPaneFocusPressProps } from '@/lib/overlay-interaction/focus-keeping-press'
import { useShortcutLabel } from '@/lib/keyboard/useShortcutLabel'
import { useTranslate } from '@/i18n/use-translate'

export function ActivitySidebarCloseButton({ edge }: { edge: 'left' | 'right' }) {
  const onLeft = edge === 'left'
  const t = useTranslate()
  const rightSidebarShortcut = useShortcutLabel('sidebar.right.toggle')
  const toggleRightSidebar = useAppStore((s) => s.toggleRightSidebar)
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="sidebar-toggle mr-1"
          onClick={toggleRightSidebar}
          {...keepPaneFocusPressProps}
          aria-label={
            onLeft
              ? t('menu.toggleLeftSidebar', 'Toggle Left Sidebar')
              : t('auto.components.right.sidebar.index.e8e2e4ce74', 'Toggle right sidebar')
          }
        >
          <SidebarToggleIcon side={edge} size={16} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>
        {onLeft
          ? t('auto.App.ce37cf5279', 'Toggle sidebar ({{value0}})', {
              value0: rightSidebarShortcut
            })
          : t(
              'auto.components.right.sidebar.index.9fffaf17c1',
              'Toggle right sidebar ({{value0}})',
              {
                value0: rightSidebarShortcut
              }
            )}
      </TooltipContent>
    </Tooltip>
  )
}

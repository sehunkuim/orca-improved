import { mkdtemp, mkdir, rm, realpath, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { resolveExplorerFolderPath } from './explorer-folder-path'

it('limits folder reads to the picked directory even through a nested junction', async () => {
  const temp = await realpath(await mkdtemp(join(tmpdir(), 'orca-picked-folder-')))
  try {
    const root = join(temp, 'selected')
    const inside = join(root, 'inside')
    const outside = join(temp, 'sibling')
    await mkdir(inside, { recursive: true })
    await mkdir(outside)
    await symlink(outside, join(root, 'link'), process.platform === 'win32' ? 'junction' : 'dir')
    await expect(resolveExplorerFolderPath(root, 'inside')).resolves.toBe(inside)
    await expect(resolveExplorerFolderPath(root, '../sibling')).rejects.toThrow()
    await expect(resolveExplorerFolderPath(root, 'link')).rejects.toThrow()
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
})

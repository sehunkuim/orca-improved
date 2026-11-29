import { expect, it } from 'vitest'
import { mergeFetchedReposForHost } from '../../repos/repo-catalog-identity'
import { mergeWorktreesForHost } from '../../slices/worktrees/listing/worktree-host-ownership'
import { buildRuntimeSessionPlaceholders } from './workspace-terminal-placeholders'

it('retains session ownership until an authoritative row replaces that host copy', () => {
  const owner = 'runtime:owner'
  const other = 'runtime:other'
  const id = 'repo::/project'
  const restored = buildRuntimeSessionPlaceholders({
    repos: [],
    worktreesByRepo: {},
    runtimeHostIdByWorkspaceSessionKey: { [id]: owner }
  })
  const [repo] = restored.repos
  const [worktree] = restored.worktreesByRepo.repo
  expect(repo).toMatchObject({ id: 'repo', executionHostId: owner, sessionPlaceholder: true })
  expect(worktree).toMatchObject({ id, hostId: owner, sessionPlaceholder: true })
  const liveRepo = { ...repo }
  const liveTree = { ...worktree }
  delete liveRepo.sessionPlaceholder
  delete liveTree.sessionPlaceholder
  const repos = mergeFetchedReposForHost([repo], [{ ...liveRepo, executionHostId: other }], other)
  const trees = mergeWorktreesForHost([worktree], [{ ...liveTree, hostId: other }], other)
  expect(repos.filter((row) => !row.sessionPlaceholder).map((row) => row.executionHostId)).toEqual([
    other
  ])
  expect(trees.filter((row) => !row.sessionPlaceholder).map((row) => row.hostId)).toEqual([other])
  expect(mergeFetchedReposForHost(repos, [liveRepo], owner)).toContainEqual(liveRepo)
  expect(mergeWorktreesForHost(trees, [liveTree], owner)).toContainEqual(liveTree)
})

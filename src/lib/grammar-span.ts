import type { GrammarNode } from '#/lib/api/schemas'

export interface IndexedGrammarNode {
  id: string
  parentId: string | null
  depth: number
  node: GrammarNode
  span: { start: number; end: number } | null
  children: IndexedGrammarNode[]
}

function findSpanInRange(
  sentence: string,
  target: string,
  from: number,
  to: number,
): { start: number; end: number } | null {
  const trimmed = target.trim()
  if (!trimmed) return null

  const slice = sentence.slice(from, to)
  const exactIdx = slice.indexOf(trimmed)
  if (exactIdx !== -1) {
    const start = from + exactIdx
    return { start, end: start + trimmed.length }
  }

  const lowerIdx = slice.toLowerCase().indexOf(trimmed.toLowerCase())
  if (lowerIdx !== -1) {
    const start = from + lowerIdx
    return { start, end: start + trimmed.length }
  }

  return null
}

/**
 * Resolves sentence spans for every node strictly by matching `node.text` in
 * tree traversal order (ignoring any `start` / `end` offsets from API payloads).
 */
export function indexGrammarTree(
  sentence: string,
  root: GrammarNode,
): {
  rootNode: IndexedGrammarNode
  nodeMap: Map<string, IndexedGrammarNode>
} {
  const nodeMap = new Map<string, IndexedGrammarNode>()
  const usedLeafSpans: Array<{ start: number; end: number }> = []

  function findUnclaimedSpan(
    target: string,
    rangeStart: number,
    rangeEnd: number,
  ): { start: number; end: number } | null {
    const trimmed = target.trim()
    if (!trimmed) return null

    // Try searching forward from rangeStart within [rangeStart, rangeEnd]
    const direct = findSpanInRange(sentence, trimmed, rangeStart, rangeEnd)
    if (direct) return direct

    // Fallback for non-projective / dependency trees where children may appear
    // before their head token in the original sentence: find an unclaimed occurrence.
    const lowerSentence = sentence.toLowerCase()
    const lowerTarget = trimmed.toLowerCase()
    let searchFrom = 0

    while (searchFrom < sentence.length) {
      const idx = lowerSentence.indexOf(lowerTarget, searchFrom)
      if (idx === -1) break
      const candidate = { start: idx, end: idx + trimmed.length }
      const overlaps = usedLeafSpans.some(
        (u) => candidate.start < u.end && u.start < candidate.end,
      )
      if (!overlaps) {
        return candidate
      }
      searchFrom = idx + 1
    }

    return findSpanInRange(sentence, trimmed, 0, sentence.length)
  }

  function build(
    node: GrammarNode,
    id: string,
    parentId: string | null,
    depth: number,
    searchStart: number,
    searchEnd: number,
  ): IndexedGrammarNode {
    const span =
      depth === 0 &&
      node.text.trim().toLowerCase() === sentence.trim().toLowerCase()
        ? { start: 0, end: sentence.length }
        : findUnclaimedSpan(node.text, searchStart, searchEnd)

    if (span && node.children.length === 0) {
      usedLeafSpans.push(span)
    }

    const childWindowStart = span ? span.start : searchStart
    const childWindowEnd = span ? span.end : searchEnd
    let cursor = childWindowStart

    const indexedChildren: IndexedGrammarNode[] = []
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i]
      const childId = `${id}.${i}`
      const indexedChild = build(
        child,
        childId,
        id,
        depth + 1,
        cursor,
        childWindowEnd,
      )
      if (
        indexedChild.span &&
        indexedChild.span.start >= cursor &&
        indexedChild.span.end <= childWindowEnd
      ) {
        cursor = indexedChild.span.end
      }
      indexedChildren.push(indexedChild)
    }

    const indexed: IndexedGrammarNode = {
      id,
      parentId,
      depth,
      node,
      span,
      children: indexedChildren,
    }
    nodeMap.set(id, indexed)
    return indexed
  }

  const rootNode = build(root, 'root', null, 0, 0, sentence.length)
  return { rootNode, nodeMap }
}

/**
 * Returns visible node IDs in pre-order given the current expanded set.
 * Used for WAI-ARIA keyboard navigation (ArrowUp/ArrowDown/Home/End).
 */
export function getVisibleNodeIds(
  root: IndexedGrammarNode,
  expandedIds: Set<string>,
): string[] {
  const result: string[] = []

  function walk(item: IndexedGrammarNode) {
    result.push(item.id)
    if (item.children.length > 0 && expandedIds.has(item.id)) {
      for (const child of item.children) {
        walk(child)
      }
    }
  }

  walk(root)
  return result
}

export function collectAllBranchIds(root: IndexedGrammarNode): string[] {
  const ids: string[] = []
  function walk(item: IndexedGrammarNode) {
    if (item.children.length > 0) {
      ids.push(item.id)
      for (const child of item.children) {
        walk(child)
      }
    }
  }
  walk(root)
  return ids
}

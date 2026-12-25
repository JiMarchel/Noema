import { useCallback, useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronRight } from 'lucide-react'
import {
  DESK_EASE,
  getRoleColors,
  inferRoleKind,
} from '#/components/shared/StateViews'
import {
  getVisibleNodeIds
  
} from '#/lib/grammar-span'
import type {IndexedGrammarNode} from '#/lib/grammar-span';
import { cn } from '#/lib/utils'

interface GrammarTreeViewProps {
  rootNode: IndexedGrammarNode
  nodeMap: Map<string, IndexedGrammarNode>
  expandedIds: Set<string>
  selectedId: string
  focusedId: string
  onToggleExpand: (id: string) => void
  onExpand: (id: string) => void
  onCollapse: (id: string) => void
  onSelect: (id: string, openDrawer?: boolean) => void
  onFocusChange: (id: string) => void
}

export function GrammarTreeView({
  rootNode,
  nodeMap,
  expandedIds,
  selectedId,
  focusedId,
  onToggleExpand,
  onExpand,
  onCollapse,
  onSelect,
  onFocusChange,
}: GrammarTreeViewProps) {
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map())

  const registerRef = useCallback(
    (id: string, el: HTMLDivElement | null) => {
      if (el) {
        itemRefs.current.set(id, el)
      } else {
        itemRefs.current.delete(id)
      }
    },
    [],
  )

  const focusNodeById = useCallback(
    (id: string) => {
      onFocusChange(id)
      requestAnimationFrame(() => {
        itemRefs.current.get(id)?.focus()
      })
    },
    [onFocusChange],
  )

  useEffect(() => {
    if (!nodeMap.has(focusedId)) {
      onFocusChange(rootNode.id)
    }
  }, [focusedId, nodeMap, onFocusChange, rootNode.id])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>, current: IndexedGrammarNode) => {
      const visibleIds = getVisibleNodeIds(rootNode, expandedIds)
      const currentIdx = visibleIds.indexOf(current.id)
      const hasChildren = current.children.length > 0
      const isExpanded = expandedIds.has(current.id)

      switch (e.key) {
        case 'ArrowDown': {
          e.preventDefault()
          const next = visibleIds[currentIdx + 1]
          if (next) {
            focusNodeById(next)
            onSelect(next, false)
          }
          break
        }
        case 'ArrowUp': {
          e.preventDefault()
          const prev = visibleIds[currentIdx - 1]
          if (prev) {
            focusNodeById(prev)
            onSelect(prev, false)
          }
          break
        }
        case 'ArrowRight': {
          e.preventDefault()
          if (hasChildren) {
            if (!isExpanded) {
              onExpand(current.id)
            } else {
              const firstChild = current.children[0]
              focusNodeById(firstChild.id)
              onSelect(firstChild.id, false)
            }
          }
          break
        }
        case 'ArrowLeft': {
          e.preventDefault()
          if (hasChildren && isExpanded) {
            onCollapse(current.id)
          } else if (current.parentId) {
            focusNodeById(current.parentId)
            onSelect(current.parentId, false)
          }
          break
        }
        case 'Home': {
          e.preventDefault()
          const first = visibleIds[0]
          if (first) {
            focusNodeById(first)
            onSelect(first, false)
          }
          break
        }
        case 'End': {
          e.preventDefault()
          const last = visibleIds[visibleIds.length - 1]
          if (last) {
            focusNodeById(last)
            onSelect(last, false)
          }
          break
        }
        case 'Enter':
        case ' ': {
          e.preventDefault()
          onSelect(current.id, true)
          break
        }
        default:
          break
      }
    },
    [
      expandedIds,
      focusNodeById,
      onCollapse,
      onExpand,
      onSelect,
      rootNode,
    ],
  )

  return (
    <div className="overflow-x-auto pb-2">
      <div
        role="tree"
        aria-label="Sentence grammar tree"
        className="min-w-[420px] py-1"
      >
        <TreeBranch
          item={rootNode}
          expandedIds={expandedIds}
          selectedId={selectedId}
          focusedId={focusedId}
          registerRef={registerRef}
          onToggleExpand={onToggleExpand}
          onSelect={onSelect}
          onFocusChange={onFocusChange}
          onKeyDown={handleKeyDown}
        />
      </div>
    </div>
  )
}

interface TreeBranchProps {
  item: IndexedGrammarNode
  expandedIds: Set<string>
  selectedId: string
  focusedId: string
  registerRef: (id: string, el: HTMLDivElement | null) => void
  onToggleExpand: (id: string) => void
  onSelect: (id: string, openDrawer?: boolean) => void
  onFocusChange: (id: string) => void
  onKeyDown: (
    e: React.KeyboardEvent<HTMLDivElement>,
    item: IndexedGrammarNode,
  ) => void
}

function TreeBranch({
  item,
  expandedIds,
  selectedId,
  focusedId,
  registerRef,
  onToggleExpand,
  onSelect,
  onFocusChange,
  onKeyDown,
}: TreeBranchProps) {
  const hasChildren = item.children.length > 0
  const isExpanded = expandedIds.has(item.id)
  const isSelected = selectedId === item.id
  const isFocused = focusedId === item.id

  const roleKind = inferRoleKind(`${item.node.function} ${item.node.label}`)
  const palette = getRoleColors(roleKind)

  return (
    <div
      role="treeitem"
      aria-expanded={hasChildren ? isExpanded : undefined}
      aria-selected={isSelected}
      aria-level={item.depth + 1}
      className="select-none"
    >
      <div
        ref={(el) => registerRef(item.id, el)}
        tabIndex={isFocused ? 0 : -1}
        onFocus={() => onFocusChange(item.id)}
        onKeyDown={(e) => onKeyDown(e, item)}
        onClick={() => {
          onFocusChange(item.id)
          onSelect(item.id, true)
        }}
        className={cn(
          'group flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-2 transition-colors duration-200',
          isSelected
            ? 'border-primary/50 bg-accent'
            : 'border-transparent hover:bg-accent/55',
        )}
      >
        {hasChildren ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label={
              isExpanded
                ? `Collapse ${item.node.label}`
                : `Expand ${item.node.label}`
            }
            onClick={(e) => {
              e.stopPropagation()
              onToggleExpand(item.id)
            }}
            className="inline-flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
          >
            <ChevronRight
              className={cn(
                'size-4 transition-transform duration-200',
                isExpanded && 'rotate-90',
              )}
              aria-hidden="true"
            />
          </button>
        ) : (
          <span
            className="inline-flex size-6 shrink-0 items-center justify-center"
            aria-hidden="true"
          >
            <span
              className="size-1.5 rounded-full"
              style={{ backgroundColor: palette.color }}
            />
          </span>
        )}

        <span
          className="inline-flex shrink-0 items-center gap-1.5 rounded px-2 py-0.5 text-sm font-medium"
          style={{
            color: palette.color,
            backgroundColor: palette.background,
          }}
        >
          <span>{item.node.label}</span>
          <span className="opacity-65">·</span>
          <span className="font-normal">{item.node.function}</span>
        </span>

        <span className="font-reading truncate text-lg text-foreground">
          {item.node.text}
        </span>
      </div>

      <AnimatePresence initial={false}>
        {hasChildren && isExpanded ? (
          <motion.div
            role="group"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: DESK_EASE }}
            className="ml-5 overflow-hidden border-l border-border pl-3"
          >
            <div className="space-y-0.5 py-1">
              {item.children.map((child) => (
                <TreeBranch
                  key={child.id}
                  item={child}
                  expandedIds={expandedIds}
                  selectedId={selectedId}
                  focusedId={focusedId}
                  registerRef={registerRef}
                  onToggleExpand={onToggleExpand}
                  onSelect={onSelect}
                  onFocusChange={onFocusChange}
                  onKeyDown={onKeyDown}
                />
              ))}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

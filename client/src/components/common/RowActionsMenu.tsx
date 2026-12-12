import React from 'react';
import { motion } from 'framer-motion';
import { Archive, Edit3, Eye, RotateCcw, Trash2 } from 'lucide-react';

export interface RowActionItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
  warning?: boolean;
  dividerBefore?: boolean;
  disabled?: boolean;
}

export interface StandardRowActionHandlers {
  onView?: () => void;
  onEdit?: () => void;
  onArchive?: () => void;
  onDelete?: () => void;
  isArchived?: boolean;
  viewLabel?: string;
  editLabel?: string;
  archiveLabel?: string;
  restoreLabel?: string;
  deleteLabel?: string;
}

/**
 * Reusable factory for standard (View, Edit, Archive/Restore, Delete) row actions
 * so any module can plug it directly into <RowActionsMenu items={createStandardRowActions(...)} />.
 */
export function createStandardRowActions(handlers: StandardRowActionHandlers): RowActionItem[] {
  const items: RowActionItem[] = [];

  if (handlers.onView) {
    items.push({
      id: 'view',
      label: handlers.viewLabel || 'View',
      icon: <Eye className="w-3.5 h-3.5" />,
      onClick: handlers.onView,
    });
  }

  if (handlers.onEdit) {
    items.push({
      id: 'edit',
      label: handlers.editLabel || 'Edit',
      icon: <Edit3 className="w-3.5 h-3.5" />,
      onClick: handlers.onEdit,
    });
  }

  if (handlers.onArchive) {
    const archived = Boolean(handlers.isArchived);
    items.push({
      id: 'archive',
      label: archived
        ? handlers.restoreLabel || 'Restore'
        : handlers.archiveLabel || 'Archive',
      icon: archived ? (
        <RotateCcw className="w-3.5 h-3.5" />
      ) : (
        <Archive className="w-3.5 h-3.5" />
      ),
      warning: !archived,
      onClick: handlers.onArchive,
    });
  }

  if (handlers.onDelete) {
    items.push({
      id: 'delete',
      label: handlers.deleteLabel || 'Delete',
      icon: <Trash2 className="w-3.5 h-3.5" />,
      danger: true,
      onClick: handlers.onDelete,
    });
  }

  return items;
}

interface RowActionsMenuProps {
  items: RowActionItem[];
  accentColor?: string;
  ariaLabel?: string;
}

export const RowActionsMenu: React.FC<RowActionsMenuProps> = ({
  items,
  ariaLabel = 'Row actions',
}) => {
  const visibleItems = items.filter(Boolean);
  if (visibleItems.length === 0) return null;

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-[#0B0D12] border border-[#27272A] shadow-xs"
    >
      {visibleItems.map((item) => (
        <motion.button
          key={item.id}
          type="button"
          disabled={item.disabled}
          title={item.label}
          aria-label={item.label}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          onClick={item.onClick}
          className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
            item.danger
              ? 'text-zinc-400 hover:text-red-400 hover:bg-red-500/15'
              : item.warning
              ? 'text-zinc-400 hover:text-amber-300 hover:bg-amber-500/15'
              : item.id === 'edit'
              ? 'text-zinc-400 hover:text-sky-300 hover:bg-sky-500/15'
              : 'text-zinc-400 hover:text-white hover:bg-white/[0.08]'
          }`}
        >
          {item.icon}
        </motion.button>
      ))}
    </div>
  );
};

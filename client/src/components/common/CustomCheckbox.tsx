import React, { useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Minus } from 'lucide-react';
import { getAccentContrastColor } from '../../services/accentTheme.service';

export interface CustomCheckboxProps {
  checked?: boolean;
  indeterminate?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  accentColor?: string;
  size?: 'sm' | 'md';
  label?: React.ReactNode;
  sublabel?: string;
  className?: string;
  stopPropagation?: boolean;
  id?: string;
  name?: string;
  'aria-label'?: string;
  title?: string;
  strikethrough?: boolean;
}

export const CustomCheckbox: React.FC<CustomCheckboxProps> = ({
  checked = false,
  indeterminate = false,
  onChange,
  disabled = false,
  accentColor = '#10B981',
  size = 'md',
  label,
  sublabel,
  className = '',
  stopPropagation = false,
  id,
  name,
  'aria-label': ariaLabel,
  title,
  strikethrough = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = Boolean(indeterminate);
    }
  }, [indeterminate]);

  const isActive = checked || indeterminate;

  const boxSizeClasses = size === 'sm' ? 'w-3.5 h-3.5 rounded-[4px]' : 'w-4 h-4 rounded-[5px]';
  const iconSize = size === 'sm' ? 10 : 11;

  const triggerToggle = (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (stopPropagation) {
      e.stopPropagation();
    }
    if (disabled) return;
    onChange?.(!checked);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (stopPropagation) {
        e.stopPropagation();
      }
      onChange?.(!checked);
    }
  };

  const checkboxVisual = (standaloneInteractive: boolean) => (
    <motion.span
      animate={isActive ? { scale: [1, 1.18, 1] } : { scale: 1 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      {...(standaloneInteractive
        ? {
            role: 'checkbox' as const,
            'aria-checked': indeterminate ? ('mixed' as const) : checked,
            'aria-label': ariaLabel || (typeof label === 'string' ? label : undefined),
            tabIndex: disabled ? -1 : 0,
            onKeyDown: handleKeyDown,
            onClick: triggerToggle,
            title,
          }
        : {})}
      style={{
        backgroundColor: isActive ? accentColor : '#0E1015',
        borderColor: isActive ? accentColor : '#2E313D',
        boxShadow: isActive ? `0 0 10px ${accentColor}38` : undefined,
      }}
      className={`relative inline-flex items-center justify-center shrink-0 border transition-colors duration-150 outline-none select-none ${boxSizeClasses} ${
        disabled
          ? 'opacity-40 cursor-not-allowed'
          : 'cursor-pointer hover:border-zinc-400 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#111216]'
      }`}
    >
      <input
        ref={inputRef}
        type="checkbox"
        id={id}
        name={name}
        checked={checked}
        readOnly
        disabled={disabled}
        aria-hidden="true"
        tabIndex={-1}
        className="sr-only pointer-events-none"
      />

      <AnimatePresence initial={false}>
        {indeterminate ? (
          <motion.div
            key="indeterminate"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.7, opacity: 0 }}
            transition={{ duration: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="flex items-center justify-center"
            style={{ color: getAccentContrastColor(accentColor) }}
          >
            <Minus size={iconSize} strokeWidth={3.4} />
          </motion.div>
        ) : checked ? (
          <motion.div
            key="checked"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.7, opacity: 0 }}
            transition={{ duration: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="flex items-center justify-center"
            style={{ color: getAccentContrastColor(accentColor) }}
          >
            <Check size={iconSize} strokeWidth={3.5} />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.span>
  );

  if (!label && !sublabel) {
    return checkboxVisual(true);
  }

  return (
    <div
      role="checkbox"
      aria-checked={indeterminate ? 'mixed' : checked}
      aria-label={ariaLabel || (typeof label === 'string' ? label : undefined)}
      tabIndex={disabled ? -1 : 0}
      title={title}
      onClick={triggerToggle}
      onKeyDown={handleKeyDown}
      className={`inline-flex items-center gap-2 select-none outline-none ${
        disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
      } ${className}`}
    >
      {checkboxVisual(false)}
      <div className="flex flex-col min-w-0">
        {label && (
          <span
            className={`relative inline-block w-fit text-xs transition-colors duration-200 ${
              strikethrough && checked ? 'text-zinc-500' : 'text-zinc-300 hover:text-white'
            }`}
          >
            <span>{label}</span>
            {strikethrough && (
              <motion.span
                initial={false}
                animate={{
                  scaleX: checked ? 1 : 0,
                  opacity: checked ? 0.9 : 0,
                }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                style={{ originX: 0, backgroundColor: accentColor }}
                className="pointer-events-none absolute left-0 right-0 top-1/2 h-[1.5px] -translate-y-1/2 rounded-full"
              />
            )}
          </span>
        )}
        {sublabel && (
          <span className="text-[10px] font-mono text-zinc-500">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
};

export default CustomCheckbox;

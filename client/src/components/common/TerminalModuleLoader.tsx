import React from 'react';
import { motion } from 'framer-motion';
import { useAccentTheme } from '../../services/accentTheme.service';

interface TerminalModuleLoaderProps {
  name?: string;
  accentColor?: string;
  showText?: boolean;
  fullScreen?: boolean;
}

export const TerminalModuleLoader: React.FC<TerminalModuleLoaderProps> = ({
  name = '',
  accentColor: propAccentColor,
  showText = true,
  fullScreen = false,
}) => {
  const { accentColor: themeAccentColor } = useAccentTheme();
  const accentColor = propAccentColor || themeAccentColor || '#8B5CF6';
  const cleanName = name.trim();
  const displayName =
    cleanName && cleanName.toLowerCase() !== 'submodule' && cleanName.toLowerCase() !== 'module'
      ? cleanName
      : '';

  return (
    <div
      className={
        fullScreen
          ? 'min-h-screen w-full bg-[#08090B] flex items-center justify-center p-6'
          : 'min-h-[calc(100vh-140px)] w-full flex items-center justify-center p-6'
      }
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center justify-center gap-3 text-center select-none"
      >
        {/* Custom Animated Git Branch SVG tinted dynamically with user accentColor */}
        <motion.div
          animate={{ opacity: [0.75, 1, 0.75] }}
          transition={{ duration: 1.25, repeat: Infinity, ease: 'easeInOut' }}
          className="relative flex items-center justify-center"
          style={{
            filter: `drop-shadow(0 0 14px ${accentColor}40)`,
          }}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 108 130"
            width="48"
            height="58"
            role="img"
            aria-label={showText && displayName ? `Loading ${displayName}` : 'Loading'}
          >
            <g fill="none" stroke={accentColor} strokeWidth="7" strokeLinecap="round">
              {/* Main branch line: draws bottom to top, then erases bottom to top */}
              <path
                stroke={accentColor}
                d="M30 98 V32"
                strokeDasharray="66 66"
                strokeDashoffset="0"
              >
                <animate
                  attributeName="stroke-dashoffset"
                  values="66;66;0;0;-66;-66"
                  keyTimes="0;0.05;0.25;0.58;0.78;1"
                  dur="1.25s"
                  repeatCount="indefinite"
                />
              </path>

              {/* Branch curve */}
              <path
                stroke={accentColor}
                d="M30 76 C54 76 78 70 78 55"
                strokeDasharray="80 80"
                strokeDashoffset="0"
              >
                <animate
                  attributeName="stroke-dashoffset"
                  values="80;80;0;0;-80;-80"
                  keyTimes="0;0.11;0.32;0.64;0.82;1"
                  dur="1.25s"
                  repeatCount="indefinite"
                />
              </path>

              {/* Bottom node */}
              <circle stroke={accentColor} cx="30" cy="108" r="10">
                <animate
                  attributeName="r"
                  values="0;10;10;0;0"
                  keyTimes="0;0.05;0.55;0.60;1"
                  dur="1.25s"
                  repeatCount="indefinite"
                />
              </circle>

              {/* Top node */}
              <circle stroke={accentColor} cx="30" cy="22" r="10">
                <animate
                  attributeName="r"
                  values="0;0;10;10;0;0"
                  keyTimes="0;0.22;0.28;0.76;0.82;1"
                  dur="1.25s"
                  repeatCount="indefinite"
                />
              </circle>

              {/* Branch node */}
              <circle stroke={accentColor} cx="78" cy="45" r="10">
                <animate
                  attributeName="r"
                  values="0;0;10;10;0;0"
                  keyTimes="0;0.30;0.36;0.80;0.86;1"
                  dur="1.25s"
                  repeatCount="indefinite"
                />
              </circle>
            </g>
          </svg>
        </motion.div>

        {/* Fading Submodule Name Loading Text (omitted when showText={false}) */}
        {showText && (
          <motion.div
            animate={{ opacity: [0.45, 1, 0.45] }}
            transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
            className="text-xs font-medium tracking-wide text-zinc-300"
          >
            {displayName ? (
              <>
                Loading <span className="font-semibold" style={{ color: accentColor }}>{displayName}</span>
              </>
            ) : (
              <span>Loading...</span>
            )}
          </motion.div>
        )}
      </motion.div>
    </div>
  );
};

export const PageBranchLoader: React.FC<{ fullScreen?: boolean; accentColor?: string }> = ({
  fullScreen = true,
  accentColor,
}) => <TerminalModuleLoader showText={false} fullScreen={fullScreen} accentColor={accentColor} />;

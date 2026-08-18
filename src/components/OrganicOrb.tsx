import React from 'react';
import { motion } from 'motion/react';
import { AudioState } from '../types';

interface OrganicOrbProps {
  state: AudioState;
  onClick?: () => void;
  isListening?: boolean;
}

export const OrganicOrb: React.FC<OrganicOrbProps> = ({ state, onClick, isListening }) => {
  const getOrbColor = () => {
    switch (state) {
      case 'listening':
        return 'from-emerald-400 via-teal-500 to-cyan-600 shadow-emerald-500/40';
      case 'thinking':
      case 'searching_memory':
        return 'from-amber-400 via-orange-500 to-yellow-600 shadow-amber-500/40';
      case 'speaking':
        return 'from-indigo-500 via-blue-500 to-sky-400 shadow-blue-500/40';
      case 'error':
        return 'from-rose-500 via-red-500 to-orange-600 shadow-red-500/40';
      default:
        return 'from-emerald-500 via-teal-600 to-indigo-700 shadow-emerald-500/25';
    }
  };

  const getStatusLabel = () => {
    switch (state) {
      case 'listening':
        return 'Ouvindo você...';
      case 'thinking':
        return 'Pensando...';
      case 'searching_memory':
        return 'Consultando memórias...';
      case 'using_tool':
        return 'Executando ferramenta...';
      case 'speaking':
        return 'Falando... (clique para interromper)';
      case 'error':
        return 'Algo deu errado';
      default:
        return 'Titi pronto • Fale ou digite';
    }
  };

  return (
    <div className="flex flex-col items-center justify-center select-none cursor-pointer" onClick={onClick}>
      <div className="relative flex items-center justify-center w-36 h-36 sm:w-44 sm:h-44">
        {/* Glow halo */}
        <motion.div
          animate={{
            scale: state === 'speaking' ? [1, 1.25, 1] : state === 'listening' ? [1, 1.35, 1.1] : [1, 1.08, 1],
            opacity: state === 'speaking' ? [0.35, 0.7, 0.35] : state === 'listening' ? [0.4, 0.85, 0.4] : [0.2, 0.35, 0.2]
          }}
          transition={{
            duration: state === 'speaking' ? 1.4 : state === 'listening' ? 1.2 : 3,
            repeat: Infinity,
            ease: 'easeInOut'
          }}
          className={`absolute inset-0 rounded-full blur-2xl bg-gradient-to-r ${getOrbColor()}`}
        />

        {/* Outer Organic Wave Ring */}
        <motion.div
          animate={{
            rotate: 360,
            scale: state === 'speaking' ? [0.95, 1.06, 0.95] : [1, 1.03, 1]
          }}
          transition={{
            rotate: { duration: 18, repeat: Infinity, ease: 'linear' },
            scale: { duration: 2, repeat: Infinity, ease: 'easeInOut' }
          }}
          className="absolute inset-2 rounded-full border border-emerald-500/20 dark:border-emerald-400/20"
        />

        {/* Central Core Orb */}
        <motion.div
          animate={{
            scale: state === 'speaking' ? [1, 1.08, 0.96, 1.04, 1] : state === 'listening' ? [1, 1.15, 1] : [1, 1.02, 1]
          }}
          transition={{
            duration: state === 'speaking' ? 1.1 : state === 'listening' ? 0.9 : 4,
            repeat: Infinity,
            ease: 'easeInOut'
          }}
          className={`relative z-10 w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-tr ${getOrbColor()} shadow-xl flex items-center justify-center p-1 transition-colors duration-500`}
        >
          {/* Inner highlights */}
          <div className="w-full h-full rounded-full bg-white/10 backdrop-blur-[2px] flex items-center justify-center border border-white/30">
            <div className="w-10 h-10 rounded-full bg-white/20 blur-sm" />
          </div>
        </motion.div>
      </div>

      {/* Real-time Presence Status */}
      <div className="mt-3 flex items-center gap-2">
        <span
          className={`w-2 h-2 rounded-full ${
            state === 'speaking'
              ? 'bg-blue-400 animate-pulse'
              : state === 'listening'
              ? 'bg-emerald-400 animate-ping'
              : state === 'thinking'
              ? 'bg-amber-400 animate-bounce'
              : 'bg-emerald-500'
          }`}
        />
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tracking-wide">
          {getStatusLabel()}
        </span>
      </div>
    </div>
  );
};

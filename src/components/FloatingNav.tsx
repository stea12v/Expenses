import React from 'react';
import { motion } from 'motion/react';
import { Home, ReceiptText, TrendingUp, Settings } from 'lucide-react';
import { cn } from '../lib/utils';

export type NavView = 'dashboard' | 'expenses' | 'analytics' | 'settings';

interface NavItem {
  id: NavView | 'add';
  label: string;
  icon: React.ElementType;
  isAction?: boolean;
}

interface FloatingNavProps {
  activeView: NavView;
  onViewChange: (view: NavView) => void;
  className?: string;
}

const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Home', icon: Home },
  { id: 'analytics', label: 'Analysis', icon: TrendingUp },
  { id: 'expenses', label: 'Expenses', icon: ReceiptText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const FloatingNav: React.FC<FloatingNavProps> = ({ activeView, onViewChange, className }) => {
  return (
    <div className={cn(
      "fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-fit",
      className
    )}>
      <div className="relative h-[72px] flex items-center bg-black/10 dark:bg-white/15 backdrop-blur-[20px] border border-black/10 dark:border-white/10 rounded-full shadow-[0_8px_32px_rgba(0,0,0,0.05)] overflow-hidden">
        
        {/* Nav Items */}
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          
          return (
            <button
              key={item.id}
              onClick={() => onViewChange(item.id as NavView)}
              className="relative w-[72px] h-full flex items-center justify-center group outline-none"
            >
              {isActive && (
                <motion.div
                  layoutId="nav-active-bg"
                  className="absolute inset-0 rounded-full bg-[#00f0c5] shadow-[0_4px_12px_rgba(0,240,197,0.3)]"
                  transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                />
              )}
              <div className={cn(
                "relative z-10 flex items-center justify-center transition-all duration-300",
                isActive 
                  ? "text-black scale-110" 
                  : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
              )}>
                <Icon size={24} strokeWidth={isActive ? 2.5 : 2} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

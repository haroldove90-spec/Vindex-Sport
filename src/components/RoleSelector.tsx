import React from 'react';
import {
  Flame,
  Palette,
  Scissors,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
} from 'lucide-react';
import { useVindexStore } from '../context/VindexStoreContext';
import { ROLES_CONFIG, VINDEX_LOGO_FALLBACK, VINDEX_LOGO_URL } from '../data/seedData';
import type { RoleId } from '../types/vindex';

const ROLE_ICONS: Record<RoleId, React.FC<{ className?: string }>> = {
  admin: ShieldCheck,
  ventas: ShoppingBag,
  diseno: Palette,
  produccion: Flame,
  costura: Scissors,
  cliente: UserCheck,
};

export const RoleSelector: React.FC = () => {
  const { selectRole } = useVindexStore();

  return (
    <main className="min-h-screen bg-[#F6F7F9] flex flex-col items-center justify-center px-4 py-10 sm:px-8">
      <div className="w-full max-w-5xl flex flex-col items-center">
        <img
          src={VINDEX_LOGO_URL}
          onError={(e) => {
            e.currentTarget.src = VINDEX_LOGO_FALLBACK;
          }}
          referrerPolicy="no-referrer"
          alt="Vindex Sport"
          className="w-40 sm:w-48 h-auto object-contain mb-10 sm:mb-12 select-none mix-blend-multiply"
        />

        <div className="w-full grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-5">
          {ROLES_CONFIG.map((role) => {
            const Icon = ROLE_ICONS[role.id];
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => selectRole(role.id)}
                className="group min-h-[124px] sm:min-h-[144px] bg-white border border-neutral-200 rounded-2xl px-4 py-6 flex flex-col items-center justify-center gap-3 text-center transition-all duration-150 hover:bg-[#282829] hover:border-[#282829] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#282829] focus-visible:ring-offset-2 active:scale-[0.98] cursor-pointer"
              >
                <Icon className="w-7 h-7 sm:w-8 sm:h-8 text-[#282829] group-hover:text-white transition-colors stroke-[1.75]" />
                <span className="font-display text-sm sm:text-base font-semibold text-[#282829] group-hover:text-white transition-colors tracking-tight">
                  {role.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </main>
  );
};

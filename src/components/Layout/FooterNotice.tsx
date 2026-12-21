import React from 'react';
import { useApp } from '../../context/AppContext';

export const FooterNotice: React.FC = () => {
  const { settings } = useApp();
  return (
    <footer className="no-print border-t border-slate-200 bg-white px-4 sm:px-6 py-2.5 text-[11px] text-slate-600 leading-snug mb-[60px] lg:mb-0">
      <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
        <p>{settings.footerNotice}</p>
        <p className="text-slate-500 whitespace-nowrap shrink-0">IndexedDB · Offline-first</p>
      </div>
    </footer>
  );
};

import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useI18n } from '../i18n';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { t } = useI18n();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="w-full min-h-[36px] sm:min-h-[40px] px-4 py-1.5 rounded-xl bg-[rgba(28,18,10,0.82)] hover:bg-[rgba(48,30,16,0.92)] border border-amber-400/40 hover:border-amber-300/75 text-amber-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors duration-150 active:scale-[0.97] cursor-pointer whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
        <span>{t.landing.installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="w-full min-h-[36px] sm:min-h-[40px] px-4 py-1.5 rounded-xl bg-[rgba(28,18,10,0.82)] hover:bg-[rgba(48,30,16,0.92)] border border-amber-400/40 hover:border-amber-300/75 text-amber-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors duration-150 active:scale-[0.97] cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
          <span>{t.landing.installIOS}</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.landing.installIOS}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              dir={t.dir}
              className="w-full max-w-sm rounded-2xl border border-amber-400/40 bg-[#1a0f08] p-5 text-amber-50 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-base font-black text-amber-300">{t.landing.installIOS}</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={t.stages.closeAria}
                  className="p-1 rounded-lg text-stone-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-amber-100/90 leading-relaxed whitespace-pre-line">
                {t.landing.installIOSGuide}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full py-2 rounded-xl bg-amber-400 text-[#1a0b03] font-bold text-sm cursor-pointer"
              >
                {t.stages.closeAria}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

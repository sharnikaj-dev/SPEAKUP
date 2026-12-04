import { useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall.ts";

interface PWAInstallButtonProps {
  variant?: "primary" | "outline";
}

export function PWAInstallButton({ variant = "outline" }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const buttonClasses =
    variant === "primary"
      ? "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
      : "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer";

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClasses}>
        {isInstallable ? (
          <Download className="h-4 w-4 text-current" aria-hidden="true" />
        ) : (
          <Smartphone className="h-4 w-4 text-blue-700" aria-hidden="true" />
        )}
        <span>
          {isInstallable
            ? "Install Mobile App"
            : isIOS
              ? "Add to iPhone"
              : "Install on Mobile"}
        </span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-4 sm:items-center"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-blue-700">
                  Mobile App Installation
                </p>
                <h3
                  id="pwa-guide-title"
                  className="mt-1 font-display text-xl font-bold text-slate-900"
                >
                  Install SPEAKUP on Your Phone
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close installation guide"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm text-slate-700">
              <div className="rounded-xl border border-slate-200 bg-[#F4F6FA] p-4">
                <p className="font-semibold text-slate-900">
                  Android (Chrome / Edge)
                </p>
                <p className="mt-1 leading-relaxed text-slate-600">
                  Open the hosted app URL in Chrome, tap the browser menu
                  (&vellip;) in the top corner, and select{" "}
                  <span className="font-semibold text-slate-900">
                    Install app
                  </span>{" "}
                  or{" "}
                  <span className="font-semibold text-slate-900">
                    Add to Home screen
                  </span>
                  .
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#F4F6FA] p-4">
                <p className="font-semibold text-slate-900">
                  iPhone / iPad (Safari)
                </p>
                <p className="mt-1 leading-relaxed text-slate-600">
                  Open the hosted URL in Safari, tap the{" "}
                  <span className="font-semibold text-slate-900">Share</span>{" "}
                  button at the bottom toolbar, scroll down, and tap{" "}
                  <span className="font-semibold text-slate-900">
                    Add to Home Screen
                  </span>
                  .
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 min-h-[44px] w-full rounded-xl bg-blue-700 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}

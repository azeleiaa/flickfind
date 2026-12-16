import Logo from "./Logo";
import { TABS } from "../lib/constants";

export default function Header({ activeTab, onTabChange }) {
  return (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 sm:px-page-margin py-3 lg:py-gutter-md flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 lg:gap-gutter-md">
        <a
          href="#pencarian"
          onClick={(event) => {
            event.preventDefault();
            onTabChange("pencarian");
          }}
          className="flex items-center gap-2 sm:gap-gutter-sm min-w-0 self-start lg:self-auto rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
          aria-label="FlickFind IR — kembali ke halaman Pencarian"
        >
          <Logo className="w-8 h-8 shrink-0" />
          <span className="font-headline text-[15px] sm:text-headline-md text-light-primary uppercase tracking-wider whitespace-nowrap">
            FlickFind IR
          </span>
          <span className="px-1.5 sm:px-gutter-sm py-0.5 sm:py-gutter-xs rounded-sm bg-light-surface-variant text-light-on-surface-variant font-mono text-[10px] sm:text-mono-sm whitespace-nowrap">
            KORPUS WIKIPEDIA
          </span>
        </a>

        <nav
          aria-label="Navigasi utama"
          className="flex items-center justify-between sm:justify-start gap-2 sm:gap-8 lg:gap-gutter-xl border-t border-light-surface-container-high pt-2.5 lg:border-0 lg:pt-0"
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <a
                key={tab.id}
                href={`#${tab.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  onTabChange(tab.id);
                }}
                aria-current={isActive ? "page" : undefined}
                className={`font-label text-[11px] sm:text-label-md uppercase whitespace-nowrap pb-1 border-b-2 rounded-sm transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-4 ${
                  isActive
                    ? "text-light-primary border-light-primary"
                    : "text-light-on-surface-variant hover:text-light-primary border-transparent"
                }`}
              >
                {tab.label}
              </a>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

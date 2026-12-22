'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/components/ui/cn';
import { isActive, type NavItem } from './nav';
import { CreateMenu } from './create-menu';
import { UserMenu } from './user-menu';
import { NotificationBell } from '@/features/notifications/notification-bell';

/**
 * Sidebar website (docs/adr/0002): `xl` icon + chữ (240px), `md`–`lg` chỉ icon (72px).
 * Thu gọn chỉ bằng CSS; chữ vẫn có cho trình đọc màn hình (`sr-only`).
 */
export function Sidebar({
  items,
  badgeFor,
}: {
  items: readonly NavItem[];
  badgeFor: (href: string) => string | null;
}) {
  const pathname = usePathname();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[72px] flex-col border-r border-line bg-panel px-3 py-5 md:flex xl:w-60 xl:px-4">
      <nav aria-label="Điều hướng chính" className="min-h-0 flex-1 overflow-y-auto">
        <ul className="space-y-1">
          {items.map((item) => {
            const active = isActive(pathname, item.href);
            const badge = badgeFor(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  title={item.label}
                  className={cn(
                    'relative flex h-11 items-center justify-center gap-3 rounded-control border-2 text-sm font-semibold transition-colors duration-150 focus-ring xl:justify-start xl:px-3',
                    active
                      ? 'border-brand bg-brand-soft text-fg'
                      : 'border-transparent text-fg-subtle hover:bg-muted hover:text-fg',
                  )}
                >
                  <Icon
                    name={item.icon}
                    size={20}
                    strokeWidth={active ? 2.25 : 1.75}
                    className="shrink-0"
                  />
                  <span className="sr-only xl:not-sr-only xl:truncate">{item.label}</span>
                  {badge && (
                    <span className="absolute right-1 top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-[0.75rem] font-semibold leading-5 text-on-brand tabular-nums xl:static xl:ml-auto">
                      {badge}
                      <span className="sr-only"> thẻ đến hạn</span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="mt-4 flex justify-center xl:justify-start">
          <CreateMenu variant="side" />
        </div>
      </nav>
      <div className="flex flex-col items-center gap-1 border-t border-line pt-4 xl:flex-row xl:justify-start">
        <NotificationBell />
        <UserMenu placement="up" />
      </div>
    </aside>
  );
}

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/features/auth/auth-context';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/components/ui/cn';
import { Reveal } from '@/lib/motion';
import { isActive, navItemsFor, DESKTOP_NAV_ITEMS, ADMIN_ITEM } from './nav';
import { dueBadgeLabel } from '@/features/flashcards/due-badge';
import { useDueCount } from '@/features/flashcards/flashcards-api';
import { ReminderWatcher } from '@/features/flashcards/reminder-watcher';
import { StudyNudge } from '@/features/home/study-nudge';
import { UserMenu } from './user-menu';
import { CreateMenu } from './create-menu';
import { NotificationBell } from '@/features/notifications/notification-bell';

/**
 * Khung ứng dụng — ADR 012.
 *
 * Điều hướng trên cùng thay cho sidebar: app chỉ có 3–4 điểm đến, một cột 272px cho chừng
 * đó mục là phí chiều ngang ở mọi màn.
 *
 * Website (từ `md`): thanh trên phẳng, dùng chuột. Điện thoại: dock nổi ở vùng ngón cái. Đây là hai
 * mẫu riêng, xem UI_PLATFORM_RULES.md ở gốc workspace.
 *
 * Không đặt logo hay tên ứng dụng ở đây: mascot chỉ xuất hiện khi có điều để nói (trạng thái
 * trống, tiến độ, kết quả). Một mặt cười đứng yên cạnh menu vừa vô cảm, vừa khiến màn hình có
 * hai mascot cùng lúc. Tên ứng dụng đã có ở tiêu đề tab.
 *
 * Dưới `md`: thanh tab đáy (vùng ngón cái), có `safe-area-inset-bottom`.
 * "Tôi" (cài đặt) nằm trong menu tài khoản ở desktop, và là một tab ở mobile.
 *
 * Nền phẳng: màn làm việc dành màu cho dữ liệu. Sóng hạt chỉ còn ở màn đăng nhập và màn lỗi.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const isAdmin = user?.role === 'ADMIN';
  const deskDESKTOP_NAV_ITEMS = isAdmin ? [...DESKTOP_NAV_ITEMS, ADMIN_ITEM] : DESKTOP_NAV_ITEMS;
  const mobileItems = navItemsFor(user?.role);
  const { data: dueCount } = useDueCount();
  const dueBadge = dueBadgeLabel(dueCount);
  const badgeFor = (href: string) => (href === '/decks' ? dueBadge : null);
  const wide = pathname.startsWith('/admin');
  const workspace = pathname.endsWith('/practice');
  // max-w-6xl (1152px) cho màn laptop trở lên. Admin rộng hơn cho bảng nhiều cột.
  const container = cn(
    'mx-auto w-full px-5 sm:px-8',
    workspace ? 'max-w-[88rem]' : wide ? 'max-w-7xl' : 'max-w-6xl',
  );

  return (
    <div className="relative isolate min-h-dvh bg-app">
      <ReminderWatcher />
      <StudyNudge />
      <a
        href="#main"
        className="sr-only rounded-control bg-panel px-4 py-2.5 text-sm font-medium text-accent shadow-raised focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus-ring"
      >
        Bỏ qua tới nội dung chính
      </a>

      <header className="z-30 bg-app md:sticky md:top-0 md:border-b md:border-line md:bg-panel">
        <div className={cn(container, 'flex h-14 items-center gap-6')}>
          <nav
            aria-label="Điều hướng chính"
            className="hidden h-full min-w-0 overflow-x-auto whitespace-nowrap md:block"
          >
            <ul className="-ml-3 flex h-full items-stretch gap-1">
              {deskDESKTOP_NAV_ITEMS.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href} className="flex">
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center border-b-2 px-3 text-sm font-medium transition-colors duration-150 focus-ring',
                        active
                          ? 'border-brand font-semibold text-fg'
                          : 'border-transparent text-fg-subtle hover:text-fg',
                      )}
                    >
                      {item.label}
                      <DueBadge label={badgeFor(item.href)} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <CreateMenu variant="bar" />
            <NotificationBell />
            <UserMenu />
          </div>
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className={cn(container, 'scroll-mt-20 pb-32 pt-2 outline-none md:pb-16 md:pt-8')}
      >
        <Reveal key={pathname}>{children}</Reveal>
      </main>

      {/* Thanh dock nổi trên điện thoại: mục nào cũng có icon và chữ, người mới không phải đoán. */}
      <nav
        aria-label="Điều hướng chính, thanh dưới"
        className="fixed inset-x-2 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] z-30 rounded-[1.75rem] bg-block-ink p-1 shadow-overlay md:hidden"
      >
        <ul className="grid auto-cols-fr grid-flow-col gap-1">
          {mobileItems.flatMap((item, i) => {
            const active = isActive(pathname, item.href);
            const cell = (
              <li key={item.href} className="min-w-0">
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-[1.375rem] text-xs font-semibold tracking-tight transition-colors duration-150 focus-ring-dark',
                    active ? 'bg-brand text-on-brand' : 'text-white/75',
                  )}
                >
                  <Icon name={item.icon} size={20} strokeWidth={active ? 2.25 : 1.75} />
                  <span className="max-w-full truncate">{item.label}</span>
                  <DueBadge label={badgeFor(item.href)} dock />
                </Link>
              </li>
            );
            return i === 1
              ? [
                  cell,
                  <li key="create" className="flex min-w-0 items-center justify-center">
                    <CreateMenu variant="dock" />
                  </li>,
                ]
              : [cell];
          })}
        </ul>
      </nav>
    </div>
  );
}

/** Số thẻ đến hạn cạnh mục Thẻ; chữ kèm cho trình đọc màn hình, màu không phải tín hiệu duy nhất. */
function DueBadge({ label, dock = false }: { label: string | null; dock?: boolean }) {
  if (!label) return null;
  return (
    <span
      className={cn(
        'inline-flex min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-[0.75rem] font-semibold leading-5 text-on-brand tabular-nums',
        dock ? 'absolute right-2 top-1' : 'ml-1.5',
      )}
    >
      {label}
      <span className="sr-only"> thẻ đến hạn</span>
    </span>
  );
}

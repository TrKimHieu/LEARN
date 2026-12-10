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
import { NotificationBell } from '@/features/notifications/notification-bell';
import { CreateMenu } from './create-menu';
import { Sidebar } from './sidebar';
import { NextUpRail } from './next-up-rail';
import { showRail } from './rail-visibility';

/**
 * Khung ứng dụng — docs/adr/0002 (thay ADR 012: app nay có 6+ điểm đến, thanh trên phải cuộn ngang).
 *
 * Website: sidebar trái (`xl` icon + chữ, `md`–`lg` chỉ icon) và cột phải "Việc tiếp theo" từ `xl`.
 * Điện thoại: dock nổi ở vùng ngón cái. Đây là hai mẫu riêng, xem UI_PLATFORM_RULES.md ở gốc workspace.
 *
 * Không đặt logo hay tên ứng dụng ở đây: mascot chỉ xuất hiện khi có điều để nói (trạng thái
 * trống, tiến độ, kết quả). Một mặt cười đứng yên cạnh menu vừa vô cảm, vừa khiến màn hình có
 * hai mascot cùng lúc. Tên ứng dụng đã có ở tiêu đề tab.
 *
 * Dưới `md`: thanh tab đáy (vùng ngón cái), có `safe-area-inset-bottom`.
 * "Tôi" (cài đặt) nằm trong menu tài khoản (đáy sidebar) ở desktop, và là một tab ở mobile.
 *
 * Nền phẳng: màn làm việc dành màu cho dữ liệu. Sóng hạt chỉ còn ở màn đăng nhập và màn lỗi.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const isAdmin = user?.role === 'ADMIN';
  const deskNavItems = isAdmin ? [...DESKTOP_NAV_ITEMS, ADMIN_ITEM] : DESKTOP_NAV_ITEMS;
  const mobileItems = navItemsFor(user?.role);
  const { data: dueCount } = useDueCount();
  const dueBadge = dueBadgeLabel(dueCount);
  const badgeFor = (href: string) => (href === '/decks' ? dueBadge : null);
  const wide = pathname.startsWith('/admin');
  const workspace = pathname.endsWith('/practice');
  const rail = showRail(pathname);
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

      <Sidebar items={deskNavItems} badgeFor={badgeFor} />

      {/* Điện thoại: chỉ menu tài khoản trên cùng; điều hướng ở dock đáy. */}
      <header className="z-30 bg-app md:hidden">
        <div className={cn(container, 'flex h-14 items-center justify-end')}>
          <NotificationBell />
          <UserMenu />
        </div>
      </header>

      <div className="md:pl-[72px] xl:pl-60">
        <div className={cn(container, 'flex gap-10')}>
          <main
            id="main"
            tabIndex={-1}
            className="@container min-w-0 flex-1 scroll-mt-20 pb-36 pt-2 outline-none md:pb-16 md:pt-8"
          >
            <Reveal key={pathname}>{children}</Reveal>
          </main>
          {rail && (
            <aside aria-label="Việc tiếp theo" className="hidden w-80 shrink-0 xl:block">
              <div className="sticky top-8 pt-8">
                <NextUpRail />
              </div>
            </aside>
          )}
        </div>
      </div>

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

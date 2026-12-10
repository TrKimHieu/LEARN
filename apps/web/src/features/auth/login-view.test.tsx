// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import '@/lib/zod-messages';

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  register: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: mocks.replace,
    refresh: mocks.refresh,
    push: vi.fn(),
    back: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ login: mocks.login, register: mocks.register, status: 'guest' }),
}));

import { LoginView } from './login-view';

describe('LoginView (giao diện)', () => {
  beforeEach(() => {
    mocks.login.mockReset();
    mocks.replace.mockReset();
    mocks.refresh.mockReset();
  });

  it('hiển thị tiêu đề, ô nhập và nút đăng nhập', () => {
    render(<LoginView />);

    expect(screen.getByRole('heading', { name: 'Chào mừng trở lại' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Mật khẩu')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeInTheDocument();
  });

  it('gửi biểu mẫu rỗng thì báo lỗi dưới ô email và đưa con trỏ về đó', async () => {
    const user = userEvent.setup();
    render(<LoginView />);

    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    const email = screen.getByLabelText('Email');
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(document.getElementById('email-error')).not.toBeNull();
    expect(document.activeElement).toBe(email);
    expect(mocks.login).not.toHaveBeenCalled();
  });

  it('nút ẩn/hiện mật khẩu đổi đúng kiểu ô nhập', async () => {
    const user = userEvent.setup();
    render(<LoginView />);
    const password = screen.getByLabelText('Mật khẩu');

    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }));
    expect(password).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Ẩn mật khẩu' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('gửi thông tin hợp lệ thì gọi login với email đã chuẩn hoá và chuyển trang', async () => {
    mocks.login.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<LoginView />);

    await user.type(screen.getByLabelText('Email'), 'Ban@ViDu.com');
    await user.type(screen.getByLabelText('Mật khẩu'), 'matkhau123');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(mocks.login).toHaveBeenCalledWith({ email: 'ban@vidu.com', password: 'matkhau123' });
    expect(mocks.replace).toHaveBeenCalledWith('/dashboard');
  });

  it('máy chủ từ chối thì hiện thông báo lỗi và không chuyển trang', async () => {
    mocks.login.mockRejectedValue(new Error('Sai email hoặc mật khẩu.'));
    const user = userEvent.setup();
    render(<LoginView />);

    await user.type(screen.getByLabelText('Email'), 'ban@vidu.com');
    await user.type(screen.getByLabelText('Mật khẩu'), 'matkhau123');
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(await screen.findByText('Sai email hoặc mật khẩu.')).toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('có link sang trang đăng ký', () => {
    render(<LoginView />);
    expect(screen.getByRole('link', { name: 'Đăng ký miễn phí' })).toHaveAttribute(
      'href',
      '/register',
    );
  });
});

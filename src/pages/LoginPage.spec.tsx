import { render, screen, waitFor } from '@testing-library/react';
import { LoginPage } from './LoginPage';
import { MemoryRouter } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';

// Mock the hooks
vi.mock('../context/AuthContext');

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual as any,
        useNavigate: () => mockNavigate,
    };
});

const mockLogin = vi.fn();
const mockClearAuthExpiredMessage = vi.fn();

describe('LoginPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (useAuth as any).mockReturnValue({
            login: mockLogin,
            isAuthenticated: false,
            authExpiredMessage: null,
            clearAuthExpiredMessage: mockClearAuthExpiredMessage,
        });
    });

    describe('前端元素', () => {
        it('檢查 Email, Password 欄位及登入按鈕是否存在', () => {
            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );
            expect(screen.getByLabelText(/電子郵件/i)).toBeInTheDocument();
            expect(screen.getByLabelText(/密碼/i)).toBeInTheDocument();
            expect(screen.getByRole('button', { name: /登入/i })).toBeInTheDocument();
        });
    });

    describe('function 邏輯', () => {
        it('Email 格式校驗 (無效格式)', async () => {
            const user = userEvent.setup();
            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );
            const emailInput = screen.getByLabelText(/電子郵件/i);
            const submitButton = screen.getByRole('button', { name: /登入/i });

            await user.type(emailInput, 'invalid-email');
            await user.click(submitButton);

            expect(screen.getByText(/請輸入有效的 Email 格式/i)).toBeInTheDocument();
        });

        it('Email 格式校驗 (有效格式)', async () => {
            const user = userEvent.setup();
            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );
            const emailInput = screen.getByLabelText(/電子郵件/i);
            const passwordInput = screen.getByLabelText(/密碼/i);
            const submitButton = screen.getByRole('button', { name: /登入/i });

            await user.type(emailInput, 'test@example.com');
            await user.type(passwordInput, 'validPass123');
            await user.click(submitButton);

            expect(screen.queryByText(/請輸入有效的 Email 格式/i)).not.toBeInTheDocument();
        });

        it('密碼格式校驗 (少於 8 字元)', async () => {
            const user = userEvent.setup();
            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );
            const passwordInput = screen.getByLabelText(/密碼/i);
            const submitButton = screen.getByRole('button', { name: /登入/i });

            await user.type(passwordInput, 'abc12');
            await user.click(submitButton);

            expect(screen.getByText(/密碼必須至少 8 個字元/i)).toBeInTheDocument();
        });

        it('密碼格式校驗 (不包含數字)', async () => {
            const user = userEvent.setup();
            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );
            const passwordInput = screen.getByLabelText(/密碼/i);
            const submitButton = screen.getByRole('button', { name: /登入/i });

            await user.type(passwordInput, 'abcdefgh');
            await user.click(submitButton);

            expect(screen.getByText(/密碼必須包含英文字母和數字/i)).toBeInTheDocument();
        });

        it('密碼格式校驗 (符合規範)', async () => {
            const user = userEvent.setup();
            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );
            const passwordInput = screen.getByLabelText(/密碼/i);
            const submitButton = screen.getByRole('button', { name: /登入/i });

            await user.type(passwordInput, 'password123');
            await user.click(submitButton);

            expect(screen.queryByText(/密碼必須包含英文字母和數字/i)).not.toBeInTheDocument();
            expect(screen.queryByText(/密碼必須至少 8 個字元/i)).not.toBeInTheDocument();
        });

        it('點擊登入按鈕後的 loading 狀態', async () => {
            const user = userEvent.setup();
            // Slow down the login to check loading state
            mockLogin.mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 100)));

            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );
            
            await user.type(screen.getByLabelText(/電子郵件/i), 'test@example.com');
            await user.type(screen.getByLabelText(/密碼/i), 'password123');
            await user.click(screen.getByRole('button', { name: /登入/i }));

            expect(screen.getByText(/登入中.../i)).toBeInTheDocument();
            expect(screen.getByRole('button')).toBeDisabled();
        });
    });

    describe('Mock API', () => {
        it('登入成功', async () => {
            const user = userEvent.setup();
            mockLogin.mockResolvedValueOnce(undefined);

            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            await user.type(screen.getByLabelText(/電子郵件/i), 'test@example.com');
            await user.type(screen.getByLabelText(/密碼/i), 'password123');
            await user.click(screen.getByRole('button', { name: /登入/i }));

            await waitFor(() => {
                expect(mockLogin).toHaveBeenCalledWith('test@example.com', 'password123');
                expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
            });
        });

        it('登入失敗', async () => {
            const user = userEvent.setup();
            const errorMessage = '帳號或密碼錯誤';
            mockLogin.mockRejectedValueOnce({
                response: { data: { message: errorMessage } }
            });

            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            await user.type(screen.getByLabelText(/電子郵件/i), 'test@example.com');
            await user.type(screen.getByLabelText(/密碼/i), 'password123');
            await user.click(screen.getByRole('button', { name: /登入/i }));

            await waitFor(() => {
                expect(screen.getByText(errorMessage)).toBeInTheDocument();
            });
        });
    });

    describe('情境測試', () => {
        it('顯示 authExpiredMessage', () => {
            const authExpiredMessage = '連線逾時，請重新登入';
            (useAuth as any).mockReturnValue({
                login: mockLogin,
                isAuthenticated: false,
                authExpiredMessage,
                clearAuthExpiredMessage: mockClearAuthExpiredMessage,
            });

            render(
                <MemoryRouter>
                    <LoginPage />
                </MemoryRouter>
            );

            expect(screen.getByText(authExpiredMessage)).toBeInTheDocument();
            expect(mockClearAuthExpiredMessage).toHaveBeenCalled();
        });
    });
});

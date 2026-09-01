import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { GuestSavePromptModal } from '@/components/GuestSavePromptModal';

// Mock session functions so no real HTTP calls fire
vi.mock('@/lib/session', () => ({
  login: vi.fn().mockResolvedValue({ id: 1, email: 'test@example.com' }),
  signup: vi.fn().mockResolvedValue({ id: 2, email: 'new@example.com' }),
  addToWatchlist: vi.fn().mockResolvedValue({ id: 10, symbol: 'HDFCBANK' }),
  shareScreen: vi.fn().mockResolvedValue({ share_slug: 'abc-123', name: 'My Screen', type: 'fundamental' }),
}));

// Mock guestSandbox so no real localStorage is touched
vi.mock('@/lib/guestSandbox', () => ({
  drainGuestSandbox: vi.fn().mockReturnValue({
    screener: { rules: [{ metric: 'pe', operator: 'lt', value: '25', value2: '' }], logic: 'AND' },
    dcfOverrides: {},
    watchlistSymbols: ['SBIN', 'AXISBANK'],
  }),
  hasGuestSandboxState: vi.fn().mockReturnValue(true),
}));

describe('GuestSavePromptModal', () => {
  const baseProps = {
    isOpen: true,
    onClose: vi.fn(),
    intent: { type: 'generic' } as const,
    onAuthSuccess: vi.fn(),
  };

  it('renders the initial prompt with sign-in and create-account buttons', () => {
    render(<GuestSavePromptModal {...baseProps} />);
    expect(screen.getByText(/Save your work/i)).toBeDefined();
    expect(screen.getByText(/Sign in to existing account/i)).toBeDefined();
    expect(screen.getByText(/Create free account/i)).toBeDefined();
  });

  it('shows intent-specific subtitle for share intent', () => {
    render(
      <GuestSavePromptModal
        {...baseProps}
        intent={{ type: 'share', screenName: 'High ROCE Screen', query: {} }}
      />
    );
    expect(screen.getByText(/High ROCE Screen/)).toBeDefined();
  });

  it('shows intent-specific subtitle for watchlist intent', () => {
    render(
      <GuestSavePromptModal
        {...baseProps}
        intent={{ type: 'watchlist', symbol: 'HDFCBANK' }}
      />
    );
    expect(screen.getByText(/HDFCBANK/)).toBeDefined();
  });

  it('navigates to login form when "Sign in" is clicked', () => {
    render(<GuestSavePromptModal {...baseProps} />);
    fireEvent.click(screen.getByText(/Sign in to existing account/i));
    expect(screen.getByLabelText(/Email address/i)).toBeDefined();
    expect(screen.getByLabelText(/^Password/i)).toBeDefined();
    expect(screen.getByText(/Sign in & save/i)).toBeDefined();
  });

  it('navigates to signup form when "Create free account" is clicked', () => {
    render(<GuestSavePromptModal {...baseProps} />);
    fireEvent.click(screen.getByText(/Create free account/i));
    expect(screen.getByText(/Create account & save/i)).toBeDefined();
    expect(screen.getByLabelText(/Confirm password/i)).toBeDefined();
  });

  it('shows error when submitting login with empty fields', async () => {
    render(<GuestSavePromptModal {...baseProps} />);
    fireEvent.click(screen.getByText(/Sign in to existing account/i));
    fireEvent.click(screen.getByText(/Sign in & save/i));
    await waitFor(() => {
      expect(screen.getByText(/Email is required/i)).toBeDefined();
    });
  });

  it('does not render when isOpen is false', () => {
    render(<GuestSavePromptModal {...baseProps} isOpen={false} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('calls onClose when backdrop is clicked', () => {
    const onClose = vi.fn();
    render(<GuestSavePromptModal {...baseProps} onClose={onClose} />);
    // Click the backdrop (first element with role="presentation")
    const backdrop = document.querySelector('[role="presentation"]');
    if (backdrop) fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalled();
  });

  it('navigates back to prompt when "← Back" is clicked', () => {
    render(<GuestSavePromptModal {...baseProps} />);
    fireEvent.click(screen.getByText(/Sign in to existing account/i));
    fireEvent.click(screen.getByText(/← Back/i));
    expect(screen.getByText(/Sign in to existing account/i)).toBeDefined();
  });
});

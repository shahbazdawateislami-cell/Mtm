import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'An unexpected error occurred.';
    if (message.startsWith('{') && message.includes('"operationType"')) {
      try {
        const parsed = JSON.parse(message);
        message = parsed.error || message;
      } catch {
        // leave as-is
      }
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error): void {
    console.error('Application boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F8F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#DDE4E0] rounded-2xl p-6 text-center">
            <h1 className="text-lg font-semibold text-[#111C17]">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#4E5D55] break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="mt-5 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#0F5132] text-white text-sm font-medium hover:bg-[#0B3D26] transition-colors"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

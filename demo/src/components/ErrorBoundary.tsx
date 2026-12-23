import React, { Component, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || '',
    };
  }

  componentDidCatch(_error: Error) {
    // Error captured cleanly by React boundary; do not dump internals into production UI
  }

  render() {
    if (this.state.hasError) {
      let isEn = false;
      try {
        isEn = typeof window !== 'undefined' && window.localStorage.getItem('nestra_lang') === 'en';
      } catch {
        isEn = false;
      }
      const fallbackMsg = isEn
        ? 'An unexpected display error occurred.'
        : 'Đã xảy ra lỗi không mong muốn trong giao diện.';
      return (
        <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E2E8F0] rounded-2xl p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-xl font-bold text-[#0F172A]">
              {isEn ? 'Unable to display this page' : 'Ứng dụng gặp sự cố hiển thị'}
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed">
              {this.state.message || fallbackMsg}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="h-10 px-5 rounded-lg bg-[#0057C2] hover:bg-[#004299] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {isEn ? 'Back to home' : 'Quay về trang chủ'}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

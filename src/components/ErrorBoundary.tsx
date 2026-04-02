import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
          <div className="max-w-md w-full space-y-8 bg-white p-8 border-4 border-primary shadow-[8px_8px_0px_0px_rgba(20,20,20,1)]">
            <div>
              <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
                Something went wrong
              </h2>
              <p className="mt-2 text-center text-sm text-gray-600">
                An unexpected error occurred. Please try refreshing the page.
              </p>
            </div>
            <div className="mt-4 bg-red-50 border-4 border-red-500 p-4 overflow-auto max-h-64 shadow-[4px_4px_0px_0px_rgba(239,68,68,1)]">
              <p className="text-sm text-red-800 font-mono whitespace-pre-wrap">
                {this.state.error?.message}
              </p>
            </div>
            <button
              onClick={() => window.location.reload()}
              className="w-full flex justify-center py-2 px-4 border-4 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] text-sm font-bold bg-accent hover:bg-accent/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary text-primary uppercase tracking-wider transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return (this as any).props.children;
  }
}

export default ErrorBoundary;

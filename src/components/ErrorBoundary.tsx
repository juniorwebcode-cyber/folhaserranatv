import React, { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Ocorreu um erro inesperado.' };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Portal ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAF8] p-6">
          <div className="max-w-lg w-full bg-white border border-stone-200 rounded-xl p-8 text-center shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#205d39] mb-2">
              Folha Serrana TV
            </p>
            <h1 className="text-2xl font-bold text-[#222222] mb-3">
              Não foi possível carregar esta seção
            </h1>
            <p className="text-sm text-[#1A1A1A] mb-6 break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#006a4f] text-white text-sm font-medium rounded-lg hover:bg-[#205d39] transition-colors"
            >
              Recarregar Portal
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

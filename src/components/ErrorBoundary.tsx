import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Terjadi kendala saat menjalankan permainan.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-[100dvh] w-screen items-center justify-center bg-[#F9F2E7] p-6 text-[#2D231E]">
          <div className="clay-card max-w-md rounded-3xl p-6 text-center">
            <h2 className="font-display text-2xl font-bold text-[#E85D4A]">
              Yah, Ada Sedikit Gangguan
            </h2>
            <p className="mt-2 text-sm text-[#6E5D53]">
              Koneksi atau tampilan sempat bermasalah. Coba muat ulang halaman ya.
            </p>
            <p className="mt-3 rounded-xl bg-[#F6EFE4] p-2.5 text-xs text-[#6E5D53] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="clay-btn mt-5 rounded-2xl bg-[#E85D4A] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#d84f3d]"
            >
              Muat Ulang Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

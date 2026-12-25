import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Unknown error',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      let friendlyMsg = 'डेटा लोड करते समय समस्या आई। कृपया पुनः प्रयास करें।';
      const lower = this.state.errorMessage.toLowerCase();
      if (lower.includes('quota exceeded')) {
        friendlyMsg =
          'आज का डेटाबेस उपयोग कोटा पूरा हो गया है। यह कल फिर से रीसेट हो जाएगा।';
      } else if (lower.includes('permission')) {
        friendlyMsg =
          'इस डेटा तक पहुँचने की अनुमति नहीं है। कृपया सही Google खाते से पुनः लॉगिन करें।';
      }

      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="max-w-md w-full glass-surface rounded-3xl p-6 text-center text-white">
            <div className="mx-auto mb-4 w-11 h-11 rounded-2xl bg-[#FB7185]/20 border border-[#FB7185]/40 flex items-center justify-center text-[#FDA4AF]">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h1 className="text-lg font-semibold text-white mb-2">
              कुछ त्रुटि हुई
            </h1>
            <p className="text-sm text-white/75 mb-6 leading-relaxed">
              {friendlyMsg}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#22C55E] text-[#052e16] rounded-xl hover:bg-[#16A34A] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              पेज रीलोड करें
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

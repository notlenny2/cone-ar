"use client";

import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  err: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { err: null };

  static getDerivedStateFromError(err: Error): State {
    return { err };
  }

  componentDidCatch(err: Error) {
    console.error("[cone-ar]", err);
  }

  reset = () => this.setState({ err: null });

  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-abyss p-6">
        <div className="frost-pane max-w-sm rounded-2xl p-6 text-center">
          <div className="hud-label mb-2">SONAR FAULT</div>
          <div className="mb-4 text-sm text-frost">Something went sideways.</div>
          <pre className="mb-4 max-h-32 overflow-auto rounded bg-deep p-3 text-left text-[10px] text-ice/70">
            {this.state.err.message}
          </pre>
          <button
            onClick={this.reset}
            className="frost-button h-11 w-full rounded-xl tracking-[0.18em]"
          >
            RETRY
          </button>
        </div>
      </div>
    );
  }
}

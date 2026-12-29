import { Component, type ErrorInfo, type ReactNode } from 'react';

/**
 * The last line of defence: if a render throws, the screen would otherwise go
 * blank with nothing to press. This shows one honest card instead — her data is
 * on the phone, nothing was sent anywhere, and there are two ways forward.
 *
 * There is deliberately no error reporting here. Sending a stack trace to a
 * server would be the one network request in an app that makes none, so the
 * error stays in the browser and is logged there for anyone looking at the
 * console.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Local only, for the console. Nothing leaves the phone.
    console.error('LouiseFit hit an error:', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <div className="crash" role="alert">
        <div className="card">
          <h1 className="crash__title">Something went wrong</h1>
          <p className="crash__body">
            This screen could not be drawn. Nothing was sent anywhere, and your entries, your photo
            and everything else are still stored on this phone — an error on the screen is not lost
            data.
          </p>
          <button
            type="button"
            className="btn btn--block"
            onClick={() => window.location.reload()}
          >
            Reload the app
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--block"
            style={{ marginTop: 8 }}
            onClick={() => this.setState({ failed: false })}
          >
            Try again
          </button>
          <p className="crash__fine">
            If it keeps happening, the log in Safari's developer console says what broke. Deleting
            the app would delete the data too — reload first.
          </p>
        </div>
      </div>
    );
  }
}

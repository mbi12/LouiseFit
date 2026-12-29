import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

export interface ToastAction {
  label: string;
  run: () => void;
}

interface ToastValue {
  message: string | null;
  action: ToastAction | null;
  notify: (message: string, action?: ToastAction) => void;
  dismiss: () => void;
}

const ToastContext = createContext<ToastValue>({
  message: null,
  action: null,
  notify: () => {},
  dismiss: () => {},
});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const [action, setAction] = useState<ToastAction | null>(null);

  const notify = useCallback((next: string, nextAction?: ToastAction) => {
    setMessage(next);
    setAction(nextAction ?? null);
  }, []);

  const dismiss = useCallback(() => {
    setMessage(null);
    setAction(null);
  }, []);

  useEffect(() => {
    if (!message) return;
    // Something she can act on gets longer on screen than a plain confirmation.
    const id = window.setTimeout(
      () => {
        setMessage(null);
        setAction(null);
      },
      action ? 5_200 : 2_400,
    );
    return () => window.clearTimeout(id);
  }, [message, action]);

  return (
    <ToastContext.Provider value={{ message, action, notify, dismiss }}>
      {children}
      {message && (
        <div className="toast" role="status" aria-live="polite">
          <span className="toast__text">{message}</span>
          {action && (
            <button
              type="button"
              className="toast__action"
              onClick={() => {
                action.run();
                dismiss();
              }}
            >
              {action.label}
            </button>
          )}
        </div>
      )}
    </ToastContext.Provider>
  );
}

/** Returns `notify(message, action?)`. */
export function useToast() {
  return useContext(ToastContext).notify;
}

/** The whole toast, for the rare place that needs to dismiss it itself. */
export function useToastState() {
  return useContext(ToastContext);
}

"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { X } from "lucide-react";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  type: ToastType;
}

interface ToastContextValue {
  addToast: (toast: Omit<ToastItem, "id">) => void;
}

const ToastContext = createContext<ToastContextValue>({
  addToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-4), { ...toast, id }]);
      setTimeout(() => {
        removeToast(id);
      }, 4500);
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ addToast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto studio-glass rounded-xl p-3.5 shadow-2xl flex items-start gap-3 animate-in fade-in slide-in-from-bottom-2 duration-200"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${
                toast.type === "error"
                  ? "bg-[#EF233C]"
                  : toast.type === "success"
                  ? "bg-[#F5F5F7]"
                  : "bg-[#9E9EA9]"
              }`}
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[#F5F5F7]">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-[#9E9EA9] mt-0.5 break-words">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="text-[#5E5E69] hover:text-[#F5F5F7] transition-colors"
              aria-label="Close notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

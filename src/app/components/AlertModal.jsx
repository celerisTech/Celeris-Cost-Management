"use client";

import React from "react";
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from "lucide-react";

const VARIANT_STYLES = {
  success: {
    icon: CheckCircle2,
    headerBg: "bg-emerald-50 border-emerald-200",
    iconWrap: "bg-emerald-100 text-emerald-700 border-emerald-200",
    titleColor: "text-emerald-900",
    btnCls: "bg-emerald-600 hover:bg-emerald-700 text-white",
  },
  error: {
    icon: XCircle,
    headerBg: "bg-rose-50 border-rose-200",
    iconWrap: "bg-rose-100 text-rose-700 border-rose-200",
    titleColor: "text-rose-900",
    btnCls: "bg-rose-600 hover:bg-rose-700 text-white",
  },
  danger: {
    icon: AlertTriangle,
    headerBg: "bg-rose-50 border-rose-200",
    iconWrap: "bg-rose-100 text-rose-700 border-rose-200",
    titleColor: "text-rose-900",
    btnCls: "bg-rose-600 hover:bg-rose-700 text-white",
  },
  warning: {
    icon: AlertTriangle,
    headerBg: "bg-amber-50 border-amber-200",
    iconWrap: "bg-amber-100 text-[#A64D20] border-amber-200",
    titleColor: "text-[#0f2847]",
    btnCls: "bg-[#A64D20] hover:bg-[#8c3f19] text-white",
  },
  info: {
    icon: Info,
    headerBg: "bg-slate-100 border-slate-300",
    iconWrap: "bg-white text-[#A64D20] border-slate-300",
    titleColor: "text-[#0f2847]",
    btnCls: "bg-[#A64D20] hover:bg-[#8c3f19] text-white",
  },
};

export default function AlertModal({
  show,
  type = "info",
  title,
  message,
  confirmText = "OK",
  cancelText,
  onConfirm,
  onClose,
}) {
  if (!show) return null;

  const style = VARIANT_STYLES[type] || VARIANT_STYLES.info;
  const Icon = style.icon;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-xs shadow-2xl border border-slate-300 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className={`px-4 py-2.5 border-b flex items-center justify-between gap-2 ${style.headerBg}`}>
          <div className="flex items-center gap-2 min-w-0">
            <div className={`w-7 h-7 rounded-xs border flex items-center justify-center shrink-0 ${style.iconWrap}`}>
              <Icon className="w-4 h-4" />
            </div>
            <h3 className={`text-xs sm:text-sm font-bold truncate ${style.titleColor}`}>
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-500 hover:text-slate-800 hover:bg-white/70 rounded-xs transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Message Body */}
        <div
          className="px-4 py-4 text-xs sm:text-sm text-slate-700 leading-relaxed"
          style={{
            background: "linear-gradient(180deg, #fffcefff 0%, #fff7faff 48%, #fffcf7ff 100%)",
          }}
        >
          {message}
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          {cancelText && (
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xs text-xs font-bold transition-colors cursor-pointer"
            >
              {cancelText}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (onConfirm) onConfirm();
              else if (onClose) onClose();
            }}
            className={`px-4 py-1.5 rounded-xs text-xs font-bold shadow-2xs transition-colors cursor-pointer ${style.btnCls}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

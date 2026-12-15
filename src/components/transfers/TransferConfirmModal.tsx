import { useState } from "react";
import { cancelTransfer, rejectTransfer } from "../../api/server";
import type { Transfer } from "../../types/transfer";
import { getTransferErrorMessage } from "../../utils/transferUtils";
import TransferSummaryCard from "./TransferSummaryCard";

type ConfirmMode = "reject" | "cancel";

interface TransferConfirmModalProps {
  mode: ConfirmMode;
  transfer: Transfer;
  originLabel: string;
  destLabel: string;
  senderLabel: string;
  onClose: () => void;
  onCompleted: (transfer: Transfer, mode: ConfirmMode) => void;
}

const MODE_CONFIG: Record<
  ConfirmMode,
  {
    icon: string;
    iconBg: string;
    title: string;
    description: string;
    confirmLabel: string;
    loadingLabel: string;
    buttonClass: string;
  }
> = {
  reject: {
    icon: "✕",
    iconBg: "bg-red-100 text-red-600",
    title: "Rechazar transferencia",
    description:
      "¿Estás seguro de rechazar esta transferencia entrante? Esta acción no modifica los saldos de ninguna cajilla.",
    confirmLabel: "Confirmar rechazo",
    loadingLabel: "Rechazando...",
    buttonClass: "bg-red-600 hover:bg-red-700",
  },
  cancel: {
    icon: "↩",
    iconBg: "bg-amber-100 text-amber-700",
    title: "Cancelar transferencia",
    description:
      "¿Estás seguro de cancelar esta transferencia saliente? Esta acción no modifica los saldos de ninguna cajilla.",
    confirmLabel: "Confirmar cancelación",
    loadingLabel: "Cancelando...",
    buttonClass: "bg-red-600 hover:bg-red-700",
  },
};

export default function TransferConfirmModal({
  mode,
  transfer,
  originLabel,
  destLabel,
  senderLabel,
  onClose,
  onCompleted,
}: TransferConfirmModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const config = MODE_CONFIG[mode];

  const handleConfirm = async () => {
    if (isSubmitting) return;

    try {
      setIsSubmitting(true);
      setError(null);

      const updated =
        mode === "reject"
          ? await rejectTransfer(transfer.id)
          : await cancelTransfer(transfer.id);

      onCompleted(updated, mode);
    } catch (err) {
      console.error(`Error on ${mode} transfer:`, err);
      setError(getTransferErrorMessage(err, mode));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4 py-6 overflow-y-auto">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl p-6 text-center">
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full text-2xl ${config.iconBg}`}
        >
          {config.icon}
        </div>

        <h2 className="mt-4 text-xl font-bold text-gray-900">
          {config.title} #{transfer.id}
        </h2>

        <p className="mt-2 text-sm text-gray-500">{config.description}</p>

        <p className="mt-2 text-xs text-gray-400">
          Iniciada por <span className="font-medium text-gray-600">{senderLabel}</span>
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-left"
          >
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}

        <div className="mt-5">
          <TransferSummaryCard
            originLabel={originLabel}
            destLabel={destLabel}
            amount={transfer.amount}
            description={transfer.description}
          />
        </div>

        <div className="mt-6 flex flex-col-reverse sm:flex-row gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1 rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
          >
            Volver
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting}
            className={`flex-1 rounded-lg px-5 py-2.5 text-sm font-medium text-white transition disabled:opacity-50 disabled:cursor-not-allowed ${config.buttonClass}`}
          >
            {isSubmitting ? config.loadingLabel : config.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

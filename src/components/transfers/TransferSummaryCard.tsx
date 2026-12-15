import { formatCurrency } from "../../utils/transferUtils";

interface TransferSummaryCardProps {
  originLabel: string;
  destLabel: string;
  amount: number;
  description?: string;
  categoryLabel?: string;
}

export default function TransferSummaryCard({
  originLabel,
  destLabel,
  amount,
  description,
  categoryLabel,
}: TransferSummaryCardProps) {
  return (
    <div className="rounded-xl bg-gray-50 border border-gray-200 p-4 text-left space-y-3">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm text-gray-500">Monto</span>
        <span className="text-lg font-bold text-gray-900">
          {formatCurrency(amount)}
        </span>
      </div>

      <div className="border-t border-gray-200 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <span className="text-xs font-medium uppercase tracking-wide text-gray-400">
            Cajilla origen
          </span>
          <p className="mt-0.5 text-sm font-medium text-gray-800">
            {originLabel}
          </p>
        </div>

        <div>
          <span className="text-xs font-medium uppercase tracking-wide text-gray-400">
            Cajilla destino
          </span>
          <p className="mt-0.5 text-sm font-medium text-gray-800">
            {destLabel}
          </p>
        </div>
      </div>

      {categoryLabel && (
        <div className="border-t border-gray-200 pt-3">
          <span className="text-xs font-medium uppercase tracking-wide text-gray-400">
            Categoría asignada
          </span>
          <p className="mt-0.5 text-sm font-medium text-gray-800">
            {categoryLabel}
          </p>
        </div>
      )}

      {description && (
        <div className="border-t border-gray-200 pt-3">
          <span className="text-xs font-medium uppercase tracking-wide text-gray-400">
            Descripción
          </span>
          <p className="mt-0.5 text-sm text-gray-700 break-words">
            {description}
          </p>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { approveTransfer, fetchAmountGategory } from "../../api/server";
import type { AmountCategory } from "../../types/amountCategory";
import type { Transfer } from "../../types/transfer";
import { getTransferErrorMessage } from "../../utils/transferUtils";
import TransferSummaryCard from "./TransferSummaryCard";

interface ApproveTransferModalProps {
  transfer: Transfer;
  originLabel: string;
  destLabel: string;
  senderLabel: string;
  onClose: () => void;
  onApproved: (transfer: Transfer) => void;
}

export default function ApproveTransferModal({
  transfer,
  originLabel,
  destLabel,
  senderLabel,
  onClose,
  onApproved,
}: ApproveTransferModalProps) {
  const [categories, setCategories] = useState<AmountCategory[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  const [categoryId, setCategoryId] = useState("");
  const [step, setStep] = useState<"select" | "confirm">("select");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetchAmountGategory()
      .then((data: AmountCategory[]) => {
        if (!active) return;
        setCategories(Array.isArray(data) ? data : []);
        setCategoriesError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        console.error("Error loading categories:", err);
        setCategoriesError(getTransferErrorMessage(err, "approve"));
      })
      .finally(() => {
        if (active) {
          setLoadingCategories(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleRetryCategories = async () => {
    try {
      setLoadingCategories(true);
      setCategoriesError(null);
      const data: AmountCategory[] = await fetchAmountGategory();
      setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error retrying categories:", err);
      setCategoriesError(getTransferErrorMessage(err, "approve"));
    } finally {
      setLoadingCategories(false);
    }
  };

  const selectedCategory = categories.find((c) => c.id === Number(categoryId));

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!categoryId || !selectedCategory) {
      setError("Debes seleccionar una categoría para aprobar la transferencia.");
      return;
    }

    setStep("confirm");
  };

  const handleConfirmApprove = async () => {
    if (isSubmitting || !selectedCategory) return;

    try {
      setIsSubmitting(true);
      setError(null);

      const updated = await approveTransfer(transfer.id, {
        amount_category_id: selectedCategory.id,
      });

      onApproved(updated);
    } catch (err) {
      console.error("Error approving transfer:", err);
      setError(getTransferErrorMessage(err, "approve"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4 py-6 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl p-6">
        {step === "select" && (
          <form onSubmit={handleContinue}>
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Aprobar transferencia #{transfer.id}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Iniciada por <span className="font-medium">{senderLabel}</span>
                  . Selecciona la categoría para los movimientos contables.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                aria-label="Cerrar modal"
                className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition"
              >
                ✕
              </button>
            </div>

            <div className="mb-5">
              <TransferSummaryCard
                originLabel={originLabel}
                destLabel={destLabel}
                amount={transfer.amount}
                description={transfer.description}
              />
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3"
              >
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            {categoriesError && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 flex items-center justify-between gap-3"
              >
                <p className="text-sm text-red-600">{categoriesError}</p>
                <button
                  type="button"
                  onClick={handleRetryCategories}
                  disabled={loadingCategories}
                  className="shrink-0 text-xs font-semibold text-red-700 underline hover:text-red-800"
                >
                  Reintentar
                </button>
              </div>
            )}

            <div className="mb-6">
              <label
                htmlFor="approve-category"
                className="block mb-2 text-sm font-semibold text-gray-800"
              >
                Categoría del movimiento
              </label>

              <select
                id="approve-category"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setError(null);
                }}
                disabled={loadingCategories || isSubmitting || categories.length === 0}
                className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
              >
                <option value="">
                  {loadingCategories
                    ? "Cargando categorías..."
                    : categories.length === 0
                      ? "No hay categorías registradas"
                      : "Selecciona una categoría"}
                </option>

                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.description}
                  </option>
                ))}
              </select>

              {!loadingCategories && !categoriesError && categories.length === 0 && (
                <p className="mt-2 text-xs text-amber-700">
                  No hay categorías disponibles. Crea una categoría antes de
                  aprobar transferencias.
                </p>
              )}
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-5 py-2.5 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={
                  loadingCategories || isSubmitting || categories.length === 0
                }
                className="px-5 py-2.5 text-sm font-medium bg-green-600 hover:bg-green-700 text-white rounded-lg transition disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                Continuar
              </button>
            </div>
          </form>
        )}

        {step === "confirm" && selectedCategory && (
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-600 text-2xl">
              ✓
            </div>

            <h2 className="mt-4 text-xl font-bold text-gray-900">
              Confirmar aprobación
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              Al confirmar, se generarán los movimientos de salida en origen y
              entrada en destino, y se actualizarán los saldos de ambas cajillas.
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
                categoryLabel={selectedCategory.description}
              />
            </div>

            <div className="mt-6 flex flex-col-reverse sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep("select");
                }}
                disabled={isSubmitting}
                className="flex-1 rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
              >
                Volver
              </button>

              <button
                type="button"
                onClick={handleConfirmApprove}
                disabled={isSubmitting}
                className="flex-1 rounded-lg bg-green-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? "Aprobando..." : "Confirmar aprobación"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

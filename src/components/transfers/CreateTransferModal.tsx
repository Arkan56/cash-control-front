import { useState } from "react";
import { createTransfer } from "../../api/server";
import type { Transfer } from "../../types/transfer";
import type { AccessibleVault, Vault } from "../../types/vault";
import {
  formatCurrency,
  formatThousands,
  getTransferErrorMessage,
} from "../../utils/transferUtils";
import TransferSummaryCard from "./TransferSummaryCard";

interface CreateTransferModalProps {
  originVault: Vault;
  availableVaults: AccessibleVault[];
  loadingVaults: boolean;
  vaultsError: string | null;
  onRetryLoadVaults: () => void;
  onClose: () => void;
  onCreated: (transfer: Transfer) => void;
}

export default function CreateTransferModal({
  originVault,
  availableVaults,
  loadingVaults,
  vaultsError,
  onRetryLoadVaults,
  onClose,
  onCreated,
}: CreateTransferModalProps) {
  const destinationOptions = availableVaults.filter(
    (v) => v.id !== originVault.id,
  );

  const [vaultDestId, setVaultDestId] = useState("");
  const [amountDisplay, setAmountDisplay] = useState("");
  const [amountRaw, setAmountRaw] = useState<number | null>(null);
  const [description, setDescription] = useState("");

  const [step, setStep] = useState<"form" | "confirm" | "result">("form");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdTransfer, setCreatedTransfer] = useState<Transfer | null>(null);

  const originLabel = `${originVault.name} · ${originVault.store_name}`;
  const selectedDest = destinationOptions.find(
    (v) => v.id === Number(vaultDestId),
  );
  const destLabel = selectedDest
    ? `${selectedDest.name} · ${selectedDest.store_name}`
    : "";

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\./g, "").replace(/[^0-9]/g, "");
    setAmountRaw(digits ? parseInt(digits, 10) : null);
    setAmountDisplay(formatThousands(digits));
    setError(null);
  };

  const handleValidateAndReview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (loadingVaults) {
      setError("Espera a que terminen de cargar las cajillas disponibles.");
      return;
    }

    const destIdNum = Number(vaultDestId);
    if (!vaultDestId || !destIdNum || !selectedDest) {
      setError("Debes seleccionar una cajilla de destino válida con acceso.");
      return;
    }

    if (destIdNum === originVault.id) {
      setError("La cajilla de destino debe ser diferente a la cajilla de origen.");
      return;
    }

    if (originVault.balance <= 0) {
      setError(
        "La cajilla de origen no cuenta con saldo disponible para transferir.",
      );
      return;
    }

    if (amountRaw === null || amountRaw <= 0) {
      setError("El monto debe ser mayor que cero.");
      return;
    }

    if (amountRaw > originVault.balance) {
      setError(
        `El monto no puede superar el saldo disponible (${formatCurrency(originVault.balance)}).`,
      );
      return;
    }

    setStep("confirm");
  };

  const handleConfirmSubmit = async () => {
    if (isSubmitting || amountRaw === null || !selectedDest) return;

    const trimmedDescription = description.trim();

    try {
      setIsSubmitting(true);
      setError(null);

      const created = await createTransfer({
        amount: amountRaw,
        description: trimmedDescription || undefined,
        vault_orig_id: originVault.id,
        vault_dest_id: selectedDest.id,
      });

      setCreatedTransfer(created);
      setStep("result");
      onCreated(created);
    } catch (err) {
      console.error("Error creating transfer:", err);
      setError(getTransferErrorMessage(err, "create"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4 py-6 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl p-6">
        {step === "form" && (
          <form onSubmit={handleValidateAndReview}>
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  Nueva transferencia
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Envía efectivo hacia otra cajilla disponible. Quedará pendiente
                  de aprobación en destino.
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

            {/* Origen */}
            <div className="mb-5 rounded-xl bg-gray-50 border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
                  Cajilla origen
                </p>
                <p className="mt-0.5 text-sm font-semibold text-gray-800">
                  {originLabel}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
                  Saldo disponible
                </p>
                <p className="mt-0.5 text-sm font-bold text-gray-900">
                  {formatCurrency(originVault.balance)}
                </p>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3"
              >
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            {vaultsError && (
              <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 flex items-center justify-between gap-3">
                <p className="text-sm text-red-600">{vaultsError}</p>
                <button
                  type="button"
                  onClick={onRetryLoadVaults}
                  className="shrink-0 text-xs font-semibold text-red-700 underline hover:text-red-800"
                >
                  Reintentar
                </button>
              </div>
            )}

            {/* Destino */}
            <div className="mb-4">
              <label
                htmlFor="transfer-dest"
                className="block mb-2 text-sm font-semibold text-gray-800"
              >
                Cajilla de destino
              </label>

              <select
                id="transfer-dest"
                value={vaultDestId}
                onChange={(e) => {
                  setVaultDestId(e.target.value);
                  setError(null);
                }}
                disabled={
                  loadingVaults ||
                  isSubmitting ||
                  destinationOptions.length === 0
                }
                className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
              >
                <option value="">
                  {loadingVaults
                    ? "Cargando cajillas disponibles..."
                    : destinationOptions.length === 0
                      ? "No hay cajillas destino disponibles"
                      : "Selecciona una cajilla de destino"}
                </option>

                {destinationOptions.map((vault) => (
                  <option key={vault.id} value={vault.id}>
                    {vault.name} · {vault.store_name}
                  </option>
                ))}
              </select>

              {!loadingVaults && !vaultsError && destinationOptions.length === 0 && (
                <p className="mt-2 text-xs text-amber-700">
                  No tienes acceso a otras cajillas destino disponibles para
                  realizar transferencias.
                </p>
              )}
            </div>

            {/* Monto */}
            <div className="mb-4">
              <label
                htmlFor="transfer-amount"
                className="block mb-2 text-sm font-semibold text-gray-800"
              >
                Monto
              </label>

              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-gray-500">
                  $
                </span>
                <input
                  id="transfer-amount"
                  type="text"
                  inputMode="numeric"
                  value={amountDisplay}
                  onChange={handleAmountChange}
                  disabled={isSubmitting}
                  placeholder="100.000"
                  className="w-full border border-gray-300 rounded-lg pl-9 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                />
              </div>

              {originVault.balance <= 0 && (
                <p className="mt-1.5 text-xs text-red-600">
                  No es posible crear transferencias cuando el saldo disponible
                  es {formatCurrency(originVault.balance)}.
                </p>
              )}
            </div>

            {/* Descripción */}
            <div className="mb-6">
              <label
                htmlFor="transfer-description"
                className="block mb-2 text-sm font-semibold text-gray-800"
              >
                Descripción{" "}
                <span className="font-normal text-gray-400">(opcional)</span>
              </label>
              <textarea
                id="transfer-description"
                rows={3}
                maxLength={300}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setError(null);
                }}
                disabled={isSubmitting}
                placeholder="Ej: Transferencia entre cajillas"
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 resize-none"
              />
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
                  loadingVaults ||
                  isSubmitting ||
                  destinationOptions.length === 0 ||
                  originVault.balance <= 0
                }
                className="px-5 py-2.5 text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                Continuar
              </button>
            </div>
          </form>
        )}

        {step === "confirm" && amountRaw !== null && (
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-blue-600 text-2xl">
              ⇄
            </div>

            <h2 className="mt-4 text-xl font-bold text-gray-900">
              Confirmar transferencia
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              Revisa los datos antes de enviar la solicitud. La transferencia
              quedará en estado{" "}
              <span className="font-semibold text-amber-700">Pendiente</span> y
              no modificará los saldos hasta ser aprobada.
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
                amount={amountRaw}
                description={description.trim() || undefined}
              />
            </div>

            <div className="mt-6 flex flex-col-reverse sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep("form");
                }}
                disabled={isSubmitting}
                className="flex-1 rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
              >
                Volver
              </button>

              <button
                type="button"
                onClick={handleConfirmSubmit}
                disabled={isSubmitting}
                className="flex-1 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? "Enviando..." : "Confirmar transferencia"}
              </button>
            </div>
          </div>
        )}

        {step === "result" && createdTransfer && (
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-600 text-2xl">
              ✓
            </div>

            <h2 className="mt-4 text-xl font-bold text-gray-900">
              Transferencia registrada
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              La transferencia #{createdTransfer.id} por{" "}
              <span className="font-semibold text-gray-800">
                {formatCurrency(createdTransfer.amount)}
              </span>{" "}
              fue creada en estado{" "}
              <span className="font-semibold text-amber-700">Pendiente</span>. El
              saldo se actualizará únicamente cuando sea aprobada en la cajilla
              destino.
            </p>

            <button
              type="button"
              onClick={onClose}
              className="mt-6 w-full rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
            >
              Continuar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

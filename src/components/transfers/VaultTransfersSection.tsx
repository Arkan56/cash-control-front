import { useState } from "react";
import type {
  Transfer,
  TransferDirection,
  TransferStatusFilter,
} from "../../types/transfer";
import type { Vault } from "../../types/vault";
import {
  formatCurrency,
  formatDate,
  getTransferAmountClass,
  getTransferDirection,
  resolveUserLabel,
  resolveVaultLabel,
  TRANSFER_STATUS_META,
  type SessionUser,
  type UserLookupMap,
  type VaultLookupMap,
} from "../../utils/transferUtils";
import Loading from "../loading";

interface VaultTransfersSectionProps {
  vault: Vault;
  transfers: Transfer[];
  loading: boolean;
  error: string | null;
  statusFilter: TransferStatusFilter;
  onStatusFilterChange: (status: TransferStatusFilter) => void;
  onRetry: () => void;
  vaultMap: VaultLookupMap;
  userMap: UserLookupMap;
  sessionUser: SessionUser | null;
  onOpenCreate: () => void;
  onSelectApprove: (transfer: Transfer) => void;
  onSelectReject: (transfer: Transfer) => void;
  onSelectCancel: (transfer: Transfer) => void;
  feedback: { type: "success" | "error"; message: string } | null;
  onDismissFeedback: () => void;
}

const STATUS_OPTIONS: { value: TransferStatusFilter; label: string }[] = [
  { value: "ALL", label: "Todas" },
  { value: "PENDING", label: "Pendientes" },
  { value: "APPROVED", label: "Aprobadas" },
  { value: "REJECTED", label: "Rechazadas" },
  { value: "CANCELLED", label: "Canceladas" },
];

type DirectionFilter = "all" | TransferDirection;

export default function VaultTransfersSection({
  vault,
  transfers,
  loading,
  error,
  statusFilter,
  onStatusFilterChange,
  onRetry,
  vaultMap,
  userMap,
  sessionUser,
  onOpenCreate,
  onSelectApprove,
  onSelectReject,
  onSelectCancel,
  feedback,
  onDismissFeedback,
}: VaultTransfersSectionProps) {
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>("all");

  const visibleTransfers = transfers.filter((transfer) => {
    if (directionFilter === "all") return true;
    return getTransferDirection(transfer, vault.id) === directionFilter;
  });

  const hasUnresolvedNames = visibleTransfers.some((t) => {
    const missingOrig = !vaultMap[t.vault_orig_id];
    const missingDest = !vaultMap[t.vault_dest_id];
    const missingSender =
      !userMap[t.sender_user_id] && sessionUser?.userId !== t.sender_user_id;
    const missingReceiver =
      t.receiver_user_id != null &&
      !userMap[t.receiver_user_id] &&
      sessionUser?.userId !== t.receiver_user_id;
    return missingOrig || missingDest || missingSender || missingReceiver;
  });

  return (
    <section className="bg-white border border-gray-200 rounded-xl shadow-sm">
      <div className="p-6 border-b border-gray-200">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              Transferencias
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Consulta y gestiona las transferencias entrantes y salientes de
              esta cajilla.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenCreate}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition shrink-0"
          >
            + Nueva transferencia
          </button>
        </div>

        {/* Feedback */}
        {feedback && (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            className={`mt-5 flex items-start justify-between gap-3 rounded-lg border px-4 py-3 ${
              feedback.type === "success"
                ? "border-green-200 bg-green-50 text-green-700"
                : "border-red-200 bg-red-50 text-red-600"
            }`}
          >
            <p className="text-sm font-medium">{feedback.message}</p>
            <button
              type="button"
              onClick={onDismissFeedback}
              aria-label="Cerrar notificación"
              className="text-xs font-semibold opacity-75 hover:opacity-100"
            >
              ✕
            </button>
          </div>
        )}

        {/* Filtros */}
        <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-xl">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
                Estado
              </label>
              <div className="flex flex-wrap gap-2">
                {STATUS_OPTIONS.map((option) => {
                  const isActive = statusFilter === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      disabled={loading}
                      onClick={() => onStatusFilterChange(option.value)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                        isActive
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-gray-700 border-gray-300 hover:bg-gray-100"
                      } disabled:opacity-60`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
                Dirección
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { value: "all" as const, label: "Todas" },
                  { value: "incoming" as const, label: "↓ Entrantes" },
                  { value: "outgoing" as const, label: "↑ Salientes" },
                ].map((option) => {
                  const isActive = directionFilter === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setDirectionFilter(option.value)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                        isActive
                          ? "bg-gray-900 text-white border-gray-900"
                          : "bg-white text-gray-700 border-gray-300 hover:bg-gray-100"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Loading */}
      {loading && <Loading message="Cargando transferencias..." />}

      {/* Error */}
      {!loading && error && (
        <div className="p-8 text-center">
          <p className="text-red-500 text-sm">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition"
          >
            Intentar nuevamente
          </button>
        </div>
      )}

      {/* Vacío */}
      {!loading && !error && visibleTransfers.length === 0 && (
        <div className="py-16 px-4 text-center">
          <div className="text-4xl mb-3">⇄</div>
          <h3 className="font-semibold text-gray-800">
            No hay transferencias para este filtro
          </h3>
          <p className="mt-2 text-sm text-gray-500">
            {statusFilter === "ALL" && directionFilter === "all"
              ? "Aún no se han registrado transferencias en esta cajilla."
              : "Prueba seleccionando otro estado o dirección."}
          </p>
        </div>
      )}

      {/* Listado */}
      {!loading && !error && visibleTransfers.length > 0 && (
        <>
          <div className="divide-y divide-gray-100">
            {visibleTransfers.map((transfer) => {
              const direction = getTransferDirection(transfer, vault.id);
              const isIncoming = direction === "incoming";
              const isPending = transfer.status === "PENDING";
              const isCreator =
                sessionUser !== null &&
                transfer.sender_user_id === sessionUser.userId;

              const statusMeta = TRANSFER_STATUS_META[transfer.status];
              const originLabel = resolveVaultLabel(
                transfer.vault_orig_id,
                vaultMap,
              );
              const destLabel = resolveVaultLabel(
                transfer.vault_dest_id,
                vaultMap,
              );
              const senderLabel = resolveUserLabel(
                transfer.sender_user_id,
                userMap,
                sessionUser,
              );
              const receiverLabel =
                transfer.receiver_user_id != null
                  ? resolveUserLabel(
                      transfer.receiver_user_id,
                      userMap,
                      sessionUser,
                    )
                  : null;

              const resolutionTimestamp =
                transfer.approved_at ??
                transfer.rejected_at ??
                transfer.cancelled_at;

              const isInactive =
                transfer.status === "REJECTED" ||
                transfer.status === "CANCELLED";
              const amountColorClass = getTransferAmountClass(
                transfer.status,
                direction,
              );

              return (
                <article
                  key={transfer.id}
                  className={`p-5 sm:p-6 transition ${statusMeta.cardClass}`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                    {/* Información principal */}
                    <div className="space-y-3 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-gray-500 bg-white/80 border border-gray-200 px-2.5 py-1 rounded-md">
                          #{transfer.id}
                        </span>

                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                            isIncoming
                              ? "bg-blue-50 text-blue-700 border-blue-200"
                              : "bg-white/90 text-slate-700 border-slate-300"
                          }`}
                        >
                          {isIncoming ? "↓ Entrante" : "↑ Saliente"}
                        </span>

                        <span
                          className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full border ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      {/* Ruta origen -> destino */}
                      <div
                        className={`grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg p-3 border ${
                          isInactive
                            ? "bg-white/75 border-gray-200/70"
                            : "bg-gray-50/80 border-gray-100"
                        }`}
                      >
                        <div>
                          <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
                            Origen
                          </p>
                          <p className="text-sm font-semibold text-gray-800 mt-0.5 break-words">
                            {originLabel}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">
                            Destino
                          </p>
                          <p className="text-sm font-semibold text-gray-800 mt-0.5 break-words">
                            {destLabel}
                          </p>
                        </div>
                      </div>

                      {/* Descripción */}
                      <p className="text-sm text-gray-700 break-words">
                        <span className="font-medium text-gray-500">
                          Descripción:{" "}
                        </span>
                        {transfer.description ? (
                          transfer.description
                        ) : (
                          <span className="italic text-gray-400">
                            Sin descripción
                          </span>
                        )}
                      </p>

                      {/* Metadatos de usuarios y fechas */}
                      <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-xs text-gray-500">
                        <span>
                          <strong className="font-medium text-gray-600">
                            Creada:
                          </strong>{" "}
                          {formatDate(transfer.created_at)}
                        </span>

                        {resolutionTimestamp && (
                          <span>
                            <strong className="font-medium text-gray-600">
                              Resuelta:
                            </strong>{" "}
                            {formatDate(resolutionTimestamp)}
                          </span>
                        )}

                        <span>
                          <strong className="font-medium text-gray-600">
                            Iniciada por:
                          </strong>{" "}
                          {senderLabel}
                        </span>

                        {receiverLabel && (
                          <span>
                            <strong className="font-medium text-gray-600">
                              Recibida por:
                            </strong>{" "}
                            {receiverLabel}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Monto y acciones */}
                    <div className="flex flex-col sm:flex-row lg:flex-col sm:items-center lg:items-end justify-between gap-3 shrink-0">
                      <div className={`text-xl font-bold ${amountColorClass}`}>
                        {isIncoming ? "+ " : "− "}
                        {formatCurrency(transfer.amount)}
                      </div>

                      {isPending && isIncoming && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectApprove(transfer)}
                            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-green-600 hover:bg-green-700 text-white transition"
                          >
                            Aprobar
                          </button>

                          <button
                            type="button"
                            onClick={() => onSelectReject(transfer)}
                            className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 transition"
                          >
                            Rechazar
                          </button>
                        </div>
                      )}

                      {isPending && !isIncoming && (
                        <div>
                          {isCreator ? (
                            <button
                              type="button"
                              onClick={() => onSelectCancel(transfer)}
                              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 transition"
                            >
                              Cancelar transferencia
                            </button>
                          ) : (
                            <span className="inline-block text-xs text-gray-400 italic">
                              Solo el creador puede cancelar
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {hasUnresolvedNames && (
            <div className="px-6 py-3 border-t border-gray-100 bg-gray-50/60 text-xs text-gray-500">
              Nota: Algunos nombres de cajillas externas o usuarios se muestran
              por su identificador (#ID) porque el API actual solo expone IDs en
              el modelo de transferencias.
            </div>
          )}
        </>
      )}
    </section>
  );
}

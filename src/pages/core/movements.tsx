import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ApiError } from "../../api/cliente";
import {
  fetchAdminStores,
  fetchAdminVaults,
  fetchMovements,
  fetchUsers,
  fetchUserVaults,
  fetchVault,
  getTransfersByVaultId,
} from "../../api/server";
import Loading from "../../components/loading";
import ApproveTransferModal from "../../components/transfers/ApproveTransferModal";
import CreateTransferModal from "../../components/transfers/CreateTransferModal";
import TransferConfirmModal from "../../components/transfers/TransferConfirmModal";
import VaultTransfersSection from "../../components/transfers/VaultTransfersSection";
import { ROLES } from "../../constants/roles";
import type { Stores } from "../../types/stores";
import type { Transfer, TransferStatusFilter } from "../../types/transfer";
import type { User } from "../../types/user";
import type { AccessibleVault, AdminVault, Vault } from "../../types/vault";
import {
  formatCurrency,
  formatDate,
  getCurrentSessionUser,
  getTransferErrorMessage,
  resolveUserLabel,
  resolveVaultLabel,
  type UserLookupMap,
  type VaultLookupMap,
} from "../../utils/transferUtils";

interface Movements {
  id: number;
  created_at: string;
  detail: string;
  amount: number;
  user_name: string;
}

type DetailTab = "movements" | "transfers";
type MovementType = "all" | "income" | "expense";

const getCurrentMonthRange = () => {
  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);

  const formatIsoDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  return {
    startDate: formatIsoDate(firstDay),
    endDate: formatIsoDate(lastDay),
  };
};

function MovementsPageContent({ vaultId }: { vaultId: string | undefined }) {
  const navigate = useNavigate();

  const sessionUser = useMemo(() => getCurrentSessionUser(), []);
  const numericVaultId = Number(vaultId);

  const [vault, setVault] = useState<Vault | null>(null);
  const [moveList, setMoveList] = useState<Movements[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<DetailTab>("movements");

  const initialDateRange = useMemo(() => getCurrentMonthRange(), []);
  const [startDate, setStartDate] = useState(initialDateRange.startDate);
  const [endDate, setEndDate] = useState(initialDateRange.endDate);
  const [appliedStartDate, setAppliedStartDate] = useState(
    initialDateRange.startDate,
  );
  const [appliedEndDate, setAppliedEndDate] = useState(
    initialDateRange.endDate,
  );
  const [movementType, setMovementType] = useState<MovementType>("all");
  const [appliedMovementType, setAppliedMovementType] =
    useState<MovementType>("all");

  // Transfers state
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [transfersLoading, setTransfersLoading] = useState(true);
  const [transfersError, setTransfersError] = useState<string | null>(null);
  const [transferStatusFilter, setTransferStatusFilter] =
    useState<TransferStatusFilter>("ALL");
  const [pendingIncomingCount, setPendingIncomingCount] = useState(0);

  // Lookup metadata for vaults & users
  const [availableVaults, setAvailableVaults] = useState<AccessibleVault[]>([]);
  const [vaultsLoading, setVaultsLoading] = useState(true);
  const [vaultsError, setVaultsError] = useState<string | null>(null);
  const [userMap, setUserMap] = useState<UserLookupMap>({});

  // Modals & feedback
  const [showCreateTransferModal, setShowCreateTransferModal] = useState(false);
  const [transferToApprove, setTransferToApprove] = useState<Transfer | null>(
    null,
  );
  const [confirmAction, setConfirmAction] = useState<{
    mode: "reject" | "cancel";
    transfer: Transfer;
  } | null>(null);
  const [transferFeedback, setTransferFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const vaultMap = useMemo<VaultLookupMap>(() => {
    const map: VaultLookupMap = {};
    for (const item of availableVaults) {
      map[item.id] = {
        id: item.id,
        name: item.name,
        storeName: item.store_name,
      };
    }
    if (vault) {
      map[vault.id] = {
        id: vault.id,
        name: vault.name,
        storeName: vault.store_name,
      };
    }
    return map;
  }, [availableVaults, vault]);

  const fetchVaultAndMovements = useCallback(
    async (id: number, start: string, end: string) => {
      const [vaultData, movements] = await Promise.all([
        fetchVault(id),
        fetchMovements(id, start, end),
      ]);
      return { vaultData, movements };
    },
    [],
  );

  const loadVaultAndMovements = useCallback(async () => {
    if (!numericVaultId) {
      setError("La cajilla seleccionada no es válida.");
      setLoading(false);
      return;
    }

    if (
      !appliedStartDate ||
      !appliedEndDate ||
      appliedEndDate < appliedStartDate
    ) {
      setError("El rango de fechas seleccionado no es válido.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const { vaultData, movements } = await fetchVaultAndMovements(
        numericVaultId,
        appliedStartDate,
        appliedEndDate,
      );

      setVault(vaultData);
      setMoveList(movements);
    } catch (err: unknown) {
      console.error("Error loading movements:", err);

      if (err instanceof ApiError && err.status === 403) {
        setError("No tienes acceso a esta cajilla.");
      } else if (err instanceof ApiError && err.status === 404) {
        setError("La cajilla no fue encontrada.");
      } else {
        setError("No fue posible cargar la información de la cajilla.");
      }
    } finally {
      setLoading(false);
    }
  }, [
    numericVaultId,
    appliedStartDate,
    appliedEndDate,
    fetchVaultAndMovements,
  ]);

  const loadTransfers = useCallback(
    async (statusFilter: TransferStatusFilter) => {
      if (!numericVaultId) {
        setTransfersError("La cajilla seleccionada no es válida.");
        setTransfersLoading(false);
        return;
      }

      try {
        setTransfersLoading(true);
        setTransfersError(null);

        const data = await getTransfersByVaultId(
          numericVaultId,
          statusFilter === "ALL" ? undefined : statusFilter,
        );

        const list = Array.isArray(data) ? data : [];
        setTransfers(list);

        if (statusFilter === "ALL" || statusFilter === "PENDING") {
          setPendingIncomingCount(
            list.filter(
              (t) =>
                t.status === "PENDING" && t.vault_dest_id === numericVaultId,
            ).length,
          );
        }
      } catch (err: unknown) {
        console.error("Error loading transfers:", err);
        setTransfersError(getTransferErrorMessage(err, "list"));
      } finally {
        setTransfersLoading(false);
      }
    },
    [numericVaultId],
  );

  const loadMetadata = useCallback(async () => {
    try {
      setVaultsLoading(true);
      setVaultsError(null);

      if (sessionUser?.roleId === ROLES.ADMIN) {
        const [adminVaults, adminStores, users] = await Promise.all([
          fetchAdminVaults() as Promise<AdminVault[]>,
          fetchAdminStores() as Promise<Stores[]>,
          fetchUsers() as Promise<User[]>,
        ]);

        const storeNameById: Record<number, string> = {};
        for (const store of adminStores ?? []) {
          storeNameById[store.id] = store.name;
        }

        const mappedVaults: AccessibleVault[] = (adminVaults ?? []).map((v) => ({
          id: v.id,
          name: v.name,
          store_name: storeNameById[v.store_id] ?? `Local #${v.store_id}`,
        }));
        setAvailableVaults(mappedVaults);

        const mappedUsers: UserLookupMap = {};
        for (const u of users ?? []) {
          mappedUsers[u.ID] = {
            id: u.ID,
            name: u.Name,
            userName: u.UserName,
          };
        }
        setUserMap(mappedUsers);
      } else {
        const userVaults = await fetchUserVaults();
        setAvailableVaults(Array.isArray(userVaults) ? userVaults : []);
      }
    } catch (err: unknown) {
      console.error("Error loading transfer metadata:", err);
      setVaultsError(
        "No fue posible cargar las cajillas disponibles para transferir.",
      );
    } finally {
      setVaultsLoading(false);
    }
  }, [sessionUser]);

  // Initial and parameter-driven vault + movements fetch
  useEffect(() => {
    let active = true;

    Promise.resolve().then(async () => {
      if (!active) return;

      if (!numericVaultId) {
        setError("La cajilla seleccionada no es válida.");
        setLoading(false);
        return;
      }

      if (
        !appliedStartDate ||
        !appliedEndDate ||
        appliedEndDate < appliedStartDate
      ) {
        setError("El rango de fechas seleccionado no es válido.");
        setLoading(false);
        return;
      }

      try {
        const { vaultData, movements } = await fetchVaultAndMovements(
          numericVaultId,
          appliedStartDate,
          appliedEndDate,
        );
        if (!active) return;
        setVault(vaultData);
        setMoveList(movements);
        setError(null);
      } catch (err: unknown) {
        if (!active) return;
        console.error("Error loading movements:", err);
        if (err instanceof ApiError && err.status === 403) {
          setError("No tienes acceso a esta cajilla.");
        } else if (err instanceof ApiError && err.status === 404) {
          setError("La cajilla no fue encontrada.");
        } else {
          setError("No fue posible cargar la información de la cajilla.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    });

    return () => {
      active = false;
    };
  }, [
    numericVaultId,
    appliedStartDate,
    appliedEndDate,
    fetchVaultAndMovements,
  ]);

  // Initial transfers and metadata fetch when vaultId changes
  useEffect(() => {
    let active = true;

    Promise.resolve().then(async () => {
      if (!active) return;
      if (!numericVaultId) {
        setTransfersError("La cajilla seleccionada no es válida.");
        setTransfersLoading(false);
        setVaultsLoading(false);
        return;
      }

      try {
        const data = await getTransfersByVaultId(numericVaultId);
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        setTransfers(list);
        setTransfersError(null);
        setPendingIncomingCount(
          list.filter(
            (t) => t.status === "PENDING" && t.vault_dest_id === numericVaultId,
          ).length,
        );
      } catch (err: unknown) {
        if (!active) return;
        console.error("Error loading transfers:", err);
        setTransfersError(getTransferErrorMessage(err, "list"));
      } finally {
        if (active) {
          setTransfersLoading(false);
        }
      }
    });

    return () => {
      active = false;
    };
  }, [numericVaultId]);

  useEffect(() => {
    let active = true;

    Promise.resolve().then(async () => {
      if (!active) return;
      try {
        if (sessionUser?.roleId === ROLES.ADMIN) {
          const [adminVaults, adminStores, users] = await Promise.all([
            fetchAdminVaults() as Promise<AdminVault[]>,
            fetchAdminStores() as Promise<Stores[]>,
            fetchUsers() as Promise<User[]>,
          ]);
          if (!active) return;

          const storeNameById: Record<number, string> = {};
          for (const store of adminStores ?? []) {
            storeNameById[store.id] = store.name;
          }

          setAvailableVaults(
            (adminVaults ?? []).map((v) => ({
              id: v.id,
              name: v.name,
              store_name: storeNameById[v.store_id] ?? `Local #${v.store_id}`,
            })),
          );

          const mappedUsers: UserLookupMap = {};
          for (const u of users ?? []) {
            mappedUsers[u.ID] = {
              id: u.ID,
              name: u.Name,
              userName: u.UserName,
            };
          }
          setUserMap(mappedUsers);
        } else {
          const userVaults = await fetchUserVaults();
          if (!active) return;
          setAvailableVaults(Array.isArray(userVaults) ? userVaults : []);
        }
        setVaultsError(null);
      } catch (err: unknown) {
        if (!active) return;
        console.error("Error loading transfer metadata:", err);
        setVaultsError(
          "No fue posible cargar las cajillas disponibles para transferir.",
        );
      } finally {
        if (active) {
          setVaultsLoading(false);
        }
      }
    });

    return () => {
      active = false;
    };
  }, [sessionUser]);

  const filteredMovements = moveList.filter((movement) => {
    if (appliedMovementType === "income") {
      return movement.amount > 0;
    }
    if (appliedMovementType === "expense") {
      return movement.amount < 0;
    }
    return true;
  });

  const handleAddMov = () => {
    navigate(`/añadir-movimiento/${vaultId}`);
  };

  const handleFilter = () => {
    if (!startDate || !endDate || endDate < startDate) {
      return;
    }

    if (startDate !== appliedStartDate || endDate !== appliedEndDate) {
      setLoading(true);
    }
    setAppliedStartDate(startDate);
    setAppliedEndDate(endDate);
    setAppliedMovementType(movementType);
  };

  const handleVaultsBack = () => {
    navigate(-1);
  };

  const handleStatusFilterChange = (nextStatus: TransferStatusFilter) => {
    setTransferStatusFilter(nextStatus);
    void loadTransfers(nextStatus);
  };

  const handleOpenCreateTransfer = () => {
    setTransferFeedback(null);
    if (vaultsError) {
      void loadMetadata();
    }
    setShowCreateTransferModal(true);
  };

  const handleTransferCreated = (created: Transfer) => {
    setActiveTab("transfers");
    const nextFilter: TransferStatusFilter =
      transferStatusFilter === "ALL" || transferStatusFilter === "PENDING"
        ? transferStatusFilter
        : "ALL";
    setTransferStatusFilter(nextFilter);
    setTransferFeedback({
      type: "success",
      message: `Transferencia #${created.id} creada en estado Pendiente. Los saldos permanecerán sin cambios hasta que sea aprobada en destino.`,
    });
    void loadTransfers(nextFilter);
  };

  const handleTransferApproved = async (updated: Transfer) => {
    setTransferToApprove(null);
    setTransferFeedback({
      type: "success",
      message: `Transferencia #${updated.id} aprobada correctamente. Los movimientos y saldos han sido actualizados.`,
    });
    await Promise.all([
      loadVaultAndMovements(),
      loadTransfers(transferStatusFilter),
    ]);
  };

  const handleTransferConfirmCompleted = async (
    updated: Transfer,
    mode: "reject" | "cancel",
  ) => {
    setConfirmAction(null);
    setTransferFeedback({
      type: "success",
      message:
        mode === "reject"
          ? `Transferencia #${updated.id} rechazada. No se realizaron modificaciones en los saldos.`
          : `Transferencia #${updated.id} cancelada. No se realizaron modificaciones en los saldos.`,
    });
    await loadTransfers(transferStatusFilter);
  };

  return (
    <>
      {showCreateTransferModal && vault && (
        <CreateTransferModal
          originVault={vault}
          availableVaults={availableVaults}
          loadingVaults={vaultsLoading}
          vaultsError={vaultsError}
          onRetryLoadVaults={() => void loadMetadata()}
          onClose={() => setShowCreateTransferModal(false)}
          onCreated={handleTransferCreated}
        />
      )}

      {transferToApprove && (
        <ApproveTransferModal
          transfer={transferToApprove}
          originLabel={resolveVaultLabel(
            transferToApprove.vault_orig_id,
            vaultMap,
          )}
          destLabel={resolveVaultLabel(
            transferToApprove.vault_dest_id,
            vaultMap,
          )}
          senderLabel={resolveUserLabel(
            transferToApprove.sender_user_id,
            userMap,
            sessionUser,
          )}
          onClose={() => setTransferToApprove(null)}
          onApproved={(updated) => void handleTransferApproved(updated)}
        />
      )}

      {confirmAction && (
        <TransferConfirmModal
          mode={confirmAction.mode}
          transfer={confirmAction.transfer}
          originLabel={resolveVaultLabel(
            confirmAction.transfer.vault_orig_id,
            vaultMap,
          )}
          destLabel={resolveVaultLabel(
            confirmAction.transfer.vault_dest_id,
            vaultMap,
          )}
          senderLabel={resolveUserLabel(
            confirmAction.transfer.sender_user_id,
            userMap,
            sessionUser,
          )}
          onClose={() => setConfirmAction(null)}
          onCompleted={(updated, mode) =>
            void handleTransferConfirmCompleted(updated, mode)
          }
        />
      )}

      <div className="max-w-6xl mx-auto">
        {/* Botón volver */}
        <button
          onClick={handleVaultsBack}
          className="mb-6 text-sm font-medium text-blue-600 hover:text-blue-700 transition"
        >
          ← Volver a cajillas
        </button>

        {/* Loading */}
        {loading && <Loading message="Cargando información de la cajilla..." />}

        {/* Error */}
        {!loading && error && (
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-8 text-center">
            <p className="text-red-500">{error}</p>

            <button
              onClick={() => void loadVaultAndMovements()}
              className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              Intentar nuevamente
            </button>
          </div>
        )}

        {/* Contenido */}
        {!loading && !error && vault && (
          <>
            {/* Información */}
            <div className="mb-8">
              <p className="text-sm font-medium text-gray-500">
                {vault.store_name}
              </p>

              <h1 className="mt-1 text-3xl font-bold text-gray-900">
                {vault.name}
              </h1>

              <p className="mt-2 text-gray-500">
                Consulta el saldo actual, movimientos y transferencias entre
                cajillas.
              </p>
            </div>

            {/* Saldo */}
            <section className="mb-8 bg-white border border-gray-200 rounded-xl shadow-sm p-6">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
                <div>
                  <p className="text-sm font-medium text-gray-500">
                    Saldo actual
                  </p>

                  <p className="mt-2 text-4xl font-bold text-gray-900">
                    {formatCurrency(vault.balance)}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={handleOpenCreateTransfer}
                    className="border border-blue-600 text-blue-600 hover:bg-blue-50 px-5 py-3 rounded-lg font-medium transition"
                  >
                    ⇄ Nueva transferencia
                  </button>

                  <button
                    type="button"
                    onClick={handleAddMov}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-lg font-medium transition"
                  >
                    + Agregar movimiento
                  </button>
                </div>
              </div>
            </section>

            {/* Pestañas */}
            <div
              role="tablist"
              aria-label="Secciones de la cajilla"
              className="mb-6 flex flex-wrap gap-2 border-b border-gray-200 pb-3"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "movements"}
                onClick={() => setActiveTab("movements")}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  activeTab === "movements"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                Movimientos
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "transfers"}
                onClick={() => setActiveTab("transfers")}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
                  activeTab === "transfers"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                <span>Transferencias</span>
                {pendingIncomingCount > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      activeTab === "transfers"
                        ? "bg-white/20 text-white"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {pendingIncomingCount} pendiente
                    {pendingIncomingCount !== 1 ? "s" : ""}
                  </span>
                )}
              </button>
            </div>

            {/* Movimientos */}
            {activeTab === "movements" && (
              <section className="bg-white border border-gray-200 rounded-xl shadow-sm">
                <div className="p-6 border-b border-gray-200">
                  <h2 className="text-xl font-semibold text-gray-900">
                    Movimientos
                  </h2>

                  <p className="mt-1 text-sm text-gray-500">
                    Historial de movimientos registrados en esta cajilla.
                  </p>

                  {/* Filters */}
                  <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-xl">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-sm font-semibold text-gray-800">
                          Filtrar movimientos
                        </h3>
                        <p className="text-xs text-gray-500 mt-1">
                          Selecciona los criterios de búsqueda.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                      {/* Fecha inicial */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                          Fecha inicial
                        </label>

                        <input
                          type="date"
                          value={startDate}
                          max={endDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                      </div>

                      {/* Fecha final */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                          Fecha final
                        </label>

                        <input
                          type="date"
                          value={endDate}
                          min={startDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        />
                      </div>

                      {/* Tipo de movimiento */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                          Tipo de movimiento
                        </label>

                        <select
                          value={movementType}
                          onChange={(e) =>
                            setMovementType(e.target.value as MovementType)
                          }
                          className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        >
                          <option value="all">Todos</option>
                          <option value="income">Ingresos</option>
                          <option value="expense">Egresos</option>
                        </select>
                      </div>

                      {/* Botón filtrar */}
                      <button
                        onClick={handleFilter}
                        disabled={
                          loading ||
                          !startDate ||
                          !endDate ||
                          endDate < startDate ||
                          (startDate === appliedStartDate &&
                            endDate === appliedEndDate &&
                            movementType === appliedMovementType)
                        }
                        className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-5 py-2.5 rounded-lg text-sm font-medium transition"
                      >
                        Filtrar
                      </button>
                    </div>
                  </div>
                </div>

                {/* Sin movimientos */}
                {filteredMovements.length === 0 && (
                  <div className="py-16 text-center">
                    <div className="text-4xl mb-3">📋</div>

                    <h3 className="font-semibold text-gray-800">
                      No hay movimientos para este filtro
                    </h3>

                    <p className="mt-2 text-sm text-gray-500">
                      Intenta seleccionar otro tipo de movimiento.
                    </p>
                  </div>
                )}

                {/* Lista */}
                {filteredMovements.length > 0 && (
                  <div className="divide-y divide-gray-100">
                    {filteredMovements.map((movement) => (
                      <div
                        key={movement.id}
                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-5 hover:bg-gray-50 transition"
                      >
                        <div>
                          <p className="font-medium text-gray-900">
                            {movement.detail}
                          </p>

                          <div className="mt-1 flex flex-col sm:flex-row sm:gap-3 text-sm text-gray-500">
                            <span>{formatDate(movement.created_at)}</span>

                            <span>Registrado por {movement.user_name}</span>
                          </div>
                        </div>

                        <div
                          className={`text-lg font-semibold ${
                            movement.amount < 0
                              ? "text-red-600"
                              : "text-green-600"
                          }`}
                        >
                          {formatCurrency(movement.amount)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Transferencias */}
            {activeTab === "transfers" && (
              <VaultTransfersSection
                vault={vault}
                transfers={transfers}
                loading={transfersLoading}
                error={transfersError}
                statusFilter={transferStatusFilter}
                onStatusFilterChange={handleStatusFilterChange}
                onRetry={() => void loadTransfers(transferStatusFilter)}
                vaultMap={vaultMap}
                userMap={userMap}
                sessionUser={sessionUser}
                onOpenCreate={handleOpenCreateTransfer}
                onSelectApprove={(transfer) => setTransferToApprove(transfer)}
                onSelectReject={(transfer) =>
                  setConfirmAction({ mode: "reject", transfer })
                }
                onSelectCancel={(transfer) =>
                  setConfirmAction({ mode: "cancel", transfer })
                }
                feedback={transferFeedback}
                onDismissFeedback={() => setTransferFeedback(null)}
              />
            )}
          </>
        )}
      </div>
    </>
  );
}

function MovementsPage() {
  const { vaultId } = useParams();
  return <MovementsPageContent key={vaultId} vaultId={vaultId} />;
}

export default MovementsPage;

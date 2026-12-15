import { decodeToken } from "../api/auth";
import { ApiError, getToken } from "../api/cliente";
import type {
  Transfer,
  TransferDirection,
  TransferStatus,
} from "../types/transfer";

export interface SessionUser {
  userId: number;
  userName: string;
  roleId: number;
}

export interface VaultLookupItem {
  id: number;
  name: string;
  storeName?: string;
}

export type VaultLookupMap = Record<number, VaultLookupItem>;

export interface UserLookupItem {
  id: number;
  name: string;
  userName?: string;
}

export type UserLookupMap = Record<number, UserLookupItem>;

export type TransferErrorContext =
  | "create"
  | "list"
  | "approve"
  | "reject"
  | "cancel";

export const TRANSFER_STATUS_META: Record<
  TransferStatus,
  { label: string; badgeClass: string; cardClass: string }
> = {
  PENDING: {
    label: "Pendiente",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    cardClass: "bg-white hover:bg-gray-50/70",
  },
  APPROVED: {
    label: "Aprobada",
    badgeClass: "bg-green-50 text-green-700 border-green-200",
    cardClass: "bg-white hover:bg-gray-50/70",
  },
  REJECTED: {
    label: "Rechazada",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
    cardClass: "bg-red-50/50 hover:bg-red-50/80 border-l-4 border-l-red-400",
  },
  CANCELLED: {
    label: "Cancelada",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
    cardClass:
      "bg-slate-100/80 hover:bg-slate-100 border-l-4 border-l-slate-400",
  },
};

export const getTransferAmountClass = (
  status: TransferStatus,
  direction: TransferDirection,
): string => {
  if (status === "REJECTED") {
    return "text-red-500/80 line-through";
  }
  if (status === "CANCELLED") {
    return "text-slate-500 line-through";
  }
  return direction === "incoming" ? "text-green-600" : "text-red-600";
};

export const formatDate = (isoString: string): string => {
  return new Date(isoString).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const formatCurrency = (value: number): string => {
  const formatted = new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
  }).format(Math.abs(value));

  return value < 0 ? `- ${formatted}` : formatted;
};

export const formatThousands = (value: string): string =>
  value
    .replace(/\./g, "")
    .replace(/[^0-9]/g, "")
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");

export const getCurrentSessionUser = (): SessionUser | null => {
  const token = getToken();
  if (!token) return null;

  try {
    const payload = decodeToken(token);
    return {
      userId: payload.user_id,
      userName: payload.user_name,
      roleId: payload.user_rol_id,
    };
  } catch {
    return null;
  }
};

export const getTransferDirection = (
  transfer: Transfer,
  currentVaultId: number,
): TransferDirection => {
  return transfer.vault_dest_id === currentVaultId ? "incoming" : "outgoing";
};

export const resolveVaultLabel = (
  vaultId: number,
  vaultMap: VaultLookupMap,
): string => {
  const vault = vaultMap[vaultId];
  if (!vault) {
    return `Cajilla #${vaultId}`;
  }
  return vault.storeName ? `${vault.name} · ${vault.storeName}` : vault.name;
};

export const resolveUserLabel = (
  userId: number,
  userMap: UserLookupMap,
  sessionUser: SessionUser | null,
): string => {
  const isCurrentUser = sessionUser?.userId === userId;
  const user = userMap[userId];

  if (user) {
    const base = user.userName ? `${user.name} (${user.userName})` : user.name;
    return isCurrentUser ? `${base} · Tú` : base;
  }

  if (isCurrentUser && sessionUser?.userName) {
    return `${sessionUser.userName} (Tú)`;
  }

  return `Usuario #${userId}`;
};

export const getTransferErrorMessage = (
  err: unknown,
  context: TransferErrorContext = "list",
): string => {
  if (!(err instanceof ApiError)) {
    return "No fue posible conectar con el servidor. Verifica tu conexión e inténtalo nuevamente.";
  }

  const rawMessage = err.message?.trim() ?? "";
  const lower = rawMessage.toLowerCase();

  if (err.status === 401) {
    return "Tu sesión ha expirado o no es válida. Inicia sesión nuevamente.";
  }

  if (err.status === 403) {
    return "No tienes permisos para realizar esta acción sobre la cajilla.";
  }

  if (err.status === 404) {
    if (context === "cancel") {
      return "No se encontró la transferencia pendiente o solo el usuario que la creó puede cancelarla.";
    }
    return "No se encontró la transferencia o la cajilla solicitada.";
  }

  if (err.status === 400) {
    if (lower.includes("greater than zero")) {
      return "El monto de la transferencia debe ser mayor que cero.";
    }
    if (lower.includes("cannot be the same")) {
      return "La cajilla de destino debe ser diferente a la cajilla de origen.";
    }
    if (lower.includes("amount category")) {
      return "Debes seleccionar una categoría válida para aprobar la transferencia.";
    }
    if (lower.includes("invalid transfer status")) {
      return "El estado seleccionado para el filtro no es válido.";
    }
    if (lower.includes("invalid vault id")) {
      return "La cajilla seleccionada no es válida.";
    }
    if (lower.includes("invalid transfer id")) {
      return "La transferencia seleccionada no es válida.";
    }

    return rawMessage && rawMessage !== "Error en la petición"
      ? `Datos inválidos: ${rawMessage}`
      : "Los datos enviados no son válidos.";
  }

  if (err.status === 500) {
    const insufficientMatch = rawMessage.match(
      /insufficient balance:\s*requested\s+(\d+),\s*available\s+(\d+)/i,
    );
    if (insufficientMatch) {
      const requested = Number(insufficientMatch[1]);
      const available = Number(insufficientMatch[2]);
      return `Saldo insuficiente en la cajilla de origen (solicitado: ${formatCurrency(requested)}, disponible: ${formatCurrency(available)}).`;
    }
    if (lower.includes("insufficient balance")) {
      return "La cajilla de origen no cuenta con saldo suficiente para aprobar esta transferencia.";
    }
    if (lower.includes("does not have access to destination vault")) {
      return "No tienes acceso registrado a la cajilla de destino para resolver esta transferencia.";
    }
    if (lower.includes("transfer is not pending")) {
      return "La transferencia ya fue procesada y no se encuentra en estado pendiente.";
    }
    if (lower.includes("origin or destination vault not found")) {
      return "No se encontró la cajilla de origen o de destino.";
    }

    return rawMessage &&
      rawMessage !== "internal server error" &&
      rawMessage !== "Error en la petición"
      ? `Error del servidor: ${rawMessage}`
      : "Ocurrió un error interno en el servidor. Inténtalo nuevamente.";
  }

  return rawMessage && rawMessage !== "Error en la petición"
    ? rawMessage
    : "Ocurrió un error inesperado al procesar la solicitud.";
};

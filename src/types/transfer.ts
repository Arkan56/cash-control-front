export type TransferStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";

export interface Transfer {
  id: number;
  amount: number;
  description?: string;
  status: TransferStatus;
  created_at: string;
  approved_at?: string;
  rejected_at?: string;
  cancelled_at?: string;
  vault_orig_id: number;
  vault_dest_id: number;
  sender_user_id: number;
  receiver_user_id?: number;
}

export interface CreateTransferDto {
  amount: number;
  description?: string;
  vault_orig_id: number;
  vault_dest_id: number;
}

export interface ApproveTransferDto {
  amount_category_id: number;
}

export type TransferDirection = "incoming" | "outgoing";

export type TransferStatusFilter = "ALL" | TransferStatus;

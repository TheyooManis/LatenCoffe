/** An order still in "Diterima", as sent to the staff alert. */
export type PendingOrder = {
  id: string;
  queueNumber: number;
  tableId: number | null;
  /** False for orders the kasir typed in themselves; those need no bell. */
  fromCustomer: boolean;
  totalAmount: number;
  isPaid: boolean;
  summary: string;
};

export type PendingOrders = {
  /** Changes whenever any recent order is written. */
  version: string;
  orders: PendingOrder[];
};

let orders: string[] = [];
let served: string[] = [];

export const openKitchen = (ordered: string[]): void => {
  orders = ordered;
  served = [];
};

/** The kitchen serves whatever it is handed: whether a table ordered is the caller's business. */
export const serve = (table: string): void => {
  orders = orders.filter((waiting) => waiting !== table);
  served = [...served, table];
};

export const readKitchen = (): Record<string, string[]> => ({ ordered: orders, served });

export const ORDERS = { checkFile: "src/vitest/fixtures/orders.maude", module: "ORDERS-CHECK" };

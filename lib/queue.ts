export type Pending = {
  id: string;
  user: string;
  registration: string;
  amount: number;
  method: string;
  reason: string;
  attend: boolean;
  error?: string;
};
const key = (user: string) => "pista-pending-" + user;
export const loadQueue = (user: string): Pending[] =>
  JSON.parse(localStorage.getItem(key(user)) || "[]");
export const saveQueue = (user: string, items: Pending[]) =>
  localStorage.setItem(key(user), JSON.stringify(items));

export async function withQueueLock<T>(
  user: string,
  operation: () => Promise<T>,
): Promise<T> {
  if (!navigator.locks)
    throw Error(
      "Aquest navegador necessita Web Locks i una connexió HTTPS per registrar cobraments amb seguretat.",
    );
  return navigator.locks.request("pista-queue-" + user, operation);
}

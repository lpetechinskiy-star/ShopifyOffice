/**
 * useActionState rethrows a rejected action while rendering, so a refused
 * request (for example a proxy origin mismatch) would take down the form's
 * block. This wrapper turns any rejection into an ordinary error state.
 */
export const ACTION_FAILED =
  "Сервер не принял запрос. Обновите страницу и попробуйте ещё раз.";

export function guardAction<
  S extends { ok: boolean; message: string | null } | null,
  P,
>(action: (prev: S, payload: P) => Promise<S>) {
  return async (prev: S, payload: P): Promise<S> => {
    try {
      return await action(prev, payload);
    } catch (err) {
      console.error("[ui] server action failed", err);
      return { ...(prev ?? {}), ok: false, message: ACTION_FAILED } as S;
    }
  };
}

/** The same for an action called from an event handler or a transition. */
export async function callAction<T extends { ok: boolean; message: string }>(
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await run();
  } catch (err) {
    console.error("[ui] server action failed", err);
    return { ok: false, message: ACTION_FAILED } as T;
  }
}

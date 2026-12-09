/** Typed links to dynamic screens. */
export const spotHref = (id: string) => ({ pathname: '/spot/[id]' as const, params: { id } });
export const userHref = (id: string) => ({ pathname: '/user/[id]' as const, params: { id } });

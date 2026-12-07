/* Stand-in for next/cache in unit tests: caching is a no-op outside the Next.js runtime. */
/* eslint-disable @typescript-eslint/no-unused-vars */
export function cacheLife(_profile?: unknown) {}
export function cacheTag(..._tags: string[]) {}
export function updateTag(_tag: string) {}
export function revalidateTag(_tag: string, _profile?: unknown) {}
export function revalidatePath(_path: string) {}
export function refresh() {}

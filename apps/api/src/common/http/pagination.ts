import { z } from 'zod';

export const paginationSchema = {
  page: z.coerce.number().int().min(1).default(1).describe('Página, a partir de 1'),
  pageSize: z.coerce.number().int().min(1).max(100).default(20).describe('Itens por página (máx. 100)'),
};

/** Monta a coleção paginada com links de navegação. */
export function paginated<T>(
  data: T[],
  options: { page: number; pageSize: number; total: number; path: string; query: Record<string, string | number | undefined> },
) {
  const totalPages = Math.max(1, Math.ceil(options.total / options.pageSize));
  const href = (page: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...options.query, page, pageSize: options.pageSize })) {
      if (value !== undefined) params.set(key, String(value));
    }
    return `${options.path}?${params.toString()}`;
  };
  return {
    data,
    page: options.page,
    pageSize: options.pageSize,
    total: options.total,
    totalPages,
    _links: {
      self: { href: href(options.page) },
      ...(options.page > 1 ? { prev: { href: href(options.page - 1) } } : {}),
      ...(options.page < totalPages ? { next: { href: href(options.page + 1) } } : {}),
    },
  };
}

export const pageSchema = <T extends z.ZodType>(item: T) =>
  z.object({
    data: z.array(item),
    page: z.number(),
    pageSize: z.number(),
    total: z.number(),
    totalPages: z.number(),
    _links: z.record(z.string(), z.object({ href: z.string() })),
  });

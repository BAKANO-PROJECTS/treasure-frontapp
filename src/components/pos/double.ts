import type { Product } from '@/types'

/** Recargo del doble (pedido del bar, 29-nov-2026): igual que cambiar el licor. El servidor cobra. */
export const DOUBLE_SURCHARGE = 3

/**
 * Trago o cóctel doble: otra medida del licor principal (el primero de la receta, ya
 * cambiado). Devuelve ese licor, o null si la bebida no lleva licor.
 */
export function doubleLiquor(ingredientIds: string[], products: Product[]) {
  const byId = new Map(products.map((p) => [p._id, p]))
  return ingredientIds.map((id) => byId.get(id)).find((p) => p?.category === 'licor') ?? null
}

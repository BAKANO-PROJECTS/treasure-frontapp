import type { Product } from '@/types'

const idOf = (p: string | { _id: string }) => (typeof p === 'string' ? p : p._id)

/**
 * Trago o cóctel doble (pedido del bar, 29-nov-2026): otra medida del licor principal
 * (el primero de la receta, ya cambiado) y se cobra ese licor como trago. Igual que el
 * servidor, que es quien cobra. null si la bebida no lleva licor con trago en la carta.
 */
export function doubleShot(ingredientIds: string[], products: Product[]) {
  const byId = new Map(products.map((p) => [p._id, p]))
  const liquor = ingredientIds.map((id) => byId.get(id)).find((p) => p?.category === 'licor')
  if (!liquor) return null
  const shot = products.find(
    (p) => p.active && p.kind === 'receta' && p.category === 'licor' && p.recipe.length === 1 && idOf(p.recipe[0]!.product) === liquor._id,
  )
  return shot ? { liquor, price: shot.price } : null
}

<script setup lang="ts">
import { computed } from 'vue'
import CruiseTag from '@/components/cruises/CruiseTag.vue'
import type { BarSummary, SummaryPeriodKind } from '@/services/api'
import { formatMoney } from '@/utils/format'

/**
 * Pestaña Wetsuits del Resumen (pedido de Gerencia, 4-dic-2026: "el resumen
 * de wetsuits por crucero no tiene pestaña"). Sale de los mismos datos de la
 * vista Bar: totales, cada crucero y cada cabina con su factura.
 */
const props = defineProps<{ data: BarSummary }>()
const emit = defineEmits<{ period: [kind: SummaryPeriodKind, value: string] }>()

const w = computed(() => props.data.wetsuits)
const kind = computed(() => props.data.period.kind)
const money = (v: number) => formatMoney(v)
const METHOD: Record<string, string> = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', transferencia: 'Transferencia', online: 'En línea' }
const warnings = computed(() =>
  w.value.rows.flatMap((r) => [
    ...r.overCabins.map((o) => `${r.code}: ${o.rented} wetsuits para ${o.pax} pasajero${o.pax === 1 ? '' : 's'} en cabina ${o.cabin}`),
    ...(r.offRate ? [`${r.code}: precio fuera de tarifa`] : []),
  ]),
)
</script>

<template>
  <div class="ins">
    <dl class="ins-kpis">
      <div>
        <dt>Ingresos</dt>
        <dd>{{ money(w.income) }}</dd>
        <small>aparte del bar · IVA incluido</small>
      </div>
      <div>
        <dt>Alquilados</dt>
        <dd>{{ w.rented }}</dd>
        <small>de {{ w.passengers }} pasajeros</small>
      </div>
      <div>
        <dt>Pasajeros que alquilan</dt>
        <dd>{{ w.rentPct ?? 0 }} %</dd>
        <small>tarifa {{ money(w.rates.ab ?? 0) }} A/B · {{ money(w.rates.c ?? 0) }} C</small>
      </div>
      <div>
        <dt>Cobrado sin factura</dt>
        <dd :class="{ 'dd--rojo': w.noInvoice > 0 }">{{ money(w.noInvoice) }}</dd>
        <small>{{ w.noInvoice > 0 ? 'se emite sola en Cobros' : 'todo facturado' }}</small>
      </div>
    </dl>

    <p v-for="t in warnings" :key="t" class="tone tone--amarillo tone--block">{{ t }}: revisar</p>

    <section v-if="kind !== 'crucero'" class="ins-card" aria-labelledby="w-cruises">
      <h3 id="w-cruises">Por crucero</h3>
      <p class="ins-sub">Toca un crucero para ver sus cabinas.</p>
      <p v-if="!w.rows.length" class="ins-empty">Sin cruceros en este período.</p>
      <div v-else class="ins-table">
        <table>
          <thead>
            <tr>
              <th scope="col">Crucero</th>
              <th scope="col" class="num">Alquilados</th>
              <th scope="col" class="num">Pasajeros</th>
              <th scope="col" class="num">Ingreso</th>
              <th scope="col">Paga</th>
              <th scope="col">Estado</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in w.rows" :key="r.id">
              <th scope="row">
                <button type="button" class="ins-link" @click="emit('period', 'crucero', r.id)"><CruiseTag :code="r.code" /></button>
              </th>
              <td class="num">{{ r.rented }}</td>
              <td class="num">{{ r.passengers }}</td>
              <td class="num">{{ money(r.income) }}</td>
              <td>{{ r.payer }}</td>
              <td><span class="tone" :class="`tone--${r.tone}`">{{ r.state }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="ins-card" aria-labelledby="w-cabins">
      <h3 id="w-cabins">Por cabina</h3>
      <p class="ins-sub">Quién alquiló, cuánto pagó y su factura (establecimiento 002).</p>
      <p v-if="!w.cabins.length" class="ins-empty">Sin wetsuits en este período.</p>
      <div v-else class="ins-table">
        <table>
          <thead>
            <tr>
              <th v-if="kind !== 'crucero'" scope="col">Crucero</th>
              <th scope="col">Cabina</th>
              <th scope="col" class="num">Wetsuits</th>
              <th scope="col" class="num">Monto</th>
              <th scope="col">Paga</th>
              <th scope="col">Forma de pago</th>
              <th scope="col">Factura</th>
              <th scope="col">Estado</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in w.cabins" :key="`${c.cruise}-${c.cabin}-${c.payer}-${c.invoiceNumber}`">
              <td v-if="kind !== 'crucero'"><CruiseTag :code="c.code" :route="false" /></td>
              <th scope="row">{{ c.cabin }}</th>
              <td class="num">{{ c.rented }}</td>
              <td class="num">{{ c.payer === 'Cabina' ? money(c.amount) : '—' }}</td>
              <td>{{ c.payer }}</td>
              <td>{{ METHOD[c.method] ?? '—' }}</td>
              <td>
                <template v-if="c.invoiceNumber">
                  {{ c.invoiceNumber }}<small class="sub">{{ c.billedTo }}<template v-if="c.sriStatus"> · SRI {{ c.sriStatus }}</template></small>
                </template>
                <template v-else>—</template>
              </td>
              <td><span class="tone" :class="`tone--${c.tone}`">{{ c.state }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/components/owner/insights';

.ins-sub {
  margin: 0 0 0.6rem;
  color: var(--ink-600);
  font-size: 0.9rem;
}

.sub {
  display: block;
  color: var(--ink-600);
  font-size: 0.8rem;
}

.dd--rojo {
  color: var(--danger-ink) !important;
}

.tone {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.6rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
  white-space: nowrap;
  background: var(--pill-neutral-bg);
  color: var(--pill-neutral-ink);

  &--rojo {
    background: var(--pill-danger-bg);
    color: var(--pill-danger-ink);
  }

  &--amarillo {
    background: var(--pill-warn-bg);
    color: var(--pill-warn-ink);
  }

  &--verde {
    background: var(--pill-ok-bg);
    color: var(--pill-ok-ink);
  }

  &--block {
    margin: 0;
    white-space: normal;
  }
}
</style>

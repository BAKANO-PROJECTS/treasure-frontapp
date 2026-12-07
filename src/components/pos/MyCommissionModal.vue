<script setup lang="ts">
import { shallowRef } from 'vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import CruiseTag from '@/components/cruises/CruiseTag.vue'
import { apiMyCommissions, type MyCommissionCruise } from '@/services/api'
import { apiErrorMessage } from '@/services/httpBase'
import { formatMoney } from '@/utils/format'

/**
 * Venta del crucero y el 10 % del bartender (pedido de Gerencia, 4-dic-2026).
 * Solo lectura; los pagos los registra Gerencia en el Resumen.
 */
defineEmits<{ close: [] }>()

const cruises = shallowRef<MyCommissionCruise[]>([])
const error = shallowRef('')
const loading = shallowRef(false)
// Gerencia da la clave cuando quiere que lo vean (7-dic-2026); no se guarda en la tableta.
const key = shallowRef('')
const unlocked = shallowRef(false)
const money = (v: number) => formatMoney(v)
const STATE: Record<MyCommissionCruise['state'], { label: string; tone: string }> = {
  en_curso: { label: 'En curso', tone: 'gris' },
  pendiente: { label: 'Por pagar', tone: 'amarillo' },
  parcial: { label: 'Pagada en parte', tone: 'amarillo' },
  pagada: { label: 'Pagada', tone: 'verde' },
  retenida: { label: 'Retenida: falta asignar bartender', tone: 'rojo' },
}

async function open() {
  if (loading.value || !key.value.trim()) return
  loading.value = true
  error.value = ''
  try {
    cruises.value = (await apiMyCommissions(key.value.trim())).cruises
    unlocked.value = true
  } catch (err) {
    error.value = apiErrorMessage(err)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <BaseModal title="Mi venta y mi 10 %" subtitle="Comisión = 10 % de lo cobrado en bar ÷ 1,21. Sin wetsuits ni cortesías." @close="$emit('close')">
    <form v-if="!unlocked" class="unlock" @submit.prevent="open">
      <label for="commission-key">Clave que te dio Gerencia</label>
      <div class="unlock-row">
        <input id="commission-key" v-model="key" type="password" autocomplete="off" required :aria-invalid="!!error" aria-describedby="commission-key-error" />
        <button type="submit" class="btn btn-primary" :disabled="loading || !key.trim()">
          <i class="fa-solid" :class="loading ? 'fa-spinner fa-spin' : 'fa-lock-open'" aria-hidden="true" /> Ver
        </button>
      </div>
      <p id="commission-key-error" class="unlock-error" role="alert">{{ error }}</p>
    </form>
    <p v-else-if="!cruises.length" class="empty">Todavía no hay ventas de bar a tu nombre.</p>
    <ul v-else class="list">
      <li v-for="c in cruises" :key="c.id" class="item">
        <div class="item-head">
          <CruiseTag :code="c.code" :route="false" />
          <span class="tone" :class="`tone--${STATE[c.state].tone}`">{{ STATE[c.state].label }}</span>
        </div>
        <dl class="figures">
          <div>
            <dt>Vendido</dt>
            <dd>{{ money(c.salesAll) }}</dd>
          </div>
          <div>
            <dt>Cobrado</dt>
            <dd>{{ money(c.sales) }}</dd>
          </div>
          <div class="mine">
            <dt>{{ c.state === 'en_curso' ? 'Tu 10 % (estimado)' : 'Tu 10 %' }}</dt>
            <dd>{{ money(c.commission) }}</dd>
          </div>
          <div v-if="c.state !== 'en_curso'">
            <dt>{{ c.pending > 0 ? 'Por pagarte' : 'Pagado' }}</dt>
            <dd>{{ money(c.pending > 0 ? c.pending : c.paid) }}</dd>
          </div>
        </dl>
        <p v-if="c.state === 'en_curso'" class="note">Sube con cada consumo. Al cerrar el crucero se calcula sobre lo cobrado.</p>
      </li>
    </ul>
  </BaseModal>
</template>

<style scoped lang="scss">
.empty {
  margin: 0;
  color: var(--ink-600);
}

.unlock {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;

  label {
    font-weight: 600;
    color: var(--navy-900);
  }

  input {
    flex: 1;
    min-width: 0;
    font-size: 1.1rem;
  }
}

.unlock-row {
  display: flex;
  gap: 0.5rem;
}

.unlock-error {
  min-height: 1.2em;
  margin: 0;
  font-size: 0.9rem;
  color: var(--pill-danger-ink);
}

.list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.item {
  padding: 0.85rem 1rem;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
}

.item-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.6rem;
}

.figures {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.5rem;
  margin: 0;

  dt {
    font-size: 0.8rem;
    color: var(--ink-600);
  }

  dd {
    margin: 0;
    font-size: 1.1rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--navy-900);
  }

  .mine dd {
    font-size: 1.35rem;
    color: var(--success-ink);
  }
}

.note {
  margin: 0.5rem 0 0;
  font-size: 0.85rem;
  color: var(--ink-600);
}

.tone {
  padding: 0.15rem 0.6rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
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
}
</style>

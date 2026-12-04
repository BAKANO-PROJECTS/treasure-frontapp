<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef } from 'vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import SkeletonList from '@/components/ui/SkeletonList.vue'
import { apiCabinSignatures, apiSignCabin, type CabinSignatures } from '@/services/api'
import { apiErrorMessage } from '@/services/httpBase'
import { useToastStore } from '@/stores/toast'
import { formatDayHeading, formatHour, formatMoney, dayKeyOf } from '@/utils/format'

/**
 * Firma del pasajero sobre lo que consumió (pedido de Gerencia, 4-dic-2026:
 * reemplaza al cuaderno del bar). El pasajero ve lo registrado desde su última
 * firma y firma con el dedo; queda guardado con esa lista. El pasajero es
 * extranjero: lo que lee él va también en inglés.
 */
const props = defineProps<{ cruiseId: string; cabinNumber: number; passengers: string[] }>()
const emit = defineEmits<{ close: [] }>()
const toast = useToastStore()

const data = shallowRef<CabinSignatures | null>(null)
const loading = shallowRef(true)
const saving = shallowRef(false)
const name = shallowRef(props.passengers.length === 1 ? props.passengers[0]! : '')
const hasInk = shallowRef(false)
const money = (v: number) => formatMoney(v)

/** Lo por firmar agrupado por día, como lo ve el pasajero. */
const days = computed(() => {
  const map = new Map<string, CabinSignatures['pending']['items']>()
  for (const i of data.value?.pending.items ?? []) {
    const key = dayKeyOf(i.at)
    map.set(key, [...(map.get(key) ?? []), i])
  }
  return [...map.entries()]
})

async function load() {
  loading.value = true
  try {
    data.value = await apiCabinSignatures(props.cruiseId, props.cabinNumber)
  } catch (err) {
    toast.error(apiErrorMessage(err))
  } finally {
    loading.value = false
    requestAnimationFrame(setup)
  }
}

/* ── Firma con el dedo (mismo trazo que la firma de Registros ISM) ── */
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
let ctx: CanvasRenderingContext2D | null = null
let drawing = false
let last: { x: number; y: number } | null = null

function setup() {
  const el = canvas.value
  if (!el) return
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  el.width = Math.round(el.clientWidth * ratio)
  el.height = Math.round(el.clientHeight * ratio)
  ctx = el.getContext('2d')
  if (!ctx) return
  ctx.scale(ratio, ratio)
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#13233a'
  hasInk.value = false
}

function point(e: PointerEvent) {
  const rect = canvas.value!.getBoundingClientRect()
  return { x: e.clientX - rect.left, y: e.clientY - rect.top }
}

function down(e: PointerEvent) {
  e.preventDefault()
  canvas.value?.setPointerCapture(e.pointerId)
  drawing = true
  last = point(e)
}

function move(e: PointerEvent) {
  if (!drawing || !ctx || !last) return
  e.preventDefault()
  const p = point(e)
  ctx.beginPath()
  ctx.moveTo(last.x, last.y)
  ctx.lineTo(p.x, p.y)
  ctx.stroke()
  last = p
  hasInk.value = true
}

function up() {
  drawing = false
  last = null
}

function clear() {
  const el = canvas.value
  if (el && ctx) ctx.clearRect(0, 0, el.width, el.height)
  hasInk.value = false
}

async function save() {
  if (!data.value || !hasInk.value || !name.value.trim() || saving.value) return
  saving.value = true
  try {
    await apiSignCabin(props.cruiseId, props.cabinNumber, {
      signerName: name.value.trim(),
      image: canvas.value!.toDataURL('image/png'),
      orderIds: [...new Set(data.value.pending.items.map((i) => i.order))],
    })
    toast.success(`Firma guardada · Cabina ${props.cabinNumber}`)
    await load()
  } catch (err) {
    toast.error(apiErrorMessage(err))
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  void load()
  window.addEventListener('resize', setup)
})
onBeforeUnmount(() => window.removeEventListener('resize', setup))
</script>

<template>
  <BaseModal :title="`Firma del pasajero · Cabina ${cabinNumber}`" subtitle="Guest signature · charges since the last signature" size="lg" @close="emit('close')">
    <SkeletonList v-if="loading && !data" :rows="4" />
    <template v-else-if="data">
      <p v-if="!data.pending.items.length" class="empty">
        <i class="fa-solid fa-circle-check" aria-hidden="true" /> Todo firmado · Nothing new to sign.
      </p>
      <template v-else>
        <section v-for="[day, items] in days" :key="day" class="day" :aria-label="formatDayHeading(day)">
          <h3 class="day-title">{{ formatDayHeading(day) }}</h3>
          <ul class="items">
            <li v-for="(i, n) in items" :key="`${i.order}-${n}`">
              <span class="time">{{ formatHour(i.at) }}</span>
              <span class="what">{{ i.qty }} × {{ i.name }}</span>
              <strong class="amount">{{ i.courtesy ? 'Cortesía · Free' : money(i.total) }}</strong>
            </li>
          </ul>
        </section>
        <p class="total">Total <strong>{{ money(data.pending.total) }}</strong></p>

        <div class="names" role="group" aria-label="Quién firma">
          <button
            v-for="p in passengers"
            :key="p"
            type="button"
            class="name-chip"
            :class="{ 'name-chip--on': name === p }"
            :aria-pressed="name === p"
            @click="name = p"
          >
            {{ p }}
          </button>
        </div>
        <label class="field">
          <span>Nombre · Name</span>
          <input v-model="name" type="text" autocomplete="off" placeholder="Name and surname" />
        </label>

        <div class="canvas-wrap">
          <canvas
            ref="canvas"
            class="canvas"
            aria-label="Signature pad"
            @pointerdown="down"
            @pointermove="move"
            @pointerup="up"
            @pointercancel="up"
            @pointerleave="up"
          />
          <span v-if="!hasInk" class="hint"><i class="fa-solid fa-signature" aria-hidden="true" /> Sign here · Firme aquí</span>
        </div>
        <p class="legal">I confirm these charges to my cabin. · Confirmo estos consumos en mi cabina.</p>

        <div class="actions">
          <button type="button" class="btn btn-ghost" @click="clear"><i class="fa-solid fa-eraser" aria-hidden="true" /> Borrar</button>
          <button type="button" class="btn btn-primary" :disabled="!hasInk || !name.trim() || saving" @click="save">
            <i class="fa-solid fa-check" aria-hidden="true" /> {{ saving ? 'Guardando…' : 'Guardar firma' }}
          </button>
        </div>
      </template>

      <details v-if="data.signatures.length" class="history">
        <summary>Firmas anteriores ({{ data.signatures.length }})</summary>
        <ul>
          <li v-for="s in data.signatures" :key="s.id">
            <img :src="s.image" :alt="`Firma de ${s.signerName}`" />
            <span>
              <strong>{{ s.signerName }}</strong> · {{ formatDayHeading(dayKeyOf(s.signedAt)) }} {{ formatHour(s.signedAt) }}
              <small>{{ s.items.length }} consumos · {{ money(s.total) }} · ante {{ s.byName }}</small>
            </span>
          </li>
        </ul>
      </details>
    </template>
  </BaseModal>
</template>

<style scoped lang="scss">
.empty {
  margin: 0 0 0.75rem;
  color: var(--success-ink);
  font-weight: 600;
}

.day + .day {
  margin-top: 0.6rem;
}

.day-title {
  margin: 0 0 0.3rem;
  font-size: 0.9rem;
  color: var(--ink-600);
}

.items {
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    align-items: baseline;
    gap: 0.75rem;
    padding: 0.35rem 0;
    border-top: 1px solid var(--line);
  }
}

.time {
  flex-shrink: 0;
  width: 3.2rem;
  font-variant-numeric: tabular-nums;
  color: var(--ink-600);
  font-size: 0.85rem;
}

.what {
  flex: 1;
  min-width: 0;
}

.amount {
  font-variant-numeric: tabular-nums;
}

.total {
  display: flex;
  justify-content: space-between;
  margin: 0.4rem 0 1rem;
  padding-top: 0.5rem;
  border-top: 2px solid var(--navy-800);
  font-size: 1.1rem;
}

.names {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-bottom: 0.5rem;
}

.name-chip {
  min-height: 44px;
  padding: 0 0.9rem;
  border: 1.5px solid var(--line-strong);
  border-radius: 999px;
  background: var(--surface);
  font-weight: 600;

  &--on {
    border-color: var(--navy-800);
    background: var(--navy-800);
    color: #fff;
  }
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin-bottom: 0.75rem;

  span {
    font-size: 0.85rem;
    color: var(--ink-600);
  }
}

.canvas-wrap {
  position: relative;
  height: 200px;
  border: 1.5px dashed var(--powder-300);
  border-radius: var(--radius-sm);
  background: var(--powder-100);
  overflow: hidden;
}

.canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: crosshair;
}

.hint {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  color: var(--ink-400);
  pointer-events: none;
}

.legal {
  margin: 0.5rem 0 0.75rem;
  font-size: 0.85rem;
  color: var(--ink-600);
}

.actions {
  display: flex;
  gap: 0.5rem;

  .btn-primary {
    flex: 1;
  }
}

.history {
  margin-top: 1rem;

  summary {
    min-height: 44px;
    display: flex;
    align-items: center;
    cursor: pointer;
    font-weight: 600;
    color: var(--navy-800);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.5rem 0;
    border-top: 1px solid var(--line);
  }

  img {
    width: 120px;
    height: 48px;
    object-fit: contain;
    background: var(--powder-100);
    border-radius: 6px;
  }

  small {
    display: block;
    color: var(--ink-600);
  }
}
</style>

/* ==========================================================================
   CART — владеет подборкой, выдвижной панелью, количеством и удалением.
   Реагирует только на [data-cart], [data-cart-qty], [data-cart-remove].
   ========================================================================== */
;(function () {
	'use strict'
	if (!window.WM) return
	window.WM.register('cart', 40, function (WM) {
		const {
			$,
			on,
			setText,
			esc,
			nf,
			money,
			plural,
			byId,
			hue,
			art,
			bus,
			store,
			layers,
			grid,
			keySpecs,
			GROUP,
			toast,
		} = WM
		const KEY = 'wm-cart'
		let lines = store
			.get(KEY, [])
			.filter(l => byId(l.id))
			.map(l => ({ id: l.id, qty: Math.max(1, Math.min(99, Number(l.qty) || 1)) }))
		let snapshot = null
		const save = () => store.set(KEY, lines)
		const has = id => lines.some(l => l.id === id)

		function totals() {
			let sum = 0,
				unknown = 0,
				units = 0
			lines.forEach(l => {
				const p = byId(l.id)
				if (!p) return
				units += l.qty
				if (p.price == null) unknown += l.qty
				else sum += p.price * l.qty
			})
			return { positions: lines.length, units, sum, unknown }
		}
		/* мост к заявке — только чтение, без вмешательства в чужой DOM */
		WM.cartSnapshot = function () {
			const t = totals()
			return {
				positions: t.positions,
				units: t.units,
				sum: t.sum,
				lines: lines.map(l => {
					const p = byId(l.id)
					return { name: p ? p.brand + ' ' + p.model : l.id, qty: l.qty }
				}),
			}
		}

		function syncButtons() {
			document.querySelectorAll('[data-cart]').forEach(b => {
				const id = b.dataset.cart,
					p = byId(id),
					on = has(id)
				b.classList.toggle('is-in', on)
				const lbl = b.querySelector('[data-cart-label]')
				const text = on
					? 'В подборке ✓'
					: p && (p.price == null || p.stock === 'order')
						? 'Запросить'
						: 'Заказать'
				if (lbl) lbl.textContent = text
				else b.textContent = text
			})
			const t = totals()
			;[
				['headerCartCount', t.positions],
				['barCartCount', t.positions],
				['mobileCartCount', t.positions],
			].forEach(([id, n]) => {
				const e = $(id)
				if (e) {
					e.textContent = n
					e.hidden = n === 0
				}
			})
			const hb = $('headerCartBtn')
			if (hb) hb.classList.toggle('has-items', t.positions > 0)
		}

		function restoreBar() {
			const bar = $('cartUndoBar'),
				txt = $('cartUndoText')
			if (!bar) return
			bar.hidden = !snapshot
			if (snapshot && txt)
				txt.textContent =
					snapshot.lines.length > 1
						? 'Подборка очищена — ' +
							snapshot.lines.length +
							' ' +
							plural(snapshot.lines.length, ['позиция', 'позиции', 'позиций'])
						: 'Убрано: ' + snapshot.label
		}

		function render() {
			const t = totals()
			const em = $('cartEmpty'),
				ls = $('cartList'),
				ft = $('cartFoot')
			if (em) em.hidden = t.positions > 0
			if (ls) ls.hidden = t.positions === 0
			if (ft) ft.hidden = t.positions === 0
			setText(
				'cartCountLabel',
				t.positions + ' ' + plural(t.positions, ['позиция', 'позиции', 'позиций']),
			)
			if (ls)
				ls.innerHTML = lines
					.map(l => {
						const p = byId(l.id)
						if (!p) return ''
						const specs = keySpecs(p)
							.slice(0, 3)
							.map(([a, b]) => `<span>${esc(a)} <b>${esc(b)}</b></span>`)
							.join('')
						return `<li class="cline ${hue(p)}" data-line="${esc(p.id)}">
					<span class="cline__art">${art(p, 'front')}</span>
					<div class="cline__b">
						<p class="cline__brand">${esc(p.brand)} · ${GROUP[p.group] || ''}</p>
						<h4 class="cline__name">${esc(p.model)}</h4>
						<div class="cline__specs">${specs}</div>
						<div class="cline__row">
							<span class="stepper">
								<button type="button" class="stepper__btn" data-cart-qty="-1" data-cart-id="${esc(p.id)}" aria-label="${l.qty === 1 ? 'Убрать ' + esc(p.model) + ' из подборки' : 'Уменьшить количество: ' + esc(p.model)}" title="${l.qty === 1 ? 'Убрать из подборки' : 'Меньше'}">−</button>
								<b class="stepper__val">${l.qty}</b>
								<button type="button" class="stepper__btn" data-cart-qty="1" data-cart-id="${esc(p.id)}" aria-label="Увеличить количество: ${esc(p.model)}" title="Больше"${l.qty >= 99 ? ' disabled' : ''}>+</button>
							</span>
							<span class="cline__price">${p.price == null ? 'по запросу' : money(p.price * l.qty)}</span>
							<button type="button" class="cline__rm" data-cart-remove="${esc(p.id)}" aria-label="Убрать ${esc(p.model)} из подборки" title="Убрать из подборки"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/><path d="M10 11v6M14 11v6"/></svg></button>
						</div>
					</div>
				</li>`
					})
					.join('')
			setText('cartPos', t.positions)
			setText('cartUnits', t.units)
			setText('cartSum', t.sum > 0 ? money(t.sum) : '—')
			setText(
				'cartNote',
				t.unknown > 0
					? t.unknown +
							' ' +
							plural(t.unknown, ['позиция', 'позиции', 'позиций']) +
							' — цена по запросу, инженер подтвердит в заявке.'
					: 'Все позиции с ценой. Сумма ориентировочная, работы считаются отдельно.',
			)
			restoreBar()
			syncButtons()
		}
		function commit() {
			save()
			render()
			bus.emit('cart:changed', WM.cartSnapshot())
		}

		/* ---------- действия ---------- */
		function add(id, qty) {
			const p = byId(id)
			if (!p) return
			const l = lines.find(x => x.id === id)
			if (l) l.qty = Math.min(99, l.qty + (qty || 1))
			else lines.push({ id, qty: qty || 1 })
			commit()
			toast('Добавлено: ' + p.model)
		}
		function setQty(id, qty) {
			const i = lines.findIndex(x => x.id === id)
			if (i < 0) return
			if (qty <= 0) return remove(id)
			lines[i].qty = Math.min(99, qty)
			commit()
		}
		function remove(id) {
			const i = lines.findIndex(x => x.id === id)
			if (i < 0) return
			const p = byId(id)
			snapshot = { lines: [{ id, qty: lines[i].qty }], index: i, label: p ? p.model : '' }
			lines.splice(i, 1)
			commit()
			toast('Убрано: ' + (p ? p.model : 'позиция'))
		}
		function clear() {
			if (!lines.length) return
			snapshot = { lines: lines.map(l => ({ id: l.id, qty: l.qty })), index: 0, label: 'подборка' }
			lines = []
			commit()
			toast('Подборка очищена')
		}
		function undo() {
			if (!snapshot) return
			const at = Math.min(snapshot.index, lines.length)
			snapshot.lines.forEach((l, k) => {
				if (!byId(l.id)) return
				const ex = lines.find(x => x.id === l.id)
				if (ex) ex.qty = l.qty
				else lines.splice(Math.min(at + k, lines.length), 0, { id: l.id, qty: l.qty })
			})
			const label = snapshot.label
			snapshot = null
			commit()
			toast(label === 'подборка' ? 'Подборка возвращена' : 'Возвращено: ' + label)
		}

		layers.register('cart', { el: $('cartDrawer'), scrim: $('cartScrim'), onOpen: render })

		/* делегат №1 — добавление из любого места страницы */
		document.addEventListener('click', e => {
			const b = e.target.closest('[data-cart]')
			if (!b) return
			e.preventDefault()
			const id = b.dataset.cart
			if (!has(id)) add(id, 1)
			if (layers.current() && layers.current() !== 'cart') layers.close()
			layers.open('cart', b)
		})
		/* делегат №2 — количество и удаление внутри постоянного списка */
		const list = $('cartList')
		if (list)
			list.addEventListener('click', e => {
				const q = e.target.closest('[data-cart-qty]')
				if (q) {
					e.preventDefault()
					const l = lines.find(x => x.id === q.dataset.cartId)
					if (l) setQty(q.dataset.cartId, l.qty + Number(q.dataset.cartQty))
					return
				}
				const r = e.target.closest('[data-cart-remove]')
				if (r) {
					e.preventDefault()
					remove(r.dataset.cartRemove)
				}
			})
		;['headerCartBtn', 'barCartBtn', 'mobileCartBtn'].forEach(id =>
			on(id, 'click', e => {
				if (layers.isOpen('menu')) layers.close('menu')
				layers.open('cart', e.currentTarget)
			}),
		)
		on('cartClose', 'click', () => layers.close('cart'))
		on('cartScrim', 'click', () => layers.close('cart'))
		on('cartContinue', 'click', () => {
			layers.close('cart')
			const g = grid.node()
			if (g) {
				const t = g.getBoundingClientRect().top
				if (t < 120)
					scrollTo({
						top: Math.max(0, scrollY + t - 140),
						behavior: WM.reduced ? 'auto' : 'smooth',
					})
			}
		})
		on('cartEmptyGo', 'click', () => layers.close('cart'))
		on('cartClear', 'click', clear)
		on('cartUndoBtn', 'click', undo)
		on('cartCheckout', 'click', e => {
			layers.close('cart')
			layers.open('lead', e.currentTarget)
		})

		bus.on('grid:rendered', syncButtons)
		bus.on('details:opened', syncButtons)
		bus.on('compare:table-rendered', syncButtons)
		render()
	})
})()

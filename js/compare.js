/* ==========================================================================
   COMPARE — владеет состоянием сравнения, нижней панелью и таблицей.
   Реагирует только на [data-compare]. Не перерисовывает сетку.
   ========================================================================== */
;(function () {
	'use strict'
	if (!window.WM) return
	window.WM.register('compare', 30, function (WM) {
		const {
			$,
			on,
			setText,
			esc,
			nf,
			byId,
			hue,
			art,
			bus,
			store,
			layers,
			GROUP,
			STOCK,
			warranty,
			unitPower,
			priceText,
			toast,
		} = WM
		const KEY = 'wm-compare',
			MAX = 4
		let items = store
			.get(KEY, [])
			.filter(id => byId(id))
			.slice(0, MAX)
		let diffOnly = false
		const save = () => store.set(KEY, items)
		const has = id => items.indexOf(id) >= 0

		/* ---------- синхронизация своих кнопок (сетку не трогаем) ---------- */
		function syncButtons() {
			document.querySelectorAll('[data-compare]').forEach(b => {
				const on = has(b.dataset.compare)
				b.setAttribute('aria-pressed', String(on))
				const s = b.querySelector('[data-compare-label]')
				if (s) s.textContent = on ? 'в сравнении' : 'сравнить'
				const f = b.querySelector('[data-compare-full]')
				if (f) f.textContent = on ? 'В сравнении ✓' : 'Добавить к сравнению'
			})
		}

		/* ---------- нижняя панель ---------- */
		function tray() {
			const box = $('catTray')
			if (!box) return
			const show = items.length > 0
			box.hidden = !show
			document.body.classList.toggle('has-tray', show)
			setText('catTrayCount', items.length)
			const list = $('catTrayList')
			if (!list) return
			list.innerHTML = items
				.map(id => {
					const p = byId(id)
					if (!p) return ''
					return `<li class="tray__item ${hue(p)}"><i></i><span>${esc(p.brand)} ${esc(p.model)}</span><button type="button" data-compare="${esc(id)}" aria-label="Убрать ${esc(p.model)} из сравнения"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></li>`
				})
				.join('')
		}

		/* ---------- таблица сравнения ---------- */
		function table() {
			const panel = $('comparePanel')
			if (!panel) return
			const rows = items.map(byId).filter(Boolean)
			panel.className = 'modal__panel modal__panel--wide compare'
			const head = `<div class="mhead"><div><p class="mhead__eyebrow">Сравнение · ${rows.length} ${WM.plural(rows.length, ['модель', 'модели', 'моделей'])}</p><h2 class="mhead__title" id="compareTitle">Чем отличаются модели</h2></div><button class="mhead__close" type="button" data-compare-close aria-label="Закрыть сравнение"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></div>`
			if (!rows.length) {
				panel.innerHTML =
					head +
					'<p class="compare__empty">Отметьте «Сравнить» на карточках — до четырёх моделей одновременно.</p>'
				return
			}
			const keys = []
			rows.forEach(p =>
				p.specRows.forEach(r => {
					if (!keys.some(k => k.key === r.key)) keys.push({ key: r.key, label: r.label })
				}),
			)
			const base = [
				{ key: 'brand', label: 'Производитель', get: p => p.brand },
				{ key: 'price', label: 'Цена', get: p => priceText(p) },
				{ key: 'stock', label: 'Наличие', get: p => STOCK[p.stock] },
				{
					key: 'power',
					label: 'Номинал',
					get: p => (p.power != null ? nf(p.power) + ' ' + unitPower(p) : '—'),
				},
				{
					key: 'capacity',
					label: 'Запас энергии',
					get: p => (p.capacity != null ? nf(p.capacity, 2) + ' кВт·ч' : '—'),
				},
				{
					key: 'phases',
					label: 'Фазность',
					get: p => (p.phases ? (p.phases === 3 ? '3 фазы' : '1 фаза') : '—'),
				},
				{
					key: 'tech',
					label: 'Технология',
					get: p => (p.tech ? WM.data.tech[p.tech] || p.tech : '—'),
				},
				{ key: 'mount', label: 'Исполнение', get: p => (p._mount ? WM.MOUNT[p._mount] : '—') },
				{ key: 'warranty', label: 'Гарантия', get: p => warranty(p.warranty) },
				{ key: 'purpose', label: 'Назначение', get: p => p.purpose.join(', ') || '—' },
			]
			const all = base.concat(
				keys.map(k => ({
					key: k.key,
					label: k.label,
					get: p => {
						const r = p.specRows.find(x => x.key === k.key)
						return r ? r.value : '—'
					},
				})),
			)
			const isDiff = r => new Set(rows.map(p => String(r.get(p)))).size > 1
			const shown = diffOnly ? all.filter(isDiff) : all
			const mixed = new Set(rows.map(p => p.group)).size > 1
			panel.innerHTML =
				head +
				`<div class="compare__bar"><label class="toggle" style="margin:0"><input type="checkbox" id="compareDiff" ${diffOnly ? 'checked' : ''}><span class="toggle__sw"></span><span>Только отличия</span></label>${mixed ? '<span class="compare__note">Разные типы оборудования — неприменимые строки отмечены прочерком.</span>' : ''}<button type="button" class="tray__clear" data-compare-clear style="margin-left:auto">Очистить список</button></div>
			<div class="compare__scroll"><table class="compare__table"><thead><tr><th scope="col" class="compare__rowlabel">Параметр</th>${rows.map(p => `<th scope="col" class="compare__col ${hue(p)}"><div class="compare__prod"><span class="compare__art">${art(p, 'front')}</span><span class="compare__nm">${esc(p.brand)} ${esc(p.model)}</span><span class="compare__pr">${priceText(p)}</span><button type="button" class="compare__rm" data-compare="${esc(p.id)}">убрать</button></div></th>`).join('')}</tr></thead><tbody>${
				shown.length
					? shown
							.map(r => {
								const d = isDiff(r)
								return `<tr><th scope="row" class="compare__rowlabel">${esc(r.label)}</th>${rows.map(p => `<td class="${d ? 'compare__diff' : 'compare__same'}">${esc(r.get(p))}</td>`).join('')}</tr>`
							})
							.join('')
					: '<tr><td colspan="' +
						(rows.length + 1) +
						'" class="compare__same" style="padding:1.2rem">Показанные параметры совпадают.</td></tr>'
			}<tr><th scope="row" class="compare__rowlabel">В подборку</th>${rows.map(p => `<td><button type="button" class="compare__order" data-cart="${esc(p.id)}"><span data-cart-label>Заказать</span></button></td>`).join('')}</tr></tbody></table></div>`
			syncButtons()
			bus.emit('compare:table-rendered', { ids: rows.map(p => p.id) })
		}

		/* ---------- публичное действие ---------- */
		function toggle(id) {
			if (!byId(id)) return
			const i = items.indexOf(id)
			if (i >= 0) items.splice(i, 1)
			else {
				if (items.length >= MAX) {
					toast('В сравнении максимум 4 модели')
					return
				}
				items.push(id)
				toast('К сравнению: ' + byId(id).model)
			}
			save()
			syncButtons()
			tray()
			if (layers.isOpen('compare')) table()
			bus.emit('compare:changed', { ids: items.slice() })
		}

		layers.register('compare', { el: $('compareModal'), onOpen: table })

		/* единственный делегат — только [data-compare] */
		document.addEventListener('click', e => {
			const b = e.target.closest('[data-compare]')
			if (b) {
				e.preventDefault()
				toggle(b.dataset.compare)
			}
		})
		const panel = $('comparePanel')
		if (panel) {
			panel.addEventListener('click', e => {
				if (e.target.closest('[data-compare-close]')) {
					e.preventDefault()
					layers.close('compare')
					return
				}
				if (e.target.closest('[data-compare-clear]')) {
					e.preventDefault()
					items = []
					save()
					syncButtons()
					tray()
					table()
					bus.emit('compare:changed', { ids: [] })
				}
			})
			panel.addEventListener('change', e => {
				if (e.target.id === 'compareDiff') {
					diffOnly = e.target.checked
					table()
				}
			})
		}
		on('catTrayGo', 'click', e => {
			table()
			layers.open('compare', e.currentTarget)
		})
		on('catTrayClear', 'click', () => {
			items = []
			save()
			syncButtons()
			tray()
			bus.emit('compare:changed', { ids: [] })
		})

		bus.on('grid:rendered', syncButtons)
		bus.on('details:opened', syncButtons)
		tray()
		syncButtons()
	})
})()

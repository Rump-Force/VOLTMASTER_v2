/* ==========================================================================
   FILTERS — владеет состоянием подбора, сайдбаром, лентой, поиском, сортировкой.
   Не трогает корзину, сравнение и подробности. Сетку рисует через WM.grid.
   ========================================================================== */
;(function () {
	'use strict'
	if (!window.WM) return
	window.WM.register('filters', 10, function (WM) {
		const { $, on, setText, esc, nf, money, plural, data, bus, store, layers, grid } = WM
		const L = data.limits
		const PAGE = 12
		const host = $('catFilters')
		if (!host) return

		const S = {
			q: '',
			cat: 'all',
			brands: [],
			phases: 'any',
			tech: [],
			batt: [],
			purpose: [],
			mount: [],
			power: L.power.slice(),
			cap: L.cap.slice(),
			price: L.price.slice(),
			vin: L.vin.slice(),
			priced: false,
			stock: 'any',
			warranty: 0,
			sort: 'pop',
			view: store.get('wm-cat-view', 'grid'),
			shown: PAGE,
		}
		const ranges = {}
		const mobile = () => matchMedia('(max-width: 1024px)').matches

		/* ---------- отбор ---------- */
		const catMatch = (p, id) => {
			if (id === 'all') return true
			const c = data.cats.find(x => x.id === id)
			if (!c) return true
			return c.leaf ? p.cat === c.leaf : p.group === c.group
		}
		const narrow = k => S[k][0] > L[k][0] || S[k][1] < L[k][1]
		function passes(p, skip) {
			if (skip !== 'cat' && !catMatch(p, S.cat)) return false
			if (skip !== 'q' && S.q) {
				const hay = (
					p.brand +
					' ' +
					p.model +
					' ' +
					p.sku +
					' ' +
					(p.desc || '') +
					' ' +
					(WM.GROUP[p.group] || '') +
					' ' +
					p.purpose.join(' ')
				).toLowerCase()
				if (
					!S.q
						.toLowerCase()
						.split(/\s+/)
						.every(w => hay.includes(w))
				)
					return false
			}
			if (skip !== 'brands' && S.brands.length && !S.brands.includes(p.brand)) return false
			if (skip !== 'phases' && S.phases !== 'any' && (!p.phases || String(p.phases) !== S.phases))
				return false
			if (skip !== 'tech' && S.tech.length && (!p.tech || !S.tech.includes(p.tech))) return false
			if (skip !== 'batt' && S.batt.length && (!p.battType || !S.batt.includes(p.battType)))
				return false
			if (skip !== 'purpose' && S.purpose.length && !S.purpose.some(x => p.purpose.includes(x)))
				return false
			if (skip !== 'mount' && S.mount.length && (!p._mount || !S.mount.includes(p._mount)))
				return false
			if (
				skip !== 'power' &&
				narrow('power') &&
				(p.power == null || p.power < S.power[0] || p.power > S.power[1])
			)
				return false
			if (
				skip !== 'cap' &&
				narrow('cap') &&
				(p.capacity == null || p.capacity < S.cap[0] || p.capacity > S.cap[1])
			)
				return false
			if (
				skip !== 'vin' &&
				narrow('vin') &&
				(!p._vin || p._vin[0] < S.vin[0] || p._vin[0] > S.vin[1])
			)
				return false
			if (skip !== 'price' && (narrow('price') || S.priced)) {
				if (p.price == null) {
					if (S.priced) return false
				} else if (p.price < S.price[0] || p.price > S.price[1]) return false
			}
			if (skip !== 'stock' && S.stock !== 'any') {
				if (S.stock === 'in' && p.stock === 'order') return false
				if (S.stock === 'order' && p.stock !== 'order') return false
			}
			if (skip !== 'warranty' && S.warranty && p.warranty < S.warranty) return false
			return true
		}
		function sorted(list) {
			const s = S.sort,
				bp = (a, b, d) =>
					((a.price == null ? Infinity : a.price) - (b.price == null ? Infinity : b.price)) * d
			return list.sort((a, b) => {
				if (s === 'price-asc') return bp(a, b, 1) || b.pop - a.pop
				if (s === 'price-desc') return bp(b, a, 1) || b.pop - a.pop
				if (s === 'power-desc') return (b.power || 0) - (a.power || 0) || b.pop - a.pop
				if (s === 'cap-desc') return (b.capacity || 0) - (a.capacity || 0) || b.pop - a.pop
				if (s === 'warranty-desc') return b.warranty - a.warranty || b.pop - a.pop
				if (s === 'new') return (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || b.pop - a.pop
				return b.pop - a.pop
			})
		}
		const results = () => sorted(data.products.filter(p => passes(p)))
		function activeCount() {
			let n = 0
			if (S.cat !== 'all') n++
			if (S.q) n++
			n += S.brands.length + S.tech.length + S.batt.length + S.purpose.length + S.mount.length
			if (S.phases !== 'any') n++
			;['power', 'cap', 'price', 'vin'].forEach(k => {
				if (narrow(k)) n++
			})
			if (S.priced) n++
			if (S.stock !== 'any') n++
			if (S.warranty) n++
			return n
		}

		/* ---------- двойной ползунок ---------- */
		function DualRange(box, key, o) {
			if (!box) return { paint() {} }
			const min = L[key][0],
				max = L[key][1],
				step = o.step,
				dec = o.dec || 0
			box.innerHTML = `<div class="dual"><div class="dual__vals"><label class="dual__field"><span>от</span><input type="text" inputmode="decimal" data-r="min" aria-label="${o.label} от"></label><span class="dual__sep">—</span><label class="dual__field"><span>до</span><input type="text" inputmode="decimal" data-r="max" aria-label="${o.label} до"></label></div><div class="dual__track" data-r="track"><div class="dual__inner" data-r="inner"><span class="dual__rail"></span><span class="dual__fill" data-r="fill"></span><span class="dual__thumb" data-r="tmin" role="slider" tabindex="0" aria-label="${o.label} минимум" aria-valuemin="${min}" aria-valuemax="${max}"></span><span class="dual__thumb dual__thumb--max" data-r="tmax" role="slider" tabindex="0" aria-label="${o.label} максимум" aria-valuemin="${min}" aria-valuemax="${max}"></span></div></div><div class="dual__scale"><span>${o.fmt(min)}</span><span>${o.fmt(max)}</span></div></div>`
			const q = s => box.querySelector('[data-r="' + s + '"]')
			const track = q('track'),
				inner = q('inner'),
				fill = q('fill'),
				tmin = q('tmin'),
				tmax = q('tmax'),
				imin = q('min'),
				imax = q('max')
			const snap = v => Math.round(v / step) * step
			const pct = v => ((v - min) / Math.max(1, max - min)) * 100
			function paint() {
				const a = S[key][0],
					b = S[key][1]
				tmin.style.left = pct(a) + '%'
				tmax.style.left = pct(b) + '%'
				fill.style.left = pct(a) + '%'
				fill.style.width = Math.max(0, pct(b) - pct(a)) + '%'
				tmin.setAttribute('aria-valuenow', nf(a, dec))
				tmax.setAttribute('aria-valuenow', nf(b, dec))
				tmin.setAttribute('aria-valuetext', o.fmt(a))
				tmax.setAttribute('aria-valuetext', o.fmt(b))
				if (document.activeElement !== imin) imin.value = nf(a, dec)
				if (document.activeElement !== imax) imax.value = nf(b, dec)
			}
			function set(w, v, commit) {
				v = Math.min(max, Math.max(min, snap(v)))
				if (w === 0) S[key][0] = Math.min(v, S[key][1])
				else S[key][1] = Math.max(v, S[key][0])
				paint()
				if (commit) apply()
			}
			const fromX = x => {
				const r = inner.getBoundingClientRect()
				return min + ((x - r.left) / Math.max(1, r.width)) * (max - min)
			}
			let drag = null
			;[
				[tmin, 0],
				[tmax, 1],
			].forEach(([t, w]) => {
				t.addEventListener('pointerdown', e => {
					drag = w
					try {
						t.setPointerCapture(e.pointerId)
					} catch (x) {}
					e.preventDefault()
					e.stopPropagation()
				})
				t.addEventListener('pointermove', e => {
					if (drag === w) set(w, fromX(e.clientX), false)
				})
				t.addEventListener('pointerup', e => {
					if (drag !== w) return
					drag = null
					try {
						t.releasePointerCapture(e.pointerId)
					} catch (x) {}
					apply()
				})
				t.addEventListener('pointercancel', () => {
					if (drag === w) {
						drag = null
						apply()
					}
				})
				t.addEventListener('keydown', e => {
					let v = S[key][w],
						used = true
					switch (e.key) {
						case 'ArrowLeft':
						case 'ArrowDown':
							v -= step
							break
						case 'ArrowRight':
						case 'ArrowUp':
							v += step
							break
						case 'PageDown':
							v -= step * 10
							break
						case 'PageUp':
							v += step * 10
							break
						case 'Home':
							v = min
							break
						case 'End':
							v = max
							break
						default:
							used = false
					}
					if (used) {
						e.preventDefault()
						e.stopPropagation()
						set(w, v, true)
					}
				})
			})
			track.addEventListener('pointerdown', e => {
				if (e.target.closest('.dual__thumb')) return
				const v = fromX(e.clientX)
				set(Math.abs(v - S[key][0]) <= Math.abs(v - S[key][1]) ? 0 : 1, v, true)
			})
			;[
				[imin, 0],
				[imax, 1],
			].forEach(([inp, w]) => {
				const commit = () => {
					const v = parseFloat(String(inp.value).replace(/\s/g, '').replace(',', '.'))
					set(w, isNaN(v) ? S[key][w] : v, true)
				}
				inp.addEventListener('change', commit)
				inp.addEventListener('keydown', e => {
					if (e.key === 'Enter') {
						e.preventDefault()
						commit()
						inp.blur()
					}
				})
			})
			paint()
			return { paint }
		}

		/* ---------- построение сайдбара ---------- */
		function group(name, count, body, hint, off) {
			return `<div class="fgroup${off ? ' fgroup--off' : ''}" data-g="${esc(name)}"><button type="button" class="fgroup__head" data-toggle="1" aria-expanded="true"><span class="fgroup__name">${esc(name)}</span>${count ? `<span class="fgroup__n">${count}</span>` : ''}<svg class="fgroup__chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg></button><div class="fgroup__wrap"><div class="fgroup__body">${body}${hint ? `<p class="fgroup__hint">${hint}</p>` : ''}</div></div></div>`
		}
		const scopeHas = f =>
			data.products.some(
				p =>
					catMatch(p, S.cat) && (f === '_vin' ? p._vin : f === '_mount' ? p._mount : p[f]) != null,
			)
		function build() {
			const tree = `<ul class="tree">${data.cats
				.map(c => {
					const n = data.products.filter(p => passes(p, 'cat') && catMatch(p, c.id)).length
					return `<li><button type="button" class="tree__btn${c.depth ? ' tree__btn--sub' : ''} hue--${WM.CAT_HUE[c.id] || 'cu'}" data-cat="${c.id}" aria-current="${S.cat === c.id}"><span>${esc(c.label)}</span><span class="tree__n">${n}</span></button></li>`
				})
				.join('')}</ul>`
			const brandRows = data.brands
				.map(b => {
					const n = data.products.filter(p => passes(p, 'brands') && p.brand === b).length
					return `<label class="check${n ? '' : ' check--zero'}" data-brand-row="${esc(b)}"><input type="checkbox" data-brand="${esc(b)}" ${S.brands.includes(b) ? 'checked' : ''}><span class="check__box"></span><span>${esc(b)}</span><span class="check__n">${n}</span></label>`
				})
				.join('')
			const seg = (key, opts) =>
				`<div class="seg">${opts.map(o => `<button type="button" class="seg__btn" data-seg="${key}" data-val="${o.v}" aria-pressed="${S[key] === o.v}">${o.l}</button>`).join('')}</div>`
			const checks = (key, map, field) =>
				Object.keys(map)
					.map(k => {
						const n = data.products.filter(p => passes(p, key) && p[field] === k).length
						return `<label class="check${n ? '' : ' check--zero'}"><input type="checkbox" data-multi="${key}" value="${k}" ${S[key].includes(k) ? 'checked' : ''}><span class="check__box"></span><span>${esc(map[k])}</span><span class="check__n">${n}</span></label>`
					})
					.join('')
			const purpose = data.purposes
				.map(x => {
					const n = data.products.filter(p => passes(p, 'purpose') && p.purpose.includes(x)).length
					return `<button type="button" class="tag" data-purpose="${esc(x)}" aria-pressed="${S.purpose.includes(x)}">${esc(x)} <span class="check__n">${n}</span></button>`
				})
				.join('')
			host.innerHTML =
				group('Категория', 0, tree) +
				group(
					'Производитель',
					S.brands.length,
					`<input class="mini-search" type="search" id="brandSearch" placeholder="Найти бренд…" aria-label="Поиск бренда"><div class="checks" id="brandList">${brandRows}</div>`,
				) +
				group(
					'Фазность',
					S.phases !== 'any' ? 1 : 0,
					seg('phases', [
						{ v: 'any', l: 'Любая' },
						{ v: '1', l: '1 фаза' },
						{ v: '3', l: '3 фазы' },
					]),
					'Трёхфазные модели регулируют каждую фазу независимо.',
					!scopeHas('phases'),
				) +
				group(
					'Технология стабилизации',
					S.tech.length,
					`<div class="checks">${checks('tech', data.tech, 'tech')}</div>`,
					'Инверторный — ±2% без ступеней; тиристорный — тихий; релейный — бюджетный.',
					!scopeHas('tech'),
				) +
				group(
					'Тип аккумулятора',
					S.batt.length,
					`<div class="checks">${checks('batt', data.batt, 'battType')}</div>`,
					'LiFePO₄ — 6000 циклов и 90% полезной ёмкости. AGM/GEL дешевле, но 50–60%.',
					!scopeHas('battType'),
				) +
				group('Назначение', S.purpose.length, `<div class="tags">${purpose}</div>`) +
				group(
					'Мощность, кВт / кВА',
					narrow('power') ? 1 : 0,
					'<div data-range="power"></div>',
					'Для стабилизаторов номинал в кВА, для инверторов — активная мощность в кВт.',
					!scopeHas('power'),
				) +
				group(
					'Входное напряжение',
					narrow('vin') ? 1 : 0,
					'<div data-range="vin"></div>',
					'Нижняя граница рабочего диапазона. Чем ниже — тем более просаженную сеть выдержит.',
					!scopeHas('_vin'),
				) +
				group(
					'Ёмкость АКБ, кВт·ч',
					narrow('cap') ? 1 : 0,
					'<div data-range="cap"></div>',
					'Запас энергии. Полезно ≈90% у LiFePO₄ и ≈50% у AGM/GEL.',
					!scopeHas('capacity'),
				) +
				group(
					'Исполнение',
					S.mount.length,
					`<div class="checks">${checks('mount', WM.MOUNT, '_mount')}</div>`,
					'Настенные экономят место, напольные мощнее, стоечные 19″ — для серверных.',
					!scopeHas('_mount'),
				) +
				group(
					'Стоимость, ₽',
					narrow('price') ? 1 : 0,
					`<div data-range="price"></div><label class="toggle"><input type="checkbox" id="onlyPriced" ${S.priced ? 'checked' : ''}><span class="toggle__sw"></span><span>Только с указанной ценой</span></label>`,
					'Позиции «под заказ» без цены остаются, пока фильтр цены не сужен.',
				) +
				group(
					'Наличие',
					S.stock !== 'any' ? 1 : 0,
					seg('stock', [
						{ v: 'any', l: 'Все' },
						{ v: 'in', l: 'На складе' },
						{ v: 'order', l: 'Под заказ' },
					]),
					'Под заказ — 3–14 дней со склада поставщика.',
				) +
				group(
					'Гарантия',
					S.warranty ? 1 : 0,
					`<div class="seg">${[0, 12, 24, 36, 60].map(v => `<button type="button" class="seg__btn" data-war="${v}" aria-pressed="${S.warranty === v}">${v ? 'от ' + v / 12 + ' л' : 'Любая'}</button>`).join('')}</div>`,
				)
			ranges.power = DualRange(host.querySelector('[data-range="power"]'), 'power', {
				step: 0.5,
				dec: 1,
				label: 'Мощность',
				fmt: v => nf(v) + (v >= L.power[1] ? '+' : ''),
			})
			ranges.vin = DualRange(host.querySelector('[data-range="vin"]'), 'vin', {
				step: 5,
				dec: 0,
				label: 'Входное напряжение',
				fmt: v => v + ' В',
			})
			ranges.cap = DualRange(host.querySelector('[data-range="cap"]'), 'cap', {
				step: 0.1,
				dec: 2,
				label: 'Ёмкость',
				fmt: v => nf(v, 1),
			})
			ranges.price = DualRange(host.querySelector('[data-range="price"]'), 'price', {
				step: 5000,
				dec: 0,
				label: 'Цена',
				fmt: v => v / 1000 + 'к',
			})
			syncRowMin()
		}
		function facets() {
			data.cats.forEach(c => {
				const b = host.querySelector('[data-cat="' + c.id + '"]')
				if (!b) return
				b.setAttribute('aria-current', String(S.cat === c.id))
				const n = b.querySelector('.tree__n')
				if (n)
					n.textContent = data.products.filter(p => passes(p, 'cat') && catMatch(p, c.id)).length
			})
			data.brands.forEach(b => {
				const row = host.querySelector('[data-brand-row="' + CSS.escape(b) + '"]')
				if (!row) return
				const n = data.products.filter(p => passes(p, 'brands') && p.brand === b).length
				const e = row.querySelector('.check__n')
				if (e) e.textContent = n
				row.classList.toggle('check--zero', n === 0)
			})
			;[
				['tech', 'tech'],
				['batt', 'battType'],
				['mount', '_mount'],
			].forEach(([key, field]) => {
				host.querySelectorAll('[data-multi="' + key + '"]').forEach(inp => {
					const n = data.products.filter(p => passes(p, key) && p[field] === inp.value).length
					const row = inp.closest('.check')
					if (!row) return
					const e = row.querySelector('.check__n')
					if (e) e.textContent = n
					row.classList.toggle('check--zero', n === 0)
				})
			})
			data.purposes.forEach(x => {
				const b = host.querySelector('[data-purpose="' + CSS.escape(x) + '"]')
				if (!b) return
				const e = b.querySelector('.check__n')
				if (e)
					e.textContent = data.products.filter(
						p => passes(p, 'purpose') && p.purpose.includes(x),
					).length
			})
			Object.keys(ranges).forEach(k => ranges[k] && ranges[k].paint())
			host
				.querySelectorAll('[data-seg]')
				.forEach(b => b.setAttribute('aria-pressed', String(S[b.dataset.seg] === b.dataset.val)))
			host
				.querySelectorAll('[data-war]')
				.forEach(b => b.setAttribute('aria-pressed', String(S.warranty === Number(b.dataset.war))))
			host
				.querySelectorAll('[data-purpose]')
				.forEach(b => b.setAttribute('aria-pressed', String(S.purpose.includes(b.dataset.purpose))))
			const counts = {
				Производитель: S.brands.length,
				Фазность: S.phases !== 'any' ? 1 : 0,
				'Технология стабилизации': S.tech.length,
				'Тип аккумулятора': S.batt.length,
				Назначение: S.purpose.length,
				'Мощность, кВт / кВА': narrow('power') ? 1 : 0,
				'Входное напряжение': narrow('vin') ? 1 : 0,
				'Ёмкость АКБ, кВт·ч': narrow('cap') ? 1 : 0,
				Исполнение: S.mount.length,
				'Стоимость, ₽': narrow('price') ? 1 : 0,
				Наличие: S.stock !== 'any' ? 1 : 0,
				Гарантия: S.warranty ? 1 : 0,
			}
			Object.keys(counts).forEach(name => {
				const g = host.querySelector('[data-g="' + CSS.escape(name) + '"]')
				if (!g) return
				let badge = g.querySelector('.fgroup__n')
				if (counts[name]) {
					if (!badge) {
						badge = document.createElement('span')
						badge.className = 'fgroup__n'
						g.querySelector('.fgroup__name').after(badge)
					}
					badge.textContent = counts[name]
				} else if (badge) badge.remove()
			})
			const off = {
				Фазность: !scopeHas('phases'),
				'Технология стабилизации': !scopeHas('tech'),
				'Тип аккумулятора': !scopeHas('battType'),
				'Мощность, кВт / кВА': !scopeHas('power'),
				'Входное напряжение': !scopeHas('_vin'),
				'Ёмкость АКБ, кВт·ч': !scopeHas('capacity'),
				Исполнение: !scopeHas('_mount'),
			}
			Object.keys(off).forEach(name => {
				const g = host.querySelector('[data-g="' + CSS.escape(name) + '"]')
				if (g) g.classList.toggle('fgroup--off', off[name])
			})
		}

		/* ---------- лента / чипы ---------- */
		function rail() {
			const el = $('catRail')
			if (!el) return
			const sel = data.cats.find(c => c.id === S.cat)
			el.innerHTML = data.cats
				.filter(c => c.depth === 0)
				.map(c => {
					const n = data.products.filter(p => passes(p, 'cat') && catMatch(p, c.id)).length
					const on = S.cat === c.id || (sel && c.group && sel.group === c.group)
					return `<button type="button" role="tab" class="rail__btn hue--${WM.CAT_HUE[c.id] || 'cu'}" data-cat="${c.id}" aria-selected="${!!on}"><span class="rail__dot"></span><span>${esc(c.label)}</span><span class="rail__n">${n}</span></button>`
				})
				.join('')
			const btn = el.querySelector('[aria-selected="true"]')
			if (!btn) return
			const l = btn.offsetLeft,
				r = l + btn.offsetWidth,
				vl = el.scrollLeft,
				vr = vl + el.clientWidth
			if (l < vl + 10)
				el.scrollTo({ left: Math.max(0, l - 14), behavior: WM.reduced ? 'auto' : 'smooth' })
			else if (r > vr - 10)
				el.scrollTo({ left: r - el.clientWidth + 14, behavior: WM.reduced ? 'auto' : 'smooth' })
		}
		function chips() {
			const box = $('catActive')
			if (!box) return
			const out = []
			const add = (l, v, a) =>
				out.push(
					`<span class="achip">${esc(l)}: <b>${esc(v)}</b><button type="button" data-drop="${esc(a)}" aria-label="Убрать фильтр ${esc(l)}"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></span>`,
				)
			if (S.cat !== 'all')
				add('Категория', (data.cats.find(c => c.id === S.cat) || {}).label || '', 'cat')
			if (S.q) add('Поиск', S.q, 'q')
			S.brands.forEach(b => add('Бренд', b, 'brand:' + b))
			if (S.phases !== 'any') add('Фазы', S.phases, 'phases')
			S.tech.forEach(t => add('Технология', data.tech[t] || t, 'tech:' + t))
			S.batt.forEach(t => add('АКБ', data.batt[t] || t, 'batt:' + t))
			S.purpose.forEach(t => add('Назначение', t, 'purpose:' + t))
			S.mount.forEach(t => add('Исполнение', WM.MOUNT[t], 'mount:' + t))
			if (narrow('power')) add('Мощность', nf(S.power[0]) + '–' + nf(S.power[1]), 'power')
			if (narrow('vin')) add('Вход от', S.vin[0] + '–' + S.vin[1] + ' В', 'vin')
			if (narrow('cap')) add('Ёмкость', nf(S.cap[0], 1) + '–' + nf(S.cap[1], 1) + ' кВт·ч', 'cap')
			if (narrow('price')) add('Цена', money(S.price[0]) + '–' + money(S.price[1]), 'price')
			if (S.priced) add('Только', 'с ценой', 'priced')
			if (S.stock !== 'any') add('Наличие', S.stock === 'in' ? 'на складе' : 'под заказ', 'stock')
			if (S.warranty) add('Гарантия', 'от ' + S.warranty / 12 + ' лет', 'warranty')
			box.hidden = out.length === 0
			box.innerHTML =
				out.join('') +
				(out.length
					? '<button type="button" class="achip achip--clear" data-drop="all">Сбросить всё</button>'
					: '')
		}

		/* ---------- рендер ---------- */
		let rowRaf = 0
		function syncRowMin() {
			if (rowRaf) cancelAnimationFrame(rowRaf)
			rowRaf = requestAnimationFrame(() => {
				rowRaf = 0
				const side = $('catSide'),
					body = document.querySelector('.cat-body')
				if (!side || !body) return
				body.style.setProperty(
					'--row-min',
					mobile() ? '0px' : Math.ceil(side.getBoundingClientRect().height) + 'px',
				)
			})
		}
		function render() {
			const list = results(),
				shown = list.slice(0, S.shown),
				total = list.length
			const g = grid.node()
			if (g) g.hidden = total === 0
			grid.render(shown, S.view)
			const em = $('catEmpty')
			if (em) em.hidden = total > 0
			if (!total) {
				const r = []
				if (narrow('price')) r.push('диапазон цены')
				if (narrow('power')) r.push('диапазон мощности')
				if (narrow('vin')) r.push('входное напряжение')
				if (S.brands.length) r.push('выбранные бренды')
				if (S.mount.length) r.push('исполнение')
				if (S.stock !== 'any') r.push('условие наличия')
				setText(
					'catEmptyText',
					r.length
						? 'Слишком узко: ' + r.join(', ') + '. Ослабьте одно из условий — остальное сохраним.'
						: 'Попробуйте другую категорию или снимите часть фильтров.',
				)
			}
			const cnt = $('catCount')
			if (cnt) cnt.innerHTML = `<b>${total}</b> ${plural(total, ['модель', 'модели', 'моделей'])}`
			setText(
				'catSideFound',
				'Найдено ' + total + ' ' + plural(total, ['модель', 'модели', 'моделей']),
			)
			setText('catApply', 'Показать ' + total)
			const more = $('catMore')
			if (more) more.hidden = total <= S.shown
			if (total > S.shown) {
				const f = $('catMoreFill')
				if (f) f.style.width = (S.shown / total) * 100 + '%'
				setText('catMoreText', 'Показано ' + S.shown + ' из ' + total)
				setText('catMoreBtn', 'Показать ещё ' + Math.min(PAGE, total - S.shown))
			}
			const end = grid.endEl()
			if (end) {
				end.hidden = !(total > 0 && S.shown >= total)
				if (!end.hidden)
					end.innerHTML =
						'<span>Показаны все ' +
						total +
						' ' +
						plural(total, ['модель', 'модели', 'моделей']) +
						'</span>'
			}
			const n = activeCount(),
				badge = $('catBarBadge')
			if (badge) {
				badge.hidden = n === 0
				badge.textContent = n
			}
			setText(
				'catLive',
				total + ' ' + plural(total, ['модель', 'модели', 'моделей']) + ' по текущим параметрам',
			)
			rail()
			chips()
			facets()
			syncURL()
			syncRowMin()
			bus.emit('filters:changed', { total: total })
		}
		function softAlign() {
			const g = grid.node()
			if (!g) return
			const h =
				parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--head-lift')) || 62
			const tb = $('catToolbar')
			const zone = h + (tb ? tb.getBoundingClientRect().height : 56) + 12
			const anchor = g.hidden ? $('catEmpty') : g
			if (!anchor) return
			const top = anchor.getBoundingClientRect().top
			if (top < zone - 2)
				scrollTo({
					top: Math.max(0, scrollY + top - zone),
					behavior: WM.reduced ? 'auto' : 'smooth',
				})
		}
		function apply(resetPage, align) {
			if (resetPage !== false) S.shown = PAGE
			render()
			if (align !== false) requestAnimationFrame(softAlign)
		}

		/* ---------- URL ---------- */
		function syncURL() {
			const q = new URLSearchParams()
			if (S.cat !== 'all') q.set('cat', S.cat)
			if (S.q) q.set('q', S.q)
			if (S.brands.length) q.set('brand', S.brands.join(','))
			if (S.phases !== 'any') q.set('ph', S.phases)
			if (S.tech.length) q.set('tech', S.tech.join(','))
			if (S.batt.length) q.set('batt', S.batt.join(','))
			if (S.purpose.length) q.set('use', S.purpose.join(','))
			if (S.mount.length) q.set('mount', S.mount.join(','))
			if (narrow('power')) q.set('p', S.power.join('-'))
			if (narrow('vin')) q.set('vin', S.vin.join('-'))
			if (narrow('cap')) q.set('c', S.cap.join('-'))
			if (narrow('price')) q.set('cost', S.price.join('-'))
			if (S.priced) q.set('priced', '1')
			if (S.stock !== 'any') q.set('stock', S.stock)
			if (S.warranty) q.set('war', S.warranty)
			if (S.sort !== 'pop') q.set('sort', S.sort)
			const s = q.toString()
			history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash)
		}
		function readURL() {
			const q = new URLSearchParams(location.search)
			const rg = (k, lim) => {
				const v = (q.get(k) || '').split('-').map(Number)
				return v.length === 2 && v.every(x => !isNaN(x))
					? [Math.max(lim[0], Math.min(lim[1], v[0])), Math.max(lim[0], Math.min(lim[1], v[1]))]
					: lim.slice()
			}
			if (q.get('cat') && data.cats.some(c => c.id === q.get('cat'))) S.cat = q.get('cat')
			S.q = q.get('q') || ''
			S.brands = (q.get('brand') || '').split(',').filter(b => data.brands.includes(b))
			S.phases = ['1', '3'].includes(q.get('ph')) ? q.get('ph') : 'any'
			S.tech = (q.get('tech') || '').split(',').filter(t => data.tech[t])
			S.batt = (q.get('batt') || '').split(',').filter(t => data.batt[t])
			S.purpose = (q.get('use') || '').split(',').filter(t => data.purposes.includes(t))
			S.mount = (q.get('mount') || '').split(',').filter(t => WM.MOUNT[t])
			S.power = rg('p', L.power)
			S.vin = rg('vin', L.vin)
			S.cap = rg('c', L.cap)
			S.price = rg('cost', L.price)
			S.priced = q.get('priced') === '1'
			S.stock = ['in', 'order'].includes(q.get('stock')) ? q.get('stock') : 'any'
			S.warranty = [12, 24, 36, 60].includes(Number(q.get('war'))) ? Number(q.get('war')) : 0
			const s = q.get('sort')
			if (['price-asc', 'price-desc', 'power-desc', 'cap-desc', 'warranty-desc', 'new'].includes(s))
				S.sort = s
		}
		function resetAll() {
			Object.assign(S, {
				q: '',
				cat: 'all',
				brands: [],
				phases: 'any',
				tech: [],
				batt: [],
				purpose: [],
				mount: [],
				power: L.power.slice(),
				cap: L.cap.slice(),
				price: L.price.slice(),
				vin: L.vin.slice(),
				priced: false,
				stock: 'any',
				warranty: 0,
				sort: 'pop',
				shown: PAGE,
			})
			const s = $('catSearch')
			if (s) s.value = ''
			const c = $('catSearchClear')
			if (c) c.hidden = true
			const so = $('catSort')
			if (so) so.value = 'pop'
			build()
			render()
			const sc = $('catSideScroll')
			if (sc) sc.scrollTop = 0
			requestAnimationFrame(softAlign)
		}

		/* ---------- события (только свои контейнеры) ---------- */
		host.addEventListener('click', e => {
			const cat = e.target.closest('[data-cat]')
			if (cat) {
				e.preventDefault()
				S.cat = cat.dataset.cat
				apply()
				return
			}
			const seg = e.target.closest('[data-seg]')
			if (seg) {
				e.preventDefault()
				S[seg.dataset.seg] = seg.dataset.val
				apply()
				return
			}
			const war = e.target.closest('[data-war]')
			if (war) {
				e.preventDefault()
				S.warranty = Number(war.dataset.war)
				apply()
				return
			}
			const pur = e.target.closest('[data-purpose]')
			if (pur) {
				e.preventDefault()
				const v = pur.dataset.purpose,
					i = S.purpose.indexOf(v)
				if (i >= 0) S.purpose.splice(i, 1)
				else S.purpose.push(v)
				apply()
				return
			}
			const tog = e.target.closest('[data-toggle]')
			if (tog) {
				e.preventDefault()
				const g = tog.closest('.fgroup')
				if (!g) return
				const c = g.dataset.collapsed === '1'
				g.dataset.collapsed = c ? '0' : '1'
				tog.setAttribute('aria-expanded', String(c))
				syncRowMin()
			}
		})
		host.addEventListener('change', e => {
			const t = e.target
			if (t.dataset.brand !== undefined) {
				const b = t.dataset.brand,
					i = S.brands.indexOf(b)
				if (t.checked && i < 0) S.brands.push(b)
				else if (!t.checked && i >= 0) S.brands.splice(i, 1)
				apply()
				return
			}
			if (t.dataset.multi) {
				const a = S[t.dataset.multi]
				if (!a) return
				const i = a.indexOf(t.value)
				if (t.checked && i < 0) a.push(t.value)
				else if (!t.checked && i >= 0) a.splice(i, 1)
				apply()
				return
			}
			if (t.id === 'onlyPriced') {
				S.priced = t.checked
				apply()
			}
		})
		host.addEventListener('input', e => {
			if (e.target.id !== 'brandSearch') return
			const q = e.target.value.toLowerCase(),
				list = $('brandList')
			if (list)
				list.querySelectorAll('.check').forEach(r => {
					r.style.display = r.dataset.brandRow.toLowerCase().includes(q) ? '' : 'none'
				})
		})
		on('catRail', 'click', e => {
			const b = e.target.closest('[data-cat]')
			if (b) {
				e.preventDefault()
				S.cat = b.dataset.cat
				apply(true, false)
			}
		})
		on('catActive', 'click', e => {
			const b = e.target.closest('[data-drop]')
			if (!b) return
			e.preventDefault()
			const d = b.dataset.drop
			if (d === 'all') return resetAll()
			if (d === 'cat') S.cat = 'all'
			else if (d === 'q') {
				S.q = ''
				const s = $('catSearch')
				if (s) s.value = ''
				const c = $('catSearchClear')
				if (c) c.hidden = true
			} else if (d === 'phases') S.phases = 'any'
			else if (d === 'stock') S.stock = 'any'
			else if (d === 'warranty') S.warranty = 0
			else if (d === 'priced') {
				S.priced = false
				const c = $('onlyPriced')
				if (c) c.checked = false
			} else if (['power', 'cap', 'price', 'vin'].includes(d)) S[d] = L[d].slice()
			else {
				const parts = d.split(':'),
					k = parts[0],
					v = parts.slice(1).join(':')
				const key = k === 'brand' ? 'brands' : k
				if (!S[key]) return
				const i = S[key].indexOf(v)
				if (i >= 0) S[key].splice(i, 1)
				const inp = host.querySelector(
					k === 'brand'
						? '[data-brand="' + CSS.escape(v) + '"]'
						: '[data-multi="' + key + '"][value="' + CSS.escape(v) + '"]',
				)
				if (inp) inp.checked = false
			}
			apply()
		})
		let qT = null
		on('catSearch', 'input', e => {
			const v = e.target.value,
				c = $('catSearchClear')
			if (c) c.hidden = !v
			clearTimeout(qT)
			qT = setTimeout(() => {
				S.q = v.trim()
				apply(true, false)
			}, 220)
		})
		on('catSearchClear', 'click', () => {
			const s = $('catSearch')
			if (s) {
				s.value = ''
				s.focus()
			}
			const c = $('catSearchClear')
			if (c) c.hidden = true
			S.q = ''
			apply()
		})
		on('catSort', 'change', e => {
			S.sort = e.target.value
			apply()
		})
		const setView = v => {
			S.view = v
			const g = $('catViewGrid'),
				l = $('catViewList')
			if (g) g.setAttribute('aria-pressed', String(v === 'grid'))
			if (l) l.setAttribute('aria-pressed', String(v === 'list'))
			store.set('wm-cat-view', v)
			render()
		}
		on('catViewGrid', 'click', () => setView('grid'))
		on('catViewList', 'click', () => setView('list'))
		on('catMoreBtn', 'click', () => {
			const prev = S.shown
			S.shown += PAGE
			render()
			const g = grid.node(),
				first = g && g.children[prev]
			if (first && !WM.reduced) first.scrollIntoView({ behavior: 'smooth', block: 'center' })
		})
		on('catResetTop', 'click', resetAll)
		on('catEmptyReset', 'click', resetAll)
		on('catEmptyLoosen', 'click', () => {
			S.price = L.price.slice()
			S.power = L.power.slice()
			S.cap = L.cap.slice()
			S.vin = L.vin.slice()
			S.stock = 'any'
			S.priced = false
			S.mount = []
			build()
			apply()
		})

		/* ---------- выдвижная панель фильтров ---------- */
		layers.register('filters', { el: $('catSide'), scrim: $('catScrim'), guard: mobile })
		on('catBarFilters', 'click', e => layers.open('filters', e.currentTarget))
		on('catSideClose', 'click', () => layers.close('filters'))
		on('catScrim', 'click', () => layers.close('filters'))
		on('catApply', 'click', () => {
			layers.close('filters')
			requestAnimationFrame(softAlign)
		})
		addEventListener('resize', () => {
			if (!mobile() && layers.isOpen('filters')) layers.close('filters')
			syncRowMin()
		})
		addEventListener('popstate', () => {
			readURL()
			build()
			const s = $('catSearch')
			if (s) s.value = S.q
			const so = $('catSort')
			if (so) so.value = S.sort
			render()
		})
		if (window.ResizeObserver) {
			const side = $('catSide')
			if (side) new ResizeObserver(() => syncRowMin()).observe(side)
		}

		/* ---------- лента: перетаскивание мышью ---------- */
		;(function railDrag() {
			const el = $('catRail')
			if (!el) return
			let down = false,
				sx = 0,
				sl = 0,
				moved = false
			el.addEventListener('pointerdown', e => {
				if (e.pointerType !== 'mouse' || e.button !== 0) return
				down = true
				moved = false
				sx = e.clientX
				sl = el.scrollLeft
			})
			el.addEventListener('pointermove', e => {
				if (!down) return
				const dx = e.clientX - sx
				if (!moved && Math.abs(dx) > 4) {
					moved = true
					el.classList.add('rail--drag')
				}
				if (moved) {
					el.scrollLeft = sl - dx
					e.preventDefault()
				}
			})
			const end = () => {
				down = false
				el.classList.remove('rail--drag')
				setTimeout(() => {
					moved = false
				}, 0)
			}
			el.addEventListener('pointerup', end)
			el.addEventListener('pointercancel', end)
			el.addEventListener('pointerleave', end)
			el.addEventListener(
				'click',
				e => {
					if (moved) {
						e.preventDefault()
						e.stopPropagation()
					}
				},
				true,
			)
			el.addEventListener('dragstart', e => e.preventDefault())
		})()

		/* ---------- статистика героя ---------- */
		const stats = $('catHeroStats')
		if (stats) {
			const inStock = data.products.filter(p => p.stock !== 'order').length
			const order = data.products.filter(p => p.stock === 'order').length
			stats.innerHTML = [
				['cu', data.products.length, 'моделей в каталоге'],
				['br', data.brands.length, 'производителей'],
				['pa', inStock, 'позиций на складе'],
				['ar', order, 'под заказ 3–14 дней'],
			]
				.map(
					([h, v, l]) =>
						`<li class="hstat hue--${h}"><span class="hstat__v">${v}</span><span class="hstat__l">${l}</span></li>`,
				)
				.join('')
		}

		readURL()
		build()
		const s = $('catSearch')
		if (s) s.value = S.q
		const c = $('catSearchClear')
		if (c) c.hidden = !S.q
		const so = $('catSort')
		if (so) so.value = S.sort
		const g = $('catViewGrid')
		if (g) g.setAttribute('aria-pressed', String(S.view === 'grid'))
		const l = $('catViewList')
		if (l) l.setAttribute('aria-pressed', String(S.view === 'list'))
		render()
		addEventListener('load', syncRowMin)
		if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncRowMin)
	})
})()

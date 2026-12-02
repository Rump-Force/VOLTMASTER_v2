/* ==========================================================================
   WORDMASTER V2 · КАЛЬКУЛЯТОР — интерфейс
   ========================================================================== */
;(function () {
	'use strict'
	const C = window.WMCalc
	if (!C) return
	const $ = id => document.getElementById(id)
	const root = document.documentElement
	const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
	const nf = C.nf
	const esc = s =>
		String(s == null ? '' : s)
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;')
	const money = (v, cur) => (v == null ? '—' : nf(Math.round(v)) + ' ' + cur)
	const CUR = ['₽', '₴', 'Br', '₸', 'сом', '$', '€']
	const LS_CUR = 'wm-calc-v2-current'
	const LS_SAVES = 'wm-calc-v2-saves'
	const THEME = 'wm-v2-theme'

	/* ======================= ТЕМА ======================= */
	const knives = Array.prototype.slice.call(document.querySelectorAll('.knife'))
	const meta = document.querySelector('meta[name="theme-color"]')
	function syncKnives(t) {
		knives.forEach(k => {
			k.dataset.pos = t === 'dark' ? 'night' : 'day'
			k.setAttribute('aria-checked', String(t === 'dark'))
		})
		if (meta) meta.setAttribute('content', t === 'dark' ? '#12100E' : '#F4EDE3')
	}
	function applyTheme(t) {
		root.setAttribute('data-theme', t)
		syncKnives(t)
		try {
			localStorage.setItem(THEME, t)
		} catch (e) {}
	}
	function toggleTheme(k) {
		const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'
		if (k && !reduced) {
			const a = k.querySelector('.knife__arc')
			if (a) {
				a.classList.remove('knife__arc--fire')
				void a.getBoundingClientRect()
				a.classList.add('knife__arc--fire')
			}
		}
		if (!document.startViewTransition || reduced || !k) {
			applyTheme(next)
			return
		}
		const r = k.getBoundingClientRect(),
			x = r.left + r.width / 2,
			y = r.top + r.height / 2
		root.style.setProperty('--vt-x', x + 'px')
		root.style.setProperty('--vt-y', y + 'px')
		root.style.setProperty(
			'--vt-r',
			Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 'px',
		)
		root.classList.add('vt-arc')
		document
			.startViewTransition(() => applyTheme(next))
			.finished.finally(() => root.classList.remove('vt-arc'))
	}
	knives.forEach(k => k.addEventListener('click', () => toggleTheme(k)))
	syncKnives(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light')
	addEventListener('keydown', e => {
		if (e.altKey && (e.code === 'KeyT' || String(e.key).toLowerCase() === 't')) {
			e.preventDefault()
			toggleTheme(knives[0])
		}
	})

	/* ======================= СОСТОЯНИЕ ======================= */
	function seed() {
		return {
			name: 'Квартира, 2 человека',
			object: 'flat',
			people: 2,
			kSim: 0.85,
			monthDays: 30.44,
			net: { phases: 1, uPhase: 230, uLine: 400, startCurrents: true },
			tariff: { currency: '₽', mode: 1, zones: [{ name: 'Единый тариф', rate: null, share: 100 }] },
			devices: ['fridge', 'led', 'tv', 'router', 'kettle', 'microwave', 'washer', 'pc'].map(k =>
				C.makeDevice(k),
			),
			advancedOpen: false,
		}
	}
	let S = seed()
	try {
		const raw = localStorage.getItem(LS_CUR)
		if (raw) {
			const p = JSON.parse(raw)
			if (p && Array.isArray(p.devices)) {
				S = Object.assign(seed(), p)
				S.devices = p.devices.map(d => Object.assign(C.makeDevice(d.key || 'custom'), d))
			}
		}
	} catch (e) {}
	let R = null
	let activeCat = 'kitchen'
	let catalogQuery = ''
	let openUid = null
	let undoBuf = null,
		undoTimer = null
	let sortKey = 'eMonth',
		sortDir = -1

	const persist = () => {
		try {
			localStorage.setItem(LS_CUR, JSON.stringify(S))
		} catch (e) {}
	}

	/* ======================= ШАПКА / МЕНЮ ======================= */
	const header = $('wmHeader')
	const onScroll = () => header && header.classList.toggle('header--lift', (scrollY || 0) > 20)
	addEventListener('scroll', onScroll, { passive: true })
	onScroll()
	const burger = $('wmBurger'),
		menu = $('wmMenu')
	let menuOpen = false
	function setMenu(v) {
		menuOpen = v === undefined ? !menuOpen : v
		burger.setAttribute('aria-expanded', String(menuOpen))
		menu.classList.toggle('menu--open', menuOpen)
		menu.setAttribute('aria-hidden', String(!menuOpen))
		document.body.classList.toggle('is-locked', menuOpen)
	}
	if (burger) burger.addEventListener('click', () => setMenu())
	document.querySelectorAll('a[href^="#"]').forEach(a =>
		a.addEventListener('click', function (e) {
			const h = this.getAttribute('href')
			if (h === '#' || h.length < 2) return
			const t = document.querySelector(h)
			if (!t) return
			e.preventDefault()
			setMenu(false)
			scrollTo({
				top: Math.max(0, t.getBoundingClientRect().top + scrollY - 84),
				behavior: reduced ? 'auto' : 'smooth',
			})
		}),
	)

	/* ======================= ШАГ 1 · ОБЪЕКТ ======================= */
	function renderObjects() {
		$('wmObjects').innerHTML = C.OBJECTS.map(
			o =>
				'<button type="button" class="obj" data-obj="' +
				o.key +
				'" aria-pressed="' +
				(S.object === o.key) +
				'">' +
				'<span class="obj__i">' +
				C.icon(o.icon, 20) +
				'</span>' +
				'<span class="obj__b"><b>' +
				esc(o.name) +
				'</b><i>' +
				esc(o.note) +
				'</i></span>' +
				'<span class="obj__ck">' +
				C.icon('star', 12) +
				'</span></button>',
		).join('')
		const o = C.OBJECTS.find(x => x.key === S.object) || C.OBJECTS[0]
		$('wmObjHint').innerHTML =
			'Коэффициент одновременности для этого типа объекта по умолчанию <b>' +
			nf(o.kSim, 2) +
			'</b>. Его можно изменить в расширенных параметрах.'
		$('wmPeople').value = S.people
		$('wmPeopleOut').textContent =
			S.people + ' ' + C.plural(S.people, ['человек', 'человека', 'человек'])
	}
	$('wmObjects').addEventListener('click', e => {
		const b = e.target.closest('[data-obj]')
		if (!b) return
		S.object = b.dataset.obj
		const o = C.OBJECTS.find(x => x.key === S.object)
		S.kSim = o.kSim
		S.people = o.people
		renderObjects()
		renderAdvanced()
		update()
	})
	$('wmPeopleMinus').addEventListener('click', () => {
		S.people = Math.max(1, S.people - 1)
		renderObjects()
		update()
	})
	$('wmPeoplePlus').addEventListener('click', () => {
		S.people = Math.min(30, S.people + 1)
		renderObjects()
		update()
	})
	$('wmPeople').addEventListener('input', e => {
		S.people = Math.max(1, Math.min(30, Number(e.target.value) || 1))
		renderObjects()
		update()
	})

	/* ======================= ШАГ 2 · КАТАЛОГ ======================= */
	function renderCatTabs() {
		$('wmCatTabs').innerHTML = C.CATS.filter(c => c.key !== 'custom')
			.map(
				c =>
					'<button type="button" class="ctab hue--' +
					c.hue +
					'" data-cat="' +
					c.key +
					'" aria-pressed="' +
					(activeCat === c.key) +
					'">' +
					C.icon(c.icon, 15) +
					'<span>' +
					esc(c.name) +
					'</span><i>' +
					C.CATALOG.filter(d => d.cat === c.key).length +
					'</i></button>',
			)
			.join('')
	}
	function renderCatalog() {
		const q = catalogQuery.trim().toLowerCase()
		const list = q
			? C.CATALOG.filter(d => d.name.toLowerCase().includes(q))
			: C.CATALOG.filter(d => d.cat === activeCat)
		$('wmCatalog').innerHTML = list.length
			? list
					.map(d => {
						const cat = C.CAT_BY[d.cat]
						const added = S.devices.filter(x => x.key === d.key).length
						return (
							'<button type="button" class="cat-item hue--' +
							cat.hue +
							'" data-add="' +
							d.key +
							'">' +
							'<span class="cat-item__i">' +
							C.icon(d.icon, 20) +
							'</span>' +
							'<span class="cat-item__b"><b>' +
							esc(d.name) +
							'</b><i>' +
							nf(d.w) +
							' Вт · ' +
							esc(C.MODES[d.mode].short) +
							'</i></span>' +
							'<span class="cat-item__add">' +
							(added ? '<em>' + added + '</em>' : '') +
							'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></span>' +
							'</button>'
						)
					})
					.join('')
			: '<p class="empty-note">Ничего не найдено. Добавьте свой прибор кнопкой ниже.</p>'
	}
	$('wmCatTabs').addEventListener('click', e => {
		const b = e.target.closest('[data-cat]')
		if (!b) return
		activeCat = b.dataset.cat
		catalogQuery = ''
		$('wmCatSearch').value = ''
		renderCatTabs()
		renderCatalog()
	})
	$('wmCatSearch').addEventListener('input', e => {
		catalogQuery = e.target.value
		renderCatalog()
	})
	$('wmCatalog').addEventListener('click', e => {
		const b = e.target.closest('[data-add]')
		if (!b) return
		const d = C.makeDevice(b.dataset.add)
		S.devices.push(d)
		openUid = d.uid
		update()
		renderCatalog()
		renderDevices()
		flash('Добавлено: ' + d.name)
		const row = document.querySelector('[data-uid="' + d.uid + '"]')
		if (row && !reduced) row.scrollIntoView({ behavior: 'smooth', block: 'center' })
	})

	/* --- свой прибор --- */
	const customBox = $('wmCustom')
	$('wmCustomToggle').addEventListener('click', () => {
		const on = customBox.hidden
		customBox.hidden = !on
		$('wmCustomToggle').setAttribute('aria-expanded', String(on))
		if (on) $('cName').focus()
	})
	$('cAdd').addEventListener('click', () => {
		const name = $('cName').value.trim() || 'Мой прибор'
		const w = Math.max(1, Number($('cW').value) || 1000)
		const d = C.makeDevice('custom', {
			name: name,
			w: w,
			mode: $('cMode').value,
			est: false,
			cat: 'custom',
			icon: 'star',
			hours: Number($('cHours').value) || 2,
			days: 30,
		})
		S.devices.push(d)
		openUid = d.uid
		$('cName').value = ''
		$('cW').value = ''
		customBox.hidden = true
		$('wmCustomToggle').setAttribute('aria-expanded', 'false')
		update()
		renderDevices()
		flash('Добавлен прибор «' + name + '»')
	})

	/* ======================= ШАГ 3 · УСТРОЙСТВА ======================= */
	function field(label, hint, inner, wide) {
		return (
			'<label class="f' +
			(wide ? ' f--wide' : '') +
			'"><span class="f__l">' +
			label +
			'</span>' +
			inner +
			(hint ? '<span class="f__h">' + hint + '</span>' : '') +
			'</label>'
		)
	}
	function num(uid, k, val, step, min, max) {
		return (
			'<input class="input mono" type="number" data-uid="' +
			uid +
			'" data-k="' +
			k +
			'" value="' +
			val +
			'" step="' +
			(step || 1) +
			'" min="' +
			(min == null ? 0 : min) +
			'" max="' +
			(max == null ? 100000 : max) +
			'" inputmode="decimal">'
		)
	}
	function renderDevices() {
		const host = $('wmDevices')
		if (!S.devices.length) {
			host.innerHTML =
				'<div class="dev-empty">' +
				C.icon('plug', 26) +
				'<p><b>Пока нет приборов.</b> Добавьте их из каталога выше — расчёт появится сразу.</p></div>'
			$('wmDevCount').textContent = '0'
			return
		}
		$('wmDevCount').textContent =
			S.devices.length + ' ' + C.plural(S.devices.length, ['прибор', 'прибора', 'приборов'])
		host.innerHTML = S.devices
			.map(d => {
				const cat = C.CAT_BY[d.cat] || C.CAT_BY.custom
				const r = R && R.rows.find(x => x.uid === d.uid)
				const mode = C.MODES[d.mode]
				const open = openUid === d.uid
				const e = r ? r.eMonth : 0
				let fields = ''
				fields += field(
					'Название',
					'',
					'<input class="input" type="text" data-uid="' +
						d.uid +
						'" data-k="name" value="' +
						esc(d.name) +
						'">',
					true,
				)
				fields += field(
					'Количество, шт',
					'Сколько одинаковых приборов',
					'<span class="stepper"><button type="button" data-step="-1" data-uid="' +
						d.uid +
						'" data-k="qty" aria-label="Меньше">−</button>' +
						num(d.uid, 'qty', d.qty, 1, 1, 99) +
						'<button type="button" data-step="1" data-uid="' +
						d.uid +
						'" data-k="qty" aria-label="Больше">+</button></span>',
				)
				fields += field(
					'Мощность, Вт',
					'Сколько потребляет во время работы. С шильдика — точнее.',
					num(d.uid, 'w', d.w, 10, 1, 60000),
				)
				fields += field(
					'Режим работы',
					mode.hint,
					'<select class="input select" data-uid="' +
						d.uid +
						'" data-k="mode">' +
						Object.keys(C.MODES)
							.map(
								k =>
									'<option value="' +
									k +
									'"' +
									(d.mode === k ? ' selected' : '') +
									'>' +
									esc(C.MODES[k].label) +
									'</option>',
							)
							.join('') +
						'</select>',
					true,
				)
				if (mode.fields.includes('hours'))
					fields += field(
						'Часов в сутки',
						'Сколько часов прибор включён',
						num(d.uid, 'hours', d.hours, 0.5, 0, 24),
					)
				if (mode.fields.includes('duty'))
					fields += field(
						mode.dutyLabel + ', %',
						'Доля времени на полной мощности',
						num(d.uid, 'dutyPct', Math.round(d.duty * 100), 5, 0, 100),
					)
				if (mode.fields.includes('minutes'))
					fields += field(
						'Минут за одно включение',
						'Длительность одной работы',
						num(d.uid, 'minutes', d.minutes, 1, 0, 600),
					)
				if (mode.fields.includes('cycles'))
					fields += field(
						d.mode === 'cycle' ? 'Программ в день использования' : 'Включений в день',
						'',
						num(d.uid, 'cycles', d.cycles, 1, 0, 100),
					)
				if (d.mode === 'cycle')
					fields += field(
						'Расход за программу, кВт·ч',
						'Из инструкции или замеров. 0 — оценить по мощности.',
						num(d.uid, 'kwhCycle', d.kwhCycle, 0.1, 0, 30),
					)
				fields += field(
					'Дней использования в месяц',
					'Сколько дней в месяце прибор работает',
					num(d.uid, 'days', d.days, 1, 0, 31),
				)
				fields += field(
					'Участие в пиковой нагрузке, %',
					'Насколько вероятно, что прибор работает в момент максимума',
					num(d.uid, 'simPct', Math.round(d.sim * 100), 5, 0, 100),
				)
				fields += field(
					'cos φ',
					'Коэффициент мощности. 1 — нагрев, 0,8 — двигатели',
					num(d.uid, 'cos', d.cos, 0.05, 0.5, 1),
				)
				fields += field(
					'Пусковой ток, ×',
					'Кратность пуска для двигателей. На энергию не влияет',
					num(d.uid, 'start', d.start, 0.5, 1, 10),
				)
				if (S.net.phases === 3)
					fields += field(
						'Фаза',
						'Авто — калькулятор распределит сам',
						'<select class="input select" data-uid="' +
							d.uid +
							'" data-k="phase">' +
							['auto', 'L1', 'L2', 'L3', '3']
								.map(
									p =>
										'<option value="' +
										p +
										'"' +
										(d.phase === p ? ' selected' : '') +
										'>' +
										(p === 'auto' ? 'Авто' : p === '3' ? 'Трёхфазный' : p) +
										'</option>',
								)
								.join('') +
							'</select>',
					)
				if (d.waterCapable) {
					fields +=
						'<div class="f f--wide"><label class="check"><input type="checkbox" data-uid="' +
						d.uid +
						'" data-k="waterOn"' +
						(d.water.on ? ' checked' : '') +
						'><span class="check__box"></span><span>Считать по объёму воды, а не по мощности</span></label></div>'
					if (d.water.on) {
						fields += field('Объём бака, л', '', num(d.uid, 'wLiters', d.water.liters, 10, 10, 500))
						fields += field('Вода на входе, °C', '', num(d.uid, 'wIn', d.water.tIn, 1, 0, 40))
						fields += field('Нагрев до, °C', '', num(d.uid, 'wOut', d.water.tOut, 1, 30, 90))
						fields += field('Нагревов в сутки', '', num(d.uid, 'wTimes', d.water.times, 0.5, 0, 10))
						fields += field(
							'Теплопотери бака, кВт·ч/сут',
							'Остывание за сутки. Обычно 0,5–1,5',
							num(d.uid, 'wLoss', d.water.loss, 0.1, 0, 5),
						)
					}
				}
				const flags = []
				if (d.est) flags.push('<span class="tag tag--warn">мощность ориентировочная</span>')
				else flags.push('<span class="tag tag--ok">уточнено</span>')
				if (r && r.flh > 0)
					flags.push('<span class="tag">' + nf(r.flh, 1) + ' ч полной мощности/сут</span>')
				if (d.start > 1.05)
					flags.push('<span class="tag tag--info">пуск ×' + nf(d.start, 1) + '</span>')
				if (S.net.phases === 3 && r && R.current.phaseMap[d.uid])
					flags.push('<span class="tag tag--info">' + R.current.phaseMap[d.uid] + '</span>')

				return (
					'<article class="dev hue--' +
					cat.hue +
					'" data-uid="' +
					d.uid +
					'" data-open="' +
					(open ? 1 : 0) +
					'">' +
					'<div class="dev__head">' +
					'<button type="button" class="dev__toggle" data-toggle="' +
					d.uid +
					'" aria-expanded="' +
					open +
					'">' +
					'<span class="dev__i">' +
					C.icon(d.icon, 19) +
					'</span>' +
					'<span class="dev__id"><b>' +
					esc(d.name) +
					(d.qty > 1 ? ' <em>×' + d.qty + '</em>' : '') +
					'</b>' +
					'<i>' +
					nf(d.w) +
					' Вт · ' +
					esc(mode.short) +
					' · ' +
					esc(cat.name) +
					'</i></span>' +
					'<span class="dev__val mono">' +
					nf(e, 1) +
					'<small>кВт·ч/мес</small></span>' +
					'<span class="dev__chev">' +
					C.icon('dots', 0).replace(
						/.*/,
						'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><polyline points="6 9 12 15 18 9"/></svg>',
					) +
					'</span>' +
					'</button>' +
					'<div class="dev__acts">' +
					'<button type="button" class="icon-btn" data-dup="' +
					d.uid +
					'" aria-label="Дублировать" title="Дублировать"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button>' +
					'<button type="button" class="icon-btn icon-btn--del" data-del="' +
					d.uid +
					'" aria-label="Удалить" title="Удалить"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg></button>' +
					'</div></div>' +
					'<div class="dev__wrap"><div class="dev__body">' +
					(d.note
						? '<p class="dev__note">' + C.icon('bulb', 14) + '<span>' + esc(d.note) + '</span></p>'
						: '') +
					'<div class="dev__flags">' +
					flags.join('') +
					'</div>' +
					'<div class="dev__grid">' +
					fields +
					'</div>' +
					'<div class="dev__foot">' +
					'<button type="button" class="mini" data-confirm="' +
					d.uid +
					'">' +
					(d.est ? 'Мощность с шильдика — уточнено' : 'Вернуть ориентировочную') +
					'</button>' +
					'<span class="dev__calc mono">' +
					(r ? nf(r.eDay, 2) + ' кВт·ч/сут · ' + nf(r.pDemand, 2) + ' кВт в пике' : '') +
					'</span>' +
					'</div></div></div></article>'
				)
			})
			.join('')
	}

	$('wmDevices').addEventListener('click', e => {
		const t = e.target
		const tg = t.closest('[data-toggle]')
		if (tg) {
			openUid = openUid === tg.dataset.toggle ? null : tg.dataset.toggle
			renderDevices()
			return
		}
		const st = t.closest('[data-step]')
		if (st) {
			const d = S.devices.find(x => x.uid === st.dataset.uid)
			if (!d) return
			d.qty = Math.max(1, Math.min(99, d.qty + Number(st.dataset.step)))
			update()
			renderDevices()
			return
		}
		const dup = t.closest('[data-dup]')
		if (dup) {
			const d = S.devices.find(x => x.uid === dup.dataset.dup)
			if (!d) return
			const copy = Object.assign({}, JSON.parse(JSON.stringify(d)), {
				uid: 'd' + Date.now() + Math.random().toString(36).slice(2, 6),
			})
			S.devices.push(copy)
			update()
			renderDevices()
			flash('Копия создана')
			return
		}
		const del = t.closest('[data-del]')
		if (del) {
			const i = S.devices.findIndex(x => x.uid === del.dataset.del)
			if (i < 0) return
			const removed = S.devices.splice(i, 1)[0]
			undoBuf = { d: removed, i: i }
			update()
			renderDevices()
			renderCatalog()
			showUndo('Удалено: ' + removed.name)
			return
		}
		const cf = t.closest('[data-confirm]')
		if (cf) {
			const d = S.devices.find(x => x.uid === cf.dataset.confirm)
			if (!d) return
			if (d.est) {
				d.est = false
				flash('Помечено как уточнённое')
			} else {
				const src = C.CAT_BY_KEY[d.key]
				if (src) {
					d.w = src.w
					d.est = true
				}
			}
			update()
			renderDevices()
			return
		}
	})
	$('wmDevices').addEventListener('input', e => {
		const el = e.target
		const uid = el.dataset.uid,
			k = el.dataset.k
		if (!uid || !k) return
		const d = S.devices.find(x => x.uid === uid)
		if (!d) return
		const v =
			el.type === 'checkbox' ? el.checked : el.type === 'number' ? Number(el.value) : el.value
		switch (k) {
			case 'dutyPct':
				d.duty = Math.min(1, Math.max(0, Number(v) / 100))
				break
			case 'simPct':
				d.sim = Math.min(1, Math.max(0, Number(v) / 100))
				break
			case 'waterOn':
				d.water.on = !!v
				update()
				renderDevices()
				return
			case 'wLiters':
				d.water.liters = Number(v)
				break
			case 'wIn':
				d.water.tIn = Number(v)
				break
			case 'wOut':
				d.water.tOut = Number(v)
				break
			case 'wTimes':
				d.water.times = Number(v)
				break
			case 'wLoss':
				d.water.loss = Number(v)
				break
			case 'mode':
				d.mode = v
				if (!C.MODES[v].fields.includes('duty')) d.duty = d.duty || 0.5
				update()
				renderDevices()
				return
			case 'name':
				d.name = v || 'Прибор'
				break
			case 'phase':
				d.phase = v
				break
			default:
				d[k] = v
		}
		update()
		const head = document.querySelector('[data-uid="' + uid + '"] .dev__id b')
		if (head && k === 'name')
			head.innerHTML = esc(d.name) + (d.qty > 1 ? ' <em>×' + d.qty + '</em>' : '')
		const val = document.querySelector('[data-uid="' + uid + '"] .dev__val')
		const r = R.rows.find(x => x.uid === uid)
		if (val && r) val.innerHTML = nf(r.eMonth, 1) + '<small>кВт·ч/мес</small>'
	})
	$('wmExpandAll').addEventListener('click', () => {
		const anyClosed = S.devices.some(d => openUid !== d.uid)
		if (anyClosed && S.devices.length) {
			openUid = S.devices[0].uid
			document.querySelectorAll('.dev').forEach(x => (x.dataset.open = '1'))
		} else document.querySelectorAll('.dev').forEach(x => (x.dataset.open = '0'))
	})

	/* ======================= ШАГ 4 · ТАРИФ ======================= */
	function renderTariff() {
		$('wmCurrency').innerHTML = CUR.map(
			c =>
				'<option value="' +
				c +
				'"' +
				(S.tariff.currency === c ? ' selected' : '') +
				'>' +
				c +
				'</option>',
		).join('')
		document
			.querySelectorAll('[data-zones]')
			.forEach(b =>
				b.setAttribute('aria-pressed', String(Number(b.dataset.zones) === S.tariff.mode)),
			)
		const t = S.tariff
		$('wmZones').innerHTML = t.zones
			.map(
				(z, i) =>
					'<div class="zone">' +
					'<span class="zone__n">' +
					esc(z.name) +
					'</span>' +
					'<label class="zone__f"><span>Ставка, ' +
					esc(t.currency) +
					'/кВт·ч</span><input class="input mono" type="number" step="0.01" min="0" data-zone="' +
					i +
					'" data-zk="rate" value="' +
					(z.rate == null ? '' : z.rate) +
					'" placeholder="из квитанции" inputmode="decimal"></label>' +
					(t.mode > 1
						? '<label class="zone__f"><span>Доля, %</span><input class="input mono" type="number" step="5" min="0" max="100" data-zone="' +
							i +
							'" data-zk="share" value="' +
							z.share +
							'" inputmode="decimal"></label>'
						: '') +
					'</div>',
			)
			.join('')
		const sum = t.zones.reduce((s, z) => s + (Number(z.share) || 0), 0)
		const note = $('wmZoneNote')
		if (t.mode === 1)
			note.innerHTML =
				'Ставка не задана по умолчанию: тарифы отличаются по регионам и категориям потребителей. Возьмите её из своей квитанции.'
		else
			note.innerHTML =
				'Доли зон в сумме: <b class="' +
				(Math.abs(sum - 100) < 0.5 ? 'ok' : 'bad') +
				'">' +
				nf(sum, 1) +
				' %</b>. Должно быть ровно 100 %. Доли — какая часть потребления приходится на зону.'
	}
	document.querySelectorAll('[data-zones]').forEach(b =>
		b.addEventListener('click', () => {
			const n = Number(b.dataset.zones)
			S.tariff.mode = n
			const keep = S.tariff.zones[0] && S.tariff.zones[0].rate
			S.tariff.zones =
				n === 1
					? [{ name: 'Единый тариф', rate: keep, share: 100 }]
					: n === 2
						? [
								{ name: 'День', rate: keep, share: 70 },
								{ name: 'Ночь', rate: null, share: 30 },
							]
						: [
								{ name: 'Пик', rate: keep, share: 30 },
								{ name: 'Полупик', rate: null, share: 40 },
								{ name: 'Ночь', rate: null, share: 30 },
							]
			renderTariff()
			update()
		}),
	)
	$('wmCurrency').addEventListener('change', e => {
		S.tariff.currency = e.target.value
		renderTariff()
		update()
	})
	$('wmZones').addEventListener('input', e => {
		const i = e.target.dataset.zone,
			k = e.target.dataset.zk
		if (i == null || !k) return
		S.tariff.zones[Number(i)][k] = e.target.value === '' ? null : Number(e.target.value)
		update()
		if (k === 'share') {
			const sum = S.tariff.zones.reduce((s, z) => s + (Number(z.share) || 0), 0)
			$('wmZoneNote').innerHTML =
				'Доли зон в сумме: <b class="' +
				(Math.abs(sum - 100) < 0.5 ? 'ok' : 'bad') +
				'">' +
				nf(sum, 1) +
				' %</b>. Должно быть ровно 100 %.'
		}
	})
	$('wmBillCalc').addEventListener('click', () => {
		const sum = Number($('billSum').value),
			kwh = Number($('billKwh').value)
		if (!(sum > 0) || !(kwh > 0)) {
			flash('Введите сумму и кВт·ч из квитанции')
			return
		}
		const rate = sum / kwh
		S.tariff.zones[0].rate = Math.round(rate * 100) / 100
		renderTariff()
		update()
		flash('Ставка рассчитана: ' + nf(rate, 2) + ' ' + S.tariff.currency + '/кВт·ч')
	})

	/* ======================= ШАГ 5 · СЕТЬ ======================= */
	function renderAdvanced() {
		document
			.querySelectorAll('[data-phases]')
			.forEach(b =>
				b.setAttribute('aria-pressed', String(Number(b.dataset.phases) === S.net.phases)),
			)
		$('wmUPhase').value = S.net.uPhase
		$('wmULine').value = S.net.uLine
		$('wmKSim').value = S.kSim
		$('wmKSimOut').textContent = nf(S.kSim, 2)
		$('wmMonthDays').value = S.monthDays
		$('wmStart').checked = S.net.startCurrents
		$('wmULineField').hidden = S.net.phases !== 3
	}
	$('wmAdvToggle').addEventListener('click', () => {
		S.advancedOpen = !S.advancedOpen
		$('wmAdv').hidden = !S.advancedOpen
		$('wmAdvToggle').setAttribute('aria-expanded', String(S.advancedOpen))
	})
	document.querySelectorAll('[data-phases]').forEach(b =>
		b.addEventListener('click', () => {
			S.net.phases = Number(b.dataset.phases)
			renderAdvanced()
			renderDevices()
			update()
		}),
	)
	;[
		['wmUPhase', 'uPhase'],
		['wmULine', 'uLine'],
	].forEach(([id, k]) =>
		$(id).addEventListener('input', e => {
			S.net[k] = Math.max(100, Number(e.target.value) || 230)
			update()
		}),
	)
	$('wmKSim').addEventListener('input', e => {
		S.kSim = Number(e.target.value)
		$('wmKSimOut').textContent = nf(S.kSim, 2)
		update()
	})
	$('wmMonthDays').addEventListener('input', e => {
		S.monthDays = Math.max(1, Math.min(31, Number(e.target.value) || 30.44))
		update()
	})
	$('wmStart').addEventListener('change', e => {
		S.net.startCurrents = e.target.checked
		update()
	})

	/* ======================= ГРАФИКИ ======================= */
	const HUES = ['cu', 'ar', 'em', 'pa', 'vi', 'br', 'ox', 'mi']
	function defs() {
		return (
			'<defs>' +
			HUES.map(
				h =>
					'<pattern id="hx-' +
					h +
					'" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
					'<rect width="7" height="7" fill="var(--' +
					h +
					'-f)" opacity="0.9"/>' +
					'<line x1="0" y1="0" x2="0" y2="7" stroke="var(--' +
					h +
					')" stroke-width="2.4" opacity="0.55"/></pattern>',
			).join('') +
			'</defs>'
		)
	}
	function arcPath(cx, cy, r, r2, a0, a1) {
		const p = (a, rr) => [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]
		const large = a1 - a0 > Math.PI ? 1 : 0
		const [x0, y0] = p(a0, r),
			[x1, y1] = p(a1, r),
			[x2, y2] = p(a1, r2),
			[x3, y3] = p(a0, r2)
		return (
			'M' +
			x0.toFixed(2) +
			' ' +
			y0.toFixed(2) +
			'A' +
			r +
			' ' +
			r +
			' 0 ' +
			large +
			' 1 ' +
			x1.toFixed(2) +
			' ' +
			y1.toFixed(2) +
			'L' +
			x2.toFixed(2) +
			' ' +
			y2.toFixed(2) +
			'A' +
			r2 +
			' ' +
			r2 +
			' 0 ' +
			large +
			' 0 ' +
			x3.toFixed(2) +
			' ' +
			y3.toFixed(2) +
			'Z'
		)
	}
	function donut(cats, total, cur, cost) {
		if (!cats.length)
			return '<p class="empty-note">Добавьте приборы, чтобы увидеть структуру потребления.</p>'
		const W = 420,
			H = 300,
			cx = 150,
			cy = 150,
			r = 118,
			r2 = 74
		let a = -Math.PI / 2,
			body = '',
			labels = ''
		cats.forEach((c, i) => {
			const frac = c.eMonth / (total || 1)
			const a1 = a + frac * Math.PI * 2
			body +=
				'<path d="' +
				arcPath(cx, cy, r, r2, a, Math.max(a1, a + 0.004)) +
				'" fill="url(#hx-' +
				c.hue +
				')" stroke="var(--sf-3)" stroke-width="2"><title>' +
				esc(c.name) +
				': ' +
				nf(c.eMonth, 1) +
				' кВт·ч (' +
				nf(c.share, 1) +
				' %)</title></path>'
			if (frac > 0.05) {
				const mid = (a + a1) / 2
				const lx = cx + Math.cos(mid) * (r + 14),
					ly = cy + Math.sin(mid) * (r + 14)
				const anchor = Math.cos(mid) > 0.15 ? 'start' : Math.cos(mid) < -0.15 ? 'end' : 'middle'
				labels +=
					'<text x="' +
					lx.toFixed(1) +
					'" y="' +
					ly.toFixed(1) +
					'" class="ch-lbl" text-anchor="' +
					anchor +
					'">' +
					nf(c.share, 0) +
					' %</text>'
			}
			a = a1
		})
		const legend = cats
			.map(
				c =>
					'<li><span class="lg__sw" style="background:var(--' +
					c.hue +
					'-f)"></span><span class="lg__n">' +
					esc(c.name) +
					'</span>' +
					'<span class="lg__v mono">' +
					nf(c.eMonth, 1) +
					'</span><span class="lg__p mono">' +
					nf(c.share, 1) +
					' %</span></li>',
			)
			.join('')
		return (
			'<div class="chart-split"><svg viewBox="0 0 ' +
			W +
			' ' +
			H +
			'" class="chart-svg" role="img" aria-label="Структура потребления по категориям">' +
			defs() +
			body +
			labels +
			'<text x="' +
			cx +
			'" y="' +
			(cy - 6) +
			'" class="ch-big" text-anchor="middle">' +
			nf(total, 0) +
			'</text>' +
			'<text x="' +
			cx +
			'" y="' +
			(cy + 14) +
			'" class="ch-sub" text-anchor="middle">кВт·ч / месяц</text>' +
			(cost != null
				? '<text x="' +
					cx +
					'" y="' +
					(cy + 34) +
					'" class="ch-cost" text-anchor="middle">' +
					money(cost, cur) +
					'</text>'
				: '') +
			'</svg><ul class="legend">' +
			legend +
			'</ul></div>'
		)
	}
	function bars(rows, cur, blended) {
		const top = rows.slice(0, 10)
		if (!top.length) return '<p class="empty-note">Нет данных для диаграммы.</p>'
		const max =
			Math.max.apply(
				null,
				top.map(r => r.eMonth),
			) || 1
		const W = 640,
			rowH = 34,
			H = top.length * rowH + 26
		let body = ''
		top.forEach((r, i) => {
			const y = i * rowH + 6
			const w = Math.max(2, (r.eMonth / max) * (W - 250))
			const hue = (C.CAT_BY[r.cat] || C.CAT_BY.custom).hue
			body +=
				'<text x="0" y="' +
				(y + 15) +
				'" class="ch-name">' +
				esc(r.name.length > 24 ? r.name.slice(0, 23) + '…' : r.name) +
				(r.qty > 1 ? ' ×' + r.qty : '') +
				'</text>'
			body +=
				'<rect x="180" y="' +
				y +
				'" width="' +
				(W - 250) +
				'" height="20" rx="3" class="ch-track"/>'
			body +=
				'<rect x="180" y="' +
				y +
				'" width="' +
				w.toFixed(1) +
				'" height="20" rx="3" fill="url(#hx-' +
				hue +
				')"><title>' +
				esc(r.name) +
				': ' +
				nf(r.eMonth, 2) +
				' кВт·ч/мес</title></rect>'
			body +=
				'<text x="' +
				(W - 62) +
				'" y="' +
				(y + 15) +
				'" class="ch-val" text-anchor="end">' +
				nf(r.eMonth, 1) +
				'</text>'
			body +=
				'<text x="' +
				(W - 4) +
				'" y="' +
				(y + 15) +
				'" class="ch-pct" text-anchor="end">' +
				nf(r.share, 1) +
				' %</text>'
		})
		body += '<text x="180" y="' + (H - 6) + '" class="ch-axis">кВт·ч за месяц</text>'
		return (
			'<svg viewBox="0 0 ' +
			W +
			' ' +
			H +
			'" class="chart-svg chart-svg--wide" role="img" aria-label="Потребление по приборам">' +
			defs() +
			body +
			'</svg>'
		)
	}
	function hoursChart(arr, peak) {
		const W = 640,
			H = 230,
			pad = 30
		const max = Math.max.apply(null, arr) || 1
		const bw = (W - pad - 10) / 24
		let body = ''
		for (let h = 0; h < 24; h++) {
			const v = arr[h],
				bh = Math.max(1, (v / max) * (H - 60))
			const x = pad + h * bw,
				y = H - 34 - bh
			const hue = h === peak ? 'em' : h >= 7 && h <= 22 ? 'cu' : 'ar'
			body +=
				'<rect x="' +
				x.toFixed(1) +
				'" y="' +
				y.toFixed(1) +
				'" width="' +
				(bw - 3).toFixed(1) +
				'" height="' +
				bh.toFixed(1) +
				'" rx="2" fill="url(#hx-' +
				hue +
				')"><title>' +
				h +
				':00 — ' +
				nf(v, 2) +
				' кВт·ч</title></rect>'
			if (h % 3 === 0)
				body +=
					'<text x="' +
					(x + bw / 2).toFixed(1) +
					'" y="' +
					(H - 16) +
					'" class="ch-axis" text-anchor="middle">' +
					h +
					'</text>'
		}
		body +=
			'<line x1="' +
			pad +
			'" y1="' +
			(H - 34) +
			'" x2="' +
			(W - 10) +
			'" y2="' +
			(H - 34) +
			'" class="ch-base"/>'
		body += '<text x="0" y="16" class="ch-axis">кВт·ч</text>'
		body +=
			'<text x="' +
			pad +
			'" y="' +
			(H - 2) +
			'" class="ch-axis">часы суток · пик в ' +
			peak +
			':00</text>'
		return (
			'<svg viewBox="0 0 ' +
			W +
			' ' +
			H +
			'" class="chart-svg chart-svg--wide" role="img" aria-label="Профиль потребления по часам">' +
			defs() +
			body +
			'</svg>'
		)
	}
	function cumChart(cum, cur, ready) {
		const W = 640,
			H = 230,
			pad = 42
		const max = cum.length ? cum[cum.length - 1].kwh : 1
		const M = ['Я', 'Ф', 'М', 'А', 'М', 'И', 'И', 'А', 'С', 'О', 'Н', 'Д']
		const x = i => pad + (i / 11) * (W - pad - 14)
		const y = v => H - 34 - (v / (max || 1)) * (H - 62)
		let line = '',
			area = '',
			dots = ''
		cum.forEach((p, i) => {
			const px = x(i),
				py = y(p.kwh)
			line += (i ? 'L' : 'M') + px.toFixed(1) + ' ' + py.toFixed(1)
			dots +=
				'<circle cx="' +
				px.toFixed(1) +
				'" cy="' +
				py.toFixed(1) +
				'" r="3" fill="var(--cu-f)"><title>' +
				(i + 1) +
				' мес: ' +
				nf(p.kwh, 0) +
				' кВт·ч' +
				(ready ? ' · ' + money(p.cost, cur) : '') +
				'</title></circle>'
			if (i % 2 === 0 || i === 11)
				dots +=
					'<text x="' +
					px.toFixed(1) +
					'" y="' +
					(H - 16) +
					'" class="ch-axis" text-anchor="middle">' +
					M[i] +
					'</text>'
		})
		area =
			line + 'L' + x(11).toFixed(1) + ' ' + (H - 34) + 'L' + x(0).toFixed(1) + ' ' + (H - 34) + 'Z'
		return (
			'<svg viewBox="0 0 ' +
			W +
			' ' +
			H +
			'" class="chart-svg chart-svg--wide" role="img" aria-label="Накопление потребления за год">' +
			'<defs><linearGradient id="cumg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--cu-f)" stop-opacity=".38"/><stop offset="1" stop-color="var(--cu-f)" stop-opacity="0"/></linearGradient></defs>' +
			'<path d="' +
			area +
			'" fill="url(#cumg)"/><path d="' +
			line +
			'" fill="none" stroke="var(--cu-f)" stroke-width="2.4" stroke-linejoin="round"/>' +
			dots +
			'<line x1="' +
			pad +
			'" y1="' +
			(H - 34) +
			'" x2="' +
			(W - 14) +
			'" y2="' +
			(H - 34) +
			'" class="ch-base"/>' +
			'<text x="0" y="16" class="ch-axis">' +
			nf(max, 0) +
			' кВт·ч</text><text x="0" y="' +
			(H - 30) +
			'" class="ch-axis">0</text>' +
			'<text x="' +
			pad +
			'" y="' +
			(H - 2) +
			'" class="ch-axis">накопленным итогом за 12 месяцев</text></svg>'
		)
	}

	/* ======================= ТАБЛИЦА ======================= */
	function renderTable() {
		const rows = R.byDevice.slice().sort((a, b) => {
			const k = sortKey
			if (k === 'name') return a.name.localeCompare(b.name, 'ru') * sortDir
			return ((a[k] || 0) - (b[k] || 0)) * sortDir
		})
		const th = (k, l) =>
			'<th><button type="button" data-sort="' +
			k +
			'" class="' +
			(sortKey === k ? 'on' : '') +
			'">' +
			l +
			(sortKey === k ? (sortDir < 0 ? ' ↓' : ' ↑') : '') +
			'</button></th>'
		$('wmTable').innerHTML =
			'<thead><tr>' +
			th('name', 'Прибор') +
			th('qty', 'Шт') +
			th('w', 'Вт') +
			th('pDemand', 'кВт в пике') +
			th('eDay', 'кВт·ч/сут') +
			th('days', 'дн/мес') +
			th('eMonth', 'кВт·ч/мес') +
			th('eYear', 'кВт·ч/год') +
			th('share', 'Доля') +
			'</tr></thead><tbody>' +
			(rows.length
				? rows
						.map(r => {
							const hue = (C.CAT_BY[r.cat] || C.CAT_BY.custom).hue
							return (
								'<tr><th scope="row"><span class="tbl-name hue--' +
								hue +
								'">' +
								C.icon(r.icon, 15) +
								esc(r.name) +
								(r.est ? '<em title="Ориентировочная мощность">≈</em>' : '') +
								'</span></th>' +
								'<td class="mono">' +
								r.qty +
								'</td><td class="mono">' +
								nf(r.w) +
								'</td><td class="mono">' +
								nf(r.pDemand, 2) +
								'</td>' +
								'<td class="mono">' +
								nf(r.eDay, 2) +
								'</td><td class="mono">' +
								nf(r.days) +
								'</td>' +
								'<td class="mono tbl-hi">' +
								nf(r.eMonth, 1) +
								'</td><td class="mono">' +
								nf(r.eYear, 0) +
								'</td>' +
								'<td class="mono">' +
								nf(r.share, 1) +
								' %</td></tr>'
							)
						})
						.join('')
				: '<tr><td colspan="9" class="tbl-empty">Приборы не добавлены</td></tr>') +
			'</tbody>'
	}
	$('wmTable').addEventListener('click', e => {
		const b = e.target.closest('[data-sort]')
		if (!b) return
		const k = b.dataset.sort
		if (sortKey === k) sortDir *= -1
		else {
			sortKey = k
			sortDir = k === 'name' ? 1 : -1
		}
		renderTable()
	})

	/* ======================= ОБНОВЛЕНИЕ ======================= */
	const ACC = {
		good: ['Уточнено', 'ok'],
		fair: ['Смешанная точность', 'warn'],
		rough: ['Черновая оценка', 'bad'],
	}
	function update() {
		R = C.compute(S)
		persist()
		const acc = ACC[R.accuracy]
		const badge = $('wmAcc')
		badge.className = 'acc acc--' + acc[1]
		badge.innerHTML = '<i></i>' + acc[0]

		// hero strip
		$('hInst').textContent = nf(R.pInst, 2)
		$('hCalc').textContent = nf(R.pCalc, 2)
		$('hMonth').textContent = nf(R.energy.month, 0)
		$('hCost').textContent = R.cost.ready ? nf(R.cost.month) : '—'
		$('hCur').textContent = R.cost.ready ? R.cost.currency : 'тариф не задан'

		// live card
		$('mInst').textContent = nf(R.pInst, 2)
		$('mCalc').textContent = nf(R.pCalc, 2)
		$('mS').textContent = nf(R.sCalc, 2)
		$('mI').textContent = nf(R.current.iMax, 1)
		$('mCos').textContent = nf(R.cosTotal, 3)
		$('mDay').textContent = nf(R.energy.dayAvg, 2)
		$('mMonth').textContent = nf(R.energy.month, 1)
		$('mYear').textContent = nf(R.energy.year, 0)
		$('mCostDay').textContent = money(R.cost.day, R.cost.currency)
		$('mCostMonth').textContent = money(R.cost.month, R.cost.currency)
		$('mCostYear').textContent = money(R.cost.year, R.cost.currency)
		$('mPer').textContent = nf(R.perPerson, 0) + ' кВт·ч'
		$('mCount').textContent =
			R.qty + ' ' + C.plural(R.qty, ['устройство', 'устройства', 'устройств'])
		$('mPeak').textContent = R.peakHour + ':00 · ' + nf(R.peakKw, 2) + ' кВт·ч'
		$('wmLiveDonut').innerHTML = donut(R.byCat, R.energy.month, R.cost.currency, R.cost.month)
		$('wmLiveTop').innerHTML =
			R.byDevice
				.slice(0, 3)
				.map(
					(r, i) =>
						'<li><span class="top__n">' +
						(i + 1) +
						'</span><span class="top__name">' +
						esc(r.name) +
						'</span><span class="top__v mono">' +
						nf(r.eMonth, 1) +
						'</span><span class="top__p mono">' +
						nf(r.share, 0) +
						' %</span></li>',
				)
				.join('') || '<li class="top__empty">Нет приборов</li>'
		$('wmLiveWarn').innerHTML = R.warnings
			.slice(0, 3)
			.map(w => '<li class="note note--' + w.t + '"><i></i><span>' + esc(w.text) + '</span></li>')
			.join('')

		// results section
		$('rDonut').innerHTML = donut(R.byCat, R.energy.month, R.cost.currency, R.cost.month)
		$('rBars').innerHTML = bars(R.byDevice, R.cost.currency, R.cost.blended)
		$('rHours').innerHTML = hoursChart(R.hourly, R.peakHour)
		$('rCum').innerHTML = cumChart(R.cumulative, R.cost.currency, R.cost.ready)
		renderTable()

		// engineering
		const cur = R.current
		$('eP').textContent = nf(R.pCalc, 3)
		$('eQ').textContent = nf(R.qCalc, 3)
		$('eS').textContent = nf(R.sCalc, 3)
		$('eCos').textContent = nf(R.cosTotal, 3)
		$('eInst').textContent = nf(R.pInst, 3)
		$('eAfterSim').textContent = nf(R.pAfterSim, 3)
		$('eKSim').textContent = nf(R.kSim, 2)
		$('eFormula').innerHTML = cur.three
			? 'I = S·1000 / (√3·U<sub>лин</sub>) = ' +
				nf(R.sCalc * 1000, 0) +
				' / (1,732·' +
				cur.uLine +
				') = <b>' +
				nf(cur.iEq, 2) +
				' А</b> — сбалансированный эквивалент. Максимальная фаза: <b>' +
				nf(cur.iMax, 2) +
				' А</b>.'
			: 'I = S·1000 / U<sub>фаз</sub> = ' +
				nf(R.sCalc * 1000, 0) +
				' / ' +
				cur.uPhase +
				' = <b>' +
				nf(cur.iEq, 2) +
				' А</b>. S учитывает cos φ = ' +
				nf(R.cosTotal, 3) +
				'.'
		$('ePhases').innerHTML = cur.three
			? '<div class="ph-grid">' +
				cur.phases
					.map(
						p =>
							'<div class="ph"><span class="ph__n">' +
							p.name +
							'</span><span class="ph__i mono">' +
							nf(p.i, 1) +
							' А</span><span class="ph__p mono">' +
							nf(p.p, 2) +
							' кВт</span><span class="ph__bar"><i style="width:' +
							(cur.iMax > 0 ? (p.i / cur.iMax) * 100 : 0) +
							'%"></i></span></div>',
					)
					.join('') +
				'</div>' +
				'<p class="ph-note ' +
				(cur.imbalance > 15 ? 'bad' : 'ok') +
				'">Перекос фаз: <b>' +
				nf(cur.imbalance, 1) +
				' %</b>. ' +
				(cur.imbalance > 15
					? 'Перераспределите однофазные приборы между фазами в карточках устройств.'
					: 'Распределение приемлемое.') +
				'</p>'
			: '<p class="ph-note">Однофазная сеть ' +
				cur.uPhase +
				' В. Трёхфазное распределение появится, если выбрать 3 фазы в расширенных параметрах.</p>'
		$('eStart').innerHTML =
			R.start.max > 0
				? '<b>' +
					esc(R.start.name) +
					'</b>: пусковой ток до <b>' +
					nf(R.start.max, 1) +
					' А</b> (×' +
					nf(R.start.mult, 1) +
					'). Worst-case при работе остальной нагрузки: <b>' +
					nf(R.start.peak, 1) +
					' А</b>. Это справочная величина: выбор защиты требует отдельной проверки.'
				: 'Приборов с выраженным пусковым током нет или расчёт пусков отключён.'

		// zones breakdown
		$('rZones').innerHTML =
			R.cost.ready && R.cost.zoneBreakdown.length > 1
				? '<table class="tbl"><thead><tr><th>Зона</th><th>Ставка</th><th>Доля</th><th>кВт·ч/мес</th><th>Стоимость/мес</th></tr></thead><tbody>' +
					R.cost.zoneBreakdown
						.map(
							z =>
								'<tr><th scope="row">' +
								esc(z.name) +
								'</th><td class="mono">' +
								nf(z.rate, 2) +
								' ' +
								R.cost.currency +
								'</td><td class="mono">' +
								nf(z.share, 0) +
								' %</td><td class="mono">' +
								nf(z.kwh, 1) +
								'</td><td class="mono tbl-hi">' +
								money(z.cost, R.cost.currency) +
								'</td></tr>',
						)
						.join('') +
					'</tbody></table>'
				: ''

		// insights
		const heavy = R.byDevice.filter(r => r.w >= 2000).slice(0, 6)
		$('rHeavy').innerHTML = heavy.length
			? heavy
					.map(
						r =>
							'<li><span>' +
							esc(r.name) +
							'</span><b class="mono">' +
							nf(r.w) +
							' Вт</b><i class="mono">' +
							nf(r.pDemand, 2) +
							' кВт в пике</i></li>',
					)
					.join('')
			: '<li class="mono">Приборов мощнее 2 кВт нет</li>'
		const causes = []
		if (R.byDevice[0] && R.byDevice[0].share > 35)
			causes.push(
				'«' +
					R.byDevice[0].name +
					'» даёт ' +
					nf(R.byDevice[0].share, 0) +
					' % всего расхода — начните разбор с него.',
			)
		R.byDevice.forEach(r => {
			if (r.mode === 'continuous' && r.hours >= 20 && r.w >= 500)
				causes.push(
					'«' +
						r.name +
						'» работает круглосуточно на ' +
						nf(r.w) +
						' Вт — проверьте, нужен ли такой режим.',
				)
		})
		R.byDevice.forEach(r => {
			if (r.mode === 'thermo' && r.duty >= 0.5)
				causes.push(
					'«' +
						r.name +
						'»: доля нагрева ' +
						Math.round(r.duty * 100) +
						' % — высокий расход на поддержание температуры.',
				)
		})
		if (R.energy.month > 600)
			causes.push(
				'Месячный расход выше 600 кВт·ч — типично для электроотопления или проточного водонагрева.',
			)
		if (R.estCount)
			causes.push(
				R.estCount +
					' ' +
					C.plural(R.estCount, ['прибор', 'прибора', 'приборов']) +
					' с ориентировочной мощностью: уточнение по шильдику может заметно изменить итог.',
			)
		$('rCauses').innerHTML = (
			causes.length ? causes : ['Явных источников повышенного расхода не найдено.']
		)
			.slice(0, 6)
			.map(t => '<li>' + esc(t) + '</li>')
			.join('')
		$('rAssump').innerHTML = R.assumptions.map(a => '<li>' + esc(a) + '</li>').join('')
		$('rWarn').innerHTML =
			R.warnings
				.map(w => '<li class="note note--' + w.t + '"><i></i><span>' + esc(w.text) + '</span></li>')
				.join('') ||
			'<li class="note note--ok"><i></i><span>Явных проблем в исходных данных не найдено.</span></li>'

		// progress
		const steps = [
			{ id: 's1', done: !!S.object },
			{ id: 's2', done: S.devices.length > 0 },
			{ id: 's3', done: S.devices.length > 0 && R.estCount < S.devices.length },
			{ id: 's4', done: R.cost.ready },
			{ id: 's5', done: S.advancedOpen || S.net.phases === 3 },
		]
		steps.forEach(s => {
			const el = document.querySelector('[data-step-dot="' + s.id + '"]')
			if (el) el.classList.toggle('is-done', s.done)
		})
		const done = steps.filter(s => s.done).length
		$('wmProgress').style.width = (done / steps.length) * 100 + '%'
		$('wmProgressTxt').textContent = done + ' из ' + steps.length + ' этапов заполнено'

		// mobile bar
		$('bMonth').textContent = nf(R.energy.month, 0)
		$('bCost').textContent = R.cost.ready ? nf(R.cost.month) + ' ' + R.cost.currency : '—'
		$('bCalc').textContent = nf(R.pCalc, 1)
	}

	/* ======================= UNDO / FLASH ======================= */
	function showUndo(text) {
		$('wmUndoText').textContent = text
		$('wmUndo').hidden = false
		clearTimeout(undoTimer)
		undoTimer = setTimeout(() => {
			$('wmUndo').hidden = true
			undoBuf = null
		}, 7000)
	}
	$('wmUndoBtn').addEventListener('click', () => {
		if (undoBuf) {
			S.devices.splice(undoBuf.i, 0, undoBuf.d)
			undoBuf = null
			update()
			renderDevices()
			renderCatalog()
		}
		$('wmUndo').hidden = true
		clearTimeout(undoTimer)
	})
	let flashTimer = null
	function flash(t) {
		const el = $('wmFlash')
		el.textContent = t
		el.hidden = false
		el.classList.add('is-on')
		clearTimeout(flashTimer)
		flashTimer = setTimeout(() => {
			el.classList.remove('is-on')
			setTimeout(() => (el.hidden = true), 300)
		}, 2200)
	}

	/* ======================= СОХРАНЕНИЕ ======================= */
	function saves() {
		try {
			return JSON.parse(localStorage.getItem(LS_SAVES) || '[]')
		} catch (e) {
			return []
		}
	}
	function putSaves(a) {
		try {
			localStorage.setItem(LS_SAVES, JSON.stringify(a))
		} catch (e) {}
	}
	function renderSaves() {
		const a = saves()
		$('wmSaves').innerHTML = a.length
			? a
					.map(
						s =>
							'<li><span class="sv__b"><b>' +
							esc(s.name) +
							'</b><i>' +
							new Date(s.ts).toLocaleString('ru-RU') +
							' · ' +
							s.n +
							' ' +
							C.plural(s.n, ['прибор', 'прибора', 'приборов']) +
							'</i></span>' +
							'<button type="button" class="mini" data-load="' +
							s.id +
							'">Открыть</button>' +
							'<button type="button" class="icon-btn icon-btn--del" data-rm="' +
							s.id +
							'" aria-label="Удалить сохранение"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg></button></li>',
					)
					.join('')
			: '<li class="sv__empty">Сохранённых расчётов пока нет.</li>'
	}
	$('wmSave').addEventListener('click', () => {
		const name =
			($('wmSaveName').value || '').trim() ||
			S.name ||
			'Расчёт ' + new Date().toLocaleDateString('ru-RU')
		const a = saves()
		a.unshift({
			id: 's' + Date.now(),
			name: name,
			ts: Date.now(),
			n: S.devices.length,
			state: JSON.parse(JSON.stringify(S)),
		})
		putSaves(a.slice(0, 20))
		$('wmSaveName').value = ''
		renderSaves()
		flash('Расчёт сохранён: ' + name)
	})
	$('wmSaves').addEventListener('click', e => {
		const l = e.target.closest('[data-load]')
		if (l) {
			const s = saves().find(x => x.id === l.dataset.load)
			if (!s) return
			S = Object.assign(seed(), s.state)
			S.devices = s.state.devices.map(d => Object.assign(C.makeDevice(d.key || 'custom'), d))
			openUid = null
			renderAll()
			flash('Открыт расчёт: ' + s.name)
			return
		}
		const r = e.target.closest('[data-rm]')
		if (r) {
			putSaves(saves().filter(x => x.id !== r.dataset.rm))
			renderSaves()
			flash('Сохранение удалено')
		}
	})
	$('wmNew').addEventListener('click', () => {
		S = seed()
		S.devices = []
		S.name = 'Новый расчёт'
		openUid = null
		renderAll()
		flash('Создан новый расчёт')
	})
	$('wmReset').addEventListener('click', () => {
		if (!confirm('Сбросить все приборы, тариф и параметры? Сохранённые расчёты останутся.')) return
		S = seed()
		S.devices = []
		openUid = null
		renderAll()
		flash('Все значения сброшены')
	})

	/* ======================= КОПИРОВАТЬ / JSON ======================= */
	function summaryText() {
		const L = []
		L.push('WORDMASTER · РАСЧЁТ ЭЛЕКТРОПОТРЕБЛЕНИЯ')
		L.push(new Date().toLocaleString('ru-RU'))
		L.push('')
		L.push(
			'Объект: ' + (C.OBJECTS.find(o => o.key === S.object) || {}).name + ' · людей: ' + S.people,
		)
		L.push(
			'Сеть: ' +
				(S.net.phases === 3 ? '3 фазы, ' + S.net.uLine + ' В' : '1 фаза, ' + S.net.uPhase + ' В') +
				' · k одновременности ' +
				nf(S.kSim, 2),
		)
		L.push('Приборов: ' + R.count + ' (' + R.qty + ' устройств)')
		L.push('')
		L.push('НАГРУЗКА')
		L.push('Установленная мощность: ' + nf(R.pInst, 2) + ' кВт')
		L.push('Расчётная одновременная: ' + nf(R.pCalc, 2) + ' кВт')
		L.push(
			'Полная / реактивная: ' +
				nf(R.sCalc, 2) +
				' кВА / ' +
				nf(R.qCalc, 2) +
				' квар · cos φ ' +
				nf(R.cosTotal, 3),
		)
		L.push('Расчётный ток: ' + nf(R.current.iMax, 1) + ' А')
		L.push('')
		L.push('ЭНЕРГИЯ')
		L.push('Сутки (среднее): ' + nf(R.energy.dayAvg, 2) + ' кВт·ч')
		L.push('Месяц: ' + nf(R.energy.month, 1) + ' кВт·ч')
		L.push('Год: ' + nf(R.energy.year, 0) + ' кВт·ч')
		if (R.cost.ready) {
			L.push('')
			L.push('СТОИМОСТЬ (' + R.cost.currency + ', средняя ставка ' + nf(R.cost.blended, 2) + ')')
			L.push(
				'Сутки: ' + nf(R.cost.day) + ' · Месяц: ' + nf(R.cost.month) + ' · Год: ' + nf(R.cost.year),
			)
		} else L.push('\nСтоимость не рассчитана: тариф не задан.')
		L.push('')
		L.push('ТОП ПОТРЕБИТЕЛЕЙ')
		R.byDevice
			.slice(0, 5)
			.forEach((r, i) =>
				L.push(
					i + 1 + '. ' + r.name + ' — ' + nf(r.eMonth, 1) + ' кВт·ч/мес (' + nf(r.share, 1) + ' %)',
				),
			)
		L.push('')
		L.push('Оценка ориентировочная. Не является основанием для выбора кабеля и защитных устройств.')
		return L.join('\n')
	}
	async function copyText(t) {
		if (navigator.clipboard && isSecureContext) {
			await navigator.clipboard.writeText(t)
			return
		}
		const ta = document.createElement('textarea')
		ta.value = t
		ta.style.position = 'fixed'
		ta.style.top = '-1000px'
		document.body.appendChild(ta)
		ta.select()
		document.execCommand('copy')
		document.body.removeChild(ta)
	}
	$('wmCopy').addEventListener('click', async () => {
		try {
			await copyText(summaryText())
			flash('Показатели скопированы')
		} catch (e) {
			flash('Не удалось скопировать')
		}
	})
	$('wmJson').addEventListener('click', () => {
		const blob = new Blob(
			[
				JSON.stringify(
					{
						version: 2,
						state: S,
						result: {
							energy: R.energy,
							load: {
								pInst: R.pInst,
								pCalc: R.pCalc,
								sCalc: R.sCalc,
								qCalc: R.qCalc,
								current: R.current,
							},
						},
					},
					null,
					2,
				),
			],
			{ type: 'application/json' },
		)
		const u = URL.createObjectURL(blob),
			a = document.createElement('a')
		a.href = u
		a.download = 'wordmaster-raschet.json'
		document.body.appendChild(a)
		a.click()
		a.remove()
		setTimeout(() => URL.revokeObjectURL(u), 1500)
		flash('JSON выгружен')
	})
	$('wmImport').addEventListener('change', e => {
		const f = e.target.files && e.target.files[0]
		if (!f) return
		const fr = new FileReader()
		fr.onload = () => {
			try {
				const p = JSON.parse(String(fr.result))
				const st = p.state || p
				if (!st || !Array.isArray(st.devices)) throw 0
				S = Object.assign(seed(), st)
				S.devices = st.devices.map(d => Object.assign(C.makeDevice(d.key || 'custom'), d))
				openUid = null
				renderAll()
				flash('Расчёт импортирован')
			} catch (x) {
				flash('Файл не распознан')
			}
		}
		fr.readAsText(f)
		e.target.value = ''
	})

	/* ======================= PDF ======================= */
	function reportHTML() {
		const obj = (C.OBJECTS.find(o => o.key === S.object) || {}).name
		const cur = R.cost.currency
		const rows = R.byDevice
			.map(
				r =>
					'<tr><th>' +
					esc(r.name) +
					(r.est ? ' <em>≈</em>' : '') +
					'</th><td>' +
					r.qty +
					'</td><td>' +
					nf(r.w) +
					'</td><td>' +
					esc(C.MODES[r.mode].label) +
					'</td><td>' +
					nf(r.hours, 1) +
					'</td><td>' +
					(C.MODES[r.mode].fields.includes('duty') ? Math.round(r.duty * 100) + ' %' : '—') +
					'</td><td>' +
					nf(r.days) +
					'</td><td>' +
					nf(r.sim * 100) +
					' %</td><td>' +
					nf(r.cos, 2) +
					'</td><td class="hi">' +
					nf(r.eMonth, 1) +
					'</td><td>' +
					nf(r.share, 1) +
					' %</td></tr>',
			)
			.join('')
		const svg = el => {
			const n = $(el)
			return n ? n.innerHTML.replace(/var\(--([a-z0-9-]+)\)/gi, (m, k) => CSSVar(k)) : ''
		}
		function CSSVar(k) {
			const map = {
				'cu-f': '#C87137',
				'ar-f': '#5B9BD5',
				'em-f': '#FF7A1A',
				'pa-f': '#3E8F7C',
				'vi-f': '#A78BFA',
				'br-f': '#D4A24C',
				'ox-f': '#B4432E',
				'mi-f': '#7FE3C4',
				cu: '#A8562A',
				ar: '#1D5F8A',
				em: '#C2410C',
				pa: '#1F6B5A',
				vi: '#6D28D9',
				br: '#8A6A22',
				ox: '#8F3222',
				mi: '#0F766E',
				'sf-3': '#FFFFFF',
				tx: '#241F1A',
				'tx-2': '#6B5F52',
				'tx-3': '#9A8B7A',
				hr: 'rgba(120,78,26,.12)',
				ln: 'rgba(120,78,26,.2)',
			}
			return map[k] || '#8A6A22'
		}
		return (
			'<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>WordMaster · Расчёт электропотребления</title><style>' +
			'@page{size:A4;margin:14mm 12mm}' +
			'*{box-sizing:border-box;margin:0;padding:0}' +
			'body{font:11px/1.5 "Segoe UI",Roboto,Arial,sans-serif;color:#241F1A;background:#fff}' +
			'.rp-head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #C87137;padding-bottom:10px;margin-bottom:14px}' +
			'.rp-brand{font:700 20px/1 "Segoe UI",Arial;letter-spacing:.14em;text-transform:uppercase;color:#A8562A}' +
			'.rp-brand small{display:block;font:400 9px/1.4 Arial;letter-spacing:.16em;color:#6B5F52;margin-top:5px}' +
			'.rp-meta{text-align:right;font-size:9px;color:#6B5F52;line-height:1.7}' +
			'h1{font:700 17px/1.2 "Segoe UI",Arial;text-transform:uppercase;letter-spacing:.03em;margin-bottom:4px}' +
			'h2{font:700 11px/1.2 Arial;text-transform:uppercase;letter-spacing:.1em;color:#A8562A;margin:16px 0 7px;padding-bottom:4px;border-bottom:1px solid rgba(120,78,26,.25)}' +
			'.sub{font-size:10px;color:#6B5F52;margin-bottom:12px}' +
			'.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin-bottom:10px}' +
			'.kpi{border:1px solid rgba(120,78,26,.25);border-left:3px solid #C87137;padding:7px 9px}' +
			'.kpi b{display:block;font:700 15px/1.1 "Segoe UI",Arial;color:#A8562A}' +
			'.kpi span{display:block;font-size:8px;text-transform:uppercase;letter-spacing:.06em;color:#6B5F52;margin-top:3px}' +
			'table{width:100%;border-collapse:collapse;font-size:9px;margin-bottom:8px}' +
			'th,td{border-bottom:1px solid rgba(120,78,26,.16);padding:4px 5px;text-align:left;vertical-align:top}' +
			'thead th{background:#F4EDE3;font-size:8px;text-transform:uppercase;letter-spacing:.05em;border-bottom:1px solid #C87137}' +
			'tbody th{font-weight:600}' +
			'td.hi{font-weight:700;color:#A8562A}' +
			'em{color:#C2410C;font-style:normal}' +
			'.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}' +
			'.box{border:1px solid rgba(120,78,26,.25);padding:9px 11px}' +
			'.box h3{font:700 9px Arial;text-transform:uppercase;letter-spacing:.08em;margin-bottom:6px;color:#A8562A}' +
			'ul{margin-left:14px;font-size:9px;line-height:1.6}' +
			'.warn{border-left:3px solid #C2410C;background:#FDF3EA;padding:7px 9px;font-size:9px;margin-bottom:5px}' +
			'.disc{margin-top:14px;border:1px solid #B4432E;padding:9px 11px;font-size:9px;line-height:1.55}' +
			'.disc b{color:#8F3222}' +
			'.sign{display:flex;gap:24px;margin-top:18px;font-size:9px;color:#6B5F52}' +
			'.sign div{flex:1;border-top:1px solid #9A8B7A;padding-top:5px}' +
			'.rp-foot{margin-top:14px;border-top:1px solid rgba(120,78,26,.25);padding-top:7px;font-size:8px;color:#9A8B7A;display:flex;justify-content:space-between}' +
			'svg{width:100%;height:auto}.chart-svg--wide{max-width:100%}' +
			'.ch-lbl,.ch-name,.ch-val,.ch-pct,.ch-axis,.ch-sub{font:8px Arial;fill:#6B5F52}.ch-big{font:700 20px Arial;fill:#A8562A}.ch-cost{font:700 10px Arial;fill:#1F6B5A}' +
			'.ch-track{fill:#F4EDE3}.ch-base{stroke:rgba(120,78,26,.3)}' +
			'.legend{list-style:none;margin:0;font-size:9px}.legend li{display:flex;gap:6px;padding:2px 0}' +
			'.lg__sw{width:9px;height:9px;flex:0 0 9px;margin-top:2px}.lg__n{flex:1}.lg__v,.lg__p{font-weight:600}' +
			'.chart-split{display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:center}' +
			'.pb{page-break-before:always}' +
			'</style></head><body>' +
			'<div class="rp-head"><div class="rp-brand">WordMaster<small>ИНЖЕНЕРНЫЙ ПОДРЯД · ДОНЕЦК · МАКЕЕВКА</small></div>' +
			'<div class="rp-meta">Отчёт сформирован: ' +
			new Date().toLocaleString('ru-RU') +
			'<br>Телефон: +7 (949) 120-38-90<br>zakaz@wordmaster.ru</div></div>' +
			'<h1>Расчёт электропотребления и нагрузки</h1>' +
			'<p class="sub">' +
			esc(obj) +
			' · ' +
			S.people +
			' ' +
			C.plural(S.people, ['человек', 'человека', 'человек']) +
			' · ' +
			R.count +
			' ' +
			C.plural(R.count, ['прибор', 'прибора', 'приборов']) +
			' (' +
			R.qty +
			' устройств) · точность: ' +
			ACC[R.accuracy][0] +
			'</p>' +
			'<div class="grid">' +
			'<div class="kpi"><b>' +
			nf(R.pInst, 2) +
			' кВт</b><span>Установленная</span></div>' +
			'<div class="kpi"><b>' +
			nf(R.pCalc, 2) +
			' кВт</b><span>Расчётная нагрузка</span></div>' +
			'<div class="kpi"><b>' +
			nf(R.energy.month, 0) +
			' кВт·ч</b><span>За месяц</span></div>' +
			'<div class="kpi"><b>' +
			(R.cost.ready ? nf(R.cost.month) + ' ' + cur : '—') +
			'</b><span>Стоимость/мес</span></div>' +
			'</div>' +
			'<h2>1 · Исходные параметры</h2>' +
			'<table><tbody>' +
			'<tr><th>Тип объекта</th><td>' +
			esc(obj) +
			'</td><th>Сеть</th><td>' +
			(S.net.phases === 3
				? '3 фазы, ' + S.net.uLine + ' В лин. / ' + S.net.uPhase + ' В фаз.'
				: '1 фаза, ' + S.net.uPhase + ' В') +
			'</td></tr>' +
			'<tr><th>Коэффициент одновременности</th><td>' +
			nf(S.kSim, 2) +
			'</td><th>Дней в месяце (расчётных)</th><td>' +
			nf(S.monthDays, 2) +
			'</td></tr>' +
			'<tr><th>Тариф</th><td>' +
			(R.cost.ready
				? R.cost.zoneBreakdown
						.map(
							z =>
								esc(z.name) +
								' ' +
								nf(z.rate, 2) +
								' ' +
								cur +
								(R.cost.zoneBreakdown.length > 1 ? ' (' + nf(z.share, 0) + ' %)' : ''),
						)
						.join('; ')
				: 'не задан') +
			'</td><th>Пусковые токи</th><td>' +
			(S.net.startCurrents ? 'учитываются справочно' : 'отключены') +
			'</td></tr>' +
			'</tbody></table>' +
			'<h2>2 · Устройства и режимы работы</h2>' +
			'<table><thead><tr><th>Прибор</th><th>Шт</th><th>Вт</th><th>Режим</th><th>ч/сут</th><th>Доля</th><th>дн/мес</th><th>Пик</th><th>cos φ</th><th>кВт·ч/мес</th><th>Доля</th></tr></thead><tbody>' +
			rows +
			'</tbody></table>' +
			'<p class="sub">≈ — мощность ориентировочная, не подтверждена по шильдику устройства.</p>' +
			'<div class="pb"></div>' +
			'<h2>3 · Результаты расчёта</h2>' +
			'<div class="two"><div class="box"><h3>Электрическая нагрузка</h3><table><tbody>' +
			'<tr><th>Установленная мощность</th><td class="hi">' +
			nf(R.pInst, 3) +
			' кВт</td></tr>' +
			'<tr><th>После коэф. спроса приборов</th><td>' +
			nf(R.pAfterSim, 3) +
			' кВт</td></tr>' +
			'<tr><th>Расчётная активная P</th><td class="hi">' +
			nf(R.pCalc, 3) +
			' кВт</td></tr>' +
			'<tr><th>Реактивная Q</th><td>' +
			nf(R.qCalc, 3) +
			' квар</td></tr>' +
			'<tr><th>Полная S</th><td class="hi">' +
			nf(R.sCalc, 3) +
			' кВА</td></tr>' +
			'<tr><th>cos φ общий</th><td>' +
			nf(R.cosTotal, 3) +
			'</td></tr>' +
			'<tr><th>Расчётный ток (макс.)</th><td class="hi">' +
			nf(R.current.iMax, 2) +
			' А</td></tr>' +
			(R.current.three
				? '<tr><th>Перекос фаз</th><td>' + nf(R.current.imbalance, 1) + ' %</td></tr>'
				: '') +
			'</tbody></table></div>' +
			'<div class="box"><h3>Энергия и стоимость</h3><table><tbody>' +
			'<tr><th>Сутки использования</th><td>' +
			nf(R.energy.day, 2) +
			' кВт·ч</td></tr>' +
			'<tr><th>Среднесуточно за месяц</th><td>' +
			nf(R.energy.dayAvg, 2) +
			' кВт·ч</td></tr>' +
			'<tr><th>Месяц</th><td class="hi">' +
			nf(R.energy.month, 1) +
			' кВт·ч</td></tr>' +
			'<tr><th>Год</th><td class="hi">' +
			nf(R.energy.year, 0) +
			' кВт·ч</td></tr>' +
			'<tr><th>На человека в месяц</th><td>' +
			nf(R.perPerson, 0) +
			' кВт·ч</td></tr>' +
			'<tr><th>Стоимость суток</th><td>' +
			(R.cost.ready ? money(R.cost.day, cur) : '—') +
			'</td></tr>' +
			'<tr><th>Стоимость месяца</th><td class="hi">' +
			(R.cost.ready ? money(R.cost.month, cur) : '—') +
			'</td></tr>' +
			'<tr><th>Стоимость года</th><td class="hi">' +
			(R.cost.ready ? money(R.cost.year, cur) : '—') +
			'</td></tr>' +
			'</tbody></table></div></div>' +
			'<h2>4 · Структура потребления</h2>' +
			'<div class="chart-split">' +
			$('rDonut').innerHTML.replace(/var\(--([a-z0-9-]+)\)/gi, (m, k) => CSSVar(k)) +
			'</div>' +
			'<h2>5 · Потребление по приборам</h2>' +
			svg('rBars') +
			'<div class="pb"></div>' +
			'<h2>6 · Профиль суток и накопление за год</h2>' +
			svg('rHours') +
			svg('rCum') +
			'<h2>7 · Допущения расчёта</h2><ul>' +
			R.assumptions.map(a => '<li>' + esc(a) + '</li>').join('') +
			'</ul>' +
			(R.warnings.length
				? '<h2>8 · Замечания к исходным данным</h2>' +
					R.warnings.map(w => '<div class="warn">' + esc(w.text) + '</div>').join('')
				: '') +
			'<div class="disc"><b>Ограничения достоверности.</b> Результат является оценкой на основе введённых режимов работы и ориентировочных мощностей. Он не равен показаниям электросчётчика: фактическое потребление зависит от погоды, состояния оборудования, привычек и качества сети. Паспортная мощность — это потребление во время работы, а не среднее за сутки. Установленная мощность и одновременная нагрузка — разные величины. <b>Расчёт не является основанием для выбора сечения кабеля, номиналов автоматических выключателей и защитных устройств:</b> для этого требуются отдельные проверки по действующим нормам с учётом способа прокладки, длины линии, токов КЗ и состояния заземления.</div>' +
			'<div class="sign"><div>Расчёт выполнил</div><div>Проверил</div><div>Дата</div></div>' +
			'<div class="rp-foot"><span>WordMaster · Донецк, ул. Артёма, 128 · Макеевка, ул. Московская, 44</span><span>Оценочный расчёт · не проектная документация</span></div>' +
			'</body></html>'
		)
	}
	$('wmPdf').addEventListener('click', () => {
		const old = $('wmPrintFrame')
		if (old) old.remove()
		const f = document.createElement('iframe')
		f.id = 'wmPrintFrame'
		f.setAttribute('aria-hidden', 'true')
		f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0'
		document.body.appendChild(f)
		const d = f.contentWindow.document
		d.open()
		d.write(reportHTML())
		d.close()
		flash('Откроется печать — выберите «Сохранить как PDF»')
		const go = () => {
			try {
				f.contentWindow.focus()
				f.contentWindow.print()
			} catch (e) {
				flash('Печать недоступна в этом браузере')
			}
		}
		setTimeout(go, 450)
	})

	/* ======================= САМОПРОВЕРКА ======================= */
	function renderTests() {
		const t = C.selfTest()
		$('wmTestBadge').className = 'acc acc--' + (t.ok ? 'ok' : 'bad')
		$('wmTestBadge').innerHTML = '<i></i>' + t.pass + ' / ' + t.total + ' проверок пройдено'
		$('wmTests').innerHTML =
			'<table class="tbl"><thead><tr><th>Сценарий</th><th>Ожидалось</th><th>Получено</th><th>Итог</th></tr></thead><tbody>' +
			t.tests
				.map(
					x =>
						'<tr><th scope="row">' +
						esc(x.name) +
						'</th><td class="mono">' +
						nf(x.exp, 4) +
						' ' +
						esc(x.unit) +
						'</td><td class="mono">' +
						nf(x.got, 4) +
						' ' +
						esc(x.unit) +
						'</td><td>' +
						(x.ok
							? '<span class="tag tag--ok">ок</span>'
							: '<span class="tag tag--bad">ошибка</span>') +
						'</td></tr>',
				)
				.join('') +
			'</tbody></table>'
		if (!t.ok) {
			const b = $('wmCoreFail')
			if (b) b.hidden = false
		}
	}
	$('wmTestToggle').addEventListener('click', () => {
		const box = $('wmTestBox')
		box.hidden = !box.hidden
		$('wmTestToggle').setAttribute('aria-expanded', String(!box.hidden))
	})

	/* ======================= РЕНДЕР ВСЕГО ======================= */
	function renderAll() {
		renderObjects()
		renderCatTabs()
		renderCatalog()
		renderTariff()
		renderAdvanced()
		$('wmAdv').hidden = !S.advancedOpen
		$('wmAdvToggle').setAttribute('aria-expanded', String(!!S.advancedOpen))
		update()
		renderDevices()
		renderSaves()
	}

	/* ======================= REVEAL ======================= */
	let io = null
	function reveal(sel, st) {
		const els = Array.prototype.slice.call(document.querySelectorAll(sel))
		if (!els.length) return
		if (reduced || !('IntersectionObserver' in window)) {
			els.forEach(e => e.classList.add('rv--in'))
			return
		}
		if (!io)
			io = new IntersectionObserver(
				en =>
					en.forEach(x => {
						if (x.isIntersecting) {
							x.target.classList.add('rv--in')
							io.unobserve(x.target)
						}
					}),
				{ threshold: 0.04, rootMargin: '0px 0px -4% 0px' },
			)
		els.forEach((el, i) => {
			if (el.classList.contains('rv')) return
			el.classList.add('rv')
			el.style.transitionDelay = Math.min(i, 6) * (st || 60) + 'ms'
			io.observe(el)
		})
	}

	/* ======================= СТАРТ ======================= */
	$('wmYear').textContent = String(new Date().getFullYear())
	renderAll()
	renderTests()
	reveal('.step', 70)
	reveal('.chart-card', 80)
	reveal('.eng-card', 70)
	addEventListener('beforeprint', () => {
		if (R) update()
	})
})()

/* ==========================================================================
   WORDMASTER V2.0 — оболочка, декоративные приборы, наряд-заказ
   ========================================================================== */
;(function () {
	'use strict'
	const $ = id => document.getElementById(id)
	const root = document.documentElement
	const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
	const esc = s =>
		String(s == null ? '' : s)
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
	const nf = (v, d) =>
		Number(v).toLocaleString('ru-RU', {
			minimumFractionDigits: d || 0,
			maximumFractionDigits: d === undefined ? 0 : d,
		})

	/* ==========================================================================
	   1. РУБИЛЬНИК ТЕМЫ
	   ========================================================================== */
	const KEY = 'wm-v2-theme'
	const META = { light: '#F4EDE3', dark: '#12100E' }
	const knives = Array.prototype.slice.call(document.querySelectorAll('.knife'))
	const meta = document.querySelector('meta[name="theme-color"]')

	function syncKnives(t) {
		knives.forEach(k => {
			k.dataset.pos = t === 'dark' ? 'night' : 'day'
			k.setAttribute('aria-checked', String(t === 'dark'))
			k.setAttribute('aria-label', t === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему')
		})
		if (meta) meta.setAttribute('content', META[t] || META.light)
	}
	function applyTheme(t) {
		root.setAttribute('data-theme', t)
		syncKnives(t)
		try {
			localStorage.setItem(KEY, t)
		} catch (e) {}
	}
	function arc(k) {
		if (reduced || !k) return
		const a = k.querySelector('.knife__arc')
		if (!a) return
		a.classList.remove('knife__arc--fire')
		void a.getBoundingClientRect()
		a.classList.add('knife__arc--fire')
		setTimeout(() => a.classList.remove('knife__arc--fire'), 240)
	}
	function toggleTheme(k) {
		const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'
		arc(k)
		if (!document.startViewTransition || reduced || !k) {
			applyTheme(next)
			return
		}
		const r = k.getBoundingClientRect()
		const x = r.left + r.width / 2,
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
	document.addEventListener('keydown', e => {
		if (e.altKey && (e.code === 'KeyT' || String(e.key).toLowerCase() === 't')) {
			e.preventDefault()
			toggleTheme(knives[0])
		}
	})

	/* ==========================================================================
	   2. ШАПКА · МЕНЮ · БЛОКИРОВКА ПРОКРУТКИ
	   ========================================================================== */
	const header = $('wmHeader')
	const onScroll = () =>
		header && header.classList.toggle('header--lift', (window.scrollY || 0) > 20)
	window.addEventListener('scroll', onScroll, { passive: true })
	onScroll()

	const burger = $('wmBurger'),
		menu = $('wmMenu')
	let menuOpen = false,
		modalOpen = false,
		lastFocus = null
	const lock = () => document.body.classList.toggle('is-locked', menuOpen || modalOpen)
	const focusables = el =>
		Array.prototype.slice
			.call(
				el.querySelectorAll(
					'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',
				),
			)
			.filter(e => e.offsetParent !== null)

	function setMenu(v) {
		menuOpen = v === undefined ? !menuOpen : v
		if (!burger || !menu) return
		burger.setAttribute('aria-expanded', String(menuOpen))
		burger.setAttribute('aria-label', menuOpen ? 'Закрыть меню' : 'Открыть меню')
		menu.classList.toggle('menu--open', menuOpen)
		menu.setAttribute('aria-hidden', String(!menuOpen))
		lock()
		if (menuOpen)
			setTimeout(() => {
				const f = focusables(menu)
				if (f[0]) f[0].focus()
			}, 90)
		else burger.focus()
	}
	if (burger) burger.addEventListener('click', () => setMenu())

	/* ==========================================================================
	   3. ДЕКОРАТИВНАЯ ПРИБОРНАЯ ПАНЕЛЬ — только показ, без управления
	   ========================================================================== */
	const A0 = -145,
		A1 = -35,
		CX = 100,
		CY = 112,
		R = 78
	const rad = d => (d * Math.PI) / 180
	const px = (a, r) => CX + Math.cos(rad(a)) * r
	const py = (a, r) => CY + Math.sin(rad(a)) * r
	const ang = t => A0 + (A1 - A0) * t
	let uid = 0

	const DIALS = [
		{
			id: 'in',
			name: 'ВХОД · СЕТЬ',
			unit: 'В',
			min: 150,
			max: 260,
			dec: 0,
			marks: [150, 180, 200, 220, 240, 260],
			band: [198, 242],
			base: 176,
			amp: 5.2,
			note: 'просадка',
			tone: 'ox',
		},
		{
			id: 'out',
			name: 'ВЫХОД · ДОМ',
			unit: 'В',
			min: 150,
			max: 260,
			dec: 0,
			marks: [150, 180, 200, 220, 240, 260],
			band: [198, 242],
			base: 220,
			amp: 0.4,
			note: 'норма',
			tone: 'pa',
		},
		{
			id: 'hz',
			name: 'ЧАСТОТА',
			unit: 'Гц',
			min: 49.5,
			max: 50.5,
			dec: 2,
			marks: [49.5, 49.8, 50, 50.2, 50.5],
			band: [49.8, 50.2],
			base: 50,
			amp: 0.03,
			note: 'стабильно',
			tone: 'br',
		},
	]

	function dialSVG(g) {
		const n = ++uid
		const t = v => (v - g.min) / (g.max - g.min)
		let ticks = ''
		for (let i = 0; i <= 40; i++) {
			const major = i % 5 === 0,
				a = ang(i / 40),
				r1 = R - (major ? 12 : 7)
			ticks +=
				'<line x1="' +
				px(a, R).toFixed(2) +
				'" y1="' +
				py(a, R).toFixed(2) +
				'" x2="' +
				px(a, r1).toFixed(2) +
				'" y2="' +
				py(a, r1).toFixed(2) +
				'" class="dial__tick' +
				(major ? ' dial__tick--major' : '') +
				'"/>'
		}
		let labels = ''
		g.marks.forEach(m => {
			const a = ang(t(m))
			labels +=
				'<text x="' +
				px(a, R - 23).toFixed(2) +
				'" y="' +
				(py(a, R - 23) + 3.4).toFixed(2) +
				'" class="dial__num" text-anchor="middle">' +
				String(m).replace('.', ',') +
				'</text>'
		})
		const b0 = ang(t(g.band[0])),
			b1 = ang(t(g.band[1]))
		const band =
			'<path d="M' +
			px(b0, R - 3).toFixed(2) +
			' ' +
			py(b0, R - 3).toFixed(2) +
			' A' +
			(R - 3) +
			' ' +
			(R - 3) +
			' 0 0 1 ' +
			px(b1, R - 3).toFixed(2) +
			' ' +
			py(b1, R - 3).toFixed(2) +
			'" class="dial__band"/>'
		const m0 = ang(0),
			m1 = ang(1)
		const mirror =
			'<path d="M' +
			px(m0, R - 32).toFixed(2) +
			' ' +
			py(m0, R - 32).toFixed(2) +
			' A' +
			(R - 32) +
			' ' +
			(R - 32) +
			' 0 0 1 ' +
			px(m1, R - 32).toFixed(2) +
			' ' +
			py(m1, R - 32).toFixed(2) +
			'" class="dial__mirror"/>'
		const na = ang(t((g.band[0] + g.band[1]) / 2))
		const nom =
			'<line x1="' +
			px(na, R + 1).toFixed(2) +
			'" y1="' +
			py(na, R + 1).toFixed(2) +
			'" x2="' +
			px(na, R - 15).toFixed(2) +
			'" y2="' +
			py(na, R - 15).toFixed(2) +
			'" class="dial__nom"/>'
		return (
			'<svg viewBox="0 0 200 152" class="dial__svg" role="img" aria-label="' +
			esc(g.name) +
			', декоративный прибор">' +
			'<defs><linearGradient id="df' +
			n +
			'" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="var(--dial-face)"/><stop offset="1" stop-color="var(--dial-face-2)"/></linearGradient>' +
			'<linearGradient id="dg' +
			n +
			'" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="rgba(255,255,255,.32)"/><stop offset=".45" stop-color="rgba(255,255,255,.05)"/><stop offset="1" stop-color="rgba(255,255,255,0)"/></linearGradient>' +
			'<clipPath id="dc' +
			n +
			'"><rect x="8" y="8" width="184" height="120" rx="4"/></clipPath></defs>' +
			'<rect x="2" y="2" width="196" height="132" rx="6" class="dial__bezel"/>' +
			'<rect x="8" y="8" width="184" height="120" rx="4" fill="url(#df' +
			n +
			')" class="dial__face"/>' +
			'<g clip-path="url(#dc' +
			n +
			')">' +
			mirror +
			band +
			ticks +
			labels +
			nom +
			'<text x="100" y="104" class="dial__unit" text-anchor="middle">' +
			esc(g.unit) +
			'</text>' +
			'<text x="100" y="120" class="dial__brand" text-anchor="middle">WORDMASTER</text>' +
			'<path class="dial__arm" data-arm="' +
			g.id +
			'" d="M100 112L100 112"/>' +
			'<circle cx="100" cy="112" r="7.5" class="dial__hub"/><circle cx="100" cy="112" r="3" class="dial__pin"/>' +
			'<rect x="8" y="8" width="184" height="120" rx="4" fill="url(#dg' +
			n +
			')"/></g>' +
			[
				[14, 14],
				[186, 14],
				[14, 128],
				[186, 128],
			]
				.map(
					p =>
						'<g class="dial__rivet"><circle cx="' +
						p[0] +
						'" cy="' +
						p[1] +
						'" r="3.6"/><path d="M' +
						(p[0] - 2) +
						' ' +
						p[1] +
						'h4"/></g>',
				)
				.join('') +
			'</svg>'
		)
	}

	const cluster = $('wmDials')
	if (cluster) {
		cluster.innerHTML = DIALS.map(
			g =>
				'<figure class="dial dial--' +
				g.tone +
				'">' +
				dialSVG(g) +
				'<figcaption class="dial__cap"><span class="dial__name">' +
				esc(g.name) +
				'</span>' +
				'<span class="dial__read"><b data-read="' +
				g.id +
				'">—</b> ' +
				esc(g.unit) +
				'</span>' +
				'<span class="dial__note">' +
				esc(g.note) +
				'</span></figcaption></figure>',
		).join('')
	}

	const needles = DIALS.map(g => {
		const arm = cluster && cluster.querySelector('[data-arm="' + g.id + '"]')
		const read = cluster && cluster.querySelector('[data-read="' + g.id + '"]')
		const t0 = (g.base - g.min) / (g.max - g.min)
		return { g, arm, read, cur: t0, vel: 0, target: t0 }
	})

	function drawNeedle(s) {
		if (!s.arm) return
		const a = ang(Math.min(1.04, Math.max(-0.04, s.cur)))
		s.arm.setAttribute(
			'd',
			'M' +
				px(a + 180, 13).toFixed(2) +
				' ' +
				py(a + 180, 13).toFixed(2) +
				'L100 112L' +
				px(a, R - 16).toFixed(2) +
				' ' +
				py(a, R - 16).toFixed(2),
		)
		const v = s.g.min + (s.g.max - s.g.min) * s.cur
		if (s.read) s.read.textContent = nf(Math.max(s.g.min, Math.min(s.g.max, v)), s.g.dec)
	}
	needles.forEach(drawNeedle)

	if (!reduced && cluster) {
		let vis = true,
			inView = true,
			phase = 0,
			last = performance.now()
		document.addEventListener('visibilitychange', () => {
			vis = !document.hidden
		})
		if (window.IntersectionObserver)
			new IntersectionObserver(
				en => {
					inView = en[0].isIntersecting
				},
				{ threshold: 0.05 },
			).observe(cluster)
		setInterval(() => {
			phase++
			needles.forEach((s, i) => {
				const w =
					Math.sin(phase * (0.55 + i * 0.21)) * 0.64 + Math.cos(phase * (1.05 + i * 0.17)) * 0.36
				s.target = (s.g.base + w * s.g.amp - s.g.min) / (s.g.max - s.g.min)
			})
		}, 2100)
		function frame(now) {
			const dt = Math.min(0.05, (now - last) / 1000)
			last = now
			if (vis && inView)
				needles.forEach(s => {
					const acc = (s.target - s.cur) * 78 - s.vel * 13.4
					s.vel += acc * dt
					s.cur += s.vel * dt
					drawNeedle(s)
				})
			requestAnimationFrame(frame)
		}
		requestAnimationFrame(frame)
	}

	/* ==========================================================================
	   4. ЗАДАЧИ — общий словарь для блока и наряда
	   ========================================================================== */
	const ICON = {
		bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
		moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
		flame:
			'<path d="M12 22c4 0 7-2.7 7-6.5 0-4-3-6.5-4.5-9C13 4 12 2 12 2s-1 3-3 5.5C7.5 9.5 5 12 5 15.5 5 19.3 8 22 12 22z"/>',
		boiler: '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 12h6M12 17v2"/>',
		wifi: '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5.5 5.5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>',
		gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
		check: '<path d="M20 6 9 17l-5-5"/>',
	}
	const ic = (k, s) =>
		'<svg width="' +
		(s || 16) +
		'" height="' +
		(s || 16) +
		'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
		(ICON[k] || ICON.check) +
		'</svg>'

	const TASKS = [
		{ v: 'flicker', t: 'Мигает и тускнеет свет', n: 'Вечером лампы садятся', i: 'bulb', h: 'cu' },
		{
			v: 'outage',
			t: 'Отключают электричество',
			n: 'Света нет по несколько часов',
			i: 'moon',
			h: 'pa',
		},
		{ v: 'burn', t: 'Сгорела техника', n: 'После скачка вышла из строя', i: 'flame', h: 'ox' },
		{ v: 'boiler', t: 'Котёл сам отключается', n: 'Встаёт с ошибкой', i: 'boiler', h: 'em' },
		{
			v: 'backup',
			t: 'Нужен свет и интернет',
			n: 'Чтобы работало при отключении',
			i: 'wifi',
			h: 'ar',
		},
		{
			v: 'check',
			t: 'Не знаю, хочу проверить',
			n: 'Вроде работает, но хочется понять',
			i: 'gauge',
			h: 'br',
		},
	]
	const taskBy = v => TASKS.find(t => t.v === v) || null
	let picked = null

	/* --- блок «Что беспокоит» --- */
	const pickGrid = $('wmPick'),
		pickNote = $('wmPickNote')
	if (pickGrid) {
		pickGrid.innerHTML = TASKS.slice(0, 4)
			.map(
				t =>
					'<button type="button" class="pick hue--' +
					t.h +
					'" data-pick="' +
					t.v +
					'" aria-pressed="false">' +
					'<span class="pick__i" aria-hidden="true">' +
					ic(t.i, 22) +
					'</span>' +
					'<span class="pick__b"><span class="pick__t">' +
					esc(t.t) +
					'</span><span class="pick__n">' +
					esc(t.n) +
					'</span></span>' +
					'<span class="pick__ck" aria-hidden="true">' +
					ic('check', 13) +
					'</span></button>',
			)
			.join('')
	}
	function paintPicked() {
		document
			.querySelectorAll('[data-pick]')
			.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pick === picked)))
		document
			.querySelectorAll('[data-opt]')
			.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.opt === picked)))
		if (pickNote) {
			const t = taskBy(picked)
			pickNote.innerHTML = t
				? 'Выбрано: <b>' + esc(t.t) + '</b>'
				: 'Можно ничего не выбирать — инженер разберётся на месте'
		}
		const err = $('gTask')
		if (err && picked) err.classList.remove('field--bad')
	}
	if (pickGrid)
		pickGrid.addEventListener('click', e => {
			const b = e.target.closest('[data-pick]')
			if (!b) return
			picked = picked === b.dataset.pick ? null : b.dataset.pick
			paintPicked()
		})

	/* ==========================================================================
	   5. НАРЯД-ЗАКАЗ
	   ========================================================================== */
	const modal = $('wmModal'),
		panel = $('wmPanel')
	const optGrid = $('wmOpts')
	if (optGrid) {
		optGrid.innerHTML = TASKS.map(
			t =>
				'<button type="button" class="opt hue--' +
				t.h +
				'" data-opt="' +
				t.v +
				'" aria-pressed="false">' +
				'<span class="opt__i" aria-hidden="true">' +
				ic(t.i, 16) +
				'</span>' +
				'<span class="opt__b"><b>' +
				esc(t.t) +
				'</b><i>' +
				esc(t.n) +
				'</i></span>' +
				'<span class="opt__ck" aria-hidden="true">' +
				ic('check', 12) +
				'</span></button>',
		).join('')
		optGrid.addEventListener('click', e => {
			const b = e.target.closest('[data-opt]')
			if (!b) return
			picked = b.dataset.opt
			paintPicked()
		})
	}

	const CITIES = { donetsk: 'Донецк', makeevka: 'Макеевка', suburb: 'Пригород до 30 км' }
	let city = 'donetsk'
	const citySeg = $('wmCity')
	if (citySeg)
		citySeg.addEventListener('click', e => {
			const b = e.target.closest('[data-city]')
			if (!b) return
			city = b.dataset.city
			citySeg
				.querySelectorAll('[data-city]')
				.forEach(x => x.setAttribute('aria-pressed', String(x.dataset.city === city)))
		})

	const inName = $('wmName'),
		inPhone = $('wmPhone'),
		inText = $('wmText'),
		inOk = $('wmOk')
	const counter = $('wmCount')
	if (inText && counter)
		inText.addEventListener('input', () => {
			const n = inText.value.length
			counter.textContent = n + ' / 600'
			counter.classList.toggle('is-max', n > 540)
		})
	if (inPhone)
		inPhone.addEventListener('input', function () {
			let v = this.value.replace(/\D/g, '')
			if (!v) {
				this.value = ''
				return
			}
			if (v[0] === '8') v = '7' + v.slice(1)
			else if (v[0] !== '7') v = '7' + v
			v = v.slice(0, 11)
			let f = '+7'
			if (v.length > 1) f += ' (' + v.slice(1, 4)
			if (v.length >= 4) f += ') '
			if (v.length > 4) f += v.slice(4, 7)
			if (v.length >= 7) f += '-' + v.slice(7, 9)
			if (v.length >= 9) f += '-' + v.slice(9, 11)
			this.value = f
			$('gPhone').classList.remove('field--bad')
			this.classList.remove('input--bad')
		})
	if (inName)
		inName.addEventListener('input', function () {
			if (this.value.trim().length >= 2) {
				$('gName').classList.remove('field--bad')
				this.classList.remove('input--bad')
			}
		})
	if (inOk)
		inOk.addEventListener('change', () => {
			if (inOk.checked) $('gOk').classList.remove('field--bad')
		})

	function openModal(trigger) {
		if (!modal) return
		lastFocus = trigger || document.activeElement
		modalOpen = true
		modal.classList.add('modal--open')
		modal.setAttribute('aria-hidden', 'false')
		lock()
		if ($('wmForm')) $('wmForm').hidden = false
		if ($('wmDone')) $('wmDone').hidden = true
		;['gName', 'gPhone', 'gTask', 'gOk'].forEach(i => $(i) && $(i).classList.remove('field--bad'))
		;[inName, inPhone].forEach(i => i && i.classList.remove('input--bad'))
		paintPicked()
		setTimeout(() => {
			const f = focusables(panel)
			if (f[1]) f[1].focus()
			else if (f[0]) f[0].focus()
		}, 80)
	}
	function closeModal() {
		if (!modal) return
		modalOpen = false
		modal.classList.remove('modal--open')
		modal.setAttribute('aria-hidden', 'true')
		lock()
		if (lastFocus && lastFocus.focus) lastFocus.focus()
		lastFocus = null
	}
	if (modal)
		modal.addEventListener('click', e => {
			if (e.target === modal) closeModal()
		})
	const bind = (id, fn) => {
		const e = $(id)
		if (e) e.addEventListener('click', fn)
	}
	bind('wmClose', closeModal)
	bind('wmDoneClose', () => {
		closeModal()
		if ($('wmLead')) $('wmLead').reset()
		if (counter) counter.textContent = '0 / 600'
		if (inOk) inOk.checked = false
	})
	;['headerCta', 'heroCta', 'pickCta', 'finalCta', 'barCta'].forEach(id =>
		bind(id, e => openModal(e.currentTarget)),
	)
	bind('menuCta', e => {
		setMenu(false)
		openModal(e.currentTarget)
	})

	document.addEventListener('keydown', e => {
		if (e.key === 'Escape') {
			if (modalOpen) return closeModal()
			if (menuOpen) return setMenu(false)
		}
		const host = modalOpen ? panel : menuOpen ? menu : null
		if (e.key === 'Tab' && host) {
			const f = focusables(host)
			if (!f.length) return
			const a = f[0],
				b = f[f.length - 1]
			if (e.shiftKey && document.activeElement === a) {
				b.focus()
				e.preventDefault()
			} else if (!e.shiftKey && document.activeElement === b) {
				a.focus()
				e.preventDefault()
			}
		}
	})

	/* --- отправка --- */
	const form = $('wmLead')
	if (form)
		form.addEventListener('submit', e => {
			e.preventDefault()
			let ok = true,
				firstBad = null
			if (!picked) {
				$('gTask').classList.add('field--bad')
				ok = false
				firstBad = firstBad || optGrid.querySelector('[data-opt]')
			}
			if (inName.value.trim().length < 2) {
				$('gName').classList.add('field--bad')
				inName.classList.add('input--bad')
				ok = false
				firstBad = firstBad || inName
			}
			if (inPhone.value.replace(/\D/g, '').length !== 11) {
				$('gPhone').classList.add('field--bad')
				inPhone.classList.add('input--bad')
				ok = false
				firstBad = firstBad || inPhone
			}
			if (!inOk.checked) {
				$('gOk').classList.add('field--bad')
				ok = false
				firstBad = firstBad || inOk
			}
			if (!ok) {
				if (firstBad) firstBad.focus()
				return
			}

			const btn = $('wmSubmit')
			btn.disabled = true
			$('wmSubmitText').textContent = 'Оформляем наряд…'
			$('wmSpin').classList.add('spin--on')

			setTimeout(() => {
				btn.disabled = false
				$('wmSubmitText').textContent = 'Отправить наряд'
				$('wmSpin').classList.remove('spin--on')

				const now = new Date()
				const no =
					'WM-' +
					now.getFullYear() +
					'-' +
					String(400 + Math.floor(Math.random() * 580)).padStart(4, '0')
				let call = new Date(now.getTime() + 15 * 60000)
				const h = call.getHours()
				if (h >= 21 || h < 9) {
					call = new Date(now.getTime() + 864e5)
					call.setHours(9, 15, 0, 0)
				}
				const set = (id, v) => {
					const el = $(id)
					if (el) el.textContent = v
				}
				set('doneNo', no)
				set('doneCity', CITIES[city])
				set('doneTask', (taskBy(picked) || {}).t || '—')
				set(
					'doneCall',
					call.getHours().toString().padStart(2, '0') +
						':' +
						call.getMinutes().toString().padStart(2, '0'),
				)
				set(
					'doneEng',
					['Артём Ковалёв', 'Дмитрий Соловьёв', 'Игорь Панченко'][Math.floor(Math.random() * 3)],
				)

				$('wmForm').hidden = true
				$('wmDone').hidden = false
				const live = $('wmLive')
				if (live) live.textContent = 'Наряд ' + no + ' оформлен'
				const f = focusables($('wmDone'))
				if (f[0]) f[0].focus()
			}, 900)
		})

	/* ==========================================================================
	   6. ЯКОРЯ · СЧЁТЧИКИ · ПОЯВЛЕНИЕ
	   ========================================================================== */
	document.querySelectorAll('a[href^="#"]').forEach(a =>
		a.addEventListener('click', function (e) {
			const h = this.getAttribute('href')
			if (h === '#' || h === '#top') {
				e.preventDefault()
				setMenu(false)
				window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
				return
			}
			const t = document.querySelector(h)
			if (!t) return
			e.preventDefault()
			setMenu(false)
			window.scrollTo({
				top: Math.max(0, t.getBoundingClientRect().top + (window.scrollY || 0) - 82),
				behavior: reduced ? 'auto' : 'smooth',
			})
		}),
	)

	function count(el) {
		const to = Number(el.dataset.count || '0')
		if (!to) return
		if (reduced) {
			el.textContent = nf(to)
			return
		}
		const t0 = performance.now()
		function step(now) {
			const p = Math.min(1, (now - t0) / 1300),
				e = 1 - Math.pow(1 - p, 3)
			el.textContent = nf(Math.round(to * e))
			if (p < 1) requestAnimationFrame(step)
		}
		requestAnimationFrame(step)
	}
	const nums = document.querySelectorAll('[data-count]')
	if (window.IntersectionObserver && !reduced) {
		const io = new IntersectionObserver(
			en =>
				en.forEach(x => {
					if (x.isIntersecting) {
						count(x.target)
						io.unobserve(x.target)
					}
				}),
			{ threshold: 0.4 },
		)
		nums.forEach(n => io.observe(n))
	} else nums.forEach(count)

	let rio = null
	function reveal(sel, st) {
		const els = Array.prototype.slice.call(document.querySelectorAll(sel))
		if (!els.length) return
		if (reduced || !window.IntersectionObserver) {
			els.forEach(e => e.classList.add('rv--in'))
			return
		}
		if (!rio)
			rio = new IntersectionObserver(
				en =>
					en.forEach(x => {
						if (x.isIntersecting) {
							x.target.classList.add('rv--in')
							rio.unobserve(x.target)
						}
					}),
				{ threshold: 0.05, rootMargin: '0px 0px -5% 0px' },
			)
		els.forEach((el, i) => {
			if (el.classList.contains('rv')) return
			el.classList.add('rv')
			el.style.transitionDelay = Math.min(i, 6) * (st || 70) + 'ms'
			rio.observe(el)
		})
	}
	reveal('.pick', 80)
	reveal('.step', 90)
	reveal('.plate', 80)
	reveal('.std', 70)
	reveal('.final', 0)

	const y = $('wmYear')
	if (y) y.textContent = String(new Date().getFullYear())
	paintPicked()
})()

/* ==========================================================================
   WORDMASTER · ОТЗЫВЫ
   Автономный модуль. Не зависит от catalog.js и не пересекается с ним.

   ХРАНИЛИЩЕ
   ─────────
   По умолчанию отзывы сохраняются в localStorage этого браузера.
   Чтобы отзывы видели ВСЕ посетители, задайте перед подключением скрипта:

     <script>
       window.REVIEWS_CONFIG = {
         endpoint: '/wp-json/wordmaster/v1/reviews',
         nonce: '...'   // X-WP-Nonce, если требуется
       }
     </script>

   Контракт сервера:
     GET  {endpoint}  →  { "reviews": [ {id,name,rating,text,createdAt}, ... ] }
     POST {endpoint}  ←  { name, rating, text }
                      →  { id, name, rating, text, createdAt }
   ========================================================================== */
;(function () {
	'use strict'
	if (window.__wmReviewsInit) return
	window.__wmReviewsInit = true

	var CFG = Object.assign(
		{ mode: 'auto', endpoint: '', nonce: '', perPage: 9 },
		window.REVIEWS_CONFIG || {},
	)
	var KEY = 'wm-reviews-v1'
	var PER = Math.max(3, Number(CFG.perPage) || 9)

	var $ = function (id) {
		return document.getElementById(id)
	}
	var on = function (id, ev, fn) {
		var e = $(id)
		if (e) e.addEventListener(ev, fn)
		return e
	}
	var setText = function (id, v) {
		var e = $(id)
		if (e) e.textContent = v
	}
	var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

	var esc = function (s) {
		return String(s == null ? '' : s)
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;')
	}
	var cssId = function (s) {
		return window.CSS && CSS.escape ? CSS.escape(String(s)) : String(s).replace(/[^\w-]/g, '\\$&')
	}
	function plural(n, f) {
		var a = Math.abs(n) % 100,
			b = a % 10
		if (a > 10 && a < 20) return f[2]
		if (b > 1 && b < 5) return f[1]
		if (b === 1) return f[0]
		return f[2]
	}

	var STAR_PATH = 'M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4-5.8-3-5.8 3 1.1-6.4L2.6 9.4l6.5-.9z'
	var RATE_LABEL = { 1: 'Плохо', 2: 'Так себе', 3: 'Нормально', 4: 'Хорошо', 5: 'Отлично' }

	function starsHTML(rating, size) {
		var out = ''
		for (var i = 1; i <= 5; i++) {
			out +=
				'<svg class="star' +
				(i <= rating ? ' star--on' : '') +
				'" width="' +
				(size || 16) +
				'" height="' +
				(size || 16) +
				'" viewBox="0 0 24 24" aria-hidden="true"><path d="' +
				STAR_PATH +
				'"/></svg>'
		}
		return out
	}

	var dateFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
	function fmtDate(iso) {
		var d = new Date(iso)
		if (isNaN(d.getTime())) return '—'
		return dateFmt.format(d)
	}
	function initials(name) {
		var parts = String(name || '')
			.trim()
			.split(/\s+/)
			.filter(Boolean)
		if (!parts.length) return '?'
		var a = parts[0][0] || ''
		var b = parts.length > 1 ? parts[1][0] : ''
		return (a + b).toUpperCase()
	}

	/* ============================ НОРМАЛИЗАЦИЯ ============================ */
	function normalize(raw) {
		if (!raw || typeof raw !== 'object') return null
		var name = String(raw.name || '')
			.trim()
			.slice(0, 60)
		var text = String(raw.text || '')
			.trim()
			.slice(0, 1200)
		var rating = Math.round(Number(raw.rating))
		if (!name || !text || !(rating >= 1 && rating <= 5)) return null
		var created = raw.createdAt || raw.date || null
		var d = created ? new Date(created) : new Date()
		if (isNaN(d.getTime())) d = new Date()
		return {
			id: String(raw.id || 'r_' + d.getTime() + '_' + Math.random().toString(36).slice(2, 8)),
			name: name,
			rating: rating,
			text: text,
			createdAt: d.toISOString(),
		}
	}

	/* ============================ ХРАНИЛИЩЕ ============================ */
	var Store = {
		mode: 'local',
		note: '',

		readLocal: function () {
			try {
				var arr = JSON.parse(localStorage.getItem(KEY) || '[]')
				if (!Array.isArray(arr)) return []
				return arr.map(normalize).filter(Boolean)
			} catch (e) {
				return []
			}
		},
		writeLocal: function (items) {
			try {
				localStorage.setItem(KEY, JSON.stringify(items))
			} catch (e) {}
		},

		useRemote: function () {
			return !!CFG.endpoint && CFG.mode !== 'local'
		},

		headers: function () {
			var h = { Accept: 'application/json' }
			if (CFG.nonce) h['X-WP-Nonce'] = CFG.nonce
			return h
		},

		list: function () {
			var self = this
			if (!self.useRemote()) {
				self.mode = 'local'
				self.note =
					'Отзывы сохраняются в этом браузере. Чтобы их видели все посетители, подключите серверное хранилище.'
				return Promise.resolve(self.readLocal())
			}
			return fetch(CFG.endpoint, { headers: self.headers() })
				.then(function (res) {
					if (!res.ok) throw new Error('HTTP ' + res.status)
					return res.json()
				})
				.then(function (json) {
					var arr = Array.isArray(json)
						? json
						: json && Array.isArray(json.reviews)
							? json.reviews
							: []
					self.mode = 'remote'
					self.note = 'Отзывы загружаются с сервера и видны всем посетителям сайта.'
					return arr.map(normalize).filter(Boolean)
				})
				.catch(function () {
					self.mode = 'local'
					self.note = 'Сервер отзывов недоступен — показаны отзывы, сохранённые в этом браузере.'
					return self.readLocal()
				})
		},

		add: function (payload) {
			var self = this
			if (self.mode === 'remote' && self.useRemote()) {
				return fetch(CFG.endpoint, {
					method: 'POST',
					headers: Object.assign({ 'Content-Type': 'application/json' }, self.headers()),
					body: JSON.stringify(payload),
				})
					.then(function (res) {
						if (!res.ok) throw new Error('HTTP ' + res.status)
						return res.json()
					})
					.then(function (json) {
						var item = normalize(json && json.review ? json.review : json)
						if (!item) throw new Error('bad response')
						return item
					})
			}
			return new Promise(function (resolve, reject) {
				try {
					var item = normalize(
						Object.assign({}, payload, {
							id: 'r_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
							createdAt: new Date().toISOString(),
						}),
					)
					if (!item) throw new Error('invalid')
					var items = self.readLocal()
					items.unshift(item)
					self.writeLocal(items)
					resolve(item)
				} catch (e) {
					reject(e)
				}
			})
		},
	}

	/* ============================ СОСТОЯНИЕ ============================ */
	var state = { items: [], filter: 'all', sort: 'new', shown: PER, loading: true }
	var expanded = new Set()

	function visible() {
		var list = state.items.slice()
		if (state.filter === '5')
			list = list.filter(function (r) {
				return r.rating === 5
			})
		else if (state.filter === '4')
			list = list.filter(function (r) {
				return r.rating === 4
			})
		list.sort(function (a, b) {
			var d = new Date(a.createdAt) - new Date(b.createdAt)
			return state.sort === 'new' ? -d : d
		})
		return list
	}

	/* ============================ КАРТОЧКА ============================ */
	function buildCard(r) {
		var el = document.createElement('article')
		el.className = 'rv-card'
		el.dataset.id = r.id
		var long = r.text.length > 300
		el.innerHTML =
			'<div class="rv-card__top">' +
			'<span class="rv-card__ava" aria-hidden="true">' +
			esc(initials(r.name)) +
			'</span>' +
			'<span class="rv-card__who">' +
			'<b class="rv-card__name">' +
			esc(r.name) +
			'</b>' +
			'<time class="rv-card__date" datetime="' +
			esc(r.createdAt) +
			'">' +
			esc(fmtDate(r.createdAt)) +
			'</time>' +
			'</span>' +
			'<span class="rv-card__score">' +
			r.rating +
			',0</span>' +
			'</div>' +
			'<div class="rv-card__stars" role="img" aria-label="Оценка ' +
			r.rating +
			' из 5">' +
			starsHTML(r.rating, 17) +
			'</div>' +
			'<p class="rv-card__text' +
			(long ? ' rv-card__text--clamp' : '') +
			'">' +
			esc(r.text) +
			'</p>' +
			(long
				? '<button type="button" class="rv-card__more" data-expand="' +
					esc(r.id) +
					'">Читать полностью</button>'
				: '')
		return el
	}

	function paint(list) {
		var grid = $('rvGrid')
		if (!grid) return
		var want = new Set(
			list.map(function (r) {
				return r.id
			}),
		)
		Array.prototype.slice.call(grid.children).forEach(function (el) {
			if (!want.has(el.dataset.id)) el.remove()
		})
		list.forEach(function (r, i) {
			var el = grid.querySelector('[data-id="' + cssId(r.id) + '"]')
			if (!el) {
				el = buildCard(r)
				if (!reduced) {
					el.classList.add('rv-card--enter')
					el.style.animationDelay = Math.min(i, 8) * 45 + 'ms'
					el.addEventListener(
						'animationend',
						function () {
							el.classList.remove('rv-card--enter')
							el.style.animationDelay = ''
						},
						{ once: true },
					)
				}
			}
			if (grid.children[i] !== el) grid.insertBefore(el, grid.children[i] || null)
			var open = expanded.has(r.id)
			el.classList.toggle('is-open', open)
			var btn = el.querySelector('[data-expand]')
			if (btn) btn.textContent = open ? 'Свернуть' : 'Читать полностью'
		})
	}

	/* ============================ СВОДКА ============================ */
	function renderSummary() {
		var box = $('rvSummary')
		if (!box) return
		var total = state.items.length
		box.hidden = total === 0
		if (!total) return

		var sum = state.items.reduce(function (a, r) {
			return a + r.rating
		}, 0)
		var avg = sum / total
		setText(
			'rvAvg',
			avg.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
		)
		var st = $('rvAvgStars')
		if (st) {
			st.innerHTML = starsHTML(Math.round(avg), 20)
			st.setAttribute('aria-label', 'Средняя оценка ' + avg.toFixed(1) + ' из 5')
		}
		setText('rvTotal', total + ' ' + plural(total, ['отзыв', 'отзыва', 'отзывов']))

		var dist = $('rvDist')
		if (dist) {
			var html = ''
			for (var s = 5; s >= 1; s--) {
				var n = state.items.filter(function (r) {
					return r.rating === s
				}).length
				var pct = total ? Math.round((n / total) * 100) : 0
				html +=
					'<li class="rv-dist__row">' +
					'<span class="rv-dist__label">' +
					s +
					' <svg class="star star--on" width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="' +
					STAR_PATH +
					'"/></svg></span>' +
					'<span class="rv-dist__bar"><i style="width:' +
					pct +
					'%"></i></span>' +
					'<span class="rv-dist__n">' +
					n +
					'</span>' +
					'</li>'
			}
			dist.innerHTML = html
		}
	}

	/* ============================ РЕНДЕР ============================ */
	function render() {
		var list = visible()
		var shown = list.slice(0, state.shown)
		var grid = $('rvGrid')
		if (grid) {
			grid.hidden = list.length === 0
			paint(shown)
		}

		var empty = $('rvEmpty')
		if (empty) {
			empty.hidden = state.loading || list.length > 0
			var t = $('rvEmptyTitle'),
				p = $('rvEmptyText')
			if (state.items.length === 0) {
				if (t) t.textContent = 'Пока нет отзывов'
				if (p)
					p.textContent =
						'Здесь появятся реальные отзывы клиентов. Ваш может стать первым — расскажите, как прошла работа.'
			} else {
				if (t) t.textContent = 'Под этот фильтр ничего нет'
				if (p)
					p.textContent =
						'Попробуйте посмотреть все отзывы — возможно, нужная оценка ещё не встречалась.'
			}
		}

		var cnt = $('rvCount')
		if (cnt)
			cnt.innerHTML =
				'<b>' + list.length + '</b> ' + plural(list.length, ['отзыв', 'отзыва', 'отзывов'])

		document.querySelectorAll('[data-filter]').forEach(function (b) {
			b.setAttribute('aria-pressed', String(b.dataset.filter === state.filter))
		})
		var sortBtn = $('rvSort')
		if (sortBtn) {
			sortBtn.setAttribute('data-dir', state.sort)
			var lbl = sortBtn.querySelector('span')
			if (lbl) lbl.textContent = state.sort === 'new' ? 'Сначала новые' : 'Сначала старые'
		}

		var more = $('rvMore')
		if (more) more.hidden = list.length <= state.shown
		if (list.length > state.shown) {
			setText('rvMoreText', 'Показано ' + state.shown + ' из ' + list.length)
			setText('rvMoreBtn', 'Показать ещё ' + Math.min(PER, list.length - state.shown))
		}

		setText(
			'rvLive',
			list.length + ' ' + plural(list.length, ['отзыв', 'отзыва', 'отзывов']) + ' на странице',
		)
		renderSummary()
	}

	function apply(reset) {
		if (reset !== false) state.shown = PER
		render()
	}

	/* ============================ МОДАЛКА ============================ */
	var modal = null,
		lastFocus = null,
		isOpen = false,
		picked = 0

	var FOCUS =
		'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
	function focusables(el) {
		return Array.prototype.slice.call(el.querySelectorAll(FOCUS)).filter(function (e) {
			return e.offsetParent !== null
		})
	}

	function openModal(trigger) {
		modal = $('reviewModal')
		if (!modal || isOpen) return
		lastFocus = trigger || document.activeElement
		isOpen = true
		modal.classList.add('is-open')
		modal.setAttribute('aria-hidden', 'false')
		document.body.classList.add('rv-locked')
		setTimeout(function () {
			var f = focusables(modal)
			if (f[1]) f[1].focus()
			else if (f[0]) f[0].focus()
		}, 90)
	}
	function closeModal() {
		if (!modal || !isOpen) return
		isOpen = false
		modal.classList.remove('is-open')
		modal.setAttribute('aria-hidden', 'true')
		document.body.classList.remove('rv-locked')
		if (lastFocus && lastFocus.focus) lastFocus.focus()
		lastFocus = null
	}

	function paintStars(value, preview) {
		var v = preview || value
		document.querySelectorAll('#rvStars [data-star]').forEach(function (b) {
			var n = Number(b.dataset.star)
			b.classList.toggle('is-on', n <= v)
			b.setAttribute('aria-checked', String(n === value))
			b.tabIndex = n === (value || 1) ? 0 : -1
		})
		var hint = $('rvStarHint')
		if (hint) hint.textContent = v ? RATE_LABEL[v] : 'Выберите оценку'
	}

	function resetForm() {
		var form = $('rvForm')
		if (form) form.reset()
		picked = 0
		paintStars(0)
		setText('rvChars', '0')
		;['gName', 'gRating', 'gText'].forEach(function (id) {
			var e = $(id)
			if (e) e.classList.remove('field--bad')
		})
		var n = $('rvName')
		if (n) n.classList.remove('input--bad')
		var t = $('rvText')
		if (t) t.classList.remove('input--bad')
		var fw = $('rvFormWrap'),
			sc = $('rvSuccess')
		if (fw) fw.hidden = false
		if (sc) sc.hidden = true
	}

	/* ============================ ТОСТ ============================ */
	var tIn = null,
		tOut = null
	function toast(text) {
		var el = $('rvToast')
		if (!el) return
		clearTimeout(tIn)
		clearTimeout(tOut)
		el.textContent = text
		el.hidden = false
		void el.offsetWidth
		el.classList.add('is-on')
		tIn = setTimeout(function () {
			el.classList.remove('is-on')
			tOut = setTimeout(function () {
				el.hidden = true
			}, 340)
		}, 2400)
	}

	/* ============================ ПРИВЯЗКА ============================ */
	function bind() {
		/* шапка */
		var header = $('siteHeader')
		var onScroll = function () {
			if (header) header.classList.toggle('header--lift', (scrollY || 0) > 20)
		}
		addEventListener('scroll', onScroll, { passive: true })
		onScroll()

		var burger = $('burgerBtn'),
			menu = $('mobileMenu')
		if (burger && menu) {
			burger.addEventListener('click', function () {
				var open = !menu.classList.contains('is-open')
				menu.classList.toggle('is-open', open)
				menu.setAttribute('aria-hidden', String(!open))
				burger.setAttribute('aria-expanded', String(open))
				document.body.classList.toggle('rv-locked', open)
			})
		}
		function closeMenu() {
			if (!menu || !menu.classList.contains('is-open')) return
			menu.classList.remove('is-open')
			menu.setAttribute('aria-hidden', 'true')
			if (burger) burger.setAttribute('aria-expanded', 'false')
			document.body.classList.remove('rv-locked')
		}

		/* открытие формы */
		;['headerReviewBtn', 'mobileReviewBtn', 'rvHeroBtn', 'rvEmptyBtn', 'rvCtaBtn'].forEach(
			function (id) {
				on(id, 'click', function (e) {
					if (id === 'mobileReviewBtn') closeMenu()
					resetForm()
					openModal(e.currentTarget)
				})
			},
		)
		on('rvClose', 'click', closeModal)
		var m = $('reviewModal')
		if (m)
			m.addEventListener('click', function (e) {
				if (e.target === m) closeModal()
			})

		document.addEventListener('keydown', function (e) {
			if (e.key === 'Escape') {
				if (isOpen) {
					closeModal()
					return
				}
				closeMenu()
			}
			if (e.key === 'Tab' && isOpen && modal) {
				var f = focusables(modal)
				if (!f.length) return
				var a = f[0],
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

		/* фильтры */
		var filters = $('rvFilters')
		if (filters)
			filters.addEventListener('click', function (e) {
				var b = e.target.closest('[data-filter]')
				if (!b) return
				e.preventDefault()
				state.filter = b.dataset.filter
				apply()
			})
		on('rvSort', 'click', function () {
			state.sort = state.sort === 'new' ? 'old' : 'new'
			apply()
		})
		on('rvMoreBtn', 'click', function () {
			state.shown += PER
			render()
		})

		/* раскрытие длинного текста */
		var grid = $('rvGrid')
		if (grid)
			grid.addEventListener('click', function (e) {
				var b = e.target.closest('[data-expand]')
				if (!b) return
				e.preventDefault()
				var id = b.dataset.expand
				if (expanded.has(id)) expanded.delete(id)
				else expanded.add(id)
				var card = b.closest('.rv-card')
				if (card) card.classList.toggle('is-open', expanded.has(id))
				b.textContent = expanded.has(id) ? 'Свернуть' : 'Читать полностью'
			})

		/* звёзды в форме */
		var stars = $('rvStars')
		if (stars) {
			stars.innerHTML = [1, 2, 3, 4, 5]
				.map(function (n) {
					return (
						'<button type="button" class="rv-pick" data-star="' +
						n +
						'" role="radio" aria-checked="false" aria-label="' +
						n +
						' ' +
						plural(n, ['звезда', 'звезды', 'звёзд']) +
						' — ' +
						RATE_LABEL[n] +
						'" tabindex="' +
						(n === 1 ? 0 : -1) +
						'">' +
						'<svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="' +
						STAR_PATH +
						'"/></svg></button>'
					)
				})
				.join('')

			stars.addEventListener('click', function (e) {
				var b = e.target.closest('[data-star]')
				if (!b) return
				picked = Number(b.dataset.star)
				paintStars(picked)
				var g = $('gRating')
				if (g) g.classList.remove('field--bad')
			})
			stars.addEventListener('pointerover', function (e) {
				var b = e.target.closest('[data-star]')
				if (b) paintStars(picked, Number(b.dataset.star))
			})
			stars.addEventListener('pointerleave', function () {
				paintStars(picked)
			})
			stars.addEventListener('keydown', function (e) {
				var d = 0
				if (e.key === 'ArrowRight' || e.key === 'ArrowUp') d = 1
				else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') d = -1
				else if (e.key === 'Home') {
					picked = 1
					paintStars(1)
					e.preventDefault()
					return
				} else if (e.key === 'End') {
					picked = 5
					paintStars(5)
					e.preventDefault()
					return
				}
				if (!d) return
				e.preventDefault()
				picked = Math.min(5, Math.max(1, (picked || 0) + d))
				paintStars(picked)
				var btn = stars.querySelector('[data-star="' + picked + '"]')
				if (btn) btn.focus()
				var g = $('gRating')
				if (g) g.classList.remove('field--bad')
			})
			paintStars(0)
		}

		/* поля */
		var name = $('rvName'),
			text = $('rvText')
		if (name)
			name.addEventListener('input', function () {
				if (this.value.trim().length >= 2) {
					var g = $('gName')
					if (g) g.classList.remove('field--bad')
					this.classList.remove('input--bad')
				}
			})
		if (text)
			text.addEventListener('input', function () {
				setText('rvChars', String(this.value.length))
				if (this.value.trim().length >= 10) {
					var g = $('gText')
					if (g) g.classList.remove('field--bad')
					this.classList.remove('input--bad')
				}
			})

		/* отправка */
		var form = $('rvForm')
		if (form)
			form.addEventListener('submit', function (e) {
				e.preventDefault()
				var ok = true,
					first = null
				var nm = $('rvName'),
					tx = $('rvText')

				if (!nm || nm.value.trim().length < 2) {
					var g1 = $('gName')
					if (g1) g1.classList.add('field--bad')
					if (nm) nm.classList.add('input--bad')
					ok = false
					first = first || nm
				}
				if (!picked) {
					var g2 = $('gRating')
					if (g2) g2.classList.add('field--bad')
					ok = false
					first = first || (stars && stars.querySelector('[data-star]'))
				}
				if (!tx || tx.value.trim().length < 10) {
					var g3 = $('gText')
					if (g3) g3.classList.add('field--bad')
					if (tx) tx.classList.add('input--bad')
					ok = false
					first = first || tx
				}
				if (!ok) {
					if (first && first.focus) first.focus()
					return
				}

				var btn = $('rvSubmit')
				if (btn) btn.disabled = true
				setText('rvSubmitText', 'Отправляем…')
				var sp = $('rvSpin')
				if (sp) sp.classList.add('is-on')

				Store.add({ name: nm.value.trim(), rating: picked, text: tx.value.trim() })
					.then(function (item) {
						state.items.unshift(item)
						state.filter = 'all'
						state.sort = 'new'
						state.shown = PER
						render()

						var fw = $('rvFormWrap'),
							sc = $('rvSuccess')
						if (fw) fw.hidden = true
						if (sc) sc.hidden = false
						setText('rvSuccessName', item.name)
						var ss = $('rvSuccessStars')
						if (ss) ss.innerHTML = starsHTML(item.rating, 20)
						var f = sc ? focusables(sc) : []
						if (f[0]) f[0].focus()
						toast('Спасибо! Ваш отзыв опубликован')
					})
					.catch(function () {
						var g = $('gText')
						if (g) g.classList.add('field--bad')
						var err = $('rvFormError')
						if (err) {
							err.hidden = false
							err.textContent =
								'Не удалось сохранить отзыв. Проверьте соединение и попробуйте ещё раз.'
						}
					})
					.finally(function () {
						if (btn) btn.disabled = false
						setText('rvSubmitText', 'Отправить отзыв')
						if (sp) sp.classList.remove('is-on')
					})
			})

		on('rvDoneClose', 'click', function () {
			closeModal()
		})
		on('rvAgain', 'click', function () {
			var err = $('rvFormError')
			if (err) err.hidden = true
			resetForm()
			var n = $('rvName')
			if (n) n.focus()
		})

		/* якоря */
		document.querySelectorAll('a[href^="#"]').forEach(function (a) {
			a.addEventListener('click', function (e) {
				var h = this.getAttribute('href')
				if (h === '#' || h === '#top') {
					e.preventDefault()
					closeMenu()
					scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
					return
				}
				var t = document.querySelector(h)
				if (!t) return
				e.preventDefault()
				closeMenu()
				var off =
					parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--head-lift')) ||
					62
				scrollTo({
					top: Math.max(0, t.getBoundingClientRect().top + scrollY - off - 14),
					behavior: reduced ? 'auto' : 'smooth',
				})
			})
		})

		setText('siteYear', String(new Date().getFullYear()))
	}

	/* ============================ СТАРТ ============================ */
	function reveal() {
		if (reduced || !('IntersectionObserver' in window)) {
			document.querySelectorAll('.rv').forEach(function (e) {
				e.classList.add('rv--in')
			})
			return
		}
		var io = new IntersectionObserver(
			function (en) {
				en.forEach(function (x) {
					if (x.isIntersecting) {
						x.target.classList.add('rv--in')
						io.unobserve(x.target)
					}
				})
			},
			{ threshold: 0.06, rootMargin: '0px 0px -4% 0px' },
		)
		document.querySelectorAll('.rv').forEach(function (el, i) {
			el.style.transitionDelay = Math.min(i, 6) * 70 + 'ms'
			io.observe(el)
		})
	}

	function start() {
		bind()
		reveal()
		render()
		Store.list().then(function (items) {
			state.items = items
			state.loading = false
			var src = $('rvSource')
			if (src) {
				src.hidden = false
				src.dataset.mode = Store.mode
				var t = src.querySelector('span')
				if (t) t.textContent = Store.note
			}
			render()
		})
	}

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
	else start()
})()

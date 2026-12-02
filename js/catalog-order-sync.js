/* ==========================================================================
   СОСТОЯНИЕ КНОПОК «ЗАКАЗАТЬ»
   --------------------------------------------------------------------------
   Подключение — одна строка в catalog.html, ПОСЛЕ остальных скриптов:

     <script src="js/catalog-data.js" defer></script>
     <script src="js/catalog.js" defer></script>
     <script src="js/catalog-order-sync.js" defer></script>   ← добавить

   --------------------------------------------------------------------------
   Что делает:
     • товар убрали из корзины (ведро, «−» до нуля, «Очистить») →
       кнопка снова «Заказать» / «Запросить», зелёное состояние снимается;
     • товар вернули через «Вернуть» → кнопка снова «В подборке ✓»;
     • сетка перерисовалась фильтрами → состояние восстанавливается;
     • счётчики корзины в шапке и нижней панели приводятся в соответствие.

   Чего НЕ делает: не добавляет и не удаляет позиции, не открывает панели,
   не перехватывает клики, не вмешивается в сравнение и «Подробнее».
   ========================================================================== */
;(function () {
	'use strict'
	if (window.__wmOrderSync) return
	window.__wmOrderSync = true

	/* Ключи, под которыми корзина может храниться в разных сборках проекта. */
	var KEYS = ['wm-cart', 'wc-cart', 'vm-cart']
	var IN_LABEL = 'В подборке ✓'
	var pristine = new WeakMap()
	var busy = false
	var raf = 0

	/* ---------------------- стили состояния (одна вставка) ---------------------- */
	function injectStyle() {
		if (document.getElementById('wm-order-sync-style')) return
		var s = document.createElement('style')
		s.id = 'wm-order-sync-style'
		s.textContent =
			'[data-order].wcos-in{' +
			'background:linear-gradient(135deg,var(--pa-f,var(--cat-green-fill,#2EE6A8)),var(--pa,var(--cat-green,#047857)))!important;' +
			'color:#04140E!important;border-color:rgba(255,255,255,.3)!important;' +
			'box-shadow:0 6px 18px rgba(46,230,168,.28)!important}' +
			'[data-order].wcos-in:hover{transform:translateY(-2px)}'
		document.head.appendChild(s)
	}

	/* ---------------------- чтение корзины ---------------------- */
	function activeCart() {
		for (var i = 0; i < KEYS.length; i++) {
			try {
				var raw = localStorage.getItem(KEYS[i])
				if (raw == null) continue
				var arr = JSON.parse(raw)
				if (Array.isArray(arr) && arr.length) return arr
			} catch (e) {}
		}
		return []
	}
	function cartIds() {
		var set = Object.create(null)
		activeCart().forEach(function (l) {
			if (!l) return
			var id = typeof l === 'string' ? l : l.id
			if (id != null) set[String(id)] = true
		})
		return set
	}

	/* ---------------------- данные о товаре ---------------------- */
	function product(id) {
		var raw = window.VM_CATALOG
		if (!raw || !Array.isArray(raw.products)) return null
		for (var i = 0; i < raw.products.length; i++) {
			if (String(raw.products[i].id) === String(id)) return raw.products[i]
		}
		return null
	}
	function isRequest(p) {
		return !!p && (p.price == null || p.stock === 'order')
	}

	/* Базовая подпись зависит от места кнопки — как в исходной разметке. */
	function baseLabel(btn, p) {
		var saved = pristine.get(btn)
		if (saved) return saved
		var req = isRequest(p)
		if (btn.closest('#detailPanel')) return req ? 'Запросить цену и срок' : 'Заказать с монтажом'
		return req ? 'Запросить' : 'Заказать'
	}
	function isInText(t) {
		return /в\s+подборке/i.test(t || '')
	}

	/* ---------------------- синхронизация ---------------------- */
	function sync() {
		busy = true
		var ids = cartIds()

		document.querySelectorAll('[data-order]').forEach(function (btn) {
			var id = btn.getAttribute('data-order')
			if (!id) return
			var p = product(id)
			var on = !!ids[String(id)]
			var target = btn.querySelector('[data-order-label]') || btn
			var current = (target.textContent || '').trim()

			/* Запоминаем исходную подпись ТОЛЬКО когда товара нет в корзине.
			   Именно из-за отсутствия этой проверки кнопка «залипала». */
			if (!on && current && !isInText(current) && !pristine.has(btn)) {
				pristine.set(btn, current)
			}

			var want = on ? IN_LABEL : baseLabel(btn, p)
			if (current !== want) target.textContent = want

			btn.classList.toggle('wcos-in', on)
			btn.classList.toggle('is-in', on)
			btn.classList.toggle('wc-in', on)
			btn.setAttribute('aria-pressed', String(on))
			btn.setAttribute(
				'aria-label',
				on
					? 'Открыть подборку'
					: (isRequest(p) ? 'Запросить цену и срок' : 'Добавить в подборку') +
							(p && p.model ? ': ' + p.model : ''),
			)
		})

		/* счётчики */
		var n = activeCart().length
		;['headerCartCount', 'barCartCount', 'mobileCartCount', 'wcHeadN', 'wcBarN'].forEach(
			function (id) {
				var el = document.getElementById(id)
				if (!el) return
				if (el.textContent !== String(n)) el.textContent = String(n)
				el.hidden = n === 0
			},
		)
		;['headerCartBtn', 'wcHeadBtn', 'wcBarBtn'].forEach(function (id) {
			var el = document.getElementById(id)
			if (el) el.classList.toggle('has-items', n > 0)
		})

		requestAnimationFrame(function () {
			busy = false
		})
	}

	function schedule() {
		if (raf) cancelAnimationFrame(raf)
		raf = requestAnimationFrame(function () {
			raf = 0
			sync()
		})
	}
	/* Несколько проходов — на случай отложенной перерисовки корзины/сетки. */
	function scheduleBurst() {
		schedule()
		setTimeout(schedule, 60)
		setTimeout(schedule, 220)
		setTimeout(schedule, 500)
	}

	/* ---------------------- уведомления о записи корзины ---------------------- */
	function patchStorage() {
		if (!window.localStorage) return
		var proto = Object.getPrototypeOf(localStorage) || localStorage
		var origSet = proto.setItem
		var origRemove = proto.removeItem
		var origClear = proto.clear
		if (typeof origSet !== 'function') return

		proto.setItem = function (k, v) {
			var r = origSet.apply(this, arguments)
			if (KEYS.indexOf(String(k)) >= 0) scheduleBurst()
			return r
		}
		proto.removeItem = function (k) {
			var r = origRemove.apply(this, arguments)
			if (KEYS.indexOf(String(k)) >= 0) scheduleBurst()
			return r
		}
		proto.clear = function () {
			var r = origClear.apply(this, arguments)
			scheduleBurst()
			return r
		}
	}

	/* ---------------------- наблюдение за перерисовкой ---------------------- */
	function observe() {
		if (!window.MutationObserver) return
		var mo = new MutationObserver(function () {
			if (busy) return
			schedule()
		})
		;['catGrid', 'detailPanel', 'comparePanel', 'cartList', 'wcList'].forEach(function (id) {
			var el = document.getElementById(id)
			if (el) mo.observe(el, { childList: true, subtree: true })
		})
	}

	/* ---------------------- страховка на клики ---------------------- */
	function bindClicks() {
		document.addEventListener(
			'click',
			function (e) {
				var t = e.target
				if (!t || !t.closest) return
				var hit = t.closest(
					'[data-order],[data-rm],[data-wcrm],[data-qty],[data-wcq],' +
						'#cartClear,#wcClear,#cartUndoBtn,#wcUndoBtn,#cartCheckout,#wcCheckout',
				)
				if (hit) scheduleBurst()
			},
			true,
		)
	}

	/* ---------------------- старт ---------------------- */
	function start() {
		injectStyle()
		patchStorage()
		observe()
		bindClicks()
		window.addEventListener('storage', function (e) {
			if (!e.key || KEYS.indexOf(e.key) >= 0) scheduleBurst()
		})
		;['wm:cart-changed', 'wc:cart-changed', 'cart:changed'].forEach(function (n) {
			document.addEventListener(n, scheduleBurst)
			window.addEventListener(n, scheduleBurst)
		})
		scheduleBurst()
		window.addEventListener('load', scheduleBurst)
	}

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
	else start()
})()

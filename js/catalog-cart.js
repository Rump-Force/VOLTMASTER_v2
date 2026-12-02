/* ==========================================================================
   КОРЗИНА-ПОДБОРКА · отдельный модуль поверх вашего catalog.js
   --------------------------------------------------------------------------
   ПОДКЛЮЧЕНИЕ в catalog.html — две строки, больше ничего менять не нужно:

     <link rel="stylesheet" href="css/catalog.css" />
     <link rel="stylesheet" href="css/catalog-cart.css" />   ← ДОБАВИТЬ

     <script src="js/catalog-data.js" defer></script>
     <script src="js/catalog.js" defer></script>
     <script src="js/catalog-cart.js" defer></script>        ← ДОБАВИТЬ

   --------------------------------------------------------------------------
   Модуль НЕ трогает фильтры, сравнение, «Подробнее», поиск, сортировку,
   шапку, меню и валидацию формы. Он только:
     • рисует свою кнопку корзины и свою выдвижную панель;
     • перехватывает клик по [data-order] в capture-фазе, чтобы вместо
       мгновенного открытия формы товар попадал в подборку;
     • по «Оформить заявку» открывает ВАШУ модалку вашей же кнопкой
       и подставляет в неё список позиций.
   ========================================================================== */
;(function () {
	'use strict'
	if (window.__wcCart) return
	window.__wcCart = true

	var $ = function (id) {
		return document.getElementById(id)
	}
	var KEY = 'wc-cart'
	var MAX = 99

	function esc(s) {
		return String(s == null ? '' : s)
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;')
	}
	function money(v) {
		return Math.round(Number(v) || 0).toLocaleString('ru-RU') + ' ₽'
	}
	function plural(n, f) {
		var a = Math.abs(n) % 100,
			b = a % 10
		if (a > 10 && a < 20) return f[2]
		if (b > 1 && b < 5) return f[1]
		if (b === 1) return f[0]
		return f[2]
	}
	function setText(id, v) {
		var e = $(id)
		if (e) e.textContent = v
	}
	function on(id, ev, fn) {
		var e = $(id)
		if (e) e.addEventListener(ev, fn)
		return e
	}
	function sel(list) {
		for (var i = 0; i < list.length; i++) {
			var e = document.querySelector(list[i])
			if (e) return e
		}
		return null
	}

	/* ======================= СОСТОЯНИЕ ======================= */
	var lines = []
	try {
		lines = (JSON.parse(localStorage.getItem(KEY) || '[]') || [])
			.filter(function (l) {
				return l && l.id
			})
			.map(function (l) {
				return {
					id: String(l.id),
					qty: Math.max(1, Math.min(MAX, Number(l.qty) || 1)),
					brand: l.brand || '',
					name: l.name || String(l.id),
					sku: l.sku || '',
					price: l.price == null ? null : Number(l.price),
					hue: l.hue || '',
					group: l.group || '',
				}
			})
	} catch (e) {
		lines = []
	}

	var undoSnap = null
	var isOpen = false
	var lastFocus = null

	function save() {
		try {
			localStorage.setItem(KEY, JSON.stringify(lines))
		} catch (e) {}
	}
	function has(id) {
		return lines.some(function (l) {
			return l.id === String(id)
		})
	}
	function totals() {
		var sum = 0,
			ask = 0,
			units = 0
		lines.forEach(function (l) {
			units += l.qty
			if (l.price == null) ask += l.qty
			else sum += l.price * l.qty
		})
		return { positions: lines.length, units: units, sum: sum, ask: ask }
	}

	/* ======================= ДАННЫЕ О ТОВАРЕ ======================= */
	function hueOf(node) {
		if (!node) return ''
		var m = String(node.className || '').match(/(?:cat-hue--|hue--)[\w-]+/)
		return m ? m[0] : ''
	}
	function fromDataset(id) {
		var raw = window.VM_CATALOG
		if (!raw || !Array.isArray(raw.products)) return null
		var p = null
		for (var i = 0; i < raw.products.length; i++)
			if (String(raw.products[i].id) === String(id)) {
				p = raw.products[i]
				break
			}
		if (!p) return null
		var card = document.querySelector('#catGrid [data-id="' + cssId(id) + '"]')
		return {
			id: String(p.id),
			brand: p.brand || '',
			name: p.model || String(p.id),
			sku: p.sku || '',
			price: p.price == null ? null : Number(p.price),
			hue: hueOf(card),
			group: p.group || '',
		}
	}
	function cssId(id) {
		return window.CSS && CSS.escape ? CSS.escape(String(id)) : String(id).replace(/"/g, '\\"')
	}
	function fromDom(id) {
		var card = document.querySelector('#catGrid [data-id="' + cssId(id) + '"]')
		if (card) {
			var b = card.querySelector('.pcard__brand')
			var n = card.querySelector('.pcard__name')
			var pr = card.querySelector('.pcard__price b')
			var digits = pr ? pr.textContent.replace(/[^\d]/g, '') : ''
			return {
				id: String(id),
				brand: b ? (b.childNodes[0] ? b.childNodes[0].textContent : b.textContent).trim() : '',
				name: n ? n.textContent.trim() : String(id),
				sku: '',
				price: digits ? Number(digits) : null,
				hue: hueOf(card),
				group: '',
			}
		}
		var panel = $('detailPanel')
		if (panel && panel.querySelector('[data-order="' + cssId(id) + '"]')) {
			var t = panel.querySelector('.cat-modal__title, .mhead__title')
			var e = panel.querySelector('.cat-modal__eyebrow, .mhead__eyebrow')
			var p2 = panel.querySelector('.cat-detail__price b, .detail__price b')
			var s2 = panel.querySelector('.cat-modal__sku, .mhead__sku')
			var d2 = p2 ? p2.textContent.replace(/[^\d]/g, '') : ''
			return {
				id: String(id),
				brand: e ? e.textContent.split('·')[0].trim() : '',
				name: t ? t.textContent.trim() : String(id),
				sku: s2 ? (s2.textContent.match(/Артикул\s+(\S+)/) || [])[1] || '' : '',
				price: d2 ? Number(d2) : null,
				hue: hueOf(panel),
				group: '',
			}
		}
		return null
	}
	function resolve(id) {
		return (
			fromDataset(id) ||
			fromDom(id) || {
				id: String(id),
				brand: '',
				name: String(id),
				sku: '',
				price: null,
				hue: '',
				group: '',
			}
		)
	}
	function artFor(id) {
		var node =
			document.querySelector('#catGrid [data-id="' + cssId(id) + '"] .pcard__art svg') ||
			document.querySelector('#catGrid [data-id="' + cssId(id) + '"] .pcard__art img') ||
			document.querySelector('#detailPanel .cat-gal__main svg') ||
			document.querySelector('#detailPanel .gal__main svg') ||
			document.querySelector('#comparePanel .cat-compare__art svg') ||
			document.querySelector('#comparePanel .compare__art svg')
		if (node) {
			var c = node.cloneNode(true)
			c.removeAttribute('id')
			c.setAttribute('aria-hidden', 'true')
			return c.outerHTML
		}
		return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="color:var(--hf,var(--wc-cyan-f))" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>'
	}

	/* ======================= РАЗМЕТКА ======================= */
	var I_CART =
		'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h2l2.4 10.4a2 2 0 0 0 2 1.6h7.2a2 2 0 0 0 2-1.6L21 8H7"/><circle cx="10" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/></svg>'
	var I_X =
		'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'
	var I_TRASH =
		'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/><path d="M10 11v6M14 11v6"/></svg>'

	function build() {
		if ($('wcDrawer')) return

		var scrim = document.createElement('div')
		scrim.className = 'wc-scrim'
		scrim.id = 'wcScrim'
		document.body.appendChild(scrim)

		var d = document.createElement('aside')
		d.className = 'wc-drawer'
		d.id = 'wcDrawer'
		d.setAttribute('role', 'dialog')
		d.setAttribute('aria-modal', 'true')
		d.setAttribute('aria-labelledby', 'wcTitle')
		d.setAttribute('aria-hidden', 'true')
		d.innerHTML =
			'<div class="wc-head"><div>' +
			'<p class="wc-eyebrow">Подборка комплектующих</p>' +
			'<h2 class="wc-title" id="wcTitle">Мой список</h2>' +
			'<p class="wc-count" id="wcCount">0 позиций</p>' +
			'</div><button class="wc-close" id="wcClose" type="button" aria-label="Закрыть подборку">' +
			I_X +
			'</button></div>' +
			'<div class="wc-undo" id="wcUndo" hidden><span id="wcUndoText"></span><button type="button" id="wcUndoBtn">Вернуть</button></div>' +
			'<div class="wc-body">' +
			'<div class="wc-empty" id="wcEmpty">' +
			I_CART +
			'<h3>Подборка пуста</h3>' +
			'<p>Нажимайте «Заказать» на карточках — позиции появятся здесь. Оплата не нужна, это список для инженера.</p>' +
			'<button type="button" id="wcEmptyGo">Перейти к каталогу</button>' +
			'</div>' +
			'<ul class="wc-list" id="wcList" hidden></ul>' +
			'</div>' +
			'<div class="wc-foot" id="wcFoot" hidden>' +
			'<div class="wc-sum">' +
			'<div class="wc-row"><span>Позиций в подборке</span><b id="wcPos">0</b></div>' +
			'<div class="wc-row"><span>Всего единиц</span><b id="wcUnits">0</b></div>' +
			'<div class="wc-row wc-row--total"><span>Оборудование, ориентировочно</span><b id="wcSum">—</b></div>' +
			'</div>' +
			'<p class="wc-note" id="wcNote"></p>' +
			'<div class="wc-acts">' +
			'<button class="wc-checkout" id="wcCheckout" type="button">Оформить заявку</button>' +
			'<div class="wc-sub">' +
			'<button class="wc-mini" id="wcContinue" type="button">Продолжить подбор</button>' +
			'<button class="wc-mini wc-mini--danger" id="wcClear" type="button">Очистить</button>' +
			'</div>' +
			'</div>' +
			'</div>'
		document.body.appendChild(d)

		var t = document.createElement('div')
		t.className = 'wc-toast'
		t.id = 'wcToast'
		t.hidden = true
		document.body.appendChild(t)

		var actions = sel(['.header__actions', '.header__act', '.header__in'])
		if (actions && !$('wcHeadBtn')) {
			var b = document.createElement('button')
			b.type = 'button'
			b.className = 'wc-head-btn'
			b.id = 'wcHeadBtn'
			b.setAttribute('aria-label', 'Открыть подборку')
			b.innerHTML = I_CART + '<span class="wc-head-btn__n" id="wcHeadN" hidden>0</span>'
			var burger = actions.querySelector('.burger-btn, .burger')
			if (burger) actions.insertBefore(b, burger)
			else actions.appendChild(b)
			b.addEventListener('click', function () {
				open(b)
			})
		}

		var bar = document.querySelector('.cat-bar')
		if (bar && !$('wcBarBtn')) {
			var bb = document.createElement('button')
			bb.type = 'button'
			bb.className = 'wc-bar-btn'
			bb.id = 'wcBarBtn'
			bb.setAttribute('aria-label', 'Открыть подборку')
			bb.innerHTML = I_CART + '<span class="wc-bar-btn__n" id="wcBarN" hidden>0</span>'
			bar.appendChild(bb)
			bb.addEventListener('click', function () {
				open(bb)
			})
		}
	}

	/* ======================= ОТРИСОВКА ======================= */
	function syncBadges() {
		var n = totals().positions
		;[
			['wcHeadN', 'wcHeadBtn'],
			['wcBarN', 'wcBarBtn'],
		].forEach(function (p) {
			var badge = $(p[0]),
				btn = $(p[1])
			if (badge) {
				badge.textContent = n
				badge.hidden = n === 0
			}
			if (btn) btn.classList.toggle('wc-has', n > 0)
		})
	}
	function syncOrderButtons() {
		document.querySelectorAll('[data-order]').forEach(function (btn) {
			var id = btn.getAttribute('data-order')
			var on = has(id)
			if (btn.dataset.wcOrig === undefined) btn.dataset.wcOrig = btn.textContent.trim()
			btn.classList.toggle('wc-in', on)
			var want = on ? 'В подборке ✓' : btn.dataset.wcOrig
			var lbl = btn.querySelector('[data-order-label]')
			if (lbl) {
				if (lbl.textContent !== want) lbl.textContent = want
			} else if (btn.textContent.trim() !== want) btn.textContent = want
		})
	}
	function syncUndo() {
		var bar = $('wcUndo')
		if (!bar) return
		bar.hidden = !undoSnap
		if (undoSnap) setText('wcUndoText', undoSnap.label)
	}
	function render() {
		var t = totals()
		var list = $('wcList'),
			empty = $('wcEmpty'),
			foot = $('wcFoot')
		if (!list) return
		empty.hidden = t.positions > 0
		list.hidden = t.positions === 0
		foot.hidden = t.positions === 0
		setText('wcCount', t.positions + ' ' + plural(t.positions, ['позиция', 'позиции', 'позиций']))

		list.innerHTML = lines
			.map(function (l) {
				return (
					'<li class="wc-line ' +
					esc(l.hue) +
					'" data-wcline="' +
					esc(l.id) +
					'">' +
					'<span class="wc-line__art">' +
					artFor(l.id) +
					'</span>' +
					'<div class="wc-line__b">' +
					'<p class="wc-line__brand">' +
					esc(l.brand || 'Комплектующее') +
					'</p>' +
					'<h4 class="wc-line__name">' +
					esc(l.name) +
					'</h4>' +
					(l.sku ? '<p class="wc-line__sku">Артикул ' + esc(l.sku) + '</p>' : '') +
					'<div class="wc-line__row">' +
					'<span class="wc-step">' +
					'<button type="button" data-wcq="-1" data-wcid="' +
					esc(l.id) +
					'" aria-label="' +
					(l.qty === 1
						? 'Убрать ' + esc(l.name) + ' из подборки'
						: 'Уменьшить количество: ' + esc(l.name)) +
					'" title="' +
					(l.qty === 1 ? 'Убрать из подборки' : 'Меньше') +
					'">−</button>' +
					'<b>' +
					l.qty +
					'</b>' +
					'<button type="button" data-wcq="1" data-wcid="' +
					esc(l.id) +
					'" aria-label="Увеличить количество: ' +
					esc(l.name) +
					'" title="Больше"' +
					(l.qty >= MAX ? ' disabled' : '') +
					'>+</button>' +
					'</span>' +
					'<span class="wc-line__price' +
					(l.price == null ? ' wc-line__price--ask' : '') +
					'">' +
					(l.price == null ? 'по запросу' : money(l.price * l.qty)) +
					'</span>' +
					'<button type="button" class="wc-line__rm" data-wcrm="' +
					esc(l.id) +
					'" aria-label="Убрать ' +
					esc(l.name) +
					' из подборки" title="Убрать из подборки">' +
					I_TRASH +
					'</button>' +
					'</div>' +
					'</div>' +
					'</li>'
				)
			})
			.join('')

		setText('wcPos', t.positions)
		setText('wcUnits', t.units)
		setText('wcSum', t.sum > 0 ? money(t.sum) : '—')
		setText(
			'wcNote',
			t.ask > 0
				? t.ask +
						' ' +
						plural(t.ask, ['позиция', 'позиции', 'позиций']) +
						' — цена по запросу, инженер подтвердит в заявке.'
				: 'Все позиции с ценой. Сумма ориентировочная, монтаж считается отдельно.',
		)

		syncUndo()
		syncBadges()
		syncOrderButtons()
		renderLead()
	}
	function commit() {
		save()
		render()
	}

	/* ======================= МУТАЦИИ ======================= */
	function add(id, qty) {
		var info = resolve(id)
		var l = null
		for (var i = 0; i < lines.length; i++)
			if (lines[i].id === String(id)) {
				l = lines[i]
				break
			}
		if (l) {
			l.qty = Math.min(MAX, l.qty + (qty || 1))
			if (info.name && info.name !== l.id) {
				l.name = info.name
				l.brand = info.brand
				l.sku = info.sku
				l.price = info.price
				l.hue = info.hue || l.hue
				l.group = info.group
			}
		} else {
			lines.push({
				id: String(id),
				qty: qty || 1,
				brand: info.brand,
				name: info.name,
				sku: info.sku,
				price: info.price,
				hue: info.hue,
				group: info.group,
			})
		}
		undoSnap = null
		commit()
		toast('Добавлено: ' + info.name)
	}
	function setQty(id, qty) {
		var i = -1
		for (var k = 0; k < lines.length; k++)
			if (lines[k].id === String(id)) {
				i = k
				break
			}
		if (i < 0) return
		if (qty <= 0) {
			remove(id)
			return
		}
		lines[i].qty = Math.min(MAX, qty)
		commit()
	}
	function remove(id) {
		var i = -1
		for (var k = 0; k < lines.length; k++)
			if (lines[k].id === String(id)) {
				i = k
				break
			}
		if (i < 0) return
		var l = lines[i]
		undoSnap = { items: [clone(l)], index: i, label: 'Убрано: ' + l.name }
		lines.splice(i, 1)
		commit()
		toast('Убрано: ' + l.name)
	}
	function clear() {
		if (!lines.length) return
		undoSnap = {
			items: lines.map(clone),
			index: 0,
			label:
				'Подборка очищена — ' +
				lines.length +
				' ' +
				plural(lines.length, ['позиция', 'позиции', 'позиций']),
		}
		lines = []
		commit()
		toast('Подборка очищена')
	}
	function undo() {
		if (!undoSnap) return
		var at = Math.min(undoSnap.index, lines.length)
		undoSnap.items.forEach(function (item, k) {
			var ex = null
			for (var i = 0; i < lines.length; i++)
				if (lines[i].id === item.id) {
					ex = lines[i]
					break
				}
			if (ex) ex.qty = item.qty
			else lines.splice(Math.min(at + k, lines.length), 0, clone(item))
		})
		var wasClear = undoSnap.items.length > 1
		undoSnap = null
		commit()
		toast(wasClear ? 'Подборка возвращена' : 'Позиция возвращена')
	}
	function clone(l) {
		return {
			id: l.id,
			qty: l.qty,
			brand: l.brand,
			name: l.name,
			sku: l.sku,
			price: l.price,
			hue: l.hue,
			group: l.group,
		}
	}

	/* ======================= ПАНЕЛЬ ======================= */
	var FOCUS =
		'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
	function focusables(el) {
		return Array.prototype.slice.call(el.querySelectorAll(FOCUS)).filter(function (e) {
			return e.offsetParent !== null
		})
	}
	function open(trigger) {
		var d = $('wcDrawer'),
			s = $('wcScrim')
		if (!d || isOpen) return
		lastFocus = trigger || document.activeElement
		isOpen = true
		render()
		s.classList.add('wc-open')
		d.classList.add('wc-open')
		d.setAttribute('aria-hidden', 'false')
		document.body.classList.add('wc-lock')
		setTimeout(function () {
			var f = focusables(d)
			if (f[1]) f[1].focus()
			else if (f[0]) f[0].focus()
		}, 150)
	}
	function close() {
		var d = $('wcDrawer'),
			s = $('wcScrim')
		if (!d || !isOpen) return
		isOpen = false
		s.classList.remove('wc-open')
		d.classList.remove('wc-open')
		d.setAttribute('aria-hidden', 'true')
		document.body.classList.remove('wc-lock')
		if (lastFocus && lastFocus.focus) lastFocus.focus()
		lastFocus = null
	}

	/* ======================= УВЕДОМЛЕНИЕ ======================= */
	var tIn = null,
		tOut = null
	function toast(text) {
		var el = $('wcToast')
		if (!el) return
		clearTimeout(tIn)
		clearTimeout(tOut)
		el.textContent = text
		el.hidden = false
		void el.offsetWidth
		el.classList.add('wc-on')
		tIn = setTimeout(function () {
			el.classList.remove('wc-on')
			tOut = setTimeout(function () {
				el.hidden = true
			}, 320)
		}, 1200)
	}

	/* ======================= ЗАЯВКА (ваша модалка) ======================= */
	function leadHost() {
		return $('leadFormWrap') || document.querySelector('#leadModal .order__form') || null
	}
	function renderLead() {
		var box = $('wcLeadBox')
		if (!box) return
		var t = totals()
		if (!t.positions) {
			box.hidden = true
			return
		}
		box.hidden = false
		box.innerHTML =
			'<p class="wc-lead__t"><span>Подборка в заявке</span><b>' +
			t.positions +
			' ' +
			plural(t.positions, ['позиция', 'позиции', 'позиций']) +
			' · ' +
			t.units +
			' шт</b></p>' +
			'<ul>' +
			lines
				.map(function (l) {
					return (
						'<li><span>' +
						esc(l.brand ? l.brand + ' ' : '') +
						esc(l.name) +
						'</span><b>×' +
						l.qty +
						'</b></li>'
					)
				})
				.join('') +
			'</ul>' +
			'<p class="wc-lead__sum"><span>Ориентировочно за оборудование</span><b>' +
			(t.sum > 0 ? money(t.sum) : 'по запросу') +
			'</b></p>'
	}
	function ensureLeadBox() {
		var host = leadHost()
		if (!host) return
		if ($('wcLeadBox')) {
			renderLead()
			return
		}
		var box = document.createElement('div')
		box.className = 'wc-lead'
		box.id = 'wcLeadBox'
		var anchor = $('leadModalSub') || $('leadSub') || host.querySelector('.order__sub')
		if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor.nextSibling)
		else host.insertBefore(box, host.firstChild)
		renderLead()
	}
	function checkout() {
		if (!lines.length) return
		close()

		/* открываем вашу модалку вашей же кнопкой — вся ваша логика сохраняется */
		var trigger = $('headerCtaBtn') || $('mobileCtaBtn') || $('contactsSwitchToLead')
		if (trigger) trigger.click()
		else {
			var m = $('leadModal')
			if (m) {
				m.classList.add('active')
				m.classList.add('is-open')
				m.setAttribute('aria-hidden', 'false')
				document.body.classList.add('scroll-locked')
			}
		}

		setTimeout(function () {
			var t = totals()
			var title = $('leadModalTitle') || $('leadTitle')
			var sub = $('leadModalSub') || $('leadSub')
			if (title)
				title.textContent =
					'Заявка на подборку · ' +
					t.positions +
					' ' +
					plural(t.positions, ['позиция', 'позиции', 'позиций'])
			if (sub)
				sub.textContent =
					'Инженер получит список позиций, подтвердит наличие, срок и совместимость с вашей сетью. Монтаж и материалы считаются отдельно.'

			var s = $('leadSelect')
			if (s) {
				var groups = {}
				lines.forEach(function (l) {
					if (l.group) groups[l.group] = true
				})
				var keys = Object.keys(groups)
				var map = {
					stab: 'Стабилизатор напряжения',
					inv: 'Инвертор',
					batt: 'Аккумуляторные батареи',
					kit: 'Комплекс под ключ',
					part: 'Защитная автоматика',
				}
				var want = keys.length === 1 && map[keys[0]] ? map[keys[0]] : 'Комплекс под ключ'
				var ok = Array.prototype.some.call(s.options, function (o) {
					return o.value === want || o.text === want
				})
				if (ok) s.value = want
			}
			var taskBtns = document.querySelectorAll('#leadTaskGrid [data-task]')
			if (taskBtns.length) {
				var g = {}
				lines.forEach(function (l) {
					if (l.group) g[l.group] = true
				})
				var kk = Object.keys(g)
				var pick = kk.length === 1 ? kk[0] : 'kit'
				taskBtns.forEach(function (b) {
					if (b.dataset.task === pick) b.click()
				})
			}

			ensureLeadBox()
			var name = $('leadName')
			if (name) name.focus()
		}, 70)
	}
	function watchSuccess() {
		if (!window.MutationObserver) return
		var fire = function () {
			if (!lines.length) return
			lines = []
			undoSnap = null
			commit()
		}
		var a = $('leadSuccessWrap')
		if (a)
			new MutationObserver(function () {
				if (a.classList.contains('active')) fire()
			}).observe(a, { attributes: true, attributeFilter: ['class'] })
		var b = $('leadSuccess')
		if (b)
			new MutationObserver(function () {
				if (!b.hidden) fire()
			}).observe(b, { attributes: true, attributeFilter: ['hidden'] })
	}

	/* ======================= ПЕРЕХВАТ «ЗАКАЗАТЬ» ======================= */
	function intercept(e) {
		var t = e.target
		if (!t || !t.closest) return
		var btn = t.closest('[data-order]')
		if (!btn) return
		e.preventDefault()
		e.stopPropagation()

		var id = btn.getAttribute('data-order')
		if (!id) return
		if (!has(id))
			add(id, 1)

			/* закрываем модалку товара/сравнения их же кнопкой, чтобы панель была видна */
		;['detailModal', 'compareModal'].forEach(function (mid) {
			var m = $(mid)
			if (m && (m.classList.contains('active') || m.classList.contains('is-open'))) {
				var c = m.querySelector('[data-close]')
				if (c) c.click()
			}
		})
		open(btn)
	}

	/* ======================= СОБЫТИЯ ======================= */
	function bind() {
		document.addEventListener('click', intercept, true)

		on('wcScrim', 'click', close)
		on('wcClose', 'click', close)
		on('wcContinue', 'click', function () {
			close()
			var g = $('catGrid')
			if (g) {
				var top = g.getBoundingClientRect().top
				if (top < 110)
					window.scrollTo({ top: Math.max(0, window.scrollY + top - 130), behavior: 'smooth' })
			}
		})
		on('wcEmptyGo', 'click', function () {
			close()
			var g = $('catGrid')
			if (g) {
				var top = g.getBoundingClientRect().top
				if (top < 110)
					window.scrollTo({ top: Math.max(0, window.scrollY + top - 130), behavior: 'smooth' })
			}
		})
		on('wcClear', 'click', clear)
		on('wcUndoBtn', 'click', undo)
		on('wcCheckout', 'click', checkout)

		var list = $('wcList')
		if (list)
			list.addEventListener('click', function (e) {
				var q = e.target.closest('[data-wcq]')
				if (q) {
					e.preventDefault()
					var id = q.getAttribute('data-wcid'),
						l = null
					for (var i = 0; i < lines.length; i++)
						if (lines[i].id === id) {
							l = lines[i]
							break
						}
					if (l) setQty(id, l.qty + Number(q.getAttribute('data-wcq')))
					return
				}
				var rm = e.target.closest('[data-wcrm]')
				if (rm) {
					e.preventDefault()
					remove(rm.getAttribute('data-wcrm'))
				}
			})

		document.addEventListener('keydown', function (e) {
			if (!isOpen) return
			if (e.key === 'Escape') {
				e.preventDefault()
				close()
				return
			}
			if (e.key === 'Tab') {
				var d = $('wcDrawer'),
					f = focusables(d)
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

		/* ваш catalog.js перерисовывает сетку и панели — возвращаем подписи */
		if (window.MutationObserver) {
			var mo = new MutationObserver(function () {
				syncOrderButtons()
			})
			;['catGrid', 'detailPanel', 'comparePanel'].forEach(function (id) {
				var el = $(id)
				if (el) mo.observe(el, { childList: true })
			})
		}
	}

	/* ======================= СТАРТ ======================= */
	function start() {
		build()
		bind()
		render()
		watchSuccess()
	}
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
	else start()
})()

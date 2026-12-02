/* ==========================================================================
   DETAILS — владеет #detailModal / #detailPanel.
   Реагирует только на [data-details]. Ничего не знает о корзине и сравнении.
   ========================================================================== */
;(function () {
	'use strict'
	if (!window.WM) return
	window.WM.register('details', 20, function (WM) {
		const {
			$,
			esc,
			nf,
			byId,
			hue,
			art,
			bus,
			layers,
			VIEWS,
			VIEW_LABEL,
			SECT,
			GROUP,
			STOCK,
			warranty,
			unitPower,
			priceText,
		} = WM
		const panel = $('detailPanel'),
			modal = $('detailModal')
		if (!panel || !modal) return
		let currentId = null

		layers.register('details', {
			el: modal,
			onClose() {
				currentId = null
			},
		})

		function open(id, trigger) {
			const p = byId(id)
			if (!p) return
			currentId = id
			const views = VIEWS[p.group] || ['front']
			const sections = ['elec', 'mech', 'service']
				.map(sec => {
					const rows = p.specRows.filter(r => r.section === sec)
					if (!rows.length) return ''
					return `<div class="specs__group"><h4 class="specs__title">${esc(SECT[sec])}</h4><table class="specs__table"><tbody>${rows.map(r => `<tr><th scope="row">${esc(r.label)}</th><td>${esc(r.value)}</td></tr>`).join('')}</tbody></table></div>`
				})
				.join('')
			const similar = WM.data.products
				.filter(x => x.id !== p.id && x.cat === p.cat)
				.sort(
					(a, b) =>
						Math.abs((a.power || 0) - (p.power || 0)) - Math.abs((b.power || 0) - (p.power || 0)),
				)
				.slice(0, 3)

			panel.className = 'modal__panel modal__panel--wide detail ' + hue(p)
			panel.innerHTML = `<div class="mhead"><div><p class="mhead__eyebrow">${esc(p.brand)} · ${GROUP[p.group] || ''}</p><h2 class="mhead__title" id="detailTitle">${esc(p.model)}</h2><p class="mhead__sku">Артикул ${esc(p.sku)} · <button type="button" data-copy-sku="${esc(p.sku)}">скопировать</button></p></div><button class="mhead__close" type="button" data-details-close aria-label="Закрыть карточку"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></div>
			<div class="detail__grid">
				<div>
					<div class="gal__main" id="galMain" data-zoom="0" role="button" tabindex="0" aria-label="Увеличить изображение">${art(p, 'front')}<span class="gal__tag">${VIEW_LABEL.front}</span></div>
					<div class="gal__thumbs">${views.map(v => `<button type="button" class="gal__thumb" data-detail-view="${v}" aria-pressed="${v === 'front'}" aria-label="${VIEW_LABEL[v]}">${art(p, v)}</button>`).join('')}</div>
					<p class="gal__note">Изображения — векторные технические схемы модели. Фотографию конкретного экземпляра со склада отправим по запросу.</p>
				</div>
				<div>
					<div class="detail__price${p.price == null ? ' detail__price--order' : ''}"><b>${priceText(p)}</b><span class="pbadge pbadge--${p.stock}">${p.stock === 'in' ? '<i class="pbadge__dot"></i>' : ''}${STOCK[p.stock]}</span><span>${p.stock === 'order' ? 'Поставка 3–14 дней' : 'Отгружаем со склада'}</span></div>
					<p class="detail__desc">${esc(p.desc || '')}</p>
					<dl class="detail__meta">
						<div><dt>Назначение</dt><dd>${esc(p.purpose.join(' · ') || '—')}</dd></div>
						<div><dt>Гарантия</dt><dd>${warranty(p.warranty)}</dd></div>
						${p.power != null ? `<div><dt>Номинал</dt><dd>${nf(p.power)} ${unitPower(p)}</dd></div>` : ''}
						${p.capacity != null ? `<div><dt>Запас энергии</dt><dd>${nf(p.capacity, 2)} кВт·ч</dd></div>` : ''}
						${p.phases ? `<div><dt>Фазность</dt><dd>${p.phases === 3 ? '3 фазы · 380 В' : '1 фаза · 220 В'}</dd></div>` : ''}
						${p.tech ? `<div><dt>Технология</dt><dd>${esc(WM.data.tech[p.tech] || p.tech)}</dd></div>` : ''}
						${p._mount ? `<div><dt>Исполнение</dt><dd>${esc(WM.MOUNT[p._mount])}</dd></div>` : ''}
						${p._vin ? `<div><dt>Вход</dt><dd>${p._vin[0]}–${p._vin[1]} В</dd></div>` : ''}
					</dl>
					<div class="detail__actions">
						<button type="button" class="btn btn--cu" data-cart="${esc(p.id)}"><span data-cart-label>Заказать</span></button>
						<button type="button" class="btn btn--ghost" data-compare="${esc(p.id)}" aria-pressed="false"><span data-compare-full>Добавить к сравнению</span></button>
					</div>
					<p class="detail__ship"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg><span>Онлайн-оплаты и курьерской доставки нет: подборка уходит инженеру, он подтверждает наличие и привозит оборудование в день монтажа.</span></p>
				</div>
			</div>
			<div class="specs"><h3 class="specs__title specs__title--main">Технические характеристики</h3>${sections || '<p class="gal__note">Характеристики уточняются у инженера.</p>'}</div>
			${similar.length ? `<div class="similar"><h3 class="specs__title specs__title--main">Похожие модели</h3><div class="similar__row">${similar.map(s => `<button type="button" class="similar__card ${hue(s)}" data-details="${esc(s.id)}"><span class="similar__art">${art(s, 'front')}</span><span><span class="similar__n">${esc(s.brand)} ${esc(s.model)}</span><span class="similar__p">${priceText(s)}</span></span></button>`).join('')}</div></div>` : ''}`

			layers.open('details', trigger)
			bus.emit('details:opened', { id: id })
		}

		/* единственный делегат на документ — только свои атрибуты */
		document.addEventListener('click', e => {
			const btn = e.target.closest('[data-details]')
			if (btn) {
				e.preventDefault()
				open(btn.dataset.details, btn)
			}
		})

		/* внутренние элементы окна */
		panel.addEventListener('click', e => {
			if (e.target.closest('[data-details-close]')) {
				e.preventDefault()
				layers.close('details')
				return
			}
			const th = e.target.closest('[data-detail-view]')
			if (th) {
				e.preventDefault()
				const p = byId(currentId),
					main = $('galMain')
				if (!p || !main) return
				const v = th.dataset.detailView
				main.innerHTML = art(p, v) + `<span class="gal__tag">${VIEW_LABEL[v]}</span>`
				main.dataset.zoom = '0'
				panel
					.querySelectorAll('[data-detail-view]')
					.forEach(b => b.setAttribute('aria-pressed', String(b === th)))
				return
			}
			const main = e.target.closest('#galMain')
			if (main) {
				main.dataset.zoom = main.dataset.zoom === '1' ? '0' : '1'
				return
			}
			const cp = e.target.closest('[data-copy-sku]')
			if (cp) {
				e.preventDefault()
				const v = cp.dataset.copySku
				const done = () => {
					cp.textContent = 'скопировано ✓'
					setTimeout(() => {
						cp.textContent = 'скопировать'
					}, 1600)
				}
				if (navigator.clipboard && isSecureContext)
					navigator.clipboard.writeText(v).then(done, done)
				else {
					const ta = document.createElement('textarea')
					ta.value = v
					ta.style.position = 'fixed'
					ta.style.opacity = '0'
					document.body.appendChild(ta)
					ta.select()
					try {
						document.execCommand('copy')
					} catch (x) {}
					document.body.removeChild(ta)
					done()
				}
			}
		})
		panel.addEventListener('keydown', e => {
			if (e.target.id === 'galMain' && (e.key === 'Enter' || e.key === ' ')) {
				e.preventDefault()
				e.target.click()
			}
		})
	})
})()

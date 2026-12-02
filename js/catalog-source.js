/* ==========================================================================
   DATA SOURCE — WordPress (ACF) → REST → local demo.
   Removing catalog-data.js after the WP bridge is connected changes nothing:
   every spec row carries its own label + section, so catalog.js never edits.
   ========================================================================== */
window.VMCatalogSource = (function () {
	'use strict'

	const CFG = Object.assign(
		{ mode: 'auto', endpoint: '', pageSize: 12, showSourceBadge: true },
		window.VM_CATALOG_CONFIG || {},
	)

	const SECTIONS = {
		elec: 'Электрические параметры',
		mech: 'Конструктив и эксплуатация',
		service: 'Стандарты и поставка',
	}

	const DEMO_SCHEMA = {
		stab: [
			['range', 'Диапазон входного напряжения', 'elec'],
			['out', 'Выходное напряжение', 'elec'],
			['acc', 'Точность стабилизации', 'elec'],
			['speed', 'Быстродействие', 'elec'],
			['steps', 'Число ступеней', 'elec'],
			['eff', 'КПД', 'elec'],
			['overload', 'Перегрузочная способность', 'elec'],
			['bypass', 'Байпас', 'elec'],
			['noise', 'Шум', 'mech'],
			['ip', 'Степень защиты', 'mech'],
			['temp', 'Температура', 'mech'],
			['size', 'Габариты (Ш×В×Г)', 'mech'],
			['weight', 'Масса', 'mech'],
			['mount', 'Исполнение', 'mech'],
		],
		inv: [
			['pv', 'Макс. мощность PV', 'elec'],
			['batt', 'Батарея: напряжение / ток', 'elec'],
			['ac', 'Выход AC', 'elec'],
			['mppt', 'MPPT', 'elec'],
			['eff', 'Макс. КПД', 'elec'],
			['switch', 'Переключение на резерв', 'elec'],
			['parallel', 'Параллельная работа', 'elec'],
			['com', 'Интерфейсы и мониторинг', 'elec'],
			['ip', 'Степень защиты', 'mech'],
			['temp', 'Температура', 'mech'],
			['size', 'Габариты (Ш×В×Г)', 'mech'],
			['weight', 'Масса', 'mech'],
			['mount', 'Исполнение', 'mech'],
		],
		batt: [
			['chem', 'Химия элементов', 'elec'],
			['volt', 'Номинальное напряжение', 'elec'],
			['ah', 'Ёмкость', 'elec'],
			['energy', 'Запас энергии', 'elec'],
			['dod', 'Рекомендуемая глубина разряда', 'elec'],
			['cycles', 'Ресурс циклов', 'elec'],
			['current', 'Ток заряда / разряда', 'elec'],
			['bms', 'BMS и связь', 'elec'],
			['parallel', 'Параллельное расширение', 'elec'],
			['ip', 'Степень защиты', 'mech'],
			['temp', 'Температура', 'mech'],
			['size', 'Габариты (Ш×В×Г)', 'mech'],
			['weight', 'Масса', 'mech'],
			['mount', 'Исполнение', 'mech'],
		],
		kit: [
			['composition', 'Состав комплекта', 'elec'],
			['ac', 'Мощность / выход', 'elec'],
			['energy', 'Запас энергии', 'elec'],
			['switch', 'Переключение на резерв', 'elec'],
			['protection', 'Защита в щите', 'elec'],
			['cable', 'Кабельная линия', 'elec'],
			['mount', 'Размещение', 'mech'],
			['size', 'Требуемая зона / габарит', 'mech'],
			['weight', 'Масса комплекта', 'mech'],
			['ip', 'Степень защиты щита', 'mech'],
			['term', 'Срок монтажа', 'service'],
		],
		part: [
			['type', 'Тип устройства', 'elec'],
			['poles', 'Полюсность', 'elec'],
			['rated', 'Номинальный ток', 'elec'],
			['curve', 'Характеристика', 'elec'],
			['breaking', 'Отключающая способность', 'elec'],
			['impulse', 'Импульсный ток', 'elec'],
			['up', 'Уровень защиты Up', 'elec'],
			['positions', 'Положения', 'elec'],
			['volt', 'Рабочее напряжение', 'elec'],
			['cores', 'Жилы и сечение', 'elec'],
			['material', 'Материал', 'elec'],
			['insulation', 'Изоляция', 'elec'],
			['ampacity', 'Допустимый ток', 'elec'],
			['length', 'Длина', 'elec'],
			['modules', 'Модульность', 'elec'],
			['buses', 'Шины', 'elec'],
			['std', 'Стандарт', 'service'],
			['mount', 'Монтаж', 'mech'],
			['width', 'Ширина на рейке', 'mech'],
			['size', 'Габариты', 'mech'],
			['weight', 'Масса', 'mech'],
			['ip', 'Степень защиты', 'mech'],
			['temp', 'Температура', 'mech'],
		],
	}

	const GROUP_OF_CAT = {
		'stab-1': 'stab',
		'stab-3': 'stab',
		'inv-hybrid': 'inv',
		'inv-offgrid': 'inv',
		'inv-ongrid': 'inv',
		'batt-lfp': 'batt',
		'batt-agm': 'batt',
		kit: 'kit',
		part: 'part',
	}

	const num = v => (v === '' || v == null ? null : Number(v))
	const arr = v =>
		Array.isArray(v)
			? v.filter(Boolean)
			: typeof v === 'string' && v
				? v.split(',').map(s => s.trim())
				: []
	const demo = () => window.VM_CATALOG || null

	function normalizeDemo(raw) {
		const products = (raw.products || []).map(p =>
			Object.assign({}, p, {
				specRows: (DEMO_SCHEMA[p.group] || [])
					.filter(([k]) => p.s && p.s[k] != null)
					.map(([key, label, section]) => ({ key, label, section, value: String(p.s[k]) })),
				images: [],
				purpose: arr(p.purpose),
				warranty: num(p.warranty) || 12,
				pop: num(p.pop) || 50,
			}),
		)
		return {
			products,
			cats: raw.cats || [],
			purposes: raw.purposes || [],
			tech: raw.tech || {},
			battTypes: raw.battTypes || {},
			sections: SECTIONS,
		}
	}

	function normalizeWP(payload) {
		const d = demo() || {}
		const products = (payload.products || []).map(r => {
			const cat = r.category || 'part'
			const group = r.group || GROUP_OF_CAT[cat] || 'part'
			const rows = Array.isArray(r.specs)
				? r.specs
						.filter(s => s && s.value != null && s.value !== '')
						.map((s, i) => ({
							key: s.key || 'acf_' + i,
							label: s.label || s.key || 'Параметр ' + (i + 1),
							section: SECTIONS[s.section] ? s.section : 'elec',
							value: String(s.value),
						}))
				: []
			const images = arr(r.gallery)
				.map(g =>
					typeof g === 'string'
						? { src: g, alt: r.model || '' }
						: { src: g.url || g.src, alt: g.alt || r.model || '' },
				)
				.filter(i => i.src)
			return {
				id: String(r.id || r.sku),
				sku: r.sku || String(r.id || ''),
				brand: r.brand || '—',
				model: r.model || r.title || '—',
				cat,
				group,
				tech: r.tech || null,
				battType: r.battery_type || null,
				phases: num(r.phases),
				power: num(r.power_kva) != null ? num(r.power_kva) : num(r.power_kw),
				capacity: num(r.capacity_kwh),
				volt: num(r.voltage),
				ah: num(r.ah),
				price: num(r.price),
				stock: ['in', 'low', 'order'].includes(r.stock) ? r.stock : 'order',
				warranty: num(r.warranty_months) || 12,
				pop: num(r.popularity) || 50,
				isNew: !!r.is_new,
				isHit: !!r.is_hit,
				purpose: arr(r.purpose),
				desc: r.short_desc || '',
				images,
				specRows: rows,
				s: rows.reduce((a, x) => ((a[x.key] = x.value), a), {}),
			}
		})
		return {
			products,
			cats: payload.categories && payload.categories.length ? payload.categories : d.cats || [],
			purposes: payload.purposes && payload.purposes.length ? payload.purposes : d.purposes || [],
			tech: payload.tech || d.tech || {},
			battTypes: payload.battTypes || d.battTypes || {},
			sections: SECTIONS,
		}
	}

	function tag(data, mode, label, note, error) {
		return Object.assign(data, {
			mode,
			label,
			note,
			error: error || null,
			count: data.products.length,
			endpoint: CFG.endpoint,
			configMode: CFG.mode,
			pageSize: CFG.pageSize,
			showSourceBadge: CFG.showSourceBadge,
		})
	}

	function empty(error) {
		const d = demo() || {}
		return tag(
			{
				products: [],
				cats: d.cats || [],
				purposes: [],
				tech: {},
				battTypes: {},
				sections: SECTIONS,
			},
			'empty',
			'Нет данных',
			'',
			error,
		)
	}

	async function load() {
		const inline = window.VM_CATALOG_WP
		if (CFG.mode !== 'demo') {
			if (inline && Array.isArray(inline.products) && inline.products.length) {
				return tag(
					normalizeWP(inline),
					'wp',
					'WordPress · ACF',
					'Данные из WordPress. Файл catalog-data.js можно отключить — каталог продолжит работать без изменений.',
				)
			}
			if (CFG.endpoint) {
				try {
					const res = await fetch(CFG.endpoint, { headers: { Accept: 'application/json' } })
					if (res.ok) {
						const json = await res.json()
						if (json && Array.isArray(json.products) && json.products.length) {
							return tag(
								normalizeWP(json),
								'wp',
								'WordPress · REST',
								'Данные из REST-маршрута ' +
									CFG.endpoint +
									'. Файл catalog-data.js можно отключить.',
							)
						}
					}
				} catch (e) {
					/* fall through */
				}
			}
			if (CFG.mode === 'wp')
				return empty(
					'Режим «wp» включён, но данные WordPress не получены. Проверьте PHP-мост и endpoint.',
				)
		}
		const d = demo()
		if (!d || !Array.isArray(d.products) || !d.products.length)
			return empty('Не найден catalog-data.js и нет данных WordPress.')
		return tag(
			normalizeDemo(d),
			'demo',
			'Демо-витрина',
			'Загружен локальный catalog-data.js — витрина работает без сервера. При переходе на WordPress достаточно отключить этот файл.',
		)
	}

	return { load, normalizeWP, normalizeDemo, SECTIONS }
})()

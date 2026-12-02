const $ = id => document.getElementById(id)
const on = (id, ev, fn, opt) => {
	const el = $(id)
	if (el) el.addEventListener(ev, fn, opt)
	return el
}
const root = document.documentElement
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const PAGE = 12

const esc = s =>
	String(s == null ? '' : s)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
const nf = (v, d) =>
	Number(v || 0).toLocaleString('ru-RU', {
		minimumFractionDigits: d || 0,
		maximumFractionDigits: d === undefined ? 1 : d,
	})
const money = v => Math.round(v).toLocaleString('ru-RU') + ' ₽'
function plural(n, f) {
	const a = Math.abs(n) % 100,
		b = a % 10
	if (a > 10 && a < 20) return f[2]
	if (b > 1 && b < 5) return f[1]
	if (b === 1) return f[0]
	return f[2]
}

/* ======================= СХЕМА ХАРАКТЕРИСТИК ======================= */
const SCHEMA = {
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
const SECT = {
	elec: 'Электрические параметры',
	mech: 'Конструктив и эксплуатация',
	service: 'Стандарты и поставка',
}
const HUE = {
	'stab-1': 'cu',
	'stab-3': 'cu',
	'inv-hybrid': 'vi',
	'inv-offgrid': 'mi',
	'inv-ongrid': 'ar',
	'batt-lfp': 'pa',
	'batt-agm': 'br',
	kit: 'em',
	part: 'ox',
}
const CAT_HUE = { all: 'cu', stab: 'cu', inv: 'ar', batt: 'pa', kit: 'em', part: 'ox' }
const GROUP = {
	stab: 'Стабилизатор',
	inv: 'Инвертор',
	batt: 'Аккумулятор',
	kit: 'Комплект',
	part: 'Автоматика',
}
const STOCK = { in: 'В наличии', low: 'Мало', order: 'Под заказ' }
const MOUNT = { wall: 'Настенный', floor: 'Напольный', rack: 'В стойку 19″', din: 'На DIN-рейку' }
const hue = p => 'hue--' + (HUE[p.cat] || 'cu')

/* ======================= ДАННЫЕ ======================= */
const RAW = window.VM_CATALOG
const PRODUCTS = (RAW && Array.isArray(RAW.products) ? RAW.products : []).map(p => {
	const s = p.s || {}
	const rows = (SCHEMA[p.group] || [])
		.filter(([k]) => s[k] != null)
		.map(([key, label, section]) => ({ key, label, section, value: String(s[key]) }))
	const vin = (() => {
		const m = String(s.range || '')
			.replace(/[×x]/g, ' ')
			.match(/(\d+)\s*[–\-—]\s*(\d+)/)
		return m ? [Number(m[1]), Number(m[2])] : null
	})()
	const mt = (() => {
		const t = String(s.mount || '').toLowerCase()
		if (t.includes('din') || t.includes('рейк')) return 'din'
		if (t.includes('19') || t.includes('стойк') || t.includes('стоечн')) return 'rack'
		if (t.includes('стен')) return 'wall'
		if (t.includes('напол')) return 'floor'
		return null
	})()
	return Object.assign({}, p, {
		s,
		specRows: rows,
		_vin: vin,
		_mount: mt,
		purpose: Array.isArray(p.purpose) ? p.purpose : [],
		warranty: Number(p.warranty) || 12,
		pop: Number(p.pop) || 50,
	})
})
const CATS = (RAW && RAW.cats) || []
const PURPOSES = (RAW && RAW.purposes) || []
const TECH = (RAW && RAW.tech) || {}
const BATT = (RAW && RAW.battTypes) || {}
const brands = Array.from(new Set(PRODUCTS.map(p => p.brand))).sort((a, b) =>
	a.localeCompare(b, 'ru'),
)
const byId = id => PRODUCTS.find(p => p.id === id)
const catById = id => CATS.find(c => c.id === id)
const maxOf = (f, def) => Math.max(def, ...PRODUCTS.map(p => p[f] || 0))
const LIM = {
	power: [0, Math.ceil(maxOf('power', 10) / 5) * 5],
	cap: [0, Math.ceil(maxOf('capacity', 5))],
	price: [0, Math.ceil(maxOf('price', 100000) / 50000) * 50000],
	vin: [90, 160],
}
const priceText = p => (p.price == null ? 'Цена по запросу' : money(p.price))
const unitPower = p => (p.group === 'stab' ? 'кВА' : 'кВт')
const warrantyText = m =>
	m >= 12
		? m % 12 === 0
			? m / 12 + ' ' + plural(m / 12, ['год', 'года', 'лет'])
			: m + ' мес'
		: m + ' мес'
function keySpecs(p) {
	const out = []
	if (p.power != null) out.push(['Мощность', nf(p.power) + ' ' + unitPower(p)])
	if (p.capacity != null) out.push(['Ёмкость', nf(p.capacity, 2) + ' кВт·ч'])
	if (p.phases) out.push(['Фазы', p.phases === 3 ? '3 × 220 В' : '1 × 220 В'])
	if (p.tech) out.push(['Тип', TECH[p.tech] || p.tech])
	if (p.battType)
		out.push([BATT[p.battType] || p.battType, (p.volt || '') + ' В · ' + (p.ah || '') + ' А·ч'])
	;['acc', 'range', 'cycles', 'switch', 'rated', 'cores', 'impulse', 'eff'].forEach(k => {
		if (out.length < 4 && p.s[k]) {
			const row = p.specRows.find(r => r.key === k)
			out.push([
				row ? row.label.split(':')[0].replace('Диапазон входного напряжения', 'Вход') : k,
				k === 'cycles' ? String(p.s[k]).split('@')[0].trim() + ' цикл.' : p.s[k],
			])
		}
	})
	return out.slice(0, 4)
}

/* ======================= ГРАФИКА ======================= */
let uid = 0
function frame(inner, label) {
	const n = ++uid
	return `<svg viewBox="0 0 400 300" role="img" aria-label="${esc(label)}" preserveAspectRatio="xMidYMid meet"><defs><pattern id="g${n}" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="var(--art-grid)" stroke-width="1"/></pattern><linearGradient id="b${n}" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="var(--art-body)"/><stop offset="1" stop-color="var(--art-body-2)"/></linearGradient><linearGradient id="a${n}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="var(--hf)"/><stop offset="1" stop-color="var(--hf)" stop-opacity=".15"/></linearGradient></defs><rect width="400" height="300" fill="url(#g${n})"/><ellipse cx="200" cy="272" rx="116" ry="10" fill="var(--hf)" opacity=".12"/>${inner.replace(/BODY/g, `url(#b${n})`).replace(/ACC/g, `url(#a${n})`)}</svg>`
}
const txt = (x, y, s, sz, f, w, a) =>
	`<text x="${x}" y="${y}" font-family="'JetBrains Mono',monospace" font-size="${sz}" font-weight="${w || 600}" fill="${f}" text-anchor="${a || 'start'}">${esc(s)}</text>`
const dsp = (x, y, s, sz, f, a) =>
	`<text x="${x}" y="${y}" font-family="Oswald,sans-serif" font-size="${sz}" font-weight="600" letter-spacing=".06em" fill="${f}" text-anchor="${a || 'start'}">${esc(s)}</text>`
const vent = (x, y, w, n) =>
	Array.from(
		{ length: n },
		(_, i) =>
			`<rect x="${x}" y="${y + i * 7}" width="${w}" height="3" rx="1.5" fill="var(--art-edge)" opacity=".5"/>`,
	).join('')
const screw = (x, y, l) =>
	`<circle cx="${x}" cy="${y}" r="7" fill="var(--brass)" stroke="rgba(70,48,10,.45)"/><path d="M${x - 4} ${y}h8" stroke="#43310A" stroke-width="1.6"/>${txt(x, y + 22, l, 8, 'var(--tx-2)', 700, 'middle')}`

function artStab(p, v) {
	const b = p.brand.toUpperCase()
	if (v === 'term')
		return frame(
			`<rect x="70" y="40" width="260" height="220" rx="6" fill="BODY" stroke="var(--art-edge)"/>${dsp(200, 68, 'КЛЕММНАЯ КОЛОДКА', 12, 'var(--tx-2)', 'middle')}<rect x="92" y="92" width="216" height="66" rx="4" fill="var(--art-screen)" stroke="var(--art-edge)"/>${[0, 1, 2, 3, 4, 5].map(i => screw(114 + i * 35, 125, ['L', 'N', 'PE', 'L′', 'N′', 'PE′'][i])).join('')}<rect x="92" y="186" width="216" height="46" rx="4" fill="var(--art-body-2)" stroke="var(--art-edge)"/>${dsp(200, 206, 'БАЙПАС 1-0-2', 10, 'var(--tx-2)', 'middle')}<rect x="150" y="214" width="100" height="9" rx="4" fill="ACC"/>${txt(200, 250, 'Момент 2.5 Н·м · НШВИ обязателен', 8, 'var(--tx-3)', 600, 'middle')}`,
			p.model + ' — клеммы',
		)
	if (v === 'dims') {
		const d = (p.s.size || '—').split('×').map(s => parseInt(s) || 0)
		return frame(
			`<rect x="120" y="60" width="160" height="180" rx="5" fill="none" stroke="var(--art-edge)" stroke-dasharray="5 4"/><path d="M120 252h160M120 248v8M280 248v8" stroke="var(--hf)" stroke-width="1.4"/>${txt(200, 268, (d[0] || '—') + ' мм', 10, 'var(--tx)', 700, 'middle')}<path d="M300 60v180M296 60h8M296 240h8" stroke="var(--hf)" stroke-width="1.4"/>${txt(316, 154, (d[1] || '—') + ' мм', 10, 'var(--tx)', 700, 'middle')}${dsp(200, 44, 'ГАБАРИТЫ И ЗАЗОРЫ', 11, 'var(--tx-2)', 'middle')}<path d="M100 60v180" stroke="var(--art-edge)" stroke-dasharray="3 4"/>${txt(86, 154, '100 мм', 8, 'var(--tx-3)', 700, 'middle')}${txt(200, 150, 'вентиляционный', 9, 'var(--tx-3)', 600, 'middle')}${txt(200, 164, 'зазор по бокам', 9, 'var(--tx-3)', 600, 'middle')}`,
			p.model + ' — габариты',
		)
	}
	if (v === 'scheme')
		return frame(
			`${dsp(200, 34, 'СХЕМА ПОДКЛЮЧЕНИЯ', 11, 'var(--tx-2)', 'middle')}<rect x="24" y="110" width="86" height="60" rx="5" fill="var(--art-body-2)" stroke="var(--ox)"/>${dsp(67, 136, 'СЕТЬ', 11, 'var(--ox)', 'middle')}${txt(67, 152, p.s.range || '150–260 В', 8, 'var(--tx-2)', 600, 'middle')}<rect x="152" y="98" width="98" height="84" rx="5" fill="BODY" stroke="var(--hf)" stroke-width="2"/>${dsp(201, 132, 'СТАБИЛИЗАТОР', 9, 'var(--tx)', 'middle')}${txt(201, 164, (p.power || '') + ' кВА', 10, 'var(--hf)', 700, 'middle')}<rect x="292" y="110" width="86" height="60" rx="5" fill="var(--art-body-2)" stroke="var(--pa)"/>${dsp(335, 136, 'ДОМ', 11, 'var(--pa)', 'middle')}${txt(335, 152, '220 В ' + (p.s.acc || '±2%'), 8, 'var(--tx-2)', 600, 'middle')}<path d="M110 140h42M250 140h42" stroke="var(--hf)" stroke-width="2.4"/><path d="M144 135l8 5-8 5M284 135l8 5-8 5" fill="var(--hf)"/><path d="M67 110V70h268v40" fill="none" stroke="var(--br)" stroke-width="1.6" stroke-dasharray="6 4"/>${txt(201, 62, 'сервисный байпас', 8, 'var(--br)', 700, 'middle')}<path d="M201 182v34" stroke="var(--art-edge)" stroke-width="1.6"/>${txt(201, 232, 'PE · контур заземления', 8, 'var(--tx-2)', 700, 'middle')}${txt(200, 266, 'УЗИП класса 2 — до стабилизатора', 8, 'var(--tx-3)', 600, 'middle')}`,
			p.model + ' — схема',
		)
	return frame(
		`<rect x="112" y="42" width="176" height="216" rx="6" fill="BODY" stroke="var(--art-edge)"/><rect x="124" y="42" width="152" height="4" rx="2" fill="ACC"/>${dsp(132, 74, b, 13, 'var(--tx)')}${txt(268, 74, p.phases === 3 ? '3Ф' : '1Ф', 10, 'var(--hf)', 700, 'end')}<rect x="132" y="88" width="136" height="62" rx="4" fill="var(--art-screen)" stroke="var(--art-edge)"/><path d="M148 132 A44 44 0 0 1 236 132" fill="none" stroke="var(--art-edge)" stroke-width="1"/><path d="M192 132 L222 104" stroke="var(--ox-f)" stroke-width="2" stroke-linecap="round"/><circle cx="192" cy="132" r="4" fill="var(--brass)"/>${txt(252, 112, '220', 12, 'var(--pa-f)', 700, 'end')}${txt(252, 126, 'В', 8, 'var(--tx-2)', 600, 'end')}${txt(148, 146, 'НОРМА', 7, 'var(--pa)', 700)}${vent(132, 168, 136, 5)}${dsp(132, 230, p.model.length > 20 ? p.model.slice(0, 19) + '…' : p.model, 10, 'var(--tx)')}${txt(132, 246, (p.power || '') + ' кВА · ' + (TECH[p.tech] || ''), 8, 'var(--tx-2)', 600)}`,
		b + ' ' + p.model,
	)
}
function artInv(p, v) {
	const b = p.brand.toUpperCase()
	if (v === 'term')
		return frame(
			`<rect x="60" y="36" width="280" height="228" rx="6" fill="BODY" stroke="var(--art-edge)"/>${dsp(200, 62, 'НИЖНЯЯ КЛЕММНАЯ ЗОНА', 11, 'var(--tx-2)', 'middle')}${['PV1', 'PV2', 'BAT', 'AC-IN', 'AC-OUT', 'COM'].map((l, i) => screw(96 + i * 42, 112, l)).join('')}<rect x="86" y="158" width="228" height="42" rx="4" fill="var(--art-screen)" stroke="var(--art-edge)"/>${txt(200, 178, 'CAN / RS485 · связь с BMS', 9, 'var(--ar-f)', 700, 'middle')}${txt(200, 192, 'Wi-Fi модуль', 8, 'var(--tx-2)', 600, 'middle')}${vent(86, 214, 228, 4)}${txt(200, 254, 'Момент 2.0 Н·м · сечение по току', 8, 'var(--tx-3)', 600, 'middle')}`,
			p.model + ' — клеммы',
		)
	if (v === 'dims') {
		const d = (p.s.size || '').split('×').map(s => parseInt(s) || 0)
		return frame(
			`<rect x="128" y="46" width="144" height="204" rx="5" fill="none" stroke="var(--art-edge)" stroke-dasharray="5 4"/><path d="M128 262h144M128 258v8M272 258v8" stroke="var(--hf)" stroke-width="1.4"/>${txt(200, 278, (d[0] || '—') + ' мм', 10, 'var(--tx)', 700, 'middle')}<path d="M292 46v204M288 46h8M288 250h8" stroke="var(--hf)" stroke-width="1.4"/>${txt(312, 150, (d[1] || '—') + ' мм', 10, 'var(--tx)', 700, 'middle')}${dsp(200, 32, 'МОНТАЖНЫЕ ЗАЗОРЫ', 11, 'var(--tx-2)', 'middle')}${txt(100, 150, '300 мм', 8, 'var(--tx-3)', 700, 'middle')}${txt(200, 148, 'свободный', 9, 'var(--tx-3)', 600, 'middle')}${txt(200, 162, 'воздух сверху', 9, 'var(--tx-3)', 600, 'middle')}`,
			p.model + ' — габариты',
		)
	}
	if (v === 'scheme')
		return frame(
			`${dsp(200, 30, 'ЭНЕРГОПОТОКИ', 11, 'var(--tx-2)', 'middle')}<rect x="20" y="52" width="80" height="46" rx="4" fill="var(--art-body-2)" stroke="var(--br)"/>${dsp(60, 74, 'PV', 11, 'var(--br)', 'middle')}${txt(60, 88, p.s.pv || '', 7, 'var(--tx-2)', 600, 'middle')}<rect x="20" y="196" width="80" height="46" rx="4" fill="var(--art-body-2)" stroke="var(--pa)"/>${dsp(60, 218, 'АКБ', 11, 'var(--pa)', 'middle')}${txt(60, 232, p.s.batt || 'нет', 7, 'var(--tx-2)', 600, 'middle')}<rect x="300" y="52" width="80" height="46" rx="4" fill="var(--art-body-2)" stroke="var(--ox)"/>${dsp(340, 74, 'СЕТЬ', 11, 'var(--ox)', 'middle')}${txt(340, 88, '220 В', 7, 'var(--tx-2)', 600, 'middle')}<rect x="300" y="196" width="80" height="46" rx="4" fill="var(--art-body-2)" stroke="var(--ar)"/>${dsp(340, 218, 'ДОМ', 11, 'var(--ar)', 'middle')}${txt(340, 232, p.s.ac || '', 7, 'var(--tx-2)', 600, 'middle')}<rect x="146" y="106" width="108" height="86" rx="5" fill="BODY" stroke="var(--hf)" stroke-width="2"/>${dsp(200, 142, 'ИНВЕРТОР', 11, 'var(--tx)', 'middle')}${txt(200, 162, (p.power || '') + ' кВт', 12, 'var(--hf)', 700, 'middle')}${txt(200, 178, p.s.switch || '', 7, 'var(--tx-2)', 600, 'middle')}<path d="M100 75q30 0 46 34M100 219q30 0 46-34M254 140q30 0 46-65M254 150q30 0 46 69" fill="none" stroke="var(--hf)" stroke-width="2"/>${txt(200, 272, 'Резерв за ' + (p.s.switch || '—'), 8, 'var(--tx-3)', 600, 'middle')}`,
			p.model + ' — схема',
		)
	return frame(
		`<rect x="96" y="30" width="208" height="240" rx="6" fill="BODY" stroke="var(--art-edge)"/><rect x="108" y="30" width="184" height="4" rx="2" fill="ACC"/>${Array.from({ length: 9 }, (_, i) => `<rect x="${286 - i * 3}" y="52" width="2" height="196" rx="1" fill="var(--art-edge)" opacity=".55"/>`).join('')}${dsp(114, 64, b, 13, 'var(--tx)')}<rect x="114" y="76" width="130" height="66" rx="4" fill="var(--art-screen)" stroke="var(--art-edge)"/>${txt(126, 104, (p.power || '') + ' кВт', 15, 'var(--ar-f)', 700)}${txt(126, 122, 'PV ' + (p.s.pv || '—'), 8, 'var(--br-f)', 700)}${txt(126, 134, 'BAT ' + (p.s.batt || '—'), 8, 'var(--pa-f)', 700)}${[0, 1, 2, 3].map(i => `<circle cx="${124 + i * 16}" cy="158" r="4" fill="${['var(--pa-f)', 'var(--ar-f)', 'var(--br-f)', 'var(--art-edge)'][i]}"/>`).join('')}${dsp(114, 186, p.model.length > 22 ? p.model.slice(0, 21) + '…' : p.model, 9, 'var(--tx)')}${dsp(114, 202, p.cat === 'inv-hybrid' ? 'ГИБРИДНЫЙ' : p.cat === 'inv-ongrid' ? 'СЕТЕВОЙ' : 'АВТОНОМНЫЙ', 9, 'var(--hf)')}${vent(114, 214, 130, 4)}${txt(114, 258, p.s.ip || '', 8, 'var(--tx-2)', 700)}`,
		b + ' ' + p.model,
	)
}
function artBatt(p, v) {
	const b = p.brand.toUpperCase()
	if (v === 'term')
		return frame(
			`<rect x="66" y="52" width="268" height="196" rx="6" fill="BODY" stroke="var(--art-edge)"/>${dsp(200, 78, 'СИЛОВЫЕ И СИГНАЛЬНЫЕ РАЗЪЁМЫ', 10, 'var(--tx-2)', 'middle')}<circle cx="120" cy="132" r="15" fill="var(--ox-f)" opacity=".9"/>${txt(120, 137, '+', 15, '#FFF6E6', 700, 'middle')}<circle cx="170" cy="132" r="15" fill="var(--art-screen)" stroke="var(--art-edge)"/>${txt(170, 137, '−', 15, 'var(--tx)', 700, 'middle')}${txt(120, 166, 'M8 · 12 Н·м', 8, 'var(--tx-3)', 600, 'middle')}<rect x="220" y="112" width="46" height="34" rx="4" fill="var(--art-screen)" stroke="var(--ar)"/>${txt(243, 133, 'CAN', 8, 'var(--ar-f)', 700, 'middle')}<rect x="276" y="112" width="46" height="34" rx="4" fill="var(--art-screen)" stroke="var(--vi)"/>${txt(299, 133, '485', 8, 'var(--vi-f)', 700, 'middle')}${txt(200, 196, 'Адрес DIP при параллели', 8, 'var(--tx-2)', 600, 'middle')}${[0, 1, 2, 3].map(i => `<rect x="${168 + i * 18}" y="208" width="12" height="18" rx="2" fill="var(--art-body-2)" stroke="var(--art-edge)"/>`).join('')}${txt(200, 240, p.s.parallel || '', 8, 'var(--tx-3)', 600, 'middle')}`,
			p.model + ' — разъёмы',
		)
	if (v === 'dims') {
		const d = (p.s.size || '').split('×').map(s => parseInt(s) || 0)
		return frame(
			`<rect x="104" y="76" width="192" height="150" rx="5" fill="none" stroke="var(--art-edge)" stroke-dasharray="5 4"/><path d="M104 240h192M104 236v8M296 236v8" stroke="var(--hf)" stroke-width="1.4"/>${txt(200, 256, (d[0] || '—') + ' мм', 10, 'var(--tx)', 700, 'middle')}<path d="M316 76v150M312 76h8M312 226h8" stroke="var(--hf)" stroke-width="1.4"/>${txt(338, 154, (d[1] || '—') + ' мм', 10, 'var(--tx)', 700, 'middle')}${dsp(200, 52, 'ГАБАРИТЫ МОДУЛЯ', 11, 'var(--tx-2)', 'middle')}${txt(200, 146, p.s.weight || '', 13, 'var(--hf)', 700, 'middle')}${txt(200, 166, 'крепление в несущую стену', 8, 'var(--tx-3)', 600, 'middle')}`,
			p.model + ' — габариты',
		)
	}
	if (v === 'scheme')
		return frame(
			`${dsp(200, 32, 'ПАРАЛЛЕЛЬНОЕ РАСШИРЕНИЕ', 11, 'var(--tx-2)', 'middle')}${[0, 1, 2].map(i => `<rect x="${52 + i * 104}" y="70" width="88" height="86" rx="5" fill="BODY" stroke="var(--hf)"/>${txt(96 + i * 104, 102, '5.12', 15, 'var(--hf)', 700, 'middle')}${txt(96 + i * 104, 118, 'кВт·ч', 8, 'var(--tx-2)', 600, 'middle')}${txt(96 + i * 104, 138, 'ID ' + (i + 1), 8, 'var(--ar-f)', 700, 'middle')}`).join('')}<path d="M96 156v34h208v-34M200 156v34" stroke="var(--pa-f)" stroke-width="2.4" fill="none"/><rect x="128" y="212" width="144" height="42" rx="5" fill="var(--art-body-2)" stroke="var(--ar)"/>${txt(200, 232, 'ИНВЕРТОР · CAN', 9, 'var(--ar-f)', 700, 'middle')}${txt(200, 246, 'общая шина 51.2 В', 8, 'var(--tx-2)', 600, 'middle')}${txt(200, 274, 'Ёмкость растёт, напряжение остаётся', 8, 'var(--tx-3)', 600, 'middle')}`,
			p.model + ' — схема',
		)
	const bars = Math.max(3, Math.min(5, Math.round((p.capacity || 1) / 3) + 3))
	return frame(
		`<rect x="72" y="66" width="256" height="168" rx="6" fill="BODY" stroke="var(--art-edge)"/><rect x="84" y="66" width="232" height="4" rx="2" fill="ACC"/><rect x="150" y="52" width="100" height="14" rx="6" fill="var(--art-body-2)" stroke="var(--art-edge)"/>${dsp(92, 98, b, 12, 'var(--tx)')}${txt(308, 98, (p.volt || '') + ' В', 10, 'var(--hf)', 700, 'end')}<rect x="92" y="110" width="216" height="52" rx="4" fill="var(--art-screen)" stroke="var(--art-edge)"/>${txt(106, 144, String(p.capacity || '').replace('.', ','), 24, 'var(--pa-f)', 700)}${txt(196, 144, 'кВт·ч', 10, 'var(--tx-2)', 700)}${Array.from({ length: 5 }, (_, i) => `<rect x="${244 + i * 12}" y="124" width="8" height="24" rx="2" fill="${i < bars ? 'var(--pa-f)' : 'var(--art-edge)'}" opacity="${i < bars ? 1 : 0.4}"/>`).join('')}${dsp(92, 186, p.model.length > 24 ? p.model.slice(0, 23) + '…' : p.model, 9, 'var(--tx)')}${txt(92, 202, (p.ah || '') + ' А·ч · ' + (BATT[p.battType] || ''), 8, 'var(--tx-2)', 600)}${txt(92, 218, p.s.cycles || '', 8, 'var(--tx-3)', 600)}${vent(240, 176, 68, 4)}`,
		b + ' ' + p.model,
	)
}
function artKit(p, v) {
	if (v === 'term' || v === 'scheme')
		return frame(
			`${dsp(200, 30, v === 'term' ? 'КОМПОНОВКА ЩИТА' : 'ЛОГИКА РЕЗЕРВА', 11, 'var(--tx-2)', 'middle')}<rect x="52" y="46" width="296" height="204" rx="6" fill="BODY" stroke="var(--art-edge)"/>${[0, 1].map(r => `<rect x="70" y="${70 + r * 74}" width="260" height="9" rx="3" fill="var(--art-body-2)" stroke="var(--art-edge)"/>${Array.from({ length: 10 }, (_, i) => `<rect x="${76 + i * 26}" y="${84 + r * 74}" width="20" height="40" rx="3" fill="var(--art-body-2)" stroke="var(--art-edge)"/><rect x="${82 + i * 26}" y="${94 + r * 74}" width="8" height="12" rx="2" fill="${i < 3 ? 'var(--br-f)' : i < 6 ? 'var(--ar-f)' : 'var(--pa-f)'}"/>`).join('')}`).join('')}${txt(200, 226, 'УЗИП · автоматы · дифзащита · байпас', 9, 'var(--tx-2)', 700, 'middle')}${txt(200, 242, 'маркировка фаз, N и PE по ПУЭ-7', 8, 'var(--tx-3)', 600, 'middle')}`,
			p.model + ' — щит',
		)
	if (v === 'dims')
		return frame(
			`${dsp(200, 40, 'ЗОНА РАЗМЕЩЕНИЯ', 11, 'var(--tx-2)', 'middle')}<rect x="66" y="60" width="268" height="180" rx="5" fill="none" stroke="var(--art-edge)" stroke-dasharray="5 4"/><rect x="82" y="76" width="96" height="148" rx="4" fill="BODY" stroke="var(--br)"/>${dsp(130, 150, 'ЩИТ', 11, 'var(--br)', 'middle')}<rect x="192" y="76" width="60" height="148" rx="4" fill="BODY" stroke="var(--ar)"/>${dsp(222, 150, 'ИНВ.', 10, 'var(--ar)', 'middle')}<rect x="266" y="120" width="56" height="104" rx="4" fill="BODY" stroke="var(--pa)"/>${dsp(294, 172, 'АКБ', 10, 'var(--pa)', 'middle')}${txt(200, 264, p.s.size || '', 10, 'var(--tx)', 700, 'middle')}`,
			p.model + ' — размещение',
		)
	return frame(
		`<rect x="40" y="60" width="130" height="180" rx="6" fill="BODY" stroke="var(--art-edge)"/><rect x="52" y="60" width="106" height="4" rx="2" fill="ACC"/>${dsp(56, 92, 'ЩИТ АВР', 11, 'var(--tx)')}${Array.from({ length: 6 }, (_, i) => `<rect x="${56 + (i % 3) * 34}" y="${104 + Math.floor(i / 3) * 46}" width="26" height="36" rx="3" fill="var(--art-body-2)" stroke="var(--art-edge)"/><rect x="${63 + (i % 3) * 34}" y="${114 + Math.floor(i / 3) * 46}" width="12" height="14" rx="2" fill="${i < 2 ? 'var(--br-f)' : 'var(--ar-f)'}"/>`).join('')}${txt(56, 218, (p.s.protection || '').slice(0, 26), 7, 'var(--tx-2)', 600)}<rect x="188" y="60" width="86" height="180" rx="6" fill="BODY" stroke="var(--ar)"/>${dsp(231, 98, 'ИНВЕРТОР', 9, 'var(--ar)', 'middle')}${txt(231, 132, String(p.power || ''), 22, 'var(--ar-f)', 700, 'middle')}${txt(231, 150, 'кВт', 9, 'var(--tx-2)', 700, 'middle')}${vent(202, 170, 58, 4)}<rect x="292" y="104" width="70" height="136" rx="6" fill="BODY" stroke="var(--pa)"/>${dsp(327, 138, 'АКБ', 10, 'var(--pa)', 'middle')}${txt(327, 168, String(p.capacity || 0).replace('.', ','), 15, 'var(--pa-f)', 700, 'middle')}${txt(327, 184, 'кВт·ч', 8, 'var(--tx-2)', 700, 'middle')}${dsp(200, 270, p.model.length > 28 ? p.model.slice(0, 27) + '…' : p.model, 9, 'var(--tx)', 'middle')}`,
		p.model,
	)
}
function artPart(p, v) {
	if (v === 'term')
		return frame(
			`${dsp(200, 40, 'ПОДКЛЮЧЕНИЕ', 11, 'var(--tx-2)', 'middle')}<rect x="120" y="60" width="160" height="180" rx="5" fill="BODY" stroke="var(--art-edge)"/>${screw(160, 92, 'IN')}${screw(240, 92, 'IN')}${screw(160, 208, 'OUT')}${screw(240, 208, 'OUT')}<rect x="150" y="130" width="100" height="40" rx="4" fill="var(--art-body-2)" stroke="var(--art-edge)"/>${txt(200, 155, p.s.rated || p.s.cores || p.s.impulse || '', 10, 'var(--hf)', 700, 'middle')}${txt(200, 264, 'DIN 35 мм · НШВИ по ПУЭ', 8, 'var(--tx-3)', 600, 'middle')}`,
			p.model + ' — подключение',
		)
	if (v === 'dims')
		return frame(
			`${dsp(200, 44, 'ГАБАРИТ НА РЕЙКЕ', 11, 'var(--tx-2)', 'middle')}<rect x="130" y="66" width="140" height="164" rx="5" fill="none" stroke="var(--art-edge)" stroke-dasharray="5 4"/><path d="M130 244h140M130 240v8M270 240v8" stroke="var(--hf)" stroke-width="1.4"/>${txt(200, 262, p.s.width || p.s.size || '—', 10, 'var(--tx)', 700, 'middle')}${txt(200, 148, p.s.mount || 'DIN 35 мм', 10, 'var(--hf)', 700, 'middle')}`,
			p.model + ' — габарит',
		)
	if (p.s.cores)
		return frame(
			`${dsp(200, 40, 'КАБЕЛЬНАЯ ЛИНИЯ', 11, 'var(--tx-2)', 'middle')}<circle cx="200" cy="150" r="82" fill="none" stroke="var(--art-edge)" stroke-width="20"/><circle cx="200" cy="150" r="82" fill="none" stroke="var(--hf)" stroke-width="14" stroke-dasharray="18 12" opacity=".75"/><circle cx="200" cy="150" r="46" fill="var(--art-body-2)" stroke="var(--art-edge)"/>${txt(200, 146, p.s.cores, 17, 'var(--tx)', 700, 'middle')}${txt(200, 164, 'мм²', 9, 'var(--tx-2)', 700, 'middle')}${txt(200, 262, (p.s.std || '') + ' · медь', 9, 'var(--pa)', 700, 'middle')}`,
			p.model,
		)
	if (p.s.modules)
		return frame(
			`<rect x="86" y="42" width="228" height="216" rx="6" fill="BODY" stroke="var(--art-edge)"/><rect x="98" y="42" width="204" height="4" rx="2" fill="ACC"/><rect x="104" y="62" width="192" height="176" rx="4" fill="var(--art-screen)" opacity=".3" stroke="var(--art-edge)"/>${[0, 1].map(r => Array.from({ length: 9 }, (_, i) => `<rect x="${116 + i * 20}" y="${86 + r * 74}" width="16" height="46" rx="3" fill="var(--art-body-2)" stroke="var(--art-edge)"/>`).join('')).join('')}${txt(200, 252, p.s.modules + ' мод. · ' + (p.s.ip || ''), 9, 'var(--tx)', 700, 'middle')}`,
			p.model,
		)
	return frame(
		`<rect x="132" y="46" width="136" height="208" rx="5" fill="BODY" stroke="var(--art-edge)"/><rect x="144" y="46" width="112" height="4" rx="2" fill="ACC"/>${dsp(148, 78, p.brand.toUpperCase(), 11, 'var(--tx)')}${txt(148, 96, p.s.rated || p.s.type || '', 9, 'var(--hf)', 700)}<rect x="164" y="112" width="72" height="52" rx="4" fill="var(--art-body-2)" stroke="var(--art-edge)"/><rect x="180" y="122" width="40" height="32" rx="3" fill="var(--hf)"/>${txt(200, 145, 'I', 14, '#1A1206', 700, 'middle')}${vent(148, 180, 104, 4)}${txt(148, 234, p.model.slice(0, 22), 8, 'var(--tx-2)', 700)}${txt(148, 248, p.s.width || '', 7, 'var(--tx-3)', 600)}`,
		p.brand + ' ' + p.model,
	)
}
const VIEWS = {
	stab: ['front', 'term', 'dims', 'scheme'],
	inv: ['front', 'term', 'dims', 'scheme'],
	batt: ['front', 'term', 'dims', 'scheme'],
	kit: ['front', 'term', 'dims'],
	part: ['front', 'term', 'dims'],
}
const VIEW_LABEL = {
	front: 'Вид спереди',
	term: 'Клеммы и разъёмы',
	dims: 'Габариты',
	scheme: 'Схема',
}
function art(p, v) {
	if (p.group === 'stab') return artStab(p, v)
	if (p.group === 'inv') return artInv(p, v)
	if (p.group === 'batt') return artBatt(p, v)
	if (p.group === 'kit') return artKit(p, v)
	return artPart(p, v)
}

/* ======================= СОСТОЯНИЕ ======================= */
const state = {
	q: '',
	cat: 'all',
	brands: [],
	phases: 'any',
	tech: [],
	batt: [],
	purpose: [],
	mount: [],
	power: LIM.power.slice(),
	cap: LIM.cap.slice(),
	price: LIM.price.slice(),
	vin: LIM.vin.slice(),
	priced: false,
	stock: 'any',
	warranty: 0,
	sort: 'pop',
	view: 'grid',
	shown: PAGE,
}
let compare = [],
	cart = []
try {
	compare = JSON.parse(localStorage.getItem('wm-compare') || '[]')
		.filter(id => byId(id))
		.slice(0, 4)
} catch (e) {
	compare = []
}
try {
	cart = JSON.parse(localStorage.getItem('wm-cart') || '[]')
		.filter(l => byId(l.id))
		.map(l => ({ id: l.id, qty: Math.max(1, Math.min(99, Number(l.qty) || 1)) }))
} catch (e) {
	cart = []
}
try {
	const v = localStorage.getItem('wm-cat-view')
	if (v === 'list' || v === 'grid') state.view = v
} catch (e) {}
const quickOpen = new Set()
const saveCompare = () => {
	try {
		localStorage.setItem('wm-compare', JSON.stringify(compare))
	} catch (e) {}
}
const saveCart = () => {
	try {
		localStorage.setItem('wm-cart', JSON.stringify(cart))
	} catch (e) {}
}

function catMatch(p, id) {
	if (id === 'all') return true
	const c = catById(id)
	if (!c) return true
	return c.leaf ? p.cat === c.leaf : p.group === c.group
}
const narrowed = k => state[k][0] > LIM[k][0] || state[k][1] < LIM[k][1]
function passes(p, skip) {
	if (skip !== 'cat' && !catMatch(p, state.cat)) return false
	if (skip !== 'q' && state.q) {
		const hay = (
			p.brand +
			' ' +
			p.model +
			' ' +
			p.sku +
			' ' +
			(p.desc || '') +
			' ' +
			(GROUP[p.group] || '') +
			' ' +
			p.purpose.join(' ')
		).toLowerCase()
		if (
			!state.q
				.toLowerCase()
				.split(/\s+/)
				.every(w => hay.includes(w))
		)
			return false
	}
	if (skip !== 'brands' && state.brands.length && !state.brands.includes(p.brand)) return false
	if (
		skip !== 'phases' &&
		state.phases !== 'any' &&
		(!p.phases || String(p.phases) !== state.phases)
	)
		return false
	if (skip !== 'tech' && state.tech.length && (!p.tech || !state.tech.includes(p.tech)))
		return false
	if (skip !== 'batt' && state.batt.length && (!p.battType || !state.batt.includes(p.battType)))
		return false
	if (skip !== 'purpose' && state.purpose.length && !state.purpose.some(x => p.purpose.includes(x)))
		return false
	if (skip !== 'mount' && state.mount.length && (!p._mount || !state.mount.includes(p._mount)))
		return false
	if (
		skip !== 'power' &&
		narrowed('power') &&
		(p.power == null || p.power < state.power[0] || p.power > state.power[1])
	)
		return false
	if (
		skip !== 'cap' &&
		narrowed('cap') &&
		(p.capacity == null || p.capacity < state.cap[0] || p.capacity > state.cap[1])
	)
		return false
	if (
		skip !== 'vin' &&
		narrowed('vin') &&
		(!p._vin || p._vin[0] < state.vin[0] || p._vin[0] > state.vin[1])
	)
		return false
	if (skip !== 'price' && (narrowed('price') || state.priced)) {
		if (p.price == null) {
			if (state.priced) return false
		} else if (p.price < state.price[0] || p.price > state.price[1]) return false
	}
	if (skip !== 'stock' && state.stock !== 'any') {
		if (state.stock === 'in' && p.stock === 'order') return false
		if (state.stock === 'order' && p.stock !== 'order') return false
	}
	if (skip !== 'warranty' && state.warranty && p.warranty < state.warranty) return false
	return true
}
function sortList(list) {
	const s = state.sort,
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
const results = () => sortList(PRODUCTS.filter(p => passes(p)))
function activeCount() {
	let n = 0
	if (state.cat !== 'all') n++
	if (state.q) n++
	n +=
		state.brands.length +
		state.tech.length +
		state.batt.length +
		state.purpose.length +
		state.mount.length
	if (state.phases !== 'any') n++
	;['power', 'cap', 'price', 'vin'].forEach(k => {
		if (narrowed(k)) n++
	})
	if (state.priced) n++
	if (state.stock !== 'any') n++
	if (state.warranty) n++
	return n
}

/* ======================= ДВОЙНОЙ ПОЛЗУНОК ======================= */
function DualRange(host, key, opts) {
	const min = LIM[key][0],
		max = LIM[key][1],
		step = opts.step,
		dec = opts.dec || 0
	host.innerHTML = `<div class="dual"><div class="dual__vals"><label class="dual__field"><span>от</span><input type="text" inputmode="decimal" data-r="min" aria-label="${opts.label} от"></label><span class="dual__sep">—</span><label class="dual__field"><span>до</span><input type="text" inputmode="decimal" data-r="max" aria-label="${opts.label} до"></label></div><div class="dual__track" data-r="track"><div class="dual__inner" data-r="inner"><span class="dual__rail"></span><span class="dual__fill" data-r="fill"></span><span class="dual__thumb" data-r="tmin" role="slider" tabindex="0" aria-label="${opts.label} минимум" aria-valuemin="${min}" aria-valuemax="${max}"></span><span class="dual__thumb dual__thumb--max" data-r="tmax" role="slider" tabindex="0" aria-label="${opts.label} максимум" aria-valuemin="${min}" aria-valuemax="${max}"></span></div></div><div class="dual__scale"><span>${opts.fmt(min)}</span><span>${opts.fmt(max)}</span></div></div>`
	const q = s => host.querySelector('[data-r="' + s + '"]')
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
		const a = state[key][0],
			b = state[key][1]
		tmin.style.left = pct(a) + '%'
		tmax.style.left = pct(b) + '%'
		fill.style.left = pct(a) + '%'
		fill.style.width = Math.max(0, pct(b) - pct(a)) + '%'
		tmin.setAttribute('aria-valuenow', nf(a, dec))
		tmax.setAttribute('aria-valuenow', nf(b, dec))
		tmin.setAttribute('aria-valuetext', opts.fmt(a))
		tmax.setAttribute('aria-valuetext', opts.fmt(b))
		if (document.activeElement !== imin) imin.value = nf(a, dec)
		if (document.activeElement !== imax) imax.value = nf(b, dec)
	}
	function set(w, v, commit) {
		v = Math.min(max, Math.max(min, snap(v)))
		if (w === 0) state[key][0] = Math.min(v, state[key][1])
		else state[key][1] = Math.max(v, state[key][0])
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
			t.setPointerCapture(e.pointerId)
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
			drag = null
			apply()
		})
		t.addEventListener('keydown', e => {
			let v = state[key][w],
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
				set(w, v, true)
			}
		})
	})
	track.addEventListener('pointerdown', e => {
		if (e.target.closest('.dual__thumb')) return
		const v = fromX(e.clientX)
		set(Math.abs(v - state[key][0]) <= Math.abs(v - state[key][1]) ? 0 : 1, v, true)
	})
	;[
		[imin, 0],
		[imax, 1],
	].forEach(([inp, w]) => {
		const commit = () => {
			const v = parseFloat(String(inp.value).replace(/\s/g, '').replace(',', '.'))
			set(w, isNaN(v) ? state[key][w] : v, true)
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

/* ======================= ФИЛЬТРЫ ======================= */
const ranges = {}
let filtersEl = null
function group(name, count, body, hint, off) {
	return `<div class="fgroup${off ? ' fgroup--off' : ''}" data-g="${esc(name)}"><button type="button" class="fgroup__head" data-toggle="${esc(name)}" aria-expanded="true"><span class="fgroup__name">${esc(name)}</span>${count ? `<span class="fgroup__n">${count}</span>` : ''}<svg class="fgroup__chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg></button><div class="fgroup__wrap"><div class="fgroup__body">${body}${hint ? `<p class="fgroup__hint">${hint}</p>` : ''}</div></div></div>`
}
const scopeHas = f =>
	PRODUCTS.some(
		p =>
			catMatch(p, state.cat) && (f === '_vin' ? p._vin : f === '_mount' ? p._mount : p[f]) != null,
	)
function buildFilters() {
	if (!filtersEl) return
	const tree = `<ul class="tree">${CATS.map(c => {
		const n = PRODUCTS.filter(p => passes(p, 'cat') && catMatch(p, c.id)).length
		return `<li><button type="button" class="tree__btn${c.depth ? ' tree__btn--sub' : ''} hue--${CAT_HUE[c.id] || 'cu'}" data-cat="${c.id}" aria-current="${state.cat === c.id}"><span>${esc(c.label)}</span><span class="tree__n">${n}</span></button></li>`
	}).join('')}</ul>`
	const brandRows = brands
		.map(b => {
			const n = PRODUCTS.filter(p => passes(p, 'brands') && p.brand === b).length
			return `<label class="check${n ? '' : ' check--zero'}" data-brand-row="${esc(b)}"><input type="checkbox" data-brand="${esc(b)}" ${state.brands.includes(b) ? 'checked' : ''}><span class="check__box"></span><span>${esc(b)}</span><span class="check__n">${n}</span></label>`
		})
		.join('')
	const seg = (key, opts) =>
		`<div class="seg">${opts.map(o => `<button type="button" class="seg__btn" data-seg="${key}" data-val="${o.v}" aria-pressed="${state[key] === o.v}">${o.l}</button>`).join('')}</div>`
	const checks = (key, map, field) =>
		Object.keys(map)
			.map(k => {
				const n = PRODUCTS.filter(p => passes(p, key) && p[field] === k).length
				return `<label class="check${n ? '' : ' check--zero'}"><input type="checkbox" data-multi="${key}" value="${k}" ${state[key].includes(k) ? 'checked' : ''}><span class="check__box"></span><span>${esc(map[k])}</span><span class="check__n">${n}</span></label>`
			})
			.join('')
	const purpose = PURPOSES.map(x => {
		const n = PRODUCTS.filter(p => passes(p, 'purpose') && p.purpose.includes(x)).length
		return `<button type="button" class="tag" data-purpose="${esc(x)}" aria-pressed="${state.purpose.includes(x)}">${esc(x)} <span class="check__n">${n}</span></button>`
	}).join('')
	filtersEl.innerHTML =
		group('Категория', 0, tree) +
		group(
			'Производитель',
			state.brands.length,
			`<input class="mini-search" type="search" id="brandSearch" placeholder="Найти бренд…" aria-label="Поиск бренда"><div class="checks" id="brandList">${brandRows}</div>`,
		) +
		group(
			'Фазность',
			state.phases !== 'any' ? 1 : 0,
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
			state.tech.length,
			`<div class="checks">${checks('tech', TECH, 'tech')}</div>`,
			'Инверторный — ±2% без ступеней; тиристорный — тихий, с высокой перегрузкой; релейный — бюджетный.',
			!scopeHas('tech'),
		) +
		group(
			'Тип аккумулятора',
			state.batt.length,
			`<div class="checks">${checks('batt', BATT, 'battType')}</div>`,
			'LiFePO₄ — 6000 циклов и 90% полезной ёмкости. AGM/GEL дешевле, но 50–60% и до 900 циклов.',
			!scopeHas('battType'),
		) +
		group('Назначение', state.purpose.length, `<div class="tags">${purpose}</div>`) +
		group(
			'Мощность, кВт / кВА',
			narrowed('power') ? 1 : 0,
			'<div data-range="power"></div>',
			'Для стабилизаторов номинал в кВА, для инверторов и комплектов — активная мощность в кВт.',
			!scopeHas('power'),
		) +
		group(
			'Входное напряжение',
			narrowed('vin') ? 1 : 0,
			'<div data-range="vin"></div>',
			'Нижняя граница рабочего диапазона из паспорта. Чем ниже — тем более просаженную сеть выдержит оборудование.',
			!scopeHas('_vin'),
		) +
		group(
			'Ёмкость АКБ, кВт·ч',
			narrowed('cap') ? 1 : 0,
			'<div data-range="cap"></div>',
			'Запас энергии. Полезно ≈90% у LiFePO₄ и ≈50% у AGM/GEL.',
			!scopeHas('capacity'),
		) +
		group(
			'Исполнение',
			state.mount.length,
			`<div class="checks">${checks('mount', MOUNT, '_mount')}</div>`,
			'Настенные экономят место, напольные мощнее, стоечные 19″ — для серверных.',
			!scopeHas('_mount'),
		) +
		group(
			'Стоимость, ₽',
			narrowed('price') ? 1 : 0,
			`<div data-range="price"></div><label class="toggle"><input type="checkbox" id="onlyPriced" ${state.priced ? 'checked' : ''}><span class="toggle__sw"></span><span>Только с указанной ценой</span></label>`,
			'Позиции «под заказ» без цены остаются в выдаче, пока фильтр цены не сужен.',
		) +
		group(
			'Наличие',
			state.stock !== 'any' ? 1 : 0,
			seg('stock', [
				{ v: 'any', l: 'Все' },
				{ v: 'in', l: 'На складе' },
				{ v: 'order', l: 'Под заказ' },
			]),
			'Под заказ — 3–14 дней со склада поставщика.',
		) +
		group(
			'Гарантия',
			state.warranty ? 1 : 0,
			`<div class="seg">${[0, 12, 24, 36, 60].map(v => `<button type="button" class="seg__btn" data-war="${v}" aria-pressed="${state.warranty === v}">${v ? 'от ' + v / 12 + ' л' : 'Любая'}</button>`).join('')}</div>`,
		)
	ranges.power = DualRange(filtersEl.querySelector('[data-range="power"]'), 'power', {
		step: 0.5,
		dec: 1,
		label: 'Мощность',
		fmt: v => nf(v) + (v >= LIM.power[1] ? '+' : ''),
	})
	ranges.vin = DualRange(filtersEl.querySelector('[data-range="vin"]'), 'vin', {
		step: 5,
		dec: 0,
		label: 'Входное напряжение',
		fmt: v => v + ' В',
	})
	ranges.cap = DualRange(filtersEl.querySelector('[data-range="cap"]'), 'cap', {
		step: 0.1,
		dec: 2,
		label: 'Ёмкость',
		fmt: v => nf(v, 1),
	})
	ranges.price = DualRange(filtersEl.querySelector('[data-range="price"]'), 'price', {
		step: 5000,
		dec: 0,
		label: 'Цена',
		fmt: v => v / 1000 + 'к',
	})
	syncRowMin()
}
function refreshFacets() {
	if (!filtersEl) return
	CATS.forEach(c => {
		const b = filtersEl.querySelector('[data-cat="' + c.id + '"]')
		if (!b) return
		b.setAttribute('aria-current', String(state.cat === c.id))
		b.querySelector('.tree__n').textContent = PRODUCTS.filter(
			p => passes(p, 'cat') && catMatch(p, c.id),
		).length
	})
	brands.forEach(b => {
		const row = filtersEl.querySelector('[data-brand-row="' + CSS.escape(b) + '"]')
		if (!row) return
		const n = PRODUCTS.filter(p => passes(p, 'brands') && p.brand === b).length
		row.querySelector('.check__n').textContent = n
		row.classList.toggle('check--zero', n === 0)
	})
	;[
		['tech', 'tech'],
		['batt', 'battType'],
		['mount', '_mount'],
	].forEach(([key, field]) => {
		filtersEl.querySelectorAll('[data-multi="' + key + '"]').forEach(inp => {
			const n = PRODUCTS.filter(p => passes(p, key) && p[field] === inp.value).length
			const row = inp.closest('.check')
			row.querySelector('.check__n').textContent = n
			row.classList.toggle('check--zero', n === 0)
		})
	})
	PURPOSES.forEach(x => {
		const b = filtersEl.querySelector('[data-purpose="' + CSS.escape(x) + '"]')
		if (b)
			b.querySelector('.check__n').textContent = PRODUCTS.filter(
				p => passes(p, 'purpose') && p.purpose.includes(x),
			).length
	})
	Object.keys(ranges).forEach(k => ranges[k] && ranges[k].paint())
	filtersEl
		.querySelectorAll('[data-seg]')
		.forEach(b => b.setAttribute('aria-pressed', String(state[b.dataset.seg] === b.dataset.val)))
	filtersEl
		.querySelectorAll('[data-war]')
		.forEach(b => b.setAttribute('aria-pressed', String(state.warranty === Number(b.dataset.war))))
	filtersEl
		.querySelectorAll('[data-purpose]')
		.forEach(b => b.setAttribute('aria-pressed', String(state.purpose.includes(b.dataset.purpose))))
	const counts = {
		Производитель: state.brands.length,
		Фазность: state.phases !== 'any' ? 1 : 0,
		'Технология стабилизации': state.tech.length,
		'Тип аккумулятора': state.batt.length,
		Назначение: state.purpose.length,
		'Мощность, кВт / кВА': narrowed('power') ? 1 : 0,
		'Входное напряжение': narrowed('vin') ? 1 : 0,
		'Ёмкость АКБ, кВт·ч': narrowed('cap') ? 1 : 0,
		Исполнение: state.mount.length,
		'Стоимость, ₽': narrowed('price') ? 1 : 0,
		Наличие: state.stock !== 'any' ? 1 : 0,
		Гарантия: state.warranty ? 1 : 0,
	}
	Object.keys(counts).forEach(name => {
		const g = filtersEl.querySelector('[data-g="' + CSS.escape(name) + '"]')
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
		const g = filtersEl.querySelector('[data-g="' + CSS.escape(name) + '"]')
		if (g) g.classList.toggle('fgroup--off', off[name])
	})
}

/* ======================= КАРТОЧКИ ======================= */
let grid = null,
	endEl = null
function badges(p) {
	const out = []
	if (p.isHit) out.push('<span class="pbadge pbadge--hit">хит</span>')
	if (p.isNew) out.push('<span class="pbadge pbadge--new">новинка</span>')
	out.push(`<span class="pbadge pbadge--${p.stock}">${STOCK[p.stock]}</span>`)
	return out.join('')
}
function buildCard(p) {
	const el = document.createElement('article')
	el.className = 'pcard ' + hue(p)
	el.dataset.id = p.id
	const specs = keySpecs(p)
		.map(([l, v]) => `<span class="pspec">${esc(l)} <b>${esc(v)}</b></span>`)
		.join('')
	const quick = p.specRows
		.slice(0, 8)
		.map(r => `<div class="qrow"><dt>${esc(r.label)}</dt><dd>${esc(r.value)}</dd></div>`)
		.join('')
	el.innerHTML = `<div class="pcard__art">${art(p, 'front')}
		<div class="pcard__badges">${badges(p)}</div>
		<button type="button" class="pcard__cmp" data-cmp="${esc(p.id)}" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg><span data-cmp-label>сравнить</span></button>
	</div>
	<div class="pcard__body">
		<p class="pcard__brand">${esc(p.brand)} <span>· ${GROUP[p.group] || ''}</span></p>
		<h3 class="pcard__name">${esc(p.model)}</h3>
		<p class="pcard__desc">${esc(p.desc || '')}</p>
		<div class="pcard__specs">${specs}</div>
		${quick ? `<button type="button" class="pcard__quickbtn" data-quick="${esc(p.id)}" aria-expanded="false"><span>Ключевые характеристики</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg></button><div class="pcard__quick"><div><dl class="qspecs">${quick}</dl></div></div>` : ''}
		<div class="pcard__foot">
			<p class="pcard__price${p.price == null ? ' pcard__price--order' : ''}"><b>${priceText(p)}</b><i>${p.stock === 'order' ? 'срок 3–14 дней' : 'привезёт мастер'} · гарантия ${warrantyText(p.warranty)}</i></p>
			<div class="pcard__actions">
				<button type="button" class="btn btn--ghost pcard__more" data-open="${esc(p.id)}">Подробнее</button>
				<button type="button" class="btn btn--cu pcard__order" data-order="${esc(p.id)}"><span data-order-label>Заказать</span></button>
			</div>
		</div>
	</div>`
	return el
}
function paintGrid(shown) {
	if (!grid) return
	const want = new Set(shown.map(p => p.id))
	Array.from(grid.children).forEach(el => {
		if (!want.has(el.dataset.id)) el.remove()
	})
	shown.forEach((p, i) => {
		let el = grid.querySelector('[data-id="' + CSS.escape(p.id) + '"]')
		if (!el) {
			el = buildCard(p)
			if (!reduced) {
				el.classList.add('pcard--enter')
				el.addEventListener('animationend', () => el.classList.remove('pcard--enter'), {
					once: true,
				})
			}
		}
		if (grid.children[i] !== el) grid.insertBefore(el, grid.children[i] || null)
		const open = quickOpen.has(p.id)
		el.dataset.quick = open ? '1' : '0'
		const qb = el.querySelector('[data-quick]')
		if (qb) qb.setAttribute('aria-expanded', String(open))
	})
	updateCompareUI()
	updateCartUI()
}

/* ======================= ЛЕНТА ======================= */
function railReveal() {
	const rail = $('catRail')
	if (!rail) return
	const btn = rail.querySelector('[aria-selected="true"]')
	if (!btn) return
	const l = btn.offsetLeft,
		r = l + btn.offsetWidth,
		vl = rail.scrollLeft,
		vr = vl + rail.clientWidth
	if (l < vl + 10)
		rail.scrollTo({ left: Math.max(0, l - 14), behavior: reduced ? 'auto' : 'smooth' })
	else if (r > vr - 10)
		rail.scrollTo({ left: r - rail.clientWidth + 14, behavior: reduced ? 'auto' : 'smooth' })
}
function renderRail() {
	const rail = $('catRail')
	if (!rail) return
	const sel = catById(state.cat)
	rail.innerHTML = CATS.filter(c => c.depth === 0)
		.map(c => {
			const n = PRODUCTS.filter(p => passes(p, 'cat') && catMatch(p, c.id)).length
			const on = state.cat === c.id || (sel && c.group && sel.group === c.group)
			return `<button type="button" role="tab" class="rail__btn hue--${CAT_HUE[c.id] || 'cu'}" data-cat="${c.id}" aria-selected="${!!on}"><span class="rail__dot"></span><span>${esc(c.label)}</span><span class="rail__n">${n}</span></button>`
		})
		.join('')
	railReveal()
}
function initRailDrag() {
	const rail = $('catRail')
	if (!rail) return
	let down = false,
		startX = 0,
		startLeft = 0,
		moved = false
	rail.addEventListener('pointerdown', e => {
		if (e.pointerType !== 'mouse' || e.button !== 0) return
		down = true
		moved = false
		startX = e.clientX
		startLeft = rail.scrollLeft
	})
	rail.addEventListener('pointermove', e => {
		if (!down) return
		const dx = e.clientX - startX
		if (!moved && Math.abs(dx) > 4) {
			moved = true
			rail.classList.add('rail--drag')
		}
		if (moved) {
			rail.scrollLeft = startLeft - dx
			e.preventDefault()
		}
	})
	const end = () => {
		down = false
		rail.classList.remove('rail--drag')
		setTimeout(() => {
			moved = false
		}, 0)
	}
	rail.addEventListener('pointerup', end)
	rail.addEventListener('pointercancel', end)
	rail.addEventListener('pointerleave', end)
	rail.addEventListener(
		'click',
		e => {
			if (moved) {
				e.preventDefault()
				e.stopPropagation()
			}
		},
		true,
	)
	rail.addEventListener('dragstart', e => e.preventDefault())
}

/* ======================= РЕНДЕР ======================= */
function renderActive() {
	const host = $('catActive')
	if (!host) return
	const chips = []
	const add = (l, v, a) =>
		chips.push(
			`<span class="achip">${esc(l)}: <b>${esc(v)}</b><button type="button" data-drop="${esc(a)}" aria-label="Убрать фильтр ${esc(l)}"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></span>`,
		)
	if (state.cat !== 'all') add('Категория', (catById(state.cat) || {}).label || '', 'cat')
	if (state.q) add('Поиск', state.q, 'q')
	state.brands.forEach(b => add('Бренд', b, 'brand:' + b))
	if (state.phases !== 'any') add('Фазы', state.phases, 'phases')
	state.tech.forEach(t => add('Технология', TECH[t] || t, 'tech:' + t))
	state.batt.forEach(t => add('АКБ', BATT[t] || t, 'batt:' + t))
	state.purpose.forEach(t => add('Назначение', t, 'purpose:' + t))
	state.mount.forEach(t => add('Исполнение', MOUNT[t], 'mount:' + t))
	if (narrowed('power')) add('Мощность', nf(state.power[0]) + '–' + nf(state.power[1]), 'power')
	if (narrowed('vin')) add('Вход от', state.vin[0] + '–' + state.vin[1] + ' В', 'vin')
	if (narrowed('cap'))
		add('Ёмкость', nf(state.cap[0], 1) + '–' + nf(state.cap[1], 1) + ' кВт·ч', 'cap')
	if (narrowed('price')) add('Цена', money(state.price[0]) + '–' + money(state.price[1]), 'price')
	if (state.priced) add('Только', 'с ценой', 'priced')
	if (state.stock !== 'any')
		add('Наличие', state.stock === 'in' ? 'на складе' : 'под заказ', 'stock')
	if (state.warranty) add('Гарантия', 'от ' + state.warranty / 12 + ' лет', 'warranty')
	host.hidden = chips.length === 0
	host.innerHTML =
		chips.join('') +
		(chips.length
			? '<button type="button" class="achip achip--clear" data-drop="all">Сбросить всё</button>'
			: '')
}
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
			innerWidth <= 1024 ? '0px' : Math.ceil(side.getBoundingClientRect().height) + 'px',
		)
	})
}
function setText(id, v) {
	const e = $(id)
	if (e) e.textContent = v
}
function render() {
	const list = results(),
		shown = list.slice(0, state.shown),
		total = list.length
	if (grid) {
		grid.dataset.view = state.view
		paintGrid(shown)
		grid.hidden = total === 0
	}
	const empty = $('catEmpty')
	if (empty) empty.hidden = total > 0
	if (!total) {
		const r = []
		if (narrowed('price')) r.push('диапазон цены')
		if (narrowed('power')) r.push('диапазон мощности')
		if (narrowed('vin')) r.push('входное напряжение')
		if (state.brands.length) r.push('выбранные бренды')
		if (state.mount.length) r.push('исполнение')
		if (state.stock !== 'any') r.push('условие наличия')
		setText(
			'catEmptyText',
			r.length
				? 'Слишком узко: ' + r.join(', ') + '. Ослабьте одно из условий — остальное сохраним.'
				: 'Попробуйте другую категорию или снимите часть фильтров.',
		)
	}
	const cnt = $('catCount')
	if (cnt) cnt.innerHTML = `<b>${total}</b> ${plural(total, ['модель', 'модели', 'моделей'])}`
	setText('catSideFound', 'Найдено ' + total + ' ' + plural(total, ['модель', 'модели', 'моделей']))
	setText('catApply', 'Показать ' + total)
	const more = $('catMore')
	if (more) more.hidden = total <= state.shown
	if (total > state.shown) {
		const f = $('catMoreFill')
		if (f) f.style.width = (state.shown / total) * 100 + '%'
		setText('catMoreText', `Показано ${state.shown} из ${total}`)
		setText('catMoreBtn', 'Показать ещё ' + Math.min(PAGE, total - state.shown))
	}
	if (endEl) {
		endEl.hidden = !(total > 0 && state.shown >= total)
		if (!endEl.hidden)
			endEl.innerHTML =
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
	renderRail()
	renderActive()
	refreshFacets()
	syncURL()
	syncRowMin()
}
function softAlign() {
	if (!grid) return
	const h = parseFloat(getComputedStyle(root).getPropertyValue('--head-lift')) || 62
	const tb = $('catToolbar')
	const zone = h + (tb ? tb.getBoundingClientRect().height : 56) + 12
	const anchor = grid.hidden ? $('catEmpty') : grid
	if (!anchor) return
	const top = anchor.getBoundingClientRect().top
	if (top < zone - 2)
		scrollTo({ top: Math.max(0, scrollY + top - zone), behavior: reduced ? 'auto' : 'smooth' })
}
function apply(resetPage, align) {
	if (resetPage !== false) state.shown = PAGE
	render()
	if (align !== false) requestAnimationFrame(softAlign)
}

/* ======================= URL ======================= */
function syncURL() {
	const q = new URLSearchParams()
	if (state.cat !== 'all') q.set('cat', state.cat)
	if (state.q) q.set('q', state.q)
	if (state.brands.length) q.set('brand', state.brands.join(','))
	if (state.phases !== 'any') q.set('ph', state.phases)
	if (state.tech.length) q.set('tech', state.tech.join(','))
	if (state.batt.length) q.set('batt', state.batt.join(','))
	if (state.purpose.length) q.set('use', state.purpose.join(','))
	if (state.mount.length) q.set('mount', state.mount.join(','))
	if (narrowed('power')) q.set('p', state.power.join('-'))
	if (narrowed('vin')) q.set('vin', state.vin.join('-'))
	if (narrowed('cap')) q.set('c', state.cap.join('-'))
	if (narrowed('price')) q.set('cost', state.price.join('-'))
	if (state.priced) q.set('priced', '1')
	if (state.stock !== 'any') q.set('stock', state.stock)
	if (state.warranty) q.set('war', state.warranty)
	if (state.sort !== 'pop') q.set('sort', state.sort)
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
	if (q.get('cat') && catById(q.get('cat'))) state.cat = q.get('cat')
	state.q = q.get('q') || ''
	state.brands = (q.get('brand') || '').split(',').filter(b => brands.includes(b))
	state.phases = ['1', '3'].includes(q.get('ph')) ? q.get('ph') : 'any'
	state.tech = (q.get('tech') || '').split(',').filter(t => TECH[t])
	state.batt = (q.get('batt') || '').split(',').filter(t => BATT[t])
	state.purpose = (q.get('use') || '').split(',').filter(t => PURPOSES.includes(t))
	state.mount = (q.get('mount') || '').split(',').filter(t => MOUNT[t])
	state.power = rg('p', LIM.power)
	state.vin = rg('vin', LIM.vin)
	state.cap = rg('c', LIM.cap)
	state.price = rg('cost', LIM.price)
	state.priced = q.get('priced') === '1'
	state.stock = ['in', 'order'].includes(q.get('stock')) ? q.get('stock') : 'any'
	state.warranty = [12, 24, 36, 60].includes(Number(q.get('war'))) ? Number(q.get('war')) : 0
	const s = q.get('sort')
	if (['price-asc', 'price-desc', 'power-desc', 'cap-desc', 'warranty-desc', 'new'].includes(s))
		state.sort = s
}
function resetAll() {
	Object.assign(state, {
		q: '',
		cat: 'all',
		brands: [],
		phases: 'any',
		tech: [],
		batt: [],
		purpose: [],
		mount: [],
		power: LIM.power.slice(),
		cap: LIM.cap.slice(),
		price: LIM.price.slice(),
		vin: LIM.vin.slice(),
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
	buildFilters()
	render()
	const sc = $('catSideScroll')
	if (sc) sc.scrollTop = 0
	requestAnimationFrame(softAlign)
}

/* ======================= ОБОЛОЧКА ======================= */
const modals = {
	detail: $('detailModal'),
	compare: $('compareModal'),
	lead: $('leadModal'),
	contacts: $('contactsModal'),
}
let openKey = null,
	lastFocus = null,
	menuOpen = false,
	sideOpen = false,
	cartOpen = false
const focusables = el =>
	Array.prototype.slice
		.call(
			el.querySelectorAll(
				'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',
			),
		)
		.filter(e => e.offsetParent !== null)
const lock = () =>
	document.body.classList.toggle('is-locked', menuOpen || sideOpen || cartOpen || !!openKey)

function openModal(key, trig) {
	const m = modals[key]
	if (!m) return
	if (openKey && openKey !== key && modals[openKey]) {
		modals[openKey].classList.remove('is-open')
		modals[openKey].setAttribute('aria-hidden', 'true')
	}
	openKey = key
	lastFocus = trig || document.activeElement
	m.classList.add('is-open')
	m.setAttribute('aria-hidden', 'false')
	lock()
	setTimeout(() => {
		const f = focusables(m)
		;(f[1] || f[0] || m).focus()
	}, 70)
}
function closeModal(key) {
	const k = key || openKey,
		m = modals[k]
	if (!m) return
	m.classList.remove('is-open')
	m.setAttribute('aria-hidden', 'true')
	if (openKey === k) openKey = null
	lock()
	if (lastFocus && lastFocus.focus) lastFocus.focus()
	lastFocus = null
}
Object.keys(modals).forEach(k => {
	const m = modals[k]
	if (m)
		m.addEventListener('click', e => {
			if (e.target === m) closeModal(k)
		})
})
function setMenu(v) {
	menuOpen = v === undefined ? !menuOpen : v
	const b = $('burgerBtn'),
		m = $('mobileMenu')
	if (!b || !m) return
	b.setAttribute('aria-expanded', String(menuOpen))
	m.classList.toggle('is-open', menuOpen)
	m.setAttribute('aria-hidden', String(!menuOpen))
	lock()
}
function setSide(v) {
	sideOpen = v === undefined ? !sideOpen : v
	const side = $('catSide'),
		scrim = $('catScrim')
	if (!side) return
	side.classList.toggle('is-open', sideOpen)
	side.setAttribute('aria-hidden', String(!sideOpen && innerWidth <= 1024))
	if (scrim) scrim.classList.toggle('is-open', sideOpen)
	lock()
	if (sideOpen)
		setTimeout(() => {
			const c = $('catSideClose')
			if (c) c.focus()
		}, 160)
	else {
		const b = $('catBarFilters')
		if (b && innerWidth <= 1024) b.focus()
	}
}
function setCart(v) {
	cartOpen = v === undefined ? !cartOpen : v
	const d = $('cartDrawer'),
		scrim = $('cartScrim')
	if (!d) return
	if (cartOpen) {
		if (sideOpen) setSide(false)
		if (menuOpen) setMenu(false)
		if (openKey) closeModal()
		lastFocus = document.activeElement
		renderCart()
		if (scrim) {
			scrim.hidden = false
			requestAnimationFrame(() => {
				scrim.classList.add('is-open')
			})
		}
		d.classList.add('is-open')
		d.setAttribute('aria-hidden', 'false')
		setTimeout(() => {
			const c = $('cartClose')
			if (c) c.focus()
		}, 140)
	} else {
		if (scrim) {
			scrim.classList.remove('is-open')
			setTimeout(() => {
				scrim.hidden = true
			}, 340)
		}
		d.classList.remove('is-open')
		d.setAttribute('aria-hidden', 'true')
		if (lastFocus && lastFocus.focus) lastFocus.focus()
	}
	lock()
}

/* ======================= ПОДБОРКА ======================= */
const cartLines = () => cart.map(l => ({ p: byId(l.id), qty: l.qty })).filter(x => x.p)
function cartTotals() {
	let sum = 0,
		unknown = 0,
		units = 0
	cartLines().forEach(({ p, qty }) => {
		units += qty
		if (p.price == null) unknown += qty
		else sum += p.price * qty
	})
	return { positions: cart.length, units, sum, unknown }
}
const inCart = id => cart.some(l => l.id === id)
function addToCart(id, qty) {
	const p = byId(id)
	if (!p) return
	const line = cart.find(l => l.id === id)
	if (line) line.qty = Math.min(99, line.qty + (qty || 1))
	else cart.push({ id, qty: qty || 1 })
	saveCart()
	renderCart()
	updateCartUI()
	toast('Добавлено: ' + p.model)
}
function setQty(id, qty) {
	const line = cart.find(l => l.id === id)
	if (!line) return
	if (qty <= 0) return removeFromCart(id)
	line.qty = Math.min(99, qty)
	saveCart()
	renderCart()
	updateCartUI()
}
function removeFromCart(id) {
	const i = cart.findIndex(l => l.id === id)
	if (i < 0) return
	const removed = cart[i],
		p = byId(id)
	cart.splice(i, 1)
	saveCart()
	renderCart()
	updateCartUI()
	showUndo('Убрано: ' + (p ? p.model : ''), () => {
		cart.splice(Math.min(i, cart.length), 0, removed)
		saveCart()
		renderCart()
		updateCartUI()
	})
}
function clearCart() {
	if (!cart.length) return
	const backup = cart.slice()
	cart = []
	saveCart()
	renderCart()
	updateCartUI()
	showUndo('Подборка очищена', () => {
		cart = backup
		saveCart()
		renderCart()
		updateCartUI()
	})
}
function updateCartUI() {
	const t = cartTotals()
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
	document.querySelectorAll('[data-order]').forEach(btn => {
		const on = inCart(btn.dataset.order),
			p = byId(btn.dataset.order)
		btn.classList.toggle('is-in', on)
		const lbl = btn.querySelector('[data-order-label]')
		const text = on
			? 'В подборке ✓'
			: p && (p.price == null || p.stock === 'order')
				? 'Запросить'
				: 'Заказать'
		if (lbl) lbl.textContent = text
		else btn.textContent = text
	})
}
function renderCart() {
	const lines = cartLines(),
		t = cartTotals()
	const em = $('cartEmpty'),
		ls = $('cartList'),
		ft = $('cartFoot')
	if (em) em.hidden = lines.length > 0
	if (ls) ls.hidden = lines.length === 0
	if (ft) ft.hidden = lines.length === 0
	setText(
		'cartCountLabel',
		t.positions + ' ' + plural(t.positions, ['позиция', 'позиции', 'позиций']),
	)
	if (ls)
		ls.innerHTML = lines
			.map(({ p, qty }) => {
				const specs = keySpecs(p)
					.slice(0, 3)
					.map(([l, v]) => `<span>${esc(l)} <b>${esc(v)}</b></span>`)
					.join('')
				return `<li class="cline ${hue(p)}">
		<span class="cline__art">${art(p, 'front')}</span>
		<div class="cline__b">
			<p class="cline__brand">${esc(p.brand)} · ${GROUP[p.group] || ''}</p>
			<h4 class="cline__name">${esc(p.model)}</h4>
			<div class="cline__specs">${specs}</div>
			<div class="cline__row">
				<span class="stepper">
					<button type="button" data-qty="-1" data-id="${esc(p.id)}" aria-label="Уменьшить количество">−</button>
					<b>${qty}</b>
					<button type="button" data-qty="1" data-id="${esc(p.id)}" aria-label="Увеличить количество">+</button>
				</span>
				<span class="cline__price">${p.price == null ? 'по запросу' : money(p.price * qty)}</span>
				<button type="button" class="cline__rm" data-rm="${esc(p.id)}" aria-label="Убрать ${esc(p.model)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg></button>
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
}

/* ======================= TOAST / UNDO ======================= */
let toastTimer = null
function toast(text) {
	const el = $('wmToast')
	if (!el) return
	el.textContent = text
	el.hidden = false
	requestAnimationFrame(() => el.classList.add('is-on'))
	clearTimeout(toastTimer)
	toastTimer = setTimeout(() => {
		el.classList.remove('is-on')
		setTimeout(() => {
			el.hidden = true
		}, 300)
	}, 2200)
}
let undoFn = null,
	undoTimer = null
function showUndo(text, fn) {
	const box = $('wmUndo')
	if (!box) return
	undoFn = fn
	setText('wmUndoText', text)
	box.hidden = false
	clearTimeout(undoTimer)
	undoTimer = setTimeout(() => {
		box.hidden = true
		undoFn = null
	}, 7000)
}

/* ======================= ПОДРОБНЕЕ ======================= */
let detailId = null
function openDetail(id, trig) {
	const p = byId(id),
		panel = $('detailPanel')
	if (!p || !panel) return
	detailId = id
	const views = VIEWS[p.group] || ['front']
	const sections = ['elec', 'mech', 'service']
		.map(sec => {
			const rows = p.specRows.filter(r => r.section === sec)
			if (!rows.length) return ''
			return `<div class="specs__group"><h4 class="specs__title">${esc(SECT[sec])}</h4><table class="specs__table"><tbody>${rows.map(r => `<tr><th scope="row">${esc(r.label)}</th><td>${esc(r.value)}</td></tr>`).join('')}</tbody></table></div>`
		})
		.join('')
	const similar = PRODUCTS.filter(x => x.id !== p.id && x.cat === p.cat)
		.sort(
			(a, b) =>
				Math.abs((a.power || 0) - (p.power || 0)) - Math.abs((b.power || 0) - (p.power || 0)),
		)
		.slice(0, 3)
	panel.className = 'modal__panel modal__panel--wide detail ' + hue(p)
	panel.innerHTML = `<div class="mhead"><div><p class="mhead__eyebrow">${esc(p.brand)} · ${GROUP[p.group] || ''}</p><h2 class="mhead__title" id="detailTitle">${esc(p.model)}</h2><p class="mhead__sku">Артикул ${esc(p.sku)} · <button type="button" data-copysku="${esc(p.sku)}">скопировать</button></p></div><button class="mhead__close" type="button" data-close="detail" aria-label="Закрыть карточку"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></div>
	<div class="detail__grid">
		<div>
			<div class="gal__main" id="galMain" data-zoom="0" role="button" tabindex="0" aria-label="Увеличить изображение">${art(p, 'front')}<span class="gal__tag">${VIEW_LABEL.front}</span></div>
			<div class="gal__thumbs">${views.map(v => `<button type="button" class="gal__thumb" data-gal="${v}" aria-pressed="${v === 'front'}" aria-label="${VIEW_LABEL[v]}">${art(p, v)}</button>`).join('')}</div>
			<p class="gal__note">Изображения — векторные технические схемы модели. Фотографию конкретного экземпляра со склада отправим по запросу.</p>
		</div>
		<div>
			<div class="detail__price${p.price == null ? ' detail__price--order' : ''}"><b>${priceText(p)}</b><span class="pbadge pbadge--${p.stock}">${STOCK[p.stock]}</span><span>${p.stock === 'order' ? 'Поставка 3–14 дней' : 'Отгружаем со склада'}</span></div>
			<p class="detail__desc">${esc(p.desc || '')}</p>
			<dl class="detail__meta">
				<div><dt>Назначение</dt><dd>${esc(p.purpose.join(' · ') || '—')}</dd></div>
				<div><dt>Гарантия</dt><dd>${warrantyText(p.warranty)}</dd></div>
				${p.power != null ? `<div><dt>Номинал</dt><dd>${nf(p.power)} ${unitPower(p)}</dd></div>` : ''}
				${p.capacity != null ? `<div><dt>Запас энергии</dt><dd>${nf(p.capacity, 2)} кВт·ч</dd></div>` : ''}
				${p.phases ? `<div><dt>Фазность</dt><dd>${p.phases === 3 ? '3 фазы · 380 В' : '1 фаза · 220 В'}</dd></div>` : ''}
				${p.tech ? `<div><dt>Технология</dt><dd>${esc(TECH[p.tech] || p.tech)}</dd></div>` : ''}
				${p._mount ? `<div><dt>Исполнение</dt><dd>${esc(MOUNT[p._mount])}</dd></div>` : ''}
				${p._vin ? `<div><dt>Вход</dt><dd>${p._vin[0]}–${p._vin[1]} В</dd></div>` : ''}
			</dl>
			<div class="detail__actions">
				<button type="button" class="btn btn--cu" data-order="${esc(p.id)}"><span data-order-label>Заказать</span></button>
				<button type="button" class="btn btn--ghost" data-cmp="${esc(p.id)}" aria-pressed="${compare.includes(p.id)}"><span data-cmp-full>${compare.includes(p.id) ? 'В сравнении ✓' : 'Добавить к сравнению'}</span></button>
			</div>
			<p class="detail__ship"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg><span>Онлайн-оплаты и курьерской доставки нет: подборка уходит инженеру, он подтверждает наличие и привозит оборудование в день монтажа.</span></p>
		</div>
	</div>
	<div class="specs"><h3 class="specs__title specs__title--main">Технические характеристики</h3>${sections || '<p class="gal__note">Характеристики уточняются у инженера.</p>'}</div>
	${similar.length ? `<div class="similar"><h3 class="specs__title specs__title--main">Похожие модели</h3><div class="similar__row">${similar.map(s => `<button type="button" class="similar__card ${hue(s)}" data-open="${esc(s.id)}"><span class="similar__art">${art(s, 'front')}</span><span><span class="similar__n">${esc(s.brand)} ${esc(s.model)}</span><span class="similar__p">${priceText(s)}</span></span></button>`).join('')}</div></div>` : ''}`
	updateCartUI()
	updateCompareUI()
	openModal('detail', trig)
}

/* ======================= СРАВНЕНИЕ ======================= */
function updateCompareUI() {
	document.querySelectorAll('[data-cmp]').forEach(b => {
		const on = compare.includes(b.dataset.cmp)
		b.setAttribute('aria-pressed', String(on))
		const s = b.querySelector('[data-cmp-label]')
		if (s) s.textContent = on ? 'в сравнении' : 'сравнить'
		const f = b.querySelector('[data-cmp-full]')
		if (f) f.textContent = on ? 'В сравнении ✓' : 'Добавить к сравнению'
	})
}
function toggleCompare(id) {
	if (!byId(id)) return
	const i = compare.indexOf(id)
	if (i >= 0) compare.splice(i, 1)
	else {
		if (compare.length >= 4) {
			toast('В сравнении максимум 4 модели')
			return
		}
		compare.push(id)
		toast('К сравнению: ' + byId(id).model)
	}
	saveCompare()
	updateCompareUI()
	renderTray()
	if (openKey === 'compare') renderCompare()
}
function renderTray() {
	const tray = $('catTray')
	if (!tray) return
	const on = compare.length > 0
	tray.hidden = !on
	document.body.classList.toggle('has-tray', on)
	setText('catTrayCount', compare.length)
	const list = $('catTrayList')
	if (!list) return
	list.innerHTML = compare
		.map(id => {
			const p = byId(id)
			if (!p) return ''
			return `<li class="tray__item ${hue(p)}"><i></i><span>${esc(p.brand)} ${esc(p.model)}</span><button type="button" data-cmp="${esc(id)}" aria-label="Убрать ${esc(p.model)} из сравнения"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></li>`
		})
		.join('')
}
let diffOnly = false
function renderCompare() {
	const panel = $('comparePanel')
	if (!panel) return
	const items = compare.map(byId).filter(Boolean)
	panel.className = 'modal__panel modal__panel--wide compare'
	const head = `<div class="mhead"><div><p class="mhead__eyebrow">Сравнение · ${items.length} ${plural(items.length, ['модель', 'модели', 'моделей'])}</p><h2 class="mhead__title" id="compareTitle">Чем отличаются модели</h2></div><button class="mhead__close" type="button" data-close="compare" aria-label="Закрыть сравнение"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></div>`
	if (!items.length) {
		panel.innerHTML =
			head +
			'<p class="compare__empty">Отметьте «Сравнить» на карточках — до четырёх моделей одновременно.</p>'
		return
	}
	const keys = []
	items.forEach(p =>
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
		{ key: 'tech', label: 'Технология', get: p => (p.tech ? TECH[p.tech] || p.tech : '—') },
		{ key: 'mount', label: 'Исполнение', get: p => (p._mount ? MOUNT[p._mount] : '—') },
		{ key: 'warranty', label: 'Гарантия', get: p => warrantyText(p.warranty) },
		{ key: 'purpose', label: 'Назначение', get: p => p.purpose.join(', ') || '—' },
	]
	const rows = base.concat(
		keys.map(k => ({
			key: k.key,
			label: k.label,
			get: p => {
				const r = p.specRows.find(x => x.key === k.key)
				return r ? r.value : '—'
			},
		})),
	)
	const isDiff = r => new Set(items.map(p => String(r.get(p)))).size > 1
	const shown = diffOnly ? rows.filter(isDiff) : rows
	const mixed = new Set(items.map(p => p.group)).size > 1
	panel.innerHTML =
		head +
		`<div class="compare__bar"><label class="toggle" style="margin:0"><input type="checkbox" id="diffOnly" ${diffOnly ? 'checked' : ''}><span class="toggle__sw"></span><span>Только отличия</span></label>${mixed ? '<span class="compare__note">Разные типы оборудования — неприменимые строки отмечены прочерком.</span>' : ''}<button type="button" class="tray__clear" data-clearcmp style="margin-left:auto">Очистить список</button></div>
	<div class="compare__scroll"><table class="compare__table"><thead><tr><th scope="col" class="compare__rowlabel">Параметр</th>${items.map(p => `<th scope="col" class="compare__col ${hue(p)}"><div class="compare__prod"><span class="compare__art">${art(p, 'front')}</span><span class="compare__nm">${esc(p.brand)} ${esc(p.model)}</span><span class="compare__pr">${priceText(p)}</span><button type="button" class="compare__rm" data-cmp="${esc(p.id)}">убрать</button></div></th>`).join('')}</tr></thead><tbody>${
		shown.length
			? shown
					.map(r => {
						const d = isDiff(r)
						return `<tr><th scope="row" class="compare__rowlabel">${esc(r.label)}</th>${items.map(p => `<td class="${d ? 'compare__diff' : 'compare__same'}">${esc(r.get(p))}</td>`).join('')}</tr>`
					})
					.join('')
			: '<tr><td colspan="' +
				(items.length + 1) +
				'" class="compare__same" style="padding:1.2rem">Показанные параметры совпадают.</td></tr>'
	}<tr><th scope="row" class="compare__rowlabel">В подборку</th>${items.map(p => `<td><button type="button" class="compare__order" data-order="${esc(p.id)}"><span data-order-label>Заказать</span></button></td>`).join('')}</tr></tbody></table></div>`
	updateCartUI()
}

/* ======================= ЗАЯВКА ======================= */
const TASKS = [
	{
		v: 'stab',
		t: 'Стабилизатор напряжения',
		n: 'Скачки и просадки',
		i: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
	},
	{
		v: 'inv',
		t: 'Инвертор и резерв',
		n: 'Свет при отключении',
		i: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
	},
	{
		v: 'batt',
		t: 'Аккумуляторы',
		n: 'Запас энергии',
		i: '<rect x="2" y="7" width="16" height="10" rx="2"/><line x1="22" y1="11" x2="22" y2="13"/>',
	},
	{
		v: 'kit',
		t: 'Комплекс под ключ',
		n: 'Защита и автономия',
		i: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
	},
	{
		v: 'part',
		t: 'Автоматика и щит',
		n: 'УЗИП, байпас',
		i: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 8h2M13 8h4"/>',
	},
	{
		v: 'ask',
		t: 'Нужна консультация',
		n: 'Не знаю, что нужно',
		i: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
	},
]
const CITIES = { donetsk: 'Донецк', makeevka: 'Макеевка', suburb: 'Пригород до 30 км' }
let leadTask = 'ask',
	leadCity = 'donetsk'
function paintSheet() {
	document
		.querySelectorAll('[data-task]')
		.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.task === leadTask)))
	document
		.querySelectorAll('[data-city]')
		.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.city === leadCity)))
	const t = cartTotals()
	setText('orderCity', CITIES[leadCity])
	setText('orderTask', (TASKS.find(x => x.v === leadTask) || {}).t || '—')
	setText(
		'orderPos',
		t.positions
			? t.positions +
					' ' +
					plural(t.positions, ['позиция', 'позиции', 'позиций']) +
					' · ' +
					t.units +
					' шт'
			: 'подберёт инженер',
	)
	setText('orderSum', t.sum > 0 ? money(t.sum) : t.positions ? 'по запросу' : 'по расчёту')
	const items = $('orderItems')
	if (items)
		items.innerHTML = t.positions
			? cartLines()
					.map(
						({ p, qty }) => `<li><span>${esc(p.brand)} ${esc(p.model)}</span><b>×${qty}</b></li>`,
					)
					.join('')
			: '<li class="is-empty">Подборка пуста — инженер предложит состав сам.</li>'
	const stamp = $('orderStamp')
	const nm = $('leadName'),
		ph = $('leadPhone')
	if (stamp)
		stamp.classList.toggle(
			'is-ready',
			!!(nm && nm.value.trim()) && !!(ph && ph.value.replace(/\D/g, '').length === 11),
		)
}
function leadPreset() {
	if (cart.length) {
		const first = cartLines()[0]
		leadTask = first ? first.p.group : 'ask'
	} else leadTask = 'ask'
	setText('leadTitle', cart.length ? 'Заявка на подборку' : 'Вызов инженера')
	setText(
		'leadSub',
		cart.length
			? 'Инженер получит список позиций, подтвердит наличие, срок и совместимость с вашей сетью.'
			: 'Инженер перезвонит, уточнит задачу и предложит 2–3 варианта системы с ценами.',
	)
	const fw = $('leadFormWrap'),
		sc = $('leadSuccess')
	if (fw) fw.hidden = false
	if (sc) sc.hidden = true
	;['gName', 'gPhone', 'gConsent'].forEach(i => {
		const e = $(i)
		if (e) e.classList.remove('field--bad')
	})
	;['leadName', 'leadPhone'].forEach(i => {
		const e = $(i)
		if (e) e.classList.remove('input--bad')
	})
	setText(
		'orderNo',
		'WM-' +
			new Date().getFullYear() +
			'-' +
			String(400 + Math.floor(Math.random() * 580)).padStart(4, '0'),
	)
	paintSheet()
}

/* ======================= ДЕЛЕГИРОВАННЫЕ СОБЫТИЯ ======================= */
document.addEventListener('click', e => {
	const t = e.target

	const close = t.closest('[data-close]')
	if (close) {
		e.preventDefault()
		closeModal(close.dataset.close)
		return
	}

	const open = t.closest('[data-open]')
	if (open) {
		e.preventDefault()
		openDetail(open.dataset.open, open)
		return
	}

	const cmp = t.closest('[data-cmp]')
	if (cmp) {
		e.preventDefault()
		toggleCompare(cmp.dataset.cmp)
		return
	}

	const order = t.closest('[data-order]')
	if (order) {
		e.preventDefault()
		const id = order.dataset.order
		if (!inCart(id)) addToCart(id, 1)
		if (openKey) closeModal()
		setCart(true)
		return
	}

	const quick = t.closest('[data-quick]')
	if (quick) {
		e.preventDefault()
		const id = quick.dataset.quick
		if (quickOpen.has(id)) quickOpen.delete(id)
		else quickOpen.add(id)
		const card = quick.closest('.pcard')
		if (card) {
			card.dataset.quick = quickOpen.has(id) ? '1' : '0'
			quick.setAttribute('aria-expanded', String(quickOpen.has(id)))
		}
		return
	}

	const qty = t.closest('[data-qty]')
	if (qty) {
		e.preventDefault()
		const line = cart.find(l => l.id === qty.dataset.id)
		if (line) setQty(qty.dataset.id, line.qty + Number(qty.dataset.qty))
		return
	}

	const rm = t.closest('[data-rm]')
	if (rm) {
		e.preventDefault()
		removeFromCart(rm.dataset.rm)
		return
	}

	if (t.closest('[data-clearcmp]')) {
		e.preventDefault()
		compare = []
		saveCompare()
		updateCompareUI()
		renderTray()
		renderCompare()
		return
	}

	const gal = t.closest('[data-gal]')
	if (gal) {
		e.preventDefault()
		const p = byId(detailId),
			main = $('galMain')
		if (!p || !main) return
		const v = gal.dataset.gal
		main.innerHTML = art(p, v) + `<span class="gal__tag">${VIEW_LABEL[v]}</span>`
		main.dataset.zoom = '0'
		document
			.querySelectorAll('[data-gal]')
			.forEach(b => b.setAttribute('aria-pressed', String(b === gal)))
		return
	}

	const zoom = t.closest('#galMain')
	if (zoom) {
		zoom.dataset.zoom = zoom.dataset.zoom === '1' ? '0' : '1'
		return
	}

	const cp = t.closest('[data-copysku]')
	if (cp) {
		e.preventDefault()
		const v = cp.dataset.copysku,
			done = () => {
				cp.textContent = 'скопировано ✓'
				setTimeout(() => {
					cp.textContent = 'скопировать'
				}, 1800)
			}
		if (navigator.clipboard && isSecureContext) navigator.clipboard.writeText(v).then(done, done)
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
		return
	}

	const task = t.closest('[data-task]')
	if (task) {
		e.preventDefault()
		leadTask = task.dataset.task
		paintSheet()
		return
	}

	const city = t.closest('[data-city]')
	if (city) {
		e.preventDefault()
		leadCity = city.dataset.city
		paintSheet()
		return
	}

	const cat = t.closest('[data-cat]')
	if (cat) {
		e.preventDefault()
		state.cat = cat.dataset.cat
		apply(true, !cat.closest('.rail'))
		return
	}

	const seg = t.closest('[data-seg]')
	if (seg) {
		e.preventDefault()
		state[seg.dataset.seg] = seg.dataset.val
		apply()
		return
	}

	const war = t.closest('[data-war]')
	if (war) {
		e.preventDefault()
		state.warranty = Number(war.dataset.war)
		apply()
		return
	}

	const pur = t.closest('[data-purpose]')
	if (pur) {
		e.preventDefault()
		const v = pur.dataset.purpose,
			i = state.purpose.indexOf(v)
		if (i >= 0) state.purpose.splice(i, 1)
		else state.purpose.push(v)
		apply()
		return
	}

	const tog = t.closest('[data-toggle]')
	if (tog) {
		e.preventDefault()
		const g = tog.closest('.fgroup'),
			c = g.dataset.collapsed === '1'
		g.dataset.collapsed = c ? '0' : '1'
		tog.setAttribute('aria-expanded', String(c))
		syncRowMin()
		return
	}

	const drop = t.closest('[data-drop]')
	if (drop) {
		e.preventDefault()
		const d = drop.dataset.drop
		if (d === 'all') return resetAll()
		if (d === 'cat') state.cat = 'all'
		else if (d === 'q') {
			state.q = ''
			const s = $('catSearch')
			if (s) s.value = ''
			const c = $('catSearchClear')
			if (c) c.hidden = true
		} else if (d === 'phases') state.phases = 'any'
		else if (d === 'stock') state.stock = 'any'
		else if (d === 'warranty') state.warranty = 0
		else if (d === 'priced') {
			state.priced = false
			const c = $('onlyPriced')
			if (c) c.checked = false
		} else if (['power', 'cap', 'price', 'vin'].includes(d)) state[d] = LIM[d].slice()
		else {
			const [k, v] = d.split(':'),
				key = k === 'brand' ? 'brands' : k,
				i = state[key].indexOf(v)
			if (i >= 0) state[key].splice(i, 1)
			const inp =
				filtersEl &&
				filtersEl.querySelector(
					k === 'brand'
						? '[data-brand="' + CSS.escape(v) + '"]'
						: '[data-multi="' + key + '"][value="' + CSS.escape(v) + '"]',
				)
			if (inp) inp.checked = false
		}
		apply()
		return
	}
})

document.addEventListener('change', e => {
	const t = e.target
	if (t.id === 'diffOnly') {
		diffOnly = t.checked
		renderCompare()
		return
	}
	if (t.id === 'onlyPriced') {
		state.priced = t.checked
		apply()
		return
	}
	if (t.dataset && t.dataset.brand !== undefined) {
		const b = t.dataset.brand,
			i = state.brands.indexOf(b)
		if (t.checked && i < 0) state.brands.push(b)
		else if (!t.checked && i >= 0) state.brands.splice(i, 1)
		apply()
		return
	}
	if (t.dataset && t.dataset.multi) {
		const a = state[t.dataset.multi],
			i = a.indexOf(t.value)
		if (t.checked && i < 0) a.push(t.value)
		else if (!t.checked && i >= 0) a.splice(i, 1)
		apply()
		return
	}
	if (t.id === 'leadConsent' && t.checked) {
		const g = $('gConsent')
		if (g) g.classList.remove('field--bad')
	}
})

document.addEventListener('input', e => {
	if (e.target.id === 'brandSearch') {
		const q = e.target.value.toLowerCase(),
			list = $('brandList')
		if (list)
			list.querySelectorAll('.check').forEach(r => {
				r.style.display = r.dataset.brandRow.toLowerCase().includes(q) ? '' : 'none'
			})
	}
})

document.addEventListener('keydown', e => {
	if (e.key === 'Escape') {
		if (openKey) return closeModal()
		if (cartOpen) return setCart(false)
		if (sideOpen) return setSide(false)
		if (menuOpen) return setMenu(false)
	}
	const host = openKey
		? modals[openKey]
		: cartOpen
			? $('cartDrawer')
			: menuOpen
				? $('mobileMenu')
				: null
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
	if (e.target && e.target.id === 'galMain' && (e.key === 'Enter' || e.key === ' ')) {
		e.preventDefault()
		e.target.click()
	}
})

/* ======================= ПРИВЯЗКА UI ======================= */
function bindUI() {
	const header = $('siteHeader')
	const onScroll = () => {
		if (header) header.classList.toggle('header--lift', (scrollY || 0) > 20)
	}
	addEventListener('scroll', onScroll, { passive: true })
	onScroll()

	on('burgerBtn', 'click', () => setMenu())
	on('catBarFilters', 'click', () => setSide(true))
	on('catSideClose', 'click', () => setSide(false))
	on('catScrim', 'click', () => setSide(false))
	on('catApply', 'click', () => {
		setSide(false)
		requestAnimationFrame(softAlign)
	})
	on('catResetTop', 'click', resetAll)
	on('catEmptyReset', 'click', resetAll)
	on('catEmptyLoosen', 'click', () => {
		state.price = LIM.price.slice()
		state.power = LIM.power.slice()
		state.cap = LIM.cap.slice()
		state.vin = LIM.vin.slice()
		state.stock = 'any'
		state.priced = false
		state.mount = []
		buildFilters()
		apply()
	})
	on('catMoreBtn', 'click', () => {
		const prev = state.shown
		state.shown += PAGE
		render()
		const first = grid && grid.children[prev]
		if (first && !reduced) first.scrollIntoView({ behavior: 'smooth', block: 'center' })
	})
	on('catSort', 'change', e => {
		state.sort = e.target.value
		apply()
	})

	let qTimer = null
	on('catSearch', 'input', e => {
		const v = e.target.value,
			c = $('catSearchClear')
		if (c) c.hidden = !v
		clearTimeout(qTimer)
		qTimer = setTimeout(() => {
			state.q = v.trim()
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
		state.q = ''
		apply()
	})

	const setView = v => {
		state.view = v
		const g = $('catViewGrid'),
			l = $('catViewList')
		if (g) g.setAttribute('aria-pressed', String(v === 'grid'))
		if (l) l.setAttribute('aria-pressed', String(v === 'list'))
		try {
			localStorage.setItem('wm-cat-view', v)
		} catch (e) {}
		render()
	}
	on('catViewGrid', 'click', () => setView('grid'))
	on('catViewList', 'click', () => setView('list'))
	;['headerCartBtn', 'barCartBtn', 'mobileCartBtn'].forEach(id =>
		on(id, 'click', () => {
			if (menuOpen) setMenu(false)
			setCart(true)
		}),
	)
	on('cartClose', 'click', () => setCart(false))
	on('cartScrim', 'click', () => setCart(false))
	on('cartContinue', 'click', () => {
		setCart(false)
		requestAnimationFrame(softAlign)
	})
	on('cartEmptyGo', 'click', () => {
		setCart(false)
		requestAnimationFrame(softAlign)
	})
	on('cartClear', 'click', clearCart)
	on('cartCheckout', 'click', e => {
		setCart(false)
		leadPreset()
		openModal('lead', e.currentTarget)
	})
	on('catTrayGo', 'click', e => {
		renderCompare()
		openModal('compare', e.currentTarget)
	})
	on('catTrayClear', 'click', () => {
		compare = []
		saveCompare()
		updateCompareUI()
		renderTray()
	})

	const openLead = e => {
		leadPreset()
		openModal('lead', e.currentTarget)
	}
	;['headerCtaBtn', 'mobileCtaBtn', 'howCtaBtn'].forEach(id =>
		on(id, 'click', e => {
			if (id === 'mobileCtaBtn') setMenu(false)
			openLead(e)
		}),
	)
	on('leadClose', 'click', () => closeModal('lead'))
	on('contactsClose', 'click', () => closeModal('contacts'))
	on('navContactsLink', 'click', e => {
		e.preventDefault()
		openModal('contacts', e.currentTarget)
	})
	on('mobileNavContacts', 'click', e => {
		e.preventDefault()
		setMenu(false)
		openModal('contacts', e.currentTarget)
	})
	on('contactsToLead', 'click', e => {
		closeModal('contacts')
		leadPreset()
		openModal('lead', e.currentTarget)
	})
	on('doneClose', 'click', () => {
		closeModal('lead')
		const f = $('leadForm')
		if (f) f.reset()
		const c = $('leadConsent')
		if (c) c.checked = false
		paintSheet()
	})
	on('wmUndoBtn', 'click', () => {
		if (undoFn) undoFn()
		undoFn = null
		const b = $('wmUndo')
		if (b) b.hidden = true
		clearTimeout(undoTimer)
	})

	const ph = $('leadPhone')
	if (ph)
		ph.addEventListener('input', function () {
			let v = this.value.replace(/\D/g, '')
			if (!v) {
				this.value = ''
				paintSheet()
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
			const g = $('gPhone')
			if (g) g.classList.remove('field--bad')
			this.classList.remove('input--bad')
			paintSheet()
		})
	const nm = $('leadName')
	if (nm)
		nm.addEventListener('input', function () {
			if (this.value.trim().length >= 2) {
				const g = $('gName')
				if (g) g.classList.remove('field--bad')
				this.classList.remove('input--bad')
			}
			paintSheet()
		})
	const form = $('leadForm')
	if (form)
		form.addEventListener('submit', e => {
			e.preventDefault()
			const name = $('leadName'),
				phone = $('leadPhone'),
				ok = $('leadConsent')
			let valid = true,
				first = null
			if (!name || name.value.trim().length < 2) {
				const g = $('gName')
				if (g) g.classList.add('field--bad')
				if (name) name.classList.add('input--bad')
				valid = false
				first = first || name
			}
			if (!phone || phone.value.replace(/\D/g, '').length !== 11) {
				const g = $('gPhone')
				if (g) g.classList.add('field--bad')
				if (phone) phone.classList.add('input--bad')
				valid = false
				first = first || phone
			}
			if (!ok || !ok.checked) {
				const g = $('gConsent')
				if (g) g.classList.add('field--bad')
				valid = false
				first = first || ok
			}
			if (!valid) {
				if (first) first.focus()
				return
			}
			const btn = $('leadSubmit')
			if (btn) btn.disabled = true
			setText('leadSubmitText', 'Оформляем наряд…')
			const sp = $('leadSpinner')
			if (sp) sp.classList.add('is-on')
			const t = cartTotals()
			setTimeout(() => {
				if (btn) btn.disabled = false
				setText('leadSubmitText', 'Отправить наряд')
				if (sp) sp.classList.remove('is-on')
				const now = new Date()
				let call = new Date(now.getTime() + 15 * 60000)
				const h = call.getHours()
				if (h >= 21 || h < 9) {
					call = new Date(now.getTime() + 864e5)
					call.setHours(9, 15, 0, 0)
				}
				const noEl = $('orderNo')
				setText('doneNo', noEl ? noEl.textContent : '—')
				setText(
					'doneCall',
					String(call.getHours()).padStart(2, '0') +
						':' +
						String(call.getMinutes()).padStart(2, '0'),
				)
				setText('doneCity', CITIES[leadCity])
				setText(
					'doneEng',
					['Артём Ковалёв', 'Дмитрий Соловьёв', 'Игорь Панченко'][Math.floor(Math.random() * 3)],
				)
				setText(
					'donePos',
					t.positions
						? t.positions +
								' ' +
								plural(t.positions, ['позиция', 'позиции', 'позиций']) +
								' · ' +
								t.units +
								' шт'
						: 'подберёт инженер',
				)
				const fw = $('leadFormWrap'),
					sc = $('leadSuccess')
				if (fw) fw.hidden = true
				if (sc) sc.hidden = false
				const f = sc ? focusables(sc) : []
				if (f[0]) f[0].focus()
			}, 850)
		})

	document.querySelectorAll('a[href^="#"]').forEach(a =>
		a.addEventListener('click', function (e) {
			const h = this.getAttribute('href')
			if (h === '#contacts') return
			if (h === '#' || h === '#top') {
				e.preventDefault()
				setMenu(false)
				scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
				return
			}
			const t = document.querySelector(h)
			if (!t) return
			e.preventDefault()
			setMenu(false)
			const off = parseFloat(getComputedStyle(root).getPropertyValue('--head-lift')) || 62
			scrollTo({
				top: Math.max(0, t.getBoundingClientRect().top + scrollY - off - 14),
				behavior: reduced ? 'auto' : 'smooth',
			})
		}),
	)

	addEventListener('resize', () => {
		if (innerWidth > 1024 && sideOpen) setSide(false)
		const side = $('catSide')
		if (side) side.setAttribute('aria-hidden', String(!sideOpen && innerWidth <= 1024))
		syncRowMin()
		railReveal()
	})
	addEventListener('popstate', () => {
		readURL()
		buildFilters()
		const s = $('catSearch')
		if (s) s.value = state.q
		const so = $('catSort')
		if (so) so.value = state.sort
		render()
	})
	if (window.ResizeObserver) {
		const side = $('catSide')
		if (side) new ResizeObserver(() => syncRowMin()).observe(side)
	}
}

/* ======================= ТЕМА ======================= */
function initTheme() {
	const KEY = 'wm-v2-theme',
		META = { light: '#F4EDE3', dark: '#12100E' }
	const knives = Array.prototype.slice.call(document.querySelectorAll('.knife'))
	const meta = document.querySelector('meta[name="theme-color"]')
	const sync = t => {
		knives.forEach(k => {
			k.dataset.pos = t === 'dark' ? 'night' : 'day'
			k.setAttribute('aria-checked', String(t === 'dark'))
		})
		if (meta) meta.setAttribute('content', META[t] || META.light)
	}
	const applyT = t => {
		root.setAttribute('data-theme', t)
		sync(t)
		try {
			localStorage.setItem(KEY, t)
		} catch (e) {}
	}
	const toggle = k => {
		const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'
		if (k && !reduced) {
			const a = k.querySelector('.knife__arc')
			if (a) {
				a.classList.remove('is-fire')
				void a.getBoundingClientRect()
				a.classList.add('is-fire')
			}
		}
		if (!document.startViewTransition || reduced || !k) {
			applyT(next)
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
			.startViewTransition(() => applyT(next))
			.finished.finally(() => root.classList.remove('vt-arc'))
	}
	knives.forEach(k => k.addEventListener('click', () => toggle(k)))
	sync(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light')
	addEventListener('keydown', e => {
		if (e.altKey && (e.code === 'KeyT' || String(e.key).toLowerCase() === 't')) {
			e.preventDefault()
			toggle(knives[0])
		}
	})
}

/* ======================= СТАРТ ======================= */
function start() {
	filtersEl = $('catFilters')
	grid = $('catGrid')
	if (grid) {
		endEl = $('catEnd')
		if (!endEl) {
			endEl = document.createElement('p')
			endEl.id = 'catEnd'
			endEl.className = 'cat-end'
			grid.after(endEl)
		}
	}
	if (!PRODUCTS.length) {
		if (grid) grid.hidden = true
		const em = $('catEmpty')
		if (em) em.hidden = false
		setText('catEmptyText', 'Не найден catalog-data.js. Подключите его перед catalog.js.')
		bindUI()
		initTheme()
		return
	}
	const inStock = PRODUCTS.filter(p => p.stock !== 'order').length
	const order = PRODUCTS.filter(p => p.stock === 'order').length
	const stats = $('catHeroStats')
	if (stats)
		stats.innerHTML = [
			['cu', PRODUCTS.length, 'моделей в каталоге'],
			['br', brands.length, 'производителей'],
			['pa', inStock, 'позиций на складе'],
			['ar', order, 'под заказ 3–14 дней'],
		]
			.map(
				([h, v, l]) =>
					`<li class="hstat hue--${h}"><span class="hstat__v">${v}</span><span class="hstat__l">${l}</span></li>`,
			)
			.join('')

	const tg = $('leadTaskGrid')
	if (tg)
		tg.innerHTML = TASKS.map(
			x =>
				`<button type="button" class="opt" data-task="${x.v}" aria-pressed="${x.v === 'ask'}"><span class="opt__i"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${x.i}</svg></span><span class="opt__b"><b>${esc(x.t)}</b><i>${esc(x.n)}</i></span><span class="opt__ck"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg></span></button>`,
		).join('')

	readURL()
	buildFilters()
	bindUI()
	initTheme()
	initRailDrag()

	const s = $('catSearch')
	if (s) s.value = state.q
	const c = $('catSearchClear')
	if (c) c.hidden = !state.q
	const so = $('catSort')
	if (so) so.value = state.sort
	const g = $('catViewGrid')
	if (g) g.setAttribute('aria-pressed', String(state.view === 'grid'))
	const l = $('catViewList')
	if (l) l.setAttribute('aria-pressed', String(state.view === 'list'))
	const side = $('catSide')
	if (side) side.setAttribute('aria-hidden', String(innerWidth <= 1024))

	renderTray()
	renderCart()
	render()
	paintSheet()
	setText('siteYear', String(new Date().getFullYear()))

	if (!reduced && 'IntersectionObserver' in window) {
		const io = new IntersectionObserver(
			en =>
				en.forEach(x => {
					if (x.isIntersecting) {
						x.target.classList.add('rv--in')
						io.unobserve(x.target)
					}
				}),
			{ threshold: 0.05, rootMargin: '0px 0px -4% 0px' },
		)
		document.querySelectorAll('.how__card, .plate').forEach((el, i) => {
			el.classList.add('rv')
			el.style.transitionDelay = Math.min(i, 6) * 70 + 'ms'
			io.observe(el)
		})
	} else document.querySelectorAll('.rv').forEach(e => e.classList.add('rv--in'))

	addEventListener('load', () => {
		syncRowMin()
		railReveal()
	})
	if (document.fonts && document.fonts.ready)
		document.fonts.ready.then(() => {
			syncRowMin()
			railReveal()
		})
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
else start()

/* ==========================================================================
   WORDMASTER · РАСЧЁТНОЕ ЯДРО
   Чистая математика без DOM. Проверяется самопроверкой ниже.
   ========================================================================== */
window.WMCalc = (function () {
	'use strict'

	const AVG_DAYS = 30.44
	const SQRT3 = Math.sqrt(3)
	const C_WATER = 4.186 // кДж/(кг·К)

	/* ========================= РЕЖИМЫ РАБОТЫ ========================= */
	const MODES = {
		continuous: {
			label: 'Постоянная работа',
			short: 'постоянно',
			hint: 'Прибор работает всё указанное время примерно на своей мощности: лампы, роутер, вентиляция.',
			fields: ['hours'],
			profile: 'flat',
		},
		cyclic: {
			label: 'Циклическая работа',
			short: 'циклами',
			hint: 'Прибор подключён постоянно, но компрессор включается и выключается. Доля работы — сколько времени он реально холодит.',
			fields: ['hours', 'duty'],
			profile: 'flat',
			dutyLabel: 'Доля реальной работы',
		},
		thermo: {
			label: 'Нагрев с термостатом',
			short: 'термостат',
			hint: 'Нагревает до заданной температуры и отключается. Полная мощность нужна только часть времени.',
			fields: ['hours', 'duty'],
			profile: 'heating',
			dutyLabel: 'Доля времени нагрева',
		},
		inverter: {
			label: 'Инвертор / переменная мощность',
			short: 'инвертор',
			hint: 'Мощность плавно меняется под нагрузку. Средняя загрузка — какая доля от максимума в среднем.',
			fields: ['hours', 'duty'],
			profile: 'cooling',
			dutyLabel: 'Средняя загрузка',
		},
		cycle: {
			label: 'Отдельные циклы (программы)',
			short: 'циклы',
			hint: 'Стиральная и посудомоечная машины считают энергию программой, а не мощностью нагревателя. Расход за цикл точнее.',
			fields: ['cycles', 'kwhCycle', 'minutes'],
			profile: 'laundry',
		},
		burst: {
			label: 'Короткие включения',
			short: 'включения',
			hint: 'Чайник, микроволновка, утюг, насос. Считаем минуты работы и число включений за день.',
			fields: ['minutes', 'cycles'],
			profile: 'kitchen',
		},
	}

	/* ========================= КАТЕГОРИИ ========================= */
	const CATS = [
		{ key: 'kitchen', name: 'Кухня', hue: 'cu', icon: 'pot' },
		{ key: 'light', name: 'Освещение и электроника', hue: 'ar', icon: 'bulb' },
		{ key: 'climate', name: 'Климат и отопление', hue: 'em', icon: 'thermo' },
		{ key: 'water', name: 'Водоснабжение', hue: 'pa', icon: 'drop' },
		{ key: 'other', name: 'Другие приборы', hue: 'vi', icon: 'plug' },
		{ key: 'custom', name: 'Мои приборы', hue: 'br', icon: 'star' },
	]
	const CAT_BY = CATS.reduce((a, c) => ((a[c.key] = c), a), {})

	/* ========================= ОБЪЕКТЫ ========================= */
	const OBJECTS = [
		{
			key: 'flat',
			name: 'Квартира',
			note: 'обычно один ввод 220 В',
			kSim: 0.85,
			people: 2,
			icon: 'building',
		},
		{
			key: 'house',
			name: 'Частный дом',
			note: 'свой ввод, насос, отопление',
			kSim: 0.9,
			people: 4,
			icon: 'home',
		},
		{
			key: 'dacha',
			name: 'Дача',
			note: 'сезонное использование',
			kSim: 0.8,
			people: 3,
			icon: 'tent',
		},
		{
			key: 'office',
			name: 'Офис',
			note: 'рабочий график, техника',
			kSim: 0.85,
			people: 8,
			icon: 'briefcase',
		},
		{
			key: 'retail',
			name: 'Коммерческое помещение',
			note: 'витрины, холод, вентиляция',
			kSim: 0.85,
			people: 6,
			icon: 'store',
		},
		{
			key: 'other',
			name: 'Другое',
			note: 'свой набор приборов',
			kSim: 0.85,
			people: 1,
			icon: 'dots',
		},
	]

	/* ========================= СУТОЧНЫЕ ПРОФИЛИ ========================= */
	const PROFILES = {
		flat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
		kitchen: [0, 0, 0, 0, 0, 1, 3, 5, 4, 2, 1, 2, 4, 3, 1, 1, 2, 4, 6, 5, 3, 1, 0, 0],
		evening: [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 2, 3, 5, 6, 6, 5, 4, 2, 1],
		office: [0, 0, 0, 0, 0, 0, 1, 3, 6, 7, 7, 7, 6, 7, 7, 7, 6, 5, 3, 1, 0, 0, 0, 0],
		cooling: [1, 1, 1, 1, 1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 8, 8, 7, 6, 5, 4, 3, 2, 1, 1],
		heating: [3, 3, 3, 3, 3, 4, 6, 7, 6, 4, 3, 3, 3, 3, 3, 4, 6, 8, 8, 7, 6, 5, 4, 3],
		water: [1, 0, 0, 0, 0, 2, 6, 8, 6, 3, 1, 1, 1, 1, 1, 1, 2, 4, 6, 8, 7, 5, 3, 1],
		laundry: [0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 4, 3, 3, 2, 2, 3, 4, 5, 5, 4, 3, 1, 0],
		night: [6, 6, 6, 6, 6, 5, 3, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6],
	}
	const PROFILE_BY_MODE = {
		continuous: 'flat',
		cyclic: 'flat',
		thermo: 'heating',
		inverter: 'cooling',
		cycle: 'laundry',
		burst: 'kitchen',
	}

	/* ========================= КАТАЛОГ ПРИБОРОВ ========================= */
	/* w — паспортная (или типичная) активная мощность, Вт
	   est — значение ориентировочное, требует уточнения по шильдику
	   sim — участие прибора в пиковой нагрузке (коэффициент спроса)
	   start — кратность пускового тока (для двигателей)                */
	const CATALOG = [
		// --- Кухня ---
		{
			key: 'fridge',
			cat: 'kitchen',
			name: 'Холодильник',
			icon: 'fridge',
			w: 150,
			est: true,
			mode: 'cyclic',
			hours: 24,
			days: 30,
			duty: 0.3,
			cos: 0.8,
			start: 3.0,
			sim: 0.8,
			note: 'Компрессор работает примерно треть суток. Паспортная мощность — это мощность во время работы, а не среднее потребление.',
		},
		{
			key: 'freezer',
			cat: 'kitchen',
			name: 'Морозильная камера',
			icon: 'freezer',
			w: 120,
			est: true,
			mode: 'cyclic',
			hours: 24,
			days: 30,
			duty: 0.35,
			cos: 0.8,
			start: 3.0,
			sim: 0.7,
			note: 'Отдельная морозильная камера cycles чаще холодильника — доля работы выше.',
		},
		{
			key: 'stove',
			cat: 'kitchen',
			name: 'Электрическая плита',
			icon: 'stove',
			w: 7000,
			est: true,
			mode: 'thermo',
			hours: 1.0,
			days: 30,
			duty: 0.3,
			cos: 1.0,
			start: 1,
			sim: 0.7,
			note: 'Все конфорки на максимуме — редкость. Конфорки и термостат работают циклами.',
		},
		{
			key: 'oven',
			cat: 'kitchen',
			name: 'Духовой шкаф',
			icon: 'oven',
			w: 2500,
			est: true,
			mode: 'thermo',
			hours: 0.7,
			days: 20,
			duty: 0.5,
			cos: 1.0,
			start: 1,
			sim: 0.5,
			note: 'После разогрева нагреватель включается периодически, поддерживая температуру.',
		},
		{
			key: 'microwave',
			cat: 'kitchen',
			name: 'Микроволновая печь',
			icon: 'microwave',
			w: 1200,
			est: true,
			mode: 'burst',
			minutes: 10,
			cycles: 2,
			days: 25,
			cos: 0.9,
			start: 1.2,
			sim: 0.4,
			note: 'Считаем минуты разогрева, а не часы. Потребляемая мощность выше полезной.',
		},
		{
			key: 'kettle',
			cat: 'kitchen',
			name: 'Электрический чайник',
			icon: 'kettle',
			w: 2200,
			est: true,
			mode: 'burst',
			minutes: 4,
			cycles: 5,
			days: 30,
			cos: 1.0,
			start: 1,
			sim: 0.5,
			note: 'Одно кипячение — около 3–5 минут. Мощность большая, но время очень короткое.',
		},
		{
			key: 'coffee',
			cat: 'kitchen',
			name: 'Кофемашина',
			icon: 'coffee',
			w: 1400,
			est: true,
			mode: 'burst',
			minutes: 5,
			cycles: 2,
			days: 30,
			cos: 0.95,
			start: 1.2,
			sim: 0.3,
			note: 'Нагрев воды короткий, остальное время —待机 режим с малым потреблением.',
		},
		{
			key: 'dishwasher',
			cat: 'kitchen',
			name: 'Посудомоечная машина',
			icon: 'dishwasher',
			w: 2100,
			est: true,
			mode: 'cycle',
			cycles: 1,
			kwhCycle: 1.0,
			minutes: 120,
			days: 20,
			cos: 0.95,
			start: 1.2,
			sim: 0.5,
			note: 'Расход за программу точнее, чем мощность нагревателя × время. Эко-программы заметно экономичнее.',
		},

		// --- Освещение и электроника ---
		{
			key: 'led',
			cat: 'light',
			name: 'Светодиодные лампы',
			icon: 'bulb',
			w: 10,
			est: true,
			mode: 'continuous',
			hours: 5,
			days: 30,
			qty: 8,
			cos: 0.9,
			start: 1,
			sim: 0.9,
			note: 'Укажите количество ламп и их мощность. Светодиодная лампа 10 Вт заменяет 75 Вт накаливания.',
		},
		{
			key: 'tv',
			cat: 'light',
			name: 'Телевизор',
			icon: 'tv',
			w: 100,
			est: true,
			mode: 'continuous',
			hours: 4,
			days: 30,
			cos: 0.95,
			start: 1,
			sim: 0.7,
			note: 'Реальная мощность зависит от яркости и диагонали. В режиме ожидания — единицы ватт.',
		},
		{
			key: 'pc',
			cat: 'light',
			name: 'Компьютер',
			icon: 'pc',
			w: 350,
			est: true,
			mode: 'continuous',
			hours: 6,
			days: 26,
			cos: 0.95,
			start: 1.2,
			sim: 0.7,
			note: 'Блок питания 500 Вт не потребляет 500 Вт постоянно._office-нагрузка обычно 60–120 Вт.',
		},
		{
			key: 'laptop',
			cat: 'light',
			name: 'Ноутбук',
			icon: 'laptop',
			w: 65,
			est: true,
			mode: 'continuous',
			hours: 8,
			days: 26,
			cos: 0.95,
			start: 1,
			sim: 0.6,
			note: 'Мощность зарядного устройства — максимум. Средняя нагрузка ниже.',
		},
		{
			key: 'router',
			cat: 'light',
			name: 'Роутер',
			icon: 'router',
			w: 12,
			est: true,
			mode: 'continuous',
			hours: 24,
			days: 30,
			cos: 0.9,
			start: 1,
			sim: 1.0,
			note: 'Работает круглосуточно, но потребляет мало: около 8–15 Вт.',
		},
		{
			key: 'charger',
			cat: 'light',
			name: 'Зарядные устройства',
			icon: 'charger',
			w: 20,
			est: true,
			mode: 'continuous',
			hours: 6,
			days: 30,
			qty: 3,
			cos: 0.85,
			start: 1,
			sim: 0.5,
			note: 'Зарядка телефона — 5–20 Вт на несколько часов.',
		},

		// --- Климат и отопление ---
		{
			key: 'ac',
			cat: 'climate',
			name: 'Кондиционер',
			icon: 'ac',
			w: 1100,
			est: true,
			mode: 'inverter',
			hours: 8,
			days: 20,
			duty: 0.55,
			cos: 0.95,
			start: 1.2,
			sim: 0.7,
			note: 'Инверторный кондиционер большую часть времени работает на частичной мощности.',
		},
		{
			key: 'heater',
			cat: 'climate',
			name: 'Обогреватель',
			icon: 'heater',
			w: 2000,
			est: true,
			mode: 'thermo',
			hours: 6,
			days: 25,
			duty: 0.5,
			cos: 1.0,
			start: 1,
			sim: 0.6,
			note: 'С термостатом включается периодически. Без термостата работает постоянно на полной мощности.',
		},
		{
			key: 'eboiler',
			cat: 'climate',
			name: 'Электрический котёл',
			icon: 'eboiler',
			w: 6000,
			est: true,
			mode: 'thermo',
			hours: 10,
			days: 30,
			duty: 0.45,
			cos: 1.0,
			start: 1,
			sim: 0.8,
			note: 'Реальный расход зависит от теплопотерь дома и погоды. Летом доля нагрева резко падает.',
		},
		{
			key: 'gboiler',
			cat: 'climate',
			name: 'Газовый котёл (электрика)',
			icon: 'gboiler',
			w: 130,
			est: true,
			mode: 'continuous',
			hours: 24,
			days: 30,
			cos: 0.8,
			start: 3.0,
			sim: 1.0,
			note: 'Газ греет воду, электричество нужно автоматике и насосу. Именно поэтому котёл чувствителен к скачкам напряжения.',
		},
		{
			key: 'vent',
			cat: 'climate',
			name: 'Вентиляция',
			icon: 'fan',
			w: 60,
			est: true,
			mode: 'continuous',
			hours: 12,
			days: 30,
			cos: 0.85,
			start: 2.5,
			sim: 0.8,
			note: 'Вентилятор работает длительно и равномерно.',
		},

		// --- Водоснабжение ---
		{
			key: 'boiler',
			cat: 'water',
			name: 'Накопительный водонагреватель',
			icon: 'tank',
			w: 2000,
			est: true,
			mode: 'thermo',
			hours: 24,
			days: 30,
			duty: 0.25,
			cos: 1.0,
			start: 1,
			sim: 0.6,
			water: true,
			note: 'Бойлер греет воду периодически. Точнее считать по объёму бака и температуре воды — включите уточнение по воде.',
		},
		{
			key: 'instant',
			cat: 'water',
			name: 'Проточный водонагреватель',
			icon: 'instant',
			w: 8000,
			est: true,
			mode: 'burst',
			minutes: 8,
			cycles: 3,
			days: 30,
			cos: 1.0,
			start: 1,
			sim: 0.5,
			note: 'Очень мощная нагрузка, но короткая. Требует отдельной линии — это проверяется отдельно.',
		},
		{
			key: 'pump',
			cat: 'water',
			name: 'Насос',
			icon: 'pump',
			w: 900,
			est: true,
			mode: 'burst',
			minutes: 5,
			cycles: 10,
			days: 30,
			cos: 0.8,
			start: 5.0,
			sim: 0.5,
			note: 'Пусковой ток в 3–7 раз выше рабочего. Это важно для выбора защиты, но не для расчёта энергии.',
		},
		{
			key: 'station',
			cat: 'water',
			name: 'Станция водоснабжения',
			icon: 'station',
			w: 1100,
			est: true,
			mode: 'burst',
			minutes: 5,
			cycles: 12,
			days: 30,
			cos: 0.8,
			start: 5.0,
			sim: 0.5,
			note: 'Гидроаккумулятор сокращает число включений. Чем больше бак — тем реже стартует насос.',
		},

		// --- Другие приборы ---
		{
			key: 'washer',
			cat: 'other',
			name: 'Стиральная машина',
			icon: 'washer',
			w: 2200,
			est: true,
			mode: 'cycle',
			cycles: 1,
			kwhCycle: 0.9,
			minutes: 90,
			days: 12,
			cos: 0.95,
			start: 2.0,
			sim: 0.5,
			note: 'Стирка при 40 °C расходует заметно меньше, чем при 90 °C. Расход за программу — самый честный показатель.',
		},
		{
			key: 'dryer',
			cat: 'other',
			name: 'Сушильная машина',
			icon: 'dryer',
			w: 2500,
			est: true,
			mode: 'cycle',
			cycles: 1,
			kwhCycle: 1.8,
			minutes: 120,
			days: 8,
			cos: 0.95,
			start: 2.0,
			sim: 0.4,
			note: 'Модели с тепловым насосом расходуют в 2–3 раза меньше конденсационных.',
		},
		{
			key: 'vacuum',
			cat: 'other',
			name: 'Пылесос',
			icon: 'vacuum',
			w: 1600,
			est: true,
			mode: 'burst',
			minutes: 15,
			cycles: 1,
			days: 8,
			cos: 0.9,
			start: 3.0,
			sim: 0.2,
			note: 'Короткая работа, влияние на месячный расход небольшое.',
		},
		{
			key: 'iron',
			cat: 'other',
			name: 'Утюг',
			icon: 'iron',
			w: 2200,
			est: true,
			mode: 'burst',
			minutes: 20,
			cycles: 1,
			days: 8,
			cos: 1.0,
			start: 1,
			sim: 0.3,
			note: 'Нагреватель включается циклами, поддерживая температуру подошвы.',
		},
	]
	const CAT_BY_KEY = CATALOG.reduce((a, d) => ((a[d.key] = d), a), {})

	/* ========================= ИКОНКИ ========================= */
	const ICONS = {
		fridge: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M6 10h12M9 6v2M9 13v3"/>',
		freezer:
			'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 8v8M9 10l6 4M15 10l-6 4"/>',
		stove:
			'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="2"/><circle cx="15.5" cy="8.5" r="2"/><circle cx="8.5" cy="15.5" r="2"/><circle cx="15.5" cy="15.5" r="2"/>',
		oven: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 8h18"/><rect x="6" y="11" width="12" height="7" rx="1"/><path d="M7 5.5h2"/>',
		microwave:
			'<rect x="2" y="6" width="20" height="12" rx="2"/><rect x="5" y="9" width="10" height="6" rx="1"/><path d="M18 10v4"/>',
		kettle:
			'<path d="M6 9h11l2 4v6a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M6 9V6h6M17 11l3-3"/>',
		coffee:
			'<path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 9h2a2 2 0 0 1 0 4h-2M8 3v2M12 3v2"/>',
		dishwasher:
			'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 8h16"/><path d="M8 13c1.5-2 3-2 4 0s2.5 2 4 0"/>',
		bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V17h7v-3.1A6 6 0 0 0 12 3z"/>',
		tv: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
		pc: '<rect x="2" y="4" width="20" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
		laptop: '<rect x="4" y="5" width="16" height="11" rx="1"/><path d="M2 19h20"/>',
		router:
			'<rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 17h.01M11 17h.01M8 9a6 6 0 0 1 8 0M11 6a3 3 0 0 1 2 0"/>',
		charger: '<path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-12 0z"/><path d="M12 17v5"/>',
		ac: '<rect x="2" y="5" width="20" height="8" rx="2"/><path d="M6 9h12M7 16c1 2 3 2 4 0M14 16c1 2 3 2 4 0"/>',
		heater: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 4v16M12 4v16M16 4v16"/>',
		eboiler:
			'<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M12 8c1.5 1.5 2 2.5 2 3.5a2 2 0 0 1-4 0c0-1 .5-2 2-3.5z"/><path d="M9 17h6"/>',
		gboiler:
			'<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M12 7c2 2 3 3.5 3 5a3 3 0 0 1-6 0c0-1.5 1-3 3-5z"/>',
		fan: '<circle cx="12" cy="12" r="2"/><path d="M12 10c0-4-1-6-3-6s-2 3 3 6M14 12c4 0 6-1 6-3s-3-2-6 3M12 14c0 4 1 6 3 6s2-3-3-6M10 12c-4 0-6 1-6 3s3 2 6-3"/>',
		tank: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M9 8h6M9 12h6M12 16v3"/>',
		instant: '<rect x="6" y="3" width="12" height="18" rx="3"/><path d="M13 8l-3 4h4l-3 4"/>',
		pump: '<circle cx="11" cy="13" r="6"/><path d="M11 13l4-3M17 7h4v4M4 13H2"/>',
		station:
			'<rect x="3" y="8" width="10" height="12" rx="3"/><circle cx="18" cy="15" r="4"/><path d="M13 15h1M18 15l2-2"/>',
		washer:
			'<rect x="4" y="2" width="16" height="20" rx="2"/><circle cx="12" cy="14" r="5"/><path d="M7 6h.01M10 6h.01"/>',
		dryer:
			'<rect x="4" y="2" width="16" height="20" rx="2"/><circle cx="12" cy="14" r="5"/><path d="M9 14c1.5-2 4.5-2 6 0"/>',
		vacuum: '<circle cx="9" cy="16" r="5"/><path d="M14 16h4a3 3 0 0 0 3-3V6M18 6h-4"/>',
		iron: '<path d="M3 17h18v-3a7 7 0 0 0-7-7H8l-5 7z"/><path d="M8 7V4h6"/>',
		plug: '<path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-12 0z"/><path d="M12 17v5"/>',
		star: '<path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.4l6-.8z"/>',
		pot: '<path d="M4 9h16v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M2 9h2M20 9h2M9 5c0-1 1-2 3-2s3 1 3 2"/>',
		thermo: '<path d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0z"/>',
		drop: '<path d="M12 2.7l5.5 6.7A7.5 7.5 0 1 0 6.5 9.4z"/>',
		building:
			'<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M8 7h2M8 11h2M8 15h2M14 7h2M14 11h2M14 15h2"/>',
		home: '<path d="M3 10.5L12 3l9 7.5V21H3z"/><path d="M9 21v-6h6v6"/>',
		tent: '<path d="M12 4L3 20h18z"/><path d="M12 4v16M8 20l4-7 4 7"/>',
		briefcase:
			'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
		store: '<path d="M3 9l2-5h14l2 5M3 9h18v11H3z"/><path d="M9 20v-6h6v6"/>',
		dots: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
	}
	const icon = (k, s) =>
		'<svg width="' +
		(s || 18) +
		'" height="' +
		(s || 18) +
		'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
		(ICONS[k] || ICONS.plug) +
		'</svg>'

	/* ========================= ФАБРИКА УСТРОЙСТВА ========================= */
	let uidSeq = 0
	function makeDevice(key, over) {
		const src = CAT_BY_KEY[key]
		const base = src
			? {
					key: src.key,
					cat: src.cat,
					name: src.name,
					icon: src.icon,
					w: src.w,
					est: !!src.est,
					mode: src.mode,
					hours: src.hours != null ? src.hours : 1,
					days: src.days != null ? src.days : 30,
					duty: src.duty != null ? src.duty : 0.5,
					cycles: src.cycles != null ? src.cycles : 1,
					minutes: src.minutes != null ? src.minutes : 10,
					kwhCycle: src.kwhCycle != null ? src.kwhCycle : 0,
					cos: src.cos != null ? src.cos : 0.95,
					start: src.start != null ? src.start : 1,
					sim: src.sim != null ? src.sim : 0.6,
					qty: src.qty != null ? src.qty : 1,
					note: src.note || '',
					waterCapable: !!src.water,
				}
			: {
					key: 'custom',
					cat: 'custom',
					name: 'Мой прибор',
					icon: 'star',
					w: 1000,
					est: true,
					mode: 'continuous',
					hours: 2,
					days: 30,
					duty: 0.5,
					cycles: 1,
					minutes: 10,
					kwhCycle: 0,
					cos: 0.95,
					start: 1,
					sim: 0.6,
					qty: 1,
					note: 'Пользовательское устройство. Уточните мощность по шильдику.',
					waterCapable: false,
				}
		base.uid = 'd' + ++uidSeq + '_' + Math.random().toString(36).slice(2, 7)
		base.phase = 'auto'
		base.water = { on: false, liters: 100, tIn: 15, tOut: 60, times: 1, loss: 0.8 }
		return Object.assign(base, over || {})
	}

	/* ========================= ЭНЕРГИЯ ОДНОГО УСТРОЙСТВА ========================= */
	function waterKwh(w) {
		const dT = Math.max(0, Number(w.tOut) - Number(w.tIn))
		const heat = (Number(w.liters) * C_WATER * dT) / 3600
		return heat * Math.max(0, Number(w.times)) + Math.max(0, Number(w.loss))
	}

	// кВт·ч за одни сутки использования, на одну штуку
	function energyDay(d) {
		const w = Math.max(0, Number(d.w) || 0)
		const h = Math.max(0, Number(d.hours) || 0)
		const duty = Math.min(1, Math.max(0, Number(d.duty) || 0))
		const cyc = Math.max(0, Number(d.cycles) || 0)
		const min = Math.max(0, Number(d.minutes) || 0)
		switch (d.mode) {
			case 'continuous':
				return (w * h) / 1000
			case 'cyclic':
			case 'inverter':
				return (w * h * duty) / 1000
			case 'thermo':
				if (d.water && d.water.on) return waterKwh(d.water)
				return (w * h * duty) / 1000
			case 'cycle': {
				const per = Number(d.kwhCycle) > 0 ? Number(d.kwhCycle) : (w * (min / 60) * 0.55) / 1000
				return per * cyc
			}
			case 'burst':
				return (w * (min / 60) * cyc) / 1000
			default:
				return (w * h) / 1000
		}
	}

	// эквивалентные часы полной мощности в сутки — для проверки правдоподобия
	function fullLoadHours(d) {
		const kw = (Number(d.w) || 0) / 1000
		return kw > 0 ? energyDay(d) / kw : 0
	}

	/* ========================= РАСПРЕДЕЛЕНИЕ ПО ФАЗАМ ========================= */
	function balancePhases(items) {
		const load = [0, 0, 0]
		const map = {}
		const sorted = items.slice().sort((a, b) => b.pDemand - a.pDemand)
		sorted.forEach(it => {
			if (it.phase === '3') {
				map[it.uid] = '3'
				return
			}
			let idx
			if (it.phase === 'L1' || it.phase === 'L2' || it.phase === 'L3') idx = Number(it.phase[1]) - 1
			else {
				idx = load.indexOf(Math.min.apply(null, load))
				map[it.uid] = 'L' + (idx + 1)
			}
			if (map[it.uid] == null) map[it.uid] = 'L' + (idx + 1)
			load[idx] += it.pDemand
		})
		items.forEach(it => {
			if (it.phase === '3') {
				load[0] += it.pDemand / 3
				load[1] += it.pDemand / 3
				load[2] += it.pDemand / 3
			}
		})
		return { map, load }
	}

	/* ========================= ОСНОВНОЙ РАСЧЁТ ========================= */
	function compute(state) {
		const net = state.net
		const tariff = state.tariff
		const people = Math.max(1, Number(state.people) || 1)
		const kSim = Math.min(1, Math.max(0.1, Number(state.kSim) || 0.85))
		const daysPerMonth = Math.max(1, Number(state.monthDays) || AVG_DAYS)

		const devices = state.devices || []
		const rows = devices.map(d => {
			const qty = Math.max(1, Math.round(Number(d.qty) || 1))
			const eDayOne = energyDay(d)
			const eDay = eDayOne * qty
			const days = Math.min(31, Math.max(0, Number(d.days) || 0))
			const eMonth = eDay * days
			const eYear = eMonth * 12
			const pRun = ((Number(d.w) || 0) * qty) / 1000
			const sim = Math.min(1, Math.max(0, Number(d.sim) || 0))
			const pDemand = pRun * sim
			const cos = Math.min(1, Math.max(0.5, Number(d.cos) || 0.95))
			const qDemand = pDemand * Math.tan(Math.acos(cos))
			return {
				uid: d.uid,
				key: d.key,
				name: d.name,
				cat: d.cat,
				icon: d.icon,
				qty: qty,
				w: Number(d.w) || 0,
				mode: d.mode,
				est: !!d.est,
				note: d.note,
				hours: Number(d.hours) || 0,
				days: days,
				duty: Number(d.duty) || 0,
				cycles: Number(d.cycles) || 0,
				minutes: Number(d.minutes) || 0,
				kwhCycle: Number(d.kwhCycle) || 0,
				cos: cos,
				start: Number(d.start) || 1,
				sim: sim,
				phase: d.phase || 'auto',
				water: d.water,
				waterOn: !!(d.water && d.water.on),
				eDayOne: eDayOne,
				eDay: eDay,
				eMonth: eMonth,
				eYear: eYear,
				pRun: pRun,
				pDemand: pDemand,
				qDemand: qDemand,
				flh: fullLoadHours(d),
			}
		})

		const pInst = rows.reduce((s, r) => s + r.pRun, 0)
		const pAfterSim = rows.reduce((s, r) => s + r.pDemand, 0)
		const qAfterSim = rows.reduce((s, r) => s + r.qDemand, 0)
		const pCalc = pAfterSim * kSim
		const qCalc = qAfterSim * kSim
		const sCalc = Math.sqrt(pCalc * pCalc + qCalc * qCalc)
		const cosTotal = sCalc > 0 ? pCalc / sCalc : 1

		const uPhase = Math.max(100, Number(net.uPhase) || 230)
		const uLine = Math.max(170, Number(net.uLine) || 400)
		const three = net.phases === 3

		let current
		if (three) {
			const bal = balancePhases(rows)
			const qMap = {}
			rows.forEach(r => {
				const ph = bal.map[r.uid]
				if (ph === '3') {
					for (let i = 1; i <= 3; i++) qMap['L' + i] = (qMap['L' + i] || 0) + (r.qDemand * kSim) / 3
				} else qMap[ph] = (qMap[ph] || 0) + r.qDemand * kSim
			})
			const phases = [0, 1, 2].map(i => {
				const p = bal.load[i] * kSim
				const q = qMap['L' + (i + 1)] || 0
				const s = Math.sqrt(p * p + q * q)
				return { name: 'L' + (i + 1), p: p, q: q, s: s, i: (s * 1000) / uPhase }
			})
			const avg = phases.reduce((s, p) => s + p.i, 0) / 3
			const mx = Math.max.apply(
				null,
				phases.map(p => p.i),
			)
			const mn = Math.min.apply(
				null,
				phases.map(p => p.i),
			)
			current = {
				three: true,
				uPhase: uPhase,
				uLine: uLine,
				iEq: (sCalc * 1000) / (SQRT3 * uLine),
				iMax: mx,
				iMin: mn,
				iAvg: avg,
				imbalance: avg > 0 ? ((mx - mn) / avg) * 100 : 0,
				phases: phases,
				phaseMap: bal.map,
			}
		} else {
			current = {
				three: false,
				uPhase: uPhase,
				uLine: uLine,
				iEq: (sCalc * 1000) / uPhase,
				iMax: (sCalc * 1000) / uPhase,
				iMin: (sCalc * 1000) / uPhase,
				iAvg: (sCalc * 1000) / uPhase,
				imbalance: 0,
				phases: [{ name: 'L1', p: pCalc, q: qCalc, s: sCalc, i: (sCalc * 1000) / uPhase }],
				phaseMap: {},
			}
		}

		// Пусковой ток: худший случай — самый тяжёлый двигатель стартует при работающей остальной нагрузке
		let start = { max: 0, name: '', peak: current.iMax, mult: 1 }
		if (net.startCurrents) {
			let worst = null
			rows.forEach(r => {
				if (r.start <= 1.05) return
				const u = three && r.phase === '3' ? uLine * SQRT3 : uPhase
				const iRated = (r.pRun * 1000) / (u * r.cos)
				const iStart = iRated * r.start
				if (!worst || iStart - iRated > worst.delta)
					worst = { delta: iStart - iRated, iStart: iStart, name: r.name, mult: r.start }
			})
			if (worst)
				start = {
					max: worst.iStart,
					name: worst.name,
					mult: worst.mult,
					peak: current.iMax + worst.delta,
				}
		}

		// Энергия
		const eDay = rows.reduce((s, r) => s + r.eDay, 0)
		const eMonth = rows.reduce((s, r) => s + r.eMonth, 0)
		const eYear = eMonth * 12
		const eDayAvg = eMonth / daysPerMonth

		// Тариф
		const zones = (tariff.zones || []).filter(z => Number(z.rate) >= 0)
		const rateSum = zones.reduce((s, z) => s + (Number(z.rate) > 0 ? 1 : 0), 0)
		const shareSum = zones.reduce((s, z) => s + (Number(z.share) || 0), 0)
		const tariffReady =
			zones.length > 0 &&
			rateSum === zones.length &&
			(zones.length === 1 || Math.abs(shareSum - 100) < 0.5)
		let blended = 0
		if (tariffReady) {
			blended =
				zones.length === 1
					? Number(zones[0].rate)
					: zones.reduce((s, z) => s + Number(z.rate) * (Number(z.share) / 100), 0)
		}
		const cost = {
			ready: tariffReady,
			blended: blended,
			currency: tariff.currency || '₽',
			day: tariffReady ? eDayAvg * blended : null,
			month: tariffReady ? eMonth * blended : null,
			year: tariffReady ? eYear * blended : null,
			shareSum: shareSum,
			zoneBreakdown: tariffReady
				? zones.map(z => ({
						name: z.name,
						rate: Number(z.rate),
						share: zones.length === 1 ? 100 : Number(z.share),
						kwh: eMonth * (zones.length === 1 ? 1 : Number(z.share) / 100),
						cost: eMonth * (zones.length === 1 ? 1 : Number(z.share) / 100) * Number(z.rate),
					}))
				: [],
		}

		// Структура
		const total = eMonth || 1
		const byDevice = rows
			.slice()
			.sort((a, b) => b.eMonth - a.eMonth)
			.map(r => Object.assign({}, r, { share: (r.eMonth / total) * 100 }))
		const byCat = CATS.map(c => {
			const items = rows.filter(r => r.cat === c.key)
			const e = items.reduce((s, r) => s + r.eMonth, 0)
			return {
				key: c.key,
				name: c.name,
				hue: c.hue,
				icon: c.icon,
				eMonth: e,
				share: (e / total) * 100,
				count: items.length,
			}
		})
			.filter(c => c.count > 0)
			.sort((a, b) => b.eMonth - a.eMonth)

		// Суточный профиль
		const hourly = new Array(24).fill(0)
		rows.forEach(r => {
			const pk =
				r.key === 'router' || r.key === 'vent'
					? 'flat'
					: r.cat === 'light' && r.mode === 'continuous'
						? 'evening'
						: r.cat === 'water'
							? 'water'
							: r.key === 'pc' || r.key === 'laptop'
								? state.object === 'office' || state.object === 'retail'
									? 'office'
									: 'evening'
								: PROFILE_BY_MODE[r.mode] || 'flat'
			const prof = PROFILES[pk] || PROFILES.flat
			const sum = prof.reduce((a, b) => a + b, 0) || 1
			for (let h = 0; h < 24; h++) hourly[h] += (r.eDay * prof[h]) / sum
		})
		let peakHour = 0
		hourly.forEach((v, h) => {
			if (v > hourly[peakHour]) peakHour = h
		})

		// Накопление по месяцам
		const cumulative = []
		let acc = 0,
			accCost = 0
		for (let m = 0; m < 12; m++) {
			acc += eMonth
			accCost += cost.month || 0
			cumulative.push({ m: m, kwh: acc, cost: accCost })
		}

		// Точность и предупреждения
		const estCount = rows.filter(r => r.est).length
		const tuned = rows.filter(r => !r.est).length
		let accuracy = 'rough'
		if (rows.length && estCount === 0) accuracy = 'good'
		else if (rows.length && tuned / rows.length >= 0.5) accuracy = 'fair'

		const warnings = []
		if (!rows.length)
			warnings.push({
				t: 'bad',
				text: 'Приборы не добавлены. Расчёт появится после добавления хотя бы одного устройства.',
			})
		if (!tariffReady && rows.length)
			warnings.push({
				t: 'warn',
				text:
					zones.length > 1 && Math.abs(shareSum - 100) >= 0.5
						? 'Доли тарифных зон в сумме дают ' + nf(shareSum, 1) + ' %. Нужно ровно 100 %.'
						: 'Тариф не задан полностью — стоимость не рассчитывается. Возьмите ставку из квитанции.',
			})
		if (estCount)
			warnings.push({
				t: 'warn',
				text:
					estCount +
					' ' +
					plural(estCount, ['прибор имеет', 'прибора имеют', 'приборов имеют']) +
					' ориентировочную мощность. Уточните по шильдику — это главный источник погрешности.',
			})
		if (!three && pCalc > 12)
			warnings.push({
				t: 'bad',
				text:
					'Расчётная нагрузка ' +
					nf(pCalc, 1) +
					' кВт для однофазного ввода очень высокая. Типовой однофазный ввод ограничен — требуется отдельная проверка вводного устройства и сети.',
			})
		if (three && current.imbalance > 15)
			warnings.push({
				t: 'warn',
				text:
					'Перекос фаз ' +
					nf(current.imbalance, 0) +
					' %. Перераспределите однофазные приборы между L1–L3.',
			})
		rows.forEach(r => {
			if (r.mode === 'continuous' && r.hours >= 20 && r.w >= 1000)
				warnings.push({
					t: 'warn',
					text:
						'«' +
						r.name +
						'»: ' +
						nf(r.w) +
						' Вт круглосуточно — проверьте режим. Такая нагрузка даёт ' +
						nf(r.eMonth, 0) +
						' кВт·ч/мес.',
				})
			if (r.mode === 'thermo' && r.duty > 0.7)
				warnings.push({
					t: 'warn',
					text:
						'«' +
						r.name +
						'»: доля нагрева ' +
						Math.round(r.duty * 100) +
						' % — почти непрерывная работа. Проверьте теплопотери или設定 термостата.',
				})
			if (r.flh > 24.1)
				warnings.push({
					t: 'bad',
					text:
						'«' +
						r.name +
						'»: расчёт даёт больше 24 ч полной мощности в сутки. Проверьте параметры.',
				})
		})

		const assumptions = [
			'Энергия считается по режиму работы каждого прибора, а не как «мощность × 24 часа».',
			'Для циклических приборов и термостатов используется доля реальной работы; для программ — расход за цикл; для коротких включений — минуты × число включений.',
			'Месячное потребление = расход за сутки использования × число дней использования в месяц. Годовое = месячное × 12 без сезонной поправки.',
			'Расчётная нагрузка = Σ(мощность × количество × участие в пике) × коэффициент одновременности объекта ' +
				nf(kSim, 2) +
				'.',
			'Полная мощность S = √(P² + Q²); реактивная Q считается по каждому прибору через его cos φ, затем суммируется.',
			three
				? 'Ток трёхфазной системы: I = S·1000 / (√3·U_лин) для сбалансированного эквивалента; дополнительно показан ток каждой фазы по фактическому распределению.'
				: 'Ток однофазной системы: I = S·1000 / U_фаз, где S учитывает cos φ.',
			'Пусковые токи показаны как справочная величина и не входят в расчёт энергии.',
			'Расчёт не является основанием для выбора кабеля, автоматов и защитных устройств — для этого нужны отдельные проверки по нормам.',
		]
		if (rows.some(r => r.waterOn))
			assumptions.splice(
				1,
				0,
				'Для водонагревателей с уточнением по воде энергия считается по объёму бака и нагреву: V·4,186·ΔT/3600 кВт·ч за нагрев, плюс теплопотери бака.',
			)

		return {
			rows: rows,
			byDevice: byDevice,
			byCat: byCat,
			hourly: hourly,
			peakHour: peakHour,
			peakKw: hourly[peakHour] || 0,
			cumulative: cumulative,
			count: rows.length,
			qty: rows.reduce((s, r) => s + r.qty, 0),
			pInst: pInst,
			pAfterSim: pAfterSim,
			pCalc: pCalc,
			qCalc: qCalc,
			sCalc: sCalc,
			cosTotal: cosTotal,
			kSim: kSim,
			current: current,
			start: start,
			energy: { day: eDay, dayAvg: eDayAvg, month: eMonth, year: eYear },
			cost: cost,
			people: people,
			perPerson: eMonth / people,
			accuracy: accuracy,
			estCount: estCount,
			warnings: warnings,
			assumptions: assumptions,
			daysPerMonth: daysPerMonth,
		}
	}

	/* ========================= УТИЛИТЫ ========================= */
	function nf(v, d) {
		return Number(v || 0).toLocaleString('ru-RU', {
			minimumFractionDigits: d || 0,
			maximumFractionDigits: d === undefined ? 0 : d,
		})
	}
	function plural(n, f) {
		const a = Math.abs(n) % 100,
			b = a % 10
		if (a > 10 && a < 20) return f[2]
		if (b > 1 && b < 5) return f[1]
		if (b === 1) return f[0]
		return f[2]
	}

	/* ========================= САМОПРОВЕРКА ЯДРА ========================= */
	function approx(a, b, tol) {
		return Math.abs(a - b) <= (tol == null ? 0.01 : tol)
	}
	function selfTest() {
		const T = []
		const add = (name, got, exp, unit, tol) =>
			T.push({ name: name, got: got, exp: exp, unit: unit || '', ok: approx(got, exp, tol) })

		// 1. Резистивная нагрузка, однофазная
		const d1 = makeDevice('kettle', {
			mode: 'continuous',
			w: 2000,
			hours: 1,
			days: 30,
			qty: 1,
			cos: 1,
			sim: 1,
		})
		add('Чайник как чистая нагрузка 2000 Вт × 1 ч', energyDay(d1), 2, 'кВт·ч')

		// 2. Циклический холодильник
		const d2 = makeDevice('fridge', { w: 150, hours: 24, duty: 0.3 })
		add('Холодильник 150 Вт, 24 ч, доля 30 %', energyDay(d2), 1.08, 'кВт·ч')

		// 3. Короткие включения
		const d3 = makeDevice('kettle', { w: 2200, minutes: 4, cycles: 5 })
		add('Чайник 2200 Вт × 4 мин × 5 раз', energyDay(d3), 0.7333, 'кВт·ч', 0.001)

		// 4. Программа стирки
		const d4 = makeDevice('washer', { kwhCycle: 0.9, cycles: 1 })
		add('Стирка: 0,9 кВт·ч × 1 программа', energyDay(d4), 0.9, 'кВт·ч')

		// 5. Вода в бойлере
		add(
			'Бойлер 100 л, 15→60 °C, 1 нагрев, без потерь',
			waterKwh({ liters: 100, tIn: 15, tOut: 60, times: 1, loss: 0 }),
			5.2325,
			'кВт·ч',
			0.001,
		)

		// 6. Ток однофазный
		const s6 = compute({
			object: 'flat',
			people: 1,
			kSim: 1,
			monthDays: 30,
			net: { phases: 1, uPhase: 230, uLine: 400, startCurrents: false },
			tariff: { currency: '₽', zones: [{ name: 'Единый', rate: 6, share: 100 }] },
			devices: [
				makeDevice('kettle', { mode: 'continuous', w: 2000, hours: 1, cos: 1, sim: 1, qty: 1 }),
			],
		})
		add('I = P/U при cos φ = 1: 2000 Вт / 230 В', s6.current.iEq, 8.6957, 'А', 0.001)

		// 7. Ток трёхфазный
		const s7 = compute({
			object: 'other',
			people: 1,
			kSim: 1,
			monthDays: 30,
			net: { phases: 3, uPhase: 230, uLine: 400, startCurrents: false },
			tariff: { currency: '₽', zones: [{ name: 'Единый', rate: 6, share: 100 }] },
			devices: [
				makeDevice('eboiler', {
					w: 10000,
					cos: 1,
					sim: 1,
					phase: '3',
					mode: 'continuous',
					hours: 1,
				}),
			],
		})
		add('I = S/(√3·U): 10 кВА / (√3·400 В)', s7.current.iEq, 14.4338, 'А', 0.001)

		// 8. Агрегация cos φ
		const s8 = compute({
			object: 'other',
			people: 1,
			kSim: 1,
			monthDays: 30,
			net: { phases: 1, uPhase: 230, uLine: 400, startCurrents: false },
			tariff: { currency: '₽', zones: [{ name: 'Единый', rate: 6, share: 100 }] },
			devices: [
				makeDevice('pump', { w: 3000, cos: 0.8, sim: 1, mode: 'continuous', hours: 1 }),
				makeDevice('heater', { w: 2000, cos: 1, sim: 1, mode: 'continuous', hours: 1 }),
			],
		})
		add('Q = 3·tan(acos 0,8) = 2,25 квар', s8.qCalc, 2.25, 'квар', 0.001)
		add('S = √(5² + 2,25²) = 5,483 кВА', s8.sCalc, 5.483, 'кВА', 0.001)
		add('cos φ общий = P/S = 0,9119', s8.cosTotal, 0.9119, '', 0.001)

		// 9. Тарифные зоны
		const s9 = compute({
			object: 'flat',
			people: 1,
			kSim: 1,
			monthDays: 30,
			net: { phases: 1, uPhase: 230, uLine: 400, startCurrents: false },
			tariff: {
				currency: '₽',
				zones: [
					{ name: 'День', rate: 6, share: 70 },
					{ name: 'Ночь', rate: 2, share: 30 },
				],
			},
			devices: [
				makeDevice('router', {
					w: 1000,
					mode: 'continuous',
					hours: 24,
					days: 30,
					cos: 1,
					sim: 1,
					est: false,
				}),
			],
		})
		add('720 кВт·ч: 70 % × 6 + 30 % × 2 = 3456', s9.cost.month, 3456, '₽', 0.5)
		add('Год = месяц × 12', s9.energy.year, 8640, 'кВт·ч', 0.5)

		// 10. Балансировка фаз
		const s10 = compute({
			object: 'house',
			people: 1,
			kSim: 1,
			monthDays: 30,
			net: { phases: 3, uPhase: 230, uLine: 400, startCurrents: false },
			tariff: { currency: '₽', zones: [{ name: 'Единый', rate: 6, share: 100 }] },
			devices: [1, 2, 3].map(() =>
				makeDevice('heater', {
					w: 1000,
					cos: 1,
					sim: 1,
					phase: 'auto',
					mode: 'continuous',
					hours: 1,
				}),
			),
		})
		add('Три равных прибора → перекос 0 %', s10.current.imbalance, 0, '%', 0.001)

		// 11. Коэффициент одновременности не влияет на энергию
		const base = {
			object: 'flat',
			people: 1,
			monthDays: 30,
			net: { phases: 1, uPhase: 230, uLine: 400, startCurrents: false },
			tariff: { currency: '₽', zones: [{ name: 'Единый', rate: 6, share: 100 }] },
			devices: [makeDevice('fridge', { est: false })],
		}
		const e1 = compute(Object.assign({}, base, { kSim: 1 })).energy.month
		const e2 = compute(Object.assign({}, base, { kSim: 0.5 })).energy.month
		add('k одновременности не меняет энергию', e1 - e2, 0, 'кВт·ч', 0.0001)

		return { tests: T, pass: T.filter(t => t.ok).length, total: T.length, ok: T.every(t => t.ok) }
	}

	return {
		MODES,
		CATS,
		CAT_BY,
		OBJECTS,
		CATALOG,
		CAT_BY_KEY,
		ICONS,
		icon,
		PROFILES,
		makeDevice,
		energyDay,
		waterKwh,
		fullLoadHours,
		compute,
		selfTest,
		nf,
		plural,
		AVG_DAYS,
	}
})()

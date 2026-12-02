/* ==========================================================================
   WORDMASTER · ТЕМА «ДЕНЬ / НОЧЬ»
   Один файл для всех страниц. Выбор хранится в localStorage,
   поэтому тема сохраняется при переходе между страницами.
   Переключатель — любой элемент с классом .js-knife.
   ========================================================================== */
;(function () {
	'use strict'
	if (window.__wmThemeInit) return
	window.__wmThemeInit = true

	var KEY = 'wm-theme'
	var root = document.documentElement

	function current() {
		return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
	}

	function paint() {
		var t = current()
		document.querySelectorAll('.js-knife').forEach(function (k) {
			k.setAttribute('data-pos', t === 'dark' ? 'night' : 'day')
			k.setAttribute('aria-pressed', String(t === 'dark'))
			k.setAttribute('aria-label', t === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему')
		})
	}

	function apply(t, save) {
		root.setAttribute('data-theme', t)
		if (save) {
			try {
				localStorage.setItem(KEY, t)
			} catch (e) {}
		}
		paint()
	}

	function spark(btn) {
		var arc = btn.querySelector('.knife__arc')
		if (!arc) return
		arc.classList.remove('is-fire')
		void arc.getBoundingClientRect() // перезапуск анимации
		arc.classList.add('is-fire')
	}

	function init() {
		document.addEventListener('click', function (e) {
			var k = e.target.closest('.js-knife')
			if (!k) return
			apply(current() === 'dark' ? 'light' : 'dark', true)
			spark(k)
		})
		paint()
	}

	/* если тему переключили в другой вкладке — синхронизируем */
	addEventListener('storage', function (e) {
		if (e.key === KEY && (e.newValue === 'dark' || e.newValue === 'light')) apply(e.newValue, false)
	})

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
	else init()
})()

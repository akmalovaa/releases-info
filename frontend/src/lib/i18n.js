import { countDaysBehind, countVersionsBehind, findOldest } from './products.js'

const TEXTS = {
  en: {
    title: 'Service updates', search: 'Service or host', searchHint: 'Search by service or location',
    clear: 'Clear search', noMatches: 'No matching services', reset: 'Show all services',
    lightTheme: 'Switch to light mode', darkTheme: 'Switch to dark mode',
    filters: { all: 'All', update_now: 'Urgent', can_wait: 'Later', skip: 'Skip', unknown: 'Incomplete', current: 'Up to date' },
    verdicts: { update_now: 'Update now', can_wait: 'Can wait', skip: 'Nothing useful', unknown: 'Check not finished', current: 'Up to date' },
    offline: 'No connection to the service.', offlineData: 'The data below may be out of date.', offlineRetry: 'The page tries again by itself every 15 seconds.',
    brokenFiles: 'Check the following files in services/',
    loading: 'Loading', back: 'Services',
    name: 'Service', behind: 'Behind', status: 'Status', close: 'Close',
    parts: { major: { one: 'major', other: 'major' }, minor: { one: 'minor', other: 'minor' }, patch: { one: 'patch', other: 'patches' } },
    installed: 'Installed', latest: 'Latest', from: 'released', noDate: 'date unknown', noVersion: 'unknown',
    alreadyLatest: 'already the latest',
    installedOn: (count, total) => `on ${count} of ${total}`,
    checked: 'Checked', neverChecked: 'not yet', checkedShort: 'checked', neverCheckedShort: 'not checked yet', stale: 'The check is old, ask your agent to repeat it.',
    security: 'Security', breaking: 'What can break', highlights: 'What is useful', notes: 'Keep in mind', inBranch: 'in branch', sources: 'Sources', releases: 'All releases',
    covers: (from, to) => `Changes from ${from} to ${to}`,
    missing: {
      installed: 'The agent has not found the installed version yet.', latest: 'The agent has not found the latest version yet.',
      review: 'The versions differ, but the agent has not described the changes yet.',
      branch: 'The saved target is outside the pinned branch.',
      ahead: 'An installed version is newer than the target. Check the target or use a separate file for each branch.',
      details: 'Run node frontend/cli check to see what the service file still needs.',
    },
    askAgent: 'Edit the service file or ask your agent to check for updates.',
    emptyTitle: 'Add your first service',
    emptyNote: 'The dashboard reads Markdown files from services/ every 15 seconds.',
    sampleTitle: 'Try a sample review',
    sampleHint: 'Run this in the project folder. Delete services/nginx.md after the preview.',
    agentTitle: 'Check your own services',
    agentHint: 'Open the project in your coding agent and send this request.',
    emptyPhrase: 'Read AGENTS.md and check my services for updates.',
  },
  ru: {
    title: 'Обновления сервисов', search: 'Сервис или хост', searchHint: 'Поиск по сервису или месту установки',
    clear: 'Очистить поиск', noMatches: 'Сервисы не найдены', reset: 'Показать все сервисы',
    lightTheme: 'Включить светлую тему', darkTheme: 'Включить тёмную тему',
    filters: { all: 'Все', update_now: 'Срочно', can_wait: 'Позже', skip: 'Пропустить', unknown: 'Без оценки', current: 'Актуально' },
    verdicts: { update_now: 'Обновить сейчас', can_wait: 'Можно подождать', skip: 'Можно пропустить', unknown: 'Проверка не закончена', current: 'Установлена последняя версия' },
    offline: 'Нет связи с сервисом.', offlineData: 'Данные ниже могли устареть.', offlineRetry: 'Страница сама пробует снова каждые 15 секунд.',
    brokenFiles: 'Проверьте эти файлы в папке services/',
    loading: 'Загрузка', back: 'Сервисы',
    name: 'Сервис', behind: 'Отставание', status: 'Статус', close: 'Закрыть',
    parts: {
      major: { one: 'мажорная', few: 'мажорные', other: 'мажорных' }, minor: { one: 'минорная', few: 'минорные', other: 'минорных' },
      patch: { one: 'патч', few: 'патча', other: 'патчей' },
    },
    installed: 'Установлено', latest: 'Доступно', from: 'вышла', noDate: 'дата неизвестна', noVersion: 'неизвестно',
    alreadyLatest: 'уже последняя',
    installedOn: (count, total) => `на ${count} из ${total}`,
    checked: 'Проверено', neverChecked: 'ещё нет', checkedShort: 'проверено', neverCheckedShort: 'ещё не проверено', stale: 'Проверка старая, попросите агента повторить.',
    security: 'Безопасность', breaking: 'Что может сломаться', highlights: 'Что полезного', notes: 'Важно помнить', inBranch: 'в ветке', sources: 'Источники', releases: 'Все релизы',
    covers: (from, to) => `Изменения с ${from} по ${to}`,
    missing: {
      installed: 'Агент ещё не нашёл установленную версию.', latest: 'Агент ещё не нашёл последнюю версию.',
      review: 'Версии отличаются, но агент ещё не описал изменения.',
      branch: 'Указанная версия для обновления не входит в закреплённую ветку.',
      ahead: 'Одна из установленных версий новее целевой. Проверьте целевую версию или создайте отдельную карточку для каждой ветки.',
      details: 'Команда node frontend/cli check покажет, что осталось исправить в карточке.',
    },
    askAgent: 'Поправьте карточку или попросите агента проверить обновления.',
    emptyTitle: 'Добавьте первый сервис',
    emptyNote: 'Страница читает Markdown-файлы из папки services/ каждые 15 секунд.',
    sampleTitle: 'Посмотреть пример карточки',
    sampleHint: 'Выполните команду в папке проекта. После просмотра удалите services/nginx.md.',
    agentTitle: 'Проверить свои сервисы',
    agentHint: 'Откройте проект в AI-агенте и отправьте ему запрос.',
    emptyPhrase: 'Прочитай AGENTS.md и проверь обновления моих сервисов.',
  },
}
/** The interface follows the browser language. */
const LANGUAGE = navigator.language.startsWith('ru') ? 'ru' : 'en'
document.documentElement.lang = LANGUAGE

export const t = TEXTS[LANGUAGE]

/** Release dates have no time, so they must not move with the time zone. The year is shown only when it is not the current one. */
export function formatDate(value, month = 'short') {
  const date = new Date(value)
  const year = date.getUTCFullYear() === new Date().getFullYear() ? undefined : 'numeric'
  const text = new Intl.DateTimeFormat(LANGUAGE, { day: 'numeric', month, year, timeZone: 'UTC' }).format(date)
  return text.replace(/\sг\.$/, '')
}

/** '6 minor' from { part: 'minor', count: 6 }. */
function formatVersionsBehind({ part, count }) {
  const forms = t.parts[part]
  return `${count} ${forms[new Intl.PluralRules(LANGUAGE).select(count)] ?? forms.other}`
}

const DAYS_IN_MONTH = 30.44

/** Days up to a month, then months, and years from two years on. */
function formatDays(days) {
  const months = Math.round(days / DAYS_IN_MONTH)
  const [value, unit] = days < 31 ? [days, 'day'] : months < 24 ? [months, 'month'] : [Math.floor(months / 12), 'year']
  return new Intl.NumberFormat(LANGUAGE, { style: 'unit', unit, unitDisplay: 'long' }).format(value)
}

/** In mixed installations both views compare the oldest version still behind. */
export function formatLag(product) {
  const oldest = product.latest && findOldest(product)
  if (!oldest) return []
  const versions = countVersionsBehind(oldest.version, product.latest.version)
  const days = countDaysBehind(oldest.released_at, product.latest.released_at)
  return [versions && formatVersionsBehind(versions), days !== null && formatDays(days)].filter(Boolean)
}

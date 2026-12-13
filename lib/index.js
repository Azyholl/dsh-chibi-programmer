/**
 * dsh-chibi-programmer — host half
 * Регистрирует клиентский UI-плагин и настройки.
 */

export const name = 'dsh-chibi-programmer'

export const inject = []

export function apply(ctx) {
  // Host-side: минимальная логика.
  // Основная работа — в client-бандле (браузер).
  ctx.logger?.info?.('[chibi-programmer] host plugin loaded')

  // Можно слушать события сессий на хосте, если нужно
  // (в текущей версии статус берётся из client runtime).
  try {
    ctx.on?.('ready', () => {
      ctx.logger?.info?.('[chibi-programmer] ready')
    })
  } catch (_) {}
}

export default { name, inject, apply }
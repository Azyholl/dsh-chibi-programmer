# dsh-chibi-programmer

**Анимированный chibi-программист** — плавающий маскот для **DeepSeek Harness (DHS / DSH)**.

Маленький программист с ноутбуком и бейджем **DHS**. Реагирует на генерацию, показывает статус, даёт быстрый ввод чата по наведению, уведомляет о конце ответа и умеет простую озвучку.

![preview](assets/preview.svg)

## Возможности

| Фича | Описание |
|------|----------|
| **Chibi + анимации** | SVG-персонаж: idle (моргает), think, code, stream, done, error. Лёгкий «дыхание» и тряска при ошибке. |
| **Статус генерации** | Автоматически определяет thinking / tools / streaming / done по DOM DSH и меняет лицо + пузырь. |
| **Hover → быстрый чат** | Наведи курсор — появляется поле ввода. «В текущий» или «Новый» чат. Enter / Ctrl+Enter. |
| **Уведомление о конце** | Toast + короткий звук + озвучка «Ответ готов». |
| **Озвучка** | Web Speech API (ru-RU). Включается/выключается кнопкой 🔊. |
| **Drag & drop** | Перетаскивай куда угодно. Позиция сохраняется. |
| **Сворачивание** | Двойной клик или кнопка «–». |
| **Скрытие** | Кнопка × (можно вернуть через localStorage). |

## Установка

Требуется рабочий `dsh --profile web` (или desktop web-профиль).

```bash
# из локальной папки
dsh plugin --profile web add /абсолютный/путь/к/dsh-chibi-programmer

# или если опубликуешь в npm / github:
# dsh plugin --profile web add dsh-chibi-programmer
# dsh plugin --profile web add github:твой-логин/dsh-chibi-programmer
```

После установки **перезапусти** профиль:

```bash
dsh --profile web
```

Маскот появится в правом нижнем углу.

## Настройки (localStorage)

Ключ: `dsh-chibi-programmer:v1`

```json
{
  "visible": true,
  "x": null,
  "y": null,
  "collapsed": false,
  "voice": true,
  "notify": true,
  "idleChatty": true,
  "size": 120
}
```

- `visible: false` — полностью скрыть  
- `voice` — озвучка  
- `notify` — toast + звук при завершении  
- `idleChatty` — редкие фразы в idle  

Вернуть скрытого маскота:

```js
const c = JSON.parse(localStorage.getItem('dsh-chibi-programmer:v1') || '{}')
c.visible = true
localStorage.setItem('dsh-chibi-programmer:v1', JSON.stringify(c))
location.reload()
```

## Как это работает

- **Host** (`lib/index.js`) — минимальная регистрация плагина.
- **Client** (`lib/client.js`) — чистый браузерный бандл: создаёт DOM-виджет, следит за мутациями DOM (индикаторы генерации DSH), инжектит текст в textarea чата.
- Не требует React-слотов (работает даже если UI-слоты изменились).
- Полностью offline после загрузки.

## Ограничения

- Определение статуса генерации — эвристика по DOM. Если DSH сильно поменяет разметку, статусы могут работать менее точно (но hover-чат и анимации останутся).
- Озвучка зависит от системных голосов браузера (`speechSynthesis`).
- Быстрый ввод ищет textarea / contenteditable основного чата. В редких случаях может предложить скопировать текст в буфер.

## Разработка

Плагин уже prebuilt (`lib/`). Для правок редактируй `lib/client.js` и перезагружай страницу DSH (или перезапускай `dsh web`).

## License

MIT

---

Сделано для DHS / DeepSeek Harness. Chibi-программист всегда на связи.
# Домашнє завдання. TypeScript, частина 3 — асинхронність

Каталог розділів GreenCity уже написаний. Треба полагодити три загублені `await`, реалізувати клас, який завантажує розділи, і за бажанням — обмеження часу очікування.

Усе працює в Node.js: `async`/`await`, `try/catch`, `Promise.all`, `Promise.allSettled`, `Promise.race`.

Потрібні Node.js 22 і залежності з `package.json` (TypeScript 7).

```bash
npm install
npm run bugs
npm run typecheck
npm test
npm run typecheck:optional
npm run test:optional
```

Порожній шаблон не проходить тести. Три пропущені `await` у `src/bugs.ts` компілятор не позначає: `npm run typecheck` для них мовчить, помилку видно в `npm test`. У тілах методів `SectionFeed` і опційних функцій стоїть `throw new Error('Not implemented')`.

На GitHub Actions дві окремі перевірки. **Обов'язкове завдання** дивиться `src/bugs.ts` і `src/feed.ts`. **Опційне завдання** дивиться `src/wait.ts`. Опційне можна не здавати.

Не змінюйте `src/catalog.ts` і файли в `tests/`. Імена типів, функцій, класу і методів не змінюйте: тести імпортують саме їх. Не вимикайте помилку компілятора через `any`, `as` або `!`.

Поля класу оголошуйте в тілі класу і присвоюйте в конструкторі. Запис `constructor(private readonly delayMs: number)` тут не підходить: його забороняє `erasableSyntaxOnly` у `tsconfig.json`.

## Каталог

`src/catalog.ts` дає клас `SectionCatalog` і готовий об'єкт `sectionCatalog`.

| Ключ | Назва | Що робить `load` |
| --- | --- | --- |
| `'news'` | `Eco news` | виконується назвою |
| `'events'` | `Events` | виконується назвою |
| `'places'` | `Places` | виконується назвою |
| `'about'` | `About us` | виконується назвою |
| `'profile'` | `Profile` | відхиляється з `Error` і повідомленням `Login required: profile` |

`sectionCatalog.load(key, ms)` повертає `Promise<string>` і чекає `ms` мілісекунд. `sectionCatalog.get(key)` повертає дані розділу одразу.

## 1. Загублений await

Файл `src/bugs.ts`. У ньому три пропущені `await`. Виправте файл так, щоб функції нижче працювали. Сигнатури залиште як є.

`npm run bugs` друкує, що виходить зараз. Після виправлення той самий запуск має показати:

```text
news: Eco news
profile: unavailable
lines now: [ 'news: Eco news', 'events: Events' ]
count: 2
lines later: [ 'news: Eco news', 'events: Events' ]
```

`labelOf(key)` повертає назву розділу. Якщо завантаження відхилилося, функція повертає `'unavailable'` і сама не відхиляється. `'profile'` дає `'unavailable'`, `'news'` дає `'Eco news'`.

`reportLines(keys)` повертає рядки звіту в порядку ключів. Порожній список дає `[]`.

```text
['events', 'news']
→ ['events: Events', 'news: Eco news']

['news', 'profile']
→ ['news: Eco news', 'profile: unavailable']
```

Поки `labelOf` не чекає на завантаження, тест звіту для `profile` може додатково написати `Login required: profile`. Це відхилення, яке має перехопити `catch`.

`lineCount(keys)` повертає кількість рядків цього звіту. `['news', 'events']` дає `2`, порожній список дає `0`. Функція має дочекатися звіту: число `0` замість `2` означає, що підрахунок відбувся раніше за завантаження.

`forEach` для цих кроків не підходить. Підійде `for...of` або `Promise.all`: порядок рядків має збігатися з порядком ключів.

## 2. Стрічка розділів

Файл `src/feed.ts`. Експортуйте інтерфейс `FeedCard`, тип `SectionLoader` і клас `SectionFeed`.

```ts
interface FeedCard {
  key: SectionKey;
  title: string;
}

type SectionLoader = (key: SectionKey, ms: number) => Promise<string>;
```

Конструктор: `new SectionFeed(delayMs, load)`. `load` — функція ззовні, саме її методи мають викликати. Другим аргументом передавайте `delayMs`, який зберігає об'єкт.

```ts
const feed = new SectionFeed(100, (key, ms) => sectionCatalog.load(key, ms));
```

Два об'єкти `SectionFeed` не ділять між собою ні час очікування, ні функцію завантаження.

`loadOneByOne(keys)` завантажує розділи по черзі. Наступний виклик `load` починається лише після того, як попередній `Promise` завершився. Результат — масив `FeedCard` у порядку ключів. Однаковий ключ двічі дає дві картки. Порожній список дає `[]` і не викликає `load`. Якщо якийсь `Promise` відхилився, метод відхиляється з тією самою помилкою і не починає наступні ключі.

`loadTogether(keys)` запускає завантаження всіх ключів одразу і чекає на них через `Promise.all`. Порядок карток — порядок ключів, навіть якщо пізніший ключ завершився раніше. Порожній список дає `[]`. Якщо якийсь `Promise` відхилився, метод відхиляється з тією самою помилкою (`Login required: profile` для `'profile'`).

`loadReport(keys)` теж запускає всі завантаження одразу, але не відхиляється через окремий розділ. Успішний розділ дає свою назву. Відхилений дає `title: 'unavailable'`. Порядок карток — порядок ключів.

```ts
await feed.loadReport(['news', 'profile', 'events']);
// [
//   { key: 'news', title: 'Eco news' },
//   { key: 'profile', title: 'unavailable' },
//   { key: 'events', title: 'Events' },
// ]
```

## 3. Опційно: час очікування

Файл `src/wait.ts`.

`withTimeout(operation, timeoutMs)` чекає або на вже створений `Promise`, або на таймер — що завершиться першим. Функція узагальнена: тип значення той самий, що в `operation`.

- Операція встигла — повертається її значення. Уже виконаний `Promise.resolve('Eco news')` виграє навіть у таймера на `0` мс.
- Операція відхилилася раніше за таймер — назовні йде та сама помилка. Для `Login required: profile` повідомлення лишається `Login required: profile`.
- Час вийшов — `Promise` відхиляється з `Error` і повідомленням `Timed out after 30 ms`, де `30` це переданий `timeoutMs`.
- `Promise.race` не скасовує той `Promise`, що програв. Якщо операція вже завершилася, таймер не повинен пізніше зробити `reject`: таке відхилення ніхто не обробить.

`waitFor(check, timeoutMs, intervalMs)` викликає `check`, доки та не поверне `true`. `check` має тип `() => Promise<boolean>`, тож її результат треба дочекатися.

- Перший виклик відбувається одразу. Пауза `intervalMs` стоїть між спробами, а не перед першою.
- Якщо `check` одразу повернула `true`, інших викликів немає.
- Якщо час вийшов, функція відхиляється з `Error` і повідомленням `Condition not met within 40 ms`, де `40` це переданий `timeoutMs`.
- Для `timeoutMs === 0` і перевірки, що повернула `false`, відхилення відбувається після цього першого виклику, без паузи на `intervalMs`.

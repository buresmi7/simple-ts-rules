# Simple Rules for TypeScript

[Český průvodce a interaktivní validátor](https://buresmi7.github.io/simple-ts-rules/) · [Ukázková aplikace](./examples/app) · [Pravidla pro ESLint](./eslint.config.example.mjs)

Simple Rules for TypeScript pomáhá postupně upravovat běžné aplikace v TypeScriptu. U každého nálezu ukazuje pravidlo, místo ve zdrojovém kódu a možné řešení. Funguje nad `.ts` a `.tsx`, bez změny syntaxe projektu. Web i CLI používají stejných devět pravidel. Web zpracovává kód lokálně v prohlížeči.

## První minuta

Stačí Node.js 22.18+ nebo 24. Po stažení projektu můžeš rovnou spustit samostatný soubor v adresáři `standalone`. Kontrola nepřepisuje a nespouští zdrojové soubory aplikace.

```sh
node standalone/simple-ts-rules.mjs report examples/legacy
node standalone/simple-ts-rules.mjs check --level 3 examples/app/domain
node standalone/simple-ts-rules.mjs explain RT103
```

Pro vlastní aplikaci zkopíruj `standalone/simple-ts-rules.mjs` do `tools` a z kořene projektu spusť `node tools/simple-ts-rules.mjs report src`. Soubory s příponou `.d.ts` a `.generated.ts`, symbolické odkazy a složky `node_modules`, `dist`, `build`, `coverage`, `.git`, `.next` a `.turbo` se při průchodu přeskočí. Výběr se řídí zadanými cestami, nečte tsconfig ani gitignore. Prázdný výběr skončí chybou.

## BASIC · Pět otázek pro každé code review

Při kontrole změn od člověka i od AI si projdi těchto pět otázek. Validátor upozorní na konkrétní zápisy v kódu. Znalost domény a testy potřebuješ i při plném skóre.

| Oblast | Co při review ověřit |
| --- | --- |
| [**B**ranching](https://buresmi7.github.io/simple-ts-rules/#vetveni) · Větvení | Je zřejmé, která podmínka má přednost, když platí dvě najednou? |
| [**A**sync](https://buresmi7.github.io/simple-ts-rules/#soubeh) · Souběh | Jsou souběžná volání nezávislá a je jasné, co se stane při selhání jednoho z nich? |
| [**S**ecrets](https://buresmi7.github.io/simple-ts-rules/#logovani) · Citlivá data | Zůstanou citlivé údaje skryté i v chybových hláškách, logu a telemetrii? |
| [**I**nputs](https://buresmi7.github.io/simple-ts-rules/#vstupy) · Vstupy | Ověřuje aplikace neznámá data před prvním použitím? |
| [**C**ontracts](https://buresmi7.github.io/simple-ts-rules/#vysledky) · Návratové hodnoty | Pozná volající z typu výsledku všechny očekávané chyby a ošetří je? |

Pětice vychází z názvu jazyka BASIC. V roce 1975 vytvořili Bill Gates a Paul Allen [interpret BASICu pro Altair 8800](https://opensource.microsoft.com/blog/2025/09/03/microsoft-open-source-historic-6502-basic/). Tady mají písmena vlastní význam pro kontrolu TypeScriptu.

## Jak začít s přepisem

1. **Vyber jeden případ použití.** Zaznamenej běžný výsledek, chybějící data a selhání služby. Před změnou si připrav testy. Jako první ukázka poslouží [původní funkce](./examples/legacy/find.ts).
2. **Ověř vstup na hranici aplikace.** [Adaptér](./examples/app/adapters/load-account.ts) přijímá `unknown`, kontroluje data přes Zod a rozlišuje chybu služby od neplatného vstupu. Schéma používá [maskovaný obal](./examples/app/secured.ts). Původní vstup je stále citlivý.
3. **Zmenši rozsah dat v doméně.** [Upravená funkce](./examples/app/domain/find-account.ts) potřebuje jen ID a používá `Result`. [Volající](./examples/app/use-case.ts) ošetřuje chybovou větev. Při změně smlouvy aktualizuj všechna volání.
4. **Zkontroluj chování.** Ověř návratové hodnoty i počet volání do okolních služeb. U citlivých výstupů zkontroluj logy, telemetrii a chybové zprávy.
5. **Zapni kontrolu pro konkrétní složku.** Pro UI a adaptéry začni úrovní 1 nebo 2. Přísnější pravidla pro doménu zaváděj tam, kde dávají smysl.

## Jak číst hodnocení

Každá úroveň zahrnuje všechny nižší. Dosažená úroveň je nejvyšší souvislá řada splněných úrovní před výjimkami. Nález na úrovni 1 znamená výsledek 0/3. Výsledek 3/3 vypovídá o devíti pravidlech a sám nezaručuje správnost programu.

| Úroveň | Pravidla | Doporučený rozsah |
| --- | --- | --- |
| 1 · Typy ([Starter Rules](https://buresmi7.github.io/simple-ts-rules/#starter)) | RT103 výslovné `any`, RT104 postfixové `!`, RT109 potlačení kontrol pomocí `@ts-ignore` nebo `@ts-nocheck` | Kód aplikace |
| 2 · Čitelnost | RT106 typové tvrzení kromě `as const`, RT107 třetí vnořený `if`, RT108 vnořený ternární výraz | Běžné TS a TSX, výchozí cíl |
| 3 · Doména | RT101 `throw`, RT102 `try`, RT105 přímé volání přes `console` | Doménové funkce |

`report` zobrazí počty za všechny úrovně. `check` určí, zda projekt splnil zvolený cíl. Například projekt s výjimkou v síťovém adaptéru může splnit úroveň 2. Pro strojové zpracování přidej před cestu `--json`. Souhrn `score` a `perFile` vždy popisují všechny úrovně. Pole `issues` při kontrole obsahuje jen nálezy do cílové úrovně mimo baseline.

## Starter Rules v existující aplikaci

Začni se třemi pravidly pro typy a jednou složkou. Příkaz funguje z kořene projektu se zkopírovaným validátorem.

```sh
node tools/simple-ts-rules.mjs check --level 1 src
```

Uprav nejdřív jednu funkci a ověř její chování testy. Nové chyby můžeš blokovat hned a starší postupně odstranit pomocí baseline.

## Zavedení do CI

Při prvním nasazení zkontroluj stávající dluh a volitelně ulož výjimky.

```sh
node tools/simple-ts-rules.mjs baseline simple-ts-rules-baseline.json --level 2 src
```

Soubor ulož do Gitu. Při každém pull requestu spusť například následující příkazy vedle testů a `tsc --noEmit`.

```sh
node tools/simple-ts-rules.mjs check --baseline simple-ts-rules-baseline.json --level 2 src
node tools/simple-ts-rules.mjs check --level 3 src/domain
```

Kód 0 znamená úspěch příkazu. Kód 1 vrací `check` při nálezech nad rámec výjimek. Kód 2 znamená chybu volání, čtení nebo syntaxe. `report` je informativní, nálezy samy o sobě tento příkaz nezastaví.

Baseline uchovává počty a kontrolní součty podle cesty, okolní deklarace, pravidla a syntaxe nálezu. Posun řádků nevadí. Identické nálezy ve stejném rozsahu mohou být zaměnitelné. Zachovej pracovní adresář a rozsah cest. Výjimky pravidelně odstraňuj. Automatická obnova při každém běhu by zakryla nové nálezy. CLI odmítne přepsat existující soubor.

## Typová kontrola a omezení

Samostatné CLI a web čtou syntaktický strom přes `@babel/parser`. Nedohledávají skutečné typy napříč moduly, citlivé datové toky ani výjimky uvnitř knihoven. RT105 může zachytit lokální objekt nazvaný `console` a přehlédnout přejmenovaný logger. Nepovažuj výsledek za bezpečnostní audit.

[Volitelný plugin ESLint](./eslint.mjs) používá služby TypeScriptu pro `simple-ts-rules/require-result` (RT301) a `simple-ts-rules/no-discarded-result` (RT302). První pravidlo kontroluje přímo exportované funkce a přímo exportované proměnné s funkcí. Druhé míří na samostatná volání, i s `void` nebo `await`. Neověřuje následné použití výsledku uloženého do proměnné. Typová pravidla se do hodnocení CLI nepočítají. Při lokální instalaci `npm install -D ./tools/simple-ts-rules` přidej [příklad konfigurace](./eslint.config.example.mjs) do již existující konfigurace projektu s TypeScriptem, ESLintem a typescript-eslint.

## Vývoj a GitHub Pages

```sh
npm ci
npm run build
npm run check
```

`npm run build` používá esbuild 0.28.2, který si při prvním spuštění může vyžádat přes npm. Aktualizuje distribuovaný příkaz i `docs/check.js`. Kontroluj je společně se zdrojovým kódem. Pro web je připravený statický adresář `docs` s `.nojekyll`. Na GitHub Pages zvol větev `master` a složku `/docs`. Stránku lze otevřít také přímo z `docs/index.html`.

Samostatný integrační test ESLintu používá skutečný TypeScript. Následující příkazy spouštěj ve vývojové kopii projektu.

```sh
npm install --no-save --package-lock=false eslint@9 typescript@5.9 typescript-eslint@8
npm run test:eslint
```

## Podklady

- [PHPStan a úrovně pravidel](https://phpstan.org/user-guide/rule-levels) a [baseline](https://phpstan.org/user-guide/baseline)
- [typescript-eslint a typová pravidla](https://typescript-eslint.io/developers/custom-rules/)
- [Zod a bezpečné parsování](https://zod.dev/basics)
- [Babel parser](https://babeljs.io/docs/babel-parser) a [licence přibaleného parseru](./standalone/Babel-LICENSE.txt)

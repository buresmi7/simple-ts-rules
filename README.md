# Simple Rules for TypeScript

[Best practices](https://buresmi7.github.io/simple-ts-rules/) · [Validátor](https://buresmi7.github.io/simple-ts-rules/validator.html) · [Ukázkový projekt](./examples/directory) · [ESLint](./eslint.config.example.mjs)

## Best practices

Jak zobrazit profil uživatele ve správné firmě? [Ukázková aplikace](./examples/directory) používá lokální náhrady databáze a SDK. Z kořene repozitáře s Node.js 22.18+ spusť `npm ci`, pak `node examples/directory/demo.ts`.

**Na hranicích vyžaduj Zod. Zaměnitelné doménové hodnoty musí mít vlastní brand.** Dvě obyčejná `string` ID lze při volání prohodit. Typy odvozené z [těchto schémat](./examples/directory/schemas/core/ids.ts) už TypeScript rozliší.

```ts
import { z } from "zod"

const IdFormat = z.string().length(40)
const UserId = IdFormat.brand<"UserId">()
const CorporateId = IdFormat.brand<"CorporateId">()
type UserId = z.output<typeof UserId>
type CorporateId = z.output<typeof CorporateId>
```

Po převodu do JSONu se značka ztratí. Obě ID mají stejný formát. Ověř proto i přístup volajícího k firmě a příslušnost uživatele k ní.

| Vrstva | Co sem patří |
| --- | --- |
| [api](./examples/directory/api) | Ověř parametry a převezmi identitu z ověřené relace. Teprve tady převeď chybu na HTTP status a veřejné tělo. |
| [application](./examples/directory/application) | Definuj rozhraní závislostí. Ověř přístup k firmě před čtením z databáze. |
| [domain](./examples/directory/domain) | Pojmenuj ověřené hodnoty, pravidla a očekávané chyby bez závislosti na HTTP nebo SDK. |
| [repository](./examples/directory/repository) | Načti data podle obou ID. Odliš chybějící záznam, vadná data a výpadek. |
| [external-api-connectors](./examples/directory/external-api-connectors) | Zavolej externí API přes klienta SDK a přelož cizí odpověď do vlastního typu. |
| [bootstrap](./examples/directory/bootstrap) | Při startu propoj klienty, adaptéry a aplikaci. |

V [schemas](./examples/directory/schemas) ulož základní typy do `core/`, veřejné kontrakty do `input/` a `output/`, formát úložiště do `database/` a odpovědi služeb do `external/<služba>/`. Zpracuj výsledek parsování. Původní vstup má typ `unknown`.

Jednotkové testy umísti vedle schématu nebo funkce, integrační vedle adaptéru a akceptační do `tests/<aplikace>-acceptance/`. [Typový test](./examples/directory/schemas/input/Lookup.spec.unit.ts) hlídá záměnu ID. [Lokální scénáře](./test/directory.test.mjs) ověřují HTTP odpovědi i vynechání čtení při zamítnutí přístupu.

### BASIC · Tahák pro code review

| Oblast | Co při review ověřit |
| --- | --- |
| [**B**ranching](https://buresmi7.github.io/simple-ts-rules/#pristup) · Větvení | Je zřejmé, která podmínka má přednost, když platí dvě najednou? |
| [**A**sync](https://buresmi7.github.io/simple-ts-rules/#soubeh) · Souběh | Jsou souběžná volání nezávislá a je jasné, co se stane při selhání jednoho z nich? |
| [**S**ecrets](https://buresmi7.github.io/simple-ts-rules/#logovani) · Citlivá data | Zůstanou citlivé údaje skryté i v chybových hláškách, logu a telemetrii? |
| [**I**nputs](https://buresmi7.github.io/simple-ts-rules/#schema) · Vstupy | Ověřuje aplikace neznámá data před prvním použitím? |
| [**C**ontracts](https://buresmi7.github.io/simple-ts-rules/#vysledky) · Návratové hodnoty | Pozná volající z typu výsledku všechny očekávané chyby a ošetří je? |

## Validátor

V [průvodci](https://buresmi7.github.io/simple-ts-rules/validator.html#pruvodce) najdeš pro každé pravidlo z levelů dvojici **Špatně** → **Lépe**. Vlastní kód zkontroluješ lokálně přes CLI.

### Tři levely TypeScriptu

Každá úroveň zahrnuje všechny nižší. Dosažená úroveň je nejvyšší souvislá řada splněných úrovní před výjimkami. Nález na úrovni 1 znamená výsledek 0/3. Výsledek 3/3 vypovídá o devíti pravidlech a sám nezaručuje správnost programu.

| Level | Pravidla | Doporučený rozsah |
| --- | --- | --- |
| [1 · Typy](https://buresmi7.github.io/simple-ts-rules/validator.html#typy) | RT103 výslovné `any`, RT104 postfixové `!`, RT109 potlačení kontrol pomocí `@ts-ignore` nebo `@ts-nocheck` | Kód aplikace |
| [2 · Čitelnost](https://buresmi7.github.io/simple-ts-rules/validator.html#citelnost) | RT106 typové tvrzení kromě `as const`, RT107 třetí vnořený `if`, RT108 vnořený ternární výraz | Běžné TS a TSX, výchozí cíl |
| [3 · Doména](https://buresmi7.github.io/simple-ts-rules/validator.html#domena) | RT101 `throw`, RT102 `try`, RT105 přímé volání přes `console` | Doménové funkce |

### CLI v první minutě

Pro tři syntaktické levely stačí Node.js 22.18+ nebo 24. Po stažení projektu můžeš rovnou spustit samostatný soubor v adresáři `standalone`. Kontrola nepřepisuje a nespouští zdrojové soubory aplikace.

```sh
node standalone/simple-ts-rules.mjs report examples/legacy
node standalone/simple-ts-rules.mjs check --level 3 examples/app/domain
node standalone/simple-ts-rules.mjs explain RT103
```

Pro vlastní aplikaci zkopíruj `standalone/simple-ts-rules.mjs` do `tools` a z kořene projektu spusť `node tools/simple-ts-rules.mjs report src`. Soubory s příponou `.d.ts` a `.generated.ts`, symbolické odkazy a složky `node_modules`, `dist`, `build`, `coverage`, `.git`, `.next` a `.turbo` se při průchodu přeskočí. Bez `--project` se výběr řídí zadanými cestami. CLI v tomto režimu nečte tsconfig ani gitignore. Prázdný výběr skončí chybou.

### Projektová kontrola

Pro kontrolu závislostí a typů použij v důvěryhodném projektu `--project tsconfig.json`. Příkaz načte TypeScript z instalace u CLI. Ověřená kombinace je TypeScript 5.9 a Zod 4. Po `npm ci` si ji můžeš vyzkoušet v tomto repozitáři.

```sh
node cli.mjs report --project examples/directory/tsconfig.json
node cli.mjs check --project examples/directory/tsconfig.json
node cli.mjs check --level 3 --project examples/directory/tsconfig.json examples/directory/domain
```

[Ukázky Špatně → Lépe](https://buresmi7.github.io/simple-ts-rules/validator.html#projekt) pokrývají všech sedm projektových kontrol. S `--project` se přidají k libovolnému levelu. Každý nový nález blokuje `check`. Skóre 0–3 se dál počítá z devíti syntaktických pravidel.

| Kód | Co kontrola hlásí |
| --- | --- |
| RT201 | Chyby TypeScriptu ve vybraných zdrojích, včetně prohozených značek a neúplného `satisfies Record`. Pro detail spusť také `tsc --noEmit -p tsconfig.json`. |
| RT202 | Zaměnitelné řetězce a čísla u ID v doméně, aplikaci a schématech. Sleduje deklarace a pole výstupu Zod 4 pojmenovaná `id`, `ID`, s příponou `Id`, `_id` nebo např. `userID`, případně podle `idFields`. |
| RT203 | Zakázané přímé importy mezi vrstvami včetně aliasů, vybrané klienty mimo adaptéry, přímé volání globálního `fetch` a neověřitelné dynamické importy v kontrolovaných vrstvách. |
| RT204 | Některé formy HTTP odpovědí mimo API, například `statusCode`, `new Response`, `res.status()` a import `http-errors`. |
| RT205 | Chybějící přímé parsování Zodem nebo další použití původního vstupu v API, repozitářích a konektorech. Sleduje jednoduché parametry a proměnné typu `unknown`, `any` nebo se jmény `raw`, `body`, `payload`. Kontroluje i přímé čtení `body`, `params` a `query` na `req` nebo `request`. |
| RT301 | Přímo exportovaná doménová funkce bez obou větví `Result` nebo `Promise<Result>`. |
| RT302 | Samostatné volání zahazující `Result`, včetně `void` a `await`, v libovolné vrstvě. |

Výchozí názvy složek odpovídají ukázce. Doména může importovat schémata. Aplikace může navíc importovat doménu. API a oba adaptéry mohou importovat i aplikační rozhraní. Mezi sebou se propojí až přes `bootstrap`. Každá vrstva smí importovat vlastní soubory. Zkontroluj počty souborů podle vrstev ve výpisu. V `other` a `bootstrap` se uplatní jen pravidla nezávislá na vrstvě.

Ve starším projektu přidej do kořene použitého `tsconfig.json` vedle `compilerOptions` volitelný klíč `simpleTsRules`. Cesty piš s lomítky relativně k tomuto souboru. Nejdelší vlastní cesta má přednost před výchozími názvy. Možné klíče pro `layers` jsou `api`, `domain`, `application`, `schemas`, `repository`, `connectors` a `bootstrap`.

```json
{
  "simpleTsRules": {
    "layers": {
      "domain": "src/model",
      "application": "src/service",
      "connectors": "src/clients"
    },
    "idFields": ["currency"],
    "sdkModules": ["@vendor/directory"]
  }
}
```

Bez cest se kontrolují zdrojové soubory TS a TSX vybrané konfigurací. Při zúžení výběru musí všechny zadané zdroje patřit do konfigurace. Importy mimo výběr může TypeScript načíst pro určení typů. Pro každý dílčí projekt použij jeho vlastní konfiguraci.

Ve vlastní aplikaci nainstaluj TypeScript vedle zkopírovaného CLI. Přidej Zod mezi běhové závislosti. Při postupném přechodu použij stejnou konfiguraci pro baseline i CI.

```sh
npm install -D typescript@5.9
npm install zod@4
node tools/simple-ts-rules.mjs baseline debt.json --project tsconfig.json
node tools/simple-ts-rules.mjs check --project tsconfig.json --baseline debt.json
```

### Jak začít s přepisem

1. **Vyber jeden případ použití.** Zaznamenej běžný výsledek, chybějící data a selhání služby. Před změnou si připrav testy. Jako první ukázka poslouží [původní funkce](./examples/legacy/find.ts).
2. **Ověř vstup na hranici aplikace.** [Adaptér](./examples/app/adapters/load-account.ts) přijímá `unknown`, kontroluje data přes Zod a rozlišuje chybu služby od neplatného vstupu. Schéma používá [maskovaný obal](./examples/app/secured.ts). Původní vstup je stále citlivý.
3. **Zmenši rozsah dat v doméně.** [Upravená funkce](./examples/app/domain/find-account.ts) potřebuje jen ID a používá `Result`. [Volající](./examples/app/use-case.ts) ošetřuje chybovou větev. Při změně smlouvy aktualizuj všechna volání.
4. **Zkontroluj chování.** Ověř návratové hodnoty i počet volání do okolních služeb. U citlivých výstupů zkontroluj logy, telemetrii a chybové zprávy.
5. **Zapni kontrolu pro konkrétní složku.** Pro UI a adaptéry začni úrovní 1 nebo 2. Přísnější pravidla pro doménu zaváděj tam, kde dávají smysl.

### Hodnocení v CLI

`report` zobrazí počty za všechny úrovně. `check` určí, zda projekt splnil zvolený cíl. Například projekt s výjimkou v síťovém adaptéru může splnit úroveň 2. Pro strojové zpracování přidej před cestu `--json`. Souhrn `score` a `perFile` vždy popisují všechny úrovně. Při použití `--project` najdeš počty projektových nálezů a souborů podle vrstev v `project`. Pole `issues` při kontrole obsahuje nálezy do cílové úrovně a případné projektové nálezy po odečtení výjimek.

### Level 1 v existující aplikaci

Začni se třemi pravidly pro typy a jednou složkou. Příkaz funguje z kořene projektu se zkopírovaným validátorem.

```sh
node tools/simple-ts-rules.mjs check --level 1 src
```

Uprav nejdřív jednu funkci a ověř její chování testy. Nové chyby můžeš blokovat hned a starší postupně odstranit pomocí baseline.

### Zavedení do CI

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

### Typová kontrola a omezení

Bez volby `--project` používá CLI pouze syntaktický strom z `@babel/parser`. Projektový režim přidává typy a známé tvary kódu. Neověří původ každého ID, úplnost validace, všechny nepřímé závislosti ani správnost oprávnění. RT205 rozpoznává přímá volání `parse`, `safeParse` a jejich asynchronních variant ze Zodu v `node_modules`. Vlastní obal může ohlásit jako neověřený. Skryté datové toky může přehlédnout. Stavové kódy a případné úniky dat ověř testy a při review. RT105 může zachytit lokální objekt nazvaný `console` a přehlédnout přejmenovaný logger. Nepovažuj výsledek za bezpečnostní audit.

[Volitelný plugin ESLint](./eslint.mjs) používá služby TypeScriptu pro `simple-ts-rules/require-result` (RT301) a `simple-ts-rules/no-discarded-result` (RT302). První pravidlo kontroluje přímo exportované funkce a přímo exportované proměnné s funkcí. Druhé míří na samostatná volání, i s `void` nebo `await`. Neověřuje následné použití výsledku uloženého do proměnné. Obě pravidla sdílejí kontrolu tvaru výsledku s projektovým režimem CLI. Při lokální instalaci `npm install -D ./tools/simple-ts-rules` přidej [příklad konfigurace](./eslint.config.example.mjs) do již existující konfigurace projektu s TypeScriptem, ESLintem a typescript-eslint.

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

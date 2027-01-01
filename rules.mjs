// Shared by the documentation, the browser validator and the CLI.
export const rules = {
  RT001:['Parser','Soubor nelze přečíst','Zkontroluj první chybu syntaxe a volbu TS nebo TSX. Oprav ji a spusť kontrolu znovu. Bez platného vstupu nelze uzavřít, že je vše v pořádku.'],
  RT101:['Check','Vyhození výjimky','Očekávanou chybu pojmenuj a vrať jako { ok: false, error: "Missing" }. Uprav i místa volání. Ta, která dřív zachytávala výjimku, musí teď ošetřit obě větve.'],
  RT102:['Check','Zachycení výjimky','Přesuň try a catch k přístupu k síti, úložišti nebo cizí knihovně. Adaptér vrátí doméně chybu jako Result. V kontrolované doméně pak pracuj s výsledkem.'],
  RT103:['Check','Neurčitý typ any','Na vstupu zvenčí použij unknown a ověř ho schématem. Uvnitř domény popiš jen potřebná pole. Funkci vracející ID může stačit { id: string } | null.'],
  RT104:['Check','Vynucená přítomnost hodnoty','Místo account!.id ošetři chybějící účet časným návratem. Negace !account v podmínce je běžná kontrola a pravidlo ji povoluje.'],
  RT105:['Check','Přímý výpis do konzole','Do logu posílej jen schválené položky, například název události a výsledek. Zkontroluj i logger mimo doménu. Přímé volání console je podnět ke kontrole, samotný nález nedokazuje únik.'],
  RT106:['Check','Typové tvrzení bez kontroly','Nahraď input as Account kontrolou tvaru vstupu nebo zúžením typu. Pro kontrolu kompatibility literálu lze použít satisfies. Zápis as const je povolený.'],
  RT107:['Check','Hluboké větvení','Třetí úroveň vnořených if už vyžaduje sledování několika podmínek najednou. Zkus nejprve vrátit výsledek pro zamítnuté případy a zbytek kódu nech na jedné úrovni.'],
  RT108:['Check','Vnořený ternární výraz','Rozděl volbu na časné návraty nebo pojmenované proměnné. U konečného výčtu se hodí i tabulka Record. Zkontroluj pořadí vyhodnocení.'],
  RT109:['Check','Potlačená kontrola TypeScriptu','Odstraň @ts-ignore nebo @ts-nocheck a oprav typ. Pokud test cíleně ověřuje chybu překladu, může ji popsat @ts-expect-error s důvodem.'],
  RT301:['ESLint','Návratový typ domény','U přímo exportované doménové funkce dej volajícímu obě větve Result s ok: true a value nebo ok: false a error. Asynchronní funkce může vracet Promise<Result<T, E>>.'],
  RT302:['ESLint','Zahozený výsledek volání','Ulož výsledek a rozhodni podle ok, případně ho vrať volajícímu. Samotné await řeší čekání. Chybová větev se musí vyhodnotit zvlášť.'],
}

export function explain(code) {
  if (!Object.hasOwn(rules,code)) throw Error('Neznámé pravidlo '+code)
  const [mode,title,message]=rules[code]
  return code+' · '+mode+' · '+title+'\n'+message
}

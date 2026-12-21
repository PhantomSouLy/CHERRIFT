# CHERRIFT • 01. fázis – PC Local

2026. december 15. • Kiindulás `7754c63` a már meglévő helyi módosításokkal • Helyi build `1215-local-perf01`

**Állapot – részben kész.** A PC-s részben a Gear és a Player Upgrade kapott elsőbbséget. A 00 útmutató és a 01 feladat a ZIP két felosztásában megegyezik. A 02A még nem indult el, az 05 zárolt. A már meglévő helyi munkát megőriztem. Nincs commit, push, deploy, távoli checklist-frissítés vagy élő adatkapcsolat.

## Mit tapasztaltam és mit javítottam

| Szint | Ok és hatás | Helyi változtatás |
|---|---|---|
| P1 | A Preview sikeres felszerelés után frissítette a mentést, de a nyitott Gear a régi adatokat mutatta. 69 tárgy maradt a mentésben, 70 a rácson, az ATK 20 maradt. | A `local-preview/preview-auth.js` sikeres fel- és levétel után egyszer frissíti a nyitott Gear nézetet. Elutasításkor és zárt panelnél nem rajzol újra. |
| P1 | A PC-s Player Upgrade a négy ág adatainak kiolvasásához valódi kattintásokat generált. Az SVG vonalankénti módosítása és a következő méretlekérdezés váltogatta az írást és az elrendezés kiszámítását. | A `src/cherrift_app.js` ugyanabból a függvényből adja a natív kártyák és a PC-s nézet értékeit. A `src/cherrift_desktop_upgrade.js` egy menetben olvassa ki a koordinátákat, és együtt helyezi el a vonalakat. Az öt nyitás alatt 20-ról nullára csökkent a belső fülkattintások száma. |
| P2 | Egyetlen tárgycsere a képernyő magasságának újramérését, a navigáció újraellenőrzését és az eszköztár ide-oda mozgatását is kiválthatta. A tárgyjelvényekhez kártyánként új lista készült. | A `src/cherrift_world_ui.js` külön kezeli a mentésváltozást és az átméretezést. A `src/cherrift_desktop_menu.js` a panelen maradó adatváltozásoknál csak a felső sávot frissíti. A `src/cherrift_app.js` azonosító szerint keres, és az azonos szövegeket nem írja felül. |
| P2 | Öt eltérő gyorsítótár-verzió miatt már indulás előtt hibázott a projektellenőrzés. | Az `index.html` helyi verzióparaméterei és a `src/cherrift_manifest.json` azonos értéket kaptak. A HTML többi része az eredetivel megegyezik. |

## Mérés

Windows, Edge 159.0.4402.55, ablak nélküli futtatás, 1440 × 900, DPR 1, CPU-lassítás nélkül. Az összehasonlítás a külön mentett eredeti helyi fájlokkal és a módosított példánnyal, egymás után futott. Mindkét oldal új böngészőprofilt, 70 tárgyat, helyi szimulált fiókot és azonos tesztútvonalat kapott. A módosítások előtti és utáni mérésekhez nem futott párhuzamosan a fájlaudit. Egy korábbi, az audittal átfedő próbán a felszerelés 3445 ms-ig lassult. Az a futás terhelésérzékenységet jelez, az alábbi összehasonlításból kimaradt.

A két képkockás mérés a művelet kezdetétől a második böngészős animációs visszahívásig tart, az aszinkron választ is beleértve. Ez közelítés, a fizikai kattintás és a kijelző közötti időt nem méri. Öt mintánál a p95 a leglassabb minta.

| Művelet | Minták oldalanként | Medián előtte → utána (ms) | p95 előtte → utána (ms) |
|---|---:|---:|---:|
| Gear megnyitása a tárgytesztben | 5 | 750 → 843 | 1254 → 961 |
| Felszerelés | 5 | 1270 → 895 | 1720 → 1284 |
| Levétel | 5 | 1077 → 863 | 1563 → 1021 |
| Zárolás és feloldás | 10 | 855 → 819 | 1273 → 1138 |
| Kategóriaszűrés | 10 | 114 → 106 | 225 → 253 |
| Player Upgrade | 5 | 1344 → 479 | 1800 → 799 |
| Vissza a főmenübe | 5 | 307 → 345 | 596 → 684 |

Az öt közvetlen Gear-nyitás és a főmenübe lépés mediánja romlott. A szűrés p95 értéke is magasabb. A minta kicsi, az időzítés gépterheléstől függ. A Gear további vizsgálatot igényel.

**Külön Local Preview próba.** A saját Preview kiszolgáló a fejlesztéshez kikapcsolja a HTTP-gyorsítótárat. Ennél a próbánál külön böngészőprofillal, az eredeti adapterrel reprodukáltam a hibát. Javítás után mind az öt fel- és levétel, tíz zárolás/feloldás és tíz szűrés helyes eredményt adott. A fel- és levétel mediánja 433 és 492 ms, a Player Upgrade-é 346 ms volt. A hibás régi nézethez nincs összehasonlítható helyes megjelenítési idő.

Külön egérpróbában a betöltés befejezése után négy alkalommal a tárgykártyára, a részletező felszerelés gombjára, majd a foglalatra és a levétel gombjára kattintottam. Minden kör után visszatértem a főmenübe. Kényszerített szemétgyűjtés után az eseményfigyelők száma 904, 903, 903, 903, a DOM-csomópontoké 6257, 6203, 6217, 6217 volt. A JavaScript-memória 7,45 MB-ról 8,15 MB-ra nőtt. Négy körből tartós szivárgásra vagy annak hiányára nem lehet következtetni. A közvetlenül indulás után indított első kattintási próbán a kártya nem vált láthatóvá a határidőn belül. A sikeres próbák előtt 1,8 másodpercet vártam.

## Betöltés és menük

| Mutató | Előtte | Utána |
|---|---:|---:|
| Első indulás a Start állapotig | 6090 ms | 6571 ms |
| Újraindítás a meglévő böngészőgyorsítótárral | 4465 ms | 3851 ms |
| Gyorsítótárból érkezett erőforrás újraindításkor | 242 / 257 | 243 / 257 |
| Helyi kérések az újraindítás előtt, összes / különböző URL | 651 / 532 | 659 / 550 |
| Ismételt menüváltás, 21 minta, medián / p95 | 331 / 1566 ms | 314 / 567 ms |
| Settings, 15 fülváltás, medián / p95 | 101 / 221 ms | 55 / 164 ms |
| Elrendezésszámítás az öt tárgytesztkör alatt | 357 | 130 |
| Stílus-újraszámítás ugyanezekben a körökben | 529 | 316 |
| JavaScript-memória a tárgytesztkörök végén, szemétgyűjtés nélkül | 46,28 MB | 46,74 MB |
| DOM-megfigyelőhívások a teljes tesztben | 10 163 | 9 607 |
| Szimulált mentési kérések a teljes tesztben | 56 | 52 |

Az első betöltés lassabb volt, a meleg gyorsítótáras gyorsabb. A két indulási adat egy-egy mérés. A kérésszám tartalmazza a futás közbeni időzített betöltéseket is. A böngészős mérés a helyi tesztkiszolgálón ötperces HTTP-gyorsítótárat használ. A Playwright kérésátirányítását ennél a mérésnél az azonos eredetre korlátozó tartalombiztonsági szabály és a külső címek felé elérhetetlen helyi proxy váltotta fel. Az eredeti átirányításos mérés nulla igazolt gyorsítótár-találatot adott, ezért azt kizártam.

| Ismételt megnyitás, három kör mediánja (ms) | Előtte | Utána |
|---|---:|---:|
| Settings | 301 | 372 |
| Gear | 472 | 567 |
| Skins | 263 | 257 |
| Gacha | 188 | 239 |
| Player Upgrade | 1566 | 499 |
| World Selector | 263 | 305 |
| Főmenü | 331 | 289 |

A teszt kétszer elérte a profil, levelek, gyűjtemény, bolt, napi és heti feladatok, belépési jutalmak, közösség és eredmények nézeteit. Az Achievements két új ideje 1056 és 722 ms, a heti feladatoké 1213 és 203 ms. A teljes menüsoron a p95 javulását főleg a Player Upgrade adja. Az összes ablak és alnézet válaszidejét ez a próba nem fedi le.

## Pályák és erőforrások

Azonos pályasorrend, Low effektminőség, 60 FPS korlát, pályánként három másodperc rendes játék és hat másodperc mesterségesen sűrített hullám. A minták nem azonos, determinisztikus harci visszajátszások.

| Pálya | Betöltés (ms) | Normál FPS | Sűrű hullám FPS | Sűrű hullám p50 / p95 / p99 (ms) |
|---|---:|---:|---:|---|
| 1-1 | 5121 → 4452 | 55,9 → 55,3 | 54,8 → 54,5 | 16,4 / 37,5 / 45,6 → 17,0 / 31,6 / 37,5 |
| 6-5 | 1786 → 1227 | 54,7 → 58,9 | 53,3 → 59,7 | 17,0 / 40,0 / 48,2 → 16,7 / 22,8 / 32,5 |
| 1-1 újra | 1563 → 1324 | 57,8 → 57,2 | 53,7 → 57,8 | 16,5 / 42,5 / 53,2 → 16,8 / 28,3 / 44,4 |

Mindhárom pályán sikeres volt a szünet, a folytatás és a kilépés. Minden kilépés után nulla ellenfél, lövedék, effekt és felszedhető tárgy maradt. A képek becsült RGBA mérete 98 844 080 bájt volt minden visszatéréskor, a párhuzamos betöltések száma nem lépte túl a nyolcas keretet. A becslés nem GPU-memóriamérés. A harc, a sebzés, a balansz, a sprite sheetek és az animációs adatok változatlanok. Stabil 60 FPS-t és képkockasebességtől független harci eredményt a minta nem igazol.

Az audit 4579 Git által követett fájlt vizsgált, összesen 917 166 747 bájtot. 3938 kép, ebből 1538 WebP, és 18 hangfájl szerepel benne. A 101 azonos tartalmú csoportból 91 kizárólag az assets könyvtárban található, a többlet 7 332 797 bájt. A legnagyobb képek között forrásrajzok és sprite sheetek vannak. Az azonos tartalom önmagában nem igazolja, hogy egy útvonal elhagyható. Nem töröltem és nem kódoltam újra képeket.

A statikus audit három aktív fájlt hiányzónak sorolt be, mert még nincsenek Gitben követve. Az `assets/cherrift_desktop_details.css`, a `src/cherrift_lobby_crystal.js` és a `src/cherrift_rank_art.js` helyben megvan és betöltődött. A böngészős próbán csak a böngésző által automatikusan kért `/favicon.ico` hiányzott. A tíz egyidejű, szimulált levélfrissítés egy kérést indított. A mentési tesztkiszolgáló csak a teszthez szükséges állapotokat tartja meg, ezért a mentési darabszám nem mérőszáma az éles háttérrendszernek.

## Helyi tesztelés és ismételhetőség

Az elsődleges nyers eredményeket a helyi `audit-output/phase01` könyvtár tartalmazza. A kiinduló állapothoz a fájlokat a már módosított munkafából tettem félre. A Gitben látható legutolsó commit önmagában nem reprodukálja ezt az állapotot.

- `baseline2/pc.json` és `final/pc.json` tartalmazza az egymás után futott PC-s összehasonlítást, a képkockaidőket, az útvonalakat, a kéréseket és a futás utáni állapotokat. A mérésben Edge futott. A nyers adatokban szereplő régi, általános CI-környezetcímkét a tesztprogramban azóta pontosítottam.
- `original/` tartalmazza a futás elején félretett forrásfájlokat. A `baseline.mjs` a helyi kiszolgálón ezeket szolgálja ki az érintett útvonalakon. A `before-cpu/pc.cpuprofile` az elsődleges CPU-profil. Különösen a `drawLinks`, a `panelVisible` és az `updateViewportMetrics` volt költséges.
- `preview-after.json` és `preview-clicks.json` a saját Preview eredménye. A `preview.mjs` ehhez külön folyamatot és böngészőprofilt használ. Az eredeti állapotú kör szándékosan megmutatja a korábban észlelt eltérést.
- A `tools/browser_stress.mjs` a `--phase01` kapcsolóval indítja a kibővített mérést a `tools/helpers/phase01.mjs` segítségével. A `--cpu` külön CPU-profilt ír. A `tools/phase01.test.mjs` és a `tools/desktop_upgrade.test.mjs` a javításokhoz tartozó regressziós próbákat tartalmazza.
- A `tools/smoke_boot_096.mjs` és a `tools/helpers/smoke_css.mjs` kizárólag a jsdom próbáknak bontja ki a két beágyazott CSS-t használó stíluslapot. A CSS-tulajdonságok sorrendjét külön teszt ellenőrzi. Az eredeti stíluslapokkal futott az Edge.

A megismétléshez szükséges helyi parancsok a projekt gyökeréből, a gépen megtalált Playwright és Edge használatával

```powershell
$env:CHERRIFT_PLAYWRIGHT_MODULE = "$HOME\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules\playwright\index.mjs"
$env:CHERRIFT_BROWSER = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
$env:CHERRIFT_STRESS_DIR = "audit-output/phase01/repeat-before"
node audit-output/phase01/baseline.mjs --phase01 --case=pc
$env:CHERRIFT_STRESS_DIR = "audit-output/phase01/repeat-after"
node tools/browser_stress.mjs --phase01 --case=pc
node audit-output/phase01/preview.mjs --interaction
```

A PC Local próba nem használ távoli fejlesztői felületeket. A függőségek a gépen meglévő, azonos SHA-256 lenyomatú `package-lock.json` melletti telepítésből kerültek a helyi, Gitben figyelmen kívül hagyott `node_modules` könyvtárba. A csomaglista és a zárolófájl változatlan.

## Ellenőrzések és nyitott kérdések

- A végső `node tools/validate.mjs` sikeres, 212 JavaScript-, 44 CSS- és összesen 270 forrásfájlt ellenőrzött. A projektnek nincs külön általános build- vagy lintparancsa. A helyi indítás a meglévő statikus fájlokat használja.
- A `node --no-warnings tools/audit_repo.mjs` a helyben elérhető PyYAML 6.0.3-mal nulla szintaxis- vagy fájlszignatúra-hibát talált. A Git-leltáron kívül további 107 helyi fájl van az assets alatt, összesen 4 494 317 bájt. A külön leltár a `local-assets.json` fájlban van.
- A végső célzott kör 154/154 sikeres próbát tartalmaz. Területei a teljesítmény, az indítás, a Gear, a menü, a Player Upgrade, a pályaválasztás, a felszerelésfejlődés, a játékon belüli panelek, a pályazárás, a mobilos logika, a képességek és az új helyi tesztek. A részletes lista a `regression.txt` fájlban olvasható.
- A korábbi, szélesebb `node --no-warnings --test --test-concurrency=2 tools/*.test.mjs` körben 677-ből 658 ment át és 19 hibázott. A 127.0.0.1 kapcsolatot a sandbox blokkolta, így az egyik hiba a helyi API-próbáé volt. Ez elkülönítve átment. A teljes kört egyben nem igazoltam zöldnek. Az új Preview- és CSS-próba a későbbi 154-es körben szerepel.
- A fennmaradó 18 hibából 3 Cake Cherry és 13 Sport Cherry animációs teszteset a kiinduló forrásokkal is hibás volt. A további 2 a Windows-környezetet érinti. A `ci_plan.test.mjs` egyik tesztje sortörést tartalmazó fájlnevet kér, a másik egy file URL útvonalát adja át a képfájl-ellenőrzőnek. Ezek a `tests.txt`, `original-tests.txt` és `loopback.txt` naplókkal ellenőrizhetők. A tesztelvárásokat nem lazítottam.
- A két böngészős összehasonlító mérés hibajelzés nélkül végigért, a részletes PC-s menüpróba 25 képességcsomópontot és 15 összekötést ellenőrzött. A Local Preview-ban a kártyák görgetését, az egérkattintást, a részletező panelt, a statváltozást és a tárgylista darabszámát is vizsgáltam.
- A fizikai Galaxy A22, az iOS/Safari, a tényleges érintési késés, a hosszú játék alatti hőmérséklet, az akkumulátor és a hardveres GPU-terhelés nem része a helyi PC-próbának. A valódi hálózat, a Supabase és a külső fiókok ellenőrzése kimaradt. A helyi JavaScript-szimuláció és a telefonos ablakméret nem helyettesíti a készüléktesztet.
- **P1 maradvány** a lassú Gear-nyitás és a terhelés alatt ingadozó válaszidő. **P2 maradvány** az első indítás, a főmenübe visszalépés és néhány hosszú menüváltás. A következő méréshez elsőként a Gear megnyitásakor végzett képfeldolgozás és stílusszámítás idejét érdemes különválasztani, azonos grafikai minőség és reprodukálható háttérterhelés mellett. A tartós memóriavizsgálat és az eltérő FPS melletti mechanikai összehasonlítás nyitott maradt.

### Indítási tesztek

**10/10 sikeres** a helyi `tools/smoke_boot_096.mjs` külön indított eseteivel. A csoportos futtató az asztali esetet 120 másodpercnél leállította. Az eredeti tesztfüggvények hosszabb külső időkerettel, a belső ellenőrzések változtatása nélkül futottak végig. Három asztali méret, két telefonos ablakméret, visszatérő fiók, két GM-profil, bejelentkezési és felhőmentési időtúllépés szerepelt. A naplók az `audit-output/phase01/boot-*.txt` fájlokban vannak.

A 01. fázis helyi jelentése itt zárul. A teljes fázis nyitott pontjai miatt az eredmény részleges. A 02A munkacsomaghoz nem történt módosítás.

# CHERRIFT – 2I-F · Béta előtti menüellenőrzés

**Helyi PC-s állapot · feltételesen tesztelhető.** A vizsgált helyi útvonalakon nem találtam a továbblépést megakadályozó hibát. A legfontosabb nyitott kérdés a Gyűjtemény és a Táska megnyitási ideje, illetve az élő adatokat használó folyamatok ellenőrzése.

## Mit érdemes kipróbálni a béta előtt?

| Állapot | Terület | Eredmény vagy következő próba |
|---|---|---|
| 🟢 Helyben ellenőrizve | Profil | Egy kezdő tesztfióknál 1, teljes gyűjteménynél 15 skin. Egy 24 karakteres név elfért. Gyors dupla választás után egy szerkesztő maradt, az Esc elvetette az előnézetet. |
| 🟢 Helyben ellenőrizve | Gear és Arsenal | Üres felszereléslista, 300 teszttárgy keresése és a keresés törlése. A 30. szintű, háromcsillagos Arsenal mind a hét helyen MAX LVL-t eredményezett, a fejlesztés letiltva maradt. |
| 🟢 Helyben ellenőrizve | Posta | 180 tesztlevélnél kijelölés után ugyanaz a lista maradt 500 px-es görgetési pozícióban. A tömeges kijelölés 180, a visszavonás 0 pipát eredményezett. A még át nem vett jutalom blokkolta a törlést. |
| 🟢 Helyben ellenőrizve | Képbetöltés | A Gyűjtemény 15 láthatóvá tehető skinjének kártyái WebP-forrást kapnak. A profilra mutatáskor előkészített 1672 px széles hátteret a megnyitáskor a böngésző ugyanabból a képelemből jelenítette meg. |
| 🟢 Helyben ellenőrizve | Grafika | A főmenü, a Gear, a skinválasztó és a dokumentum minőségi jelzése Low, Medium és High mellett is egyezett. Low szinten a profil, a levelek és a Gyűjtemény átmenetei is kimaradnak. |
| 🟡 Finomítandó | Időzítés | A megnyitás ingadozott. A számokat az alábbi táblázat mutatja. Érdemes stabil terhelés mellett, tényleges játékosgépen is megmérni. |
| 🟠 Ellenőrzésre vár | Élő szolgáltatások | Külön online próbán ellenőrizendő a tényleges jutalomátvétel, az eseménylista és két valódi játékos közösségi nézete. Nem küldtem kérést távoli szolgáltatásnak. |
| 🔴 Helyi blokkoló | Vizsgált menük | A végső helyi próbákon nem maradt ismert, továbblépést akadályozó hiba. |
| 🔵 Későbbi munka | Önálló fejlesztések | Shop-bővítés, mobilos átdolgozás, gameplay, új kozmetikumok és online profilmentés. |

## Ismételt menünyitás és memória

A skinlista az újranyitások során új billentyűzet- és görgetéskezelőt, a Táska új görgetéskezelőt kapcsolt a meglévő listához. Ezek most lekapcsolódnak kilépéskor és a lista cseréjekor. A hozzáadott teszt négyszer nyitja újra ugyanazt a listát, és ellenőrzi, hogy egy billentyűnyomás pontosan egy választást eredményez.

Öt körben, körönként öt megnyitással mértem a főmenübe visszatérés utáni állapotot. Az Edge mérőszáma szerint a JavaScript-eseménykezelők száma a javítás előtt 566, 567, 570, 573, 576 volt, utána mind az öt mérésben 562. A második körtől a dokumentum elemszáma is stabil maradt. Kényszerített szemétgyűjtés után a JavaScript-memória 6,31-ről 6,95 MiB-ra nőtt. Ez indokol egy hosszabb próbát. Az öt körből nem állapítható meg, hogy tartós memóriaszivárgás van-e.

## Mérések

A mérés elkülönített, külső hálózattól elzárt Edge-előnézetben, 1280 × 720-as CSS-nézetben, 0,55-ös képpontaránnyal és Medium beállítással futott. Minden menüt négyszer nyitottam meg. Az idő a megnyitás indításától a második animációs visszahívásig tart. A képek teljes betöltése ennél hosszabb lehet. Az első nyitás külön szerepel, a további háromnál a mediánt adom meg.

| Menü | Első nyitás, ms | Ismételt nyitás, ms | DOM-változások mediánja |
|---|---:|---:|---:|
| Felszerelés | 139 → 155 | 53 → 47 | 235 → 243 |
| Táska | 170 → 210 | 94 → 100 | 168 → 152 |
| Cherry skinek | 227 → 181 | 125 → 130 | 511 → 493 |
| Profil | 100 → 133 | 52 → 51 | 211 → 196 |
| Gyűjtemény | 158 → 156 | 108 → 136 | 324 → 301 |

A rövid minták alapján általános gyorsulás nem igazolható. A mérés a végső eseménykezelő-javítás előtt közvetlen menünyitásokat használt, egérrel indított előtöltés nélkül. A DOM-oszlop az alkalmazás elemein mért megfigyelői értesítések számát mutatja a nyitástól a második képkocka utáni 400 ms-ig. A köztes futásoknál jelentős ingadozás látszott. Az utolsó, külön ellenőrzött profil-előtöltési javítás a rámutatásos útvonalat érinti.

Az öt Common kártyához tartozó képfájlok együttes mérete 12 337 471 bájtról 686 876 bájtra csökkent a már meglévő WebP-k használatával. Ez 94,4% csökkenés ezen az öt képen. Az eredeti képek megmaradtak. A tényleges hálózati forgalmat a görgetés és a gyorsítótárazás is befolyásolja.

## Ellenőrzési határok

- 21 helyi menünél ellenőriztem a látható panelek, gombok és címsorok egy részét, valamint a betöltött képeket. A mérés 1280 × 720-on nem talált hibás képet vagy váratlanul levágott, vizsgált címet. A 2I-E hatfelbontásos navigációs próbája külön, korábbi ellenőrzés.
- A magyar és angol szövegek közül külön vizsgáltam a naptárt, eseményeket, postát, felszerelést, gyűjteményt és profilt. A szerverről érkező tartalmakat és minden lehetséges üzenetkombinációt nem ellenőriztem.
- A hálózat nélküli próba már betöltött kliensen történt. Új, internet nélküli telepítésre vagy indulásra ebből nem lehet következtetni.
- A hosszú név, magas szint és nagy gyűjtemény szintetikus tesztadatok voltak. A teszt nem bizonyítja minden fejlődési ág végállapotát.
- Megmaradt a meglévő mentés, a harci logika és a jogosultságkezelés. A futások elkülönített előnézeti tárhelyet használtak. Nem töröltem eredeti assetet, nem történt commit, publikálás vagy Supabase-módosítás.

## Helyi ellenőrzés és adatok

A végső futásban 329 automatizált teszt teljesült, 0 hiba és 0 kihagyás mellett. A súlyos, későn visszaérkező kérések és sikertelen képletöltések egy részét szimulált teszttel vizsgáltam. A tesztfuttatás a desktop menükre és a kapcsolódó közös modulokra vonatkozik.

- [Tesztnapló](../audit-output/2if-tests.txt)
- [Kezdeti időmérés](../audit-output/2if-before.json) és [ismételt időmérés](../audit-output/2if-release.json). A sorok sorrendje a menü, kör, szinkron idő, két képkocka ideje, módosítások, további 220 ms módosításai és az alkalmazáson belüli elemszám.
- [Memória előtte](../audit-output/2if-memory.json) és [utána](../audit-output/2if-memory-fixed.json)
- [Menüellenőrzés](../audit-output/2if-layout.json) és [terhelési próba](../audit-output/2if-stress.json)

A tesztek újrafuttatása PowerShellben, a projekt gyökeréből

```powershell
$files = (Get-ChildItem tools -Filter 'desktop_*.test.mjs' | Where-Object Name -NotMatch 'battle_overlay').FullName
node --test --test-concurrency=2 @files tools/menu_ui.test.mjs tools/ranking_sakura.test.mjs tools/shared_ui.test.mjs tools/performance.test.mjs tools/phase01.test.mjs tools/phase2a.test.mjs
```

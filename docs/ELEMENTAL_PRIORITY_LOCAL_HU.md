# CHERRIFT • Elemental Resonance és helyi prioritások

## Hatókör és ellenőrzés

A munkapéldányban korábban is volt hat ág, kilenc aktív skill, tesztpálya, Skill Builder és Event Hub kód. A változtatások a következő részekre korlátozódnak.

1. **Resonance** — `src/cherrift_elemental.js`, `assets/cherrift_elemental.css`. Hét választható elem, állapotjelző kör, aktuális passzív és bónusz, szint, következő fokozat és feltétel. A Cute semleges, nem költhető rá pont. A 15. béta- és 30. normál játékosszinttől elérhető a rendszer, a meglévő GM kivétellel. A kapcsolódó régi pontokat a megszűnt Passive Mastery (Tidecall, Stoneveil, Windborne, Celestial) és a saját aktív skill nélküli Celestial Skill Resonance, Calling és Ring csomópontjairól egyszer adja vissza a normalizálás. A már feloldott Capstone megmarad. A 4. Skin Resonance fokozat Windborne és Celestial esetében elérhető. A meglévő resetár képlete változatlan.
2. **Harc** — A fenti modul mellett `src/cherrift_app.js` jelöli a közvetlen közelharci találatot és a lövedék forrását, `src/cherrift_prebeta.js` átadja a beérkező sebzést. A két pályarajzoló, `src/cherrift_world1.js` és `src/cherrift_rework_maps.js`, a mélység szerint rendezett listába veszi az elemi vizuális rétegeket. A régi textúrák mellé mozgó fényívek, hullámfront, örvények, meteor céljelzés, pajzsrészletek, töltésjelzők és újrahasznált részecskék kerültek. Egyszerre 60, 120 vagy 180 részecske lehet a készletben. Egy alaptámadás egyetlen sebzési eseményként könyvelődik, az elemi rész saját színnel jelenik meg.
3. **Tesztpálya** — Az eredeti 900 egység széles, virágmentes sávban marad a gyakorlóbábu. Körjelölések, oldalsó sávhatárok és talajárnyékok segítik a tesztet. Az eredeti útvonalak, sziklaütközések és GM-eszközök megmaradtak.
4. **Vörös virágok** — A közeli liliomok alsó része rögzített, a felső részt a mozgás és a szél hajlítja. A rugó szimulációja legfeljebb 1/120 mp-es lépésekben fut. Távolabb egyszerű szélmozgás működik, csökkentett mozgásnál a virágok nyugalomban maradnak. Nincs új ütközés, más növény vagy világ nincs bekapcsolva.
5. **Event Hub** — `concept/event-hub-sakura-v1.png` kizárólag látványterv. Az aktív menü kódja és a szerver változatlan.

## Hangolható értelmezések

- A 2–10% a nem semleges skinek alaptalálatának külön bónusza. Az öt meglévő Power szint egyenként 1,6 százalékpontot ad. A korábbi, skilleket és passzívokat erősítő elemi szorzók külön érvényesülnek. Az Abyssal Whisper Soul működése megmarad.
- A Soaked minden új alkalmazáskor 8 mp-re frissül. A Water Wave és Tornado lassítása külön időzítést kap, azonos típusú ismételt találat frissíti az időt. A maximális Soaked sérülékenység összesen 10%. A bónusz a következő sebzésen érvényesül.
- A Stoneveil a páncél és a világ szorzója utáni, pajzs előtti összegből ver vissza. A játék meglévő sebzési lépése egy képkockán belüli több forrásnál az utolsó ismert támadót adja át.
- Windborne másodpercenként egy töltést kap. A Capstone megálláskor a töltésekből szerzett sebességet 1:1 arányban támadási sebességgé alakítja, amely 5 mp alatt lineárisan lecseng.
- Celestial esetén a teljes HP megszakadása csak a 10 mp-es időzítőt nullázza. A megszerzett töltések a futam végéig megmaradnak. Egy több célpontot eltaláló vágás egyszer számít. A hátralökés a gyakorlóbábut és a bossokat nem mozdítja el. A regeneráció bónusza százalékpontban értendő.

## Helyi teszt

- A `tools/elemental_priority.test.mjs` 12 tesztje a szintkorlátokat, pontkezelést, passzívokat, minden aktív skill szintjeit, a 3 perces szimulált harcot és a rugó mozgását is ellenőrzi. Az összes kapcsolódó futtatás együtt 134/134 sikeres teszt. A lista és az eredmény az `audit-output/elemental/tests.log` fájlban olvasható.
- A `node tools/validate.mjs` ellenőrzése sikeres volt 340 JavaScript-, 89 CSS- és 444 forrásfájlon.
- Helyi Edge előnézet átmeneti profillal, külső kérések blokkolásával. Menüméretek 1280×800, 390×844 és 844×390. Hét elemváltás, GM pontköltés, Base és Gunner, kilenc maximális skill együttesen, 16 gömb. A rövid fekvő nézetben belső görgetés szükséges. A képek az `audit-output/elemental/` alatt vannak.
- 708 azonos liliom a 960×540-es mérésben, 24 rajzolás mintánként, előtte/utána/utána/előtte sorrendben. A legutóbbi minták 7,18 / 4,30 / 5,50 / 7,04 ms. A mérés csak a Canvas virágrajzolási parancsok ideje, nem modellezi a teljes GPU-költséget, az árnyékréteget vagy a normál harci FPS-t. Valódi mobilteszt és minden világot érintő kézi végigjátszás nem történt.
- Friss böngészős próbán a Warrior Cherry 145 maximális HP mellett 13,23 mp-nél 21,75 pajzzsal rendelkezett. A GM-teszt nem igazolja az éles mentést vagy szerveroldali jogosultságot.

## Visszaállítás

A források több helyen korábbi helyi módosításokat is tartalmaznak. Visszaállításkor csak a fenti funkciókhoz tartozó módosításokat szabad visszavenni. A korábbi tesztpálya helyi mérési példánya az `audit-output/elemental/maps-before.js`. A korábbi mentési kiosztás pontos visszanyeréséhez az első újramentés előtti mentés szükséges. A fejlesztési visszaállítás gomb a pontokat adja vissza, és a régi szabály szerint a két ingyenes alkalom után Bloom Gembe kerülhet. A teszt ideiglenes böngészőprofiljában végzett kiosztás nem érinti a játékos mentését.

# CHERRIFT · Cherry Crystal UI v1.0.0

A jóváhagyott 3. koncepcióból készített közös PC / Android UI asset könyvtár. A meglévő menüket nem írja felül, az új menük opt-in módon használhatják. A játék jelenlegi `UI.save.settings.effectQuality` beállítását követi. A készlet nem igényel Supabase-módosítást.

## Telepítés

Bontsd ki a ZIP-et külön mappába. Nyiss PowerShellt abban a mappában, majd:

```powershell
.\install.ps1 -GameRoot "$env:USERPROFILE\Documents\GitHub\CHERRIFT"
```

Ha a PowerShell szkriptfuttatás tiltott, Python alternatíva:

```powershell
python .\install.py "$env:USERPROFILE\Documents\GitHub\CHERRIFT"
```

A telepítő ellenőrzi a játék gyökérmappáját, bemásolja a könyvtárat, és a jelenlegi `index.html`-hez csak két új betöltő sort ad. Nem cseréli le az egész indexet vagy a meglévő menüket. Az `index.html.cherry-crystal.bak` biztonsági másolatot ne commitold. Kézi telepítés esetén másold a csomag `assets` és `src` mappájának tartalmát a játék azonos mappáiba, majd add hozzá az indexhez:

```html
<!-- head -->
<link rel="stylesheet" href="assets/cherrift_cherry_crystal.css?v=1.0.0" />
<!-- body vége, a jelenlegi runtime scriptek után -->
<script src="src/cherrift_cherry_crystal.js?v=1.0.0"></script>
```

## Mappák

```
assets/ui/cherry-crystal/
  manifest.json
  low/{popups,banners,buttons,icons,navigation,decorations}/
  medium/{popups,banners,buttons,icons,navigation,decorations}/
  high/{popups,banners,buttons,icons,navigation,decorations}/
assets/cherrift_cherry_crystal.css
src/cherrift_cherry_crystal.js
```

54 elem, összesen 162 alpha WebP-fájl. Az eredeti nagyfelbontású kivágás a High; Medium 67%, Low 40% lineáris felbontású. A WebP fájlok tömörítése rendre 90/82/72 minőségi beállítással készült; a kisebb tier nem külön újragenerált stílus. Low kikapcsolja a hover fényesítést és a gombok átmeneti animációit; a `prefers-reduced-motion` is támogatott. A CSS csak a ténylegesen használt assetekre hivatkozó elemeknél tölt be képeket, nem tölti elő mindhárom tier teljes készletét. A `manifest.json` felsorolja az összes pontos fájlnevet, méretet és elérési utat.

## Használat

A játék sima HTML/CSS/JS alkalmazásához illeszkedő API, nincs React-függőség. A gombok szövege és a popup tartalma élő HTML, nem a textúrába égetett felirat. Az ikonok és a NEW badge szándékosan tartalmaznak fix szimbólumot/feliratot.

```js
const C = window.CherryCrystalUI;
const button = C.button({
  asset: 'button-primary', text: 'PLAY', variant: 'primary',
  onClick: () => { /* meglévő Play handler */ }
});
container.append(button);
container.append(C.icon('nav-back', 'Vissza', () => { /* meglévő handler */ }));
C.popup({
  type: 'confirm', title: 'CONFIRM', content: 'Folytatod?',
  confirmLabel: 'YES', cancelLabel: 'NO',
  onConfirm: () => { /* meglévő handler */ }
});
```

További API: `C.asset(name, quality?)`, `C.applyArt(element, name)`, `C.tab(text, active, onClick)`, `C.setTabActive(button, active)`, `C.syncQuality()`, `C.setQuality(null)` (automatikus), `C.names`. A `C.setQuality('low'|'medium'|'high')` kézi preview override; éles menüben a játék beállítását használd. A CSS-változók (`--cc-button-primary`, `--cc-nav-close`, stb.) automatikusan a választott tierre mutatnak. Ha a `C.asset()` által visszaadott URL-t közvetlenül `<img>`-ben tárolod, minőségváltáskor újra kérd le. A `C.applyArt()` és a CSS-alapú komponensek automatikusan váltanak. A `.cc-scroll`, `.cc-range`, `.cc-banner`, `.cc-badge`, `.cc-tooltip`, `.cc-divider` opt-in osztályok.

A tab és popup viselkedéséhez a példában látható eseménykezelőket használd; a popup natív `<dialog>` elemet használ. A három popup textúra a keretbe integrált üres címlemezt és a gombhelyeket tartalmazza; a `popup()` ezekre helyezi az interaktív HTML-vezérlőket. A counter és tooltip a közös szöveg nélküli kristálylapból épül; a tooltip nyúlványa CSS-es. A scrollbar track/thumb külön textúra, mindkét irányban. A böngésző/WebView natív scrollbar megjelenítése platformfüggő. A 3D karakteres és külön jelenetes főmenü-banner nem része ennek a univerzális készletnek.

## Előnézet és ellenőrzés

A `preview.html` önálló, interaktív katalógus: nyisd meg a kibontott csomagból böngészőben. A grafikai szintet a tetején lehet váltani. Ha a böngésző korlátozza a helyi fájlokat, a csomag mappájában indíts `python -m http.server 8000` parancsot, majd nyisd meg `http://localhost:8000/preview.html`.

Ellenőrizve: 162 WebP dekódolható, alpha csatorna jelen van, a manifest mérete és fájlmérete egyezik; JS szintaxis; Python telepítő kétszeri futtatása tesztmappában. A teljes játékbeli, valós eszközös PC/Android vizuális teszt még szükséges. A teljes könyvtár a CHERRIFT main ágán található, a ZIP-es kézi telepítés csak külön checkoutokhoz szükséges.

## v1.0.1 – első integráció

A közös textúrák használatba kerültek a meglévő Android Cherry részletablakok, navigáció és skinlista-scrollbar, Android frissítési ablak, Mail, Profile, Redeem, Gear, Shop, Events, Gacha eredményablak, valamint a PC Missions és Achievements egyes vezérlőin. A beépítés célzott CSS-adaptereket alkalmaz, nem írja át a meglévő eseménykezelőket, üzleti logikát vagy a főmenü egyedi háttérképeit. A változó méretű régi popupok a külön frame-square keretet használják, így a beégetett close/confirm elemek nem duplikálódnak. A valódi PC/Android vizuális ellenőrzés még szükséges.

## v1.1 – PC közös UI bekötés (build 109)

A meglévő Cherry Crystal stylesheet PC-specifikus adapterei használják a már regisztrált, minőségi szint szerint váltott asset-változókat. Lefedett területek: főmenü (fő- és mellékgombok, felső sáv), Cherry, Gear, Gacha, Upgrade, World, Settings, Profile, Mail, Collection, Shop, Missions, Achievements, Login, Social, Events és általános dialógusok, in-game modális felületek, natív scroll és csúszkák. A változó méretű ablakok a külön frame-square keretet kapják, nem a beégetett gombhelyes popup textúrát. A meglévő speciális jelenetek, rarity jelölések, karakter- és item-art, valamint az in-game skill választó külön vizuális rendszere megmarad. A főmenü korábbi gombképeinek HTML elemei kompatibilitásból megmaradnak, de PC-n a közös CSS art látszik helyettük. Nincs új eseményfigyelő vagy DOM-szkennelés. Az Android-adaptereket ez a blokk nem módosítja. Vizuális és valós eszközös ellenőrzés szükséges.

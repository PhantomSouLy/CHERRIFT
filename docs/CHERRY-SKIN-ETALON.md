# Base Cherry mint közös skin-etalon

Az aktív Base Cherry játékbeli sprite-ja határozza meg Cherry arcát, testarányait, kameranézetét és animációs stílusát. Az adott skin jóváhagyott splash artja adja az öltözéket, kellékeket és anyagokat.

| Referencia a projektben | Mire szolgál |
| --- | --- |
| `assets/player/cherry_skins/base_cherry/all-directions-preview.jpg` | A nézetek, pózok és sziluett gyors összevetése |
| `assets/player/cherry_skins/base_cherry/sheets192/` | A játék által használt teljes alakos sprite sheetek |
| `assets/player/cherry_skins/base_cherry/sources/PROMPTS.txt` | Identitás, arányok, stílus és animációs állapotok |
| `assets/player/cherry_skins/base_cherry/sources/LOCOMOTION_PROMPTS.txt` | Irányonkénti talajfogás, lábváltás és járás közbeni támadás |
| `assets/player/cherry_skins/base_cherry/sources/whole-steps-v6/opposite-PROMPT.txt` | Az ellenkező lábbal vezetett lépés és az átlós térd- és lábfejirány ellenőrzése |

## Új skin generálásakor

1. Adj a generálásnak tényleges Base Cherry in-game sprite-ot az arc és az arányok rögzítéséhez, valamint az adott irányhoz tartozó Base Cherry mozgásreferenciát.
2. Cherry kompakt, nagyjából 2,7 fejmagasságú chibi. A barna szem, a barackrózsaszín haj, az elöl felkunkorodó hajtincs, a két nyuszifül és a rövid végtagok adják a közös karaktert. Hátul a fül külső oldala látszik.
3. A skin saját splash artja alapján add hozzá a ruhát, fegyvert és kiegészítőket. Minden képen ugyanazt az outfitet és fejméretet használd, a Base enyhén felülnézeti kamerájával.
4. A járás teljes alakos képkockákból álljon. Ellenőrizd a két láb váltott talajfogását, a köztes pózokat, a fix nézetet és a stabil talpvonalat. Átlós irányban a térd és a lábfej is ugyanabba az átlóba mutasson, mint a test. A fegyvert és az effektet külön ellenőrizd.
5. Exportnál a skin futó konfigurációja adja az irányokat és a képkockák számát. A Base 192×192-es cellája és x=96, y=184 talppontja a méret- és igazítási etalon. A karakterképeken valódi RGBA átlátszóság legyen. Teszteld külön az álló, a járó, a támadó és a skillnézetet.

A Base Cherry lövedékes támadása és dashje a saját skinjéhez tartozik. Warrior Cherry egykezes kardot és Whirlwindet használ. Új skinnél az animáció és a játékbeli hatás illeszkedjen az adott képességhez.

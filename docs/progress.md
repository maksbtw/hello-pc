# Postęp

Aktualizacja: 2026-12-05 (Max)

## 2026-12-05

1. Układ punktów i slugi wg README (Structure): landing, /main-journey, components, peripherals; `/` to alias /start. (Max)
2. Nawigacja scrollem i ↑↓ w obrębie kolumny, konfiguracja per punkt (`nav` w points.tsx); HUD z mapą stołu (powiększana po najechaniu, klikalna), podpowiedziami scrolla i osobnym przyciskiem do /app (decisions.md #1–#3). (Max)
3. Prototyp ekranów components/peripherals: opis, fakty, typy; drugi rząd dostępny z treści („Go deeper"). Zoom modelu na /app: pinch i +/−. (Max)
4. Wydajność 3D: scena renderuje tylko przy zmianie (`frameloop="demand"`), cień kontaktowy wypalany, DPR do 1.5×; modele kompresowane meshopt (`npm run models:optimize`), 5,8 MB → 1,6 MB. (Max)
5. Realistyczne modele z teksturami WebP (ścieżki pod maską, przelotki, opisy, naklejki, oznaczenia kości) i elementami SMD: RAM DDR4/DDR5, SSD M.2 (też w złożonym PC), SSD SATA, procesory (desktop, mobile, serwer, iGPU: oznaczenia na IHS, pola LGA), karta graficzna (backplate, osłona, śledź, złącze PCIe, naklejki wentylatorów). Wspólny kod `assets/blender/texlib.py`, rozmiary w `frontend/public/models/README.md`. (Max)
6. Ekrany komponentów i peryferiów pokazują model 3D każdego typu (karty typów, większy podgląd na /hdd): obrót przeciąganiem, kadr dopasowany do modelu, render tylko przy zmianie; three.js ładowany osobnym chunkiem. Oświetlenie wspólne z /app (`StudioLighting.tsx`). (Max)

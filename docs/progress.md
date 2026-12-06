# Postęp

Aktualizacja: 2026-12-06 (Max)

## 2026-12-06

7. Tekstury dla pozostałych modeli: płyty główne ATX / microATX / Mini-ITX (ścieżki, przelotki, opisy złączy, tył płyty), RAM w złożonym PC, zasilacz (tabliczka znamionowa, kratka), chłodzenie (pokrywa, końcówki heat pipe), obudowa (tacka z przepustami, filtr), HDD (elektronika, talerz, etykieta) i monitor IPS. Na stronie zostaje jeden monitor: usunięty typ OLED (karta na /monitor, warianty w catalog.json, model i wpis w manifeście). Wymiary części złożenia bez zmian; cały PC ok. 1,35 MB. (Max)
8. /app jako stół z góry (decisions.md #4): komputer leży na macie, jedno stałe światło z lewej u góry z prawdziwymi cieniami (nie obracają się z obudową), kliknięta część podświetla się na miejscu, panel daje krótki opis i przejście do punktu części; bez wariantów na macie i bez lampy u góry. Kierunki widoku w podglądach komponentów w `src/three/stage.ts`; poprawiony widok płyty ATX i SSD SATA (etykieta nie jest już do góry nogami). (Max)

## 2026-12-05

1. Układ punktów i slugi wg README (Structure): landing, /main-journey, components, peripherals; `/` to alias /start. (Max)
2. Nawigacja scrollem i ↑↓ w obrębie kolumny, konfiguracja per punkt (`nav` w points.tsx); HUD z mapą stołu (powiększana po najechaniu, klikalna), podpowiedziami scrolla i osobnym przyciskiem do /app (decisions.md #1–#3). (Max)
3. Prototyp ekranów components/peripherals: opis, fakty, typy; drugi rząd dostępny z treści („Go deeper"). Zoom modelu na /app: pinch i +/−. (Max)
4. Wydajność 3D: scena renderuje tylko przy zmianie (`frameloop="demand"`), cień kontaktowy wypalany, DPR do 1.5×; modele kompresowane meshopt (`npm run models:optimize`), 5,8 MB → 1,6 MB. (Max)
5. Realistyczne modele z teksturami WebP (ścieżki pod maską, przelotki, opisy, naklejki, oznaczenia kości) i elementami SMD: RAM DDR4/DDR5, SSD M.2 (też w złożonym PC), SSD SATA, procesory (desktop, mobile, serwer, iGPU: oznaczenia na IHS, pola LGA), karta graficzna (backplate, osłona, śledź, złącze PCIe, naklejki wentylatorów). Wspólny kod `assets/blender/texlib.py`, rozmiary w `frontend/public/models/README.md`. (Max)
6. Ekrany komponentów i peryferiów pokazują model 3D każdego typu (karty typów, większy podgląd na /hdd): obrót przeciąganiem, kadr dopasowany do modelu, render tylko przy zmianie; three.js ładowany osobnym chunkiem. Oświetlenie wspólne z /app (`StudioLighting.tsx`). (Max)

# Postęp

Aktualizacja: 2026-12-06 (Max)

## 2026-12-06

7. Tekstury dla pozostałych modeli: płyty główne ATX / microATX / Mini-ITX (ścieżki, przelotki, opisy złączy, tył płyty), RAM w złożonym PC, zasilacz (tabliczka znamionowa, kratka), chłodzenie (pokrywa, końcówki heat pipe), obudowa (tacka z przepustami, filtr), HDD (elektronika, talerz, etykieta) i monitor IPS. Na stronie zostaje jeden monitor: usunięty typ OLED (karta na /monitor, warianty w catalog.json, model i wpis w manifeście). Wymiary części złożenia bez zmian; cały PC ok. 1,35 MB. (Max)
8. /app jako stół z góry (decisions.md #4): komputer leży na macie, jedno stałe światło z lewej u góry z prawdziwymi cieniami (nie obracają się z obudową), kliknięta część podświetla się na miejscu, panel daje krótki opis i przejście do punktu części; bez wariantów na macie i bez lampy u góry. Kierunki widoku w podglądach komponentów w `src/three/stage.ts`; poprawiony widok płyty ATX i SSD SATA (etykieta nie jest już do góry nogami). (Max)
9. Własne punkty dla płyty głównej, chłodzenia, zasilacza i obudowy (`/motherboard`, `/cooler`, `/psu`, `/case`, rząd 1 na lewo od `/ram`), więc każda część na /app prowadzi do swojego punktu. Model „default” części trafia do jej pierwszego typu; typ bez modelu (AIO, pętla wodna, SFX) pokazuje krótką notkę. Najechanie na część na liście panelu podświetla ją w PC. (Max)
10. Punkty części jako stół (decisions.md #5): typy leżą na macie w jednym płótnie (`src/three/PartTable.tsx`, zastępuje `PartModelView.tsx`), po najechaniu unoszą się i obracają przeciąganiem, cienie od stałego światła; ułożenie każdej części liczone z jej wymiarów i kierunku widoku (napisy i ekran czytelne). Dotyczy wszystkich punktów komponentów i /hdd. (Max)
11. Wydajność: naprawiona pętla renderów na punktach części (nowa tablica `typeIds` przy każdym renderze → `onMissing` → setState → render bez końca; procesor zajęty w 100% nawet w spoczynku). Wybór części na /app przez BVH (`<Bvh firstHitOnly>`) zamiast sprawdzania każdego trójkąta przy ruchu myszy. Tekstura maty przeniesiona do warstwy świata: lot przesuwa tylko `transform`, bez przemalowania tła co klatkę. Modele same w sobie są lekkie (do 15 tys. trójkątów, tekstury do 2048 px WebP). (Max)

## 2026-12-05

1. Układ punktów i slugi wg README (Structure): landing, /main-journey, components, peripherals; `/` to alias /start. (Max)
2. Nawigacja scrollem i ↑↓ w obrębie kolumny, konfiguracja per punkt (`nav` w points.tsx); HUD z mapą stołu (powiększana po najechaniu, klikalna), podpowiedziami scrolla i osobnym przyciskiem do /app (decisions.md #1–#3). (Max)
3. Prototyp ekranów components/peripherals: opis, fakty, typy; drugi rząd dostępny z treści („Go deeper"). Zoom modelu na /app: pinch i +/−. (Max)
4. Wydajność 3D: scena renderuje tylko przy zmianie (`frameloop="demand"`), cień kontaktowy wypalany, DPR do 1.5×; modele kompresowane meshopt (`npm run models:optimize`), 5,8 MB → 1,6 MB. (Max)
5. Realistyczne modele z teksturami WebP (ścieżki pod maską, przelotki, opisy, naklejki, oznaczenia kości) i elementami SMD: RAM DDR4/DDR5, SSD M.2 (też w złożonym PC), SSD SATA, procesory (desktop, mobile, serwer, iGPU: oznaczenia na IHS, pola LGA), karta graficzna (backplate, osłona, śledź, złącze PCIe, naklejki wentylatorów). Wspólny kod `assets/blender/texlib.py`, rozmiary w `frontend/public/models/README.md`. (Max)
6. Ekrany komponentów i peryferiów pokazują model 3D każdego typu (karty typów, większy podgląd na /hdd): obrót przeciąganiem, kadr dopasowany do modelu, render tylko przy zmianie; three.js ładowany osobnym chunkiem. Oświetlenie wspólne z /app (`StudioLighting.tsx`). (Max)

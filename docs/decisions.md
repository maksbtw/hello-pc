# Decyzje

Aktualizacja: 2026-12-06 (Max)

## Nawigacja

1. Scroll steruje kamerą zamiast przycisków góra/środek/dół: w dół = głębiej, w górę = wyjście, tylko w obrębie bieżącej kolumny. Powód: strona bez scrolla irytuje typowego użytkownika, a scroll jest naturalnym gestem. (Max)
2. Scroll ani treść nie prowadzą w bok między kolumnami components/peripherals; zmiana części przez /app. Wyjątek: mapa (prawy górny róg), która po kliknięciu rozkłada się na sporą część ekranu i pozwala kliknąć dowolny punkt, jako świadomy skok, a nie przypadkowy przeskok. (Max)
3. Na /app kółko należy do stołu, więc model 3D zoomuje się pinchem lub przyciskami +/−. Powód: jednolite zachowanie scrolla na całej stronie ważniejsze niż zoom kółkiem. (Max)

## Scena 3D

4. /app to stół warsztatowy widziany z góry: komputer leży na boku na macie (otwartą stroną do góry), kamera patrzy z góry pod lekkim kątem i nie krąży, przeciąganie obraca komputer na stole. Jedno stałe światło (lewy górny róg ekranu) rzuca prawdziwe cienie na matę, więc przy obracaniu cień zostaje po tej samej stronie. Części nie wychodzą z komputera: kliknięta podświetla się na miejscu, a panel boczny pokazuje krótki opis i prowadzi do punktu części (typy w 3D do obracania). Powód: mata jest płaszczyzną widzianą z góry, więc scena musi na niej leżeć; orbitowanie kamerą i podnoszenie części rozbijało to wrażenie. Lampa nad /app usunięta. (Max)
5. Punkty części też są stołem: typy leżą obok siebie na macie (jedno płótno, to samo stałe światło i prawdziwe cienie co na /app), opisy leżą pod nimi jako tekst, bez szklanych okienek. Najechanie na część lub jej opis podnosi ją, przeciąganie obraca, odejście odkłada na miejsce. Części jednego punktu mają wspólną skalę (rozmiary się porównują), za małe są powiększane do czytelnego minimum. Powód: okienka z podglądem nie pasowały do stołu i wyglądały słabo. (Max)

## Styl

6. Logiczne bloki interfejsu przechodzą na styl kartki z hero: cyanotypowy papier na macie, biały ołówek (Architects Daughter + filtr kredy), taśma. Zaczynamy od mapy (wariant „plan ze strefami”). Mapa nie wisi nad stołem: każdy ekran ma własną kopię leżącą w tym samym rogu, więc przy locie jedzie razem z ekranem; pełna mapa to osobny ekran bez stałego miejsca na stole: kładzie się w najbliższej wolnej komórce obok bieżącego ekranu i kamera tam leci (URL ekranu + `?map`, więc Back zamyka). Sama minimapa i jej strzałki nawigacji są rysowane kredką wprost na macie (karteczka, klawisze, tektura i elektronika odpadły: za dużo przedmiotów lub zbyt techniczny wygląd); narysowany zagięty róg ramki podpowiada, że się otwiera. Animacje kartki nad ekranem (składanie na cztery, rolka po przekątnej) wyglądały słabo. Powód: szklane panele nie pasowały do stołu warsztatowego, kartka z hero tak; kartka leżąca na stole nie może unosić się nad nim. (Max)

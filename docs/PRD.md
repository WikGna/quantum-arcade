# PRD: Superposition Runner (v1)

> Nazwa robocza. Repo: `quantum-arcade`. Autorzy: Wiktor, Lena.
> Status: zaakceptowane po grillingu, 2026-12-11. Źródło prawdy dla vertical slices.

## 1. Problem i cel

Informatyka kwantowa jest zwykle tłumaczona wzorami i diagramami, przez co superpozycja, pomiar i interferencja pozostają abstrakcją. Chcemy gry arcade, w której gracz **sam jest kubitem**: zjawiska kwantowe są regułami ruchu, a nie wykładem.

**Cel (hybryda):** przede wszystkim ma być fajnie i „jeszcze raz”, ale każda mechanika jest wierna fizyce. Zrozumienie przychodzi przy okazji, bo optymalna gra wymaga intuicji kwantowej.

**Miara sukcesu v1:**

- Osoba znająca podstawy (jak Lena) po kilku runach świadomie używa HH i HZH, żeby przejść przez superpozycję bez rzutu monetą.
- Run trwa 1–5 minut, a restart to jeden tap.
- Gra działa płynnie (60 fps) na przeciętnym telefonie i na desktopie.

## 2. Odbiorcy

- Gracze znający podstawy obliczeń kwantowych, którzy chcą je „poczuć”.
- Laicy: tutorial ma wystarczyć do grania. Pełne zrozumienie nie jest wymagane do zabawy.
- Gra uruchamia się z linku (GitHub Pages), więc często na telefonie.

## 3. Zakres v1 (jam-size)

Jeden tryb: nieskończony run z high score. Jeden kubit, dwa tory, bramki X, H i Z.

### 3.1 Model kwantowy

- Stan statku to `|ψ⟩ = α|0⟩ + β|1⟩`, gdzie |α|² + |β|² = 1. Tor lewy to |0⟩, tor prawy to |1⟩.
- Silnik przechowuje amplitudy jako **liczby zespolone**, choć w v1 osiągalne są tylko rzeczywiste. Dzięki temu S i T da się dodać później bez przepisywania.
- Bramki działają jak prawdziwe macierze unitarne:
  - **X** (NOT) zamienia amplitudy torów.
  - **H** (Hadamard): |0⟩ → |+⟩, |1⟩ → |−⟩.
  - **Z** odwraca fazę |1⟩: β → −β.
- **Pomiar** w bazie obliczeniowej daje wynik 0 z P = |α|² i 1 z P = |β|². Stan kolapsuje do |0⟩ albo |1⟩.
- Wszystkie losowania idą przez **wstrzykiwany, seedowany RNG**. Silnik nigdy nie woła `Math.random()`.

### 3.2 Statek i sterowanie

| Akcja | Telefon                            | Klawiatura |
| ----- | ---------------------------------- | ---------- |
| X     | swipe w lewo lub w prawo           | ← / →      |
| H     | tap w lewej połowie dolnej strefy  | A lub J    |
| Z     | tap w prawej połowie dolnej strefy | D lub L    |
| Pauza | przycisk w rogu                    | Esc lub P  |

- Każda akcja działa natychmiast, bez rozróżniania tapu od przytrzymania.
- H ma krótki cooldown (≈0,5 s), który jest widoczny na HUD-zie.
- Gdy statek jest w superpozycji, X zamienia duchy miejscami (α ↔ β).

### 3.3 Wizualizacja stanu

- Gdy oba tory mają niezerową amplitudę, na każdym torze jest „duch” statku.
- **Jasność ducha** pokazuje prawdopodobieństwo |amplituda|².
- **Kolor ducha** pokazuje znak fazy: cyjan to +, magenta to −. Dodatkowo duch ma **symbol + lub −**, żeby fazę widziały też osoby z zaburzeniami widzenia barw.
- HUD pokazuje stan w notacji Diraca, np. `|ψ⟩ = 0.71|0⟩ − 0.71|1⟩`, oraz prawdopodobieństwa obu torów w procentach.

### 3.4 Przeszkody i obiekty na drodze

Nowe typy przeszkód wchodzą stopniowo, wraz z dystansem.

1. **Ściana (pomiar)** blokuje jeden tor. Kiedy statek do niej dojeżdża:
   - Jeśli statek jest w stanie bazowym, to po prostu albo przeżywa, albo obrywa.
   - Jeśli jest w superpozycji, następuje pomiar w bazie obliczeniowej. Wynik na torze bez ściany oznacza przeżycie, wynik na torze ze ścianą oznacza utratę życia. Stan po pomiarze to zmierzony stan bazowy.
   - Pomiarowi towarzyszy krótkie slow-mo (≈0,4 s) z komunikatem, np. „73% → SURVIVED” albo „27% → HIT”.
2. **Pole fazowe** leży na jednym torze i mnoży amplitudę tego toru przez −1. Na torze |1⟩ to dokładnie Z, na torze |0⟩ to Z z dokładnością do fazy globalnej. Nie szkodzi samo w sobie, ale psuje plan interferencji gracza.
3. **Detektor stanu** zajmuje oba tory i mierzy w **bazie X** (|+⟩ / |−⟩). Pokazuje, który wynik jest nagradzany, np. „|−⟩”. Trafiony wynik daje bonus punktowy, chybiony nie daje nic. Stan kolapsuje do |+⟩ albo |−⟩, czyli statek zostaje w superpozycji. Gracz, który przygotował dokładnie |−⟩, dostaje bonus z pewnością.
4. **Pickup życia** jest rzadki (≈co 1000 m) i daje maksymalnie do 3 żyć.

### 3.5 Koherencja (dekoherencja)

- Pasek koherencji ma ok. 4 s.
- Zużywa się, gdy statek jest w superpozycji, i regeneruje, gdy jest w stanie bazowym.
- Na wyższych poziomach trudności zużywa się szybciej.
- Kiedy dojdzie do zera, następuje **automatyczny pomiar** w bazie obliczeniowej. Sam pomiar nie zabiera życia, ale zeruje mnożnik bez bankowania.

### 3.6 Życia

- Gracz ma 3 życia. Po trafieniu dostaje ≈1,5 s nietykalności, a statek przejeżdża przez ścianę.
- Zero żyć oznacza game over.

### 3.7 Punktacja

- Dystans daje 1 punkt za metr, razy aktualny mnożnik.
- Mnożnik rośnie w superpozycji ×1 → ×2 → ×4, im dłużej statek w niej jest.
- **Idealna interferencja** to przejście z superpozycji do stanu bazowego **bramką**, nie pomiarem. Daje bonus i **bankuje** mnożnik, czyli punkty z mnożnikiem są zapisane na stałe, a mnożnik wraca do ×1.
- Pomiar (ściana albo dekoherencja) zeruje mnożnik bez bankowania.
- Detektor stanu daje bonus za trafiony wynik.
- High score zapisujemy w `localStorage`.

### 3.8 Trudność

- Prędkość rośnie z dystansem.
- Nowe typy obiektów wchodzą po kolei: najpierw ściany, potem pola fazowe, potem detektory.
- Generator przeszkód gwarantuje, że **każdy odcinek da się przejść deterministycznie** przy optymalnej grze. Losowość wolno zostawiać tylko jako konsekwencję decyzji gracza.

### 3.9 Tutorial

- Skryptowany odcinek, ok. 30 s, uruchamiany automatycznie przy pierwszej grze i dostępny później z menu.
- Kolejność: X i ściana → H i duchy → ściana w superpozycji (pomiar) → HH, czyli powrót (interferencja) → HZH, czyli zamiana toru.
- Uczy przez grę: krótkie podpowiedzi, bez ścian tekstu.

### 3.10 Ekrany

- **Tytułowy:** Play, Tutorial, Settings.
- **Gra:** HUD z wynikiem, mnożnikiem, życiami, koherencją, cooldownem H i |ψ⟩. Do tego pauza.
- **Game over:** wynik, rekord i „jeszcze raz” jednym tapem lub klawiszem.
- **Settings:** dźwięk on/off, reduce motion.

### 3.11 Oprawa

- Styl neon/synthwave: ciemne tło, glow, cząsteczki. Wszystko rysujemy kodem na Canvas 2D, bez plików graficznych.
- Orientacja pionowa. Na desktopie gra to kolumna na środku, a HUD stoi po bokach.
- **Reduce motion** wyłącza błyski i drgania ekranu.
- Dźwięki syntezujemy w WebAudio, bez plików: „wuuh” przy H, „klik” przy pomiarze, akord przy idealnej interferencji. Muzyka nie wchodzi do v1.
- Teksty w grze są po angielsku i trzymane w jednym module, żeby tłumaczenie na polski było łatwe po prototypie.

## 4. Wymagania niefunkcjonalne

- 60 fps na przeciętnym telefonie. Logika gry działa na **stałym kroku czasu**, niezależnie od fps.
- Działa w aktualnym Chrome, Safari (iOS) i Firefoksie.
- Brak backendu: statyczny build na GitHub Pages.
- Czas od otwarcia linku do grania: poniżej 3 s.

## 5. Architektura

```
src/
  quantum/   czysty TS, bez DOM: Complex, Qubit, bramki, pomiar (Z i X), RNG
  game/      czysty TS, bez DOM: run, tory, przeszkody, generator, punkty, koherencja, życia, tutorial
  render/    Canvas 2D: statek, duchy, przeszkody, efekty, HUD, ekrany
  input/     dotyk i klawiatura → akcje (X, H, Z, pauza)
  audio/     syntezowane efekty WebAudio
  i18n/      teksty UI
  main.ts    pętla gry: fixed timestep plus render
```

- `quantum/` i `game/` nie znają DOM. Komunikują się przez dane i zdarzenia, np. `measured`, `hit` czy `interference`, na które reaguje render i audio.
- Stack: Vite i TypeScript (strict).

## 6. Jakość i testy

- **Vitest** dla `quantum/` i `game/`. Testy muszą pokrywać:
  - tożsamości bramek: HH = I, HZH = X, XX = I, ZZ = I;
  - rozkład pomiaru na seedowanym RNG (statystycznie i deterministycznie);
  - zachowanie normy po każdej operacji;
  - pomiar w bazie X;
  - reguły ściany, pola fazowego, detektora, koherencji, mnożnika i bankowania.
- Render i input testujemy ręcznie.
- **CI (GitHub Actions) na każdym PR:** ESLint, Prettier (check), `tsc --noEmit`, Vitest.
- **Deploy:** po merge'u na `main` budujemy i publikujemy na GitHub Pages.

## 7. Sposób pracy

- Każdy vertical slice to jeden branch i jeden PR. Druga osoba robi review przed merge'em.
- `main` jest chroniony: merge tylko przez PR z zielonym CI i jednym approve. Ochronę włączamy, gdy CI już istnieje.
- Kod i teksty w grze są po angielsku. Dokumentacja projektowa jest po polsku.

## 8. Poza zakresem v1

- Bramki S, T i Y oraz fazy zespolone w rozgrywce.
- Dwa kubity (4 tory), CNOT, splątanie.
- Online leaderboard i daily challenge. Seedowany RNG już to umożliwia.
- Muzyka.
- Polska wersja językowa: zaraz po prototypie, nie w pierwszym slice.

## 9. Parametry do strojenia w prototypie

Wartości startowe, które zmienimy po testach:

| Parametr                                  | Start                      |
| ----------------------------------------- | -------------------------- |
| Cooldown H                                | 0,5 s                      |
| Pojemność koherencji                      | 4 s                        |
| Progi mnożnika (×2, ×4)                   | 1,5 s / 3 s w superpozycji |
| Slow-mo przy pomiarze                     | 0,4 s                      |
| Nietykalność po trafieniu                 | 1,5 s                      |
| Pickup życia                              | ≈co 1000 m                 |
| Dystans wejścia pól fazowych / detektorów | ≈500 m / ≈1200 m           |

## 10. Otwarte kwestie

- Ostateczna nazwa gry.
- Dokładna krzywa prędkości: ustalimy ją po pierwszym grywalnym slice.

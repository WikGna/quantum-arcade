# Vertical slices: Superposition Runner v1

> Pocięte z [PRD.md](PRD.md). Każdy slice to jeden branch i jeden PR. Po merge'u gra jest **grywalna i wdrożona na Pages**, czyli każdy slice przechodzi przez wszystkie warstwy: `quantum/` → `game/` → `render/` + `input/`.
> Kod w `quantum/` i `game/` piszemy test-first (Vitest).

## Mapa zależności

```
S1 Szkielet + tory
 └─ S2 Superpozycja (H)
     └─ S3 Ściany = pomiar + życia
         ├─ S4 Faza (Z)            ┐ można równolegle
         └─ S5 Punkty + koherencja ┘ (ty / Lena)
             └─ S6 Trudność: pola fazowe, detektory, pickupy   (wymaga S4 i S5)
                 ├─ S7 Tutorial                    ┐ można równolegle
                 └─ S8 Ekrany, ustawienia, oprawa  ┘
                     └─ S9 Wersja polska (po prototypie)
```

---

## S1 — Szkielet i tory

**Cel:** link na Pages otwiera pionową planszę, po której statek jedzie dwoma torami. Swipe albo strzałki przerzucają go między torami (X).

**Zakres:**

- Vite i TypeScript (strict), ESLint, Prettier, Vitest.
- GitHub Actions: na PR lint, format check, `tsc --noEmit` i testy; po merge'u na `main` build i deploy na Pages.
- `quantum/`: `Complex` i `Qubit` (α, β), bramka X, sprawdzanie normy.
- `game/`: pętla z fixed timestep, przewijanie drogi, statek mapowany ze stanu kubitu na tor.
- `render/`: canvas w orientacji pionowej, kolumna na środku desktopu, dwa tory, statek. Wystarczy surowy neon, bez efektów.
- `input/`: swipe i ←/→ wywołują akcję X.

**Kryteria akceptacji:**

- [ ] Testy: XX = I, X|0⟩ = |1⟩, norma się zachowuje.
- [ ] CI jest zielone na PR, a po merge'u gra działa pod `wikgna.github.io/quantum-arcade`.
- [ ] Na telefonie swipe przełącza tor bez opóźnienia, a na desktopie robią to strzałki.

**Po merge'u:** włączamy branch protection na `main` (PR, zielone CI, 1 approve).

---

## S2 — Superpozycja (H)

**Cel:** gracz wciska H i statek rozszczepia się na dwa duchy. Drugie H składa go z powrotem.

**Zakres:**

- `quantum/`: bramka H, prawdopodobieństwa torów.
- `game/`: cooldown H (0,5 s), stan „w superpozycji”.
- `render/`: duchy z jasnością odpowiadającą |amp|², HUD z `|ψ⟩ = …` i procentami torów, wskaźnik cooldownu.
- `input/`: lewa strefa dotyku, A i J wywołują H. X w superpozycji zamienia duchy miejscami.

**Kryteria akceptacji:**

- [ ] Testy: HH = I, H|0⟩ = |+⟩, H|1⟩ = |−⟩, X|+⟩ = |+⟩.
- [ ] HUD pokazuje stan zgodny z silnikiem.
- [ ] H podczas cooldownu nie działa, a gracz to widzi.

---

## S3 — Ściany = pomiar, życia, game over

**Cel:** prawdziwa rozgrywka. Ściany wymuszają pomiar, gracz traci życia i może zagrać jeszcze raz.

**Zakres:**

- `quantum/`: seedowany RNG (wstrzykiwany) i pomiar w bazie obliczeniowej.
- `game/`: generator ścian z gwarancją deterministycznie przejezdnej ścieżki, kolizja, pomiar przy ścianie, 3 życia, 1,5 s nietykalności, game over.
- `render/`: ściany, slow-mo 0,4 s z komunikatem `73% → SURVIVED` lub `HIT`, życia na HUD-zie, prosty ekran game over z wynikiem dystansu.
- `input/`: „jeszcze raz” jednym tapem lub klawiszem.

**Kryteria akceptacji:**

- [ ] Testy: pomiar na znanym seedzie daje znany wynik, rozkład na 10k próbach zgadza się z |amp|² (±2%), stan po pomiarze jest bazowy.
- [ ] Testy: generator nigdy nie tworzy odcinka nie do przejścia.
- [ ] Testy: trafienie odbiera życie, nietykalność działa, przy zerze żyć jest game over.
- [ ] Od game over do nowego runu: jedno dotknięcie.

---

## S4 — Faza (Z)

**Cel:** gracz widzi fazę i może jej użyć. HZH przenosi statek na drugi tor z pewnością.

**Zakres:**

- `quantum/`: bramka Z.
- `render/`: kolor ducha (cyjan dla +, magenta dla −) i symbol ±, HUD ze znakiem fazy.
- `input/`: prawa strefa dotyku, D i L wywołują Z.

**Kryteria akceptacji:**

- [ ] Testy: ZZ = I, HZH = X, Z|+⟩ = |−⟩.
- [ ] Fazę da się rozpoznać bez koloru (symbol ±).

---

## S5 — Punkty i koherencja

**Cel:** pętla ryzyka i nagrody. Siedzenie w superpozycji opłaca się, ale ma limit czasu.

**Zakres:**

- `game/`:
  - punkty za dystans;
  - mnożnik ×1/×2/×4 zależny od czasu w superpozycji;
  - wykrywanie **idealnej interferencji** (powrót do stanu bazowego bramką) z bonusem i bankowaniem;
  - zerowanie mnożnika przy pomiarze;
  - pasek koherencji (4 s, regeneracja w stanie bazowym), a po wyczerpaniu automatyczny pomiar.
- High score w `localStorage`.
- `render/`: wynik, mnożnik, pasek koherencji, komunikat „PERFECT INTERFERENCE”, rekord na game over.

**Kryteria akceptacji:**

- [ ] Testy: progi mnożnika, bankowanie wyłącznie przy wyjściu bramką, zerowanie przy ścianie i dekoherencji.
- [ ] Testy: koherencja się zużywa i regeneruje, a przy zerze następuje automatyczny pomiar bez utraty życia.
- [ ] Rekord przetrwa odświeżenie strony.

---

## S6 — Trudność: pola fazowe, detektory, pickupy

**Cel:** gra rośnie z dystansem i nagradza mistrzostwo.

**Zakres:**

- `quantum/`: pomiar w bazie X.
- `game/`:
  - rosnąca prędkość;
  - szybsze zużycie koherencji na wyższych poziomach;
  - **pola fazowe** (−1 na torze) od ok. 500 m;
  - **detektory stanu** (pomiar w bazie X, bonus za trafiony wynik) od ok. 1200 m;
  - pickup życia co ok. 1000 m (maksymalnie 3).
- Generator dalej gwarantuje deterministyczną ścieżkę, także z polami fazowymi.
- `render/`: wygląd pól, detektorów z oczekiwanym stanem i pickupów.

**Kryteria akceptacji:**

- [ ] Testy: pomiar w bazie X ma poprawne prawdopodobieństwa i stan po pomiarze, |−⟩ przez detektor |−⟩ zawsze daje bonus.
- [ ] Testy: pole fazowe na torze |0⟩ i |1⟩ zmienia właściwą amplitudę.
- [ ] Testy: nowe typy obiektów pojawiają się dopiero po swoich progach dystansu.

---

## S7 — Tutorial

**Cel:** nowa osoba w 30 s uczy się X, H, pomiaru, HH i HZH.

**Zakres:**

- `game/`: skryptowany odcinek z sekwencją X i ściana → H → ściana w superpozycji → HH → HZH. Krok się nie kończy, dopóki gracz nie wykona akcji.
- Tutorial uruchamia się automatycznie przy pierwszej grze (flaga w `localStorage`) i jest dostępny z menu.
- `render/`: krótkie podpowiedzi przy statku, bez ścian tekstu.

**Kryteria akceptacji:**

- [ ] Testy: skrypt przechodzi przez kroki tylko po właściwych akcjach.
- [ ] Ręcznie: Lena albo osoba z zewnątrz przechodzi tutorial bez dodatkowych wyjaśnień.

---

## S8 — Ekrany, ustawienia, oprawa

**Cel:** gra wygląda, brzmi i zachowuje się jak skończony produkt.

**Zakres:**

- Ekran tytułowy (Play, Tutorial, Settings), pauza (Esc lub P, przycisk na telefonie), dopracowany game over.
- Settings: dźwięk on/off, reduce motion. Ustawienia zapisane w `localStorage`.
- `audio/`: efekty syntezowane w WebAudio: H, pomiar, trafienie, idealna interferencja, game over.
- `render/`: glow, cząsteczki, kolaps przy pomiarze. Reduce motion wyłącza błyski i drgania.
- `i18n/`: wszystkie teksty UI przeniesione do jednego modułu (EN).

**Kryteria akceptacji:**

- [ ] 60 fps na przeciętnym telefonie przy pełnych efektach.
- [ ] Reduce motion faktycznie usuwa błyski i drgania.
- [ ] W kodzie UI nie ma tekstów zapisanych na sztywno poza `i18n/`.

---

## S9 — Wersja polska (po prototypie)

**Cel:** gra po polsku.

**Zakres:** tłumaczenia PL w `i18n/`, przełącznik języka w Settings, domyślny język z `navigator.language`.

**Kryteria akceptacji:**

- [ ] Wszystkie ekrany, podpowiedzi tutoriala i komunikaty są dostępne po polsku.

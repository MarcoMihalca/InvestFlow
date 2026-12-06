# Filtru Kalman vs. Transformata Wavelet în Analiza Seriilor Financiare (InvestFlow)

Acest document explică diferența dintre **Filtrul Kalman** și **Transformata Wavelet**, modul în care funcționează fiecare și cum au fost integrate concret în aplicația **InvestFlow** pentru curățarea zgomotului de piață și îmbunătățirea deciziilor de investiții / rebalansare.

---

## 1. De ce nu sunt suficiente doar mediile mobile clasice (`SMA` / `EMA`)?

Mediile mobile simple (`SMA 20`, `SMA 50`) și exponențiale (`EMA 12`, `EMA 26`) sunt utile, dar au două limitări cunoscute în finanțe cantitative:
- **Întârziere (Lag) ridicată:** `SMA 50` reacționează lent atunci când trendul se schimbă brusc.
- **Lipsă de adaptivitate la zgomot:** tratează la fel o piață liniștită și o piață cu volatilitate extremă.

Aici intervin **Filtrul Kalman** și **Transformata Wavelet**, două instrumente clasice din procesarea semnalelor aplicate cu succes pe serii de timp bursiere.

---

## 2. Filtrul Kalman (*Kalman Filter*) — „GPS-ul adaptiv în timp real”

### Cum funcționează
Filtrul Kalman este un estimator **recursiv, cauzal (online)** — lucrează zi cu zi, fără să aibă nevoie de date din viitor. La fiecare nouă cotație $z_t$ execută doi pași:

1. **Predicție (*Predict*):** estimează starea curentă (prețul „adevărat” fără zgomot) și incertitudinea (covarianța erorii):
   $$\hat{x}_{t|t-1} = \hat{x}_{t-1}, \qquad P_{t|t-1} = P_{t-1} + Q$$
2. **Corecție (*Update*):** calculează **câștigul Kalman** (*Kalman Gain*) $K_t$ și combină predicția cu prețul real observat $z_t$:
   $$K_t = \frac{P_{t|t-1}}{P_{t|t-1} + R}, \qquad \hat{x}_t = \hat{x}_{t|t-1} + K_t (z_t - \hat{x}_{t|t-1}), \qquad P_t = (1 - K_t) P_{t|t-1}$$

Unde:
- $Q$ = **zgomotul de proces** (*process noise*) — cât de mult se poate schimba trendul real de la o zi la alta;
- $R$ = **zgomotul de măsurare** (*measurement noise*) — cât de „zgomotoasă” / volatilă este piața (estimat adaptiv din varianța recentă a prețului).

### Avantaje & limitări
- **Avantaj major:** funcționează **100% în timp real** (nu folosește date din viitor, deci nu are *look-ahead bias*) și oferă un **lag mult mai mic** decât `SMA 20/50`.
- **Limitare:** presupune un model local de evoluție (nu descompune explicit seria în mai multe frecvențe/cicluri separate).

---

## 3. Transformata Wavelet (*Discrete Wavelet Transform — DWT*) — „Egalizatorul audio al graficului”

### Cum funcționează
Transformata Wavelet descompune seria de prețuri simultan în **timp și frecvență** (analiză multi-rezoluție), separând semnalul pe mai multe scări:
- **Coeficienți de detaliu ($D_1, D_2, \dots$):** oscilațiile rapide / **zgomotul zilnic** (1–4 zile);
- **Coeficienți de aproximare ($A_L$):** **trendul curat** pe termen mediu/lung.

Pentru **Wavelet Denoising** (curățarea zgomotului) în InvestFlow folosim **DWT multi-nivel (Haar)** cu **Soft Thresholding (VisuShrink / Donoho-Johnstone)**:
1. Descompunem seria de prețuri pe mai multe niveluri (ex. 3 niveluri);
2. Estimăm nivelul de zgomot $\sigma$ din coeficienții de cel mai fin detaliu ($D_1$) folosind estimatorul robust MAD: $\sigma = \frac{\text{median}(|D_1|)}{0.6745}$;
3. Aplicăm pragul universal $\lambda = \sigma \sqrt{2 \ln N}$ prin *soft thresholding*: coeficienții mici (zgomot) sunt reduși la `0`, iar șocurile reale (coeficienți mari) sunt păstrate;
4. Reconstruim seria curățată (*Inverse DWT*).

### Avantaje & limitări
- **Avantaj major:** curăță zgomotul zilnic **păstrând momentele bruște de schimbare** (crize, breakout-uri, gap-uri), spre deosebire de o medie mobilă care „întinde” și întârzie orice salt.
- **Limitare:** varianta clasică DWT operează pe întreaga fereastră vizibilă (utilă pentru analiză istorică și vizualizare curată; pentru semnale strict live se combină cu Filtrul Kalman).

---

## 4. Comparație directă

| Criteriu | Filtru Kalman | Transformata Wavelet (DWT Denoising) |
| :--- | :--- | :--- |
| **Mod de calcul** | Recursiv, pas cu pas (în timp real) | Multi-rezoluție (pe benzi de frecvență/scări) |
| **Cauzal (fără viitor)?** | **Da** (ideal pentru semnale live) | Pe fereastră (excelent pentru analiză istorică / denoising) |
| **Lag față de `SMA 20/50`** | **Foarte mic** | Aproape zero pe trendul istoric |
| **Ce evidențiază** | Trendul adaptiv estimat + deviația față de starea reală | Semnalul curățat de zgomot, păstrând șocurile bruște |
| **Rol în InvestFlow** | Urmărire rapidă de trend & filtru pentru semnale de rebalansare | Curățare vizuală a graficului & analiză multi-orizont |

---

## 5. Integrarea în InvestFlow

Ambii indicatori sunt integrați direct în aplicație (`client/src/utils/indicators.ts`) și pot fi activați instant din meniul rapid **`/` (Indicatori)**:

- **`Kalman Filter`** (linie verde-lime `#22c55e`) — estimator adaptiv 1D în timp real, cu varianță de măsurare calibrată automat pe volatilitatea seriei (`computeKalmanFilter`).
- **`Wavelet Denoised`** (linie portocaliu-coral `#f97316`) — descompunere Haar multi-nivel (3 niveluri) cu *Universal Soft Thresholding* (`computeWaveletDenoising`).
- **Preset rapid în meniul `/`:** **`Quant (Kalman + Wavelet)`** — activează instant ambii indicatori pentru a-i compara vizual direct peste curba de preț (și eventual alături de `SMA 20`).

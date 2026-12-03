# Drošības un izturības testi: Parabolas darbnīca

Sagatavoja Claude 2026. gada 3. decembrī pēc Ginta lūguma. Statuss: informatīvs. Ziņojums nedod atļauju mainīt `main` zaru.

- Pārbaudītā versija: `main` commit `79ea6fd`. `index.html` kopš izvērtējuma (`d3fc51c`) nav mainīts, pievienota `matricu-darbnica/index.html`.
- Zars: `claude/drosibas-tests-20261203`. Tajā ir tikai mape `security-tests/`, lapu kods nav mainīts.
- Testi: `security-tests/run_attacks.py`, neapstrādātie rezultāti: `security-tests/results/results.json`.

## Secinājums

Parasta lietotāja ievadei nevienā vietā neizdevās ne izpildīt injicētu kodu, ne salauzt lapu. Parabolas darbnīca visus uzbrukumus apturēja jau pirmajā slānī: ievadītais teksts nekad nenonāca HTML formā. Pat imitētas injekcijas gadījumā CSP apturēja visus 12 mēģinājumus.

Atrasti pieci vāji punkti. Būtiskākais ir Z1: Matricu darbnīcai nav CSP, bet tā atrodas tajā pašā izcelsmē, kur glabājas skolēnu pieraksti. Pārējie četri ir zemas nozīmes, un tos var izraisīt tikai ar izstrādātāja rīkiem savā pārlūkā vai ar svešu lapu, kas ielādē darbnīcu rāmī.

## Kā testēts

- Lapas darbinātas lokāli Chrome bez ekrāna (Playwright) imitētā adresē `https://gintskalns.github.io/parabolas-darbnica/`, lai darbotos arī statistikas kods.
- Visi tīkla pieprasījumi tika pārtverti. 874 Umami pieprasījumi un visi “uzbrucēja” pieprasījumi uz `evil.example` neatstāja datoru.
- Ievade tika iestatīta tieši caur DOM, apejot `maxlength`, kā to darītu uzbrucējs ar izstrādātāja rīkiem. Tas ir stingrāk nekā parasta rakstīšana.
- Katrā solī tika pārbaudīts: vai kods izpildījās (`window.__xss`), vai DOM parādījās jauni bīstami elementi vai `on*` atribūti, vai bija CSP pārkāpumi, vai tika piesārņots `Object.prototype`, vai lapā radās JavaScript kļūdas.

## Rezultāti

| Uzbrukums | Apjoms | Rezultāts |
|---|---|---|
| A. Injekcija vingrinājuma laukos (atbilde, pieraksti, D, virsotne) | 46 ievades × 3 režīmi = 138 gadījumi. Katrā: pārbaude, saglabāšana, pārlāde, atvēršana no “Mani risinājumi” | 0 izpildes, 0 bīstamu elementu, 0 CSP pārkāpumu. Lēnākā pārbaude 34 ms |
| B. Injekcija izpētes laukos (formula, k) | 46 ievades | 0 |
| C. Injekcija adresē (`?analytics=`, `#`, 100 000 rakstzīmju adrese) | 7 adreses | 0 |
| D. Viltoti dati pārlūka krātuvē | 19 gadījumi: XSS pierakstos un papildlaukos, `__proto__` un `constructor` piesārņošana, nepareizi tipi, `1e999`, viltots statuss “Pareizi!”, nederīgs JSON, 14 000 līmeņu ligzdojums, nederīgi ID, 250 ieraksti, pilna krātuve | 0 izpildes, 0 kļūdu, lapa pēc katra gadījuma strādā. Viltotais “Pareizi!” tiek noraidīts, jo statuss tiek pārrēķināts. Rāda ne vairāk kā 200 ierakstu. Pilnas krātuves gadījumā lapa godīgi brīdina “Neizdevās saglabāt pārlūkā…” |
| E. Pārslodze | 10 ekstrēmas formulas, 18 koeficientu ekstrēmi (`1e308`, `1e-320`, `0`, 30 ciparu skaitlis), 2009 tuvināšanas un pārvietošanas klikšķi, 150 režīmu pārslēgšanas ar animācijām, atbilde ar 1 000 000 cipariem | 0 kļūdu, nekur neparādās `NaN` vai `Infinity`. Viena lēna vieta (Z4) |
| F. Fuzzing parseriem un atbilžu pārbaudei | 162 278 izsaukumi 8 funkcijām (nejauši un strukturēti ievadi) un 16 mutācijas ap pareizo atbildi katram uzdevumam ar saknēm no 1600 ģenerētiem | 0 negaidītu izņēmumu, lēnākais izsaukums 0,9 ms, 0 nepareizi pieņemtu atbilžu |
| G. Ja injekcija tomēr notiktu (CSP pārbaude) | 12 imitēti mēģinājumi: `onerror`, iekšējs skripts, `javascript:` saite, `srcdoc`, ārējs CSS, CSS fona attēls, `<base>`, forma, `fetch`, `sendBeacon`, attēla pikselis, Worker. Atsevišķi `eval` un `new Function` | Parabolas lapā: 0 izpildes, 0 pieprasījumu uz svešu serveri, `eval` un `new Function` bloķēti. Matricu lapā: kods izpildās, visi 7 pieprasījumi uz svešu serveri aiziet (Z1) |
| H. Ielāde svešā rāmī | 1 | Ielādējas (Z3) |
| I. Kopīgā izcelsme | 1 | Matricu lapa nolasa Parabolas darbnīcas pierakstus (Z2) |
| J. Statistikas saturs | 874 Umami pieprasījumi visos testos | 0 pieprasījumu ar skolēna tekstu vai injekcijas virkni |

## Atradumi

### Z1: Matricu darbnīcai nav CSP

**Prioritāte:** vidēja (aizsardzības slānis, lēts labojums).

Matricu darbnīca šobrīd ir droša: tā raksta tikai caur `textContent`, nelasa adresi un krātuvi. Bet tai nav CSP, un G tests parādīja, ka bez CSP injicēts kods izpildās un sūta datus uz svešu serveri. Lapa atrodas tajā pašā izcelsmē kā Parabolas darbnīca, tāpēc nākotnes kļūda Matricu lapā ļautu nolasīt un aizsūtīt skolēnu pierakstus no Parabolas darbnīcas (I tests to apstiprināja).

**Ieteikums.** Pievienot tādu pašu CSP kā Parabolas darbnīcā: `default-src 'none'; script-src 'sha256-…'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'`. Paplašināt `tools/check_csp.py`, lai tas pārbauda visas publicētās lapas.

**Pieņemšanas kritērijs.** `run_attacks.py` G testā Matricu lapai: 0 izpildes un 0 pieprasījumu uz `evil.example`.

### Z2: visiem `gintskalns.github.io` projektiem ir viena izcelsme

**Prioritāte:** informatīva.

Katrs GitHub Pages projekts zem konta adreses (`gintskalns.github.io/<repo>/`) dala vienu pārlūka krātuvi un vienu izcelsmi. Kļūda jebkurā citā publicētā projektā ļautu nolasīt Parabolas darbnīcas pierakstus. Kuri citi repozitoriji ir publicēti, nevarēju pārbaudīt, jo GitHub Pages API šajā sesijā nebija pieejams.

**Ieteikums.** Katrai publicētai lapai turēt CSP un neizmantot `innerHTML`. Ilgtermiņā mācību lapām var izmantot atsevišķu domēnu vai apakšdomēnu, kas dod atsevišķu izcelsmi.

### Z3: lapu var ielādēt svešā rāmī

**Prioritāte:** zema.

Ar CSP `meta` elementā nevar iestatīt `frame-ancestors`, un GitHub Pages neļauj iestatīt `X-Frame-Options` galveni. Svešs serveris var parādīt darbnīcu savā lapā vai mēģināt pievilt klikšķim. Lapā nav darbību ar nopietnām sekām, un datu dzēšana prasa apstiprinājumu.

**Ieteikums.** Šobrīd neko nedarīt. Ja vajag, pāriet uz hostingu ar galvenēm (piemēram, Cloudflare Pages vai Netlify ar `_headers` failu).

### Z4: formulas parsētājs palēninās kvadrātiski uz garām atstarpju virknēm

**Prioritāte:** zema.

Regulārā izteiksme `readPolynomial` funkcijā (`index.html` 848. rindā) satur divus blakus `\s*` ar neobligātu grupu starp tiem. Atstarpju virknei ar nederīgu beigu rakstzīmi laiks aug kvadrātiski:

| Garums | Laiks |
|---|---|
| 512 (lauka `maxlength`) | 1 ms |
| 20 000 | 160 ms |
| 80 000 | 2,5 s |
| 100 000 | 3,9 s |

Ar `maxlength="512"` lietotājs to nevar izraisīt. Apejot ierobežojumu ar izstrādātāja rīkiem, uzbrucējs iesaldē tikai savu cilni. Formula netiek saglabāta un netiek lasīta no adreses.

**Ieteikums.** Formulas iesniegšanā noraidīt `expression.length > 512` pirms parsēšanas vai pirms regulārās izteiksmes sapludināt atstarpes (`replace(/\s+/g, ' ')`).

**Pieņemšanas kritērijs.** 100 000 atstarpju virkne tiek apstrādāta ātrāk par 50 ms.

### Z5: pārāk garus tekstus lapa saglabā, bet pēc pārlādes tie pazūd

**Prioritāte:** zema.

Apejot `maxlength`, 1 000 000 rakstzīmju pieraksts tiek ierakstīts krātuvē (2,4 MB), bet pēc pārlādes `readRecord` to noraida (robeža 4000), un ieraksts pazūd bez paziņojuma. Tas arī aizņem kopīgās izcelsmes krātuves kvotu. Parasts lietotājs to nevar izraisīt.

**Ieteikums.** Pirms saglabāšanas pārbaudīt tos pašus garumus, ko pārbauda `readRecord`.

### Novērojums: paslēptas sadaļas apstrādātājs

Ja hiperbolas režīmā ar izstrādātāja rīkiem atver paslēpto “Virsotne” sadaļu, `vertexSolution` apstrādātājs met `TypeError`, jo `decimalVertex` saņem punktu, nevis parabolu. Lietotājs paslēpto sadaļu atvērt nevar, tāpēc tā nav kļūda praksē.

## Ko testi nepārbauda

- Publicēto GitHub Pages lapu, GitHub konta un repozitorija iestatījumus (2FA, zaru aizsardzība).
- Firefox un Safari, īstus telefonus.
- Īsto Umami uzvedību: visi pieprasījumi tika pārtverti.
- Uzbrukumus pašam GitHub vai lietotāja datoram.

## Kā palaist atkārtoti

```
python3 -m pip install playwright
python3 -m playwright install chromium   # vai norādīt esošu Chrome ar --chrome
python3 security-tests/run_attacks.py --chrome "$(which google-chrome)"
```

Viens tests: `--only practice`, `--only storage`, `--only stress`, `--only fuzz`, `--only csp`. Pilns komplekts ilgst apmēram 1,5 minūtes.

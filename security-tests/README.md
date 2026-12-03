# security-tests

Uzbrukumu un izturības testi Parabolas darbnīcai un Matricu darbnīcai. Testi darbina lokālo lapu kopiju Chrome bez ekrāna un pārtver visus tīkla pieprasījumus, tāpēc nekas nenonāk publicētajā lapā vai Umami.

- `run_attacks.py`: testu komplekts (injekcijas laukos un adresē, viltoti krātuves dati, pārslodze, fuzzing, CSP pārbaude, rāmēšana, kopīgā izcelsme, statistikas saturs).
- `REPORT.md`: rezultāti un atradumi.
- `results/results.json`: pēdējā palaišanas neapstrādātie rezultāti.

Palaišana no repozitorija saknes:

```
python3 -m pip install playwright
python3 -m playwright install chromium
python3 security-tests/run_attacks.py --chrome "$(which google-chrome)"
```

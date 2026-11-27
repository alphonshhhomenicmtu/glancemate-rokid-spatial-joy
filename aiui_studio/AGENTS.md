# GlanceMate 镜译通

Travel HUD for Rokid glasses. Three jobs, nothing else:

- Translate a menu line and show the CNY price.
- Split a receipt across people, including tax and tip.
- Stop an order when the dish text hits peanut, shellfish, gluten, pork, or dairy.

The glasses page only renders the lines returned by `POST /api/aiui/skill`. It does not invent a price or clear an allergen. Offline rates live in `src/fx_and_allergen.py`. Do not put API keys in this folder.

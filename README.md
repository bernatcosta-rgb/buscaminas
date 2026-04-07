# 💣 Buscaminas

Un Buscaminas clásico con diseño moderno —glassmorphism, animaciones suaves y soporte táctil— construido en HTML / CSS / JavaScript puro.

🎮 **Demo en vivo:** `https://<tu-usuario>.github.io/buscaminas`

---

## Características

- **3 dificultades** predefinidas: Principiante, Intermedio, Experto
- **Modo personalizado**: elige filas, columnas y número de minas
- **Primera pulsación siempre segura**: las minas se colocan *después* del primer clic, evitando la celda elegida y sus vecinas
- **Revelado en cascada** animado con stagger
- **Banderas y signos de interrogación** (clic derecho o pulsación larga en móvil)
- **Temporizador** y contador de minas
- **Responsive** — funciona en escritorio, tablet y móvil
- **Vibración** en móvil al plantar bandera (si el dispositivo lo soporta)
- Sin base de datos · Sin registro · Sin servidor

## Controles

| Acción | Escritorio | Móvil |
|---|---|---|
| Revelar celda | Clic izquierdo | Tap |
| Bandera / Interrogación | Clic derecho | Pulsación larga (500 ms) |
| Reiniciar | Botón 😊 | Botón 😊 |
| Teclado | `Enter`/`Space` revelar, `F` bandera | — |

---

## Despliegue en GitHub Pages

### Opción A — GitHub Actions (automático)

1. Sube el repositorio a GitHub:
   ```bash
   git init
   git add .
   git commit -m "feat: buscaminas inicial"
   git remote add origin https://github.com/<usuario>/buscaminas.git
   git push -u origin main
   ```
2. En tu repositorio → **Settings → Pages → Source**: elige **GitHub Actions**.
3. El workflow `.github/workflows/deploy.yml` se ejecutará automáticamente en cada push a `main`.

### Opción B — Branch `gh-pages` (manual)

```bash
git checkout --orphan gh-pages
git add .
git commit -m "deploy"
git push origin gh-pages
```
Luego en Settings → Pages → Source → Branch: `gh-pages` / `/ (root)`.

---

## Estructura del proyecto

```
buscaminas/
├── index.html          # Estructura del juego
├── style.css           # Estilos (glassmorphism, animaciones, responsive)
├── game.js             # Lógica del juego
├── .github/
│   └── workflows/
│       └── deploy.yml  # CI/CD → GitHub Pages
└── README.md
```

## Licencia

MIT

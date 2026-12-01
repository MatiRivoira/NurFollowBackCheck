<div align="center">

<img src="icons/icono.png" width="128" alt="NUR FBC">

# Nur Follow Back Check

**Detectá quién no te sigue de vuelta en Instagram, directo desde tu navegador.**
Sin servidores, sin contraseñas y sin enviar datos a ningún lado.

![Chrome](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)
![Chromium](https://img.shields.io/badge/Chromium-Edge%20%7C%20Brave%20%7C%20Opera-2C2C2C?logo=googlechrome&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6-F7DF1E?logo=javascript&logoColor=black)
![Idioma](https://img.shields.io/badge/idioma-espa%C3%B1ol%20%7C%20ingl%C3%A9s-success)

</div>

---

NUR FBC es una extensión de Chrome (Manifest V3) que lee tus listas de seguidores y seguidos desde la propia página de Instagram, las compara y te muestra quién no te sigue de vuelta. Todo ocurre en tu navegador.

---

## Características

- **Escaneo automático:** abrís la lista de seguidores o seguidos y la extensión hace el scroll por vos hasta cargar todos los perfiles.
- **Comparación inmediata:** muestra quién seguís pero no te sigue de vuelta.
- **Control de integridad:** compara lo escaneado contra los totales del perfil y te avisa si faltan usuarios (por ejemplo, `Seguidores incompletos (950/1129)`), para evitar falsos positivos.
- **Excluir verificados:** un interruptor oculta las cuentas verificadas de los resultados. La preferencia se guarda.
- **Lista de amigos:** con **✕ Excluir** sacás de forma permanente a quien no querés ver en los resultados. **Resetear amigos** vacía esa lista.
- **Abrir todos los perfiles:** abre los resultados en pestañas nuevas (con confirmación si son más de 20).
- **Privacidad total:** los datos se guardan únicamente en `chrome.storage.local`, en tu equipo.
- **Interfaz en español e inglés:** la detección de listas y totales funciona con Instagram en ambos idiomas.

---

## Instalación

La extensión no está en la Chrome Web Store, así que se instala en modo desarrollador.

1. Descargá el repositorio (`Code` → `Download ZIP`) y descomprimilo, o clonalo:
   ```bash
   git clone https://github.com/MatiRivoira/ig-follow-back-check.git
   ```
2. Abrí `chrome://extensions` (o `edge://extensions`, `brave://extensions`).
3. Activá **Modo desarrollador** (arriba a la derecha).
4. Tocá **Cargar descomprimida** y elegí la carpeta del proyecto, la que contiene `manifest.json`.
5. Fijá la extensión en la barra del navegador con el ícono del rompecabezas.

Funciona en navegadores basados en Chromium (Chrome, Edge, Brave, Opera).

---

## Cómo se usa

1. Entrá a [instagram.com](https://www.instagram.com), iniciá sesión y abrí **tu perfil**.
2. Tocá **Seguidores** para abrir la lista. Con la lista abierta, hacé clic en el ícono de la extensión y presioná **Escanear**. Esperá a que diga *Escaneo completo*.
3. Cerrá la lista, tocá **Seguidos** y volvé a presionar **Escanear**.
4. Presioná **Comparar**. Vas a ver la lista de quienes no te siguen de vuelta.

> El popup debe abrirse con la lista de Instagram visible. Mientras escanea, no cierres la pestaña ni cambies de ventana.

### Resultados

| Acción | Qué hace |
|---|---|
| **Escanear** | Lee la lista abierta (seguidores o seguidos) y la guarda localmente. |
| **Comparar** | Cruza ambas listas y muestra quién no te sigue de vuelta. |
| **Excluir verificados: ON/OFF** | Oculta o muestra cuentas verificadas. |
| **✕ Excluir** | Agrega ese usuario a tu lista de amigos y lo oculta de los resultados. |
| **Resetear amigos** | Vacía la lista de usuarios excluidos manualmente. |
| **Abrir todos los perfiles** | Abre cada resultado en una pestaña nueva. |

---

## Cómo funciona

El proyecto está dividido en dos partes que se comunican con mensajes de `chrome.runtime`:

```
popup.js  ──── SCRAPE / GET_TOTALS ───▶  content.js
          ◀─── SCRAPE_START / PROGRESS / DONE / ERROR ───
```

1. **`content.js`** vive dentro de la página de Instagram. Al recibir `SCRAPE`:
   - Detecta si la lista abierta es de *seguidores* o *seguidos* leyendo el título del modal.
   - Encuentra el contenedor que realmente scrollea subiendo desde las filas de usuario.
   - Hace scroll hasta que no aparezcan usuarios nuevos (con más paciencia mientras el spinner de carga sigue visible).
   - Extrae el nombre de usuario del `href` de cada fila y detecta la insignia de verificado.
   - Guarda el resultado en `chrome.storage.local`.
2. **`popup.js`** muestra el progreso, compara las listas, aplica los filtros y dibuja los resultados.

### Diseño resistente a cambios

Instagram usa clases CSS ofuscadas (`x1i10hfl`, `_a6hd`, etc.) que cambian con frecuencia. Por eso el código **no depende de ellas**: identifica los elementos por su texto, por la estructura del documento, por atributos estables (`href`, `aria-label`, `role`) y por estilos calculados (`overflow`).

---

## Estructura del proyecto

```
ig-follow-back-check/
├── manifest.json     # Configuración de la extensión (MV3)
├── content.js        # Lectura y scroll de las listas en Instagram
├── popup.html        # Estructura de la interfaz
├── popup.css         # Estilos
├── popup.js          # Lógica de comparación, filtros y resultados
└── icons/            # Íconos 16, 32, 48 y 128 px (y icono.png para este README)
```

### Permisos

| Permiso | Para qué se usa |
|---|---|
| `storage` | Guardar las listas escaneadas y tus preferencias localmente. |
| `activeTab` | Comunicarse con la pestaña activa de Instagram. |
| `scripting` | Inyección de scripts en la página. |
| `https://www.instagram.com/*` | Ejecutar `content.js` solo en Instagram. |

---

## Solución de problemas

**`Could not establish connection. Receiving end does not exist`**
La pestaña de Instagram se abrió antes de instalar o recargar la extensión. Presioná `F5` en Instagram.

**`❌ Abrí Seguidores o Seguidos primero`**
El escaneo necesita la lista visible. Abrila desde tu perfil y volvé a escanear.

**`❌ No se pudo detectar Seguidores / Seguidos`**
El título del modal no coincide con lo esperado. Revisá `detectType` en `content.js`.

**El escaneo no baja o se corta antes de tiempo**
Instagram a veces tarda en cargar o limita las cargas. Esperá unos minutos y volvé a escanear. Si aparecen advertencias de *incompletos*, repetí el escaneo antes de comparar.

**Aparecen usuarios que sí te siguen**
Casi siempre se debe a un escaneo incompleto. Mirá las advertencias de la barra de estado y volvé a escanear.

---

## Mantenimiento: si Instagram cambia

Cuando Instagram actualiza su interfaz, estas son las funciones de `content.js` que pueden necesitar ajustes:

| Función | Responsabilidad | Se rompe si… |
|---|---|---|
| `detectType` | Reconoce si el modal es de seguidores o seguidos | cambia el título o el idioma del modal |
| `findScrollContainer` / `scrollList` | Localiza y desplaza la lista | cambia la estructura de contenedores del modal |
| `getInstagramTotals` | Lee las cantidades del perfil | cambia el texto o el formato de los contadores |
| `findRow` / `isVerified` | Ubica la fila de cada usuario y su insignia | cambia el marcado de la fila o de la insignia |

Para diagnosticar, abrí las herramientas de desarrollo (`F12`) en Instagram y revisá la consola, o inspeccioná el HTML del modal.

---

## Limitaciones

- Instagram solo carga una parte de las listas a medida que se hace scroll; en cuentas muy grandes el escaneo puede tardar o quedar incompleto.
- Los resultados dependen de la estructura actual de la página de Instagram, que puede cambiar sin aviso.

---

## Aviso legal

Este proyecto es independiente y **no está afiliado, asociado ni respaldado por Instagram ni por Meta**. Automatizar acciones sobre la plataforma puede ir en contra de sus términos de uso y, con un uso intensivo, podría provocar avisos de comportamiento automatizado en tu cuenta. Usalo con moderación y bajo tu propia responsabilidad.

---

<div align="center">

Hecho por [@MatiRivoira](https://github.com/MatiRivoira)

</div>

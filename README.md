<div align="center">

<a href="https://pablo2611.github.io/model-3/"><img src="docs/img/portada.jpg" alt="Model 3 en 3D: el coche visto desde arriba bajo su nombre en letras rojas" width="100%"></a>

# Model 3 en 3D

**Ponle nombre, ábrelo, cárgalo y condúcelo sin salir del navegador.**

Un Tesla Model 3 Standard Range Plus modelado en Blender y recorrido en tiempo real, desde la batería hasta la carretera.

**[Abrir la experiencia ↗](https://pablo2611.github.io/model-3/)**

[![Publicación](https://github.com/pablo2611/model-3/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/pablo2611/model-3/actions/workflows/pages.yml)
![Three.js](https://img.shields.io/badge/Three.js-3D-161616?logo=threedotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-estricto-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)
![Blender](https://img.shields.io/badge/Blender-modelado-e87d0d?logo=blender&logoColor=white)

[Guía del recorrido](docs/GUIA.md) · [Arquitectura](docs/ARQUITECTURA.md) · [Fuentes y créditos](docs/FUENTES.md)

</div>

> Proyecto personal e independiente, sin relación con Tesla, Inc. Tesla y Model 3 son marcas de sus propietarios.

## Qué puedes explorar

- **Tu coche:** cinco pinturas, tu nombre en la matrícula y en la pantalla, y puertas, frunk, maletero y luces que se abren y encienden.
- **La batería por dentro:** dónde va, cómo se reparten sus 2.976 celdas y cómo llega la energía al motor trasero.
- **Autonomía:** elige cuánto conduces al día y mira cuándo toca enchufar.
- **Carga:** enchufe, cargador de casa o Supercharger, con diez estaciones de España y Colombia.
- **Llave y arranque:** la tarjeta en el pilar, el freno, la palanca y la salida de la plaza.
- **Conducción:** ciudad con lluvia, bosque, costa o desierto, con tráfico, peatones y semáforos.
- **Cámaras:** lo que ve cada una de las ocho y lo que reconoce a su alrededor.
- **Aceleración:** de 0 a 100 km/h en 5,6 segundos, manteniendo pulsado un botón.

La [guía del recorrido](docs/GUIA.md) explica cada parte y sus controles.

## Capturas

<table>
<tr>
<td width="50%"><img src="docs/img/interior.jpg" alt="Interior del coche conduciendo por la ciudad con lluvia"><br><b>Interior</b> · ciudad con lluvia</td>
<td width="50%"><img src="docs/img/camaras.jpg" alt="Vista de las cámaras con coches y motos señalados y su distancia"><br><b>Cámaras</b> · tráfico y distancias</td>
</tr>
<tr>
<td><img src="docs/img/carga.jpg" alt="El coche cargando en una estación de noche"><br><b>Carga</b> · Supercharger</td>
<td><img src="docs/img/bateria.jpg" alt="Celdas de la batería vistas a través de la carrocería"><br><b>Batería</b> · celdas y refrigeración</td>
</tr>
<tr>
<td><img src="docs/img/nombre.jpg" alt="Zaga del coche con el nombre elegido en la matrícula"><br><b>Tu nombre</b> · en la matrícula</td>
<td><img src="docs/img/aceleracion.jpg" alt="El coche en la calle, listo para acelerar"><br><b>Aceleración</b> · de 0 a 100</td>
</tr>
</table>

<div align="center">
<img src="docs/img/movil.jpg" alt="La experiencia en un móvil: interior y final" width="420">
</div>

## Rendimiento

Al abrir, la página mide la gráfica del equipo y elige calidad alta, media o baja. Durante el recorrido ajusta la nitidez, los reflejos y las sombras para mantener el movimiento parejo. La firma de entrada termina cuando todas las escenas están listas, y si falla una descarga se vuelve a pedir.

Se puede forzar un perfil con `?perfil=alta`, `?perfil=media` o `?perfil=baja`. Necesita un navegador con WebGL 2; si no está disponible, se muestran los textos y las imágenes sin 3D.

## Ejecutar en local

Node.js 22 recomendado.

```sh
npm ci
npm run dev
```

Abre la dirección que aparece en la terminal, normalmente `http://localhost:5173`.

## Verificar

```sh
npm run test:cabin   # modelos, imágenes y sonidos completos
npm run build        # TypeScript y compilación en dist/
npm run preview
```

## Publicación

Cada cambio en `main` se comprueba, se compila y se publica en GitHub Pages mediante [GitHub Actions](.github/workflows/pages.yml). El sitio es estático: no usa claves, base de datos ni servidor propio.

## Documentación

| Documento | Contenido |
| --- | --- |
| [Guía del recorrido](docs/GUIA.md) | Qué hay en cada sección y cómo se maneja |
| [Arquitectura](docs/ARQUITECTURA.md) | Carpetas, módulos, calidad automática y formatos |
| [Fuentes y créditos](docs/FUENTES.md) | Origen de los datos, imágenes, sonidos y tipografías |

## Alcance

Es una representación educativa. La autonomía, la carga, el tráfico, las cámaras y el asistente son simulaciones; no hay conexión con ningún coche ni con servicios de Tesla o Grok. El repositorio no incluye una licencia de reutilización.

Desarrollado por **Pablo Sánchez**, desde Panamá.

# Arquitectura

[← Volver al inicio](../README.md)

Una sola página estática en TypeScript con Three.js y Vite, sin framework de interfaz. El desplazamiento se convierte en una posición del recorrido y de ella salen la cámara, el coche, los textos y el sonido, así que funciona igual hacia delante y hacia atrás.

## Carpetas

```text
index.html              textos y estructura de la página
src/model-3/            código, estilos y tiempos del audio
public/model-3/3d/      modelos GLB y texturas horneadas
public/model-3/mundo/   cielos y superficies de los paisajes
public/model-3/audio/   música, ambientes, efectos y voces
public/model-3/foto/    galería
public/model-3/draco/   descompresor de los modelos
scripts/                comprobación de archivos
docs/                   documentación y capturas
```

## Módulos

| Área | Archivos |
| --- | --- |
| Recorrido, cámara e interfaz | `main.ts`, `menu.ts`, `style.css` |
| Calidad automática | `tier.ts` |
| Descargas con reintentos | `net.ts` |
| Coche | `car.ts`, `glass.ts`, `beams.ts`, `signals.ts`, `wipers.ts`, `plate.ts` |
| Batería, autonomía y carga | `pack.ts`, `week.ts`, `charge.ts`, `site.ts` |
| Pantalla y retrovisores | `screen.ts`, `viz.ts`, `mirrors.ts` |
| Paisajes y tráfico | `world.ts`, `traffic.ts` |
| Cámaras y etiquetas | `cams.ts`, `tags.ts` |
| Letras, firma y presentación | `field.ts`, `signature.ts`, `film.ts` |
| Sonido | `sound.ts` y los tiempos en `sonidos.json`, `voz.json` y `cine.json` |
| Carga de modelos | `draco.ts` |

## Calidad automática

1. **Al abrir**, `tier.ts` combina el nombre de la gráfica con una prueba corta y elige perfil. El ahorro de datos del navegador fuerza el perfil bajo.
2. **Durante el recorrido** se mide el tiempo por fotograma. Si va lento, baja la resolución y luego espacia espejos, reflejos y sombras. En el último escalón dibuja a 30 imágenes por segundo constantes.
3. **Mientras se escribe la firma** se descarga, se compila y se dibuja una vez cada escena con la ciudad. La página se abre cuando varios fotogramas seguidos salen a tiempo. Los otros paisajes se descargan después y se preparan al elegirlos.

| Perfil | Densidad máxima de píxeles | Sombras | Gotas de lluvia |
| --- | --- | --- | --- |
| Alta | 1,75 | 2048 px | 900 |
| Media | 1,5 | 1536 px | 600 |
| Baja | 1,15 | 1024 px | 300 |

## Modelos

El coche, los demás vehículos, las personas y los escenarios se modelaron en Blender y se exportaron a GLB con compresión Draco. Los archivos fuente de Blender no están en este repositorio.

## Publicación

Las rutas son relativas, así que `dist/` funciona en cualquier carpeta de un servidor estático. No funciona abriendo `index.html` directamente como archivo.

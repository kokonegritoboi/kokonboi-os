# KOKO OS // `.kokonboi`

Portafolio interactivo de **Oscar / KOKO NBOI**: cuarto **360° real en WebGL** (con depth map, normal map, giroscopio móvil y modo VR estereoscópico) conectado a un escritorio **macOS × Marathon** optimizado a 60fps.

## Estructura modular del repositorio

```
kokonboi-os/
├── index.html          # Estructura HTML limpia
├── styles.css          # Sistema visual macOS × Marathon
├── data/
│   └── config.js       # Perfil, proyectos, skills, tracks y hotspots 360° (edita aquí tus cambios)
├── js/
│   ├── room360.js      # Motor esférico 360° WebGL, giroscopio móvil y modo VR
│   └── os.js           # KOKO OS: wallpaper lava-lamp 60fps, carpetas, dock, ventanas y apps
└── assets/
    ├── room/           # color.jpg, normal.jpg, depth.jpg (reemplaza aquí cuando escanees el cuarto final)
    ├── lego/           # lego-koko.png, lego-spidey.png (opcional para sustituir placeholders)
    ├── audio/          # Previews .mp3 para KOKO_PLAYER
    └── video/          # Loops ligeros .mp4
```

## Cómo actualizar el cuarto 360° o proyectos
- **Nuevo cuarto final:** solo reemplaza `assets/room/color.jpg`, `assets/room/normal.jpg` y `assets/room/depth.jpg`.
- **Mover hotspots o editar proyectos:** edita `data/config.js` sin tocar el motor 3D.
- **Despliegue automático:** GitHub Pages publica directamente desde la rama `main` (`/`).

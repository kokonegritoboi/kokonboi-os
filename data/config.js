window.KOKO_DATA = {
  assets: {
    roomColor: "assets/room/color.jpg?v=4",
    roomColorNight: "assets/room/color-night.jpg?v=1",
    roomNormal: "assets/room/normal.jpg?v=4",
    roomDepth: "assets/room/depth.jpg?v=4",
    useMaps: true,
    bandHalfLatDeg: 45, // Panorámica 4:1 (360°×90°); cambiar a 90 si se expande a 2:1
    defaultTheme: "dark" // "dark" (noche + orbe) o "light" (día)
  },
  initialCamera: {
    yawTargetU: 0.495, // Apunta al centro del loft (cama suspendida, pósters y sofá verde)
    pitch: -0.02,
    fovDeg: 72
  },
  hotspots: [
    { label: "PC // KOKO OS", u: 0.212, v: 0.585, action: "os" },
    { label: "PROPIO // ARCHIVE", u: 0.285, v: 0.545, action: "propio" },
    { label: "ARTE & CUADROS", u: 0.448, v: 0.545, action: "content" },
    { label: "TV // RUNNER", u: 0.648, v: 0.575, action: "runner" },
    { label: "AUDIO // BEATS", u: 0.692, v: 0.605, action: "player" },
    { label: "CONTACTO", u: 0.760, v: 0.710, action: "contact" }
  ],
  profile: {
    name: "Oscar Eduardo Contreras Casique",
    handle: "@koko_nboi",
    location: "Hidalgo, México",
    email: "kokonegritoboi@gmail.com",
    bio: "Artista, director creativo y desarrollador. Construyo música (R&B / reggaetón alternativo), dirección visual, eventos y apps web con estética cruda Y2K, 35mm, CCTV y sistemas modulares.",
    socials: [
      { label: "Instagram", url: "https://instagram.com/koko_nboi" },
      { label: "TikTok", url: "https://tiktok.com/@koko_nboi" },
      { label: "YouTube", url: "https://youtube.com/@koko_nboi" },
      { label: "Kick", url: "https://kick.com/koko_nboi" },
      { label: "GitHub", url: "https://github.com/kokonegritoboi" }
    ],
    skills: [
      { name: "FL Studio", area: "Audio", level: 90, lime: true },
      { name: "Affinity / Diseño", area: "Visual", level: 85, lime: false },
      { name: "DaVinci Resolve", area: "Video", level: 82, lime: false },
      { name: "Next.js / TypeScript", area: "Dev", level: 80, lime: true },
      { name: "Supabase / Vercel", area: "Dev", level: 78, lime: false },
      { name: "Blender", area: "3D", level: 65, lime: false }
    ]
  },
  tracks: [
    { title: "COMOTEVA (Beat Sketch)", meta: "KOKO NBOI · 96 BPM", freq: 174.6, step: 0.32, src: "" },
    { title: "UuuUuuhh (Synth Loop)", meta: "KOKO NBOI · 108 BPM", freq: 220.0, step: 0.27, src: "" },
    { title: "RELAY-01 (Demo Pad)", meta: "KOKO OS · 122 BPM", freq: 146.8, step: 0.24, src: "" }
  ],
  folders: {
    propio: {
      title: "PROPIO/", code: "DIR-01",
      subtitle: "Proyectos personales, música, eventos y apps propias.",
      items: [
        { title: "KOKO NBOI", year: "2026–2027", tag: "AUDIO", tagCls: "", role: "Artista · Productor · Dir. Creativo", desc: "Proyecto principal de R&B / Reggaetón alternativo, sesiones en vivo y dirección visual cruda.", links: [{ label: "Instagram", url: "https://instagram.com/koko_nboi" }] },
        { title: "DEKO / 0 Absoluto", year: "2026", tag: "EVENTO", tagCls: "tag-cyan", role: "Concepto · Flyers · Visuales", desc: "Experiencias y fiestas con identidad gráfica propia y ecosistema digital D3KO App.", links: [] },
        { title: "Vision XR Phone", year: "2026", tag: "APP", tagCls: "tag-blue", role: "Web AR/VR · Interacción", desc: "Experimento web para replicar controles por gestos estilo Vision Pro usando visor genérico y teléfono.", links: [{ label: "GitHub", url: "https://github.com/kokonegritoboi" }] },
        { title: "Abi & Tobi App", year: "2026", tag: "APP", tagCls: "tag-blue", role: "Next.js + Supabase", desc: "App doméstica gamificada con rutinas y notificaciones Web Push reales.", links: [] }
      ]
    },
    content: {
      title: "CONTENT/", code: "DIR-02",
      subtitle: "Edición de video, dirección visual, diseño y cuadros.",
      items: [
        { title: "Reels & Dirección Visual", year: "2026", tag: "VIDEO", tagCls: "tag-cyan", role: "Guión · Edición · Color", desc: "Piezas cortas con hooks ultra condensados, estética 35mm / CCTV y cámara abierta de estudio.", links: [] },
        { title: "Sistemas Gráficos & Flyers", year: "2025–2026", tag: "VISUAL", tagCls: "", role: "Diseño Gráfico", desc: "Portadas, pósters, stickers modulares e identidad visual para música y eventos.", links: [] },
        { title: "Beats & Sesiones en Vivo", year: "2026", tag: "AUDIO", tagCls: "", role: "FL Studio · OBS", desc: "Producción de beats desde cero en vivo y archivo de ideas sonoras.", links: [] }
      ]
    },
    trash: {
      title: "TRASH/", code: "DIR-99",
      subtitle: "Demos descartadas, pruebas viejas y archivo.",
      items: [{ title: "Prototipos & Bocetos V0", year: "2024–2026", tag: "SYS", tagCls: "", role: "Archivo", desc: "Ideas en pausa, experimentos fallidos y primeros bocetos visuales.", links: [] }]
    }
  }
};

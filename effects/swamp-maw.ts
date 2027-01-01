import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "swamp-maw",
  title: "Swamp Maw",
  concept:
    "The big one: a mouth as tall as he is opens ahead of him, gapes and drinks in mud, water and leaves, then snaps shut with a clap of light, sap and petals.",
  duration: 1.45,
  layers: [
    {
      name: "gather",
      spawn: {
        rate: 90,
        long: 0.55,
      },
      life: 0.3,
      from: {
        shape: "sphere",
        radius: 1.8,
        fill: "surface",
      },
      speed: -5.4,
      size: [0.02, 0.04],
      color: ["#eaff8a", "#5ff0d0"],
      glow: 4,
      draw: {
        as: "trail",
        long: 0.06,
        blend: "add",
      },
    },
    {
      name: "suck-mud",
      spawn: {
        at: 0.12,
        rate: 150,
        long: 0.5,
      },
      life: [0.52, 0.62],
      from: {
        shape: "sphere",
        radius: 3,
        fill: "surface",
      },
      speed: [-3.6, -2.6],
      move: {
        drag: 0.8,
        floor: 0.04,
      },
      draw: {
        as: "mesh",
        mesh: "rock",
      },
      size: [0.06, 0.14],
      color: ["#2b2a12", "#56501f"],
      extra: {
        sim: {
          many: 1,
          bounce: 0.1,
          grip: 0.1,
          pull: {
            force: 46,
            spin: 0.5,
            hole: 0.5,
          },
          curl: {
            push: 2.5,
            wide: 1.4,
          },
        },
      },
    },
    {
      name: "suck-water",
      spawn: {
        at: 0.12,
        rate: 320,
        long: 0.5,
      },
      life: [0.45, 0.58],
      from: {
        shape: "sphere",
        radius: 3,
        fill: "surface",
      },
      speed: [-3.6, -2.6],
      move: {
        drag: 0.8,
        floor: 0.04,
      },
      draw: {
        as: "trail",
        long: 0.14,
        blend: "add",
      },
      size: [0.018, 0.038],
      color: ["#bff6ff", "#4fc8b0"],
      glow: 2,
      extra: {
        sim: {
          many: 1,
          bounce: 0.1,
          grip: 0.1,
          pull: {
            force: 46,
            spin: 0.8,
            hole: 0.5,
          },
          curl: {
            push: 2.5,
            wide: 1.4,
          },
        },
      },
    },
    {
      name: "suck-leaves",
      spawn: {
        at: 0.12,
        rate: 100,
        long: 0.5,
      },
      life: [0.5, 0.62],
      from: {
        shape: "sphere",
        radius: 3,
        fill: "surface",
      },
      speed: [-3.6, -2.6],
      move: {
        drag: 0.8,
        floor: 0.04,
      },
      draw: {
        as: "mesh",
        mesh: "shard",
      },
      size: [0.09, 0.17],
      color: ["#5f7a04", "#a6c814"],
      angle: [0, 360],
      spin: [-600, 600],
      extra: {
        sim: {
          many: 1,
          bounce: 0.1,
          grip: 0.1,
          pull: {
            force: 44,
            spin: 0.5,
            hole: 0.5,
          },
          curl: {
            push: 2.5,
            wide: 1.4,
          },
        },
      },
    },
    {
      name: "suck-mist",
      spawn: {
        at: 0.12,
        rate: 50,
        long: 0.5,
      },
      life: [0.5, 0.6],
      from: {
        shape: "sphere",
        radius: 3,
        fill: "surface",
      },
      speed: [-3.6, -2.6],
      move: {
        drag: 0.8,
        floor: 0.04,
      },
      draw: {
        as: "sprite",
        look: "smoke",
        soft: 0.2,
      },
      size: [0.14, 0.28],
      sizeOverLife: [
        [0, 1],
        [1, 0.3],
      ],
      color: ["#9fc47a", "#5f8a5a"],
      alphaOverLife: [
        [0, 0],
        [0.25, 0.3],
        [1, 0.2],
      ],
      angle: [0, 360],
      extra: {
        sim: {
          many: 1,
          bounce: 0.1,
          grip: 0.1,
          pull: {
            force: 40,
            spin: 0.5,
            hole: 0.5,
          },
          curl: {
            push: 2.5,
            wide: 1.4,
          },
        },
      },
    },
    {
      name: "gulp-1",
      spawn: {
        at: 0.25,
        count: 1,
      },
      life: 0.34,
      size: 2.6,
      sizeOverLife: [
        [0, 1],
        [1, 0.08],
      ],
      alphaOverLife: [
        [0, 0],
        [0.4, 1],
        [1, 0.6],
      ],
      draw: {
        as: "sprite",
        look: "ring",
      },
      extra: {
        draw: {
          as: "bend",
          push: -0.16,
        },
        only: true,
      },
    },
    {
      name: "gulp-2",
      spawn: {
        at: 0.48,
        count: 1,
      },
      life: 0.34,
      size: 2.6,
      sizeOverLife: [
        [0, 1],
        [1, 0.08],
      ],
      alphaOverLife: [
        [0, 0],
        [0.4, 1],
        [1, 0.6],
      ],
      draw: {
        as: "sprite",
        look: "ring",
      },
      extra: {
        draw: {
          as: "bend",
          push: -0.16,
        },
        only: true,
      },
    },
    {
      name: "gulp-3",
      spawn: {
        at: 0.7,
        count: 1,
      },
      life: 0.34,
      size: 2.6,
      sizeOverLife: [
        [0, 1],
        [1, 0.08],
      ],
      alphaOverLife: [
        [0, 0],
        [0.4, 1],
        [1, 0.6],
      ],
      draw: {
        as: "sprite",
        look: "ring",
      },
      extra: {
        draw: {
          as: "bend",
          push: -0.16,
        },
        only: true,
      },
    },
    {
      name: "throat",
      spawn: {
        at: 0.2,
        count: 1,
      },
      life: 0.86,
      size: 0.65,
      sizeOverLife: [
        [0, 0.2],
        [0.4, 1],
        [0.85, 0.9],
        [1, 0.1],
      ],
      color: "#35081a",
      alphaOverLife: [
        [0, 0.2],
        [0.3, 0.55],
        [1, 0.45],
      ],
      draw: {
        as: "sprite",
        look: "soft",
      },
    },
    {
      name: "leaf-gape",
      spawn: {
        at: 0.2,
        count: 28,
      },
      life: 0.75,
      from: {
        shape: "ring",
        radius: 1.704,
        even: true,
      },
      speed: -0.144,
      size: 0.54,
      color: ["#5f7a04", "#a6c814"],
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
      sizeOverLife: [
        [0, 0.1],
        [0.25, 1.1],
        [0.4, 1],
        [1, 1],
      ],
    },
    {
      name: "leaf-snap",
      spawn: {
        at: 0.95,
        count: 28,
      },
      life: 0.11,
      from: {
        shape: "ring",
        radius: 1.596,
        even: true,
      },
      speed: -7.527,
      size: 0.54,
      color: ["#5f7a04", "#a6c814"],
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
    },
    {
      name: "leaf-shut",
      spawn: {
        at: 1.06,
        count: 28,
      },
      life: 0.34,
      from: {
        shape: "ring",
        radius: 0.768,
        even: true,
      },
      speed: -0.02,
      size: 0.54,
      color: ["#5f7a04", "#a6c814"],
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
      sizeOverLife: [
        [0, 1.2],
        [0.15, 1],
        [0.75, 0.95],
        [1, 0],
      ],
    },
    {
      name: "flesh-gape",
      spawn: {
        at: 0.2,
        count: 22,
      },
      life: 0.75,
      from: {
        shape: "ring",
        radius: 1.356,
        even: true,
      },
      speed: -0.144,
      size: 0.408,
      color: ["#8a0c30", "#d42a58"],
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
      sizeOverLife: [
        [0, 0.1],
        [0.25, 1.1],
        [0.4, 1],
        [1, 1],
      ],
    },
    {
      name: "flesh-snap",
      spawn: {
        at: 0.95,
        count: 22,
      },
      life: 0.11,
      from: {
        shape: "ring",
        radius: 1.248,
        even: true,
      },
      speed: -7.527,
      size: 0.408,
      color: ["#8a0c30", "#d42a58"],
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
    },
    {
      name: "flesh-shut",
      spawn: {
        at: 1.06,
        count: 22,
      },
      life: 0.34,
      from: {
        shape: "ring",
        radius: 0.42,
        even: true,
      },
      speed: -0.02,
      size: 0.408,
      color: ["#8a0c30", "#d42a58"],
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
      sizeOverLife: [
        [0, 1.2],
        [0.15, 1],
        [0.75, 0.95],
        [1, 0],
      ],
    },
    {
      name: "tooth-gape",
      spawn: {
        at: 0.2,
        count: 15,
      },
      life: 0.75,
      from: {
        shape: "ring",
        radius: 1.176,
        even: true,
      },
      speed: -0.144,
      size: 0.36,
      color: ["#fff6da", "#e8dcb4"],
      glow: 1.15,
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
      sizeOverLife: [
        [0, 0.1],
        [0.25, 1.1],
        [0.4, 1],
        [1, 1],
      ],
    },
    {
      name: "tooth-snap",
      spawn: {
        at: 0.95,
        count: 15,
      },
      life: 0.11,
      from: {
        shape: "ring",
        radius: 1.068,
        even: true,
      },
      speed: -7.527,
      size: 0.36,
      color: ["#fff6da", "#e8dcb4"],
      glow: 1.15,
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
    },
    {
      name: "tooth-shut",
      spawn: {
        at: 1.06,
        count: 15,
      },
      life: 0.34,
      from: {
        shape: "ring",
        radius: 0.24,
        even: true,
      },
      speed: -0.02,
      size: 0.36,
      color: ["#fff6da", "#e8dcb4"],
      glow: 1.15,
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
      sizeOverLife: [
        [0, 1.2],
        [0.15, 1],
        [0.75, 0.95],
        [1, 0],
      ],
    },
    {
      name: "heart",
      spawn: {
        at: 0.25,
        count: 1,
      },
      life: 0.8,
      size: 0.3,
      sizeOverLife: [
        [0, 0.2],
        [1, 1],
      ],
      color: "#c8ff5a",
      glow: 2.5,
      draw: {
        as: "sprite",
        look: "soft",
        blend: "add",
      },
    },
    {
      name: "chomp",
      spawn: {
        at: 1.06,
        count: 1,
      },
      life: 0.12,
      size: 1.3,
      sizeOverLife: [
        [0, 0.5],
        [0.3, 1],
        [1, 0.2],
      ],
      color: "#f2ffb0",
      glow: 2.6,
      draw: {
        as: "sprite",
        look: "soft",
        blend: "add",
      },
    },
    {
      name: "shock-1",
      spawn: {
        at: 1.06,
        count: 1,
      },
      life: 0.35,
      size: 2.8,
      sizeOverLife: [
        [0, 0.1],
        [0.4, 0.75],
        [1, 1],
      ],
      color: "#d6ff6a",
      alphaOverLife: [
        [0, 0.95],
        [1, 0],
      ],
      glow: 2,
      draw: {
        as: "sprite",
        look: "ring",
        blend: "add",
        face: "axis",
        soft: 0.15,
      },
    },
    {
      name: "shock-2",
      spawn: {
        at: 1.12,
        count: 1,
      },
      life: 0.35,
      size: 2.1,
      sizeOverLife: [
        [0, 0.1],
        [0.4, 0.75],
        [1, 1],
      ],
      color: "#ff5a8a",
      alphaOverLife: [
        [0, 0.95],
        [1, 0],
      ],
      glow: 1.6,
      draw: {
        as: "sprite",
        look: "ring",
        blend: "add",
        face: "axis",
        soft: 0.15,
      },
    },
    {
      name: "bite-lines",
      spawn: {
        at: 1.06,
        count: 22,
      },
      life: [0.12, 0.22],
      from: {
        shape: "ring",
        radius: 0.45,
      },
      speed: [7, 11],
      size: [0.035, 0.06],
      color: "#f2ffc0",
      glow: 4,
      draw: {
        as: "sprite",
        look: "spark",
        blend: "add",
        face: "velocity",
        stretch: 0.09,
      },
    },
    {
      name: "sap",
      spawn: {
        at: 1.06,
        count: 80,
      },
      life: [0.35, 0.8],
      from: {
        shape: "sphere",
        radius: 0.1,
      },
      speed: [4, 10],
      move: {
        gravity: 9.8,
        drag: 0.8,
        floor: 0.03,
      },
      size: [0.025, 0.055],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      color: ["#d6ff6a", "#5ff0d0"],
      glow: 2.6,
      draw: {
        as: "sprite",
        look: "spark",
        blend: "add",
        face: "velocity",
        stretch: 0.045,
      },
      extra: {
        sim: {
          many: 1,
          bounce: 0.35,
          grip: 0.3,
        },
      },
    },
    {
      name: "petals",
      spawn: {
        at: 1.38,
        count: 26,
      },
      life: [0.9, 1.5],
      from: {
        shape: "sphere",
        radius: 0.15,
      },
      speed: [2.5, 6],
      move: {
        gravity: 2.5,
        drag: 2.4,
        floor: 0.03,
      },
      size: [0.133, 0.247],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      color: ["#8a0c30", "#d42a58"],
      angle: [0, 360],
      spin: [-500, 500],
      draw: {
        as: "mesh",
        mesh: "shard",
      },
      extra: {
        sim: {
          many: 1,
          bounce: 0.2,
          grip: 0.7,
          body: 0.04,
        },
      },
    },
    {
      name: "torn",
      spawn: {
        at: 1.38,
        count: 22,
      },
      life: [0.6, 1.2],
      from: {
        shape: "sphere",
        radius: 0.15,
      },
      speed: [2, 5],
      move: {
        gravity: 5,
        drag: 2.2,
        floor: 0.03,
      },
      size: [0.152, 0.266],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      color: ["#5f7a04", "#a6c814"],
      angle: [0, 360],
      spin: [-500, 500],
      draw: {
        as: "mesh",
        mesh: "shard",
      },
      extra: {
        sim: {
          many: 1,
          bounce: 0.2,
          grip: 0.7,
          body: 0.04,
        },
      },
    },
    {
      name: "lamp",
      spawn: {
        at: 1.06,
        count: 1,
      },
      life: 0.5,
      size: 7,
      color: "#c8ff5a",
      glow: 6,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: {
        as: "light",
      },
    },
  ],
});

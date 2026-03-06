import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.164.1/build/three.module.js";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

initNavigation();
initSmoothAnchors();
initReveal();
initForms();
initScenes();

function initNavigation() {
  const toggle = document.querySelector(".nav-toggle");
  if (!toggle) {
    return;
  }

  const closeMenu = () => {
    document.body.classList.remove("nav-open");
    toggle.setAttribute("aria-expanded", "false");
  };

  toggle.addEventListener("click", () => {
    const shouldOpen = toggle.getAttribute("aria-expanded") !== "true";
    document.body.classList.toggle("nav-open", shouldOpen);
    toggle.setAttribute("aria-expanded", String(shouldOpen));
  });

  document.querySelectorAll(".nav-links a").forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 900) {
      closeMenu();
    }
  });
}

function initSmoothAnchors() {
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      const targetId = link.getAttribute("href");
      if (!targetId || targetId === "#") {
        return;
      }

      const target = document.querySelector(targetId);
      if (!target) {
        return;
      }

      event.preventDefault();
      const offset = 110;
      const top = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({
        top,
        behavior: reducedMotion ? "auto" : "smooth"
      });
    });
  });
}

function initReveal() {
  const items = document.querySelectorAll(".reveal");
  if (!items.length) {
    return;
  }

  if (reducedMotion || !("IntersectionObserver" in window)) {
    items.forEach((item) => item.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    {
      threshold: 0.18,
      rootMargin: "0px 0px -8% 0px"
    }
  );

  items.forEach((item) => observer.observe(item));
}

function initForms() {
  document.querySelectorAll("[data-appointment-form]").forEach((form) => {
    const submitButton = form.querySelector('button[type="submit"]');
    const status = form.querySelector(".form-status");

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      if (!submitButton || !status) {
        return;
      }

      const originalText = submitButton.textContent;
      submitButton.disabled = true;
      submitButton.textContent = "Submitting...";

      window.setTimeout(() => {
        status.textContent = "Request captured. Connect this form to your email or booking backend to receive live enquiries.";
        form.reset();
        submitButton.disabled = false;
        submitButton.textContent = originalText;
      }, reducedMotion ? 60 : 700);
    });
  });
}

function initScenes() {
  const shells = Array.from(document.querySelectorAll(".scene-shell[data-scene]"));
  if (!shells.length) {
    return;
  }

  const states = shells
    .map((shell) => createSceneState(shell))
    .filter(Boolean);

  if (!states.length) {
    return;
  }

  if (reducedMotion) {
    states.forEach((state) => state.render(0));
    return;
  }

  let rafId = 0;

  const loop = (time) => {
    states.forEach((state) => {
      if (state.visible) {
        state.render(time * 0.001);
      }
    });
    rafId = window.requestAnimationFrame(loop);
  };

  rafId = window.requestAnimationFrame(loop);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      return;
    }

    if (!document.hidden && !rafId) {
      rafId = window.requestAnimationFrame(loop);
    }
  });
}

function createSceneState(shell) {
  try {
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x091224, 0.065);

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0.2, 7.1);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance"
    });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.domElement.setAttribute("aria-hidden", "true");
    shell.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xdde8ff, 1.35));

    const keyLight = new THREE.DirectionalLight(0x9af5ff, 2.8);
    keyLight.position.set(4, 5, 6);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xd2b071, 24, 20, 2);
    rimLight.position.set(-3.5, -2.5, 2.5);
    scene.add(rimLight);

    const backLight = new THREE.PointLight(0x1e7eff, 18, 16, 2);
    backLight.position.set(0, 2.5, -4);
    scene.add(backLight);

    const root = new THREE.Group();
    scene.add(root);

    const builder = SCENE_BUILDERS[shell.dataset.scene] || SCENE_BUILDERS.landing;
    const controller = builder(root);

    const state = {
      shell,
      scene,
      camera,
      renderer,
      controller,
      visible: true,
      render(time) {
        resizeScene(this);
        this.controller.update(time);
        this.renderer.render(this.scene, this.camera);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          state.visible = entry.isIntersecting;
        });
      },
      {
        threshold: 0.05
      }
    );
    observer.observe(shell);

    resizeScene(state);
    return state;
  } catch (error) {
    console.error("Three.js scene failed to initialize", error);
    return null;
  }
}

function resizeScene(state) {
  const width = Math.max(state.shell.clientWidth, 1);
  const height = Math.max(state.shell.clientHeight, 1);
  const rendererSize = state.renderer.getSize(new THREE.Vector2());

  if (rendererSize.x === width && rendererSize.y === height) {
    return;
  }

  state.renderer.setSize(width, height, false);
  state.camera.aspect = width / height;
  state.camera.updateProjectionMatrix();
}

function glassMaterial(color, options = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: options.roughness ?? 0.12,
    metalness: options.metalness ?? 0.16,
    transmission: options.transmission ?? 0.2,
    transparent: true,
    opacity: options.opacity ?? 0.94,
    thickness: options.thickness ?? 1.1,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0
  });
}

function wireMaterial(color, opacity = 0.24) {
  return new THREE.MeshBasicMaterial({
    color,
    wireframe: true,
    transparent: true,
    opacity
  });
}

function toothMesh(color) {
  const points = [
    new THREE.Vector2(0.02, -2.05),
    new THREE.Vector2(0.24, -1.78),
    new THREE.Vector2(0.46, -1.12),
    new THREE.Vector2(0.78, -0.12),
    new THREE.Vector2(0.98, 0.86),
    new THREE.Vector2(0.66, 1.68),
    new THREE.Vector2(0.28, 2.02),
    new THREE.Vector2(0.02, 2.1)
  ];
  const geometry = new THREE.LatheGeometry(points, 52);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(
    geometry,
    glassMaterial(color, {
      transmission: 0.24,
      roughness: 0.08,
      opacity: 0.98
    })
  );
  mesh.scale.setScalar(0.8);
  return mesh;
}

function addFieldParticles(parent, options = {}) {
  const count = options.count ?? 220;
  const spread = options.spread ?? 8;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);

  for (let index = 0; index < count; index += 1) {
    positions[index * 3] = (Math.random() - 0.5) * spread;
    positions[index * 3 + 1] = (Math.random() - 0.5) * spread;
    positions[index * 3 + 2] = (Math.random() - 0.5) * spread;
    scales[index] = 0.6 + Math.random() * 1.2;
  }

  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aScale", new THREE.BufferAttribute(scales, 1));

  const material = new THREE.PointsMaterial({
    color: options.color ?? 0x78dfff,
    size: options.size ?? 0.04,
    transparent: true,
    opacity: options.opacity ?? 0.7,
    sizeAttenuation: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const points = new THREE.Points(geometry, material);
  parent.add(points);
  return points;
}

function orbitalRings(parent) {
  const ringA = new THREE.Mesh(
    new THREE.TorusGeometry(1.9, 0.03, 18, 160),
    glassMaterial(0x78dfff, {
      transmission: 0.1,
      roughness: 0.16,
      opacity: 0.38
    })
  );
  ringA.rotation.set(Math.PI / 2.2, 0.1, 0.4);

  const ringB = new THREE.Mesh(
    new THREE.TorusGeometry(2.5, 0.026, 16, 160),
    glassMaterial(0xd2b071, {
      transmission: 0.06,
      roughness: 0.3,
      opacity: 0.24
    })
  );
  ringB.rotation.set(1.1, 0.1, 1.1);

  parent.add(ringA, ringB);
  return { ringA, ringB };
}

function buildLanding(root) {
  const cluster = new THREE.Group();
  root.add(cluster);

  const tooth = toothMesh(0xd5fbff);
  tooth.rotation.set(-0.18, 0.32, 0.06);
  cluster.add(tooth);

  const shell = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1.6, 0.18, 180, 28, 2, 5),
    glassMaterial(0x19c2ff, {
      transmission: 0.04,
      roughness: 0.18,
      opacity: 0.2
    })
  );
  shell.rotation.set(0.7, 0.2, 0.4);
  cluster.add(shell);

  const outline = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 1), wireMaterial(0x86ecff, 0.12));
  cluster.add(outline);

  const rings = orbitalRings(cluster);
  const particles = addFieldParticles(root, { spread: 9.5, size: 0.035 });

  const satellites = [];
  [0.9, 1.85, 3.1].forEach((angle, index) => {
    const pivot = new THREE.Group();
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16 + index * 0.03, 24, 24),
      glassMaterial(index === 1 ? 0xd2b071 : 0x8af2ff, {
        transmission: 0.16,
        opacity: 0.92
      })
    );
    orb.position.set(Math.cos(angle) * (1.75 + index * 0.45), Math.sin(angle * 1.3) * 0.8, Math.sin(angle) * 1.1);
    pivot.add(orb);
    cluster.add(pivot);
    satellites.push({ pivot, orb, seed: angle });
  });

  return {
    update(time) {
      cluster.rotation.y = time * 0.24;
      cluster.rotation.x = Math.sin(time * 0.6) * 0.08;
      shell.rotation.z = time * 0.3;
      outline.rotation.x = time * 0.14;
      outline.rotation.y = -time * 0.18;
      rings.ringA.rotation.z = time * 0.24;
      rings.ringB.rotation.y = -time * 0.22;
      particles.rotation.y = time * 0.03;

      satellites.forEach((satellite, index) => {
        satellite.pivot.rotation.y = time * (0.5 + index * 0.08);
        satellite.orb.position.y = Math.sin(time * 1.2 + satellite.seed) * 0.45;
      });
    }
  };
}

function buildProfile(root) {
  const cluster = new THREE.Group();
  root.add(cluster);
  cluster.position.y = 0.1;

  const helixCurveA = new HelixCurve(1.05, 4.2, 2.2, 0);
  const helixCurveB = new HelixCurve(1.05, 4.2, 2.2, Math.PI);

  const strandA = new THREE.Mesh(
    new THREE.TubeGeometry(helixCurveA, 160, 0.075, 18, false),
    glassMaterial(0x85e9ff, { transmission: 0.08, opacity: 0.86 })
  );
  const strandB = new THREE.Mesh(
    new THREE.TubeGeometry(helixCurveB, 160, 0.075, 18, false),
    glassMaterial(0xd2b071, { transmission: 0.08, opacity: 0.72, roughness: 0.24 })
  );
  cluster.add(strandA, strandB);

  const connectors = new THREE.Group();
  for (let step = 0; step <= 12; step += 1) {
    const t = step / 12;
    const from = helixCurveA.getPoint(t);
    const to = helixCurveB.getPoint(t);
    const connector = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, from.distanceTo(to), 12),
      glassMaterial(0xe9f8ff, { transmission: 0.02, opacity: 0.42, roughness: 0.28 })
    );
    connector.position.copy(from).lerp(to, 0.5);
    connector.lookAt(to);
    connector.rotateX(Math.PI / 2);
    connectors.add(connector);
  }
  cluster.add(connectors);

  const halo = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.035, 16, 180), wireMaterial(0x78dfff, 0.16));
  halo.rotation.set(Math.PI / 2.1, 0.2, -0.4);
  cluster.add(halo);

  const particles = addFieldParticles(root, { spread: 9, size: 0.03, opacity: 0.58 });

  return {
    update(time) {
      cluster.rotation.y = time * 0.26;
      cluster.rotation.x = Math.sin(time * 0.4) * 0.12;
      halo.rotation.z = -time * 0.2;
      particles.rotation.y = time * 0.02;
      connectors.children.forEach((connector, index) => {
        connector.scale.y = 0.94 + Math.sin(time * 1.4 + index * 0.55) * 0.06;
      });
    }
  };
}

function buildGeneral(root) {
  const cluster = new THREE.Group();
  root.add(cluster);

  const tooth = toothMesh(0xe2fbff);
  tooth.rotation.set(-0.05, 0.24, 0);
  cluster.add(tooth);

  const shield = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 1), wireMaterial(0x19c2ff, 0.12));
  cluster.add(shield);

  const rings = orbitalRings(cluster);
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.35, 1.85, 0.28, 40),
    glassMaterial(0x0f2445, {
      transmission: 0.02,
      roughness: 0.32,
      opacity: 0.58,
      emissive: 0x0a1a32,
      emissiveIntensity: 0.5
    })
  );
  base.position.y = -2.05;
  cluster.add(base);

  const particles = addFieldParticles(root, { spread: 8.2, size: 0.035 });

  return {
    update(time) {
      cluster.rotation.y = time * 0.18;
      shield.rotation.x = time * 0.1;
      shield.rotation.y = -time * 0.14;
      rings.ringA.rotation.x = 1.1 + Math.sin(time * 0.7) * 0.16;
      rings.ringB.rotation.y = -time * 0.22;
      base.rotation.y = -time * 0.22;
      particles.rotation.y = time * 0.018;
    }
  };
}

function buildImplants(root) {
  const cluster = new THREE.Group();
  root.add(cluster);
  cluster.position.y = -0.1;

  const implant = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.56, 2.35, 30),
    glassMaterial(0xcbeaff, {
      transmission: 0.04,
      roughness: 0.18,
      metalness: 0.5,
      opacity: 0.88
    })
  );
  implant.position.y = -0.9;
  cluster.add(implant);

  const crown = toothMesh(0xe9fdff);
  crown.scale.setScalar(0.62);
  crown.position.y = 1.15;
  cluster.add(crown);

  const helix = new THREE.Mesh(
    new THREE.TubeGeometry(new HelixCurve(0.82, 2.7, 4.2, 0), 220, 0.05, 16, false),
    glassMaterial(0x19c2ff, { transmission: 0.03, opacity: 0.62, roughness: 0.22 })
  );
  helix.position.y = -0.9;
  cluster.add(helix);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.9, 0.07, 18, 120),
    glassMaterial(0xd2b071, { transmission: 0.06, opacity: 0.58, roughness: 0.18 })
  );
  collar.position.y = 0.35;
  collar.rotation.x = Math.PI / 2;
  cluster.add(collar);

  const particles = addFieldParticles(root, { spread: 8.6, size: 0.03 });

  return {
    update(time) {
      cluster.rotation.y = time * 0.24;
      crown.rotation.y = -time * 0.3;
      helix.rotation.y = time * 0.42;
      collar.rotation.z = time * 0.5;
      particles.rotation.y = time * 0.022;
    }
  };
}

function buildCosmetic(root) {
  const cluster = new THREE.Group();
  root.add(cluster);

  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.28, 1),
    glassMaterial(0xf2fdff, {
      transmission: 0.2,
      roughness: 0.05,
      opacity: 0.94
    })
  );
  crystal.scale.set(1, 1.35, 1);
  cluster.add(crystal);

  const ribbon = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1.7, 0.08, 180, 20, 2, 3),
    glassMaterial(0x19c2ff, { transmission: 0.04, opacity: 0.35, roughness: 0.18 })
  );
  ribbon.rotation.set(0.4, 0.3, 0.6);
  cluster.add(ribbon);

  const halo = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.025, 16, 160), wireMaterial(0xd2b071, 0.2));
  halo.rotation.set(Math.PI / 1.9, 0.1, 0.8);
  cluster.add(halo);

  const satellites = [];
  for (let index = 0; index < 5; index += 1) {
    const satellite = new THREE.Mesh(
      new THREE.SphereGeometry(0.11 + index * 0.01, 18, 18),
      glassMaterial(index % 2 === 0 ? 0xfff3d3 : 0x8ef0ff, { opacity: 0.86 })
    );
    cluster.add(satellite);
    satellites.push({ mesh: satellite, angle: index * 1.25 });
  }

  const particles = addFieldParticles(root, { spread: 9.3, size: 0.034, opacity: 0.62 });

  return {
    update(time) {
      cluster.rotation.y = time * 0.18;
      crystal.rotation.x = time * 0.1;
      crystal.rotation.y = time * 0.24;
      ribbon.rotation.y = -time * 0.38;
      halo.rotation.z = time * 0.24;
      particles.rotation.y = time * 0.02;

      satellites.forEach((satellite, index) => {
        const radius = 2.1 + index * 0.16;
        const theta = time * (0.45 + index * 0.08) + satellite.angle;
        satellite.mesh.position.set(
          Math.cos(theta) * radius,
          Math.sin(theta * 1.1) * 0.8,
          Math.sin(theta) * 0.9
        );
      });
    }
  };
}

function buildOrthodontics(root) {
  const cluster = new THREE.Group();
  root.add(cluster);
  cluster.rotation.z = -0.08;

  const upperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.7, 0.2, 0),
    new THREE.Vector3(-1.45, 0.78, 0.12),
    new THREE.Vector3(0, 0.96, 0.18),
    new THREE.Vector3(1.45, 0.78, 0.08),
    new THREE.Vector3(2.7, 0.2, 0)
  ]);
  const lowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.5, -0.72, 0),
    new THREE.Vector3(-1.2, -0.98, 0.08),
    new THREE.Vector3(0, -1.06, 0.12),
    new THREE.Vector3(1.2, -0.98, 0.08),
    new THREE.Vector3(2.5, -0.72, 0)
  ]);

  const upperWire = new THREE.Mesh(
    new THREE.TubeGeometry(upperCurve, 120, 0.06, 12, false),
    glassMaterial(0x9defff, { transmission: 0.03, metalness: 0.45, roughness: 0.2, opacity: 0.8 })
  );
  const lowerWire = new THREE.Mesh(
    new THREE.TubeGeometry(lowerCurve, 120, 0.04, 12, false),
    glassMaterial(0xd2b071, { transmission: 0.02, metalness: 0.45, roughness: 0.24, opacity: 0.52 })
  );
  cluster.add(upperWire, lowerWire);

  const brackets = new THREE.Group();
  const bracketMaterial = glassMaterial(0xe9fdff, { transmission: 0.08, metalness: 0.28, roughness: 0.14 });
  for (let index = 0; index < 6; index += 1) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.22), bracketMaterial);
    const t = (index + 0.5) / 6;
    const position = upperCurve.getPoint(t);
    bracket.position.copy(position);
    bracket.lookAt(position.clone().add(upperCurve.getTangent(t)));
    brackets.add(bracket);
  }
  cluster.add(brackets);

  const halo = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.03, 18, 160), wireMaterial(0x19c2ff, 0.14));
  halo.rotation.set(Math.PI / 2.3, 0.2, 0.15);
  cluster.add(halo);

  const particles = addFieldParticles(root, { spread: 8.5, size: 0.03, opacity: 0.56 });

  return {
    update(time) {
      cluster.rotation.y = Math.sin(time * 0.35) * 0.14;
      halo.rotation.z = time * 0.22;
      particles.rotation.y = time * 0.018;
      brackets.children.forEach((bracket, index) => {
        bracket.position.z = Math.sin(time * 1.1 + index * 0.6) * 0.08;
      });
    }
  };
}

function buildRootCanal(root) {
  const cluster = new THREE.Group();
  root.add(cluster);
  cluster.position.y = -0.1;

  const pathway = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 2.1, 0),
    new THREE.Vector3(0.24, 1.1, 0.12),
    new THREE.Vector3(0.18, 0.2, -0.1),
    new THREE.Vector3(-0.22, -0.9, 0.18),
    new THREE.Vector3(-0.12, -2.15, 0)
  ]);

  const chamber = new THREE.Mesh(
    new THREE.TubeGeometry(pathway, 200, 0.28, 18, false),
    glassMaterial(0x9ceeff, { transmission: 0.14, opacity: 0.34, roughness: 0.14 })
  );
  cluster.add(chamber);

  const core = new THREE.Mesh(
    new THREE.TubeGeometry(pathway, 200, 0.09, 14, false),
    glassMaterial(0x19c2ff, { transmission: 0.04, opacity: 0.72, roughness: 0.16, emissive: 0x0d9ed2, emissiveIntensity: 0.6 })
  );
  cluster.add(core);

  const shell = toothMesh(0xe7fdff);
  shell.scale.setScalar(0.92);
  shell.material = glassMaterial(0xe7fdff, { transmission: 0.18, opacity: 0.18, roughness: 0.1 });
  cluster.add(shell);

  const pulses = [];
  for (let index = 0; index < 4; index += 1) {
    const pulse = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 18, 18),
      glassMaterial(0xd2b071, { transmission: 0.04, opacity: 0.9, roughness: 0.18 })
    );
    cluster.add(pulse);
    pulses.push({ mesh: pulse, offset: index * 0.18 });
  }

  const particles = addFieldParticles(root, { spread: 8.2, size: 0.028, opacity: 0.54 });

  return {
    update(time) {
      cluster.rotation.y = time * 0.2;
      core.rotation.z = Math.sin(time * 0.45) * 0.08;
      particles.rotation.y = time * 0.018;
      pulses.forEach((pulse, index) => {
        const t = (time * 0.14 + pulse.offset) % 1;
        pulse.mesh.position.copy(pathway.getPoint(t));
        pulse.mesh.scale.setScalar(0.82 + Math.sin(time * 2.1 + index) * 0.18);
      });
    }
  };
}

function buildPeriodontal(root) {
  const cluster = new THREE.Group();
  root.add(cluster);
  cluster.position.y = -0.25;

  const gumRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.34, 24, 120),
    glassMaterial(0xd2b071, { transmission: 0.08, opacity: 0.44, roughness: 0.32 })
  );
  gumRing.rotation.x = Math.PI / 2;
  cluster.add(gumRing);

  const stems = new THREE.Group();
  const stemMaterial = glassMaterial(0x8fefff, { transmission: 0.04, opacity: 0.84, roughness: 0.18 });
  [-1.05, -0.42, 0.16, 0.78].forEach((offsetX, index) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(offsetX, -1.8, 0),
      new THREE.Vector3(offsetX * 0.7, -0.62, 0.2),
      new THREE.Vector3(offsetX * 0.35, 1.35, 0)
    ]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.12 - index * 0.01, 16, false), stemMaterial);
    stems.add(stem);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 18), glassMaterial(0xe9fdff, { opacity: 0.94 }));
    tip.position.copy(curve.getPoint(1));
    stems.add(tip);
  });
  cluster.add(stems);

  const lattice = new THREE.Mesh(new THREE.IcosahedronGeometry(2.3, 1), wireMaterial(0x19c2ff, 0.12));
  cluster.add(lattice);

  const particles = addFieldParticles(root, { spread: 8.8, size: 0.03 });

  return {
    update(time) {
      cluster.rotation.y = time * 0.18;
      gumRing.rotation.z = time * 0.24;
      lattice.rotation.x = time * 0.14;
      lattice.rotation.y = -time * 0.1;
      particles.rotation.y = time * 0.016;
      stems.children.forEach((child, index) => {
        if (child.isMesh) {
          child.rotation.z = Math.sin(time * 0.8 + index * 0.25) * 0.04;
        }
      });
    }
  };
}

class HelixCurve extends THREE.Curve {
  constructor(radius, height, turns, phase = 0) {
    super();
    this.radius = radius;
    this.height = height;
    this.turns = turns;
    this.phase = phase;
  }

  getPoint(t, target = new THREE.Vector3()) {
    const angle = this.phase + t * Math.PI * 2 * this.turns;
    const y = (t - 0.5) * this.height;
    return target.set(Math.cos(angle) * this.radius, y, Math.sin(angle) * this.radius);
  }
}

const SCENE_BUILDERS = {
  landing: buildLanding,
  profile: buildProfile,
  general: buildGeneral,
  implants: buildImplants,
  cosmetic: buildCosmetic,
  orthodontics: buildOrthodontics,
  rootcanal: buildRootCanal,
  periodontal: buildPeriodontal
};

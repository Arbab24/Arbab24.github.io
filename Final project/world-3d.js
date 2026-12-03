/**
 * Three.js 3D Ocean & Floating Course Islands World
 * Renders two clickable stylized islands ("AI Frontiers" & "Applied ML"),
 * animated waves, drifting clouds, cruising sailboat, trees, buildings, and smooth camera transitions.
 */

(function () {
  class CourseIslandsWorld {
    constructor(containerEl, labelsLayerEl, options = {}) {
      this.container = containerEl;
      this.labelsLayer = labelsLayerEl;
      this.onSelectIsland = options.onSelectIsland || function () {};
      this.courses = options.courses || [];

      this.islands = new Map(); // courseId -> { group, basePos, ring, hoverScale, beacon, ... }
      this.interactiveMeshes = [];
      this.clouds = [];
      this.particles = [];
      this.hoveredId = null;
      this.selectedId = null;
      this.cameraAnim = null;
      this.labelElements = new Map();
      this.isPaused = false;

      this.pointerDownPos = { x: 0, y: 0 };
      this.mouse = new THREE.Vector2(-99, -99);
      this.raycaster = new THREE.Raycaster();
      this.clock = new THREE.Clock();

      this.defaultCameraPos = new THREE.Vector3(0, 18.5, 34);
      this.defaultTarget = new THREE.Vector3(0, 2.2, 0);

      this._initScene();
      this._initSkyAndLights();
      this._initOcean();
      this._initClouds();
      this._initCruisingBoat();
      this._initIslands();
      this._bindEvents();
      this._createIslandLabels();
      this._animate();
    }

    _initScene() {
      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;

      this.scene = new THREE.Scene();
      this.scene.fog = new THREE.FogExp2(0xd8eefc, 0.0085);

      this.camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 300);
      this.camera.position.copy(this.defaultCameraPos);

      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      this.renderer.setSize(width, height);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;
      this.container.appendChild(this.renderer.domElement);

      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.06;
      this.controls.target.copy(this.defaultTarget);
      this.controls.minDistance = 13;
      this.controls.maxDistance = 54;
      this.controls.minPolarAngle = 0.25;
      this.controls.maxPolarAngle = Math.PI / 2 - 0.08;
      this.controls.enablePan = true;
      this.controls.panSpeed = 0.6;
    }

    _initSkyAndLights() {
      // Gradient Sky Dome
      const skyGeo = new THREE.SphereGeometry(150, 32, 20);
      const posAttr = skyGeo.attributes.position;
      const colors = [];
      const topColor = new THREE.Color(0x56b4f5);
      const midColor = new THREE.Color(0xbce4ff);
      const horizonColor = new THREE.Color(0xfef3dc);

      for (let i = 0; i < posAttr.count; i++) {
        const y = posAttr.getY(i);
        const normY = THREE.MathUtils.clamp((y + 20) / 150, 0, 1);
        const col = new THREE.Color();
        if (normY < 0.35) {
          col.lerpColors(horizonColor, midColor, normY / 0.35);
        } else {
          col.lerpColors(midColor, topColor, (normY - 0.35) / 0.65);
        }
        colors.push(col.r, col.g, col.b);
      }
      skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false });
      this.scene.add(new THREE.Mesh(skyGeo, skyMat));

      // Warm Glowing Sun Sphere
      const sunGeo = new THREE.SphereGeometry(4.5, 20, 20);
      const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff5cc, fog: false });
      const sun = new THREE.Mesh(sunGeo, sunMat);
      sun.position.set(42, 42, -65);
      this.scene.add(sun);

      // Lights
      const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0c4a6e, 0.92);
      this.scene.add(hemi);

      const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
      dirLight.position.set(28, 36, 22);
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.width = 2048;
      dirLight.shadow.mapSize.height = 2048;
      dirLight.shadow.camera.near = 5;
      dirLight.shadow.camera.far = 110;
      const d = 32;
      dirLight.shadow.camera.left = -d;
      dirLight.shadow.camera.right = d;
      dirLight.shadow.camera.top = d;
      dirLight.shadow.camera.bottom = -d;
      dirLight.shadow.bias = -0.0005;
      this.scene.add(dirLight);

      // Subtle warm bounce light from water horizon
      const fillLight = new THREE.DirectionalLight(0x7dd3fc, 0.38);
      fillLight.position.set(-25, 10, -22);
      this.scene.add(fillLight);
    }

    _initOcean() {
      const geo = new THREE.PlaneGeometry(220, 220, 92, 92);
      geo.rotateX(-Math.PI / 2);

      // Save base positions for animated wave displacement
      const pos = geo.attributes.position;
      this.oceanBaseY = new Float32Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        this.oceanBaseY[i] = pos.getY(i);
      }

      const mat = new THREE.MeshPhongMaterial({
        color: 0x0891b2,
        emissive: 0x064e63,
        emissiveIntensity: 0.25,
        specular: 0xbae6fd,
        shininess: 82,
        flatShading: true,
        transparent: true,
        opacity: 0.94
      });

      this.oceanMesh = new THREE.Mesh(geo, mat);
      this.oceanMesh.position.y = -0.4;
      this.oceanMesh.receiveShadow = true;
      this.scene.add(this.oceanMesh);

      // Deep ocean floor plane underneath so wave troughs never show sky
      const floorGeo = new THREE.PlaneGeometry(240, 240);
      floorGeo.rotateX(-Math.PI / 2);
      const floorMat = new THREE.MeshBasicMaterial({ color: 0x063a52 });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.position.y = -2.5;
      this.scene.add(floor);
    }

    _initClouds() {
      const cloudMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.9,
        metalness: 0.0,
        flatShading: true,
        transparent: true,
        opacity: 0.92
      });

      const cloudConfigs = [
        { x: -28, y: 17, z: -22, s: 1.2, speed: 0.45 },
        { x: 6, y: 20, z: -30, s: 1.5, speed: 0.32 },
        { x: 30, y: 16, z: -16, s: 1.1, speed: 0.5 },
        { x: -18, y: 19, z: 14, s: 0.95, speed: 0.38 },
        { x: 24, y: 18, z: 12, s: 1.15, speed: 0.42 }
      ];

      for (const cfg of cloudConfigs) {
        const group = new THREE.Group();
        const puffs = [
          { x: 0, y: 0, z: 0, r: 1.8 },
          { x: 1.6, y: -0.2, z: 0.3, r: 1.3 },
          { x: -1.5, y: -0.25, z: -0.2, r: 1.35 },
          { x: 0.5, y: 0.5, z: -0.4, r: 1.2 }
        ];
        for (const p of puffs) {
          const m = new THREE.Mesh(new THREE.DodecahedronGeometry(p.r, 1), cloudMat);
          m.position.set(p.x, p.y, p.z);
          m.scale.y = 0.68;
          group.add(m);
        }
        group.position.set(cfg.x, cfg.y, cfg.z);
        group.scale.setScalar(cfg.s);
        this.scene.add(group);
        this.clouds.push({ mesh: group, speed: cfg.speed, baseY: cfg.y, offset: Math.random() * 6 });
      }
    }

    _initCruisingBoat() {
      const boat = new THREE.Group();
      const hullMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6, flatShading: true });
      const deckMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 });
      const sailMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, side: THREE.DoubleSide });

      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 2.3), hullMat);
      hull.position.y = 0.2;
      hull.castShadow = true;
      boat.add(hull);

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.35, 0.85), deckMat);
      cabin.position.set(0, 0.5, 0.25);
      boat.add(cabin);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.0, 6), deckMat);
      mast.position.set(0, 1.3, -0.15);
      boat.add(mast);

      const sailGeo = new THREE.BufferGeometry();
      const sailVerts = new Float32Array([
        0, 2.2, -0.15,
        0, 0.65, -0.15,
        0, 0.75, 1.05
      ]);
      sailGeo.setAttribute('position', new THREE.BufferAttribute(sailVerts, 3));
      sailGeo.computeVertexNormals();
      const sail = new THREE.Mesh(sailGeo, sailMat);
      sail.castShadow = true;
      boat.add(sail);

      this.cruisingBoat = boat;
      this.scene.add(boat);
    }

    // ---------- Helper Builders for Stylized Nature & Buildings ----------
    _createTree(type = 'pine', scale = 1, tint = 0x10b981) {
      const tree = new THREE.Group();
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9, flatShading: true });
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.0, 6), trunkMat);
      trunk.position.y = 0.5;
      trunk.castShadow = true;
      tree.add(trunk);

      const leafMat = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.75, flatShading: true });
      if (type === 'pine') {
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.5, 7), leafMat);
        c1.position.y = 1.45;
        c1.castShadow = true;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.2, 7), leafMat);
        c2.position.y = 2.25;
        c2.castShadow = true;
        tree.add(c1, c2);
      } else {
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.82, 0), leafMat);
        crown.position.y = 1.45;
        crown.castShadow = true;
        const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), leafMat);
        crown2.position.set(0.35, 1.85, 0.2);
        crown2.castShadow = true;
        tree.add(crown, crown2);
      }
      tree.scale.setScalar(scale);
      return tree;
    }

    _createIslandBase(radius, topColor, sandColor, rockColor) {
      const base = new THREE.Group();

      // Rocky faceted floating underside
      const rockGeo = new THREE.ConeGeometry(radius * 0.96, radius * 1.15, 11);
      rockGeo.rotateX(Math.PI);
      const pos = rockGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y < -0.2 && y > -radius * 1.05) {
          pos.setX(i, pos.getX(i) * (0.88 + Math.sin(i * 2.1) * 0.14));
          pos.setZ(i, pos.getZ(i) * (0.88 + Math.cos(i * 1.7) * 0.14));
        }
      }
      rockGeo.computeVertexNormals();
      const rockMat = new THREE.MeshStandardMaterial({ color: rockColor, roughness: 0.92, flatShading: true });
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.y = -radius * 0.56 + 0.45;
      rock.castShadow = true;
      rock.receiveShadow = true;
      base.add(rock);

      // Sandy rim layer
      const sandGeo = new THREE.CylinderGeometry(radius * 1.02, radius * 0.94, 0.72, 12);
      const sandMat = new THREE.MeshStandardMaterial({ color: sandColor, roughness: 0.88, flatShading: true });
      const sand = new THREE.Mesh(sandGeo, sandMat);
      sand.position.y = 0.4;
      sand.castShadow = true;
      sand.receiveShadow = true;
      base.add(sand);

      // Grassy plateau
      const grassGeo = new THREE.CylinderGeometry(radius * 0.95, radius * 0.99, 0.55, 12);
      const grassMat = new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.82, flatShading: true });
      const grass = new THREE.Mesh(grassGeo, grassMat);
      grass.position.y = 0.92;
      grass.castShadow = true;
      grass.receiveShadow = true;
      base.add(grass);

      // Boulders along the rim
      const boulderMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9, flatShading: true });
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 + 0.3;
        const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4 + (i % 3) * 0.15, 0), boulderMat);
        b.position.set(Math.cos(angle) * (radius * 0.84), 1.18, Math.sin(angle) * (radius * 0.84));
        b.scale.y = 0.7;
        b.castShadow = true;
        base.add(b);
      }

      return base;
    }

    _buildAIFrontiersIsland(course) {
      const group = new THREE.Group();
      group.userData.courseId = course.id;

      // Base island
      group.add(this._createIslandBase(7.2, 0x34d399, 0xfde68a, 0x78716c));

      // AI Innovation Lab + Observatory Dome
      const campus = new THREE.Group();
      const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55, flatShading: true });
      const slateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, flatShading: true });
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.45,
        roughness: 0.15,
        metalness: 0.3,
        transparent: true,
        opacity: 0.88
      });
      const windowGlow = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.55
      });

      // Main Research Wing
      const mainHall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.1, 2.8), wallMat);
      mainHall.position.set(-0.6, 2.2, -0.4);
      mainHall.castShadow = true;
      mainHall.receiveShadow = true;
      campus.add(mainHall);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.35, 3.1), slateMat);
      roof.position.set(-0.6, 3.35, -0.4);
      roof.castShadow = true;
      campus.add(roof);

      // Lit panoramic windows
      const frontWin = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.85, 0.1), glassMat);
      frontWin.position.set(-0.6, 2.35, 1.02);
      campus.add(frontWin);

      // Observatory Tower + Cyan Dome
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 2.6, 10), wallMat);
      tower.position.set(1.8, 2.45, -0.8);
      tower.castShadow = true;
      campus.add(tower);

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.18, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        glassMat
      );
      dome.position.set(1.8, 3.7, -0.8);
      dome.castShadow = true;
      campus.add(dome);

      // Rotating Beacon / Data Ring above Observatory
      const beaconRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.08, 8, 24),
        new THREE.MeshStandardMaterial({
          color: 0x22d3ee,
          emissive: 0x06b6d4,
          emissiveIntensity: 0.85
        })
      );
      beaconRing.position.set(1.8, 5.3, -0.8);
      campus.add(beaconRing);

      // Solar Panels on Main Roof
      const solarMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.6, roughness: 0.25 });
      for (let i = 0; i < 2; i++) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.9), solarMat);
        panel.position.set(-1.3 + i * 1.5, 3.62, -0.4);
        panel.rotation.x = 0.25;
        campus.add(panel);
      }

      // Small entrance porch light
      const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.0, 0.12), windowGlow);
      doorGlow.position.set(-0.6, 1.65, 1.03);
      campus.add(doorGlow);

      group.add(campus);

      // Wooden Pier extending forward
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85, flatShading: true });
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 3.2), woodMat);
      pier.position.set(1.5, 0.72, 6.8);
      pier.castShadow = true;
      group.add(pier);
      for (const zOff of [5.8, 7.2, 8.2]) {
        const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 6), woodMat);
        postL.position.set(1.0, 0.2, zOff);
        const postR = postL.clone();
        postR.position.x = 2.0;
        group.add(postL, postR);
      }

      // Trees around the island
      const treePlacements = [
        { x: -4.2, z: -2.5, t: 'pine', s: 1.15, c: 0x059669 },
        { x: -4.8, z: 0.8, t: 'round', s: 1.05, c: 0x10b981 },
        { x: -3.2, z: 3.6, t: 'pine', s: 0.95, c: 0x047857 },
        { x: 4.1, z: 1.9, t: 'round', s: 1.1, c: 0x10b981 },
        { x: 3.8, z: -3.1, t: 'pine', s: 1.2, c: 0x059669 },
        { x: 0.5, z: -4.6, t: 'round', s: 0.9, c: 0x34d399 }
      ];
      const trees = [];
      for (const tp of treePlacements) {
        const tree = this._createTree(tp.t, tp.s, tp.c);
        tree.position.set(tp.x, 1.15, tp.z);
        group.add(tree);
        trees.push(tree);
      }

      // Glowing water ripple & selection ring
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(7.7, 8.35, 48),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.25;
      group.add(ring);

      group.position.set(-11.5, 0.4, 1.5);
      this._registerInteractiveMeshes(group, course.id);
      this.scene.add(group);

      this.islands.set(course.id, {
        course,
        group,
        basePos: group.position.clone(),
        ring,
        beacon: beaconRing,
        trees,
        bobPhase: 0,
        labelOffset: new THREE.Vector3(0, 6.8, 0)
      });
    }

    _buildAppliedMLIsland(course) {
      const group = new THREE.Group();
      group.userData.courseId = course.id;

      // Base island
      group.add(this._createIslandBase(7.2, 0x4ade80, 0xfef08a, 0x64748b));

      // Decision Science Hall & Clocktower Library
      const campus = new THREE.Group();
      const creamMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.65, flatShading: true });
      const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55, flatShading: true });
      const emeraldMat = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.5,
        roughness: 0.2,
        metalness: 0.25
      });
      const winMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.5
      });

      // Library Main Body
      const hall = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, 2.9), creamMat);
      hall.position.set(0.6, 2.25, -0.3);
      hall.castShadow = true;
      hall.receiveShadow = true;
      campus.add(hall);

      // Pitched Roof (Prism via 4-sided Cone)
      const pitchedRoof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.5, 4), terracottaMat);
      pitchedRoof.rotation.y = Math.PI / 4;
      pitchedRoof.scale.set(1.15, 1, 0.95);
      pitchedRoof.position.set(0.6, 4.05, -0.3);
      pitchedRoof.castShadow = true;
      campus.add(pitchedRoof);

      // Windows on Hall
      for (let wx of [-0.4, 0.6, 1.6]) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, 0.1), winMat);
        w.position.set(wx, 2.35, 1.18);
        campus.add(w);
      }

      // Clocktower Spire
      const clockTower = new THREE.Mesh(new THREE.BoxGeometry(1.35, 3.8, 1.35), creamMat);
      clockTower.position.set(-1.9, 3.05, -0.6);
      clockTower.castShadow = true;
      campus.add(clockTower);

      const spireRoof = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.7, 4), terracottaMat);
      spireRoof.rotation.y = Math.PI / 4;
      spireRoof.position.set(-1.9, 5.8, -0.6);
      spireRoof.castShadow = true;
      campus.add(spireRoof);

      // Clock face
      const clockFace = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef3c7, emissiveIntensity: 0.4 })
      );
      clockFace.rotation.x = Math.PI / 2;
      clockFace.position.set(-1.9, 4.15, 0.1);
      campus.add(clockFace);

      // Floating Analytics Crystal above Courtyard
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), emeraldMat);
      crystal.position.set(0.6, 5.7, 1.2);
      crystal.castShadow = true;
      campus.add(crystal);

      // Mini Harbor Lighthouse on Front-Left Edge
      const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 1.9, 8), creamMat);
      lhBase.position.set(-4.3, 2.05, 3.4);
      lhBase.castShadow = true;
      const lhStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.53, 0.55, 8), terracottaMat);
      lhStripe.position.set(-4.3, 2.05, 3.4);
      const lhLamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), winMat);
      lhLamp.position.set(-4.3, 3.18, 3.4);
      campus.add(lhBase, lhStripe, lhLamp);

      group.add(campus);

      // Shimmering Waterfall Ribbon pouring off the cliff edge
      const waterMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.82
      });
      const waterfall = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.5, 0.25), waterMat);
      waterfall.position.set(3.4, 0.1, 5.6);
      waterfall.rotation.x = 0.18;
      group.add(waterfall);

      // Trees
      const treePlacements = [
        { x: 4.3, z: -2.4, t: 'round', s: 1.2, c: 0x16a34a },
        { x: 4.6, z: 1.1, t: 'pine', s: 1.05, c: 0x059669 },
        { x: 2.2, z: -4.2, t: 'round', s: 1.0, c: 0x22c55e },
        { x: -3.9, z: -2.9, t: 'pine', s: 1.15, c: 0x047857 },
        { x: -1.1, z: 3.9, t: 'round', s: 0.95, c: 0x16a34a },
        { x: -4.8, z: 0.2, t: 'pine', s: 0.9, c: 0x10b981 }
      ];
      const trees = [];
      for (const tp of treePlacements) {
        const tree = this._createTree(tp.t, tp.s, tp.c);
        tree.position.set(tp.x, 1.15, tp.z);
        group.add(tree);
        trees.push(tree);
      }

      // Selection Ring
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(7.7, 8.35, 48),
        new THREE.MeshBasicMaterial({
          color: 0x10b981,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.25;
      group.add(ring);

      group.position.set(11.5, 0.4, -1.5);
      this._registerInteractiveMeshes(group, course.id);
      this.scene.add(group);

      this.islands.set(course.id, {
        course,
        group,
        basePos: group.position.clone(),
        ring,
        beacon: crystal,
        trees,
        bobPhase: Math.PI * 0.85,
        labelOffset: new THREE.Vector3(0, 7.1, 0)
      });
    }

    _registerInteractiveMeshes(group, courseId) {
      group.traverse((child) => {
        if (child.isMesh) {
          child.userData.courseId = courseId;
          this.interactiveMeshes.push(child);
        }
      });
    }

    _initIslands() {
      const c1 = this.courses[0] || { id: 'ai-frontiers', code: 'AI-501', title: 'New Frontiers of AI' };
      const c2 = this.courses[1] || { id: 'applied-ml', code: 'DS-504', title: 'Applied Machine Learning' };
      this._buildAIFrontiersIsland(c1);
      this._buildAppliedMLIsland(c2);
    }

    _createIslandLabels() {
      this.labelsLayer.innerHTML = '';
      this.labelElements.clear();

      for (const [courseId, data] of this.islands.entries()) {
        const btn = document.createElement('button');
        btn.className = 'island-float-label';
        btn.dataset.courseId = courseId;
        btn.innerHTML = `
          <span class="ifl-badge">${data.course.code}</span>
          <strong class="ifl-title">${data.course.shortTitle || data.course.title}</strong>
          <span class="ifl-cta">Click to open course →</span>
        `;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.onSelectIsland(courseId);
        });
        btn.addEventListener('mouseenter', () => {
          this.hoveredId = courseId;
        });
        btn.addEventListener('mouseleave', () => {
          if (this.hoveredId === courseId) this.hoveredId = null;
        });

        this.labelsLayer.appendChild(btn);
        this.labelElements.set(courseId, btn);
      }
    }

    updateCourses(courses) {
      this.courses = courses;
      for (const c of courses) {
        const entry = this.islands.get(c.id);
        if (entry) entry.course = c;
      }
    }

    setPaused(paused) {
      this.isPaused = paused;
      this.labelsLayer.style.opacity = paused ? '0' : '1';
      this.labelsLayer.style.pointerEvents = paused ? 'none' : 'auto';
    }

    focusIsland(courseId) {
      const entry = this.islands.get(courseId);
      if (!entry) return;
      this.selectedId = courseId;
      const target = entry.basePos.clone().add(new THREE.Vector3(0, 2.0, 0));
      const offset = courseId === 'ai-frontiers' ? new THREE.Vector3(5, 8.5, 16) : new THREE.Vector3(-5, 8.5, 16);
      this.cameraAnim = {
        startPos: this.camera.position.clone(),
        endPos: target.clone().add(offset),
        startTarget: this.controls.target.clone(),
        endTarget: target,
        progress: 0,
        duration: 0.85
      };
    }

    resetCamera() {
      this.selectedId = null;
      this.cameraAnim = {
        startPos: this.camera.position.clone(),
        endPos: this.defaultCameraPos.clone(),
        startTarget: this.controls.target.clone(),
        endTarget: this.defaultTarget.clone(),
        progress: 0,
        duration: 0.85
      };
    }

    _bindEvents() {
      const dom = this.renderer.domElement;

      dom.addEventListener('pointerdown', (e) => {
        this.pointerDownPos = { x: e.clientX, y: e.clientY };
      });

      dom.addEventListener('pointermove', (e) => {
        const rect = dom.getBoundingClientRect();
        this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);
        const hits = this.raycaster.intersectObjects(this.interactiveMeshes, false);
        if (hits.length > 0) {
          const cid = hits[0].object.userData.courseId;
          this.hoveredId = cid;
          dom.style.cursor = 'pointer';
        } else {
          this.hoveredId = null;
          dom.style.cursor = 'grab';
        }
      });

      dom.addEventListener('pointerup', (e) => {
        const dx = e.clientX - this.pointerDownPos.x;
        const dy = e.clientY - this.pointerDownPos.y;
        if (Math.hypot(dx, dy) > 6) return; // User was orbiting, not clicking

        const rect = dom.getBoundingClientRect();
        this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);
        const hits = this.raycaster.intersectObjects(this.interactiveMeshes, false);
        if (hits.length > 0) {
          const cid = hits[0].object.userData.courseId;
          this.onSelectIsland(cid);
        }
      });

      window.addEventListener('resize', () => this._onResize());
    }

    _onResize() {
      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height);
    }

    _updateProjectedLabels() {
      if (this.isPaused) return;
      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;

      for (const [courseId, data] of this.islands.entries()) {
        const el = this.labelElements.get(courseId);
        if (!el) continue;

        const worldPos = data.group.position.clone().add(data.labelOffset);
        const projected = worldPos.project(this.camera);

        if (projected.z > 1) {
          el.style.display = 'none';
          continue;
        }
        el.style.display = 'flex';
        const x = (projected.x * 0.5 + 0.5) * width;
        const y = (-projected.y * 0.5 + 0.5) * height;
        el.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        el.classList.toggle('is-hovered', this.hoveredId === courseId);
      }
    }

    _animate() {
      requestAnimationFrame(() => this._animate());

      const delta = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.elapsedTime;

      // Animate Ocean Waves
      if (this.oceanMesh) {
        const pos = this.oceanMesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const wave =
            Math.sin(x * 0.16 + elapsed * 1.35) * 0.22 +
            Math.cos(z * 0.18 + elapsed * 1.05) * 0.18;
          pos.setY(i, this.oceanBaseY[i] + wave);
        }
        pos.needsUpdate = true;
        this.oceanMesh.geometry.computeVertexNormals();
      }

      // Animate Islands (bobbing, hover lift, beacon rotation, tree sway)
      for (const [courseId, data] of this.islands.entries()) {
        const isHovered = this.hoveredId === courseId;
        const bobY = Math.sin(elapsed * 1.15 + data.bobPhase) * 0.26;
        const targetLift = isHovered ? 0.55 : 0;
        const currentExtra = data.group.position.y - (data.basePos.y + bobY);
        data.group.position.y = data.basePos.y + bobY + THREE.MathUtils.lerp(currentExtra, targetLift, 0.1);

        const targetScale = isHovered ? 1.045 : 1.0;
        data.group.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.12);

        if (data.ring) {
          data.ring.material.opacity = isHovered || this.selectedId === courseId ? 0.9 : 0.42;
          const ringScale = 1 + Math.sin(elapsed * 2.2 + data.bobPhase) * 0.03;
          data.ring.scale.set(ringScale, ringScale, 1);
        }

        if (data.beacon) {
          data.beacon.rotation.y += delta * 1.25;
          data.beacon.rotation.x = Math.sin(elapsed * 1.5) * 0.25;
        }

        data.trees.forEach((tree, idx) => {
          tree.rotation.z = Math.sin(elapsed * 1.8 + idx) * 0.035;
        });
      }

      // Animate Clouds
      for (const c of this.clouds) {
        c.mesh.position.x += c.speed * delta;
        c.mesh.position.y = c.baseY + Math.sin(elapsed * 0.6 + c.offset) * 0.35;
        if (c.mesh.position.x > 48) c.mesh.position.x = -48;
      }

      // Animate Cruising Sailboat between islands
      if (this.cruisingBoat) {
        const t = elapsed * 0.22;
        const bx = Math.sin(t) * 14.5;
        const bz = Math.sin(t * 2) * 5.2 + 3.0;
        const dx = Math.cos(t) * 14.5;
        const dz = Math.cos(t * 2) * 10.4;
        this.cruisingBoat.position.set(bx, -0.25 + Math.sin(elapsed * 2.1) * 0.08, bz);
        this.cruisingBoat.rotation.y = Math.atan2(dx, dz);
        this.cruisingBoat.rotation.z = Math.sin(elapsed * 2.4) * 0.05;
      }

      // Camera Fly-to Interpolation
      if (this.cameraAnim) {
        this.cameraAnim.progress += delta / this.cameraAnim.duration;
        const t = Math.min(this.cameraAnim.progress, 1);
        // Smooth easeInOutCubic
        const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        this.camera.position.lerpVectors(this.cameraAnim.startPos, this.cameraAnim.endPos, ease);
        this.controls.target.lerpVectors(this.cameraAnim.startTarget, this.cameraAnim.endTarget, ease);
        if (t >= 1) this.cameraAnim = null;
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this._updateProjectedLabels();
    }
  }

  window.CourseIslandsWorld = CourseIslandsWorld;
})();

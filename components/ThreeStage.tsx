"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import * as THREE from "three";
import { getMeshKey, URGENCY_COLORS } from "@/lib/pest-data";
import { useShieldGuard } from "./ShieldGuardProvider";

function buildPestMesh(meshKey: string): THREE.Group {
  const g = new THREE.Group();
  const mat = (c: number, r = 0.45, m = 0.15) =>
    new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

  const palette: Record<string, number> = {
    Termites: 0xe9c46a,
    Cockroaches: 0x8b4513,
    "Bed Bugs": 0xb5342b,
    Rodents: 0x9ca3af,
  };
  const baseCol = palette[meshKey] ?? 0x8b4513;

  const sphere = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    col?: number
  ) => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 24),
      mat(col ?? baseCol)
    );
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    g.add(m);
  };

  if (meshKey === "Rodents") {
    sphere(0, 0, 0, 1.15, 0.8, 0.8);
    sphere(1.15, 0.2, 0, 0.5, 0.42, 0.42);
    sphere(1.6, 0.2, 0, 0.1, 0.1, 0.1, 0xf9a8d4);
    sphere(1, 0.6, 0.25, 0.2, 0.2, 0.08, 0xf9a8d4);
    sphere(1, 0.6, -0.25, 0.2, 0.2, 0.08, 0xf9a8d4);
    g.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(-1.1, 0, 0),
            new THREE.Vector3(-1.8, -0.3, 0.2),
            new THREE.Vector3(-2.3, 0.1, -0.1),
          ]),
          20,
          0.05,
          8
        ),
        mat(0xf9a8d4)
      )
    );
  } else {
    const dims =
      meshKey === "Cockroaches"
        ? [1.1, 0.45, 0.7]
        : meshKey === "Bed Bugs"
          ? [0.9, 0.5, 0.75]
          : [1.2, 0.45, 0.5];
    sphere(0, 0, 0, dims[0], dims[1], dims[2]);
    sphere(
      dims[0] + 0.35,
      0,
      0,
      0.4,
      0.32,
      0.32,
      meshKey === "Termites" ? 0xd4a04a : baseCol
    );
    for (let i = 0; i < 3; i++) {
      for (const side of [1, -1]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.03, 1.1, 8),
          mat(0x2b2b2b)
        );
        leg.position.set((i - 1) * 0.6, -0.25, side * 0.7);
        leg.rotation.x = side;
        g.add(leg);
      }
    }
    for (const side of [1, -1]) {
      const ant = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6),
        mat(0x2b2b2b)
      );
      ant.position.set(dims[0] + 0.75, 0.35, side * 0.28);
      ant.rotation.set(side * 0.5, 0, -0.9);
      g.add(ant);
    }
  }

  return g;
}

export function ThreeStage() {
  const pathname = usePathname();
  const { scan, analyzing } = useShieldGuard();
  const stateRef = useRef({ pathname, scan, analyzing });
  stateRef.current = { pathname, scan, analyzing };

  useEffect(() => {
    let renderer: THREE.WebGLRenderer | null = null;
    let frameId = 0;
    let pointerHandler: ((ev: PointerEvent) => void) | null = null;
    let resizeHandler: (() => void) | null = null;

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      const cv = renderer.domElement;
      cv.style.cssText =
        "position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none";
      cv.setAttribute("aria-hidden", "true");
      document.body.prepend(cv);

      const sc = new THREE.Scene();
      const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
      cam.position.z = 8;

      sc.add(new THREE.AmbientLight(0xffffff, 0.85));
      const dl = new THREE.DirectionalLight(0xfff1d0, 1.1);
      dl.position.set(3, 5, 6);
      sc.add(dl);
      const dl2 = new THREE.DirectionalLight(0xcfe8dc, 0.5);
      dl2.position.set(-5, -2, 3);
      sc.add(dl2);
      const pl = new THREE.PointLight(0xd4af5a, 0.8, 20);
      pl.position.set(0, 0, 5);
      sc.add(pl);

      const mt = (c: number, m = 0.4, q = 0.35) =>
        new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: q });

      // Shield group
      const sg = new THREE.Group();
      const s = new THREE.Group();
      sg.add(s);
      const sh = new THREE.Shape();
      sh.moveTo(0, 1.7);
      sh.lineTo(1.35, 1.2);
      sh.lineTo(1.35, -0.1);
      sh.bezierCurveTo(1.35, -1, 0.7, -1.6, 0, -1.95);
      sh.bezierCurveTo(-0.7, -1.6, -1.35, -1, -1.35, -0.1);
      sh.lineTo(-1.35, 1.2);
      sh.closePath();

      const geo = new THREE.ExtrudeGeometry(sh, {
        depth: 0.45,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.1,
        bevelSegments: 6,
        curveSegments: 24,
      });
      geo.center();
      s.add(new THREE.Mesh(geo, mt(0x0f3d2e, 0.35, 0.4)));
      s.add(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(geo, 40),
          new THREE.LineBasicMaterial({ color: 0xd4af5a })
        )
      );
      s.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([
              new THREE.Vector3(-0.55, -0.05, 0.5),
              new THREE.Vector3(-0.15, -0.45, 0.5),
              new THREE.Vector3(0.6, 0.4, 0.5),
            ]),
            20,
            0.1,
            12
          ),
          mt(0xd4af5a, 0.85, 0.25)
        )
      );

      const rings = (
        [
          [2.6, 0xb8892b],
          [3.1, 0x0f3d2e],
          [3.6, 0xd4af5a],
        ] as const
      ).map((q, i) => {
        const m = new THREE.Mesh(
          new THREE.TorusGeometry(q[0], 0.016, 8, 120),
          new THREE.MeshBasicMaterial({
            color: q[1],
            transparent: true,
            opacity: 0.75 - i * 0.12,
          })
        );
        m.rotation.x = 1.2 + i * 0.3;
        sg.add(m);
        return m;
      });

      const beam = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 0.06),
        new THREE.MeshBasicMaterial({
          color: 0xd4af5a,
          transparent: true,
          opacity: 0.9,
        })
      );
      beam.position.z = 0.7;
      sg.add(beam);

      const mag = new THREE.Group();
      mag.add(
        new THREE.Mesh(
          new THREE.TorusGeometry(0.5, 0.08, 12, 40),
          mt(0xb8892b, 0.85, 0.3)
        )
      );
      mag.add(
        new THREE.Mesh(
          new THREE.CircleGeometry(0.5, 32),
          new THREE.MeshBasicMaterial({
            color: 0xbfe3d0,
            transparent: true,
            opacity: 0.4,
            side: THREE.DoubleSide,
          })
        )
      );
      const mh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.09, 0.9, 12),
        mt(0x0f3d2e, 0.3, 0.5)
      );
      mh.position.set(0.53, -0.53, 0);
      mh.rotation.z = (-3 * Math.PI) / 4;
      mag.add(mh);
      mag.scale.setScalar(1.2);
      sg.add(mag);

      const gems = [0, 1, 2, 3, 4, 5].map((i) => {
        const g = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.13, 0),
          mt(i % 2 ? 0x0f3d2e : 0xd4af5a, 0.6, 0.3)
        );
        sg.add(g);
        return g;
      });

      // Coins group
      const cg = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const c = new THREE.Mesh(
          new THREE.CylinderGeometry(1, 1, 0.2, 48),
          mt(0xd4af5a, 0.85, 0.28)
        );
        c.position.set(
          (Math.random() - 0.5) * 0.12,
          -1 + i * 0.22,
          (Math.random() - 0.5) * 0.12
        );
        c.rotation.y = Math.random() * 3;
        cg.add(c);
        const rm = new THREE.Mesh(
          new THREE.TorusGeometry(0.78, 0.03, 8, 48),
          mt(0xb8892b, 0.8, 0.3)
        );
        rm.rotation.x = Math.PI / 2;
        rm.position.set(c.position.x, c.position.y + 0.101, c.position.z);
        cg.add(rm);
      }
      const ln = new THREE.Mesh(
        new THREE.CylinderGeometry(1, 1, 0.2, 48),
        mt(0xd4af5a, 0.85, 0.28)
      );
      ln.position.set(1.5, -0.35, 0.3);
      ln.rotation.z = 1.25;
      cg.add(ln);

      // Calendar group
      const kg = new THREE.Group();
      const bd = new THREE.BoxGeometry(2.6, 3, 0.14);
      kg.add(new THREE.Mesh(bd, mt(0xffffff, 0.05, 0.6)));
      kg.add(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(bd),
          new THREE.LineBasicMaterial({ color: 0xb8892b })
        )
      );
      const kh = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.75, 0.18),
        mt(0x0f3d2e, 0.3, 0.5)
      );
      kh.position.y = 1.12;
      kg.add(kh);
      [-0.7, 0.7].forEach((x) => {
        const q = new THREE.Mesh(
          new THREE.TorusGeometry(0.14, 0.04, 8, 20),
          mt(0xd4af5a, 0.8, 0.3)
        );
        q.position.set(x, 1.5, 0.1);
        kg.add(q);
      });
      for (let a = 0; a < 3; a++) {
        for (let c = 0; c < 3; c++) {
          const q = new THREE.Mesh(
            new THREE.BoxGeometry(0.58, 0.45, 0.06),
            mt(a === 1 && c === 1 ? 0xb8892b : 0xe3dac5, 0.1, 0.6)
          );
          q.position.set((c - 1) * 0.75, 0.35 - a * 0.65, 0.1);
          kg.add(q);
        }
      }

      // Buoy group
      const bg = new THREE.Group();
      bg.add(
        new THREE.Mesh(
          new THREE.TorusGeometry(1.3, 0.5, 20, 48),
          mt(0xffffff, 0.05, 0.5)
        )
      );
      for (let i = 0; i < 4; i++) {
        const q = new THREE.Mesh(
          new THREE.TorusGeometry(1.3, 0.505, 20, 16, Math.PI / 4),
          mt(0xb93815, 0.05, 0.5)
        );
        q.rotation.z = i * (Math.PI / 2);
        bg.add(q);
      }

      const pg = new THREE.Group();
      const objs: Record<string, THREE.Group> = {
        shield: sg,
        pest: pg,
        coins: cg,
        cal: kg,
        buoy: bg,
      };
      Object.values(objs).forEach((obj) => sc.add(obj));

      const count = 450;
      const pa = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pa[i * 3] = (Math.random() - 0.5) * 20;
        pa[i * 3 + 1] = (Math.random() - 0.5) * 11;
        pa[i * 3 + 2] = (Math.random() - 0.5) * 8;
      }
      const pmGeo = new THREE.BufferGeometry();
      pmGeo.setAttribute("position", new THREE.BufferAttribute(pa, 3));
      const pts = new THREE.Points(
        pmGeo,
        new THREE.PointsMaterial({
          size: 0.045,
          color: 0xb8892b,
          transparent: true,
          opacity: 0.5,
        })
      );
      sc.add(pts);

      const fit = () => {
        if (!renderer) return;
        renderer.setSize(window.innerWidth, window.innerHeight);
        cam.aspect = window.innerWidth / window.innerHeight;
        cam.updateProjectionMatrix();
      };
      fit();
      resizeHandler = fit;
      window.addEventListener("resize", fit);

      const mouse = { x: 0, y: 0 };
      pointerHandler = (ev: PointerEvent) => {
        mouse.x = ev.clientX / window.innerWidth - 0.5;
        mouse.y = ev.clientY / window.innerHeight - 0.5;
      };
      window.addEventListener("pointermove", pointerHandler);

      const clock = new THREE.Clock();
      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      let activePestKey = "";
      let pestModel: THREE.Group | null = null;
      let pestWire: THREE.Mesh | null = null;
      let pestRing: THREE.Mesh | null = null;
      let pestBeam: THREE.Mesh | null = null;

      const ROUTE_MAP: Record<string, string> = {
        "/": "shield",
        "/login": "shield",
        "/signup": "shield",
        "/forgot-password": "shield",
        "/pricing": "coins",
        "/bookings": "cal",
        "/book": "cal",
        "/help": "buoy",
        "/analyze": "pest",
      };
      const HEIGHT_DIV: Record<string, number> = {
        shield: 4.2,
        pest: 3.4,
        coins: 3,
        cal: 3.6,
        buoy: 3.2,
      };

      const renderLoop = () => {
        frameId = requestAnimationFrame(renderLoop);
        if (!renderer) return;

        const t = reducedMotion ? 0 : clock.getElapsedTime();
        const { pathname: route, scan: curScan, analyzing: isBusy } =
          stateRef.current;
        const st = document.getElementById("stage");
        const k = 6.627 / (window.innerHeight || 1);
        const desktop = window.innerWidth >= 1024;

        let objKey = ROUTE_MAP[route] || "shield";
        let tx: number;
        let ty: number;
        let ts: number;

        if (st) {
          const b = st.getBoundingClientRect();
          objKey = st.dataset.o || objKey;
          tx = (b.left + b.width / 2 - window.innerWidth / 2) * k;
          ty = -(b.top + b.height / 2 - window.innerHeight / 2) * k;
          ts = (b.height * k) / (HEIGHT_DIV[objKey] || 3.8);
        } else {
          const isHome = route === "/";
          tx = isHome ? (desktop ? 2.7 : 1.3) : desktop ? 3.8 : 2.2;
          ty = isHome ? (desktop ? 0 : 2.3) : desktop ? -0.4 : 2.8;
          ts = isHome ? (desktop ? 1.15 : 0.5) : 0.6;
        }

        if (objKey === "pest" && curScan) {
          const nextKey = `${curScan.pestName}-${curScan.urgency}`;
          if (activePestKey !== nextKey) {
            activePestKey = nextKey;
            while (pg.children.length) pg.remove(pg.children[0]);
            pestModel = buildPestMesh(getMeshKey(curScan.pestName));
            pg.add(pestModel);
            pestWire = new THREE.Mesh(
              new THREE.IcosahedronGeometry(2.1, 2),
              new THREE.MeshBasicMaterial({
                color: 0x0f3d2e,
                wireframe: true,
                transparent: true,
                opacity: 0.35,
              })
            );
            pg.add(pestWire);
            const urgencyHex = parseInt(
              (URGENCY_COLORS[curScan.urgency] || "#059669").slice(1),
              16
            );
            pestRing = new THREE.Mesh(
              new THREE.TorusGeometry(2.3, 0.035, 8, 100),
              new THREE.MeshBasicMaterial({ color: urgencyHex })
            );
            pestRing.rotation.x = 1.35;
            pg.add(pestRing);
            pestBeam = new THREE.Mesh(
              new THREE.PlaneGeometry(4.4, 0.07),
              new THREE.MeshBasicMaterial({
                color: 0xb8892b,
                transparent: true,
                opacity: 0.95,
              })
            );
            pestBeam.position.z = 1;
            pg.add(pestBeam);
          }
        }

        if (objKey === "pest" && !pestModel) {
          objKey = "shield";
        }

        Object.entries(objs).forEach(([key, group]) => {
          group.visible = key === objKey;
        });

        const active = objs[objKey];
        active.position.x += (tx - active.position.x) * 0.12;
        active.position.y += (ty - active.position.y) * 0.12;
        active.scale.setScalar(active.scale.x + (ts - active.scale.x) * 0.12);

        if (
          objKey === "pest" &&
          pestModel &&
          pestWire &&
          pestRing &&
          pestBeam
        ) {
          pestWire.visible = isBusy;
          pestBeam.visible = isBusy;
          pestBeam.position.y = Math.sin(t * 4) * 1.5;
          pestWire.rotation.y = t;
          pestModel.rotation.y = t * (isBusy ? 2.5 : 0.7) + mouse.x * 1.2;
          pestModel.rotation.x = 0.35 + mouse.y * 0.5;
          pestModel.position.y = Math.sin(t * 1.4) * 0.1;
          pestRing.rotation.z = t * 0.6;
        } else if (objKey === "shield") {
          active.rotation.y =
            Math.sin(t * 0.6) * 0.5 + mouse.x * 0.9 + window.scrollY * 0.004;
          active.rotation.x = mouse.y * 0.5 + window.scrollY * 0.0008;
          s.position.y = Math.sin(t * 1.2) * 0.08;
          rings.forEach((q, i) => {
            q.rotation.z = t * (0.3 + i * 0.15) * (i % 2 ? -1 : 1);
          });
          beam.position.y = Math.sin(t * 1.4) * 1.9;
          mag.position.set(
            Math.cos(t * 0.7) * 3.3,
            Math.sin(t * 1.1) * 0.9,
            Math.sin(t * 0.7) * 3.3
          );
          mag.rotation.y = -t * 0.7;
          gems.forEach((g, i) => {
            const a = t * 0.5 + i * 1.05;
            const rr = 2.9 + (i % 3) * 0.35;
            g.position.set(
              Math.cos(a) * rr,
              Math.sin(t + i) * 1.2,
              Math.sin(a) * rr
            );
            g.rotation.x = t + i;
            g.rotation.y = t * 0.8;
          });
        } else if (objKey === "coins") {
          active.rotation.y = t * 0.6 + mouse.x;
          active.rotation.x = 0.25 + mouse.y * 0.3;
          active.position.y += Math.sin(t * 1.3) * 0.004;
        } else if (objKey === "cal") {
          active.rotation.y = Math.sin(t * 0.7) * 0.5 + mouse.x * 0.8;
          active.rotation.x = -0.1 + mouse.y * 0.4;
          active.position.y += Math.sin(t * 1.3) * 0.004;
        } else {
          active.rotation.y = t * 0.5 + mouse.x;
          active.rotation.x = 0.6 + mouse.y * 0.3;
        }

        pts.rotation.y = t * 0.03;
        cam.position.x = mouse.x * 0.6;
        cam.position.y = -mouse.y * 0.4;
        cam.lookAt(0, 0, 0);
        renderer.render(sc, cam);
      };

      frameId = requestAnimationFrame(renderLoop);
    } catch {
      // WebGL unavailable — page remains fully functional without 3D background.
    }

    return () => {
      if (frameId) cancelAnimationFrame(frameId);
      if (pointerHandler)
        window.removeEventListener("pointermove", pointerHandler);
      if (resizeHandler) window.removeEventListener("resize", resizeHandler);
      if (renderer) {
        renderer.domElement.remove();
        renderer.dispose();
      }
    };
  }, []);

  return null;
}

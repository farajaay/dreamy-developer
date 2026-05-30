"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Trajectory } from "@/lib/physics";

/**
 * Imperative Three.js viewer (no react-three-fiber dependency) that renders a
 * ground grid, axes, the trajectory polyline and an object animated along it
 * in real-world seconds. The geometry is driven entirely by the physics
 * `Trajectory`, so what you see matches the calculation.
 */
export function SceneViewer({ trajectory }: { trajectory: Trajectory }) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const width = mount.clientWidth;
    const height = mount.clientHeight || 360;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0e17);

    const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 5000);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    mount.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x10182a, 1.2));
    const dir = new THREE.DirectionalLight(0xffffff, 0.6);
    dir.position.set(5, 10, 7);
    scene.add(dir);

    // fit grid/camera to the extent of the trajectory
    const pts = trajectory.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const box = new THREE.Box3().setFromPoints(pts);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const extent = Math.max(size.x, size.y, size.z, 4);

    const gridSpan = Math.ceil(extent * 1.5);
    const grid = new THREE.GridHelper(gridSpan * 2, gridSpan * 2, 0x4060a0, 0x223055);
    grid.position.x = center.x;
    grid.position.z = center.z;
    scene.add(grid);
    scene.add(new THREE.AxesHelper(Math.max(2, extent * 0.25)));

    camera.position.set(center.x + extent * 1.4, extent * 1.1 + 2, extent * 1.8 + 4);
    controls.target.copy(center);
    controls.update();

    // trajectory line
    const curve = new THREE.CatmullRomCurve3(pts);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(200)),
      new THREE.LineBasicMaterial({ color: 0xff8a3d })
    );
    scene.add(line);

    // start / end markers
    const startMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const endMat = new THREE.MeshBasicMaterial({ color: 0xf87171 });
    const markerGeo = new THREE.SphereGeometry(extent * 0.04 + 0.08, 16, 16);
    const startM = new THREE.Mesh(markerGeo, startMat);
    startM.position.copy(pts[0]);
    const endM = new THREE.Mesh(markerGeo, endMat);
    endM.position.copy(pts[pts.length - 1]);
    scene.add(startM, endM);

    // moving object
    const obj = new THREE.Mesh(
      new THREE.SphereGeometry(extent * 0.05 + 0.1, 24, 24),
      new THREE.MeshStandardMaterial({ color: 0xffcc33, emissive: 0x553300 })
    );
    scene.add(obj);

    const clock = new THREE.Clock();
    let raf = 0;
    const loopDuration = trajectory.duration + 0.7; // brief pause at end
    const render = () => {
      raf = requestAnimationFrame(render);
      const elapsed = clock.getElapsedTime() % loopDuration;
      const t = Math.min(elapsed / trajectory.duration, 1);
      obj.position.copy(curve.getPointAt(t));
      controls.update();
      renderer.render(scene, camera);
    };
    render();

    const onResize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      controls.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, [trajectory]);

  return (
    <div className="relative">
      <div ref={mountRef} className="h-[360px] w-full overflow-hidden rounded-lg border border-[color:var(--color-line)]" />
      <div className="pointer-events-none absolute left-3 top-3 mono text-[11px] text-[color:var(--color-muted)]">
        <span className="text-[color:var(--color-cyan)]">●</span> start &nbsp;
        <span className="text-[color:var(--color-red)]">●</span> end &nbsp; · drag to orbit · scroll to zoom · scale in metres
      </div>
    </div>
  );
}
